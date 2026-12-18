# Spec 04 — Follows & Profiles

## User stories
- As a user I can **follow** and **unfollow** other users.
- As a user I can open anyone's **profile** and see their name, bio, join date, follower, following and tweet counts, and whether I follow them.
- As a user I can see the **followers** and **following** lists of any profile.

## Follow graph model
A `Follow(follower → following)` row is a directed edge. Constraints:
- unique `(follower, following)`: an edge exists at most once;
- DB check `follower != following`: nobody can follow themselves (the API returns 400 before the DB gets that far).

Indexes: the unique constraint covers "who do I follow" (`follower` first); a second index on `(following, -created_at)` covers "my followers, newest first".

## Rules
- Follow and unfollow are **idempotent**: repeating them never errors and never duplicates.
- Username lookups in URLs are **case-insensitive** (`/api/users/DEMO/` finds `demo`). Unknown username → 404.
- Lists are page-number paginated, 20 per page, newest edge first, and each row says whether the **viewer** follows that user.

## API contract (prefix `/api/users`)
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `GET /{username}/` | ✔ | 200 `Profile` | 401; 404 |
| `POST /{username}/follow/` | ✔ | 200 `{"is_following": true, "follower_count": int}` | 400 self; 401; 404 |
| `DELETE /{username}/follow/` | ✔ | 200 `{"is_following": false, "follower_count": int}` | 401; 404 |
| `GET /{username}/followers/` | ✔ | 200 `Page<UserListItem>` | 401; 404 |
| `GET /{username}/following/` | ✔ | 200 `Page<UserListItem>` | 401; 404 |

```
Profile      = {username, display_name, bio, date_joined, follower_count, following_count,
                tweet_count, is_following, is_me}
UserListItem = {username, display_name, bio, is_following}
Page<T>      = {count, next, previous, results: T[]}
```

## Acceptance criteria
- [ ] Following twice leaves exactly one edge; follower_count == 1.
- [ ] Following yourself returns 400 with `detail`.
- [ ] 25 followers → `count == 25`, first page has 20 results and a `next` link.
- [ ] Profile counts are exact; `is_me` is true only on your own profile.

## UI
- **Profile** (`/:username`): header with a large avatar, display name, `@username`, bio and "Joined Month YYYY". Counts link to `/:username/followers` and `/:username/following`; the tweet count shows in the header subtitle. Below the header, the user's tweets (same card and infinite scroll as Home).
  - Someone else's profile shows a **Follow / Following** toggle (`aria-pressed`). Your own profile shows an "Edit profile" link instead.
  - An unknown username shows "This account doesn't exist".
- **Follow button:** updates immediately (optimistic), then refreshes the profile counts, follower lists, suggestions and the home timeline.
- **Followers / Following** (`/:username/followers`, `/:username/following`): two tabs, rows with avatar, names, bio and a follow toggle (hidden on your own row), and "Load more" for the next page.
- **Edit profile** (`/settings/profile`): "Display name" and "Bio" fields (the bio shows remaining characters out of 160). "Save" updates the session user and returns to your profile; API errors show under each field.
- **Who to follow:** a sidebar card on desktop, also shown in the empty Home timeline. It lists up to 5 suggestions, each with a follow toggle.
