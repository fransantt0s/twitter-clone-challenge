import re

from django.core.exceptions import ValidationError

USERNAME_MIN_LENGTH = 3
USERNAME_MAX_LENGTH = 15
USERNAME_PATTERN = re.compile(r"^[A-Za-z0-9_]+$")

# Profiles live at `/:username` in the frontend, so these would shadow app routes.
RESERVED_USERNAMES: frozenset[str] = frozenset(
    {
        "login",
        "register",
        "logout",
        "search",
        "notifications",
        "settings",
        "api",
        "bookmarks",
        "admin",
        "home",
        "explore",
        "suggestions",
        "me",
        "static",
    }
)


def validate_username(value: str) -> None:
    if not USERNAME_MIN_LENGTH <= len(value) <= USERNAME_MAX_LENGTH:
        raise ValidationError(
            f"Username must be between {USERNAME_MIN_LENGTH} and {USERNAME_MAX_LENGTH} characters.",
            code="invalid_length",
        )
    if not USERNAME_PATTERN.fullmatch(value):
        raise ValidationError(
            "Username may only contain letters, numbers and underscores.",
            code="invalid_characters",
        )
    if value.lower() in RESERVED_USERNAMES:
        raise ValidationError("This username is reserved.", code="reserved")
