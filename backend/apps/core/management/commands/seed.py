import random
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.services import register_user
from apps.core import seed_data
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
        if reset:
            deleted, _ = User.objects.filter(is_superuser=False).delete()
            self.stdout.write(f"Reset: removed {deleted} rows.")
        elif User.objects.filter(email=seed_data.DEMO_EMAIL).exists():
            self.stdout.write("Seed data already present; skipping.")
            return

        with transaction.atomic():
            self._seed(random.Random(RANDOM_SEED))

        self.stdout.write(
            self.style.SUCCESS(
                f"Seeded {User.objects.count()} users, {Tweet.objects.count()} tweets, "
                f"{Follow.objects.count()} follows. Log in as {seed_data.DEMO_EMAIL} / "
                f"{seed_data.SEED_PASSWORD}"
            )
        )

    def _seed(self, rng: random.Random) -> None:
        users = {row["username"]: self._create_user(row) for row in seed_data.USERS}
        self._create_follows(users, rng)
        tweets = self._create_tweets(users, rng)
        self._create_likes(users, tweets, rng)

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
