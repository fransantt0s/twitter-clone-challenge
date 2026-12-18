"""Tweet image processing: validate, orient, scale down (no crop), encode as JPEG."""

from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile

from apps.core.images import encode_jpeg, load_image

MAX_TWEET_IMAGE_BYTES = 5 * 1024 * 1024  # camera photos are bigger than avatars
MAX_TWEET_IMAGE_SIDE = 1600


def render_tweet_image(upload: UploadedFile) -> tuple[ContentFile, int, int]:
    """Return (jpeg, width, height). The longest side is capped at 1600 px; no upscaling."""
    image = load_image(upload, max_bytes=MAX_TWEET_IMAGE_BYTES)
    image.thumbnail((MAX_TWEET_IMAGE_SIDE, MAX_TWEET_IMAGE_SIDE))  # keeps aspect ratio
    return encode_jpeg(image), image.width, image.height
