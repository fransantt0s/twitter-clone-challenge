from django.shortcuts import get_object_or_404
from rest_framework.generics import ListAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.core.pagination import StandardPagination
from apps.social.serializers import ProfileSerializer, SearchQuerySerializer, UserListSerializer
from apps.social.services import (
    annotate_profile_counts,
    follow_user,
    follower_count,
    followers_of,
    following_of,
    search_users,
    suggested_users,
    unfollow_user,
)


def get_user_or_404(username: str) -> User:
    return get_object_or_404(User, username__iexact=username)


class ProfileView(APIView):
    def get(self, request: Request, username: str) -> Response:
        queryset = annotate_profile_counts(User.objects.all(), viewer=request.user)
        profile = get_object_or_404(queryset, username__iexact=username)
        return Response(ProfileSerializer(profile, context={"request": request}).data)


class FollowView(APIView):
    def post(self, request: Request, username: str) -> Response:
        target = get_user_or_404(username)
        follow_user(follower=request.user, target=target)
        return Response({"is_following": True, "follower_count": follower_count(target)})

    def delete(self, request: Request, username: str) -> Response:
        target = get_user_or_404(username)
        unfollow_user(follower=request.user, target=target)
        return Response({"is_following": False, "follower_count": follower_count(target)})


class FollowersView(ListAPIView):
    serializer_class = UserListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        return followers_of(get_user_or_404(self.kwargs["username"]), viewer=self.request.user)


class FollowingView(ListAPIView):
    serializer_class = UserListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        return following_of(get_user_or_404(self.kwargs["username"]), viewer=self.request.user)


class UserSearchView(ListAPIView):
    serializer_class = UserListSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        params = SearchQuerySerializer(data=self.request.query_params)
        params.is_valid(raise_exception=True)
        return search_users(viewer=self.request.user, query=params.validated_data["q"])


class SuggestionsView(APIView):
    def get(self, request: Request) -> Response:
        users = suggested_users(viewer=request.user)
        return Response(UserListSerializer(users, many=True).data)
