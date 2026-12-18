from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Count, Exists, IntegerField, OuterRef, Q, QuerySet, Subquery
from django.db.models.functions import Coalesce
from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import User
from apps.notifications.models import Verb
from apps.notifications.services import notify, retract
from apps.tweets.mentions import extract_mentions
from apps.tweets.models import TWEET_MAX_LENGTH, Like, Tweet


def clean_tweet_text(text: str) -> str:
    """Trim and validate tweet text. Length is counted in Unicode code points."""
    cleaned = text.strip()
    if not cleaned:
        raise ValidationError("Tweet text cannot be empty.", code="blank")
    if len(cleaned) > TWEET_MAX_LENGTH:
        raise ValidationError(
            f"Tweets can be at most {TWEET_MAX_LENGTH} characters.", code="max_length"
        )
    return cleaned


@transaction.atomic
def create_tweet(*, author: User, text: str) -> Tweet:
    tweet = Tweet.objects.create(author=author, text=clean_tweet_text(text))
    _notify_mentions(tweet)
    return tweet


def _notify_mentions(tweet: Tweet) -> None:
    usernames = extract_mentions(tweet.text)
    if not usernames:
        return
    query = Q()
    for username in usernames:
        query |= Q(username__iexact=username)
    for mentioned in User.objects.filter(query).exclude(pk=tweet.author_id):
        notify(recipient=mentioned, actor=tweet.author, verb=Verb.MENTION, tweet=tweet)


def delete_tweet(*, user: User, tweet: Tweet) -> None:
    if tweet.author_id != user.id:
        raise PermissionDenied("You can only delete your own tweets.")
    tweet.delete()


def with_engagement(queryset: QuerySet[Tweet], viewer: User) -> QuerySet[Tweet]:
    """Annotate like_count / liked_by_me and join the author, all in one query."""
    # Correlated COUNT subquery rather than JOIN + GROUP BY: Postgres can apply the page
    # LIMIT first and count likes only for the 20 tweets actually returned.
    like_counts = (
        Like.objects.filter(tweet=OuterRef("pk"))
        .order_by()
        .values("tweet")
        .annotate(total=Count("*"))
        .values("total")
    )
    return queryset.select_related("author").annotate(
        like_count=Coalesce(Subquery(like_counts, output_field=IntegerField()), 0),
        liked_by_me=Exists(Like.objects.filter(tweet=OuterRef("pk"), user=viewer)),
    )


def like_tweet(*, user: User, tweet: Tweet) -> bool:
    """Like a tweet. Returns True only if a new like was created (idempotent)."""
    try:
        with transaction.atomic():
            _, created = Like.objects.get_or_create(user=user, tweet=tweet)
    except IntegrityError:  # a concurrent request created it first
        return False
    if created:
        notify(recipient=tweet.author, actor=user, verb=Verb.LIKE, tweet=tweet)
    return created


def unlike_tweet(*, user: User, tweet: Tweet) -> bool:
    """Remove a like. Returns True only if a like existed (idempotent)."""
    deleted, _ = Like.objects.filter(user=user, tweet=tweet).delete()
    if deleted:
        retract(recipient=tweet.author, actor=user, verb=Verb.LIKE, tweet=tweet)
    return deleted > 0


def like_summary(*, user: User, tweet: Tweet) -> dict[str, int | bool]:
    return {
        "like_count": tweet.likes.count(),
        "liked_by_me": tweet.likes.filter(user=user).exists(),
    }


def home_timeline(user: User) -> QuerySet[Tweet]:
    """Fan-out on read: the user's own tweets plus those of everyone they follow."""
    from apps.social.models import Follow

    followed = Follow.objects.filter(follower=user).values("following")
    tweets = Tweet.objects.filter(Q(author=user) | Q(author__in=followed))
    return with_engagement(tweets, viewer=user)


def user_tweets(author: User, viewer: User) -> QuerySet[Tweet]:
    return with_engagement(Tweet.objects.filter(author=author), viewer=viewer)
