import pytest

from apps.accounts.models import User
from apps.accounts.tests.factories import DEFAULT_PASSWORD, UserFactory

pytestmark = pytest.mark.django_db

REGISTER_URL = "/api/auth/register/"
LOGIN_URL = "/api/auth/login/"
LOGOUT_URL = "/api/auth/logout/"
ME_URL = "/api/auth/me/"


def register_payload(**overrides):
    payload = {
        "email": "ana@example.com",
        "username": "ana",
        "display_name": "Ana Torres",
        "password": "a-strong-passphrase",
    }
    payload.update(overrides)
    return payload


def test_csrf_endpoint_sets_cookie(api_client):
    response = api_client.get("/api/auth/csrf/")

    assert response.status_code == 204
    assert "csrftoken" in response.cookies


def test_register_creates_user_and_logs_in(api_client):
    response = api_client.post(REGISTER_URL, register_payload(), format="json")

    assert response.status_code == 201
    assert response.json() == {
        "username": "ana",
        "email": "ana@example.com",
        "display_name": "Ana Torres",
        "bio": "",
        "avatar_url": None,
        "avatar_large_url": None,
    }
    assert api_client.get(ME_URL).status_code == 200


def test_register_rejects_duplicate_username_case_insensitive(api_client):
    UserFactory(username="ana")

    response = api_client.post(
        REGISTER_URL, register_payload(username="ANA", email="new@example.com"), format="json"
    )

    assert response.status_code == 400
    assert "username" in response.json()


def test_register_rejects_duplicate_email_case_insensitive(api_client):
    UserFactory(email="ana@example.com")

    response = api_client.post(
        REGISTER_URL, register_payload(email="ANA@Example.com", username="other"), format="json"
    )

    assert response.status_code == 400
    assert "email" in response.json()


def test_register_rejects_weak_password(api_client):
    response = api_client.post(REGISTER_URL, register_payload(password="123"), format="json")

    assert response.status_code == 400
    assert "password" in response.json()
    assert not User.objects.exists()


def test_register_rejects_reserved_username(api_client):
    response = api_client.post(REGISTER_URL, register_payload(username="settings"), format="json")

    assert response.status_code == 400
    assert "username" in response.json()


def test_register_requires_display_name(api_client):
    response = api_client.post(REGISTER_URL, register_payload(display_name=""), format="json")

    assert response.status_code == 400
    assert "display_name" in response.json()


def test_login_success_sets_session(api_client, user):
    response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": DEFAULT_PASSWORD}, format="json"
    )

    assert response.status_code == 200
    assert response.json()["username"] == user.username
    assert "sessionid" in response.cookies


def test_login_email_case_insensitive(api_client):
    UserFactory(email="user1@example.com")

    response = api_client.post(
        LOGIN_URL, {"email": "USER1@Example.com", "password": DEFAULT_PASSWORD}, format="json"
    )

    assert response.status_code == 200


def test_login_wrong_password_returns_generic_error(api_client, user):
    response = api_client.post(
        LOGIN_URL, {"email": user.email, "password": "wrong-password"}, format="json"
    )

    assert response.status_code == 400
    assert response.json() == {"detail": "Invalid email or password."}


def test_login_unknown_email_returns_same_generic_error(api_client):
    response = api_client.post(
        LOGIN_URL, {"email": "nobody@example.com", "password": "whatever"}, format="json"
    )

    assert response.status_code == 400
    assert response.json() == {"detail": "Invalid email or password."}


def test_login_rejects_inactive_user(api_client):
    inactive = UserFactory(is_active=False)

    response = api_client.post(
        LOGIN_URL, {"email": inactive.email, "password": DEFAULT_PASSWORD}, format="json"
    )

    assert response.status_code == 400


def test_logout_ends_session(auth_client):
    response = auth_client.post(LOGOUT_URL)

    assert response.status_code == 204
    assert auth_client.get(ME_URL).status_code == 401


def test_logout_requires_auth(api_client):
    assert api_client.post(LOGOUT_URL).status_code == 401


def test_me_requires_auth(api_client):
    response = api_client.get(ME_URL)

    assert response.status_code == 401


def test_me_returns_current_user(auth_client, user):
    response = auth_client.get(ME_URL)

    assert response.status_code == 200
    assert response.json()["email"] == user.email


def test_patch_me_updates_bio_and_display_name(auth_client, user):
    response = auth_client.patch(
        ME_URL, {"bio": "Coffee & code", "display_name": "New Name"}, format="json"
    )

    assert response.status_code == 200
    user.refresh_from_db()
    assert user.bio == "Coffee & code"
    assert user.display_name == "New Name"


def test_patch_me_rejects_bio_over_160(auth_client):
    response = auth_client.patch(ME_URL, {"bio": "x" * 161}, format="json")

    assert response.status_code == 400
    assert "bio" in response.json()


def test_patch_me_ignores_username_and_email(auth_client, user):
    original_username, original_email = user.username, user.email

    auth_client.patch(ME_URL, {"username": "hacker", "email": "h@example.com"}, format="json")

    user.refresh_from_db()
    assert (user.username, user.email) == (original_username, original_email)


def test_login_is_throttled_after_10_attempts(api_client):
    payload = {"email": "nobody@example.com", "password": "whatever"}
    statuses = [api_client.post(LOGIN_URL, payload, format="json").status_code for _ in range(11)]

    assert statuses[:10] == [400] * 10
    assert statuses[10] == 429
