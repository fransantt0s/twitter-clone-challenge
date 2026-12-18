import pytest

from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow
from apps.social.services import follow_user, unfollow_user

pytestmark = pytest.mark.django_db


def follow_url(username: str) -> str:
    return f"/api/users/{username}/follow/"


def test_follow_user(auth_client, user):
    target = UserFactory()

    response = auth_client.post(follow_url(target.username))

    assert response.status_code == 200
    assert response.json() == {"is_following": True, "follower_count": 1}
    assert Follow.objects.filter(follower=user, following=target).exists()


def test_follow_twice_is_idempotent(auth_client, user):
    target = UserFactory()

    auth_client.post(follow_url(target.username))
    response = auth_client.post(follow_url(target.username))

    assert response.json() == {"is_following": True, "follower_count": 1}
    assert Follow.objects.filter(follower=user, following=target).count() == 1


def test_follow_services_report_changes(user):
    target = UserFactory()

    assert follow_user(follower=user, target=target) is True
    assert follow_user(follower=user, target=target) is False
    assert unfollow_user(follower=user, target=target) is True
    assert unfollow_user(follower=user, target=target) is False


def test_unfollow_user(auth_client, user):
    target = UserFactory()
    Follow.objects.create(follower=user, following=target)

    response = auth_client.delete(follow_url(target.username))

    assert response.status_code == 200
    assert response.json() == {"is_following": False, "follower_count": 0}


def test_follow_self_returns_400(auth_client, user):
    response = auth_client.post(follow_url(user.username))

    assert response.status_code == 400
    assert response.json() == {"detail": "You cannot follow yourself."}


def test_follow_unknown_user_404(auth_client):
    assert auth_client.post(follow_url("ghost")).status_code == 404


def test_follow_requires_auth(api_client):
    target = UserFactory()

    assert api_client.post(follow_url(target.username)).status_code == 401


def test_followers_list_paginated(auth_client):
    target = UserFactory()
    for follower in UserFactory.create_batch(25):
        Follow.objects.create(follower=follower, following=target)

    body = auth_client.get(f"/api/users/{target.username}/followers/").json()

    assert body["count"] == 25
    assert len(body["results"]) == 20
    assert body["next"] is not None
    assert set(body["results"][0]) == {
        "username",
        "display_name",
        "bio",
        "is_following",
        "avatar_url",
        "avatar_large_url",
    }


def test_followers_list_newest_first(auth_client):
    target = UserFactory()
    first, second = UserFactory(), UserFactory()
    Follow.objects.create(follower=first, following=target)
    Follow.objects.create(follower=second, following=target)

    body = auth_client.get(f"/api/users/{target.username}/followers/").json()

    assert [row["username"] for row in body["results"]] == [second.username, first.username]


def test_following_list_marks_is_following_for_viewer(auth_client, user):
    target = UserFactory()
    followed_by_both, followed_by_target_only = UserFactory(), UserFactory()
    Follow.objects.create(follower=target, following=followed_by_both)
    Follow.objects.create(follower=target, following=followed_by_target_only)
    Follow.objects.create(follower=user, following=followed_by_both)

    body = auth_client.get(f"/api/users/{target.username}/following/").json()

    flags = {row["username"]: row["is_following"] for row in body["results"]}
    assert flags == {followed_by_both.username: True, followed_by_target_only.username: False}


def test_lists_unknown_user_404(auth_client):
    assert auth_client.get("/api/users/ghost/followers/").status_code == 404
    assert auth_client.get("/api/users/ghost/following/").status_code == 404
