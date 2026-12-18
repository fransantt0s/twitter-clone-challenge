from django.conf import settings
from django.contrib.postgres.indexes import GinIndex
from django.contrib.postgres.search import SearchVector
from django.db import models
from django.db.models.functions import Length
from django.db.models.lookups import GreaterThan
from django.utils import timezone

TWEET_MAX_LENGTH = 280


class Tweet(models.Model):
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tweets"
    )
    text = models.CharField(max_length=TWEET_MAX_LENGTH, blank=True)
    # Optional single attachment, written by apps.tweets.images (dimensions avoid layout shift).
    image = models.ImageField(upload_to="tweets/", blank=True)
    image_width = models.PositiveIntegerField(null=True, blank=True)
    image_height = models.PositiveIntegerField(null=True, blank=True)
    # A plain default (not auto_now_add) so the seed can backdate tweets.
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(fields=["author", "-created_at", "-id"], name="tweet_author_recent_idx"),
            models.Index(fields=["-created_at", "-id"], name="tweet_recent_idx"),
            # Full-text search (spec 13). Must match the expression used in search_tweets.
            GinIndex(SearchVector("text", config="simple"), name="tweet_text_search_idx"),
        ]
        constraints = [
            # A tweet needs text, an image, or both.
            models.CheckConstraint(
                condition=models.Q(GreaterThan(Length("text"), 0)) | ~models.Q(image=""),
                name="tweets_tweet_text_or_image",
            ),
        ]

    def __str__(self) -> str:
        excerpt = self.text if len(self.text) <= 40 else f"{self.text[:40]}…"
        return f"@{self.author.username}: {excerpt}"


class Like(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="likes"
    )
    tweet = models.ForeignKey(Tweet, on_delete=models.CASCADE, related_name="likes")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "tweet"], name="tweets_like_unique"),
        ]

    def __str__(self) -> str:
        return f"{self.user} likes tweet {self.tweet_id}"


class Bookmark(models.Model):
    """A private "save for later": no counter, no notification."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="bookmarks"
    )
    tweet = models.ForeignKey(Tweet, on_delete=models.CASCADE, related_name="bookmarks")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["user", "tweet"], name="tweets_bookmark_unique"),
        ]
        indexes = [
            models.Index(fields=["user", "-created_at", "-id"], name="bookmark_user_recent_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.user} saved tweet {self.tweet_id}"
