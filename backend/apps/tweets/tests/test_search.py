from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone

from apps.accounts.tests.factories import UserFactory
from apps.tweets.services import search_tweets
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

SEARCH_URL = "/api/tweets/search/"


def texts(response) -> list[str]:
    return [tweet["text"] for tweet in response.json()["results"]]


def test_matches_whole_words_case_insensitively(auth_client):
    TweetFactory(text="Me tomé un CAFÉ con leche")
    TweetFactory(text="Cafeteria review coming soon")  # 'café' only inside another word
    TweetFactory(text="Nothing to see here")

    response = auth_client.get(SEARCH_URL, {"q": "café"})

    assert response.status_code == 200
    assert texts(response) == ["Me tomé un CAFÉ con leche"]


def test_searches_tweets_from_everyone_not_only_followed(auth_client, user):
    TweetFactory(author=UserFactory(), text="postgres tips from a stranger")
    TweetFactory(author=user, text="my own postgres note")

    assert len(texts(auth_client.get(SEARCH_URL, {"q": "postgres"}))) == 2


def test_supports_exact_phrases(auth_client):
    TweetFactory(text="golden hour on the harbour")
    TweetFactory(text="the harbour at golden noon")

    assert texts(auth_client.get(SEARCH_URL, {"q": '"golden hour"'})) == [
        "golden hour on the harbour"
    ]


def test_supports_or_and_exclusion(auth_client):
    TweetFactory(text="I love cats")
    TweetFactory(text="I love dogs")
    TweetFactory(text="I love cats and dogs")

    either = set(texts(auth_client.get(SEARCH_URL, {"q": "cats OR dogs"})))
    cats_only = texts(auth_client.get(SEARCH_URL, {"q": "cats -dogs"}))

    assert either == {"I love cats", "I love dogs", "I love cats and dogs"}
    assert cats_only == ["I love cats"]


def test_finds_mentions(auth_client):
    TweetFactory(text="great talk by @ana today")
    TweetFactory(text="anagram puzzles")

    assert texts(auth_client.get(SEARCH_URL, {"q": "@ana"})) == ["great talk by @ana today"]


def test_results_are_newest_first_and_paginated_without_duplicates(auth_client):
    now = timezone.now()
    expected = [
        TweetFactory(text=f"release notes v{i}", created_at=now - timedelta(minutes=i)).id
        for i in range(25)
    ]

    page_one = auth_client.get(SEARCH_URL, {"q": "release"}).json()
    page_two = auth_client.get(page_one["next"]).json()

    got = [t["id"] for t in page_one["results"]] + [t["id"] for t in page_two["results"]]
    assert got == expected


def test_results_include_engagement_without_extra_queries(
    auth_client, django_assert_max_num_queries
):
    TweetFactory.create_batch(15, text="shipping today")

    with django_assert_max_num_queries(4):
        results = auth_client.get(SEARCH_URL, {"q": "shipping"}).json()["results"]

    assert len(results) == 15
    assert {"like_count", "liked_by_me", "bookmarked_by_me", "image"} <= results[0].keys()


def test_query_without_searchable_terms_returns_nothing(user):
    TweetFactory(text="anything")

    assert list(search_tweets(viewer=user, query="-")) == []


@pytest.mark.parametrize("params", [{}, {"q": ""}, {"q": "   "}, {"q": "x" * 101}])
def test_rejects_missing_blank_or_too_long_queries(auth_client, params):
    response = auth_client.get(SEARCH_URL, params)

    assert response.status_code == 400
    assert "q" in response.json()


def test_requires_auth(api_client):
    assert api_client.get(SEARCH_URL, {"q": "hi"}).status_code == 401


def test_text_search_gin_index_exists():
    with connection.cursor() as cursor:
        cursor.execute("SELECT indexdef FROM pg_indexes WHERE indexname = 'tweet_text_search_idx'")
        row = cursor.fetchone()

    assert row is not None
    assert "gin" in row[0].lower()
    assert "to_tsvector" in row[0].lower()


def test_search_query_plan_uses_the_gin_index(user):
    """Guards the coupling between search_tweets' expression and the index definition."""
    TweetFactory(text="coffee time")
    sql, params = search_tweets(viewer=user, query="coffee").query.sql_with_params()

    with connection.cursor() as cursor:
        # With seq scans and plain index scans off, a text filter can only be served by a
        # bitmap scan on the GIN index, if (and only if) the expressions match. Without
        # this, the planner may pick a btree scan + filter on tiny test tables.
        cursor.execute("SET LOCAL enable_seqscan = off")
        cursor.execute("SET LOCAL enable_indexscan = off")
        cursor.execute("EXPLAIN " + sql, params)
        plan = "\n".join(row[0] for row in cursor.fetchall())

    assert "tweet_text_search_idx" in plan
