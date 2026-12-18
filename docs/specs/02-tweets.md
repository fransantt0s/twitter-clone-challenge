# Spec 02 — Tweets

## User stories
- As a user I can **post a tweet** of up to 280 characters.
- As a user I can **delete my own tweets**, and only mine.
- As a user I can **view a single tweet**.

## Rules
- `text` is trimmed; after trimming it must be **1–280 characters**. Whitespace-only text is rejected.
- Length is counted in **Unicode code points**, so an emoji counts as one character (280 emoji are accepted, 281 are not). The frontend counter must count the same way (`[...text].length`).
- Deleting is a hard delete. It cascades to the tweet's likes and notifications.
- Only the author can delete: others get **403**; a missing tweet is **404**.
- `created_at` defaults to "now" but is a normal field, so the seed can backdate tweets.

## API contract (prefix `/api`)
| Method & path | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `POST /tweets/` | ✔ | `{text}` | 201 `Tweet` | 400 `{"text": [...]}`; 401 |
| `GET /tweets/{id}/` | ✔ | – | 200 `Tweet` | 401; 404 |
| `DELETE /tweets/{id}/` | ✔ | – | 204 | 401; 403; 404 |

```
Tweet = {
  id: int, text: str, created_at: ISO-8601,
  author: {username, display_name},
  like_count: int, liked_by_me: bool, is_own: bool
}
```

## Acceptance criteria
- [ ] `"  hello  "` is stored as `"hello"`.
- [ ] `""` and `"   \n"` are rejected with an error on `text`.
- [ ] 281 characters are rejected; 280 emoji are accepted.
- [ ] Deleting someone else's tweet returns 403 and the tweet still exists.
- [ ] Unauthenticated create/get/delete return 401.
