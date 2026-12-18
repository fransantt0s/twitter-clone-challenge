from django.urls import path

from apps.social import views

urlpatterns = [
    path("", views.UserSearchView.as_view(), name="user-search"),
    # Must precede "<username>/": "suggestions" is a reserved username.
    path("suggestions/", views.SuggestionsView.as_view(), name="user-suggestions"),
    path("<str:username>/", views.ProfileView.as_view(), name="user-profile"),
    path("<str:username>/follow/", views.FollowView.as_view(), name="user-follow"),
    path("<str:username>/followers/", views.FollowersView.as_view(), name="user-followers"),
    path("<str:username>/following/", views.FollowingView.as_view(), name="user-following"),
]
