from django.conf import settings
from django.db import models
from django.utils import timezone


class Verb(models.TextChoices):
    FOLLOW = "follow", "Follow"
    LIKE = "like", "Like"
    MENTION = "mention", "Mention"


class Notification(models.Model):
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    verb = models.CharField(max_length=10, choices=Verb.choices)
    tweet = models.ForeignKey(
        "tweets.Tweet", on_delete=models.CASCADE, null=True, blank=True, related_name="+"
    )
    read_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ("-created_at", "-id")
        constraints = [
            # NULLS NOT DISTINCT: follow notifications (tweet IS NULL) dedupe too.
            models.UniqueConstraint(
                fields=["recipient", "actor", "verb", "tweet"],
                nulls_distinct=False,
                name="notifications_unique_event",
            ),
        ]
        indexes = [
            models.Index(fields=["recipient", "-created_at"], name="notif_recipient_recent_idx"),
            models.Index(
                fields=["recipient"],
                condition=models.Q(read_at__isnull=True),
                name="notif_recipient_unread_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.actor} {self.verb} -> {self.recipient}"
