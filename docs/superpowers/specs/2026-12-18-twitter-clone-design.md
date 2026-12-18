# Twitter Clone ("Flock") — Design

Date: 2026-12-18
Status: Approved (2026-12-18), implemented. Deviations made during the build are listed in §17 "Changes during implementation"; where the two disagree, §17 and the code win.

## 1. Intent

Deliver a 72-hour technical challenge: a full-stack Twitter/X clone.
The evaluators grade not only the product but the **process**: a public GitHub
repo whose un-squashed commit history shows a logical, incremental, test-backed
build directed with agentic coding tools.

Rubric weights drive priorities: Functionality 25%, Testing 25% (backend
coverage 85%+, meaningful frontend tests), Code quality 20%, Process 15%,
Documentation 10%, Bonus 5%. Anything that risks the Runbook not working
end-to-end is the worst possible failure (points deducted directly from
Functionality).

## 2. Goals, non-goals, anti-goals

### Goals
- Every required feature in the challenge (auth, tweets, timeline with
  pagination, follow/unfollow, like/unlike with counters, followers/following
  lists, user search, mobile-first responsive UI).
- Full test pyramid: backend unit + integration (≥85% coverage enforced),
  frontend integration tests for login / create tweet / follow, Playwright E2E
  covering at least the authentication flow.
- Realistic seed: 12 users with tweets, follows, cross-likes, mentions.
- Bonus: **Docker Compose** (whole stack, one command) and **Notifications**
  (follow, like, mention; unread badge with polling).
- Spec-Driven Development: each feature has a written spec committed before
  its tests and implementation.
- Fine-grained Conventional Commits that tell the build story.
- Bilingual README (`README.md` English, `README.es.md` Spanish) with a
  Runbook that works with zero manual intervention.

### Non-goals
- Retweets, quote tweets, reply threads, hashtags, DMs, image uploads,
  real-time push, email verification, password reset, username changes,
  avatar uploads (avatar is a generated placeholder).
- Production deployment / hosting.

### Anti-goals (would be failures even if features "work")
- A Runbook step that fails or needs an undocumented action.
- Squashed or giant commits; tests all added at the end.
- Hollow tests written to inflate coverage.
- Third-party auth (Firebase, Supabase, Auth0, allauth social, etc.).
- A desktop-first layout that is merely "squeezed" on mobile.

## 3. Constraints

- Backend: Python 3.12, Django 5.2 LTS, Django REST Framework.
- Database: PostgreSQL 16 in Docker (pinned image). The local path supports any 16+ (author has 18).
- Frontend: React 18 + TypeScript, built with Vite. Node 22 LTS is the documented
  version (`.nvmrc`, Docker image); Node 24 also verified on the author's machine.
- Custom auth built on Django's own `auth` and `sessions` framework
  (in-framework, not a third-party service).
- Developer machine: Windows 11 with Git, Python 3.12, Node 24, Docker 29,
  PostgreSQL 18 available. Runbook must work on Windows, macOS and Linux.
- Language: all code, commits and specs in English. README in English and Spanish.
- Deadline: 72 calendar hours from challenge receipt.

## 4. Approaches considered

### 4.1 Backend framework
| Option | Trade-off | Decision |
|---|---|---|
| **Django + DRF** | Batteries included: ORM, migrations, password hashing, sessions, CSRF, admin, test client. Least custom infra to test. | **Chosen** |
| FastAPI + SQLAlchemy + Alembic | Lighter/async, but auth, sessions, migrations wiring and test fixtures are hand-assembled: more code to own and cover. | Rejected |
| Java (Spring Boot) | Author's home stack, but far more boilerplate (entities, DTOs, config, security filter chain) for a 72h scope; slower iteration with AI tooling. | Rejected; justified in README |

### 4.2 Authentication transport
| Option | Trade-off | Decision |
|---|---|---|
| **httpOnly session cookie + CSRF** | Token unreachable from JS (XSS-resistant), server-side revocation on logout, Django-native, simple tests. Requires same-origin (Vite proxy) and CSRF header handling. | **Chosen** |
| Self-issued JWT (access + refresh) | Common in SPAs, but storage, refresh rotation and revocation must be hand-built. | Rejected |

### 4.3 Timeline model
| Option | Trade-off | Decision |
|---|---|---|
| **Fan-out on read** | One indexed query (own + followed authors, ordered by `(created_at, id)` desc). Always consistent with deletes/unfollows. Doesn't scale to celebrity-size graphs. | **Chosen** |
| Fan-out on write (`timeline_entries`) | How Twitter scales, but follow/unfollow/delete require backfill/cleanup; more bugs for no benefit at this size. | Rejected |
| Hybrid | Only justified by scale. | Documented in README as "how this would scale" |

### 4.4 Notification delivery
| Option | Trade-off | Decision |
|---|---|---|
| **Unread badge + polling (~30 s) + `/notifications` page** | Simple, robust, trivially testable, no ASGI. | **Chosen** |
| SSE push | Instant, but needs ASGI server and long-lived connections; riskier to test. | Rejected (README: future work) |

## 5. Architecture

Monorepo:

```
/
├── backend/                 Django project
│   ├── config/              settings (env-driven), urls, wsgi
│   ├── apps/
│   │   ├── accounts/        User model, auth endpoints, profiles, search
│   │   ├── social/          Follow model, follow/unfollow, followers/following
│   │   ├── tweets/          Tweet, Like, timeline, user tweets
│   │   └── notifications/   Notification model, list/mark-read/unread-count
│   │   (each app: models.py, services.py, serializers.py, views.py, urls.py, tests/)
│   ├── seed/ or apps/*/management/commands/seed.py
│   ├── pyproject.toml       deps, ruff, pytest, coverage config
│   └── Dockerfile
├── frontend/                Vite + React + TS
│   ├── src/
│   │   ├── api/             typed fetch client (CSRF aware), endpoint modules
│   │   ├── features/        auth, tweets, profile, search, notifications
│   │   ├── components/      shared UI (Avatar, Layout, NavBar, Button…)
│   │   ├── routes/          route definitions + RequireAuth guard
│   │   └── test/            MSW handlers, test utils
│   ├── e2e/                 Playwright specs
│   └── Dockerfile
├── docs/
│   ├── specs/               SDD feature specs (NN-feature.md)
│   └── superpowers/         design + implementation plan
├── docker-compose.yml
├── .env.example
├── .github/workflows/ci.yml
├── README.md / README.es.md
```

**Layering in the backend:** views are thin (parse/validate via serializers,
check permissions, call a service, serialize the result). Business rules
(follow, like, tweet creation with mention parsing, notification creation and
removal) live in `services.py` functions so they're unit-testable without
HTTP. No Django signals for business logic (explicit > implicit).

**Same-origin:** in development the Vite dev server proxies `/api` to Django,
so the browser sees a single origin: cookies are `SameSite=Lax`, no CORS needed.
In Docker, the frontend container runs the Vite dev server with the proxy target
pointed at the `backend` service.

## 6. Data model

All tables have a `created_at` (auto, indexed where used for ordering).

**User** (custom, extends `AbstractUser`; set as `AUTH_USER_MODEL` in the very
first migration)
- `email`: unique, case-insensitive (stored lowercased); the login identifier (`USERNAME_FIELD = "email"`).
- `username`: unique, case-insensitive; 3–15 chars, `^[A-Za-z0-9_]+$`; a reserved list
  (`login`, `register`, `search`, `notifications`, `settings`, `api`, `admin`, …) is
  rejected because profiles live at `/:username`. *(builder-check call)*
- `display_name`: 1–50 chars.
- `bio`: 0–160 chars, blank allowed.
- Avatar: no field. The frontend renders a placeholder (initials on a colour
  derived deterministically from the username).

**Tweet**
- `author` FK → User (CASCADE), `text` 1–280 chars after trimming (whitespace-only rejected), `created_at`.
- Index `(author_id, created_at DESC, id DESC)`.
- Hard delete; cascades to likes and notifications (there is no Mention table; see §7).

**Follow**
- `follower` FK → User, `following` FK → User, `created_at`.
- Unique `(follower, following)`; DB check constraint `follower != following`.

**Like**
- `user` FK → User, `tweet` FK → Tweet, `created_at`. Unique `(user, tweet)`.

**Notification**
- `recipient` FK → User, `actor` FK → User, `verb` ∈ {`follow`, `like`, `mention`},
  `tweet` FK → Tweet (nullable; set for like/mention), `read_at` nullable, `created_at`.
- Unique `(recipient, actor, verb, tweet)` (Postgres `NULLS NOT DISTINCT` or a
  partial unique index for follow), so repeated actions never duplicate.
- Index `(recipient_id, created_at DESC)` and partial index on unread.

## 7. Behaviour rules

- **Follow/unfollow** are idempotent (`POST` twice = still following, 2xx).
  Self-follow → 400. Following creates a `follow` notification; unfollowing
  deletes it.
- **Like/unlike** idempotent. Liking creates a `like` notification for the
  author unless the liker is the author; unliking deletes it.
- **Mentions**: on tweet creation, extract `@username` tokens
  (`(?<![\w@])@([A-Za-z0-9_]{3,15})`), match existing users case-insensitively,
  dedupe, exclude the author, cap at 10 per tweet; create one `mention`
  notification each. Mentions are **not** stored in their own table: they exist only as
  notifications. The frontend linkifies every `@token` matching the pattern; a token for
  a non-existent user leads to a friendly "This account doesn't exist" profile page.
  *(builder-check call: simpler schema, no extra query per tweet)*
- **Delete tweet**: only the author; others get 403; missing → 404.
- **Timeline**: tweets by the current user **and** the users they follow,
  newest first, cursor-paginated (20/page), ordering `(-created_at, -id)`.
  Empty timeline shows a prompt linking to search/"who to follow".
- **User tweets** (profile): same pagination, that user's tweets only.
- **Search**: `q` (trimmed, 1–50 chars) matched with `icontains` on username or
  display_name; username-prefix matches ranked first, then alphabetical;
  paginated 20/page; current user excluded. Each result carries `is_following`.
- **Tweet payload** includes `like_count` and `liked_by_me`, computed with
  `annotate(Count)` / `Exists` (no N+1), plus the author's public summary.
- **User payload** (profile): username, display_name, bio, created_at,
  follower_count, following_count, tweet_count, `is_following`, `is_me`.

## 8. API (all under `/api`, JSON)

| Method & path | Auth | Purpose |
|---|---|---|
| GET `/auth/csrf/` | – | Sets CSRF cookie |
| POST `/auth/register/` | – | email, username, display_name, password → creates user and logs in (201) |
| POST `/auth/login/` | – | email, password → session (200) / 400 generic "invalid credentials" |
| POST `/auth/logout/` | ✔ | Flushes session (204) |
| GET `/auth/me/` | ✔ | Current user |
| PATCH `/auth/me/` | ✔ | Update display_name, bio |
| GET `/users/?q=` | ✔ | Search |
| GET `/users/suggestions/` | ✔ | Up to 5 "who to follow" users (not self, not followed; most followers first) |
| GET `/users/{username}/` | ✔ | Profile |
| GET `/users/{username}/tweets/` | ✔ | User's tweets (cursor) |
| GET `/users/{username}/followers/` | ✔ | Followers (paginated) |
| GET `/users/{username}/following/` | ✔ | Following (paginated) |
| POST / DELETE `/users/{username}/follow/` | ✔ | Follow / unfollow |
| GET `/timeline/` | ✔ | Home timeline (cursor) |
| POST `/tweets/` | ✔ | Create tweet (201) |
| GET `/tweets/{id}/` | ✔ | Single tweet |
| DELETE `/tweets/{id}/` | ✔ owner | Delete (204) |
| POST / DELETE `/tweets/{id}/like/` | ✔ | Like / unlike; returns `like_count`, `liked_by_me` |
| GET `/notifications/` | ✔ | List (paginated), newest first |
| GET `/notifications/unread-count/` | ✔ | `{count}` (polled) |
| POST `/notifications/mark-read/` | ✔ | Marks all as read (204) |

Conventions: unauthenticated → **401** (custom session authentication class
that sets a `WWW-Authenticate` header so DRF returns 401, not 403); validation
errors → 400 with DRF field-error shape; login and register throttled
(DRF scoped throttle, e.g. 10/min). All browsing endpoints require auth.

## 9. Authentication details

- Django `authenticate()` / `login()` / `logout()`; `login()` rotates the
  session key (prevents session fixation).
- Passwords hashed with Django's default PBKDF2; Django password validators
  (min length 8, common-password, numeric-only, similarity).
- Cookies: session `HttpOnly`, `SameSite=Lax`, `Secure` when `DEBUG=False`.
  CSRF cookie readable by JS; the API client sends it as `X-CSRFToken` on unsafe methods.
- Frontend: `AuthProvider` loads `/auth/me/` on boot; `RequireAuth` route
  guard redirects to `/login` (preserving the intended path); any 401 from
  the API clears auth state and redirects.

## 10. Frontend

- Stack: React 18, TypeScript, Vite, React Router, TanStack Query (cache +
  `useInfiniteQuery` for infinite scroll via IntersectionObserver),
  Tailwind CSS. Forms with plain controlled components + server error display.
- Routes: `/login`, `/register`, `/` (compose box + timeline),
  `/search`, `/notifications`, `/settings/profile`, `/:username`,
  `/:username/followers`, `/:username/following`.
- Compose: live character counter (280), disabled when empty/over limit,
  optimistic insert at top of timeline on success.
- Tweet card: avatar placeholder, display name, @username, relative time,
  text with linked mentions, like button + count (optimistic toggle),
  delete (own tweets, with confirm).
- **Mobile-first responsive layout** (Tailwind `sm` = 640px, `lg` = 1024px):
  - < 640px: single column, top bar, fixed bottom tab bar (Home, Search,
    Notifications with badge, Profile), floating compose button.
  - 640–1024px: left icon-only nav rail + main column.
  - > 1024px: left nav with labels, main column, right sidebar (search box +
    "who to follow").
- Unread badge: `useQuery` on `/notifications/unread-count/` with
  `refetchInterval: 30000`; visiting `/notifications` marks all read.

## 11. Testing strategy (test pyramid)

**Backend — pytest + pytest-django + factory_boy + pytest-cov**
- Unit: model validation/constraints (username rules, 280 limit, self-follow
  constraint, uniqueness), services (follow/like/mention/notification logic,
  timeline query composition), mention parser.
- Integration: every endpoint via DRF `APIClient` against Postgres: happy
  paths, auth required (401), ownership (403), validation (400), pagination
  correctness (no duplicates/gaps across pages), query-count assertions on
  timeline (`django_assert_max_num_queries`).
- E2E-style backend test: register → me → logout → me (401) → login → me, via
  the real session/CSRF flow (`enforce_csrf_checks=True`).
- Coverage gate: `--cov-fail-under=85`, run in CI.

**Frontend — Vitest + React Testing Library + MSW**
- Integration tests of main flows rendering real routes with mocked network:
  login (success, invalid credentials, redirect to intended page), register,
  create tweet (counter, limit, appears in timeline), follow/unfollow toggle
  on profile, like toggle, route guard redirect.
- Unit tests for pure helpers (mention linkifier, relative time, avatar colour).

**E2E — Playwright** against the real stack (Django + Vite, dedicated
`*_e2e` database flushed and seeded before the run):
- Auth flow (required): register → lands on home → logout → login → home.
- Core flow: create tweet → appears; visit another user → follow → their
  tweet appears on home; like → counter increments.
- One run at mobile viewport (390×844) to confirm the responsive nav.

**CI**: GitHub Actions with jobs for backend (ruff + pytest with Postgres
service + coverage gate), frontend (eslint + tsc + vitest), and e2e (Playwright).

## 12. Seed

`python manage.py seed` (idempotent: if data already exists it prints a notice and
**exits 0**, so Docker restarts never fail; `--reset` wipes app data first). Deterministic (fixed random seed). Creates 12 users with
hand-written realistic names/bios, ~10–20 tweets each spread over the past
three weeks (some with `@mentions`), a non-trivial follow graph, cross-likes,
and the resulting notifications, all through the service layer so the data
obeys the same rules as the app. All seed users share password `password123`;
the demo account is `demo@flock.dev` (username `demo`), which follows
enough people to have a full timeline and has unread notifications.

## 13. Docker & Runbook

- `docker-compose.yml`: `db` (postgres:16 with healthcheck), `backend`
  (waits for db, runs `migrate`, runs `seed` (no-op if already seeded),
  then `runserver 0.0.0.0:8000`), `frontend` (Vite dev server on 5173,
  proxy → `backend:8000`). `docker compose up --build` → open
  `http://localhost:5173` and log in with the demo user.
- Local path documented as alternative: create Postgres DB, venv + `pip install`,
  `migrate`, `seed`, `runserver`; `npm ci`, `npm run dev`.
- `.env.example` lists every variable (`DJANGO_SECRET_KEY`, `DJANGO_DEBUG`,
  `DJANGO_ALLOWED_HOSTS`, `DATABASE_URL`, `CSRF_TRUSTED_ORIGINS`,
  `VITE_API_PROXY_TARGET`, …) with descriptions and example values.
- README sections: Runbook (prerequisites with exact versions, install, seed,
  run, test, env vars, credentials), Technical decisions (stack and why not
  Java, timeline & follow graph, auth, notifications design, trade-offs &
  limitations, how it would scale, AI tools used and how).

## 14. Development process (SDD + commits)

- For each feature: commit `docs(spec): …` (the spec in `docs/specs/NN-*.md`
  with acceptance criteria, API contract, edge cases) → `test(…): …` (failing
  tests) → `feat(…): …` (implementation) → `refactor`/`fix` as needed.
  Frontend follows the same rhythm per feature.
- Conventional Commits, small and coherent, never squashed, everything on `main`.
- **No `Co-Authored-By` trailers** in commits (author's decision). AI usage is
  documented in the README instead: built with Claude Code, model Claude Opus 5.5
  (`claude-opus-5-5`), and how it was directed (SDD specs, plans, subagents, reviews).
- Time budget: close to the full 72 h available, so the plan covers the full scope.
  If time runs short, cut in this order: mobile Playwright run → Spanish README →
  notifications → Docker. Required features and tests are never cut.
- Order: scaffolding (backend, frontend, tooling, CI) → auth → profiles →
  tweets → follows → timeline → likes → search → notifications → seed →
  responsive polish → E2E → Docker → README/Runbook → cleanup.
- GitHub repo created later with `gh` (public), with the user's confirmation before pushing.

## 15. Reference material

- The original challenge brief is committed verbatim at `docs/challenge.md`; the plan
  must be checked against it (sections 2 and 8 were written from it).
- Followers/following/search/notifications use page-number pagination (20/page);
  timelines use cursor pagination. *(builder-check call)*

## 16. Left to the builder

- Exact library minor versions (pinned in lockfiles), env loader choice
  (e.g. `django-environ`), Tailwind version, component breakdown, visual
  styling details, seed content wording, CI caching details, how Playwright
  boots the servers (`webServer` config vs script).

## 17. Changes during implementation

Sections 1–16 are kept as approved, as the record of what was decided up front. This section lists every place where the build departed from them, why, and the commit that made the change.

### Stack and tooling
| Approved | As built | Why | Commit |
|---|---|---|---|
| React 18 | **React 19** | The Vite template default; Testing Library 16, TanStack Query 5 and React Router 6 all support it | `01da22b` |
| Dev database: local PostgreSQL | Dockerized `postgres:16` on host port **5433** (later, the Compose `db` service) | The local superuser password was unknown, and this avoids touching the author's PostgreSQL 18. The Runbook documents both paths | `012f89e` |
| — | `@testing-library/jest-dom` pinned to **v6** | v8 requires Vitest 4 as a peer, which conflicts with Vitest 3 | `7c6dfc3` |
| — | Fast MD5 password hasher **in tests only** | PBKDF2 is deliberately slow: the suite went from 45 s to 2 s | `c59ab2b` |
| CI on Node 20-based actions | checkout v5, setup-python v6, setup-node v5, upload-artifact v5 | GitHub deprecated Node 20 runners for actions | (`ci: upgrade GitHub Actions…`) |

### Backend
| Approved (§) | As built | Why | Commit |
|---|---|---|---|
| Login/register throttled at 10/min (§8) | Same default, now configurable via **`AUTH_THROTTLE_RATE`** | The E2E suite logs in many times per minute; it runs with `1000/min` | `8eb0ae1` |
| `POST /notifications/mark-read/` marks all as read (§8, §10) | Accepts **`{up_to_id}`** and marks only notifications with `id <= up_to_id` | Final review: a notification arriving between loading the page and marking it read was marked read without ever being shown | `77f14f8` |
| Notifications page-number paginated (§15) | **Cursor-paginated** (`-created_at, -id`), like timelines | Final review: new notifications arrive at the top, so page-number "Load more" could repeat rows. Followers, following and search stay page-numbered, and the client dedupes them | `77f14f8`, `0c98028` |
| Mention regex `(?<![\w@])@…` (§7) | `(?<![A-Za-z0-9_@])@([A-Za-z0-9_]{3,15})`, identical in backend and frontend | Python `\w` is Unicode-aware but JS `\w` is ASCII-only, so `josé@ana` was linked in the UI without notifying anyone | `03b2bf7` |
| `like_count` via `annotate(Count)` (§7) | **Correlated `COUNT` subquery** | `JOIN` + `GROUP BY` makes Postgres group every candidate tweet before the page `LIMIT` | `b911d02` |
| "Ties broken by `-id`" (§7, §12 of spec 05) | Wording corrected: DRF's cursor stores a position on `created_at` and an offset for ties; `-id` makes the order of ties deterministic | Documentation accuracy (behaviour unchanged and tested) | `77f14f8` |
| — | `register_user` maps a DB unique-constraint violation to a **400** field error | Two concurrent sign-ups can both pass the serializer's pre-check; the loser got a 500 | `fdee437` |
| User-tweets route in `apps/social` (plan) | Lives in `apps/tweets/urls.py` (`users/<username>/tweets/`) | Keeps the view and its route in the app that owns tweets | `97d0290` |
| — | `GET /users/suggestions/` (added to §8 during planning) | The "Who to follow" sidebar and empty-timeline state needed an endpoint; `suggestions` is a reserved username | `5e33ec3` |

### Seed (§12)
| Approved | As built | Why | Commit |
|---|---|---|---|
| Skip if seeded; `--reset` wipes first | Also **refuses with a clear error** if a seed handle or email belongs to a real account, and runs **`--reset` and the re-seed in one transaction** | Previously this crashed with an `IntegrityError`, and a failure half-way through `--reset` left an empty database | `a6bb162` |
| — | Notifications **backdated** to just after the event that caused them | They all showed "now" while their tweets were weeks old | `a6bb162` |

### Frontend (§10)
| Approved | As built | Why | Commit |
|---|---|---|---|
| Separate `SideNav` + `BottomNav` | **One `<nav aria-label="Primary">`** whose layout changes with CSS (bottom bar → icon rail → labelled sidebar); one account menu positioned by breakpoint | One set of links for screen readers and tests, with no duplicated DOM | `3e98da7` |
| — | Primary nav moved out of a `hidden sm:block` wrapper | **Bug caught by the Playwright phone test:** phones had no navigation at all (jsdom ignores CSS, so the integration tests couldn't see it) | `1347b46` |
| — | Brand logo raised above the nav rail's backdrop blur | Visual check of the screenshots at 375/768/1280 px: the logo was blurred on tablet and desktop | `a1dc8be` |
| Following someone refreshes the suggestions | Suggestions are **not** refetched after a follow | A just-followed user stays in the card as "Following" instead of vanishing under the cursor | `e6037f5` |
| Posting updates the home feed | Also prepends to the author's **own profile feed** | Final review: within the 15 s cache window, the profile said N+1 tweets but listed N | `5041287` |
| Composer focused from an effect | `autoFocus` during mount | The effect raced with rendering on slower CI machines (flaky test) | `20aacc9` |
| — | Tests build their `QueryClient` from the app's own defaults | Caching bugs (like the one above) didn't reproduce in tests while they used different defaults | (`refactor(frontend): share query client defaults…`) |

### Testing and docs
- E2E tests run on their own ports (8001/5174) against `flock_e2e`, which is re-seeded every run. The notifications test arranges its own unread mention through the API, so it doesn't depend on test order (`7c6dfc3`).
- [`docs/testing.md`](../../testing.md) maps every test file to what it covers and traces acceptance criteria to tests (`612de72`).
- References to the company that issued the challenge were removed from the current docs at the author's request (`066c595`).

### Added after delivery: profile photos ([spec 09](../../specs/09-avatars.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Avatar is a generated placeholder; avatar uploads were a non-goal (§2) | **Profile photo upload**, stored as 96 px + 800 px square JPEGs, plus a Twitter-style **full-size preview**. Initials remain the fallback | The author asked for it after trying the app. Two renditions keep feeds light while the preview stays sharp | backend `fbcdecb`, frontend `fb80393` |
| — | Local-disk media through Django storage (`/media/`, a Docker volume), with `django-storages` documented for production | Zero-setup Runbook: no cloud account or credentials needed | same |
| — | Tests run with Node's `FormData`/`File`/`Blob` | jsdom's classes can't be serialized by Node's fetch, so multipart uploads never reached MSW | `b3c9995` |

### Added after delivery: tweet images, bonus "Image uploads" ([spec 10](../../specs/10-tweet-images.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Image uploads were a non-goal (§2) | **One image per tweet**, scaled to ≤ 1600 px on the longest side (no crop), with width/height returned. Text becomes optional when an image is attached; a DB constraint requires text or an image | Author's request. One image keeps the scope testable, and the model can grow to several later | backend `580c60d`, frontend `2b2f6d9` |
| Avatar-specific processing | A **shared image pipeline** (`apps/core/images.py`) used by avatars and tweet images | One place to validate, orient, flatten and encode uploads | `aec7543` |
| — | The frontend async-query timeout raised to 3 s | Tests that pass alone timed out under the parallel full-suite load | `df3a478` |

### Added after delivery: bookmarks ([spec 11](../../specs/11-bookmarks.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Not in scope | **Private bookmarks**: a `Bookmark(user, tweet)` table, idempotent toggles, `bookmarked_by_me` via `EXISTS`, and `/bookmarks` ordered and cursor-paginated by **save time** | Author's request, modelled on X: no counter, no notification | backend `e8f90ef`, frontend `1a8d363` |
| Reserved usernames (§6) | `bookmarks` added | The page lives at `/bookmarks`, next to `/:username` | `e8f90ef` |
| 4 primary nav items (spec 00) | A 5th "Bookmarks" item on tablet/desktop only; on phones it's in the account menu | Keeps the phone tab bar at 4 icons, as on X | `1a8d363` |

### Added after delivery: dark mode ([spec 12](../../specs/12-dark-mode.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Light theme only; Tailwind neutrals used directly | **System / Light / Dark** themes on **semantic colour tokens** (CSS variables), with every component migrated and a source-scan test forbidding hard-coded neutrals; an inline no-flash script | Author's request. Tokens make dark mode complete by construction instead of a sprinkle of `dark:` classes | `4e33463`, tests `4899b0f`, E2E `1373989` |

### Bug found by the author while testing: the notifications badge didn't clear
| Before | After | Why | Commits |
|---|---|---|---|
| `mark-read` bounded by `up_to_id` (`id <= newest shown id`) | Bounded by **`up_to` = the `created_at` of the newest notification shown** (`created_at <= up_to`) | Ids don't have to follow `created_at`: the seed backdates notifications, so an older notification with a higher id was never marked read and the badge stuck at 1. The list is ordered by time, so "seen" must be bounded by time too | tests `test(notifications): reproduce badge stuck…`, fixes `fix(notifications): bound mark-read by created_at…`, `fix(frontend): mark notifications read up to the newest one shown, by time` |

### Added after delivery: tweet search ([spec 13](../../specs/13-tweet-search.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Search = users only (§7, spec 06) | Search page with **People / Tweets** tabs; tweets matched by **PostgreSQL full-text search** (`simple` config, web-search syntax) over a **GIN index**, with a query-plan test | Author's request. Full text instead of `ILIKE` gives whole-word matching, phrases and exclusion, and is indexable | `feat(tweets): add full-text tweet search…`, `feat(frontend): search tweets from a Tweets tab…` |

### Added after delivery: @mention autocomplete ([spec 14](../../specs/14-mention-autocomplete.md))
| Approved | As built | Why | Commits |
|---|---|---|---|
| Mentions typed by hand | **Autocomplete in the composer** (ARIA combobox, up to 5 users from the existing user search, keyboard and pointer), no backend change | Author's request, modelled on X. It reuses the backend's mention boundary rule so what you pick is what notifies | `feat(frontend): autocomplete @mentions in the composer` |
| Composer is a plain `textbox` | The composer has `role="combobox"`; tests query it by that role | The correct accessible contract for a text field with a suggestion list | same |
| Mentions only coloured once posted | **Live highlight while composing** (an `aria-hidden` backdrop behind a transparent textarea), with a shared `splitMentions()` used for both the highlight and the posted links | Author's request: matches X, and one rule means what's blue is what links | `feat(frontend): highlight @mentions in brand blue while composing` |
