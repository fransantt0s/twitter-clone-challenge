# Spec 11 — Bookmarks (save tweets for later)

## User stories
- As a user I can **bookmark** any tweet and **remove** the bookmark.
- I have a **Bookmarks** page listing what I saved, **most recently saved first**, with infinite scroll.

## Rules
- **Private:** there's no public counter and no notification. Only the bookmarking user knows; other users' payloads never reveal it.
- One bookmark per `(user, tweet)` (unique constraint). Bookmark and unbookmark are **idempotent**, just like likes.
- The list is ordered by **when the tweet was saved** (`bookmark.created_at`, then id), not by when it was posted. It's cursor-paginated on that time, so saving more tweets while scrolling never repeats rows.
- Deleting a tweet removes it from everyone's bookmarks (cascade).
- `bookmarks` becomes a reserved username, because the page lives at `/bookmarks` next to `/:username`.

## API
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `POST /api/tweets/{id}/bookmark/` | ✔ | 200 `{"bookmarked_by_me": true}` | 401; 404 |
| `DELETE /api/tweets/{id}/bookmark/` | ✔ | 200 `{"bookmarked_by_me": false}` | 401; 404 |
| `GET /api/bookmarks/` | ✔ | 200 `CursorPage<Tweet>` (most recently saved first) | 401 |

Every `Tweet` gains `bookmarked_by_me: bool`, an `EXISTS` annotation in the same query (no N+1).

## UI
- **Tweet card:** a bookmark toggle (`aria-pressed`) labelled "Bookmark" or "Remove bookmark", with a filled icon when saved. It's optimistic, with rollback on error, and updates every feed that shows the tweet.
- **Bookmarks page** (`/bookmarks`): header "Bookmarks", the saved tweets with infinite scroll, and an empty state "You haven't saved any tweets yet". Removing a bookmark from this page takes the tweet off the list.
- **Navigation:** a "Bookmarks" item in the left nav on tablet and desktop. On phones it's inside the account menu, so the bottom bar keeps 4 icons.

## Acceptance criteria
- [ ] Bookmarking twice leaves one bookmark; unbookmarking when not saved is a no-op.
- [ ] `bookmarked_by_me` is true only for the user who saved it; `like_count` is unaffected and no notification is created.
- [ ] Saving an old tweet puts it first in `/api/bookmarks/`; paging stays stable when another tweet is saved mid-scroll.
- [ ] Deleting a bookmarked tweet removes it from the list.
- [ ] Registering the username `bookmarks` is rejected.
- [ ] UI: bookmark a tweet → it appears on the Bookmarks page; remove it there → it disappears.
