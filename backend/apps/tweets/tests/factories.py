import factory

from apps.accounts.tests.factories import UserFactory
from apps.tweets.models import Tweet


class TweetFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Tweet

    author = factory.SubFactory(UserFactory)
    text = factory.Faker("sentence", nb_words=12)
