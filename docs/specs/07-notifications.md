# Spec 07 — Notifications (bonus)

The brief leaves this "intentionally ambiguous". These are our design decisions and why.

## Which events notify
| Event | Recipient | Copy (UI) |
|---|---|---|
| `follow`: someone follows you | the followed user | "{name} followed you" |
| `like`: someone likes your tweet | the tweet's author | "{name} liked your tweet" |
| `mention`: someone mentions `@you` in a new tweet | each mentioned user | "{name} mentioned you" |

Not included: replies/retweets (out of scope), digest emails, push.

## Rules (and why)
1. **No self-notifications.** Liking your own tweet or mentioning yourself is noise.
2. **Dedupe.** One notification per `(recipient, actor, verb, tweet)`, enforced by a unique constraint (`NULLS NOT DISTINCT`, so follow notifications without a tweet dedupe too). Like → unlike → like never produces two notifications, and double clicks can't spam.
3. **Undo retracts.** Unfollowing or unliking deletes the matching notification. A notification for something that no longer exists would mislead.
4. **Deleting a tweet** cascades to its like/mention notifications.
5. **Mentions** are parsed when the tweet is created with `(?<![\w@])@([A-Za-z0-9_]{3,15})`: case-insensitive, deduped, **max 10 per tweet** (an anti-spam cap). Only existing users other than the author get notified. There is no Mention table; the frontend linkifies `@tokens` and an unknown user shows a "doesn't exist" profile.
6. **Delivery: polling, not push.** The client polls `unread-count` every **30 s** and shows a badge. Push (SSE/WebSockets) would need an ASGI server and long-lived connections; a 30 s delay is acceptable for this product and far simpler to run and test.
7. **Read state:** opening the notifications page marks as read everything **up to the newest notification it loaded**, bounded by that notification's `created_at` (`up_to`), so one that arrives meanwhile stays unread. The bound is on time, not id: ids don't have to follow `created_at` (the seed backdates notifications). We don't track per-item reads: that's a lot of interaction for little value.

## Data model
`Notification(recipient, actor, verb ∈ {follow, like, mention}, tweet?, read_at?, created_at)`
Indexes: `(recipient, -created_at)` for the list, plus a partial index on unread rows for the badge count.

## API contract (prefix `/api/notifications`)
| Method & path | Auth | Success |
|---|---|---|
| `GET /` | ✔ | 200 `CursorPage<Notification>` newest first (cursor: new notifications arriving at the top don't repeat rows on "Load more") |
| `GET /unread-count/` | ✔ | 200 `{"count": int}` |
| `POST /mark-read/` | ✔ | `{up_to?}` (ISO datetime) → 204. Marks unread notifications with `created_at <= up_to` (all if omitted) |

```
Notification = {id, verb, actor: {username, display_name}, tweet: {id, text} | null,
                created_at, read: bool}
```

## Acceptance criteria
- [ ] Follow → notification; unfollow → gone.
- [ ] Like by another user → notification for the author; self-like → none.
- [ ] Like, unlike, like → exactly one notification.
- [ ] `@ana @ANA @ghost` in a tweet notifies `ana` once and ignores `ghost`.
- [ ] Mark-read sets the unread count to 0. Users only ever see their own notifications.

## UI
- **Badge:** the Notifications nav item shows the unread count (hidden at 0, `9+` above 9). It's fetched with `useQuery` and `refetchInterval: 30_000`, only while authenticated.
- **Page** (`/notifications`): newest first. Each row has an icon by verb (person, heart, @), the actor's avatar and name (linking to their profile) and the copy:
  - follow → "{name} followed you"
  - like → "{name} liked your tweet", plus the tweet excerpt
  - mention → "{name} mentioned you", plus the tweet excerpt
- Unread rows are highlighted. Once the first page loads, the client calls `mark-read` and sets the cached badge count to 0, but rows keep their highlight for this visit, so you can still see what was new.
- Empty state: "Nothing to see here yet". "Load more" for older pages.
