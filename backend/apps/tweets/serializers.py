from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.tweets.models import Tweet


class TweetSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)
    like_count = serializers.SerializerMethodField()
    liked_by_me = serializers.SerializerMethodField()
    bookmarked_by_me = serializers.SerializerMethodField()
    is_own = serializers.SerializerMethodField()
    image = serializers.SerializerMethodField()

    class Meta:
        model = Tweet
        fields = (
            "id",
            "text",
            "created_at",
            "author",
            "image",
            "like_count",
            "liked_by_me",
            "bookmarked_by_me",
            "is_own",
        )
        read_only_fields = ("id", "created_at")

    def get_like_count(self, obj: Tweet) -> int:
        return getattr(obj, "like_count", 0)

    def get_liked_by_me(self, obj: Tweet) -> bool:
        return bool(getattr(obj, "liked_by_me", False))

    def get_bookmarked_by_me(self, obj: Tweet) -> bool:
        return bool(getattr(obj, "bookmarked_by_me", False))

    def get_image(self, obj: Tweet) -> dict | None:
        if not obj.image:
            return None
        return {"url": obj.image.url, "width": obj.image_width, "height": obj.image_height}

    def get_is_own(self, obj: Tweet) -> bool:
        request = self.context.get("request")
        return bool(request and obj.author_id == request.user.id)


class TweetCreateSerializer(serializers.Serializer):
    """Raw input; `create_tweet` owns the rules (text-or-image, length, image pipeline)."""

    text = serializers.CharField(
        allow_blank=True, trim_whitespace=False, required=False, default=""
    )
    image = serializers.FileField(required=False, allow_empty_file=False)


class TweetSearchQuerySerializer(serializers.Serializer):
    q = serializers.CharField(max_length=100, trim_whitespace=True)
