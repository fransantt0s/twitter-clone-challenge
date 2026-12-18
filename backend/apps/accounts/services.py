from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User

# DB constraint name -> (field, message). The serializer checks uniqueness first, but two
# concurrent sign-ups can both pass that check; the database has the final word.
_UNIQUE_VIOLATIONS = {
    "accounts_user_username_ci_unique": ("username", "This username is already taken."),
    "accounts_user_email_ci_unique": ("email", "An account with this email already exists."),
    "accounts_user_email_key": ("email", "An account with this email already exists."),
}


def register_user(*, email: str, username: str, display_name: str, password: str) -> User:
    try:
        with transaction.atomic():
            return User.objects.create_user(
                email=email, username=username, display_name=display_name, password=password
            )
    except IntegrityError as exc:
        for constraint, (field, message) in _UNIQUE_VIOLATIONS.items():
            if constraint in str(exc):
                raise ValidationError({field: [message]}) from exc
        raise
