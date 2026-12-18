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
    assert first["actor"] == {
        "username": "actor",
        "display_name": "The Actor",
        "avatar_url": None,
        "avatar_large_url": None,
    }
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

    assert auth_client.get(LIST_URL).json()["results"] == []
    assert auth_client.get(COUNT_URL).json() == {"count": 0}


@pytest.mark.parametrize(
    ("method", "url"), [("get", LIST_URL), ("get", COUNT_URL), ("post", MARK_READ_URL)]
)
def test_notifications_require_auth(api_client, method, url):
    assert getattr(api_client, method)(url).status_code == 401


def test_mark_read_up_to_keeps_newer_notifications_unread(auth_client, user):
    """A notification arriving after the page loaded must not be silently marked read."""
    now = timezone.now()
    seen = Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, created_at=now - timedelta(minutes=5)
    )
    arrived_later = Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, created_at=now
    )

    response = auth_client.post(
        MARK_READ_URL, {"up_to": seen.created_at.isoformat()}, format="json"
    )

    assert response.status_code == 204
    seen.refresh_from_db()
    arrived_later.refresh_from_db()
    assert seen.read_at is not None
    assert arrived_later.read_at is None


def test_mark_read_up_to_does_not_depend_on_id_order(auth_client, user):
    """Regression: ids don't follow time (e.g. backdated seed data). A higher id with an
    older timestamp is still 'already shown' and must be marked read."""
    now = timezone.now()
    newest_shown = Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, created_at=now
    )
    older_but_higher_id = Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, created_at=now - timedelta(days=4)
    )
    arrived_after_loading = Notification.objects.create(
        recipient=user, actor=UserFactory(), verb=Verb.FOLLOW, created_at=now + timedelta(minutes=1)
    )
    assert older_but_higher_id.id > newest_shown.id

    auth_client.post(MARK_READ_URL, {"up_to": newest_shown.created_at.isoformat()}, format="json")

    unread = Notification.objects.filter(recipient=user, read_at__isnull=True)
    assert list(unread) == [arrived_after_loading]


def test_mark_read_rejects_invalid_up_to(auth_client):
    response = auth_client.post(MARK_READ_URL, {"up_to": "not-a-date"}, format="json")

    assert response.status_code == 400


def test_notifications_cursor_has_no_duplicates_when_new_ones_arrive(auth_client, user):
    now = timezone.now()
    for minutes in range(25):
        Notification.objects.create(
            recipient=user,
            actor=UserFactory(),
            verb=Verb.FOLLOW,
            created_at=now - timedelta(minutes=minutes),
        )
    page_one = auth_client.get(LIST_URL).json()

    Notification.objects.create(recipient=user, actor=UserFactory(), verb=Verb.FOLLOW)
    page_two = auth_client.get(page_one["next"]).json()

    first = {n["id"] for n in page_one["results"]}
    second = {n["id"] for n in page_two["results"]}
    assert len(first) == 20
    assert len(second) == 5
    assert first.isdisjoint(second)
