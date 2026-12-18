from django.contrib import admin

from apps.tweets.models import Tweet


@admin.register(Tweet)
class TweetAdmin(admin.ModelAdmin):
    list_display = ("id", "author", "text", "created_at")
    search_fields = ("text", "author__username")
    list_select_related = ("author",)
