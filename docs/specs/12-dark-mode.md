# Spec 12 — Dark Mode

## User stories
- As a user the app follows my operating system's light or dark preference by default, and switches live if I change it.
- I can override it from the account menu: **System**, **Light** or **Dark**. My choice is remembered in this browser.

## Behaviour
- The preference is stored in `localStorage` under `flock-theme` (`system` | `light` | `dark`); a missing or invalid value means `system`. Storage failures (private mode) fall back to `system` silently.
- `system` resolves through `matchMedia('(prefers-color-scheme: dark)')` and listens for changes.
- The resolved theme is applied by toggling the `dark` class on `<html>` and setting `color-scheme`, so native controls (inputs, scrollbars) match.
- **No flash of the wrong theme:** a tiny inline script in `index.html` applies the stored or system theme before first paint. React then takes over.

## Implementation rule: semantic colour tokens
Components don't hard-code neutral colours (`bg-white`, `text-slate-500`, …). They use **named tokens** defined as CSS variables, each with a light and a dark value, and exposed as Tailwind colours with alpha support:

| Token | Use | Light | Dark |
|---|---|---|---|
| `surface` | page and card background | white | `#0f141a` |
| `muted` | hover rows, subtle panels | slate-50 | `#161c24` |
| `subtle` | inputs, chips, stronger hover | slate-100 | `#1e2630` |
| `line` / `line-strong` | borders | slate-200 / slate-300 | `#2f3336` / `#3e4448` |
| `fg` | primary text | slate-900 | `#e7e9ea` |
| `fg-secondary` | secondary text | slate-600 | `#b2b8be` |
| `fg-muted` | meta text (handles, times) | slate-500 | `#71767b` |
| `danger` | error text | red-600 | red-400 |

Tints (hover, unread, error backgrounds) use translucent brand or red colours (`bg-brand-500/10`), which work on both backgrounds. The brand blue, avatar colours and photo overlays are shared by both themes.

## UI
- The account menu has a radio group labelled **"Theme"** with **System / Light / Dark**. The current choice is checked.

## Acceptance criteria
- [ ] No stored preference + OS dark → dark; OS light → light; changing the OS setting while open switches the theme.
- [ ] Choosing Dark applies `dark` to `<html>` immediately and persists across reloads; choosing System goes back to following the OS.
- [ ] No component uses a hard-coded neutral colour class (enforced by a test that scans the source).
- [ ] Visual check of both themes at 375 / 768 / 1280 px: readable text, visible borders, no white flashes.
