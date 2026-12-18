"""Shared image pipeline for user uploads (profile photos, tweet images).

The bytes are decoded by Pillow: file names and declared content types are never trusted.
"""

import io
import uuid

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
JPEG_QUALITY = 85
INVALID_IMAGE = "Upload a valid JPEG, PNG or WebP image."


def load_image(upload: UploadedFile, *, max_bytes: int) -> Image.Image:
    """Validate and normalise an upload: size, real format, EXIF orientation, RGB on white."""
    if upload.size > max_bytes:
        megabytes = max_bytes // (1024 * 1024)
        raise ValidationError(f"Images must be {megabytes} MB or smaller.", code="too_large")
    try:
        image = Image.open(upload)
        image_format = image.format
        image.load()
    except (UnidentifiedImageError, OSError) as exc:
        raise ValidationError(INVALID_IMAGE, code="invalid") from exc
    if image_format not in ALLOWED_FORMATS:
        raise ValidationError(INVALID_IMAGE, code="format")

    image = ImageOps.exif_transpose(image)
    if image.mode in ("RGBA", "LA", "P"):
        image = image.convert("RGBA")
        background = Image.new("RGB", image.size, (255, 255, 255))
        background.paste(image, mask=image.getchannel("A"))
        return background
    return image.convert("RGB")


def encode_jpeg(image: Image.Image) -> ContentFile:
    """JPEG bytes under a random name (cache-busting, no user-controlled paths)."""
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", quality=JPEG_QUALITY, optimize=True)
    return ContentFile(buffer.getvalue(), name=f"{uuid.uuid4().hex}.jpg")


def delete_stored(*files) -> None:
    """Delete stored files (FieldFile-likes), ignoring empty ones."""
    for field in files:
        if field:
            field.storage.delete(field.name)
