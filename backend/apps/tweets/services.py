from django.core.exceptions import ValidationError
from rest_framework.exceptions import PermissionDenied

from apps.accounts.models import User
from apps.tweets.models import TWEET_MAX_LENGTH, Tweet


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


def create_tweet(*, author: User, text: str) -> Tweet:
    return Tweet.objects.create(author=author, text=clean_tweet_text(text))


def delete_tweet(*, user: User, tweet: Tweet) -> None:
    if tweet.author_id != user.id:
        raise PermissionDenied("You can only delete your own tweets.")
    tweet.delete()
