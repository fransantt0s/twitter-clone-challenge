from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.tests.factories import UserFactory
from apps.accounts.validators import RESERVED_USERNAMES
from apps.notifications.models import Notification
from apps.tweets.models import Bookmark
from apps.tweets.services import bookmark_tweet, unbookmark_tweet
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

BOOKMARKS_URL = "/api/bookmarks/"


def bookmark_url(pk: int) -> str:
    return f"/api/tweets/{pk}/bookmark/"


def ids(response) -> list[int]:
    return [tweet["id"] for tweet in response.json()["results"]]


# --- toggling -------------------------------------------------------------------------------


def test_bookmark_tweet(auth_client, user):
    tweet = TweetFactory()

    response = auth_client.post(bookmark_url(tweet.pk))

    assert response.status_code == 200
    assert response.json() == {"bookmarked_by_me": True}
    assert Bookmark.objects.filter(user=user, tweet=tweet).exists()


def test_bookmark_twice_is_idempotent(auth_client, user):
    tweet = TweetFactory()

    auth_client.post(bookmark_url(tweet.pk))
    auth_client.post(bookmark_url(tweet.pk))

    assert Bookmark.objects.filter(user=user, tweet=tweet).count() == 1


def test_bookmark_services_report_changes(user):
    tweet = TweetFactory()

    assert bookmark_tweet(user=user, tweet=tweet) is True
    assert bookmark_tweet(user=user, tweet=tweet) is False
    assert unbookmark_tweet(user=user, tweet=tweet) is True
    assert unbookmark_tweet(user=user, tweet=tweet) is False


def test_unbookmark_tweet(auth_client, user):
    tweet = TweetFactory()
    Bookmark.objects.create(user=user, tweet=tweet)

    response = auth_client.delete(bookmark_url(tweet.pk))

    assert response.status_code == 200
    assert response.json() == {"bookmarked_by_me": False}
    assert not Bookmark.objects.exists()


def test_bookmark_missing_tweet_404(auth_client):
    assert auth_client.post(bookmark_url(999999)).status_code == 404


def test_bookmark_endpoints_require_auth(api_client):
    tweet = TweetFactory()

    assert api_client.post(bookmark_url(tweet.pk)).status_code == 401
    assert api_client.delete(bookmark_url(tweet.pk)).status_code == 401
    assert api_client.get(BOOKMARKS_URL).status_code == 401


# --- privacy --------------------------------------------------------------------------------


def test_bookmarks_are_private(auth_client, user):
    tweet = TweetFactory()
    Bookmark.objects.create(user=UserFactory(), tweet=tweet)  # someone else saved it

    body = auth_client.get(f"/api/tweets/{tweet.pk}/").json()

    assert body["bookmarked_by_me"] is False
    assert body["like_count"] == 0
    assert "bookmark_count" not in body


def test_bookmarking_does_not_notify_the_author(user):
    bookmark_tweet(user=user, tweet=TweetFactory())

    assert not Notification.objects.exists()


def test_tweet_payload_reports_bookmarked_by_me(auth_client, user):
    tweet = TweetFactory()
    Bookmark.objects.create(user=user, tweet=tweet)

    assert auth_client.get(f"/api/tweets/{tweet.pk}/").json()["bookmarked_by_me"] is True


# --- the bookmarks list ---------------------------------------------------------------------


def test_bookmarks_list_only_mine_most_recently_saved_first(auth_client, user):
    now = timezone.now()
    old_tweet = TweetFactory(created_at=now - timedelta(days=30))
    new_tweet = TweetFactory(created_at=now)
    TweetFactory()  # never saved
    Bookmark.objects.create(user=UserFactory(), tweet=old_tweet)  # someone else's bookmark
    Bookmark.objects.create(user=user, tweet=new_tweet, created_at=now - timedelta(hours=2))
    Bookmark.objects.create(user=user, tweet=old_tweet, created_at=now)  # saved most recently

    response = auth_client.get(BOOKMARKS_URL)

    assert response.status_code == 200
    assert ids(response) == [old_tweet.id, new_tweet.id]
    assert all(t["bookmarked_by_me"] for t in response.json()["results"])


def test_bookmarks_cursor_stable_when_saving_mid_scroll(auth_client, user):
    now = timezone.now()
    saved = []
    for minutes in range(25):
        tweet = TweetFactory()
        Bookmark.objects.create(user=user, tweet=tweet, created_at=now - timedelta(minutes=minutes))
        saved.append(tweet.id)
    page_one = auth_client.get(BOOKMARKS_URL).json()

    bookmark_tweet(user=user, tweet=TweetFactory())  # saved while scrolling
    page_two = auth_client.get(page_one["next"]).json()

    first = [t["id"] for t in page_one["results"]]
    second = [t["id"] for t in page_two["results"]]
    assert first + second == saved


def test_deleted_tweet_disappears_from_bookmarks(auth_client, user):
    tweet = TweetFactory()
    Bookmark.objects.create(user=user, tweet=tweet)

    tweet.delete()

    assert auth_client.get(BOOKMARKS_URL).json()["results"] == []


def test_bookmarks_list_query_count_constant(auth_client, user, django_assert_max_num_queries):
    for tweet in TweetFactory.create_batch(15):
        Bookmark.objects.create(user=user, tweet=tweet)

    with django_assert_max_num_queries(4):
        response = auth_client.get(BOOKMARKS_URL)

    assert len(response.json()["results"]) == 15


def test_bookmarks_is_a_reserved_username():
    assert "bookmarks" in RESERVED_USERNAMES
