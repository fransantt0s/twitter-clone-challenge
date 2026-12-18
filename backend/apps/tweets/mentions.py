import re

MAX_MENTIONS = 10

# `@handle` not preceded by a handle char or another `@` (so emails and `@@x` don't match).
# ASCII classes on purpose: the frontend linkifier (src/lib/mentions.tsx) uses the same pattern,
# and JS `\w` is ASCII-only, so using `\w` here would make the two disagree on "josé@ana".
MENTION_PATTERN = re.compile(r"(?<![A-Za-z0-9_@])@([A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])")


def extract_mentions(text: str) -> list[str]:
    """Lowercased, de-duplicated usernames in order of first appearance (max 10)."""
    seen: list[str] = []
    for match in MENTION_PATTERN.finditer(text):
        username = match.group(1).lower()
        if username not in seen:
            seen.append(username)
        if len(seen) == MAX_MENTIONS:
            break
    return seen
