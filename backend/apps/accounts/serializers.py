from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.accounts.models import User
from apps.accounts.validators import validate_username


class AvatarUrlsMixin(serializers.Serializer):
    """`avatar_url` (96 px) and `avatar_large_url` (800 px), or null when there's no photo.

    Relative `/media/...` URLs: the SPA reaches them through the same origin as the API.
    """

    avatar_url = serializers.SerializerMethodField()
    avatar_large_url = serializers.SerializerMethodField()

    AVATAR_FIELDS = ("avatar_url", "avatar_large_url")

    def get_avatar_url(self, obj: User) -> str | None:
        return obj.avatar.url if obj.avatar else None

    def get_avatar_large_url(self, obj: User) -> str | None:
        return obj.avatar_large.url if obj.avatar_large else None


class UserSummarySerializer(AvatarUrlsMixin, serializers.ModelSerializer):
    """Minimal public identity, embedded in tweets and notifications."""

    class Meta:
        model = User
        fields = ("username", "display_name", *AvatarUrlsMixin.AVATAR_FIELDS)


class MeSerializer(AvatarUrlsMixin, serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("username", "email", "display_name", "bio", *AvatarUrlsMixin.AVATAR_FIELDS)
        read_only_fields = ("username", "email")


class AvatarUploadSerializer(serializers.Serializer):
    avatar = serializers.ImageField(allow_empty_file=False)


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    username = serializers.CharField(max_length=15)
    display_name = serializers.CharField(max_length=50)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value: str) -> str:
        value = value.lower()
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_username(self, value: str) -> str:
        try:
            validate_username(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate(self, attrs: dict) -> dict:
        candidate = User(
            email=attrs["email"], username=attrs["username"], display_name=attrs["display_name"]
        )
        try:
            password_validation.validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc
        return attrs


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False)
