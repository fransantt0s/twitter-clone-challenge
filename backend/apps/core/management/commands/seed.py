import random
from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.services import register_user
from apps.core import seed_data
from apps.notifications.models import Notification
from apps.social.models import Follow
from apps.social.services import follow_user
from apps.tweets.models import Tweet
from apps.tweets.services import create_tweet, like_tweet

RANDOM_SEED = 42
HISTORY_DAYS = 21


class Command(BaseCommand):
    help = "Populate the database with realistic demo users, tweets, follows and likes."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete all non-superuser accounts (and their content) before seeding.",
        )

    def handle(self, *args, reset: bool = False, **options):
        if not reset and User.objects.filter(email=seed_data.DEMO_EMAIL).exists():
            self.stdout.write("Seed data already present; skipping.")
            return

        # Reset and re-seed in ONE transaction: a failure half-way leaves the old data intact.
        with transaction.atomic():
            if reset:
                deleted, _ = User.objects.filter(is_superuser=False).delete()
                self.stdout.write(f"Reset: removed {deleted} rows.")
            self._ensure_seed_identities_are_free()
            self._seed(random.Random(RANDOM_SEED))

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {User.objects.count()} users, {Tweet.objects.count()} tweets, "
                f"{Follow.objects.count()} follows. Log in as {seed_data.DEMO_EMAIL} / "
                f"{seed_data.SEED_PASSWORD}"
            )
        )

    @staticmethod
    def _ensure_seed_identities_are_free() -> None:
        """Real accounts may already use a seed handle or email; never crash or merge into them."""
        clashes = Q()
        for row in seed_data.USERS:
            clashes |= Q(username__iexact=row["username"]) | Q(email__iexact=row["email"])
        taken = sorted(User.objects.filter(clashes).values_list("username", flat=True))
        if taken:
            raise CommandError(
                f"Seed usernames/emails already in use by: {', '.join(taken)}. "
                "Run `python manage.py seed --reset` to replace all non-superuser data."
            )

    def _seed(self, rng: random.Random) -> None:
        users = {row["username"]: self._create_user(row) for row in seed_data.USERS}
        self._create_follows(users, rng)
        tweets = self._create_tweets(users, rng)
        self._create_likes(users, tweets, rng)
        self._backdate_notifications(rng)

    @staticmethod
    def _create_user(row: dict[str, str]) -> User:
        user = register_user(
            email=row["email"],
            username=row["username"],
            display_name=row["display_name"],
            password=seed_data.SEED_PASSWORD,
        )
        user.bio = row["bio"]
        user.save(update_fields=["bio"])
        return user

    @staticmethod
    def _create_follows(users: dict[str, User], rng: random.Random) -> None:
        demo = users["demo"]
        for username in seed_data.DEMO_FOLLOWS:
            follow_user(follower=demo, target=users[username])
        for username in seed_data.FOLLOWERS_OF_DEMO:
            follow_user(follower=users[username], target=demo)

        for username, user in users.items():
            if username == "demo":
                continue
            candidates = [u for name, u in users.items() if name not in (username, "demo")]
            for target in rng.sample(candidates, rng.randint(4, 8)):
                follow_user(follower=user, target=target)

    @staticmethod
    def _create_tweets(users: dict[str, User], rng: random.Random) -> list[Tweet]:
        now = timezone.now()
        tweets: list[Tweet] = []
        for username, texts in seed_data.TWEETS.items():
            for text in texts:
                tweet = create_tweet(author=users[username], text=text)
                tweet.created_at = now - timedelta(minutes=rng.randint(5, HISTORY_DAYS * 24 * 60))
                tweet.save(update_fields=["created_at"])
                tweets.append(tweet)
        return tweets

    @staticmethod
    def _create_likes(users: dict[str, User], tweets: list[Tweet], rng: random.Random) -> None:
        following = {
            user.pk: set(Follow.objects.filter(follower=user).values_list("following", flat=True))
            for user in users.values()
        }
        for user in users.values():
            ratio = rng.uniform(0.15, 0.40)
            for tweet in tweets:
                if tweet.author_id in following[user.pk] and rng.random() < ratio:
                    like_tweet(user=user, tweet=tweet)

    @staticmethod
    def _backdate_notifications(rng: random.Random) -> None:
        """Place each notification shortly after its event instead of at seeding time."""
        now = timezone.now()
        for notification in Notification.objects.select_related("tweet"):
            if notification.tweet is not None:
                start = notification.tweet.created_at
            else:  # follows have no tweet: spread them over the seeded history
                start = now - timedelta(days=HISTORY_DAYS)
            window = max(int((now - start).total_seconds()), 1)
            notification.created_at = start + timedelta(seconds=rng.randint(0, window))
            notification.save(update_fields=["created_at"])
