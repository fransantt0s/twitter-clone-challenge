from datetime import timedelta

import pytest
from django.utils import timezone

from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

TIMELINE_URL = "/api/timeline/"


def ids(response) -> list[int]:
    return [tweet["id"] for tweet in response.json()["results"]]


def walk(client, url: str) -> list[int]:
    collected: list[int] = []
    while url:
        body = client.get(url).json()
        collected += [tweet["id"] for tweet in body["results"]]
        url = body["next"]
    return collected


@pytest.fixture
def followed(user):
    other = UserFactory()
    Follow.objects.create(follower=user, following=other)
    return other


def test_timeline_includes_own_and_followed_tweets_only(auth_client, user, followed):
    mine = TweetFactory(author=user)
    theirs = TweetFactory(author=followed)
    TweetFactory()  # a stranger's tweet

    assert set(ids(auth_client.get(TIMELINE_URL))) == {mine.id, theirs.id}


def test_timeline_newest_first(auth_client, user, followed):
    now = timezone.now()
    old = TweetFactory(author=followed, created_at=now - timedelta(hours=2))
    new = TweetFactory(author=user, created_at=now)
    middle = TweetFactory(author=followed, created_at=now - timedelta(hours=1))

    assert ids(auth_client.get(TIMELINE_URL)) == [new.id, middle.id, old.id]


def test_timeline_paginates_20_per_page_without_gaps_or_duplicates(auth_client, user, followed):
    now = timezone.now()
    for minutes in range(45):
        TweetFactory(author=followed, created_at=now - timedelta(minutes=minutes))

    first_page = auth_client.get(TIMELINE_URL).json()
    collected = walk(auth_client, TIMELINE_URL)

    assert len(first_page["results"]) == 20
    assert len(collected) == 45
    assert len(set(collected)) == 45
    assert collected == sorted(collected, reverse=True)


def test_timeline_cursor_stable_when_new_tweet_inserted(auth_client, user, followed):
    now = timezone.now()
    original = {
        TweetFactory(author=followed, created_at=now - timedelta(minutes=m)).id for m in range(30)
    }
    page_one = auth_client.get(TIMELINE_URL).json()

    TweetFactory(author=followed)  # someone posts while we're scrolling
    page_two = auth_client.get(page_one["next"]).json()

    first_ids = {t["id"] for t in page_one["results"]}
    second_ids = {t["id"] for t in page_two["results"]}
    assert first_ids.isdisjoint(second_ids)
    assert first_ids | second_ids == original


def test_timeline_tie_on_created_at_ordered_by_id(auth_client, user):
    instant = timezone.now()
    tweets = [TweetFactory(author=user, created_at=instant) for _ in range(3)]

    assert ids(auth_client.get(TIMELINE_URL)) == sorted((t.id for t in tweets), reverse=True)


def test_unfollow_removes_tweets_from_timeline(auth_client, user, followed):
    TweetFactory(author=followed)
    Follow.objects.filter(follower=user, following=followed).delete()

    assert ids(auth_client.get(TIMELINE_URL)) == []


def test_timeline_query_count_constant(auth_client, user, followed, django_assert_max_num_queries):
    for author in (user, followed):
        TweetFactory.create_batch(15, author=author)

    # session + user lookup + page query
    with django_assert_max_num_queries(4):
        response = auth_client.get(TIMELINE_URL)

    assert len(response.json()["results"]) == 20


def test_timeline_includes_engagement(auth_client, user, followed):
    TweetFactory(author=followed)

    tweet = auth_client.get(TIMELINE_URL).json()["results"][0]

    assert tweet["like_count"] == 0
    assert tweet["liked_by_me"] is False
    assert tweet["author"]["username"] == followed.username


def test_empty_timeline_returns_empty_results(auth_client):
    body = auth_client.get(TIMELINE_URL).json()

    assert body["results"] == []
    assert body["next"] is None


def test_timeline_requires_auth(api_client):
    assert api_client.get(TIMELINE_URL).status_code == 401


def test_user_tweets_lists_only_that_user(auth_client, followed):
    theirs = TweetFactory.create_batch(2, author=followed)
    TweetFactory()

    response = auth_client.get(f"/api/users/{followed.username}/tweets/")

    assert response.status_code == 200
    assert set(ids(response)) == {t.id for t in theirs}


def test_user_tweets_unknown_user_404(auth_client):
    assert auth_client.get("/api/users/ghost/tweets/").status_code == 404
