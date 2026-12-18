"""End-to-end authentication flow through the real session + CSRF machinery."""

import pytest
from rest_framework.test import APIClient

pytestmark = pytest.mark.django_db


def csrf_headers(client: APIClient) -> dict[str, str]:
    return {"HTTP_X_CSRFTOKEN": client.cookies["csrftoken"].value}


def test_full_auth_flow_with_csrf():
    client = APIClient(enforce_csrf_checks=True)
    credentials = {"email": "flow@example.com", "password": "a-strong-passphrase"}

    assert client.get("/api/auth/csrf/").status_code == 204

    register = {**credentials, "username": "flow", "display_name": "Flow User"}
    assert client.post("/api/auth/register/", register, format="json").status_code == 403
    response = client.post("/api/auth/register/", register, format="json", **csrf_headers(client))
    assert response.status_code == 201

    assert client.get("/api/auth/me/").json()["username"] == "flow"

    assert client.post("/api/auth/logout/", **csrf_headers(client)).status_code == 204
    assert client.get("/api/auth/me/").status_code == 401

    client.get("/api/auth/csrf/")
    response = client.post("/api/auth/login/", credentials, format="json", **csrf_headers(client))
    assert response.status_code == 200
    assert client.get("/api/auth/me/").status_code == 200
