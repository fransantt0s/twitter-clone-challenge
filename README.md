# Flock: a Twitter/X clone

**English** · [Español](README.es.md)

Flock is a full-stack Twitter/X clone built for a 72-hour technical challenge:
**Django + Django REST Framework + PostgreSQL** on the backend, **React + TypeScript + Vite** on the frontend.

**Repository:** https://github.com/fransantt0s/twitter-clone-challenge

### Required features (all implemented)
- **Authentication:** register, log in and log out with custom session-cookie auth (no third-party auth), route protection, and a profile with a unique username, bio and avatar.
- **Tweets:** post up to 280 characters (emoji count as one), delete your own, and a home timeline of the people you follow with infinite scroll (cursor pagination).
- **Social:** follow/unfollow, like/unlike with visible counters, followers and following lists on every profile.
- **Search:** find users by name or username.
- **Responsive, mobile-first:** a bottom tab bar on phones (< 640px), an icon rail on tablets (640–1024px), and a full sidebar on desktop (> 1024px).

### Bonus features from the brief (3 of 5)
| Bonus | What we built | Spec |
|---|---|---|
| **Notifications** | Follow, like and @mention events; deduplicated; retracted when you undo; no self-notifications; unread badge polled every 30 s; opening the page marks as read only what you've seen | [07](docs/specs/07-notifications.md) |
| **Docker** | `docker compose up --build` brings up PostgreSQL, backend and frontend, migrates and seeds by itself; uploads persist in a volume | [design §13](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) |
| **Image uploads** | Attach one image to a tweet (or post just an image). It's validated by content, scaled to ≤ 1600 px without cropping, served with its dimensions (no layout shift), and opens full size on tap | [10](docs/specs/10-tweet-images.md) |

### Extras beyond the brief
| Extra | What it does | Spec |
|---|---|---|
| **Profile photos** | Upload, replace or remove your photo. It's stored as 96 px + 800 px square renditions (EXIF-aware), shown everywhere, with initials as the fallback | [09](docs/specs/09-avatars.md) |
| **Photo preview** | Tap a profile photo or a tweet image to open an accessible full-screen lightbox | [09](docs/specs/09-avatars.md) |
| **Bookmarks** | Privately save tweets for later (no counter, no notification), listed by when you saved them | [11](docs/specs/11-bookmarks.md) |
| **Tweet search** | People / Tweets tabs. Tweets are matched with **PostgreSQL full-text search** (whole words, `"phrases"`, `OR`, `-exclude`) over a GIN index | [13](docs/specs/13-tweet-search.md) |
| **@mention autocomplete** | Type `@` in the composer for a keyboard- and screen-reader-friendly suggestion list (ARIA combobox) | [14](docs/specs/14-mention-autocomplete.md) |
| **Live mention highlighting** | `@mentions` turn blue while you type, using the same rule that later turns them into links | [14](docs/specs/14-mention-autocomplete.md) |
| **Dark mode** | System / Light / Dark. Semantic colour tokens, with a test that forbids hard-coded colours; no white flash on load | [12](docs/specs/12-dark-mode.md) |
| **Who to follow** | Suggestions in the sidebar and in the empty timeline | [06](docs/specs/06-search.md) |

### Engineering extras
- **CI on every push** (GitHub Actions): ruff, pytest with an 85% coverage gate, eslint, tsc, Vitest with coverage, and Playwright end-to-end tests on real Django + Vite + PostgreSQL.
- **Spec-driven history:** every feature went spec → failing tests → implementation, each in its own commit, never squashed. See the [design doc](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) and its §17 changelog.
- **[Testing guide](docs/testing.md):** maps every test file to what it covers, and traces acceptance criteria to tests.
- **Hardening:**
  - idempotent likes, follows and bookmarks (safe under double clicks and races);
  - cursor pagination that stays stable while new rows arrive;
  - a 400 instead of a 500 on concurrent sign-ups;
  - query-count tests against N+1;
  - a query-plan test that keeps search on its index.

**Tests:** 220 backend tests (98.6% coverage, CI fails below 85%), 148 frontend integration tests (97.2% line coverage) and 17 Playwright end-to-end tests (desktop and mobile).

---

## Runbook

### Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | cloning |
| **Docker** + Compose v2 | Docker **25+** (tested with 29.3) | the quick start |
| Python | **3.12** | local setup / running tests outside Docker |
| Node.js | **22 LTS** (24 also tested) | local setup / frontend tests |
| PostgreSQL | **16+** (Docker uses 16; 18 tested locally) | local setup only |

### Quick start with Docker (recommended)

```bash
git clone https://github.com/fransantt0s/twitter-clone-challenge.git
cd twitter-clone-challenge
docker compose up --build
```

Open **http://localhost:5173** and log in with `demo@flock.dev` / `password123`.

No `.env` is needed. On first start the backend container runs the migrations and the seed by itself. The seed is idempotent, so restarts don't duplicate data.

> [!IMPORTANT]
> **Ports.** The Docker PostgreSQL is published on host port **5433**, not 5432, so it doesn't clash with a PostgreSQL already installed on your machine. Inside the Compose network the services still use `db:5432`.
> - To connect from your host: `psql -h localhost -p 5433 -U flock flock` (password `flock`).
> - If you change the mapping to `5432:5432`, stop your local PostgreSQL first, or the container won't start ("port is already allocated").
> - Ports **5173** (frontend) and **8000** (API) must also be free.

Useful commands:

```bash
docker compose exec backend python manage.py seed --reset   # wipe and re-seed demo data
docker compose exec backend python -m pytest                # backend test suite inside Docker
docker compose down -v                                       # stop and delete the database volume
```

### Local setup (without Docker)

**1. Database.** Create the role and the two databases (`flock` for the app, `flock_e2e` for the end-to-end suite) as a PostgreSQL superuser:

```bash
psql -U postgres -c "CREATE ROLE flock WITH LOGIN PASSWORD 'flock' CREATEDB;"
psql -U postgres -c "CREATE DATABASE flock OWNER flock;"
psql -U postgres -c "CREATE DATABASE flock_e2e OWNER flock;"
```

`CREATEDB` is required because pytest creates a throwaway `test_flock` database.

*No local PostgreSQL?* Run only the Docker database with `docker compose up -d db`, and in `.env` use port `5433` in `DATABASE_URL` and `E2E_DATABASE_URL`.

**2. Environment.** From the repository root:

```bash
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

**3. Backend** (terminal 1):

macOS / Linux:
```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver        # http://localhost:8000
```

Windows (PowerShell):
```powershell
cd backend
py -3.12 -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver        # http://localhost:8000
```

**4. Frontend** (terminal 2):

```bash
cd frontend
npm ci
npm run dev                       # http://localhost:5173
```

Open **http://localhost:5173**. Vite proxies `/api` to Django, so the browser only ever talks to one origin.

### Seed data

```bash
python manage.py seed            # creates demo data; skips (exit 0) if it already exists
python manage.py seed --reset    # deletes all non-superuser accounts and their content, then re-seeds
```

The seed creates 12 users with hand-written bios, 122 tweets spread over the last three weeks (some with @mentions), 69 follows, cross-likes and the resulting notifications. Everything goes through the same service layer as the app, and the output is deterministic (fixed random seed).

### Running the tests

| Suite | Command (from) | Notes |
|---|---|---|
| Backend: unit + integration + E2E-style auth flow | `python -m pytest` (`backend/`, venv active) | Prints coverage; **fails below 85%** |
| Frontend: integration (Vitest + Testing Library + MSW) | `npm test` (`frontend/`) | `npm run coverage` for the coverage report (70% gate) |
| Frontend: lint and types | `npm run lint && npm run typecheck` (`frontend/`) | |
| End-to-end (Playwright) | `npx playwright install chromium` once, then `npm run e2e` (`frontend/`) | Needs the backend venv and the `flock_e2e` database. Starts its own servers on ports 8001/5174, then migrates and re-seeds `flock_e2e` |
| Backend inside Docker | `docker compose exec backend python -m pytest` | |

CI (GitHub Actions) runs everything on every push: ruff, pytest with the coverage gate, eslint, tsc, Vitest with coverage, and Playwright.

**[`docs/testing.md`](docs/testing.md)** maps every test file to what it covers, traces the acceptance criteria to tests, and shows how to run a single test.

### Environment variables

All variables are listed in [`.env.example`](.env.example). Docker Compose sets its own values and doesn't read `.env`.

| Variable | Description | Example |
|---|---|---|
| `DJANGO_SECRET_KEY` | Django cryptographic signing key. Use a long random value in production. | `change-me-in-production` |
| `DJANGO_DEBUG` | Debug mode, the browsable API and non-`Secure` cookies. `False` in production. | `True` |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hostnames Django serves. | `localhost,127.0.0.1,backend` |
| `DATABASE_URL` | PostgreSQL URL for the app database. | `postgres://flock:flock@localhost:5432/flock` |
| `CSRF_TRUSTED_ORIGINS` | Origins allowed to make CSRF-protected requests (the frontend). | `http://localhost:5173` |
| `AUTH_THROTTLE_RATE` | Max login/register attempts per client (DRF rate syntax). | `10/min` |
| `MEDIA_ROOT` | *(optional)* Directory for uploaded profile photos and tweet images. Defaults to `backend/media/` (in Docker, a named volume). | `/var/flock/media` |
| `VITE_API_PROXY_TARGET` | Where the Vite dev server proxies `/api`. | `http://localhost:8000` |
| `E2E_DATABASE_URL` | Database the Playwright suite wipes and re-seeds on every run. | `postgres://flock:flock@localhost:5432/flock_e2e` |

### Sample credentials

Every seed user's password is **`password123`**.

| Email | Username | Notes |
|---|---|---|
| `demo@flock.dev` | `demo` | Full timeline and unread notifications. Doesn't follow `marta` or `lucia` yet, so you can try following someone. |
| `ana@flock.dev` | `ana` | Frontend engineer, follows and mentions `demo` |
| `juan@flock.dev` | `juan` | Backend engineer |

Others: `marta`, `lucas`, `sofia`, `diego`, `valen`, `tomas`, `camila`, `nico`, `lucia` (all `@flock.dev`).

---

## Technical decisions

### Stack: why Django + DRF + React

- **Django + DRF.** Django ships what this challenge needs: an ORM with migrations, password hashing, sessions, CSRF protection, an admin and a test client. DRF adds serializers, permissions, pagination and throttling. With less plumbing to write and own, the time went into features and tests.
- **Why not FastAPI.** It's lighter and async, but SQLAlchemy, Alembic, auth, sessions and test fixtures would all have to be wired by hand. That's more custom code to write and cover, for no benefit at this scale.
- **Why not Java / Spring Boot.** Java is the author's background, and Spring Boot is excellent for large, long-lived services. For a 72-hour scope it would have cost much more ceremony:
  - entities, DTOs and mappers;
  - repositories and a security filter chain;
  - verbose configuration and slower build/test cycles.

  With Python the iteration loop is shorter (edit → test in seconds), which also makes AI-assisted development faster to steer and review. The stack isn't graded; the execution is, so we picked what maximised execution in the time box.
- **React + TypeScript + Vite + TanStack Query + Tailwind.**
  - TypeScript keeps the API contract explicit (`src/api/types.ts`).
  - TanStack Query handles caching, infinite queries, polling and optimistic updates.
  - Tailwind makes mobile-first natural: unprefixed classes are the phone styles, and `sm:`/`lg:` layer the larger layouts on top.
- **PostgreSQL.** It's relational, and it gives us the features we lean on: partial indexes, `NULLS NOT DISTINCT` unique constraints and check constraints.

### Architecture

```
backend/apps/
  accounts/       custom User (email login, @username), auth endpoints, 401-returning session auth
  tweets/         Tweet, Like, mention parser, timeline queries
  social/         Follow graph, profiles, followers/following, search, suggestions
  notifications/  Notification model + services (follow/like/mention), list/unread/mark-read
  core/           pagination classes, health check, seed command
frontend/src/
  api/            typed fetch client (CSRF-aware) + one module per resource
  features/       auth, tweets, profile, search, notifications (page + its components)
  components/     shared UI and the responsive layout
```

- **Thin views, business rules in `services.py`.** Following, liking, creating a tweet with its mentions, and notifying or retracting are all plain functions. They can be unit-tested without HTTP, and the seed reuses them. There are no Django signals: side effects are explicit at the call site.
- Every feature started as a **written spec** in [`docs/specs/`](docs/specs) (API contract, rules, acceptance criteria, and later a UI section) before any test or code. See the [design doc](docs/superpowers/specs/2026-12-18-twitter-clone-design.md) and the [implementation plan](docs/superpowers/plans/2026-12-18-twitter-clone.md).

### Timeline and follow graph

- **Follow graph:** one `Follow(follower → following)` table, which is a directed edge list.
  - A unique constraint on `(follower, following)` prevents duplicates, and a DB check constraint forbids self-follows.
  - An index on `(following, created_at)` serves "my followers, newest first".
- **Timeline: fan-out on read.** A single query, served by an `(author_id, created_at DESC, id DESC)` index:

  ```sql
  WHERE author_id = :me OR author_id IN (SELECT following_id FROM social_follow WHERE follower_id = :me)
  ORDER BY created_at DESC, id DESC
  ```

  It's always consistent (unfollowing or deleting a tweet shows up immediately), needs no background workers, and is fast at this size.
- **Engagement in the same query.** `like_count` and `liked_by_me` are SQL annotations (`COUNT` + `EXISTS`), so there are no N+1 queries. Tests assert the number of queries.
- **Cursor pagination** (newest first, ties ordered by `id`). The cursor encodes a position on `created_at`, so tweets posted while you scroll can't shift later pages: infinite scroll never shows duplicates or gaps (offset pagination would). There's a test that inserts a tweet between page requests. Notifications use the same cursor pagination, for the same reason.
- **How it would scale:** fan-out on **write** (precomputed per-user timelines, e.g. Redis lists) for regular accounts, with a **hybrid** for celebrity accounts, whose tweets would be merged at read time. That needs async workers plus backfill and cleanup on follow, unfollow and delete. It isn't worth it at this size, so it's documented rather than built.

### Authentication

- **Custom session auth on Django's own auth framework**, with no third-party auth service.
  - `email` is the login identifier and `username` is the public handle. Both are unique case-insensitively (functional unique indexes on `LOWER()`).
  - Passwords are hashed with PBKDF2 and checked by Django's validators (length, common passwords, numeric-only, similarity).
- **httpOnly session cookie** (`SameSite=Lax`, `Secure` when not in debug). The token is never readable from JavaScript, unlike a JWT in `localStorage`, and logout really ends the session on the server.
- **CSRF:** the SPA reads the `csrftoken` cookie and sends it back in an `X-CSRFToken` header on unsafe requests, including login and register. Same-origin dev setup (Vite proxy) means no CORS.
- **401 vs 403:** a small `SessionAuthentication` subclass makes DRF answer **401** to anonymous requests. The SPA treats any 401 as "session expired": it clears state, redirects to `/login` and returns you to the page you were on afterwards.
- **Brute-force protection:** login and register are throttled (`10/min` by default). Login errors are generic, so they don't reveal whether an email is registered.
- **Why not JWT:** it would need a storage decision (XSS exposure), refresh rotation and a revocation list, which is complexity a same-origin web app doesn't need.

### Notifications (bonus): design decisions

The brief calls this "intentionally ambiguous". What we decided, and why (full rationale in [spec 07](docs/specs/07-notifications.md)):

- **Events:** new follower, like on your tweet, and @mention in a new tweet.
- **No self-notifications:** liking your own tweet or mentioning yourself creates nothing.
- **Deduplicated:** a unique constraint on `(recipient, actor, verb, tweet)` with `NULLS NOT DISTINCT`, so like → unlike → like can't produce two notifications.
- **Undo retracts:** unfollowing or unliking deletes the notification, and deleting a tweet cascades to its notifications.
- **Mentions** use the same regex on backend and frontend, are capped at 10 per tweet (anti-spam) and only notify existing users.
- **Delivery by polling** (the unread count every 30 s), not WebSockets/SSE. That's simpler to run (no ASGI server or long-lived connections) and to test, and a 30 s delay is fine for this product.
- **Read state:** opening the page marks as read everything **up to the newest notification it loaded**. The bound is that notification's `created_at` (`up_to`), not its id, because ids don't have to follow time. One that arrives in the meantime stays unread. This visit's rows keep their highlight.

### Testing strategy

| Layer | Tools | What it covers |
|---|---|---|
| Backend unit | pytest, factory_boy | Model constraints (case-insensitive uniqueness, self-follow, empty tweets), validators, mention parser, services (idempotency, notifications), seed |
| Backend integration | DRF `APIClient` against real PostgreSQL | Every endpoint: happy path, 400/401/403/404/429, pagination correctness, query-count assertions |
| Backend E2E-style | `APIClient(enforce_csrf_checks=True)` | csrf → register → me → logout → login → me through the real session + CSRF machinery |
| Frontend integration | Vitest, Testing Library, MSW | Real routes and providers against a mocked network: login/register/redirects/session expiry, compose (incl. emoji counting), timeline paging, optimistic likes with rollback, follow, search, notifications, badge polling |
| End-to-end | Playwright (real Django + Vite + PostgreSQL) | Register → logout → login; post; follow from search → tweets on home; like; notifications badge; **phone viewport** navigation |

The phone-viewport Playwright test caught a real bug that jsdom couldn't see: the bottom navigation was hidden on phones. It was fixed in its own commit.

### @mention autocomplete

- **Suggestions:** typing `@partial` in the composer opens a list of up to 5 matching users, using the existing user search with username prefixes first. It's debounced (150 ms), and results for an older term never replace newer ones.
- **Same rule as the backend:** the trigger uses the backend mention parser's boundary rule, so `a@b.com` never opens it, and what you pick is exactly what will notify.
- **Accessible:** it follows the ARIA **combobox** pattern (`aria-expanded`, `aria-activedescendant`, `role="listbox"`/`option`). ↑/↓ move, Enter/Tab pick, Escape closes, and a click picks too.
- **Live highlighting:** mentions turn **blue while you type**, as on X. A textarea can't colour part of its text, so an `aria-hidden` backdrop renders the same text behind a transparent textarea. One shared `splitMentions()` drives both this and the posted-tweet links, so what's blue is exactly what becomes a link.

### Tweet search

- **People / Tweets tabs** on the Search page, with the tab kept in the URL.
- **Full-text search:** tweets are matched with PostgreSQL full-text search (`websearch_to_tsquery`) using the language-agnostic **`simple`** configuration. It matches whole words in any case, and supports `"exact phrases"`, `OR` and `-exclude`. Spanish and English behave the same.
- **Indexed:** a **GIN index** on `to_tsvector('simple', text)`. A test runs `EXPLAIN` and asserts the plan uses it, so the query and the index can't drift apart.
- **Results** come from everyone, newest first, cursor-paginated, with likes, bookmarks and images and no extra queries.
- **Trade-off:** no partial-word or typo matching. At scale we'd add trigram indexes or a search engine.

### Dark mode

- **System / Light / Dark** in the account menu. *System* (the default) follows `prefers-color-scheme` live. The choice is stored in `localStorage`.
- **Semantic colour tokens:** components never hard-code neutral colours. They use tokens (`surface`, `muted`, `line`, `fg`, `fg-muted`, …) defined as CSS variables with a light and a dark value (`src/index.css`) and exposed to Tailwind with opacity support. A unit test scans the source and fails on any hard-coded `bg-white` or `text-slate-*`, so new components can't break dark mode.
- **No flash:** an inline script in `index.html` applies the theme before the first paint. A Playwright test checks the real computed background with the browser in dark mode.

### Bookmarks

- **Private, like on X:** there's no public counter and no notification. `bookmarked_by_me` is an `EXISTS` annotation in the same query as the rest of the tweet, so it only ever reflects the viewer.
- **Saved order:** `GET /api/bookmarks/` lists tweets by **when you saved them**, not when they were posted. The cursor pagination runs on the bookmark's timestamp, so saving more tweets while scrolling never repeats rows.
- **Idempotent** toggles (`POST`/`DELETE /api/tweets/{id}/bookmark/`). Deleting a tweet removes it from every bookmark list.
- **Where to find it:** a left-nav item on tablet and desktop, and the account menu on phones, so the bottom tab bar keeps 4 icons.

### Profile photos and tweet images

- **Upload:** `PUT /api/auth/me/avatar/` (multipart). Pillow decodes the actual bytes, so the extension isn't trusted: only JPEG, PNG and WebP up to 2 MB are accepted.
- **Processing:** EXIF orientation is applied, transparency flattened, and the image center-cropped to a square. It's stored as **two JPEG renditions**:
  - 96 px for feeds, lists and menus, a few KB;
  - 800 px for the profile header and the full-size preview, sharp on high-DPI screens.
- **Payloads:** every user payload carries `avatar_url` and `avatar_large_url`, read from the same row, so there are no extra queries.
- **Storage:** files go to local disk through Django's storage API, served at `/media/` (the Vite proxy forwards it like `/api`; Docker keeps them in a named volume). No cloud account is needed, so the Runbook stays zero-setup. **In production** you'd point the default storage at S3 or compatible object storage with `django-storages`. That's a settings change, not a code change.
- **Cleanup:** old files are deleted only after the database commit, so a failed request never loses the current photo.
- **Tweet images (bonus):**
  - **Posting:** one image per tweet, multipart `POST /api/tweets/` (JSON still works for text-only tweets). A tweet can be text, an image, or both, and a DB check constraint enforces "text or image".
  - **Processing:** the same shared pipeline (`apps/core/images.py`), with a 5 MB limit. The image is scaled so its longest side is at most 1600 px, **without cropping**.
  - **Layout:** the API returns `image: {url, width, height}`, so cards reserve the exact space before the image loads (no layout shift).
  - **Deletion:** deleting the tweet deletes the file after commit.

### Known trade-offs and limitations

- No replies, retweets, quotes, hashtags, DMs, email verification, password reset or username changes (out of scope). Tweets carry at most one image, and there's no alt-text input yet.
- Notifications are polled, not pushed.
- **People** search uses `ILIKE '%q%'`, which can't use a B-tree index. At scale we'd add a `pg_trgm` GIN index. **Tweet** search is full-text and indexed, but matches whole words only.
- Fan-out on read is chosen for consistency and simplicity (see above for how it would scale).
- The Docker setup is a **development** stack (Django `runserver` and the Vite dev server). A production deployment would use gunicorn behind a reverse proxy, a static frontend build, `DEBUG=False` and real secrets.
- The like counter is computed with `COUNT` on every read. A denormalized counter would be the next step at high traffic.

---

## AI tools and how they were used

The project was built with **Claude Code** (Anthropic's agentic coding CLI) running **Claude Opus 5.5** (`claude-opus-5-5`), directed by the author. The workflow:

1. **Brainstorming → design doc.** The challenge was turned into a design through a question-and-answer session: stack, auth transport, timeline model, bonus features and notification semantics. An independent reviewer agent read the design as a "builder" and raised the gaps; the answers went back into the [design doc](docs/superpowers/specs/2026-12-18-twitter-clone-design.md).
2. **Implementation plan.** The design became a [23-task plan](docs/superpowers/plans/2026-12-18-twitter-clone.md) with pinned interfaces (names, signatures, payload shapes), the exact tests per task, and a "review focus" list of edge cases most likely to bite real users (cursor stability, case-insensitive identity, emoji length, double clicks, session expiry).
3. **Spec-driven + test-driven execution.** For each feature: commit the spec, commit failing tests, then commit the implementation that makes them pass. That's why the history alternates `docs(spec)`, `test(...)` and `feat(...)`.
4. **Human review.** The author made the product and architecture decisions, reviewed the commits and steered corrections. Deviations from the plan were logged as explicit rulings.

### Execution strategy: why no per-task subagents

Claude Code can run **subagent-driven development**, where each task goes to a fresh implementer agent and a separate reviewer agent gates it before the next task starts. **That would be the ideal setup**, because it gives:

- **Fresh context per task:** later tasks don't run on a long, compacted context, so they don't drift from early decisions.
- **An independent review gate on every task:** mistakes are caught before later tasks build on them.
- **Parallelism:** independent tasks can be worked on at the same time.

We **didn't** use it, for **cost and time** reasons. Each subagent re-reads the codebase from scratch, which costs roughly 2–3× the tokens and more wall-clock time, and this was built on an individual subscription within a 72-hour window.

Instead the plan ran **inline**, in one agent session, and we compensated with:

- a fully specified plan with pinned interfaces;
- strict TDD as the per-task gate (every test watched failing before the code existed);
- a progress ledger that survives context compaction;
- one fresh-context, whole-branch review at the end.

With a larger budget we'd switch to subagent-driven execution without changing the plan.
