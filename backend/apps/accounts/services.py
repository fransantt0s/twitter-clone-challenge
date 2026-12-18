from apps.accounts.models import User


def register_user(*, email: str, username: str, display_name: str, password: str) -> User:
    return User.objects.create_user(
        email=email, username=username, display_name=display_name, password=password
    )
