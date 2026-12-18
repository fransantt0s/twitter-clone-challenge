# Spec 06 — User Search & Suggestions

## User stories
- As a user I can **search users** by name or username.
- As a user I see a few **"who to follow"** suggestions.

## Search rules
- Query param `q`, trimmed, **1–50 characters**; missing, blank or too long → 400 `{"q": [...]}`.
- Matches `username` OR `display_name`, case-insensitive substring (`ILIKE '%q%'`).
- Ranking: usernames that **start with** `q` first, then alphabetical by username.
- The searcher is excluded from the results. Each row says whether the searcher follows that user.
- Page-number pagination, 20 per page.

## Suggestions rules
- Up to **5** users who are neither the viewer nor already followed by the viewer.
- Most-followed first, then alphabetical by username.

## API contract
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `GET /api/users/?q=` | ✔ | 200 `Page<UserListItem>` | 400; 401 |
| `GET /api/users/suggestions/` | ✔ | 200 `UserListItem[]` | 401 |

`suggestions` is a reserved username, so the route can't clash with `/api/users/{username}/`.

## Trade-off
`ILIKE '%q%'` can't use a B-tree index. That's fine at this size; at scale we'd add a `pg_trgm` GIN index or a search engine. This is documented in the README.

## Acceptance criteria
- [ ] `q=AN` finds `ana` (username) and `Juan` (display name) but not the searcher.
- [ ] With `q=an`, `ana` (prefix match) comes before `juan`.
- [ ] Blank `q` returns 400.
- [ ] Suggestions never include me or people I already follow.

## UI
- `/search?q=`: a search input labelled "Search users", kept in sync with the `q` URL param (debounced 300 ms, so the URL is shareable and Back works).
- States: a prompt ("Search people by name or @username") while empty; a spinner while loading; "No users found for “q”" when there are no results; result rows (avatar, names, bio, follow toggle); "Load more" for the next page.
- On desktop, the right-sidebar search box submits to this page.
