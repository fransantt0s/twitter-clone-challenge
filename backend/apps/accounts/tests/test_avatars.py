import io
from pathlib import Path

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.accounts.avatars import (
    LARGE_SIZE,
    MAX_AVATAR_BYTES,
    THUMB_SIZE,
    remove_avatar,
    render_avatar,
    set_avatar,
)
from apps.accounts.tests.factories import UserFactory
from apps.social.models import Follow
from apps.tweets.tests.factories import TweetFactory

pytestmark = pytest.mark.django_db

AVATAR_URL = "/api/auth/me/avatar/"


def image_file(
    fmt: str = "PNG", size=(1200, 900), mode="RGB", color=(200, 30, 30), name=None, exif=None
):
    buffer = io.BytesIO()
    image = Image.new(mode, size, color)
    kwargs = {"exif": exif} if exif is not None else {}
    image.save(buffer, format=fmt, **kwargs)
    ext = {"JPEG": "jpg"}.get(fmt, fmt.lower())
    content_type = f"image/{ext if ext != 'jpg' else 'jpeg'}"
    return SimpleUploadedFile(name or f"photo.{ext}", buffer.getvalue(), content_type=content_type)


def open_image(content) -> Image.Image:
    content.seek(0)
    return Image.open(io.BytesIO(content.read()))


# --- render_avatar (unit) -------------------------------------------------------------------


def test_render_avatar_produces_square_thumbnail_and_large_versions():
    thumb, large = render_avatar(image_file(size=(1200, 900)))

    assert open_image(thumb).size == (THUMB_SIZE, THUMB_SIZE) == (96, 96)
    assert open_image(large).size == (LARGE_SIZE, LARGE_SIZE) == (800, 800)
    assert open_image(large).format == "JPEG"


def test_render_avatar_does_not_upscale_small_images():
    _, large = render_avatar(image_file(size=(300, 500)))

    assert open_image(large).size == (300, 300)


def test_render_avatar_flattens_transparency_onto_white():
    thumb, _ = render_avatar(image_file(mode="RGBA", color=(0, 0, 0, 0)))

    assert open_image(thumb).getpixel((10, 10)) == (255, 255, 255)


def test_render_avatar_applies_exif_orientation():
    exif = Image.Exif()
    exif[0x0112] = 6  # "rotate 90° clockwise" when displayed
    # A wide image tagged as rotated is displayed tall; the crop must follow the display.
    buffer = io.BytesIO()
    canvas = Image.new("RGB", (400, 200), (0, 0, 255))
    canvas.paste((255, 0, 0), (0, 0, 200, 200))  # left half red (top after rotation)
    canvas.save(buffer, format="JPEG", exif=exif)
    upload = SimpleUploadedFile("rotated.jpg", buffer.getvalue(), content_type="image/jpeg")

    _, large = render_avatar(upload)

    # Displayed (rotated) image is 200x400 with red on top; the centred square therefore has
    # red in its upper half. Without honouring EXIF, that spot would be blue.
    red, _, blue = open_image(large).getpixel((150, 30))
    assert open_image(large).size == (200, 200)
    assert red > 150 and blue < 100


@pytest.mark.parametrize(
    "upload",
    [
        SimpleUploadedFile("notes.png", b"definitely not an image", content_type="image/png"),
        image_file(fmt="GIF", name="anim.gif"),
    ],
    ids=["not-an-image", "gif"],
)
def test_render_avatar_rejects_unsupported_files(upload):
    with pytest.raises(ValidationError):
        render_avatar(upload)


def test_render_avatar_rejects_files_over_2mb():
    big = SimpleUploadedFile("big.png", b"0" * (MAX_AVATAR_BYTES + 1), content_type="image/png")

    with pytest.raises(ValidationError, match="2 MB"):
        render_avatar(big)


# --- set / remove (service) -----------------------------------------------------------------


def test_replacing_avatar_deletes_previous_files(user, django_capture_on_commit_callbacks):
    set_avatar(user, image_file())
    old_paths = [Path(user.avatar.path), Path(user.avatar_large.path)]

    # Old files are deleted only after the DB commit, so a rollback never loses the photo.
    with django_capture_on_commit_callbacks(execute=True):
        set_avatar(user, image_file(color=(0, 200, 0)))

    assert all(not p.exists() for p in old_paths)
    assert Path(user.avatar.path).exists()


def test_remove_avatar_clears_fields_and_files(user, django_capture_on_commit_callbacks):
    set_avatar(user, image_file())
    paths = [Path(user.avatar.path), Path(user.avatar_large.path)]

    with django_capture_on_commit_callbacks(execute=True):
        remove_avatar(user)

    user.refresh_from_db()
    assert not user.avatar and not user.avatar_large
    assert all(not p.exists() for p in paths)


# --- API ------------------------------------------------------------------------------------


def test_upload_avatar_returns_me_with_both_urls(auth_client):
    response = auth_client.put(AVATAR_URL, {"avatar": image_file()}, format="multipart")

    assert response.status_code == 200
    body = response.json()
    assert body["avatar_url"].startswith("/media/avatars/")
    assert body["avatar_large_url"].startswith("/media/avatars/")
    assert body["avatar_url"] != body["avatar_large_url"]


@pytest.mark.parametrize("payload", [{}, {"avatar": "not a file"}])
def test_upload_avatar_requires_a_file(auth_client, payload):
    response = auth_client.put(AVATAR_URL, payload, format="multipart")

    assert response.status_code == 400
    assert "avatar" in response.json()


def test_upload_avatar_rejects_gif_with_field_error(auth_client):
    response = auth_client.put(
        AVATAR_URL, {"avatar": image_file(fmt="GIF", name="a.gif")}, format="multipart"
    )

    assert response.status_code == 400
    assert "avatar" in response.json()


def test_delete_avatar_returns_me_without_urls(auth_client, user):
    set_avatar(user, image_file())

    response = auth_client.delete(AVATAR_URL)

    assert response.status_code == 200
    assert response.json()["avatar_url"] is None
    assert response.json()["avatar_large_url"] is None


def test_avatar_endpoints_require_auth(api_client):
    assert (
        api_client.put(AVATAR_URL, {"avatar": image_file()}, format="multipart").status_code == 401
    )
    assert api_client.delete(AVATAR_URL).status_code == 401


def test_user_payloads_expose_avatar_urls(auth_client, user):
    author = UserFactory(username="pictured")
    set_avatar(author, image_file())
    Follow.objects.create(follower=user, following=author)
    TweetFactory(author=author)

    tweet = auth_client.get("/api/timeline/").json()["results"][0]
    profile = auth_client.get("/api/users/pictured/").json()
    listed = auth_client.get(f"/api/users/{user.username}/following/").json()["results"][0]
    me = auth_client.get("/api/auth/me/").json()

    assert tweet["author"]["avatar_url"] == profile["avatar_url"] == listed["avatar_url"]
    assert profile["avatar_large_url"].startswith("/media/avatars/")
    assert me["avatar_url"] is None
