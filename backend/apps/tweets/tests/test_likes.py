import pytest

from apps.accounts.tests.factories import UserFactory
from apps.tweets.models import Like, Tweet
from apps.tweets.serializers import TweetSerializer
from apps.tweets.services import like_tweet, unlike_tweet, with_engagement
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db


def like_url(pk: int) -> str:
    return f"/api/tweets/{pk}/like/"


def test_like_tweet_increments_count(auth_client):
    tweet = TweetFactory()

    response = auth_client.post(like_url(tweet.pk))

    assert response.status_code == 200
    assert response.json() == {"like_count": 1, "liked_by_me": True}


def test_like_twice_is_idempotent(auth_client, user):
    tweet = TweetFactory()

    auth_client.post(like_url(tweet.pk))
    response = auth_client.post(like_url(tweet.pk))

    assert response.json() == {"like_count": 1, "liked_by_me": True}
    assert Like.objects.filter(user=user, tweet=tweet).count() == 1


def test_like_service_reports_whether_created(user):
    tweet = TweetFactory()

    assert like_tweet(user=user, tweet=tweet) is True
    assert like_tweet(user=user, tweet=tweet) is False


def test_unlike_decrements_count(auth_client, user):
    tweet = TweetFactory()
    Like.objects.create(user=UserFactory(), tweet=tweet)
    Like.objects.create(user=user, tweet=tweet)

    response = auth_client.delete(like_url(tweet.pk))

    assert response.status_code == 200
    assert response.json() == {"like_count": 1, "liked_by_me": False}


def test_unlike_when_not_liked_is_noop(auth_client, user):
    tweet = TweetFactory()

    response = auth_client.delete(like_url(tweet.pk))

    assert response.status_code == 200
    assert response.json() == {"like_count": 0, "liked_by_me": False}
    assert unlike_tweet(user=user, tweet=tweet) is False


def test_like_missing_tweet_404(auth_client):
    assert auth_client.post(like_url(999999)).status_code == 404


def test_like_requires_auth(api_client):
    tweet = TweetFactory()

    assert api_client.post(like_url(tweet.pk)).status_code == 401
    assert api_client.delete(like_url(tweet.pk)).status_code == 401


def test_retrieve_tweet_reports_like_count_and_liked_by_me(auth_client, user):
    tweet = TweetFactory()
    Like.objects.create(user=UserFactory(), tweet=tweet)
    Like.objects.create(user=user, tweet=tweet)

    body = auth_client.get(f"/api/tweets/{tweet.pk}/").json()

    assert body["like_count"] == 2
    assert body["liked_by_me"] is True


def test_with_engagement_query_count(user, rf, django_assert_max_num_queries):
    likers = UserFactory.create_batch(3)
    for tweet in TweetFactory.create_batch(10):
        for liker in likers:
            Like.objects.create(user=liker, tweet=tweet)
    request = rf.get("/")
    request.user = user

    with django_assert_max_num_queries(1):
        data = TweetSerializer(
            with_engagement(Tweet.objects.all(), viewer=user),
            many=True,
            context={"request": request},
        ).data

    assert len(data) == 10
    assert all(item["like_count"] == 3 for item in data)


def test_deleting_tweet_removes_likes(user):
    tweet = TweetFactory()
    Like.objects.create(user=user, tweet=tweet)

    tweet.delete()

    assert not Like.objects.exists()


def test_with_engagement_counts_likes_without_grouping_the_feed(user):
    """like_count is a correlated subquery, so Postgres doesn't GROUP BY every candidate
    tweet before applying the page LIMIT."""
    query = with_engagement(Tweet.objects.all(), viewer=user).query

    # The outer (feed) query must not aggregate; the count lives in a subquery.
    assert not query.group_by
