import pytest

from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db


def test_profile_counts_and_flags(auth_client, user):
    target = UserFactory(username="target", bio="Hello there")
    TweetFactory.create_batch(3, author=target)
    for follower in UserFactory.create_batch(2):
        Follow.objects.create(follower=follower, following=target)
    Follow.objects.create(follower=user, following=target)
    Follow.objects.create(follower=target, following=UserFactory())

    response = auth_client.get("/api/users/target/")

    assert response.status_code == 200
    body = response.json()
    assert body["username"] == "target"
    assert body["bio"] == "Hello there"
    assert body["follower_count"] == 3
    assert body["following_count"] == 1
    assert body["tweet_count"] == 3
    assert body["is_following"] is True
    assert body["is_me"] is False
    assert "date_joined" in body


def test_own_profile_is_me(auth_client, user):
    body = auth_client.get(f"/api/users/{user.username}/").json()

    assert body["is_me"] is True
    assert body["is_following"] is False


def test_profile_lookup_case_insensitive(auth_client):
    UserFactory(username="demo")

    assert auth_client.get("/api/users/DEMO/").json()["username"] == "demo"


def test_profile_unknown_user_404(auth_client):
    assert auth_client.get("/api/users/ghost/").status_code == 404


def test_profile_requires_auth(api_client):
    UserFactory(username="demo")

    assert api_client.get("/api/users/demo/").status_code == 401
