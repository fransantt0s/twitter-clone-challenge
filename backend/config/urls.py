from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("apps.core.urls")),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/", include("apps.tweets.urls")),
    path("api/users/", include("apps.social.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
]
