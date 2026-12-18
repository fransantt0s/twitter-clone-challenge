import pytest
from django.contrib.auth import authenticate
from django.core.management import CommandError, call_command
from django.db.models import F

from apps.accounts.models import User
from apps.notifications.services import unread_count
from apps.social.models import Follow
from apps.tweets.models import Like, Tweet
from apps.tweets.services import home_timeline

pytestmark = pytest.mark.django_db


@pytest.fixture
def seeded():
    call_command("seed")


def test_seed_creates_at_least_10_users_with_tweets(seeded):
    assert User.objects.count() == 12
    assert not User.objects.filter(tweets__isnull=True).exists()


def test_seed_creates_follows_and_cross_likes(seeded):
    assert Follow.objects.count() >= 40
    assert Like.objects.exclude(user=F("tweet__author")).count() >= 50


def test_seed_backdates_tweets_across_weeks(seeded):
    oldest = Tweet.objects.order_by("created_at").first().created_at
    newest = Tweet.objects.order_by("-created_at").first().created_at

    assert (newest - oldest).days >= 14


def test_seed_demo_user_can_log_in_and_has_timeline(seeded):
    demo = authenticate(email="demo@flock.dev", password="password123")

    assert demo is not None
    assert home_timeline(demo).count() >= 20
    assert unread_count(demo) >= 3
    assert not Follow.objects.filter(follower=demo, following__username="marta").exists()


def test_seed_is_idempotent(seeded, capsys):
    counts = (User.objects.count(), Tweet.objects.count(), Like.objects.count())

    call_command("seed")

    assert (User.objects.count(), Tweet.objects.count(), Like.objects.count()) == counts
    assert "already present" in capsys.readouterr().out


def test_seed_reset_recreates_data(seeded):
    tweets_before = Tweet.objects.count()
    User.objects.create_user("extra@example.com", "extra", "Extra", "pw-12345678")

    call_command("seed", "--reset")

    assert not User.objects.filter(username="extra").exists()
    assert Tweet.objects.count() == tweets_before


def test_seed_reset_keeps_superusers(seeded):
    User.objects.create_superuser("root@example.com", "root", "Root", "pw-12345678")

    call_command("seed", "--reset")

    assert User.objects.filter(username="root").exists()


def test_seed_reports_taken_usernames_instead_of_crashing():
    User.objects.create_user("someone@example.com", "ana", "Not the seed Ana", "pw-12345678")

    with pytest.raises(CommandError, match="ana"):
        call_command("seed")

    assert User.objects.count() == 1  # nothing half-created


def test_seed_reset_is_atomic_with_reseeding(seeded, monkeypatch):
    from apps.core.management.commands import seed as seed_module

    users_before = User.objects.count()

    def explode(self, rng):
        raise RuntimeError("seeding failed half-way")

    monkeypatch.setattr(seed_module.Command, "_seed", explode)
    with pytest.raises(RuntimeError):
        call_command("seed", "--reset")

    assert User.objects.count() == users_before  # the reset was rolled back


def test_seed_notifications_are_backdated_with_their_events(seeded):
    from django.utils import timezone

    from apps.notifications.models import Notification

    now = timezone.now()
    timestamps = list(Notification.objects.values_list("created_at", flat=True))
    assert (max(timestamps) - min(timestamps)).days >= 7
    assert all(ts <= now for ts in timestamps)
    for notification in Notification.objects.exclude(tweet=None).select_related("tweet"):
        assert notification.created_at >= notification.tweet.created_at
