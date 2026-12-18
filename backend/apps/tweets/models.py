from django.conf import settings
from django.db import models
from django.db.models.functions import Length
from django.db.models.lookups import GreaterThan
from django.utils import timezone

TWEET_MAX_LENGTH = 280


class Tweet(models.Model):
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tweets"
    )
    text = models.CharField(max_length=TWEET_MAX_LENGTH)
    # A plain default (not auto_now_add) so the seed can backdate tweets.
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ("-created_at", "-id")
        indexes = [
            models.Index(fields=["author", "-created_at", "-id"], name="tweet_author_recent_idx"),
            models.Index(fields=["-created_at", "-id"], name="tweet_recent_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=GreaterThan(Length("text"), 0), name="tweets_tweet_text_not_empty"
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
