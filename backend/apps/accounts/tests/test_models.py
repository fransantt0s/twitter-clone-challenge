import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError

from apps.accounts.models import User
from apps.accounts.validators import validate_username

pytestmark = pytest.mark.django_db


def test_create_user_lowercases_email():
    user = User.objects.create_user("Ana@Example.COM", "ana", "Ana", "s3cure-pass")

    assert user.email == "ana@example.com"
    assert user.check_password("s3cure-pass")


def test_username_unique_case_insensitive():
    User.objects.create_user("one@example.com", "demo", "Demo", "pw-12345678")

    with pytest.raises(IntegrityError):
        User.objects.create_user("two@example.com", "DEMO", "Demo 2", "pw-12345678")


def test_email_unique_case_insensitive():
    User.objects.create_user("same@example.com", "first", "First", "pw-12345678")

    with pytest.raises(IntegrityError):
        User.objects.create(email="SAME@example.com", username="second", display_name="S")


def test_str_returns_username():
    user = User(email="x@example.com", username="xavier", display_name="Xavier")

    assert str(user) == "xavier"


@pytest.mark.parametrize("value", ["abc", "a_b_1", "A" * 15, "Under_Score_99"])
def test_validate_username_accepts_valid(value):
    validate_username(value)


@pytest.mark.parametrize(
    "value",
    ["ab", "a" * 16, "has space", "dash-name", "ñandu", "admin", "Search", "SETTINGS"],
)
def test_validate_username_rejects_invalid(value):
    with pytest.raises(ValidationError):
        validate_username(value)
