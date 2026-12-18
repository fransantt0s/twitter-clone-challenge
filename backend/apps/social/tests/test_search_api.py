import pytest

from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow

pytestmark = pytest.mark.django_db

SEARCH_URL = "/api/users/"
SUGGESTIONS_URL = "/api/users/suggestions/"


def usernames(response) -> list[str]:
    body = response.json()
    rows = body["results"] if isinstance(body, dict) else body
    return [row["username"] for row in rows]


def test_search_matches_username_and_display_name_case_insensitive(auth_client):
    UserFactory(username="ana", display_name="Ana Torres")
    UserFactory(username="jperez", display_name="Juan Pérez")
    UserFactory(username="marta", display_name="Marta Gil")

    response = auth_client.get(SEARCH_URL, {"q": "AN"})

    assert response.status_code == 200
    assert set(usernames(response)) == {"ana", "jperez"}


def test_search_ranks_username_prefix_first(auth_client):
    UserFactory(username="juan", display_name="Juan")
    UserFactory(username="bob", display_name="Anabel Ruiz")
    UserFactory(username="ana", display_name="Ana")

    assert usernames(auth_client.get(SEARCH_URL, {"q": "an"})) == ["ana", "bob", "juan"]


def test_search_excludes_viewer(auth_client, user):
    assert usernames(auth_client.get(SEARCH_URL, {"q": user.username})) == []


def test_search_includes_is_following(auth_client, user):
    followed = UserFactory(username="followed_one")
    UserFactory(username="followed_not")
    Follow.objects.create(follower=user, following=followed)

    rows = auth_client.get(SEARCH_URL, {"q": "followed"}).json()["results"]

    assert {r["username"]: r["is_following"] for r in rows} == {
        "followed_one": True,
        "followed_not": False,
    }


def test_search_is_paginated(auth_client):
    UserFactory.create_batch(25, display_name="Common Name")

    body = auth_client.get(SEARCH_URL, {"q": "common"}).json()

    assert body["count"] == 25
    assert len(body["results"]) == 20


@pytest.mark.parametrize("params", [{}, {"q": ""}, {"q": "   "}])
def test_search_requires_query(auth_client, params):
    response = auth_client.get(SEARCH_URL, params)

    assert response.status_code == 400
    assert "q" in response.json()


def test_search_rejects_query_over_50(auth_client):
    assert auth_client.get(SEARCH_URL, {"q": "x" * 51}).status_code == 400


def test_search_requires_auth(api_client):
    assert api_client.get(SEARCH_URL, {"q": "ana"}).status_code == 401


def test_suggestions_exclude_self_and_followed(auth_client, user):
    followed = UserFactory()
    Follow.objects.create(follower=user, following=followed)
    candidate = UserFactory()

    assert usernames(auth_client.get(SUGGESTIONS_URL)) == [candidate.username]


def test_suggestions_ordered_by_followers_limit_5(auth_client):
    popular = UserFactory(username="popular")
    rising = UserFactory(username="rising")
    UserFactory.create_batch(6)
    for fan in UserFactory.create_batch(3):
        Follow.objects.create(follower=fan, following=popular)
    Follow.objects.create(follower=UserFactory(), following=rising)

    names = usernames(auth_client.get(SUGGESTIONS_URL))

    assert len(names) == 5
    assert names[:2] == ["popular", "rising"]


def test_suggestions_require_auth(api_client):
    assert api_client.get(SUGGESTIONS_URL).status_code == 401
