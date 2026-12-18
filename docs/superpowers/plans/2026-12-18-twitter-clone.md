# Flock (Twitter Clone) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full-stack Twitter clone (auth, tweets, timeline, follows, likes, search, notifications) with a full test pyramid, Docker Compose, and a bilingual Runbook, committed as a fine-grained SDD history.

**Architecture:** Monorepo with a Django + DRF JSON API (`backend/`, four apps: accounts, social, tweets, notifications, plus `core` for shared pagination/seed) over PostgreSQL, and a React + Vite + TypeScript SPA (`frontend/`) that talks to `/api` through the Vite proxy (same origin → httpOnly session cookie + CSRF header). Business rules live in `services.py` functions; views stay thin.

**Tech Stack:** Python 3.12, Django 5.2, DRF 3.16, django-environ, psycopg 3, pytest + pytest-django + pytest-cov + factory_boy, ruff · Node 22, React 18, TypeScript, Vite, React Router 6, TanStack Query 5, Tailwind CSS, Vitest + Testing Library + MSW, Playwright · PostgreSQL 16 · Docker Compose · GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-18-twitter-clone-design.md` (design) and `docs/challenge.md` (original brief). Read both.

## Global Constraints

- All code, identifiers, commit messages and specs in **English**. READMEs: `README.md` (English) + `README.es.md` (Spanish).
- **Commits: Conventional Commits, small, never squashed, on `main`. NEVER add a `Co-Authored-By` trailer.**
- SDD rhythm per feature: `docs(spec): …` commit → `test(…): …` commit (tests failing) → `feat(…): …` commit (tests green). Frontend tasks append a "UI" section to the feature's spec first.
- Tweet text: 1–280 characters after trimming; whitespace-only rejected. Length counted in Unicode code points (Python `len`, JS `[...s].length`).
- Username: 3–15 chars, `^[A-Za-z0-9_]+$`, unique case-insensitive, not in reserved list. Email unique, stored lowercased, is the login identifier. display_name 1–50. bio 0–160.
- Reserved usernames: `login, register, logout, search, notifications, settings, api, admin, home, explore, suggestions, me, static`.
- Unauthenticated API requests → **401**. Non-owner delete → 403. Validation → 400 (DRF field-error shape). Login/register throttled at `10/min` (scope `auth`) → 429.
- Timelines: cursor pagination, 20/page, ordering `("-created_at", "-id")`. Followers/following/search/notifications: page-number pagination, 20/page.
- Mention regex: `(?<![\w@])@([A-Za-z0-9_]{3,15})`; dedupe case-insensitively, exclude author, max 10 per tweet.
- Seed password for all users: `password123`; demo account `demo@flock.dev` / username `demo`.
- Breakpoints: mobile < 640px (`sm`), tablet 640–1024px, desktop > 1024px (`lg`). Mobile-first: unprefixed Tailwind classes are the mobile styles.
- Backend coverage gate: `--cov-fail-under=85`. Frontend coverage threshold: 70% lines.
- Docker Postgres image `postgres:16`; host port `5433` (avoids clashing with a local Postgres on 5432). Backend `8000`, frontend `5173`.
- Shell scripts must be LF (`.gitattributes`: `*.sh text eol=lf`): the dev machine is Windows.
- README credits: built with **Claude Code**, model **Claude Opus 5.5 (`claude-opus-5-5`)**.

## Review Focus

1. **Infinite scroll while new tweets arrive**: a tweet created between page 1 and page 2 must not shift page 2 into duplicates or gaps → Task 10 test `test_timeline_cursor_stable_when_new_tweet_inserted`.
2. **Case variants of identity**: login with `Demo@Flock.DEV`, register `DEMO` when `demo` exists → login succeeds, register 400 → Task 5/6 tests `test_username_unique_case_insensitive`, `test_login_email_case_insensitive`.
3. **Emoji / astral characters near the 280 limit**: 280 emoji must be accepted by both the backend and the compose counter, 281 rejected → Task 7 `test_tweet_280_emoji_accepted`, Task 16 `counts emoji as one character`.
4. **Double clicks on like/follow**: repeating the request must stay idempotent (one row, one notification, correct count) → Task 8 `test_like_twice_is_idempotent`, Task 9 `test_follow_twice_is_idempotent`, Task 12 `test_relike_does_not_duplicate_notification`.
5. **Session expired mid-use**: any 401 from the API must clear auth and land on `/login` keeping the intended path → Task 14 test `redirects to login on 401 and returns after login`.

---

## File Map

```
.gitattributes .gitignore .editorconfig .env.example docker-compose.yml
.github/workflows/ci.yml
docs/challenge.md  docs/specs/01-auth.md … 08-seed.md
docker/postgres/init.sql                       creates flock_e2e DB
backend/
  manage.py requirements.txt requirements-dev.txt pyproject.toml Dockerfile docker-entrypoint.sh
  conftest.py                                  shared fixtures
  config/{settings.py,urls.py,wsgi.py,asgi.py}
  apps/core/{pagination.py,views.py(health),seed_data.py,management/commands/seed.py,tests/}
  apps/accounts/{models.py,validators.py,authentication.py,serializers.py,services.py,views.py,urls.py,tests/{factories.py,…}}
  apps/social/{models.py,services.py,serializers.py,views.py,urls.py,tests/}
  apps/tweets/{models.py,mentions.py,services.py,serializers.py,views.py,urls.py,tests/{factories.py,…}}
  apps/notifications/{models.py,services.py,serializers.py,views.py,urls.py,tests/}
frontend/
  package.json vite.config.ts vitest.config.ts(or in vite.config) tailwind.config.ts playwright.config.ts Dockerfile .nvmrc
  src/main.tsx src/App.tsx src/routes.tsx
  src/api/{client.ts,types.ts,auth.ts,users.ts,tweets.ts,notifications.ts}
  src/lib/{mentions.tsx,time.ts,avatar.ts,pagination.ts}
  src/components/{Avatar.tsx,Button.tsx,Spinner.tsx,layout/{AppLayout.tsx,SideNav.tsx,BottomNav.tsx,RightSidebar.tsx}}
  src/features/auth/{AuthProvider.tsx,useAuth.ts,RequireAuth.tsx,LoginPage.tsx,RegisterPage.tsx}
  src/features/tweets/{TweetCard.tsx,ComposeBox.tsx,TweetList.tsx,HomePage.tsx,useTimeline.ts}
  src/features/profile/{ProfilePage.tsx,FollowButton.tsx,FollowListPage.tsx,EditProfilePage.tsx,WhoToFollow.tsx}
  src/features/search/SearchPage.tsx
  src/features/notifications/{NotificationsPage.tsx,useUnreadCount.ts}
  src/test/{server.ts,handlers.ts,fixtures.ts,render.tsx,setup.ts}
  e2e/{global-setup.ts,auth.spec.ts,core.spec.ts,mobile.spec.ts}
README.md README.es.md
```

---

## Phase 0 — Scaffolding

### Task 1: Repository bootstrap

**Files:**
- Create: `.gitignore`, `.gitattributes`, `.editorconfig`, `docs/challenge.md`
- Commit existing: `docs/superpowers/specs/2026-12-18-twitter-clone-design.md`, this plan

- [ ] **Step 1:** `git init -b main` in the project root.
- [ ] **Step 2:** Write `docs/challenge.md`: the challenge brief copied **verbatim** from the conversation (sections 1–9), under a one-line header "Original challenge brief (verbatim)".
- [ ] **Step 3:** `.gitignore` covering Python (`.venv/`, `__pycache__/`, `.pytest_cache/`, `.coverage`, `htmlcov/`, `.ruff_cache/`), Node (`node_modules/`, `dist/`, `coverage/`, `playwright-report/`, `test-results/`), env (`.env`, keep `.env.example`), OS/IDE (`.DS_Store`, `.idea/`, `.vscode/`). `.gitattributes`: `* text=auto` and `*.sh text eol=lf`. `.editorconfig`: utf-8, LF, 4 spaces for py, 2 for ts/tsx/json/yml/md.
- [ ] **Step 4:** Commit in two commits:
```bash
git add docs/challenge.md docs/superpowers
git commit -m "docs: add challenge brief, design document and implementation plan"
git add .gitignore .gitattributes .editorconfig
git commit -m "chore: add repository-wide git and editor configuration"
```

### Task 2: Backend scaffold with health endpoint

**Files:**
- Create: `backend/requirements.txt`, `backend/requirements-dev.txt`, `backend/pyproject.toml`, `backend/manage.py`, `backend/config/*`, `backend/apps/__init__.py`, `backend/apps/core/{__init__,apps,views,urls}.py`, `backend/conftest.py`, `backend/apps/core/tests/test_health.py`, `.env.example`

**Interfaces:**
- Produces: settings read from env via `django-environ` — `DJANGO_SECRET_KEY`, `DJANGO_DEBUG` (bool), `DJANGO_ALLOWED_HOSTS` (list), `DATABASE_URL`, `CSRF_TRUSTED_ORIGINS` (list). `.env` is loaded from the repo root (`BASE_DIR.parent / ".env"`) if it exists. `INSTALLED_APPS` includes `rest_framework` and `apps.core`. URL root `/api/` includes `apps.core.urls`. `GET /api/health/` → `200 {"status": "ok"}`.
- Produces: `conftest.py` fixtures `api_client() -> APIClient` and autouse `_clear_cache` (calls `django.core.cache.cache.clear()`; needed by throttling tests later).

- [ ] **Step 1:** Pin deps. `requirements.txt`: `Django>=5.2,<5.3`, `djangorestframework>=3.16,<3.17`, `django-environ`, `psycopg[binary]>=3.2`. `requirements-dev.txt`: `-r requirements.txt`, `pytest`, `pytest-django`, `pytest-cov`, `factory-boy`, `ruff`.
- [ ] **Step 2:** `django-admin startproject config .` inside `backend/`; rewrite `settings.py` to be env-driven (defaults suitable for local dev: `DATABASE_URL=postgres://flock:flock@localhost:5432/flock`). `TIME_ZONE="UTC"`, `USE_TZ=True`. REST_FRAMEWORK defaults left for Task 6.
- [ ] **Step 3:** `pyproject.toml`: `[tool.pytest.ini_options] DJANGO_SETTINGS_MODULE="config.settings"`, `addopts="--cov=apps --cov=config --cov-report=term-missing --cov-fail-under=85"`, `python_files=["test_*.py"]`; `[tool.coverage.run] omit=["*/migrations/*","*/tests/*","config/wsgi.py","config/asgi.py","manage.py"]`; `[tool.ruff]` line-length 100, select `E,F,I,UP,B,DJ`.
- [ ] **Step 4:** `.env.example` at repo root with every variable, a comment line describing each, and working local example values: `DJANGO_SECRET_KEY=change-me-in-production`, `DJANGO_DEBUG=True`, `DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,backend`, `DATABASE_URL=postgres://flock:flock@localhost:5432/flock`, `CSRF_TRUSTED_ORIGINS=http://localhost:5173`, `VITE_API_PROXY_TARGET=http://localhost:8000`, `E2E_DATABASE_URL=postgres://flock:flock@localhost:5432/flock_e2e`.
- [ ] **Step 5:** Commit `chore(backend): scaffold Django project with env-based settings`.
- [ ] **Step 6: Failing test** `apps/core/tests/test_health.py`:
```python
def test_health_returns_ok(api_client):
    response = api_client.get("/api/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
```
Run `python -m pytest --no-cov apps/core` → FAIL (404). Commit `test(core): add health endpoint test`.
- [ ] **Step 7:** Implement `health` as a DRF `@api_view(["GET"])` with `permission_classes([AllowAny])`. Run `python -m pytest` → PASS (coverage gate passes on this tiny codebase). `ruff check . && ruff format --check .` clean. Commit `feat(core): add health check endpoint`.

Local DB prerequisite for running tests (document in Runbook, Task 22): role `flock`/`flock` with `CREATEDB`, databases `flock` and `flock_e2e`.

### Task 3: Frontend scaffold with test tooling

**Files:**
- Create: `frontend/` via `npm create vite@latest frontend -- --template react-ts`, `frontend/.nvmrc` (`22`), `tailwind.config.ts`, `postcss.config.js`, `src/index.css`, `src/test/setup.ts`, `src/test/server.ts`, `src/test/handlers.ts`, `src/test/render.tsx`, `src/App.test.tsx`
- Modify: `vite.config.ts`, `package.json`, `eslint.config.js`

**Interfaces:**
- Produces: `vite.config.ts` dev proxy `{"/api": {target: process.env.VITE_API_PROXY_TARGET ?? "http://localhost:8000", changeOrigin: false}}`, server `host: true`, `port: 5173`; Vitest config inside it: `environment: "jsdom"`, `setupFiles: "src/test/setup.ts"`, `coverage: {provider: "v8", thresholds: {lines: 70}, include: ["src/**"], exclude: ["src/test/**","src/main.tsx","**/*.d.ts"]}`.
- Produces: `src/test/server.ts` exports `server` (msw `setupServer(...handlers)`); `setup.ts` imports `@testing-library/jest-dom/vitest`, starts server with `onUnhandledRequest: "error"`, resets handlers after each test.
- Produces: `src/test/render.tsx` exports `renderWithProviders(ui: ReactElement, opts?: {route?: string, path?: string}) => RenderResult & {user: UserEvent}`: wraps in a fresh `QueryClient` (retries off), `MemoryRouter initialEntries=[route]`. (Task 14 extends it with `AuthProvider`.)
- package.json scripts: `dev`, `build` (`tsc -b && vite build`), `lint` (`eslint .`), `typecheck` (`tsc -b --noEmit`), `test` (`vitest run`), `test:watch`, `coverage` (`vitest run --coverage`), `e2e` (`playwright test`).

- [ ] **Step 1:** Scaffold Vite app, install `react-router-dom@6 @tanstack/react-query@5`, dev: `tailwindcss@3 postcss autoprefixer vitest @vitest/coverage-v8 jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom msw prettier`. Remove Vite demo content; `App.tsx` renders `<h1>Flock</h1>`. Configure Tailwind (content `index.html`, `src/**/*.{ts,tsx}`). Commit `chore(frontend): scaffold Vite React TypeScript app with Tailwind`.
- [ ] **Step 2:** Add test tooling (setup, msw server with empty handlers, render helper) and smoke test `App.test.tsx`: `renders the app name` → `expect(screen.getByRole("heading", {name: "Flock"})).toBeInTheDocument()`. `npm test` → PASS; `npm run lint && npm run typecheck` clean. Commit `test(frontend): configure Vitest, Testing Library and MSW`.

### Task 4: CI pipeline

**Files:** Create `.github/workflows/ci.yml`

- [ ] **Step 1:** Workflow on `push` and `pull_request`, two jobs (e2e job added in Task 20):
  - `backend`: ubuntu-latest, service `postgres:16` (`POSTGRES_USER/PASSWORD/DB = flock`), Python 3.12 with pip cache, `pip install -r backend/requirements-dev.txt`, `ruff check` + `ruff format --check`, `python -m pytest` with `DATABASE_URL=postgres://flock:flock@localhost:5432/flock`, `DJANGO_SECRET_KEY=ci`.
  - `frontend`: Node 22 with npm cache, `npm ci`, `npm run lint`, `npm run typecheck`, `npm run coverage`.
- [ ] **Step 2:** Validate YAML locally (`python -c "import yaml,sys;yaml.safe_load(open('.github/workflows/ci.yml'))"` or equivalent). Commit `ci: run backend and frontend checks on GitHub Actions`.

---

## Phase 1 — Backend features

### Task 5: Custom User model and validation (spec 01-auth)

**Files:**
- Create: `docs/specs/01-auth.md`, `backend/apps/accounts/{__init__,apps,models,validators,admin}.py`, `apps/accounts/migrations/0001_initial.py` (generated), `apps/accounts/tests/{__init__,factories,test_models}.py`
- Modify: `config/settings.py` (`INSTALLED_APPS += "apps.accounts"`, `AUTH_USER_MODEL = "accounts.User"`)

**Interfaces:**
- Produces: `apps.accounts.models.User(AbstractUser)`: fields `email` (EmailField, unique), `username` (CharField 15, validators `[validate_username]`), `display_name` (CharField 50), `bio` (CharField 160, blank). `USERNAME_FIELD = "email"`, `REQUIRED_FIELDS = ["username", "display_name"]`. Drop `first_name`/`last_name` (set to `None`). Meta constraints: `UniqueConstraint(Lower("username"), name="accounts_user_username_ci_unique")`, `UniqueConstraint(Lower("email"), name="accounts_user_email_ci_unique")`. `save()` lowercases email.
- Produces: `UserManager.create_user(email: str, username: str, display_name: str, password: str | None = None, **extra) -> User` (normalizes + lowercases email and hashes the password; field validation happens in serializers, not here), `create_superuser(...)`.
- Produces: `apps.accounts.validators.RESERVED_USERNAMES: frozenset[str]`, `validate_username(value: str) -> None` raising `ValidationError` for bad pattern/length or reserved (case-insensitive).
- Produces: `apps/accounts/tests/factories.py` `UserFactory` (sequence usernames `user{n}`, email `user{n}@example.com`, display_name, password `password123` via `PostGenerationMethodCall("set_password", "password123")`).

- [ ] **Step 1:** Write `docs/specs/01-auth.md`: user stories (register, login, logout, me, edit profile), field rules, API contract for `/api/auth/*` (from design §8), error cases, acceptance criteria. Commit `docs(spec): add authentication and user profile spec`.
- [ ] **Step 2: Failing tests** `test_models.py`:
  - `test_create_user_lowercases_email`: `create_user("Ana@Example.COM", "ana", "Ana", "pw")` → `user.email == "ana@example.com"`, `user.check_password("pw")`.
  - `test_username_unique_case_insensitive`: create `demo`; creating `DEMO` raises `IntegrityError`.
  - `test_email_unique_case_insensitive`: same for emails.
  - `test_validate_username_accepts_valid` parametrize `["abc", "a_b_1", "A" * 15]`.
  - `test_validate_username_rejects_invalid` parametrize `["ab", "a" * 16, "has space", "dash-name", "ñandu", "admin", "Search"]` → `ValidationError`.
  - `test_str_returns_username`.
  Run → FAIL (import error). Commit `test(accounts): add user model and username validation tests`.
- [ ] **Step 3:** Implement model, manager, validators, admin registration; `makemigrations accounts`. Run `python -m pytest apps/accounts` → PASS. Commit `feat(accounts): add custom email-based user model with username rules`.

### Task 6: Auth API (register, login, logout, me, csrf)

**Files:**
- Create: `apps/accounts/{authentication,serializers,services,views,urls}.py`, `apps/accounts/tests/{test_auth_api,test_auth_flow}.py`
- Modify: `config/settings.py`, `config/urls.py`, `backend/conftest.py`

**Interfaces:**
- Produces: `apps.accounts.authentication.SessionAuthentication` (subclass of DRF's, `authenticate_header()` returns `"Session"` → DRF answers 401).
- Settings `REST_FRAMEWORK`: `DEFAULT_AUTHENTICATION_CLASSES=["apps.accounts.authentication.SessionAuthentication"]`, `DEFAULT_PERMISSION_CLASSES=["rest_framework.permissions.IsAuthenticated"]`, `DEFAULT_THROTTLE_RATES={"auth": "10/min"}`, JSON renderer only (+ browsable API when DEBUG). Cookies: `SESSION_COOKIE_HTTPONLY=True`, `SESSION_COOKIE_SAMESITE="Lax"`, `CSRF_COOKIE_SAMESITE="Lax"`, `SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG`. Default Django `AUTH_PASSWORD_VALIDATORS` (min length 8).
- Produces: `apps.accounts.services.register_user(*, email: str, username: str, display_name: str, password: str) -> User`.
- Produces serializers: `UserSummarySerializer` (`username`, `display_name`) — reused by tweets/notifications; `MeSerializer` (`username`, `email`, `display_name`, `bio`; only `display_name`, `bio` writable); `RegisterSerializer` (validates username via `validate_username` + case-insensitive uniqueness, email case-insensitive uniqueness, password via `django.contrib.auth.password_validation.validate_password`); `LoginSerializer` (`email`, `password`).
- Endpoints (all `APIView`s): `GET /api/auth/csrf/` (`ensure_csrf_cookie`, AllowAny, 204); `POST /api/auth/register/` (AllowAny, `csrf_protect`, `throttle_scope="auth"`, 201 + `MeSerializer` data, logs in); `POST /api/auth/login/` (same protections; 200 + me data; 400 `{"detail": "Invalid email or password."}`); `POST /api/auth/logout/` (204); `GET|PATCH /api/auth/me/`.
- Produces in `conftest.py`: `user` (UserFactory), `auth_client(user) -> APIClient` (`force_login`).

- [ ] **Step 1: Failing integration tests** `test_auth_api.py`:
  - `test_register_creates_user_and_logs_in`: POST valid payload → 201, body `username == "ana"`, no `password` key; follow-up GET `/api/auth/me/` with same client → 200.
  - `test_register_rejects_duplicate_username_case_insensitive` → 400 with `"username"` in errors.
  - `test_register_rejects_duplicate_email_case_insensitive` → 400 `"email"`.
  - `test_register_rejects_weak_password` (`"123"`) → 400 `"password"`.
  - `test_register_rejects_reserved_username` (`"settings"`) → 400.
  - `test_login_success_sets_session` → 200, `"sessionid" in response.cookies`.
  - `test_login_email_case_insensitive` (`"USER1@Example.com"`) → 200.
  - `test_login_wrong_password_returns_generic_error` → 400, `detail == "Invalid email or password."`.
  - `test_logout_ends_session` → 204, then `/me/` → 401.
  - `test_me_requires_auth` → 401.
  - `test_patch_me_updates_bio_and_display_name` → 200, persisted; `test_patch_me_rejects_bio_over_160` → 400; `test_patch_me_ignores_username_and_email` → unchanged.
  - `test_login_is_throttled_after_10_attempts` → 11th request 429.
- [ ] **Step 2: Failing E2E-style backend test** `test_auth_flow.py` using `APIClient(enforce_csrf_checks=True)`:
  `test_full_auth_flow_with_csrf`: GET csrf → read `csrftoken` cookie → POST register without header → 403; with `HTTP_X_CSRFTOKEN` → 201 → GET me 200 → POST logout (with fresh token from cookie) 204 → me 401 → POST login 200 → me 200.
  Run → FAIL. Commit `test(accounts): add auth API and end-to-end session flow tests`.
- [ ] **Step 3:** Implement. Run `python -m pytest apps/accounts` → PASS. Commit `feat(accounts): add session-based register, login, logout and me endpoints`.
- [ ] **Step 4:** If any refactor (e.g. extracting `_login_response`), commit separately `refactor(accounts): …`.

### Task 7: Tweets — create, read, delete (spec 02-tweets)

**Files:**
- Create: `docs/specs/02-tweets.md`, `apps/tweets/{__init__,apps,models,services,serializers,views,urls,admin}.py`, migration, `apps/tweets/tests/{factories,test_models,test_services,test_tweets_api}.py`

**Interfaces:**
- Produces: `Tweet(author FK User CASCADE related_name="tweets", text CharField(280), created_at DateTimeField(default=timezone.now))`, Meta `ordering=("-created_at","-id")`, index `models.Index(fields=["author", "-created_at", "-id"])`, `CheckConstraint` text length > 0 (`Length("text") > 0` with `.gt` via `condition=Q(...)`).
  (`created_at` uses `default=timezone.now`, not `auto_now_add`, so the seed can backdate.)
- Produces: `services.create_tweet(*, author: User, text: str) -> Tweet` (strips; raises `django.core.exceptions.ValidationError` if empty or > 280); `services.delete_tweet(*, user: User, tweet: Tweet) -> None` (raises `PermissionDenied` from `rest_framework.exceptions` if not author).
- Produces: `TweetSerializer` fields `id, text, created_at, author (UserSummarySerializer), like_count, liked_by_me, is_own` — `like_count`/`liked_by_me` read from queryset annotations added in Task 8; until then serializer reads `getattr(obj, "like_count", 0)` / `False`. `is_own = obj.author_id == request.user.id`.
- Endpoints: `POST /api/tweets/` (201), `GET /api/tweets/<int:pk>/`, `DELETE /api/tweets/<int:pk>/` (204/403/404).
- Produces: `TweetFactory(author=SubFactory(UserFactory), text=Faker("sentence"))`.

- [ ] **Step 1:** `docs/specs/02-tweets.md` (rules, contract, acceptance criteria). Commit `docs(spec): add tweets spec`.
- [ ] **Step 2: Failing tests:**
  - services: `test_create_tweet_strips_whitespace`, `test_create_tweet_rejects_empty_and_whitespace_only` (`""`, `"   \n"`), `test_create_tweet_rejects_281_chars`, `test_tweet_280_emoji_accepted` (`"😀" * 280` ok, `"😀" * 281` raises), `test_delete_tweet_by_non_author_raises`.
  - api: `test_create_tweet_returns_201_with_author` (body `author == {"username": ..., "display_name": ...}`, `is_own is True`, `like_count == 0`), `test_create_tweet_requires_auth` (401), `test_create_tweet_over_limit_returns_400` (`"text"` in errors), `test_get_tweet`, `test_get_missing_tweet_404`, `test_delete_own_tweet_204` (row gone), `test_delete_others_tweet_403` (row remains), `test_delete_requires_auth` (401).
  Commit `test(tweets): add tweet model, service and API tests`.
- [ ] **Step 3:** Implement (serializer validates `text` via `create_tweet`'s rules — convert Django `ValidationError` to DRF 400 on field `text`). Run → PASS. Commit `feat(tweets): add create, retrieve and delete tweet endpoints`.

### Task 8: Likes (spec 03-likes)

**Files:**
- Create: `docs/specs/03-likes.md`, `apps/tweets/tests/test_likes.py`
- Modify: `apps/tweets/{models,services,views,urls,serializers}.py`, new migration

**Interfaces:**
- Produces: `Like(user FK CASCADE, tweet FK CASCADE related_name="likes", created_at default now)`, `UniqueConstraint(fields=["user","tweet"], name="tweets_like_unique")`.
- Produces: `services.like_tweet(*, user, tweet) -> bool` (True if newly created; use `get_or_create`, catch `IntegrityError` for races → False); `services.unlike_tweet(*, user, tweet) -> bool`.
- Produces: `services.with_engagement(qs: QuerySet[Tweet], viewer: User) -> QuerySet[Tweet]` annotating `like_count=Count("likes", distinct=True)` and `liked_by_me=Exists(Like.objects.filter(tweet=OuterRef("pk"), user=viewer))`, plus `select_related("author")`. All tweet-returning views use it from now on (including Task 7's retrieve).
- Endpoints: `POST /api/tweets/<pk>/like/` and `DELETE` same path → 200 `{"like_count": int, "liked_by_me": bool}`.

- [ ] **Step 1:** Spec. Commit `docs(spec): add likes spec`.
- [ ] **Step 2: Failing tests:** `test_like_tweet_increments_count` (body `{"like_count": 1, "liked_by_me": True}`), `test_like_twice_is_idempotent` (count stays 1, one `Like` row), `test_unlike_decrements_count`, `test_unlike_when_not_liked_is_noop` (200, count 0), `test_like_missing_tweet_404`, `test_like_requires_auth`, `test_retrieve_tweet_reports_like_count_and_liked_by_me` (two likers; viewer one of them), `test_with_engagement_query_count` (10 tweets with likes, serialize list within `django_assert_max_num_queries(3)`), `test_deleting_tweet_removes_likes`. Commit `test(tweets): add like and unlike tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(tweets): add like and unlike with annotated like counts`.

### Task 9: Profiles and follows (spec 04-follows-profiles)

**Files:**
- Create: `docs/specs/04-follows-profiles.md`, `apps/social/{__init__,apps,models,services,serializers,views,urls,admin}.py`, migration, `apps/social/tests/{test_models,test_services,test_follows_api,test_profiles_api}.py`, `apps/core/pagination.py`
- Modify: `config/settings.py`, `config/urls.py`

**Interfaces:**
- Produces: `apps.core.pagination.StandardPagination(PageNumberPagination)` `page_size=20`; `TimelineCursorPagination(CursorPagination)` `page_size=20`, `ordering=("-created_at","-id")`.
- Produces: `Follow(follower FK related_name="following_set", following FK related_name="follower_set", created_at)`; `UniqueConstraint(["follower","following"], name="social_follow_unique")`; `CheckConstraint(condition=~Q(follower=F("following")), name="social_no_self_follow")`; index on `(following, -created_at)`.
- Produces: `services.follow_user(*, follower: User, target: User) -> bool` (raises DRF `ValidationError({"detail": "You cannot follow yourself."})` for self; idempotent); `services.unfollow_user(*, follower, target) -> bool`; `services.annotate_relationship(qs: QuerySet[User], viewer: User) -> QuerySet[User]` adds `is_following` (Exists); `services.annotate_profile_counts(qs, viewer)` adds `follower_count`, `following_count`, `tweet_count` (use `Subquery`/`Count(distinct=True)`) on top of `is_following`.
- Produces serializers: `UserListSerializer` (`username, display_name, bio, is_following`) — reused by search & suggestions; `ProfileSerializer` (`username, display_name, bio, created_at` as `date_joined`, `follower_count, following_count, tweet_count, is_following, is_me`).
- Endpoints (in `apps/social/urls.py`, mounted at `/api/users/`; username lookups case-insensitive via `username__iexact`; 404 if missing): `GET <username>/`, `POST|DELETE <username>/follow/` → 200 `{"is_following": bool, "follower_count": int}`, `GET <username>/followers/`, `GET <username>/following/` (StandardPagination, newest follow first).

- [ ] **Step 1:** Spec. Commit `docs(spec): add follows and profiles spec`.
- [ ] **Step 2: Failing tests:**
  - models: `test_self_follow_violates_constraint` (IntegrityError), `test_duplicate_follow_violates_constraint`.
  - services/api: `test_follow_user` (200, `is_following` True, follower_count 1), `test_follow_twice_is_idempotent`, `test_unfollow_user`, `test_follow_self_returns_400`, `test_follow_unknown_user_404`, `test_follow_requires_auth`, `test_followers_list_paginated` (25 followers → `count == 25`, 20 results, `next` not null), `test_following_list_marks_is_following_for_viewer`, `test_profile_counts_and_flags` (counts exact, `is_me` True on own profile, `is_following` correct), `test_profile_lookup_case_insensitive` (`/api/users/DEMO/`).
  Commit `test(social): add follow graph and profile tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(social): add follow/unfollow, follower lists and profile endpoint`.

### Task 10: Timeline and user tweets (spec 05-timeline)

**Files:**
- Create: `docs/specs/05-timeline.md`, `apps/tweets/tests/test_timeline.py`
- Modify: `apps/tweets/{services,views,urls}.py`, `apps/social/urls.py`

**Interfaces:**
- Consumes: `Follow`, `with_engagement`, `TimelineCursorPagination`.
- Produces: `services.home_timeline(user: User) -> QuerySet[Tweet]` = tweets where `Q(author=user) | Q(author__in=Follow.objects.filter(follower=user).values("following"))`, passed through `with_engagement`. `services.user_tweets(author: User, viewer: User) -> QuerySet[Tweet]`.
- Endpoints: `GET /api/timeline/`, `GET /api/users/<username>/tweets/` — both `TimelineCursorPagination`; response `{"next": url|null, "previous": url|null, "results": [...]}`.

- [ ] **Step 1:** Spec (include the fan-out-on-read rationale). Commit `docs(spec): add home timeline spec`.
- [ ] **Step 2: Failing tests:** `test_timeline_includes_own_and_followed_tweets_only` (stranger's tweet excluded), `test_timeline_newest_first`, `test_timeline_paginates_20_per_page_without_gaps_or_duplicates` (45 tweets → walk `next` → 45 unique ids in strictly descending order), `test_timeline_cursor_stable_when_new_tweet_inserted` (fetch page 1, create a new tweet, fetch page 2 via `next` → no id overlaps with page 1, union equals the original set), `test_timeline_tie_on_created_at_ordered_by_id` (same timestamp), `test_unfollow_removes_tweets_from_timeline`, `test_timeline_query_count_constant` (`django_assert_max_num_queries(4)`), `test_user_tweets_lists_only_that_user`, `test_timeline_requires_auth`, `test_empty_timeline_returns_empty_results`. Commit `test(tweets): add home timeline and user tweets tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(tweets): add cursor-paginated home timeline and user tweets`.

### Task 11: User search and suggestions (spec 06-search)

**Files:**
- Create: `docs/specs/06-search.md`, `apps/social/tests/test_search_api.py`
- Modify: `apps/social/{services,views,urls}.py`

**Interfaces:**
- Produces: `services.search_users(*, viewer: User, query: str) -> QuerySet[User]`: excludes viewer, `Q(username__icontains=q) | Q(display_name__icontains=q)`, annotated `rank=Case(When(username__istartswith=q, then=0), default=1)`, ordered `("rank", Lower("username"))`, with `annotate_relationship`.
- Produces: `services.suggested_users(*, viewer: User, limit: int = 5) -> QuerySet[User]`: not viewer, not already followed, ordered by follower count desc then username.
- Endpoints: `GET /api/users/?q=` (StandardPagination, `UserListSerializer`; `q` trimmed; empty or > 50 chars → 400 `{"q": [...]}`); `GET /api/users/suggestions/` (plain list, routed **before** `<username>/`).

- [ ] **Step 1:** Spec. Commit `docs(spec): add user search spec`.
- [ ] **Step 2: Failing tests:** `test_search_matches_username_and_display_name_case_insensitive`, `test_search_ranks_username_prefix_first` (`q="an"`: `ana` before `juan`… assert order), `test_search_excludes_viewer`, `test_search_includes_is_following`, `test_search_requires_query` (400 for missing/blank), `test_search_rejects_query_over_50`, `test_search_requires_auth`, `test_suggestions_exclude_self_and_followed`, `test_suggestions_ordered_by_followers_limit_5`. Commit `test(social): add user search and suggestions tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(social): add user search and who-to-follow suggestions`.

### Task 12: Notifications backend (spec 07-notifications)

**Files:**
- Create: `docs/specs/07-notifications.md`, `apps/tweets/mentions.py`, `apps/notifications/{__init__,apps,models,services,serializers,views,urls,admin}.py`, migration, tests `apps/tweets/tests/test_mentions.py`, `apps/notifications/tests/{test_services,test_notifications_api}.py`
- Modify: `apps/social/services.py` (follow/unfollow), `apps/tweets/services.py` (like/unlike/create)

**Interfaces:**
- Produces: `apps.tweets.mentions.extract_mentions(text: str) -> list[str]` — lowercase usernames, order of first appearance, deduped, max 10, regex from Global Constraints.
- Produces: `Notification(recipient FK related_name="notifications", actor FK related_name="+", verb CharField(choices=Verb), tweet FK null CASCADE, read_at DateTimeField null, created_at default now)`, `class Verb(TextChoices): FOLLOW="follow"; LIKE="like"; MENTION="mention"`. Constraint `UniqueConstraint(fields=["recipient","actor","verb","tweet"], nulls_distinct=False, name="notifications_unique_event")`; index `(recipient, -created_at)`.
- Produces: `services.notify(*, recipient, actor, verb, tweet=None) -> Notification | None` (None when `recipient == actor`; `get_or_create`); `services.retract(*, recipient, actor, verb, tweet=None) -> None`; `services.unread_count(user) -> int`; `services.mark_all_read(user) -> int`.
- Wiring: `follow_user` → `notify(FOLLOW)` only when newly created; `unfollow_user` → `retract(FOLLOW)`; `like_tweet` → `notify(LIKE, tweet)`; `unlike_tweet` → `retract`; `create_tweet` → for each mentioned existing user (≠ author, `username__iexact` match in one query) `notify(MENTION, tweet)`. Wrap `create_tweet` in `transaction.atomic`.
- Serializer: `NotificationSerializer` → `id, verb, actor (UserSummarySerializer), tweet ({"id", "text"} or null), created_at, read (bool: read_at is not None)`.
- Endpoints: `GET /api/notifications/` (StandardPagination, newest first, `select_related("actor","tweet")`), `GET /api/notifications/unread-count/` → `{"count": int}`, `POST /api/notifications/mark-read/` → 204.

- [ ] **Step 1:** Spec — document the design decisions (which events, dedupe, retraction on undo, no self-notify, polling cadence 30 s, mark-all-read on visit, mention links). Commit `docs(spec): add notifications spec`.
- [ ] **Step 2: Failing tests:**
  - mentions: parametrized `extract_mentions` cases — `"hi @Ana and @ana" → ["ana"]`, `"email a@b.com" → []`, `"@@ana" → []`, `"@ab" → []` (too short), `"(@juan_p)" → ["juan_p"]`, 12 distinct mentions → length 10.
  - services: `test_follow_creates_notification`, `test_unfollow_retracts_notification`, `test_like_notifies_author`, `test_self_like_does_not_notify`, `test_relike_does_not_duplicate_notification` (like, unlike, like → exactly 1), `test_mention_notifies_existing_users_only`, `test_self_mention_does_not_notify`, `test_deleting_tweet_removes_its_notifications`.
  - api: `test_list_notifications_newest_first_with_payload_shape`, `test_unread_count`, `test_mark_read_sets_count_to_zero`, `test_user_only_sees_own_notifications`, `test_notifications_require_auth`.
  Commit `test(notifications): add mention parsing and notification tests`.
- [ ] **Step 3:** Implement mentions + notifications app; commit `feat(notifications): add notification model, services and endpoints`.
- [ ] **Step 4:** Wire into social/tweets services (tests from Step 2 go green); commit `feat(notifications): emit notifications on follow, like and mention`.
- [ ] **Step 5:** `python -m pytest` full suite ≥ 85%. If not, add meaningful tests for the uncovered branches (not trivial asserts). Commit `test: …` if any.

### Task 13: Seed command (spec 08-seed)

**Files:**
- Create: `docs/specs/08-seed.md`, `apps/core/seed_data.py`, `apps/core/management/__init__.py`, `apps/core/management/commands/{__init__,seed}.py`, `apps/core/tests/test_seed.py`

**Interfaces:**
- Consumes: `register_user`, `create_tweet`, `follow_user`, `like_tweet` services.
- Produces: `seed_data.USERS: list[dict]` — 12 entries (`demo` first: `demo@flock.dev`, display "Demo User") with realistic display names/bios (developers, designers, a barista, a runner, a photographer… varied), `seed_data.TWEETS: dict[str, list[str]]` 10–20 hand-written tweets per username, some containing `@mentions` of other seed users.
- Produces: `manage.py seed [--reset]`. Deterministic `random.Random(42)`. If any seed user email already exists and no `--reset`: print `"Seed data already present; skipping."` and exit 0. `--reset` deletes all users (cascades) first. Tweets backdated across the last 21 days (update `created_at` after creation). Follow graph: `demo` follows ≥ 8 users; each other user follows 4–8 others. Likes: each user likes 15–40% of tweets from users they follow. Ensure `demo` ends with ≥ 3 unread notifications (some users follow/like/mention demo). Prints a summary line (counts).

- [ ] **Step 1:** Spec. Commit `docs(spec): add seed data spec`.
- [ ] **Step 2: Failing tests** (`call_command`): `test_seed_creates_at_least_10_users_with_tweets` (every user has ≥ 1 tweet; `User.count() == 12`), `test_seed_creates_follows_and_cross_likes` (likes exist where liker ≠ author), `test_seed_demo_user_can_log_in_and_has_timeline` (`authenticate(email="demo@flock.dev", password="password123")` not None; `home_timeline(demo).count() >= 20`; `unread_count(demo) >= 3`), `test_seed_is_idempotent` (second run: counts unchanged, no exception), `test_seed_reset_recreates_data`. Commit `test(core): add seed command tests`.
- [ ] **Step 3:** Implement. PASS. Run it against the dev DB: `python manage.py migrate && python manage.py seed`. Commit `feat(core): add deterministic seed command with realistic data`.

---

## Phase 2 — Frontend features

Each frontend task starts by appending a `## UI` section to the matching `docs/specs/NN-*.md` (screens, states: loading/empty/error, acceptance criteria) and committing it as `docs(spec): add UI criteria for …`.

### Task 14: API client, auth state, login & register

**Files:**
- Create: `src/api/{client,types,auth}.ts`, `src/lib/pagination.ts`, `src/features/auth/*`, `src/routes.tsx`, `src/test/{handlers,fixtures}.ts`, tests `src/api/client.test.ts`, `src/features/auth/auth.test.tsx`
- Modify: `src/App.tsx`, `src/main.tsx`, `src/test/render.tsx`

**Interfaces:**
- Produces `src/api/client.ts`: `class ApiError extends Error {status: number; data: unknown}`; `apiFetch<T>(path: string, init?: {method?: "GET"|"POST"|"PATCH"|"DELETE"; body?: unknown}) => Promise<T>` — prefixes `/api`, `credentials: "same-origin"`, JSON body, sets `X-CSRFToken` from `csrftoken` cookie on non-GET, returns `undefined` for 204, throws `ApiError` on non-2xx; on 401 calls the registered handler `setUnauthorizedHandler(fn: () => void)`.
- Produces `src/api/types.ts`: `Me {username; email; display_name; bio}`, `UserSummary {username; display_name}`, `UserListItem extends UserSummary {bio; is_following}`, `Profile {username; display_name; bio; date_joined; follower_count; following_count; tweet_count; is_following; is_me}`, `Tweet {id; text; created_at; author: UserSummary; like_count; liked_by_me; is_own}`, `Notification {id; verb: "follow"|"like"|"mention"; actor: UserSummary; tweet: {id; text} | null; created_at; read}`, `CursorPage<T> {next: string|null; previous: string|null; results: T[]}`, `Page<T> extends CursorPage<T> {count: number}`.
- Produces `src/lib/pagination.ts`: `nextQuery(url: string | null): string | null` → returns the `?…` search string of DRF's `next` URL (so we never depend on its host).
- Produces `src/api/auth.ts`: `fetchCsrf()`, `register(input)`, `login(email, password)`, `logout()`, `fetchMe()`, `updateMe(patch)`.
- Produces `AuthProvider` + `useAuth(): {user: Me | null; status: "loading"|"authenticated"|"anonymous"; login(email, pw): Promise<void>; register(input): Promise<void>; logout(): Promise<void>; setUser(me: Me): void}`. On mount: `fetchCsrf()` then `fetchMe()` (401 → anonymous). Registers the unauthorized handler → sets anonymous.
- Produces `RequireAuth` (outlet guard): loading → spinner; anonymous → `<Navigate to="/login" state={{from: location}} replace />`. Login/Register pages redirect to `state.from ?? "/"` on success and render field errors from `ApiError.data`.
- `renderWithProviders` now wraps `AuthProvider` and renders the real `AppRoutes` when `opts.route` is given.
- MSW `handlers.ts`: default handlers for csrf (204), me (401 unless `fixtures.loggedIn`), login, register, logout with a small in-memory `db` in `fixtures.ts` (`resetDb()`, `seedUser()`), extended by later tasks.

- [ ] **Step 1:** UI spec section for auth. Commit.
- [ ] **Step 2: Failing tests:**
  - `client.test.ts`: `sends CSRF header on POST` (cookie `csrftoken=abc` → request header `X-CSRFToken: abc`), `throws ApiError with status and data`, `invokes unauthorized handler on 401`, `returns undefined for 204`; `nextQuery("http://x/api/timeline/?cursor=abc")` → `"?cursor=abc"`, `nextQuery(null)` → `null`.
  - `auth.test.tsx`: `logs in and lands on home` (type email/password, submit → home heading visible), `shows error on invalid credentials` (text "Invalid email or password."), `registers and lands on home`, `shows field errors from the API on register` (username taken), `redirects anonymous users from / to /login`, `redirects to login on 401 and returns after login` (start at `/notifications` → login page → after login URL is `/notifications`), `logs out` (menu button → back to `/login`).
  Commit `test(frontend): add API client and authentication flow tests`.
- [ ] **Step 3:** Implement (minimal placeholder pages for `/` etc. so routes resolve). PASS. Commit `feat(frontend): add API client, auth context and login/register pages`.

### Task 15: Responsive app shell

**Files:**
- Create: `src/components/{Avatar,Button,Spinner}.tsx`, `src/components/layout/{AppLayout,SideNav,BottomNav,RightSidebar}.tsx`, `src/lib/avatar.ts`, tests `src/lib/avatar.test.ts`, `src/components/layout/AppLayout.test.tsx`

**Interfaces:**
- Produces `avatarColor(username: string): string` (deterministic: hash → one of 8 Tailwind bg classes) and `initials(displayName: string): string` (max 2 uppercase letters). `<Avatar user={UserSummary} size="sm"|"md"|"lg" />`.
- Produces `AppLayout` (route element wrapping authed pages via `<Outlet/>`):
  - mobile: sticky top bar (title + avatar menu with logout), main column full width, fixed `BottomNav` (`Home /`, `Search /search`, `Notifications /notifications` with `badge?: number` prop, `Profile /:me`) and a floating compose link (`/?compose=1` focuses composer). Main has bottom padding so content isn't hidden.
  - `sm:` (640–1024): `SideNav` icon-only rail, bottom nav hidden.
  - `lg:` (>1024): `SideNav` with labels + `RightSidebar` (search box navigating to `/search?q=`, `<WhoToFollow/>` slot rendered from Task 17).
- Nav items have accessible names (`aria-label`) even when icon-only; active item `aria-current="page"`.

- [ ] **Step 1:** UI spec section (shell, breakpoints) appended to `01-auth.md` or new `docs/specs/00-app-shell.md`. Commit `docs(spec): add responsive app shell spec`.
- [ ] **Step 2: Failing tests:** `avatarColor is deterministic`, `initials("Ana María López") === "AL"`, `initials("ana") === "A"`; `AppLayout renders primary navigation with accessible links` (links Home/Search/Notifications/Profile present, Profile href `/demo`), `marks current route with aria-current`, `shows notification badge count`. Commit `test(frontend): add app shell and avatar tests`.
- [ ] **Step 3:** Implement with mobile-first Tailwind classes (e.g. `fixed bottom-0 sm:hidden`, `hidden sm:flex`, `hidden lg:block`). PASS. Manually check at 390px, 800px, 1280px in the browser (dev server). Commit `feat(frontend): add mobile-first responsive layout and navigation`.

### Task 16: Home timeline, compose, tweet card, likes, delete

**Files:**
- Create: `src/api/tweets.ts`, `src/lib/{mentions.tsx,time.ts}`, `src/features/tweets/{TweetCard,ComposeBox,TweetList,HomePage,useTimeline}.tsx|ts`, tests `src/lib/{mentions,time}.test.ts(x)`, `src/features/tweets/{ComposeBox,TweetCard,HomePage}.test.tsx`
- Modify: `src/test/handlers.ts`, `src/test/fixtures.ts`, `src/routes.tsx`

**Interfaces:**
- Produces `src/api/tweets.ts`: `fetchTimeline(query: string | null): Promise<CursorPage<Tweet>>`, `fetchUserTweets(username, query)`, `createTweet(text): Promise<Tweet>`, `deleteTweet(id)`, `likeTweet(id)`, `unlikeTweet(id): Promise<{like_count: number; liked_by_me: boolean}>`.
- Produces `useTimeline()` / generic `useTweetFeed(key: QueryKey, fetcher)` built on `useInfiniteQuery` with `getNextPageParam: (p) => nextQuery(p.next)`; `TweetList` renders pages + an IntersectionObserver sentinel calling `fetchNextPage` (plus a visible "Load more" button fallback for accessibility/tests), empty state slot.
- Produces `linkifyMentions(text: string): ReactNode[]` (same regex as backend; mentions become `<Link to="/username">@username</Link>`), `relativeTime(iso: string, now?: Date): string` (`"now"`, `"5m"`, `"3h"`, `"2d"`, then `"Dec 3"`).
- `ComposeBox`: textarea (label "What's happening?"), counter showing remaining = `280 - [...text].length`, red when < 0, submit "Post" disabled if trimmed empty or over limit; on success clears and prepends the tweet to the first timeline page in the query cache.
- `TweetCard`: avatar, display name + `@username` linking to profile, relative time (`<time dateTime>`), linkified text, like button (`aria-pressed`, `aria-label="Like"|"Unlike"`, count) with optimistic update and rollback on error, delete button only when `is_own` (confirm via `window.confirm`), removes from cache on success.
- Empty timeline: message + link to `/search` and suggestions.

- [ ] **Step 1:** UI spec sections in `02-tweets.md`, `03-likes.md`, `05-timeline.md`. Commit `docs(spec): add UI criteria for timeline, compose and likes`.
- [ ] **Step 2: Failing tests:**
  - `linkifyMentions` renders links for `@ana`, ignores `a@b.com`; `relativeTime` cases.
  - `ComposeBox`: `disables Post when empty or whitespace`, `shows remaining characters`, `counts emoji as one character` (type 280 "😀" → remaining `0`, enabled; 281 → `-1`, disabled), `creates a tweet and shows it at the top of the timeline` (integration with HomePage + MSW), `shows server error`.
  - `HomePage`: `renders timeline tweets newest first`, `loads the next page when requesting more` (click "Load more" → page-2 tweet visible, no duplicates), `shows empty state with link to search`.
  - `TweetCard`: `toggles like optimistically and updates count`, `rolls back like on server error`, `deletes own tweet after confirm`, `does not show delete for others' tweets`.
  Commit `test(frontend): add timeline, compose and tweet card tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(frontend): add home timeline with infinite scroll, compose box and likes`.

### Task 17: Profiles, follow, follower lists, edit profile, who-to-follow

**Files:**
- Create: `src/api/users.ts`, `src/features/profile/{ProfilePage,FollowButton,FollowListPage,EditProfilePage,WhoToFollow}.tsx`, tests `src/features/profile/{ProfilePage,FollowListPage,EditProfilePage}.test.tsx`
- Modify: `src/routes.tsx`, handlers/fixtures, `RightSidebar.tsx`, `HomePage.tsx` (empty state uses `WhoToFollow`)

**Interfaces:**
- Produces `src/api/users.ts`: `fetchProfile(username): Promise<Profile>`, `follow(username)`, `unfollow(username): Promise<{is_following: boolean; follower_count: number}>`, `fetchFollowers(username, page)`, `fetchFollowing(username, page): Promise<Page<UserListItem>>`, `searchUsers(q, page)`, `fetchSuggestions(): Promise<UserListItem[]>`.
- `ProfilePage` (`/:username`): header (avatar lg, names, bio, joined date, counts linking to `/:username/followers|following`), `FollowButton` when not `is_me` ("Follow" / "Following", hover/focus label "Unfollow"), "Edit profile" link when `is_me`, user's tweets via `useTweetFeed`. 404 → "This account doesn't exist".
- `FollowButton({username, isFollowing, onChange?})`: optimistic toggle; invalidates profile, timeline and suggestions queries on success.
- `FollowListPage` (`/:username/followers` and `/following`, tab switch): list items with avatar, names, bio, `FollowButton` (hidden for self), "Load more" via page-number pagination.
- `EditProfilePage` (`/settings/profile`): display_name + bio (160 counter), save → `updateMe` → `setUser` → navigate to own profile; field errors shown.
- `WhoToFollow`: renders `fetchSuggestions()` with follow buttons.

- [ ] **Step 1:** UI spec in `04-follows-profiles.md`. Commit.
- [ ] **Step 2: Failing tests:** `ProfilePage`: `shows profile header with counts`, `follows a user and updates follower count` (button → "Following", count +1), `unfollows a user`, `shows edit link on own profile and no follow button`, `shows not-found message for unknown user`; `FollowListPage`: `lists followers and switches to following tab`; `EditProfilePage`: `saves bio and returns to profile`, `shows validation error from API`. Commit `test(frontend): add profile and follow flow tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(frontend): add profiles, follow button, follower lists and profile editing`.

### Task 18: Search page

**Files:**
- Create: `src/features/search/SearchPage.tsx`, `SearchPage.test.tsx`
- Modify: routes, handlers, `RightSidebar.tsx`

**Interfaces:**
- `SearchPage` (`/search?q=`): search input (label "Search users") synced to `q` query param (debounced 300 ms), results as `UserListItem` rows with `FollowButton`, states: prompt when empty, "No users found for “q”", loading, load-more.

- [ ] **Step 1:** UI spec in `06-search.md`. Commit.
- [ ] **Step 2: Failing tests:** `searches users by name and shows results`, `reads initial query from URL`, `shows no results message`, `follow from results updates button`. Commit `test(frontend): add user search tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(frontend): add user search page`.

### Task 19: Notifications UI

**Files:**
- Create: `src/api/notifications.ts`, `src/features/notifications/{NotificationsPage.tsx,useUnreadCount.ts}`, `NotificationsPage.test.tsx`, `useUnreadCount.test.tsx`
- Modify: `AppLayout.tsx` (badge wiring), routes, handlers

**Interfaces:**
- Produces `fetchNotifications(page)`, `fetchUnreadCount(): Promise<{count: number}>`, `markAllRead()`.
- `useUnreadCount()` → `useQuery({queryKey: ["notifications","unread"], queryFn, refetchInterval: 30_000, enabled: authenticated})`; badge shows count (`9+` above 9), hidden at 0.
- `NotificationsPage`: list rows: icon by verb, actor avatar + name link, copy — follow: "{name} followed you"; like: "{name} liked your tweet"; mention: "{name} mentioned you" — plus the tweet excerpt as plain text (there is no tweet detail page); unread rows highlighted. After the first page loads, calls `markAllRead()` and sets the unread query data to `{count: 0}`.

- [ ] **Step 1:** UI spec in `07-notifications.md`. Commit.
- [ ] **Step 2: Failing tests:** `renders follow, like and mention notifications with correct copy`, `highlights unread notifications`, `marks all as read on visit and clears the badge`, `shows empty state`; `useUnreadCount` `polls every 30 seconds` (fake timers: advance 30 000 ms → second request). Commit `test(frontend): add notifications page and badge tests`.
- [ ] **Step 3:** Implement. PASS. Commit `feat(frontend): add notifications page and unread badge polling`.

---

## Phase 3 — End-to-end, Docker, docs

### Task 20: Playwright E2E

**Files:**
- Create: `frontend/playwright.config.ts`, `frontend/e2e/{global-setup,auth.spec,core.spec,mobile.spec}.ts`, `docker/postgres/init.sql`
- Modify: `frontend/package.json`, `.github/workflows/ci.yml` (add `e2e` job), `.gitignore` if needed

**Interfaces:**
- `global-setup.ts`: resolves the backend Python (`process.env.E2E_PYTHON`, else `backend/.venv/Scripts/python.exe` on Windows / `backend/.venv/bin/python` elsewhere, else `python`), and with `DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://flock:flock@localhost:5432/flock_e2e"` runs `manage.py migrate`, `manage.py seed --reset` (via `child_process.execFileSync`, cwd `backend/`).
- `playwright.config.ts`: `webServer` array — Django `runserver 127.0.0.1:8001` (same env DATABASE_URL, `DJANGO_DEBUG=True`) and Vite on `5174` with `VITE_API_PROXY_TARGET=http://127.0.0.1:8001` (separate ports so a running dev stack doesn't collide); `baseURL http://localhost:5174`; projects `chromium` (desktop) and `mobile` (`devices["iPhone 13"]`, `testMatch: /mobile\.spec/`); `retries: process.env.CI ? 1 : 0`, `trace: "on-first-retry"`.
- `docker/postgres/init.sql`: `CREATE DATABASE flock_e2e OWNER flock;`.

- [ ] **Step 1: Write tests** (they exercise already-built features, so they should pass on first run; a failure is a real bug → fix in a separate `fix(…)` commit):
  - `auth.spec.ts` — `register, logout and log back in`: unique email/username per run (`Date.now()`), register → home heading → logout → `/login` → login → home; `login fails with wrong password` → error text; `protected route redirects to login`.
  - `core.spec.ts` — logged in as `demo@flock.dev`/`password123`: `posts a tweet that appears at the top`, `follows a user from search and sees their tweets on home` (pick a seed user demo does NOT follow — define in seed data comment, e.g. `marta`), `likes a tweet and the counter increments`, `notifications badge clears after visiting notifications`.
  - `mobile.spec.ts` — `bottom navigation works on a phone viewport`: bottom nav visible, side nav hidden, navigate to Search and Notifications.
- [ ] **Step 2:** `npx playwright install --with-deps chromium` then `npm run e2e` → PASS. Commit `test(e2e): add Playwright tests for auth, core flows and mobile navigation`.
- [ ] **Step 3:** CI `e2e` job: postgres service + create `flock_e2e` via `psql`, set up Python & Node, install deps, `npx playwright install --with-deps chromium`, `npm run e2e` with `E2E_PYTHON=python`; upload `playwright-report` on failure. Commit `ci: run Playwright end-to-end tests`.

### Task 21: Docker Compose

**Files:**
- Create: `backend/Dockerfile`, `backend/docker-entrypoint.sh`, `backend/.dockerignore`, `frontend/Dockerfile`, `frontend/.dockerignore`, `docker-compose.yml`

**Interfaces:**
- `db`: `postgres:16`, env user/password/db `flock`, volume `pgdata`, `./docker/postgres/init.sql` mounted into `/docker-entrypoint-initdb.d/`, healthcheck `pg_isready -U flock`, ports `5433:5432`.
- `backend`: build `./backend` (python:3.12-slim, `pip install -r requirements-dev.txt` so tests run in-container), env `DATABASE_URL=postgres://flock:flock@db:5432/flock`, `DJANGO_DEBUG=True`, `DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1,backend`, `CSRF_TRUSTED_ORIGINS=http://localhost:5173`, `depends_on: db: condition: service_healthy`, entrypoint `docker-entrypoint.sh`: `set -e; python manage.py migrate --noinput; python manage.py seed; exec python manage.py runserver 0.0.0.0:8000`. Ports `8000:8000`. Bind-mount `./backend:/app` for live reload.
- `frontend`: build `./frontend` (node:22-alpine, `npm ci`), command `npm run dev -- --host 0.0.0.0`, env `VITE_API_PROXY_TARGET=http://backend:8000`, ports `5173:5173`, bind-mount `./frontend:/app` with anonymous volume `/app/node_modules`, `depends_on: backend`.
- No `.env` required for compose (values inline), so `docker compose up --build` works on a fresh clone.

- [ ] **Step 1:** Write files. From a clean state: `docker compose down -v && docker compose up --build -d`, wait for health, then verify: `curl -s localhost:8000/api/health/` → `{"status":"ok"}`; open `http://localhost:5173`, log in as demo → timeline populated; `docker compose exec backend python -m pytest` → PASS (uses `db`). `docker compose restart backend` → seed prints "already present", container stays up.
- [ ] **Step 2:** Commit `build: add Docker Compose stack for database, backend and frontend`.

### Task 22: README and Runbook (English + Spanish)

**Files:** Create `README.md`, `README.es.md`; Modify `.env.example` if anything drifted.

- [ ] **Step 1:** `README.md` sections, in this order:
  1. Title, one-paragraph summary, feature list (required + bonus), screenshot placeholders optional.
  2. **Runbook**
     - Prerequisites (exact): Docker 25+ with Compose v2 (Docker path); or Python 3.12, Node 22 LTS (24 also tested), PostgreSQL 16+ (local path); Git.
     - Quick start (Docker): `git clone <repo> && cd <repo>` → `docker compose up --build` → open `http://localhost:5173` → credentials. (Migrations + seed run automatically.)
     - **Port note (callout box, both READMEs):** the Docker Postgres is published on host port **5433**, not 5432, so it doesn't clash with a locally installed PostgreSQL. Inside the Compose network services still use `db:5432`. To connect from the host: `psql -h localhost -p 5433 -U flock flock`. If you change the mapping to `5432:5432`, stop any local Postgres first or the container won't start ("port is already allocated"). Ports 8000 and 5173 must also be free.
     - Local setup: create role/DBs (exact `psql` commands: `CREATE ROLE flock WITH LOGIN PASSWORD 'flock' CREATEDB; CREATE DATABASE flock OWNER flock; CREATE DATABASE flock_e2e OWNER flock;`), `cp .env.example .env`, backend venv commands for **both** Windows PowerShell and macOS/Linux, `pip install -r requirements-dev.txt`, `python manage.py migrate`, `python manage.py seed`, `python manage.py runserver`; frontend `npm ci`, `npm run dev`.
     - Seed: `python manage.py seed` / `--reset`; Docker: `docker compose exec backend python manage.py seed --reset`.
     - Tests: backend `python -m pytest` (coverage gate 85%); frontend `npm test`, `npm run coverage`; e2e `npx playwright install chromium` + `npm run e2e`; in Docker `docker compose exec backend python -m pytest`.
     - Environment variables table (every var in `.env.example`: name, description, example).
     - Credentials: `demo@flock.dev` / `password123` (+ two other seed users).
  3. **Technical decisions**: stack & why (Django batteries vs FastAPI; why not Java/Spring Boot for a 72h scope — boilerplate, config surface, slower iteration with agentic tools; the author's Java background), repo layout & service layer, timeline + follow graph (fan-out-on-read, indexes, cursor pagination, how it would scale: fan-out-on-write/hybrid, Redis timelines), authentication (session cookies, CSRF, hashing, throttling, 401 semantics, why not JWT), notifications design decisions, testing strategy (pyramid with counts and coverage numbers measured at the end), trade-offs & limitations (no replies/retweets/images, polling not push, no email verification, ILIKE search without trigram index, dev server in Docker), **AI tools**: Claude Code with Claude Opus 5.5 (`claude-opus-5-5`); how it was directed — brainstorming → design doc → implementation plan → SDD specs per feature → TDD commits → subagent reviews; what was reviewed manually. Include an **"Execution strategy: why no per-task subagents"** subsection: the plan was executed inline (one agent session + one independent whole-branch review at the end) for cost and time reasons (individual $20 plan, 72h window). State plainly that subagent-driven development would be the ideal: a fresh implementer per task (no context pollution/compaction drift on later tasks), an independent reviewer gating each task (catches errors before later tasks build on them), and parallelism for independent tasks. Trade-offs: ~2–3× token cost and slower wall-clock because each subagent re-reads the codebase. How we compensated: fully specified plan with pinned interfaces, strict TDD as the per-task gate, a progress ledger, and the final fresh-context review.
- [ ] **Step 2:** `README.es.md`: faithful Spanish translation, with a language switch link at the top of both files.
- [ ] **Step 3:** Commit `docs: add README with runbook and technical decisions` and `docs: add Spanish README translation`.

### Task 23: Final verification and polish

- [ ] **Step 1:** Fresh-clone Runbook dry run: clone the repo into a temp dir, follow the README's Docker path verbatim → app usable with demo user. Then the local path verbatim (on this Windows machine) → works. Fix any drift (`fix(docs): …`).
- [ ] **Step 2:** Full suites: `python -m pytest` (record coverage %), `npm run lint && npm run typecheck && npm run coverage`, `npm run e2e`. Put the real numbers into both READMEs (`docs: update test coverage figures`).
- [ ] **Step 3:** Responsive check at 375, 768, 1280 px on every page; fix issues as `fix(frontend): …` / `style(frontend): …` commits.
- [ ] **Step 4:** Cleanup pass: dead code, console logs, TODOs, consistent naming; `ruff`, `eslint` clean. Commit `chore: final cleanup`.
- [ ] **Step 5:** With the user's confirmation: `gh repo create <name> --public --source . --push`; verify CI is green on GitHub.

---

## Addendum (post-delivery): profile photos — spec `docs/specs/09-avatars.md`

### Task 24: Backend avatar upload
**Files:** create `backend/apps/accounts/avatars.py`, `apps/accounts/tests/test_avatars.py`; modify `accounts/models.py` (+migration), `serializers.py`, `views.py`, `urls.py`, `social/serializers.py`, `config/settings.py`, `config/urls.py`, `requirements.txt` (`Pillow>=11`), `conftest.py` (autouse tmp `MEDIA_ROOT`).
**Interfaces:**
- `User.avatar` / `User.avatar_large`: `ImageField(upload_to="avatars/", blank=True)`.
- `avatars.MAX_AVATAR_BYTES = 2 * 1024 * 1024`, `THUMB_SIZE = 96`, `LARGE_SIZE = 800`.
- `avatars.render_avatar(upload: File) -> tuple[ContentFile, ContentFile]` (thumb, large; raises `django.core.exceptions.ValidationError`).
- `avatars.set_avatar(user, upload) -> User`, `avatars.remove_avatar(user) -> User` (delete old files).
- Serializer mixin `AvatarUrlsMixin` adding `avatar_url`, `avatar_large_url` (relative `/media/...` or `None`) to `UserSummarySerializer`, `MeSerializer`, `UserListSerializer`, `ProfileSerializer`.
- `PUT|DELETE /api/auth/me/avatar/` (`MultiPartParser`).
**Tests:** valid PNG → both sizes exact; small image not upscaled; RGBA flattened; EXIF rotation; GIF / text / >2 MB rejected; replace deletes old files; delete clears; URLs appear in tweet/profile/list payloads; 401s; timeline query count unchanged.
**Commits:** `test(accounts): …` → `feat(accounts): …`.

### Task 25: Frontend photo, upload and preview
**Files:** modify `src/api/{client,types,auth}.ts`, `components/Avatar.tsx`, `features/profile/{EditProfilePage,ProfilePage}.tsx`, `vite.config.ts` (proxy `/media`), test fixtures/handlers; create `components/PhotoPreview.tsx`, tests.
**Interfaces:** `apiFetch` accepts `body: FormData` (no JSON header); `uploadAvatar(file: File): Promise<Me>`, `removeAvatar(): Promise<Me>`; `UserSummary.avatar_url: string | null`, `avatar_large_url: string | null`; `<Avatar user size />` renders `<img>` when `avatar_url`; `<PhotoPreview src alt onClose />` dialog.
**Tests:** Avatar image vs initials (+ broken image fallback); Edit profile upload shows photo in menu, error shown, remove → initials; profile preview opens, closes via Escape / backdrop / Close, focus returns; no button without photo.

### Task 26: Docker, E2E, docs
Media volume in Compose, `media/` git-ignored, Playwright test uploads a real PNG and opens the preview, README + design §17 + testing.md updated.

## Addendum (post-delivery): tweet images — spec `docs/specs/10-tweet-images.md`

### Task 27: Shared image pipeline (refactor)
Extract `apps/core/images.py`: `load_image(upload, *, max_bytes, max_label) -> PIL.Image` (size check, decode, format whitelist JPEG/PNG/WEBP, EXIF transpose, flatten to RGB) and `encode_jpeg(image, folder_hint) -> ContentFile`. `apps/accounts/avatars.py` uses it. Existing avatar tests must stay green (behaviour unchanged).

### Task 28: Backend tweet images
`Tweet.image` (`ImageField(upload_to="tweets/", blank=True)`), `image_width`, `image_height` (nullable). Constraint `text <> '' OR image <> ''` (replaces the text-only check). `apps/tweets/images.py`: `MAX_TWEET_IMAGE_BYTES = 5 MB`, `MAX_TWEET_IMAGE_SIDE = 1600`, `render_tweet_image(upload) -> tuple[ContentFile, int, int]`. `create_tweet(*, author, text, image=None)`; `delete_tweet` removes the file on commit. `TweetSerializer.image -> {url, width, height} | None`; `TweetCreateView` parsers JSON + multipart. Tests per spec acceptance criteria.

### Task 29: Frontend + E2E + docs
`Tweet.image` type; `createTweet(text, image?)` (FormData when image); ComposeBox add/preview/remove image; TweetCard image + lightbox (`PhotoPreview` gains `shape: 'circle' | 'rect'`). MSW handler accepts multipart. E2E posts a real PNG and opens it. README/testing/design updated.

## Addendum (post-delivery): bookmarks — spec `docs/specs/11-bookmarks.md`

### Task 30: Backend bookmarks
`Bookmark(user, tweet, created_at)`, unique `(user, tweet)`, index `(user, -created_at, -id)`. `bookmark_tweet` / `unbookmark_tweet -> bool` (idempotent, IntegrityError-safe). `with_engagement` adds `bookmarked_by_me` (`Exists`). `POST|DELETE /api/tweets/<pk>/bookmark/`. `GET /api/bookmarks/`: tweets bookmarked by the viewer, annotated `bookmarked_at`, cursor pagination ordered `(-bookmarked_at, -id)`. `bookmarks` added to `RESERVED_USERNAMES`.

### Task 31: Frontend + E2E + docs
`Tweet.bookmarked_by_me`; `bookmarkTweet` / `unbookmarkTweet` / `fetchBookmarks`; `bookmarksFeedKey = ['feed','bookmarks']`; TweetCard toggle (optimistic, rollback; removing on the Bookmarks page drops the row); `BookmarksPage`; nav item (`hidden sm:flex`) + account-menu link (`sm:hidden`). E2E: bookmark from Home → listed → remove → gone. README/testing/design updated.

## Addendum (post-delivery): dark mode — spec `docs/specs/12-dark-mode.md`

### Task 32: Theme logic + tokens + toggle
`src/lib/theme.ts`: `type ThemePreference = 'system' | 'light' | 'dark'`, `THEME_STORAGE_KEY = 'flock-theme'`, `readThemePreference()`, `storeThemePreference(p)`, `resolveTheme(p, prefersDark: boolean) -> 'light' | 'dark'`, `applyTheme(t)`. `ThemeProvider` + `useTheme()` (`{preference, resolvedTheme, setPreference}`, live `matchMedia` listener). Inline no-flash script in `index.html`. Tailwind `darkMode: 'class'` with token colours over CSS vars; every component migrated to the tokens. Account menu radio group "Theme". Tests: theme unit tests, toggle integration test, a source-scan test forbidding hard-coded neutral colour classes. E2E: switch to dark, check the computed background, reload, and `colorScheme: 'dark'` emulation with System. Docs updated.

## Addendum (post-delivery): tweet search — spec `docs/specs/13-tweet-search.md`

### Task 33: Backend full-text tweet search
GIN functional index `tweet_text_search_idx` on `to_tsvector('simple', text)` (`GinIndex(SearchVector("text", config="simple"))`). `services.search_tweets(*, viewer, query) -> QuerySet[Tweet]` filtering on `SearchVector("text", config="simple")` against `SearchQuery(q, config="simple", search_type="websearch")`, plus `with_engagement`. `GET /api/tweets/search/?q=` (route before `tweets/<int:pk>/`), `TimelineCursorPagination`, `q` 1–100. `django.contrib.postgres` added to `INSTALLED_APPS`. Tests per acceptance criteria.

### Task 34: Frontend tabs + E2E + docs
`searchTweets(q, cursor)`; SearchPage tabs (`tab` URL param, `people` default) with the Tweets tab reusing `useTweetFeed` + `TweetList`. E2E: search for a word from a seed tweet. README/testing/design updated.

## Addendum (post-delivery): mention autocomplete — spec `docs/specs/14-mention-autocomplete.md`

### Task 35: Composer mention autocomplete (frontend only)
`src/lib/mentionQuery.ts`: `activeMentionQuery(text, caret) -> {query, start} | null` and `insertMention(text, start, caret, username) -> {text, caret}`. `useMentionSuggestions(query)` (debounced 150 ms, `searchUsers`, first 5). `ComposeBox` wires the ARIA combobox and the keyboard handling. Tests: unit (trigger rules, insertion) + integration (listbox, keyboard, click, Escape, email) + E2E (pick Marta → linked mention). Docs updated.
