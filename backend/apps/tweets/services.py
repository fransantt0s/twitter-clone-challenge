from django.contrib.postgres.search import SearchQuery, SearchVector
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import UploadedFile
from django.db import IntegrityError, transaction
from django.db.models import Count, Exists, IntegerField, OuterRef, Q, QuerySet, Subquery
from django.db.models.functions import Coalesce
from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import User
from apps.core.images import delete_stored
from apps.notifications.models import Verb
from apps.notifications.services import notify, retract
from apps.tweets.images import render_tweet_image
from apps.tweets.mentions import extract_mentions
from apps.tweets.models import TWEET_MAX_LENGTH, Bookmark, Like, Tweet


def clean_tweet_text(text: str, *, allow_empty: bool = False) -> str:
    """Trim and validate tweet text. Length is counted in Unicode code points."""
    cleaned = text.strip()
    if not cleaned and not allow_empty:
        raise ValidationError("Add some text or an image.", code="blank")
    if len(cleaned) > TWEET_MAX_LENGTH:
        raise ValidationError(
            f"Tweets can be at most {TWEET_MAX_LENGTH} characters.", code="max_length"
        )
    return cleaned


@transaction.atomic
def create_tweet(*, author: User, text: str, image: UploadedFile | None = None) -> Tweet:
    """Create a tweet with text, an image, or both. Errors are keyed by field."""
    try:
        cleaned = clean_tweet_text(text, allow_empty=image is not None)
    except ValidationError as exc:
        raise ValidationError({"text": exc.messages}) from exc
    tweet = Tweet(author=author, text=cleaned)
    if image is not None:
        try:
            content, tweet.image_width, tweet.image_height = render_tweet_image(image)
        except ValidationError as exc:
            raise ValidationError({"image": exc.messages}) from exc
        tweet.image.save(content.name, content, save=False)
    tweet.save()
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
    image = tweet.image.name and Tweet(image=tweet.image.name).image
    tweet.delete()
    if image:  # remove the file only once the row is really gone
        transaction.on_commit(lambda: delete_stored(image))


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
        bookmarked_by_me=Exists(Bookmark.objects.filter(tweet=OuterRef("pk"), user=viewer)),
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


def bookmark_tweet(*, user: User, tweet: Tweet) -> bool:
    """Save a tweet for later. Returns True only if newly saved (idempotent, private)."""
    try:
        with transaction.atomic():
            _, created = Bookmark.objects.get_or_create(user=user, tweet=tweet)
    except IntegrityError:  # a concurrent request created it first
        return False
    return created


def unbookmark_tweet(*, user: User, tweet: Tweet) -> bool:
    deleted, _ = Bookmark.objects.filter(user=user, tweet=tweet).delete()
    return deleted > 0


def bookmarked_tweets(user: User) -> QuerySet[Tweet]:
    """The user's saved tweets, annotated with when they were saved (for ordering/paging)."""
    saved_at = Bookmark.objects.filter(user=user, tweet=OuterRef("pk")).values("created_at")[:1]
    tweets = Tweet.objects.filter(bookmarks__user=user).annotate(bookmarked_at=Subquery(saved_at))
    return with_engagement(tweets, viewer=user)


def search_tweets(*, viewer: User, query: str) -> QuerySet[Tweet]:
    """Full-text search over every tweet (whole words, web-search syntax), newest first.

    'simple' config: no English stemming, so Spanish and English behave the same. The
    SearchVector expression matches the GIN index `tweet_text_search_idx`.
    """
    tweets = Tweet.objects.annotate(search=SearchVector("text", config="simple")).filter(
        search=SearchQuery(query, config="simple", search_type="websearch")
    )
    return with_engagement(tweets, viewer=viewer)
