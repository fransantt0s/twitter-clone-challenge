from django.contrib import admin

from apps.notifications.models import Notification


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ("id", "recipient", "actor", "verb", "tweet", "read_at", "created_at")
    list_filter = ("verb",)
    list_select_related = ("recipient", "actor")
