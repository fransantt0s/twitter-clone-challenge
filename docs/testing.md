# Testing guide

This document maps the test suite: what each layer checks, where every test lives, and which test proves each acceptance criterion in [`docs/specs/`](specs). The Runbook in the [README](../README.md#running-the-tests) has the commands for running the full suites.

## The pyramid at a glance

| Layer | Count | Tools | Runs against |
|---|---|---|---|
| Backend unit + integration | 220 tests | pytest, pytest-django, factory_boy, pytest-cov | Real PostgreSQL (throwaway `test_flock` DB) |
| Backend E2E-style auth flow | 1 test (in the 151) | DRF `APIClient(enforce_csrf_checks=True)` | Real sessions + CSRF middleware |
| Frontend integration | 148 tests | Vitest, Testing Library, MSW | Real routes, providers and components; the network is mocked |
| End-to-end | 17 tests | Playwright | Real Django + Vite + PostgreSQL in Chromium (desktop + phone viewport) |

Gates:
- Backend coverage must stay at or above **85%** (`--cov-fail-under=85` in `backend/pyproject.toml`). It's currently about 98.7%.
- Frontend line coverage must stay at or above **70%** (`vite.config.ts`). It's currently about 96.8%.
- CI runs all three layers on every push (`.github/workflows/ci.yml`).

## Principles we followed

- **Test first.** Every feature commit is preceded by a `test(...)` commit whose tests failed for the right reason. The git log shows the rhythm `docs(spec)` → `test` → `feat`.
- **Real behaviour, minimal mocking.** Backend tests hit a real PostgreSQL, so DB constraints (case-insensitive uniqueness, `NULLS NOT DISTINCT`, check constraints) are genuinely exercised. Frontend tests mock only the network (MSW, with a small in-memory backend in `src/test/fixtures.ts`) and render the real app routes.
- **Accessible queries.** Frontend tests find elements by role and accessible name (`getByRole('button', { name: 'Like' })`), so the tests double as accessibility checks.
- **Same cache policy as production.** Frontend tests build their `QueryClient` from the app's own defaults (`src/lib/queryClient.ts`), so caching bugs reproduce in tests.
- **Performance is asserted, not assumed.** Query-count tests (`django_assert_max_num_queries`) pin "no N+1".

## Running a subset

```bash
# Backend (from backend/, venv active). --no-cov skips the coverage gate for partial runs.
python -m pytest --no-cov apps/tweets                                   # one app
python -m pytest --no-cov apps/tweets/tests/test_timeline.py            # one file
python -m pytest --no-cov -k cursor_stable                              # by name
python -m pytest --no-cov apps/tweets/tests/test_timeline.py::test_timeline_newest_first

# Frontend (from frontend/)
npx vitest run src/features/tweets                    # one folder
npx vitest run -t "counts emoji as one character"     # by name
npm run test:watch                                    # watch mode

# End-to-end (from frontend/)
npx playwright test e2e/auth.spec.ts                  # one file
npx playwright test --project=mobile                  # phone viewport only
npx playwright test --headed                          # watch the browser
```

## Backend map (`backend/apps/*/tests/`)

| File | What it covers |
|---|---|
| `accounts/test_models.py` | Email lowercased on save; **case-insensitive unique** username and email (DB constraints); username rules: length, allowed characters, reserved names (`admin`, `Search`, `SETTINGS`…) |
| `accounts/test_auth_api.py` | Register (201 + logged in, duplicate username/email in any case, weak password, reserved username, required fields); login (session cookie, case-insensitive email, **generic error** for wrong password *and* unknown email, inactive user); logout; `me` read/update (bio limit, username/email read-only); **throttling** (11th attempt → 429); every endpoint's 401 |
| `accounts/test_services.py` | **Concurrent sign-up race**: when the DB unique constraint (not the serializer pre-check) rejects a username/email, the API returns 400 with a field error, not 500 |
| `accounts/test_avatars.py` | Photo processing: **96 px + 800 px square renditions**, no upscaling, transparency flattened, **EXIF orientation honoured**; GIF / non-image / > 2 MB rejected; replacing or removing deletes old files (after commit); upload/delete API and 401s; `avatar_url` present in tweet, profile, list and `me` payloads |
| `accounts/test_auth_flow.py` | **E2E-style flow with CSRF enforced:** csrf → register (403 without the token, 201 with it) → me → logout → me 401 → login → me |
| `tweets/test_models.py` | DB check constraint rejects empty text; `__str__` |
| `tweets/test_services.py` | Trimming; empty and whitespace-only rejected; exactly 280 accepted, 281 rejected; **280 emoji accepted, 281 rejected**; only the author can delete; newest-first ordering |
| `tweets/test_tweets_api.py` | Create (201 payload shape), 400 over the limit or blank, get, 404, delete own (204), delete others' (**403**, the row survives), 401s |
| `tweets/test_likes.py` | Like/unlike counts; **double like is idempotent**; unlike when not liked is a no-op; 404/401; `like_count` + `liked_by_me` per viewer; **one query** to serialize 10 tweets; `like_count` is a subquery, so the feed query itself never groups; likes cascade on tweet delete |
| `tweets/test_timeline.py` | Own + followed tweets only; newest first; 45 tweets → walking `next` gives every id once, in order; **cursor stable when a tweet is inserted mid-scroll**; ties on `created_at` ordered by id; unfollow removes tweets immediately; **constant query count**; engagement included; empty timeline; user tweets; 401/404 |
| `tweets/test_images.py` | Tweet images: longest side scaled to **1600 px keeping the aspect ratio** (landscape and portrait), no upscaling; GIF / non-image / > 5 MB rejected; DB requires text **or** an image; image-only tweet accepted, empty rejected (`"Add some text or an image."`); deleting the tweet deletes the file (after commit); multipart API returns `{url, width, height}`; JSON posts still work; timeline with images keeps a constant query count |
| `tweets/test_bookmarks.py` | Bookmark/unbookmark, **double save is idempotent**, services report changes, 404/401; **privacy** (another user's bookmark never shows; no counter; no notification); list shows **only mine, most recently saved first** (an old tweet saved today comes first); **cursor stable when saving mid-scroll**; deleted tweet disappears; constant query count; `bookmarks` is a reserved username |
| `tweets/test_search.py` | Full-text tweet search: **whole words, any case** (`café` ≠ `Cafeteria`), tweets from everyone, `"exact phrase"`, `OR`, `-exclude`, `@mentions`; newest first and paginated without duplicates; engagement fields with a constant query count; queries with no searchable terms return nothing; 400 for blank or too-long `q`; 401; **the GIN index exists and the query plan uses it** |
| `tweets/test_mentions.py` | Mention parser: dedupe across case, order, emails ignored, `@@x` ignored, too short, punctuation, **parity with the frontend on `josé@ana`**, max 10 |
| `social/test_models.py` | DB forbids self-follow and duplicate edges |
| `social/test_follows_api.py` | Follow/unfollow; **double follow is idempotent**; services report changes; self-follow → 400; 404/401; followers paginated (25 → 20 + next) and newest first; `is_following` from the viewer's point of view |
| `social/test_profiles_api.py` | Exact follower/following/tweet counts; `is_me` / `is_following`; case-insensitive lookup; 404/401 |
| `social/test_search_api.py` | Matches username or display name, any case; **username-prefix matches ranked first**; excludes the searcher; `is_following`; pagination; blank or too-long query → 400; suggestions exclude me and people I follow, most-followed first, max 5 |
| `notifications/test_services.py` | Follow/like/mention create notifications; **no duplicates** on re-follow or like → unlike → like; unfollow/unlike **retract**; no self-notifications; mentions only notify existing users; tweet delete cascades; unread count + mark all read |
| `notifications/test_notifications_api.py` | Newest-first payload shape; unread count; mark-read; users only see their own; 401s; **`up_to` keeps newer notifications unread**; **a higher id with an older timestamp still counts as seen** (badge regression); invalid `up_to` → 400; **cursor paging has no duplicates when new notifications arrive** |
| `core/test_seed.py` | 12 users, all with tweets; follows and cross-likes; tweets spread over two weeks or more; demo login + timeline ≥ 20 + unread ≥ 3; idempotent; `--reset` recreates the data and keeps superusers; **a clear error (no crash, no partial data) if a seed handle is taken**; `--reset` + re-seed are atomic; notifications backdated after their events |
| `core/test_health.py` | Health endpoint |

Shared fixtures live in `backend/conftest.py`:
- `api_client`, `user` and `auth_client`;
- a cache reset (for throttling);
- a fast password hasher (PBKDF2 is deliberately slow; tests don't need it).

## Frontend map (`frontend/src/**/*.test.ts(x)`)

| File | What it covers |
|---|---|
| `api/client.test.ts` | Sends `X-CSRFToken` on POST; JSON in and out; `ApiError` carries status + body; **any 401 calls the unauthorized handler**; 204 → `undefined`; `nextQuery` keeps only the query string of DRF `next` links |
| `features/auth/auth.test.tsx` | **Login flow** (success, invalid credentials); register (success, API field errors); guard redirects anonymous users; returns to the intended page after login; **session expires mid-use → login → back to the same page**; logout |
| `components/layout/AppLayout.test.tsx` | Primary nav links and accessible names; `aria-current`; account menu; notification badge (count, `9+`, hidden at 0) |
| `features/tweets/ComposeBox.test.tsx` | Post disabled when blank; remaining-characters counter; **emoji count as one character (280 OK, 281 blocked)**; **create tweet → appears at the top of the timeline**; also appears on your own cached profile; server error shown; focus from the mobile compose button |
| `features/tweets/HomePage.test.tsx` | Timeline newest first; **"Load more" gets page 2 without duplicates**; empty state; error + retry |
| `features/tweets/TweetCard.test.tsx` | Author links; **optimistic like + count**, then unlike; **rollback on server error**; delete own after confirm; cancelling keeps it; no delete button on others' tweets |
| `features/profile/ProfilePage.test.tsx` | Header, bio, join date, counts; **follow → "Following" + follower count +1**; unfollow; own profile shows "Edit profile" instead; unknown user → "This account doesn't exist" |
| `features/profile/FollowListPage.test.tsx` | Followers/following tabs; no follow button on my own row; follow from the list; load more |
| `features/profile/EditProfilePage.test.tsx` | Save bio → back on the profile; bio counter; API validation error |
| `features/profile/WhoToFollow.test.tsx` | Suggests only people I don't follow; following one keeps it visible as "Following" |
| `features/search/SearchPage.test.tsx` | Empty prompt; search by name; query from the URL; no results; follow from results; load more; the sidebar search box navigates here |
| `features/notifications/NotificationsPage.test.tsx` | Copy for follow/like/mention; unread highlight; **visit clears the badge**; **only what was shown is marked read**; empty state |
| `features/notifications/useUnreadCount.test.tsx` | **Polls every 30 s** (fake timers); no requests while logged out |
| `components/Avatar.test.tsx` | Initials without a photo; 96 px photo, 800 px for large sizes; broken image falls back to initials |
| `features/profile/ProfilePhoto.test.tsx` | **Upload → photo in the account menu**; API error shown; remove → initials; **preview dialog** opens with the large photo, focus on Close, closes with Escape (focus returns), the Close button and the backdrop; no preview without a photo |
| `features/tweets/TweetImage.test.tsx` | Composer: pick → **local preview** → remove; an image alone enables Post; posting an image-only tweet → it appears at the top with its image; the picker only offers JPEG/PNG/WebP; a server rejection is shown and the image stays attached. Card: `width`/`height` attributes reserve space; **View image** opens the lightbox, Escape closes it; text-only tweets have no image area |
| `features/bookmarks/Bookmarks.test.tsx` | Optimistic toggle + undo; **rollback on error**; the page lists saved tweets in saved order; a bookmark made on Home shows on the Bookmarks page; un-saving there drops the row → empty state; reachable from the account menu (phones) |
| `components/layout/ThemeToggle.test.tsx` | Theme radio group: **System is the default and follows the OS live**; choosing Dark applies it and persists; an explicit Light ignores a dark OS; the stored preference is restored on load |
| `lib/theme.test.ts` | Preference read/store (an invalid value → `system`), `resolveTheme` truth table, `applyTheme` toggles `dark` + `color-scheme` |
| `test/colorTokens.test.ts` | **Guard:** scans every component and fails on hard-coded neutral colour classes (`bg-white`, `text-slate-*`, …), so dark mode can't silently regress |
| `features/search/TweetSearch.test.tsx` | People/Tweets tabs (People by default, `aria-selected`); switching to Tweets shows only tweets containing the word; the tab opens from the URL; typing updates the results; no-results message |
| `lib/mentionQuery.test.ts` | Detects the `@partial` before the caret (start of text, after space, punctuation or newline); ignores a bare `@`, emails, `@@`, finished handles (`@ana `), over-long handles, and text after the caret; inserting replaces the partial with `@username ` and places the caret after it |
| `features/tweets/MentionHighlight.test.tsx` | Live highlight: only real mentions get `data-mention` (emails stay plain), the textarea value is untouched, the backdrop is `aria-hidden`, and a trailing newline stays aligned |
| `features/tweets/MentionAutocomplete.test.tsx` | Typing `@an` opens the **Suggested users** listbox (combobox `aria-expanded`); ↓/↑/Enter picks without submitting and puts the caret after the mention; ↑ wraps to the last option (`aria-activedescendant`); click picks; Escape closes; never opens inside an email |
| `lib/*.test.ts(x)` | Pure helpers: relative time, mention linkifier, avatar colour + initials, `uniqueBy` |

The test infrastructure lives in `src/test/`:
- `setup.ts` starts the MSW server and fails on any unhandled request;
- `handlers.ts` is a fake API with the backend's paging semantics;
- `fixtures.ts` holds the in-memory data;
- `render.tsx` provides `renderApp(route)` with every provider.

## End-to-end map (`frontend/e2e/`)

| File | Scenario |
|---|---|
| `auth.spec.ts` | **Register → logout → log back in**; wrong password shows the error; a protected route redirects to login and back; the session survives a reload |
| `core.spec.ts` | Post a tweet → top of the timeline (and after a reload); **follow `marta` from search → her tweets on Home**; like → counter +1 (persists after a reload); a mention from another user (arranged through the API) → badge → visiting notifications clears it |
| `profile-photo.spec.ts` | Uploads a **real PNG** → processed by Pillow → the menu shows it, served through the Vite `/media` proxy (natural size checked) → preview opens and closes with Escape → photo removed again |
| `tweet-image.spec.ts` | Posts text + a **real 2000×1000 PNG** → served as **1600×800** (attributes and natural size checked) → lightbox opens and closes → deleting the tweet removes it |
| `bookmarks.spec.ts` | Bookmark a tweet on Home → open Bookmarks from the nav → it's listed (and survives a reload) → remove → gone |
| `theme.spec.ts` | Dark from the menu → the real computed body background is dark → survives a reload → System goes back to light; with the **browser in dark mode**, the login page is dark from the first paint (inline script) |
| `search.spec.ts` | Type `coffee` → Tweets tab (URL has `tab=tweets`) → every result contains the whole word; an exact-phrase URL returns the single matching seed tweet; the People tab still finds users |
| `mention-autocomplete.spec.ts` | `@ma` → click **Marta** → the composer shows `@marta` in **brand blue** (computed colour) → `@luc` → Enter picks **Lucas** → post → both mentions render as links to `/marta` and `/lucas` |
| `mobile.spec.ts` | iPhone 13 viewport: the nav is a full-width bar pinned to the bottom; Search/Notifications work; the compose button focuses the textarea; **no horizontal scroll** |

`global-setup.ts` migrates the `flock_e2e` database and runs `seed --reset` before every run, so each run starts from the same data. The servers run on ports 8001/5174, so they never collide with a dev stack on 8000/5173.

## Acceptance criteria → tests

The challenge's required tests:

| Requirement (brief §5.1) | Where |
|---|---|
| Unit tests for models and validations | `accounts/test_models.py`, `tweets/test_models.py`, `tweets/test_services.py`, `social/test_models.py`, `tweets/test_mentions.py` |
| Integration tests for critical API endpoints | every `test_*_api.py` file, plus `tweets/test_timeline.py` and `tweets/test_likes.py` |
| At least one end-to-end test of the authentication flow | `accounts/test_auth_flow.py` (API) and `e2e/auth.spec.ts` (browser) |
| Frontend integration tests: login | `features/auth/auth.test.tsx` |
| Frontend integration tests: create tweet | `features/tweets/ComposeBox.test.tsx` |
| Frontend integration tests: follow | `features/profile/ProfilePage.test.tsx`, `FollowListPage.test.tsx`, `WhoToFollow.test.tsx`, `SearchPage.test.tsx` |

Edge cases from the implementation plan's "Review Focus":

| Edge case | Backend | Frontend / E2E |
|---|---|---|
| New tweets arrive during infinite scroll | `test_timeline_cursor_stable_when_new_tweet_inserted` | `HomePage.test.tsx` › loads the next page… |
| Case variants of email/username | `test_login_email_case_insensitive`, `test_register_rejects_duplicate_*_case_insensitive`, `test_username_unique_case_insensitive` | n/a |
| Emoji near the 280 limit | `test_tweet_280_emoji_accepted` | `ComposeBox.test.tsx` › counts emoji as one character |
| Double clicks on like/follow | `test_like_twice_is_idempotent`, `test_follow_twice_is_idempotent`, `test_relike_does_not_duplicate_notification` | n/a |
| Session expires mid-use | `test_me_requires_auth` (401 semantics) | `auth.test.tsx` › redirects to login on 401 and returns after login |

Bugs that tests caught or now guard against:

| Bug | Guarded by |
|---|---|
| Bottom nav hidden on phones (jsdom can't see CSS) | `e2e/mobile.spec.ts` |
| A notification arriving while the page loads was marked read unseen | `test_mark_read_up_to_keeps_newer_notifications_unread`, `NotificationsPage.test.tsx` › only marks what was shown |
| Badge stayed at 1 after visiting notifications (mark-read was bounded by id; ids don't follow time) | `test_mark_read_up_to_does_not_depend_on_id_order`, `NotificationsPage.test.tsx` › clears the badge even when an older notification has a higher id |
| "Load more" repeated notifications | `test_notifications_cursor_has_no_duplicates_when_new_ones_arrive` |
| New tweet missing from your cached profile | `ComposeBox.test.tsx` › shows the new tweet on my cached profile… |
| Backend/frontend disagreed on `josé@ana` | `test_extract_mentions[josé@ana]`, `mentions.test.tsx` › matches the backend boundary rule… |
| Composer focus raced with rendering on slow CI | `ComposeBox.test.tsx` › focuses the composer… |
