from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.notifications.models import Notification
from apps.tweets.models import Tweet


class NotificationTweetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tweet
        fields = ("id", "text")


class MarkReadSerializer(serializers.Serializer):
    up_to_id = serializers.IntegerField(required=False, min_value=1)


class NotificationSerializer(serializers.ModelSerializer):
    actor = UserSummarySerializer(read_only=True)
    tweet = NotificationTweetSerializer(read_only=True)
    read = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ("id", "verb", "actor", "tweet", "created_at", "read")

    def get_read(self, obj: Notification) -> bool:
        return obj.read_at is not None
