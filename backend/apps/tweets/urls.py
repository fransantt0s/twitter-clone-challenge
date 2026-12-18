from django.urls import path

from apps.tweets import views

urlpatterns = [
    path("tweets/", views.TweetCreateView.as_view(), name="tweet-create"),
    path("tweets/<int:pk>/", views.TweetDetailView.as_view(), name="tweet-detail"),
    path("tweets/<int:pk>/like/", views.TweetLikeView.as_view(), name="tweet-like"),
]
