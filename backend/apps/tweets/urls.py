from django.urls import path

from apps.tweets import views

urlpatterns = [
    path("timeline/", views.TimelineView.as_view(), name="timeline"),
    path("users/<str:username>/tweets/", views.UserTweetsView.as_view(), name="user-tweets"),
    path("tweets/", views.TweetCreateView.as_view(), name="tweet-create"),
    path("tweets/search/", views.TweetSearchView.as_view(), name="tweet-search"),
    path("tweets/<int:pk>/", views.TweetDetailView.as_view(), name="tweet-detail"),
    path("tweets/<int:pk>/like/", views.TweetLikeView.as_view(), name="tweet-like"),
    path("tweets/<int:pk>/bookmark/", views.TweetBookmarkView.as_view(), name="tweet-bookmark"),
    path("bookmarks/", views.BookmarksView.as_view(), name="bookmarks"),
]
