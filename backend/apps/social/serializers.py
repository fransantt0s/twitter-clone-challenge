from rest_framework import serializers

from apps.accounts.models import User
from apps.accounts.serializers import AvatarUrlsMixin


class UserListSerializer(AvatarUrlsMixin, serializers.ModelSerializer):
    """A user row in followers/following/search lists. Needs `annotate_relationship`."""

    is_following = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = ("username", "display_name", "bio", "is_following", *AvatarUrlsMixin.AVATAR_FIELDS)


class ProfileSerializer(AvatarUrlsMixin, serializers.ModelSerializer):
    """Public profile. Needs `annotate_profile_counts`."""

    follower_count = serializers.IntegerField(read_only=True)
    following_count = serializers.IntegerField(read_only=True)
    tweet_count = serializers.IntegerField(read_only=True)
    is_following = serializers.BooleanField(read_only=True)
    is_me = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "username",
            "display_name",
            "bio",
            "date_joined",
            "follower_count",
            "following_count",
            "tweet_count",
            "is_following",
            "is_me",
            *AvatarUrlsMixin.AVATAR_FIELDS,
        )

    def get_is_me(self, obj: User) -> bool:
        return obj.pk == self.context["request"].user.pk


class SearchQuerySerializer(serializers.Serializer):
    q = serializers.CharField(max_length=50, trim_whitespace=True)
