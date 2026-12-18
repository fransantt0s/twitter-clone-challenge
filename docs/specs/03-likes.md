# Spec 03 — Likes

## User stories
- As a user I can **like** and **unlike** any tweet.
- Every tweet shows its **like counter** and whether **I** liked it.

## Rules
- A user likes a tweet at most once (DB unique constraint on `(user, tweet)`).
- Like and unlike are **idempotent**: repeating a request (a double click, a retry) never creates a second like and never fails.
- Liking your own tweet is allowed (it just doesn't notify you; see spec 07).
- Deleting a tweet deletes its likes.
- Every endpoint that returns tweets annotates `like_count` and `liked_by_me` in the same SQL query, with no N+1 queries.

## API contract
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `POST /api/tweets/{id}/like/` | ✔ | 200 `{"like_count": int, "liked_by_me": true}` | 401; 404 |
| `DELETE /api/tweets/{id}/like/` | ✔ | 200 `{"like_count": int, "liked_by_me": false}` | 401; 404 |

## Acceptance criteria
- [ ] Liking twice leaves exactly one like and `like_count == 1`.
- [ ] Unliking a tweet I never liked returns 200 with an unchanged count.
- [ ] `GET /api/tweets/{id}/` reports the right `like_count` and `liked_by_me` for the viewer.
- [ ] Serializing 10 tweets with likes takes a constant number of queries.

## UI
- The like button is a toggle (`aria-pressed`), labelled "Like" or "Unlike", with the count next to it. The heart is filled when liked.
- **Optimistic:** the count and state change immediately in every feed that shows the tweet; the server response then sets the real values; on error the change rolls back.
