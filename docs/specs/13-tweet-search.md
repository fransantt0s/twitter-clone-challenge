# Spec 13 — Tweet Search

## User stories
- As a user I can search **tweets by their words**, not only people, from the same Search page.

## Matching: PostgreSQL full-text search
- `to_tsvector('simple', text)` matched against `websearch_to_tsquery('simple', q)`:
  - **whole words**, case-insensitive: `café` matches "Me tomé un café", while `caf` does not;
  - **web-search syntax**: `"exact phrase"`, `this OR that`, `-exclude`;
  - the `simple` configuration (no English stemming or stop words) behaves the same for Spanish and English content. `@ana` matches tweets mentioning ana.
- A **GIN index** on that expression keeps search fast as the table grows (functional index, no extra column).
- Trade-off: no partial-word or typo matching (trigram indexes or a search engine would add that). It's documented in the README.

## Results
- Tweets from **everyone** (search isn't limited to people you follow), **newest first**, cursor-paginated (20 per page), with the same engagement fields as feeds (`like_count`, `liked_by_me`, `bookmarked_by_me`, `image`) and no N+1 queries.
- `q` is trimmed and must be 1–100 characters; otherwise 400 `{"q": [...]}`. A query that has no searchable terms (like `-` or `""`) returns an empty page.

## API
| Method & path | Auth | Success | Errors |
|---|---|---|---|
| `GET /api/tweets/search/?q=` | ✔ | 200 `CursorPage<Tweet>` | 400; 401 |

## UI
- The Search page has two tabs, **People** (default, existing behaviour) and **Tweets**, sharing the same input. The tab is kept in the URL (`/search?q=…&tab=tweets`).
- The Tweets tab shows tweet cards with infinite scroll, a prompt when the query is empty, and "No tweets found for “q”" when nothing matches.

## Acceptance criteria
- [ ] `café` finds tweets containing the word in any case, and doesn't find tweets where it only appears as part of another word.
- [ ] `"exact phrase"`, `OR` and `-word` behave as described.
- [ ] Results come from all authors, newest first, paginated without duplicates; the query count is constant.
- [ ] The query plan can use the GIN index (the index exists on the expression).
- [ ] UI: switching to Tweets shows matching tweets; the tab survives in the URL.
