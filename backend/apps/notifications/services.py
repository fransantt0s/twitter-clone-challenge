from datetime import datetime

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.notifications.models import Notification, Verb


def notify(*, recipient: User, actor: User, verb: Verb, tweet=None) -> Notification | None:
    """Record an event for `recipient`. No-op for self-actions; deduplicated."""
    if recipient.pk == actor.pk:
        return None
    try:
        with transaction.atomic():
            notification, _ = Notification.objects.get_or_create(
                recipient=recipient, actor=actor, verb=verb, tweet=tweet
            )
    except IntegrityError:  # a concurrent request created it first
        return None
    return notification


def retract(*, recipient: User, actor: User, verb: Verb, tweet=None) -> None:
    """Remove the notification for an action that was undone (unfollow, unlike)."""
    Notification.objects.filter(recipient=recipient, actor=actor, verb=verb, tweet=tweet).delete()


def unread_count(user: User) -> int:
    return Notification.objects.filter(recipient=user, read_at__isnull=True).count()


def mark_all_read(user: User, up_to: datetime | None = None) -> int:
    """Mark unread notifications as read; with `up_to`, only those the client has seen.

    `up_to` is the created_at of the newest notification the client displayed. The bound is
    on time, not id: ids don't have to follow created_at (backdated or imported rows), and
    the list the client saw is ordered by created_at.
    """
    unread = Notification.objects.filter(recipient=user, read_at__isnull=True)
    if up_to is not None:
        unread = unread.filter(created_at__lte=up_to)
    return unread.update(read_at=timezone.now())
