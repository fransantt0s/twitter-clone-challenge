# Spec 05 — Home Timeline & User Tweets

## User stories
- As a user my **home timeline** shows my own tweets and the tweets of everyone I follow, newest first.
- I can keep scrolling: the timeline loads 20 tweets at a time (**infinite scroll**).
- On a profile I see that user's tweets, newest first, with the same pagination.

## Model: fan-out on read
The timeline is computed **at read time** with a single indexed query:

```sql
SELECT … FROM tweets_tweet
WHERE author_id = :me
   OR author_id IN (SELECT following_id FROM social_follow WHERE follower_id = :me)
ORDER BY created_at DESC, id DESC
LIMIT 21;           -- cursor page
```

- **Why:** it's always consistent (unfollowing or deleting shows up immediately), needs no background jobs and no denormalized table, and at this scale it's fast thanks to the `(author_id, created_at DESC, id DESC)` index.
- **Rejected:** fan-out on write (a `timeline_entries` row per follower per tweet). It's the right tool at Twitter scale, but it needs backfill on follow, cleanup on unfollow/delete, and async workers. Documented in the README as "how this would scale" (hybrid: fan-out on write for regular accounts, on read for celebrities).

## Pagination: cursor-based
- Ordering `(-created_at, -id)`, 20 per page. The response is `{next, previous, results}`; `next` is an opaque URL with a `cursor` param.
- A cursor encodes a **position**, not an offset: tweets posted while you scroll don't shift later pages, so there are no duplicates or gaps (offset pagination would repeat tweets).
- `-id` orders ties between tweets created in the same instant; DRF disambiguates tied positions with an offset inside the cursor.

## API contract
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `GET /api/timeline/` | ✔ | 200 `CursorPage<Tweet>` | 401 |
| `GET /api/users/{username}/tweets/` | ✔ | 200 `CursorPage<Tweet>` | 401; 404 |

## Acceptance criteria
- [ ] Includes my own tweets and the tweets of people I follow; excludes strangers.
- [ ] Walking all `next` links over 45 tweets yields 45 unique ids in strictly descending order.
- [ ] Creating a tweet between page 1 and page 2 doesn't produce duplicates.
- [ ] Unfollowing removes that user's tweets immediately.
- [ ] Constant number of queries regardless of page content.

## UI
- Home lists the timeline 20 tweets at a time. An `IntersectionObserver` sentinel at the bottom loads the next page automatically, and a visible "Load more" button does the same (useful for keyboards, and as a fallback).
- States: a spinner while loading the first page; an error message with a "Retry" button; an empty state ("Your timeline is empty") with a link to search for people to follow.
