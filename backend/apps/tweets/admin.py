from django.contrib import admin

from apps.tweets.models import Bookmark, Like, Tweet


@admin.register(Tweet)
class TweetAdmin(admin.ModelAdmin):
    list_display = ("id", "author", "text", "created_at")
    search_fields = ("text", "author__username")
    list_select_related = ("author",)


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "tweet", "created_at")
    list_select_related = ("user", "tweet")


@admin.register(Bookmark)
class BookmarkAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "tweet", "created_at")
    list_select_related = ("user", "tweet")
