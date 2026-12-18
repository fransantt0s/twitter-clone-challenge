import io
from pathlib import Path

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from PIL import Image

from apps.tweets.images import MAX_TWEET_IMAGE_BYTES, MAX_TWEET_IMAGE_SIDE, render_tweet_image
from apps.tweets.models import Tweet
from apps.tweets.services import create_tweet, delete_tweet

pytestmark = pytest.mark.django_db

TWEETS_URL = "/api/tweets/"


def image_file(size=(3000, 1500), fmt="PNG", name=None):
    buffer = io.BytesIO()
    Image.new("RGB", size, (30, 120, 200)).save(buffer, format=fmt)
    ext = "jpg" if fmt == "JPEG" else fmt.lower()
    return SimpleUploadedFile(name or f"pic.{ext}", buffer.getvalue(), content_type=f"image/{ext}")


# --- processing (unit) ----------------------------------------------------------------------


def test_render_tweet_image_scales_longest_side_to_1600_keeping_aspect():
    content, width, height = render_tweet_image(image_file(size=(3000, 1500)))

    assert (width, height) == (MAX_TWEET_IMAGE_SIDE, 800) == (1600, 800)
    assert Image.open(content).size == (1600, 800)


def test_render_tweet_image_handles_portrait_images():
    _, width, height = render_tweet_image(image_file(size=(1000, 4000)))

    assert (width, height) == (400, 1600)


def test_render_tweet_image_does_not_upscale():
    _, width, height = render_tweet_image(image_file(size=(640, 480)))

    assert (width, height) == (640, 480)


@pytest.mark.parametrize(
    "upload",
    [
        SimpleUploadedFile("x.png", b"not an image at all", content_type="image/png"),
        image_file(fmt="GIF", name="x.gif"),
        SimpleUploadedFile("big.png", b"0" * (MAX_TWEET_IMAGE_BYTES + 1), content_type="image/png"),
    ],
    ids=["not-an-image", "gif", "over-5mb"],
)
def test_render_tweet_image_rejects_invalid_uploads(upload):
    with pytest.raises(ValidationError):
        render_tweet_image(upload)


# --- model and services ---------------------------------------------------------------------


def test_database_rejects_tweet_without_text_and_image(user):
    with pytest.raises(IntegrityError):
        Tweet.objects.create(author=user, text="")


def test_create_tweet_with_image_only(user):
    tweet = create_tweet(author=user, text="   ", image=image_file())

    assert tweet.text == ""
    assert tweet.image.name.startswith("tweets/")
    assert (tweet.image_width, tweet.image_height) == (1600, 800)


def test_create_tweet_without_text_or_image_is_rejected(user):
    with pytest.raises(ValidationError):
        create_tweet(author=user, text="  ")


def test_deleting_tweet_deletes_its_image_file(user, django_capture_on_commit_callbacks):
    tweet = create_tweet(author=user, text="pic", image=image_file())
    path = Path(tweet.image.path)
    assert path.exists()

    with django_capture_on_commit_callbacks(execute=True):
        delete_tweet(user=user, tweet=tweet)

    assert not path.exists()


# --- API ------------------------------------------------------------------------------------


def test_multipart_post_with_image_returns_image_metadata(auth_client):
    response = auth_client.post(
        TWEETS_URL, {"text": "Sunset!", "image": image_file()}, format="multipart"
    )

    assert response.status_code == 201
    body = response.json()
    assert body["text"] == "Sunset!"
    assert body["image"]["url"].startswith("/media/tweets/")
    assert (body["image"]["width"], body["image"]["height"]) == (1600, 800)


def test_image_only_post_is_accepted(auth_client):
    response = auth_client.post(TWEETS_URL, {"image": image_file()}, format="multipart")

    assert response.status_code == 201
    assert response.json()["text"] == ""


def test_empty_post_is_rejected_with_text_error(auth_client):
    response = auth_client.post(TWEETS_URL, {"text": "  "}, format="multipart")

    assert response.status_code == 400
    assert response.json() == {"text": ["Add some text or an image."]}


def test_invalid_image_is_rejected_on_image_field(auth_client):
    response = auth_client.post(
        TWEETS_URL, {"text": "hi", "image": image_file(fmt="GIF", name="a.gif")}, format="multipart"
    )

    assert response.status_code == 400
    assert "image" in response.json()
    assert not Tweet.objects.exists()


def test_json_post_still_works_and_reports_no_image(auth_client):
    response = auth_client.post(TWEETS_URL, {"text": "plain"}, format="json")

    assert response.status_code == 201
    assert response.json()["image"] is None


def test_timeline_includes_image_without_extra_queries(
    auth_client, user, django_assert_max_num_queries
):
    for i in range(5):
        create_tweet(author=user, text=f"t{i}", image=image_file(size=(800, 600)))

    with django_assert_max_num_queries(4):
        results = auth_client.get("/api/timeline/").json()["results"]

    assert all(t["image"]["width"] == 800 for t in results)
