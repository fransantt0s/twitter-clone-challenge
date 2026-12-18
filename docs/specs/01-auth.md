# Spec 01 — Authentication & User Profile

## User stories
- As a visitor I can **register** with email, username, display name and password, and I'm logged in right away.
- As a visitor I can **log in** with my email and password.
- As a user I can **log out**, which ends my session on the server.
- As a user I can see **who I am** (`me`) and **edit** my display name and bio.
- As a visitor I cannot use any other part of the app: every other endpoint requires a session.

## Field rules
| Field | Rule |
|---|---|
| `email` | Valid email, unique **case-insensitively**, stored lowercased. Login identifier. |
| `username` | 3–15 chars, `^[A-Za-z0-9_]+$`, unique **case-insensitively**, not reserved. Not editable after signup. |
| `display_name` | 1–50 chars. Editable. |
| `bio` | 0–160 chars. Editable. |
| `password` | Django validators: min 8 chars, not too common, not all digits, not too similar to the user's attributes. Stored hashed (PBKDF2). |
| avatar | No field. The UI renders a placeholder from initials + a colour derived from the username. |

Reserved usernames (they clash with frontend routes `/:username`):
`login, register, logout, search, notifications, settings, api, admin, home, explore, suggestions, me, static`.

## API contract (JSON, prefix `/api/auth`)
| Method & path | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `GET /csrf/` | – | – | 204, sets `csrftoken` cookie | – |
| `POST /register/` | – | `{email, username, display_name, password}` | 201 `Me`, session started | 400 field errors; 403 missing CSRF; 429 throttled |
| `POST /login/` | – | `{email, password}` | 200 `Me`, session started | 400 `{"detail": "Invalid email or password."}`; 403; 429 |
| `POST /logout/` | ✔ | – | 204, session flushed | 401 |
| `GET /me/` | ✔ | – | 200 `Me` | 401 |
| `PATCH /me/` | ✔ | `{display_name?, bio?}` | 200 `Me` | 400; 401 |

`Me = {username, email, display_name, bio}`. `username` and `email` are read-only on `PATCH`.

## Behaviour
- Sessions are Django sessions in an **httpOnly, SameSite=Lax** cookie (`Secure` when `DEBUG=False`). `login()` rotates the session key.
- Unsafe methods require the `X-CSRFToken` header matching the `csrftoken` cookie, including login and register.
- Unauthenticated requests get **401**, not 403, so the SPA can tell "not logged in" from "forbidden".
- Login and register are throttled at **10 requests/minute** per client.
- Login errors are generic: the response never reveals whether the email exists.

## Acceptance criteria
- [ ] Registering with `Ana@Example.com` stores `ana@example.com`; logging in with `ANA@example.COM` works.
- [ ] Registering `DEMO` when `demo` exists fails with an error on `username`.
- [ ] Reserved or malformed usernames fail with an error on `username`.
- [ ] Weak passwords fail with an error on `password`.
- [ ] After logout, `GET /me/` returns 401.
- [ ] The full flow (csrf → register → me → logout → login → me) works with CSRF enforced.
- [ ] The 11th login attempt within a minute returns 429.

## UI
- **Routes:** `/login` and `/register` are public; every other route sits behind a `RequireAuth` guard.
- **Boot:** the app calls `GET /api/auth/csrf/` and then `GET /api/auth/me/`. A spinner shows until auth state is known. A 401 means "anonymous".
- **Guard:** anonymous users are redirected to `/login`, remembering where they were headed (`state.from`). After a successful login or registration they land there (default `/`).
- **Session expiry:** any 401 from any API call clears auth state, so the guard sends the user to `/login`. After logging in they come back to the page they were on.
- **Login page:** heading "Log in"; fields "Email" and "Password"; button "Log in"; link "Create an account". A failed login shows "Invalid email or password." in an alert.
- **Register page:** heading "Create your account"; fields "Email", "Username", "Display name" and "Password"; button "Sign up". API field errors are shown under each field.
- **Logout:** a "Log out" button calls the API, clears state and shows `/login`.
- The submit button is disabled while the request is in flight.
