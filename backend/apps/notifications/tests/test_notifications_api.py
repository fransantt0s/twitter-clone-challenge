from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.tests.factories import UserFactory
from apps.notifications.models import Notification, Verb
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

LIST_URL = "/api/notifications/"
COUNT_URL = "/api/notifications/unread-count/"
MARK_READ_URL = "/api/notifications/mark-read/"


def test_list_notifications_newest_first_with_payload_shape(auth_client, user):
    actor = UserFactory(username="actor", display_name="The Actor")
    tweet = TweetFactory(author=user, text="my tweet")
    now = timezone.now()
    older = Notification.objects.create(
        recipient=user, actor=actor, verb=Verb.FOLLOW, created_at=now - timedelta(hours=1)
    )
    newer = Notification.objects.create(
        recipient=user, actor=actor, verb=Verb.LIKE, tweet=tweet, created_at=now
    )

    body = auth_client.get(LIST_URL).json()

    assert [n["id"] for n in body["results"]] == [newer.id, older.id]
    first = body["results"][0]
    assert first["verb"] == "like"
    assert first["actor"] == {"username": "actor", "display_name": "The Actor"}
    assert first["tweet"] == {"id": tweet.id, "text": "my tweet"}
    assert first["read"] is False
    assert body["results"][1]["tweet"] is None


def test_unread_count(auth_client, user):
    Notification.objects.create(recipient=user, actor=UserFactory(), verb=Verb.FOLLOW)
    Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, read_at=timezone.now()
    )

    assert auth_client.get(COUNT_URL).json() == {"count": 1}


def test_mark_read_sets_count_to_zero(auth_client, user):
    Notification.objects.create(recipient=user, actor=UserFactory(), verb=Verb.FOLLOW)

    response = auth_client.post(MARK_READ_URL)

    assert response.status_code == 204
    assert auth_client.get(COUNT_URL).json() == {"count": 0}
    assert auth_client.get(LIST_URL).json()["results"][0]["read"] is True


def test_user_only_sees_own_notifications(auth_client, user):
    Notification.objects.create(recipient=UserFactory(), actor=user, verb=Verb.FOLLOW)

    assert auth_client.get(LIST_URL).json()["count"] == 0
    assert auth_client.get(COUNT_URL).json() == {"count": 0}


@pytest.mark.parametrize(
    ("method", "url"), [("get", LIST_URL), ("get", COUNT_URL), ("post", MARK_READ_URL)]
)
def test_notifications_require_auth(api_client, method, url):
    assert getattr(api_client, method)(url).status_code == 401
