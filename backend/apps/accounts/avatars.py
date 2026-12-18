"""Profile photo processing: validate the upload, square-crop it, store two renditions."""

from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from django.db import transaction
from PIL import Image, ImageOps

from apps.accounts.models import User
from apps.core.images import delete_stored, encode_jpeg, load_image

MAX_AVATAR_BYTES = 2 * 1024 * 1024
THUMB_SIZE = 96  # tweets, lists, notifications, menus
LARGE_SIZE = 800  # profile header and the full-size preview (sharp on high-DPI screens)


def _square(image: Image.Image, size: int) -> ContentFile:
    resized = image if image.width <= size else image.resize((size, size), Image.LANCZOS)
    return encode_jpeg(resized)


def render_avatar(upload: UploadedFile) -> tuple[ContentFile, ContentFile]:
    """Return (thumbnail, large) square JPEG renditions, or raise ValidationError."""
    image = load_image(upload, max_bytes=MAX_AVATAR_BYTES)
    side = min(image.size)
    square = ImageOps.fit(image, (side, side), Image.LANCZOS)
    return _square(square, THUMB_SIZE), _square(square, LARGE_SIZE)


def _delete_files(user: User) -> None:
    delete_stored(user.avatar, user.avatar_large)


def set_avatar(user: User, upload: UploadedFile) -> User:
    thumb, large = render_avatar(upload)
    old = User(avatar=user.avatar.name, avatar_large=user.avatar_large.name)
    user.avatar.save(thumb.name, thumb, save=False)
    user.avatar_large.save(large.name, large, save=False)
    user.save(update_fields=["avatar", "avatar_large"])
    transaction.on_commit(lambda: _delete_files(old))
    return user


def remove_avatar(user: User) -> User:
    old = User(avatar=user.avatar.name, avatar_large=user.avatar_large.name)
    user.avatar = None
    user.avatar_large = None
    user.save(update_fields=["avatar", "avatar_large"])
    transaction.on_commit(lambda: _delete_files(old))
    return user
