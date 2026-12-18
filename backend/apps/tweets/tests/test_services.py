import pytest
from django.core.exceptions import ValidationError
from rest_framework.exceptions import PermissionDenied

from apps.accounts.tests.factories import UserFactory
from apps.tweets.models import Tweet
from apps.tweets.services import create_tweet, delete_tweet
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db


def test_create_tweet_strips_whitespace(user):
    tweet = create_tweet(author=user, text="  hello world \n")

    assert tweet.text == "hello world"
    assert tweet.author == user


@pytest.mark.parametrize("text", ["", "   \n\t "])
def test_create_tweet_rejects_empty_and_whitespace_only(user, text):
    with pytest.raises(ValidationError):
        create_tweet(author=user, text=text)

    assert not Tweet.objects.exists()


def test_create_tweet_accepts_exactly_280_chars(user):
    assert len(create_tweet(author=user, text="a" * 280).text) == 280


def test_create_tweet_rejects_281_chars(user):
    with pytest.raises(ValidationError):
        create_tweet(author=user, text="a" * 281)


def test_tweet_280_emoji_accepted(user):
    assert create_tweet(author=user, text="😀" * 280).text == "😀" * 280

    with pytest.raises(ValidationError):
        create_tweet(author=user, text="😀" * 281)


def test_delete_tweet_by_author(user):
    tweet = TweetFactory(author=user)

    delete_tweet(user=user, tweet=tweet)

    assert not Tweet.objects.filter(pk=tweet.pk).exists()


def test_delete_tweet_by_non_author_raises():
    tweet = TweetFactory()

    with pytest.raises(PermissionDenied):
        delete_tweet(user=UserFactory(), tweet=tweet)

    assert Tweet.objects.filter(pk=tweet.pk).exists()


def test_tweets_ordered_newest_first(user):
    older = TweetFactory(author=user)
    newer = TweetFactory(author=user)

    assert list(Tweet.objects.all()) == [newer, older]
