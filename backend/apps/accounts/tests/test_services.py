import pytest
from rest_framework.exceptions import ValidationError

from apps.accounts.services import register_user
from apps.accounts.tests.factories import UserFactory

pytestmark = pytest.mark.django_db


def test_register_user_maps_username_race_to_validation_error():
    """Two concurrent sign-ups can both pass the serializer check; the DB constraint
    decides, and the loser must get a 400-style error, not an IntegrityError (500)."""
    UserFactory(username="ana")

    with pytest.raises(ValidationError) as excinfo:
        register_user(
            email="other@example.com", username="ANA", display_name="A", password="pw-123456"
        )

    assert "username" in excinfo.value.detail


def test_register_user_maps_email_race_to_validation_error():
    UserFactory(email="taken@example.com")

    with pytest.raises(ValidationError) as excinfo:
        register_user(
            email="TAKEN@example.com", username="fresh", display_name="F", password="pw-123456"
        )

    assert "email" in excinfo.value.detail


def test_register_endpoint_returns_400_when_uniqueness_check_is_bypassed(api_client, monkeypatch):
    from apps.accounts import serializers

    UserFactory(username="ana")
    # Simulate the race: the serializer's pre-check saw no conflict.
    monkeypatch.setattr(serializers.RegisterSerializer, "validate_username", lambda self, v: v)

    response = api_client.post(
        "/api/auth/register/",
        {
            "email": "new@example.com",
            "username": "ana",
            "display_name": "New",
            "password": "a-strong-passphrase",
        },
        format="json",
    )

    assert response.status_code == 400
    assert "username" in response.json()
