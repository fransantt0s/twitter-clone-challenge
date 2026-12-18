import pytest

from apps.tweets.models import Tweet
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

TWEETS_URL = "/api/tweets/"


def tweet_url(pk: int) -> str:
    return f"/api/tweets/{pk}/"


def test_create_tweet_returns_201_with_author(auth_client, user):
    response = auth_client.post(TWEETS_URL, {"text": "My first tweet"}, format="json")

    assert response.status_code == 201
    body = response.json()
    assert body["text"] == "My first tweet"
    assert body["author"] == {
        "username": user.username,
        "display_name": user.display_name,
        "avatar_url": None,
        "avatar_large_url": None,
    }
    assert body["is_own"] is True
    assert body["like_count"] == 0
    assert body["liked_by_me"] is False
    assert {"id", "created_at"} <= body.keys()


def test_create_tweet_requires_auth(api_client):
    response = api_client.post(TWEETS_URL, {"text": "nope"}, format="json")

    assert response.status_code == 401


def test_create_tweet_over_limit_returns_400(auth_client):
    response = auth_client.post(TWEETS_URL, {"text": "x" * 281}, format="json")

    assert response.status_code == 400
    assert "text" in response.json()


def test_create_tweet_blank_returns_400(auth_client):
    response = auth_client.post(TWEETS_URL, {"text": "    "}, format="json")

    assert response.status_code == 400
    assert "text" in response.json()


def test_get_tweet(auth_client):
    tweet = TweetFactory(text="Visible")

    response = auth_client.get(tweet_url(tweet.pk))

    assert response.status_code == 200
    assert response.json()["text"] == "Visible"
    assert response.json()["is_own"] is False


def test_get_missing_tweet_404(auth_client):
    assert auth_client.get(tweet_url(999999)).status_code == 404


def test_delete_own_tweet_204(auth_client, user):
    tweet = TweetFactory(author=user)

    response = auth_client.delete(tweet_url(tweet.pk))

    assert response.status_code == 204
    assert not Tweet.objects.filter(pk=tweet.pk).exists()


def test_delete_others_tweet_403(auth_client):
    tweet = TweetFactory()

    response = auth_client.delete(tweet_url(tweet.pk))

    assert response.status_code == 403
    assert Tweet.objects.filter(pk=tweet.pk).exists()


def test_delete_requires_auth(api_client):
    tweet = TweetFactory()

    assert api_client.delete(tweet_url(tweet.pk)).status_code == 401
