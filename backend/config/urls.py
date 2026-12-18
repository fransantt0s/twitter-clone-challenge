from django.conf import settings
from django.conf.urls.static import static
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

# Serve uploaded media in development (DEBUG only; a no-op otherwise).
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
