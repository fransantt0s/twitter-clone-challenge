# Spec 08 — Seed Data

## Goal
`python manage.py seed` fills an empty database with realistic content, so the app has something to show the moment it starts.

## Contents
- **12 users** with hand-written names, handles and bios (developers, a designer, a photographer, a barista, a runner, a chef, a teacher…). All use the password `password123`.
- Demo account: **`demo@flock.dev` / `password123`** (username `demo`).
- **10+ hand-written tweets per user**, backdated randomly across the last **21 days**. Some mention other seed users with `@handle`.
- **Follow graph:** `demo` follows 9 users (deliberately **not** `marta` or `lucia`, so the E2E test always has someone to follow). Every other user follows 4–8 others.
- **Cross-likes:** every user likes 15–40% of the tweets of the people they follow.
- **Notifications** come out naturally, because everything is created through the real service layer (`register_user`, `create_tweet`, `follow_user`, `like_tweet`). `demo` ends with several unread notifications (follows, likes, mentions).

## Behaviour
- **Deterministic:** `random.Random(42)`, so every run produces the same graph.
- **Idempotent:** if the demo user already exists, the command prints `Seed data already present; skipping.` and exits **0**, so restarting Docker never fails.
- `--reset` first deletes every non-superuser account (cascading to tweets, follows, likes and notifications), then seeds again. The E2E suite uses it to start from a known state.

## Acceptance criteria
- [ ] 12 users, each with at least one tweet.
- [ ] Follows and likes exist where liker ≠ author.
- [ ] The demo user can log in, has at least 20 tweets in their timeline and at least 3 unread notifications.
- [ ] Running it twice changes nothing; `--reset` recreates the same dataset.
