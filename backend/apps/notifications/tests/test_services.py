import pytest

from apps.accounts.tests.factories import UserFactory
from apps.notifications.models import Notification, Verb
from apps.notifications.services import mark_all_read, notify, unread_count
from apps.social.services import follow_user, unfollow_user
from apps.tweets.services import create_tweet, like_tweet, unlike_tweet
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db


def test_follow_creates_notification(user):
    target = UserFactory()

    follow_user(follower=user, target=target)

    notification = Notification.objects.get(recipient=target)
    assert (notification.actor, notification.verb, notification.tweet) == (user, Verb.FOLLOW, None)


def test_refollow_does_not_duplicate_notification(user):
    target = UserFactory()

    follow_user(follower=user, target=target)
    follow_user(follower=user, target=target)

    assert Notification.objects.filter(recipient=target).count() == 1


def test_unfollow_retracts_notification(user):
    target = UserFactory()
    follow_user(follower=user, target=target)

    unfollow_user(follower=user, target=target)

    assert not Notification.objects.exists()


def test_like_notifies_author(user):
    tweet = TweetFactory()

    like_tweet(user=user, tweet=tweet)

    notification = Notification.objects.get()
    assert (notification.recipient, notification.verb, notification.tweet) == (
        tweet.author,
        Verb.LIKE,
        tweet,
    )


def test_self_like_does_not_notify(user):
    like_tweet(user=user, tweet=TweetFactory(author=user))

    assert not Notification.objects.exists()


def test_relike_does_not_duplicate_notification(user):
    tweet = TweetFactory()

    like_tweet(user=user, tweet=tweet)
    unlike_tweet(user=user, tweet=tweet)
    like_tweet(user=user, tweet=tweet)

    assert Notification.objects.filter(verb=Verb.LIKE).count() == 1


def test_unlike_retracts_notification(user):
    tweet = TweetFactory()
    like_tweet(user=user, tweet=tweet)

    unlike_tweet(user=user, tweet=tweet)

    assert not Notification.objects.exists()


def test_mention_notifies_existing_users_only(user):
    ana = UserFactory(username="ana")

    tweet = create_tweet(author=user, text="hey @ana @ANA and @ghost")

    notification = Notification.objects.get()
    assert (notification.recipient, notification.verb, notification.tweet) == (
        ana,
        Verb.MENTION,
        tweet,
    )


def test_self_mention_does_not_notify(user):
    create_tweet(author=user, text=f"talking to myself @{user.username}")

    assert not Notification.objects.exists()


def test_notify_returns_none_for_self(user):
    assert notify(recipient=user, actor=user, verb=Verb.FOLLOW) is None


def test_deleting_tweet_removes_its_notifications(user):
    tweet = TweetFactory()
    like_tweet(user=user, tweet=tweet)

    tweet.delete()

    assert not Notification.objects.exists()


def test_unread_count_and_mark_all_read(user):
    for actor in UserFactory.create_batch(3):
        follow_user(follower=actor, target=user)

    assert unread_count(user) == 3
    assert mark_all_read(user) == 3
    assert unread_count(user) == 0
