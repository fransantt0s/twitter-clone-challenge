import re

MAX_MENTIONS = 10

# `@handle` not preceded by a word char or another `@` (so emails and `@@x` don't match).
MENTION_PATTERN = re.compile(r"(?<![\w@])@([A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])")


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
