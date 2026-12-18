# Spec 14 — @mention Autocomplete in the Composer

## User story
- While typing `@something` in the composer I see a list of matching users and can pick one, instead of typing the exact handle.

## Behaviour
- **Trigger:** the text right before the caret matches an in-progress mention, `(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]{1,15})$`. That's the same boundary rule as the backend mention parser, so `a@b.com` never triggers it. A space or punctuation after the handle closes the list.
- **Suggestions:** up to **5** users from the existing `GET /api/users/?q=` (username or display name; username-prefix matches first). Requests are debounced (**150 ms**); results for an older query never replace newer ones (TanStack Query keyed by the term).
- **Picking** replaces the in-progress `@partial` with `@username ` (a trailing space) and puts the caret right after it.
- **Keyboard:** ↓ / ↑ move the active option (wrapping around); **Enter** or **Tab** pick it (and don't submit or blur); **Escape** closes the list for the current token. Mouse and touch pick on press.
- **Accessibility (ARIA combobox):** the textarea gets `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` and `aria-activedescendant`. The list is a `role="listbox"` labelled "Suggested users", and each `role="option"` has avatar, display name and `@username`, with `aria-selected` on the active one.
- No backend changes.

## Acceptance criteria
- [ ] Typing `hola @an` shows a listbox that contains Ana.
- [ ] ↓ then Enter inserts `@ana ` and closes the list, without submitting the tweet.
- [ ] Clicking an option inserts it the same way.
- [ ] Escape closes the list; typing on in a new token can reopen it.
- [ ] `mail me at a@b` and `@ana ` (after a space) show no list.
- [ ] E2E: `@ma` → pick Marta → post → the tweet links to `/marta`.

## Live mention highlighting (added)
- While typing, `@handles` in the composer are shown in **brand blue**, matching how they render once posted.
- **Technique:** a `<textarea>` can't colour part of its text. So an `aria-hidden` backdrop behind it renders the same text with identical font, padding and wrapping (`whitespace-pre-wrap`, `break-words`), with mentions wrapped in coloured spans. The textarea's own text is transparent (`caret-color` keeps the caret visible), and the backdrop follows the textarea's scroll position.
- **One rule for everything:** a shared `splitMentions(text)` (the backend's boundary rule) feeds both the composer highlight and the linkified posted tweet, so what's blue while typing is exactly what becomes a link; `a@b.com` stays plain.
- Screen readers keep reading the textarea; the backdrop is decorative.

### Acceptance criteria (highlighting)
- [ ] Typing `hola @ana y a@b.com` highlights `@ana` only; the textarea value is unchanged.
- [ ] A trailing newline keeps the backdrop aligned (no off-by-one line).
- [ ] E2E: a mention typed in the composer has the brand colour (computed style).
