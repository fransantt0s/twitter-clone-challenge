from django.core.exceptions import ValidationError as DjangoValidationError
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.parsers import JSONParser, MultiPartParser
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.core.pagination import BookmarksCursorPagination, TimelineCursorPagination
from apps.tweets.models import Tweet
from apps.tweets.serializers import (
    TweetCreateSerializer,
    TweetSearchQuerySerializer,
    TweetSerializer,
)
from apps.tweets.services import (
    bookmark_tweet,
    bookmarked_tweets,
    create_tweet,
    delete_tweet,
    home_timeline,
    like_summary,
    like_tweet,
    search_tweets,
    unbookmark_tweet,
    unlike_tweet,
    user_tweets,
    with_engagement,
)


class TweetCreateView(APIView):
    # JSON for text-only tweets, multipart when an image is attached.
    parser_classes = [JSONParser, MultiPartParser]

    def post(self, request: Request) -> Response:
        serializer = TweetCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            tweet = create_tweet(
                author=request.user,
                text=serializer.validated_data["text"],
                image=serializer.validated_data.get("image"),
            )
        except DjangoValidationError as exc:
            raise ValidationError(exc.message_dict) from exc
        return Response(
            TweetSerializer(tweet, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class TweetDetailView(APIView):
    def get(self, request: Request, pk: int) -> Response:
        tweet = get_object_or_404(with_engagement(Tweet.objects.all(), request.user), pk=pk)
        return Response(TweetSerializer(tweet, context={"request": request}).data)

    def delete(self, request: Request, pk: int) -> Response:
        tweet = get_object_or_404(Tweet, pk=pk)
        delete_tweet(user=request.user, tweet=tweet)
        return Response(status=status.HTTP_204_NO_CONTENT)


class TweetLikeView(APIView):
    def post(self, request: Request, pk: int) -> Response:
        tweet = get_object_or_404(Tweet, pk=pk)
        like_tweet(user=request.user, tweet=tweet)
        return Response(like_summary(user=request.user, tweet=tweet))

    def delete(self, request: Request, pk: int) -> Response:
        tweet = get_object_or_404(Tweet, pk=pk)
        unlike_tweet(user=request.user, tweet=tweet)
        return Response(like_summary(user=request.user, tweet=tweet))


class TimelineView(ListAPIView):
    serializer_class = TweetSerializer
    pagination_class = TimelineCursorPagination

    def get_queryset(self):
        return home_timeline(self.request.user)


class UserTweetsView(ListAPIView):
    serializer_class = TweetSerializer
    pagination_class = TimelineCursorPagination

    def get_queryset(self):
        author = get_object_or_404(User, username__iexact=self.kwargs["username"])
        return user_tweets(author, viewer=self.request.user)


class TweetBookmarkView(APIView):
    def post(self, request: Request, pk: int) -> Response:
        bookmark_tweet(user=request.user, tweet=get_object_or_404(Tweet, pk=pk))
        return Response({"bookmarked_by_me": True})

    def delete(self, request: Request, pk: int) -> Response:
        unbookmark_tweet(user=request.user, tweet=get_object_or_404(Tweet, pk=pk))
        return Response({"bookmarked_by_me": False})


class BookmarksView(ListAPIView):
    serializer_class = TweetSerializer
    pagination_class = BookmarksCursorPagination

    def get_queryset(self):
        return bookmarked_tweets(self.request.user)


class TweetSearchView(ListAPIView):
    serializer_class = TweetSerializer
    pagination_class = TimelineCursorPagination

    def get_queryset(self):
        params = TweetSearchQuerySerializer(data=self.request.query_params)
        params.is_valid(raise_exception=True)
        return search_tweets(viewer=self.request.user, query=params.validated_data["q"])
