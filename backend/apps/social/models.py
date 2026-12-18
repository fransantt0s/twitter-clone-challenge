from django.conf import settings
from django.db import models
from django.utils import timezone


class Follow(models.Model):
    """Directed edge of the follow graph: `follower` follows `following`."""

    follower = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="following_set"
    )
    following = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="follower_set"
    )
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["follower", "following"], name="social_follow_unique"),
            models.CheckConstraint(
                condition=~models.Q(follower=models.F("following")), name="social_no_self_follow"
            ),
        ]
        indexes = [
            models.Index(fields=["following", "-created_at"], name="follow_following_recent_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.follower.username} -> {self.following.username}"
