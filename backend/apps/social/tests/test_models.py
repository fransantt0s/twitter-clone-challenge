import pytest
from django.db import IntegrityError

from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow

pytestmark = pytest.mark.django_db


def test_self_follow_violates_constraint(user):
    with pytest.raises(IntegrityError):
        Follow.objects.create(follower=user, following=user)


def test_duplicate_follow_violates_constraint(user):
    other = UserFactory()
    Follow.objects.create(follower=user, following=other)

    with pytest.raises(IntegrityError):
        Follow.objects.create(follower=user, following=other)


def test_str_describes_edge(user):
    other = UserFactory(username="target")

    assert str(Follow(follower=user, following=other)) == f"{user.username} -> target"
