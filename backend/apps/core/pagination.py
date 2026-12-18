from rest_framework.pagination import CursorPagination, PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Page-number pagination for bounded lists (followers, search, notifications)."""

    page_size = 20


class TimelineCursorPagination(CursorPagination):
    """Cursor pagination for newest-first feeds (timelines, notifications).

    The cursor encodes a position on `created_at`, so rows inserted at the top while the
    client scrolls don't shift later pages (offset pagination would repeat rows). DRF
    disambiguates rows sharing the same `created_at` with an offset inside the cursor;
    `-id` keeps the order of such ties deterministic.
    """

    page_size = 20
    ordering = ("-created_at", "-id")


class BookmarksCursorPagination(CursorPagination):
    """Bookmarks are listed by when they were saved, not when the tweet was posted."""

    page_size = 20
    ordering = ("-bookmarked_at", "-id")
