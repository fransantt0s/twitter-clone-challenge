from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models.functions import Lower

from apps.accounts.validators import USERNAME_MAX_LENGTH, validate_username


class UserManager(BaseUserManager["User"]):
    use_in_migrations = True

    def _create(self, email: str, username: str, display_name: str, password: str | None, **extra):
        if not email:
            raise ValueError("Users must have an email address.")
        user = self.model(
            email=self.normalize_email(email).lower(),
            username=username,
            display_name=display_name,
            **extra,
        )
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(
        self, email: str, username: str, display_name: str, password: str | None = None, **extra
    ) -> "User":
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._create(email, username, display_name, password, **extra)

    def create_superuser(
        self, email: str, username: str, display_name: str, password: str | None = None, **extra
    ) -> "User":
        extra["is_staff"] = True
        extra["is_superuser"] = True
        return self._create(email, username, display_name, password, **extra)


class User(AbstractUser):
    """Email-authenticated user with a public @username handle."""

    email = models.EmailField("email address", unique=True)
    username = models.CharField(max_length=USERNAME_MAX_LENGTH, validators=[validate_username])
    display_name = models.CharField(max_length=50)
    bio = models.CharField(max_length=160, blank=True)
    # Two renditions written by apps.accounts.avatars; empty means "show initials".
    avatar = models.ImageField(upload_to="avatars/", blank=True)
    avatar_large = models.ImageField(upload_to="avatars/", blank=True)
    first_name = None
    last_name = None

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "display_name"]

    objects = UserManager()

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("username"), name="accounts_user_username_ci_unique"),
            models.UniqueConstraint(Lower("email"), name="accounts_user_email_ci_unique"),
        ]

    def __str__(self) -> str:
        return self.username

    def save(self, *args, **kwargs) -> None:
        if self.email:
            self.email = self.email.lower()
        super().save(*args, **kwargs)
