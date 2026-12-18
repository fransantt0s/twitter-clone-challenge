import factory

from apps.accounts.models import User

DEFAULT_PASSWORD = "password123"


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User

    username = factory.Sequence(lambda n: f"user{n}")
    email = factory.LazyAttribute(lambda o: f"{o.username}@example.com")
    display_name = factory.Faker("name")
    bio = factory.Faker("sentence", nb_words=8)
    password = factory.django.Password(DEFAULT_PASSWORD)
