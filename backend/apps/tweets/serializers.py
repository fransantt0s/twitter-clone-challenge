from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.tweets.models import Tweet
from apps.tweets.services import clean_tweet_text


class TweetSerializer(serializers.ModelSerializer):
    author = UserSummarySerializer(read_only=True)
    like_count = serializers.SerializerMethodField()
    liked_by_me = serializers.SerializerMethodField()
    is_own = serializers.SerializerMethodField()

    class Meta:
        model = Tweet
        fields = ("id", "text", "created_at", "author", "like_count", "liked_by_me", "is_own")
        read_only_fields = ("id", "created_at")

    def get_like_count(self, obj: Tweet) -> int:
        return getattr(obj, "like_count", 0)

    def get_liked_by_me(self, obj: Tweet) -> bool:
        return bool(getattr(obj, "liked_by_me", False))

    def get_is_own(self, obj: Tweet) -> bool:
        request = self.context.get("request")
        return bool(request and obj.author_id == request.user.id)


class TweetCreateSerializer(serializers.Serializer):
    # trim_whitespace=False so blank/whitespace input reaches our own validation message.
    text = serializers.CharField(allow_blank=True, trim_whitespace=False)

    def validate_text(self, value: str) -> str:
        try:
            return clean_tweet_text(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
