import pytest
from django.db import IntegrityError

from apps.tweets.models import Tweet

pytestmark = pytest.mark.django_db


def test_database_rejects_empty_text(user):
    with pytest.raises(IntegrityError):
        Tweet.objects.create(author=user, text="")


def test_str_shows_author_and_excerpt(user):
    tweet = Tweet(author=user, text="A" * 60)

    assert str(tweet) == f"@{user.username}: {'A' * 40}…"
