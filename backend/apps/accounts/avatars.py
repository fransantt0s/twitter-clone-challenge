"""Profile photo processing: validate the upload, square-crop it, store two renditions."""

import io
import uuid

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from django.db import transaction
from PIL import Image, ImageOps, UnidentifiedImageError

from apps.accounts.models import User

MAX_AVATAR_BYTES = 2 * 1024 * 1024
THUMB_SIZE = 96  # tweets, lists, notifications, menus
LARGE_SIZE = 800  # profile header and the full-size preview (sharp on high-DPI screens)
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
JPEG_QUALITY = 85


def _to_jpeg(image: Image.Image, size: int) -> ContentFile:
    resized = image if image.width <= size else image.resize((size, size), Image.LANCZOS)
    buffer = io.BytesIO()
    resized.save(buffer, format="JPEG", quality=JPEG_QUALITY, optimize=True)
    return ContentFile(buffer.getvalue(), name=f"{uuid.uuid4().hex}.jpg")


def render_avatar(upload: UploadedFile) -> tuple[ContentFile, ContentFile]:
    """Return (thumbnail, large) JPEG renditions, or raise ValidationError.

    The file content is decoded by Pillow; the extension and declared content type are
    not trusted.
    """
    if upload.size > MAX_AVATAR_BYTES:
        raise ValidationError("Profile photos must be 2 MB or smaller.", code="too_large")
    try:
        image = Image.open(upload)
        image_format = image.format
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ValidationError("Upload a valid JPEG, PNG or WebP image.", code="invalid") from exc
    if image_format not in ALLOWED_FORMATS:
        raise ValidationError("Upload a valid JPEG, PNG or WebP image.", code="format")

    image = ImageOps.exif_transpose(image)
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        background = Image.new("RGB", image.size, (255, 255, 255))
        background.paste(image, mask=image.getchannel("A"))
        image = background
    else:
        image = image.convert("RGB")

    side = min(image.size)
    square = ImageOps.fit(image, (side, side), Image.LANCZOS)
    return _to_jpeg(square, THUMB_SIZE), _to_jpeg(square, LARGE_SIZE)


def _delete_files(user: User) -> None:
    for field in (user.avatar, user.avatar_large):
        if field:
            field.storage.delete(field.name)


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
