# Spec 00 — Responsive App Shell

Mobile-first: unprefixed Tailwind classes are the **phone** styles; `sm:` (≥ 640px) and `lg:` (≥ 1024px) layer the larger layouts on top.

| Breakpoint | Layout |
|---|---|
| **Mobile** < 640px | Single column. Sticky top bar with the brand and the account menu (top-right). **Fixed bottom tab bar**: Home, Search, Notifications (badge), Profile. Floating "compose" button above the tab bar. Content has bottom padding so the tab bar never covers it. |
| **Tablet** 640–1024px | The same primary nav becomes an **icon-only left rail**; the account menu sits at the bottom of the rail. Main column up to 600px wide. |
| **Desktop** > 1024px | The left nav shows **icons + labels**. A **right sidebar** shows a user search box and "Who to follow". |

## Implementation rules
- **One** `<nav aria-label="Primary">` element whose layout changes with CSS (bottom bar → rail). We don't render a second nav per breakpoint, so screen readers and tests see a single set of links.
- Icon-only links still have accessible names (`aria-label`). The active link has `aria-current="page"`.
- Notifications badge: hidden at 0, shows `9+` above 9.
- Avatar placeholder: initials (max 2 letters: first and last word) on a background colour derived deterministically from the username (8-colour palette).
- Account menu (button "Account menu"): shows `@username`, a link "Edit profile" and a button "Log out".

## Acceptance criteria
- [ ] Primary nav has links Home `/`, Search `/search`, Notifications `/notifications`, Profile `/{me}`.
- [ ] The current route's link has `aria-current="page"`.
- [ ] Badge shows the unread count and `9+` above 9.
- [ ] Manual check at 390px, 800px and 1280px: no horizontal scroll, nothing hidden behind the tab bar.
