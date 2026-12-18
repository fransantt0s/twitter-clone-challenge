from django.db import IntegrityError, models, transaction
from django.db.models import Count, Exists, OuterRef, QuerySet, Subquery
from django.db.models.functions import Coalesce
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.social.models import Follow
from apps.tweets.models import Tweet


def follow_user(*, follower: User, target: User) -> bool:
    """Follow `target`. Returns True only if a new edge was created (idempotent)."""
    if follower.pk == target.pk:
        raise ValidationError({"detail": "You cannot follow yourself."})
    try:
        with transaction.atomic():
            _, created = Follow.objects.get_or_create(follower=follower, following=target)
    except IntegrityError:  # a concurrent request created it first
        return False
    return created


def unfollow_user(*, follower: User, target: User) -> bool:
    """Unfollow `target`. Returns True only if an edge existed (idempotent)."""
    deleted, _ = Follow.objects.filter(follower=follower, following=target).delete()
    return deleted > 0


def follower_count(user: User) -> int:
    return Follow.objects.filter(following=user).count()


def _count(queryset: QuerySet, field: str) -> Coalesce:
    """Correlated COUNT(*) subquery: avoids the row explosion of joining several relations."""
    counted = (
        queryset.filter(**{field: OuterRef("pk")})
        .order_by()
        .values(field)
        .annotate(total=Count("*"))
        .values("total")
    )
    return Coalesce(Subquery(counted, output_field=models.IntegerField()), 0)


def annotate_relationship(queryset: QuerySet[User], viewer: User) -> QuerySet[User]:
    return queryset.annotate(
        is_following=Exists(Follow.objects.filter(follower=viewer, following=OuterRef("pk")))
    )


def annotate_profile_counts(queryset: QuerySet[User], viewer: User) -> QuerySet[User]:
    return annotate_relationship(queryset, viewer).annotate(
        follower_count=_count(Follow.objects.all(), "following"),
        following_count=_count(Follow.objects.all(), "follower"),
        tweet_count=_count(Tweet.objects.all(), "author"),
    )


def followers_of(user: User, viewer: User) -> QuerySet[User]:
    users = User.objects.filter(following_set__following=user).order_by(
        "-following_set__created_at", "-id"
    )
    return annotate_relationship(users, viewer)


def following_of(user: User, viewer: User) -> QuerySet[User]:
    users = User.objects.filter(follower_set__follower=user).order_by(
        "-follower_set__created_at", "-id"
    )
    return annotate_relationship(users, viewer)
