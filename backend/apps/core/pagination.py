from rest_framework.pagination import CursorPagination, PageNumberPagination


class StandardPagination(PageNumberPagination):
    """Page-number pagination for bounded lists (followers, search, notifications)."""

    page_size = 20


class TimelineCursorPagination(CursorPagination):
    """Cursor pagination for feeds: stable while new tweets are being inserted at the top.

    `-id` breaks ties between tweets created in the same instant so pages never
    overlap or skip rows.
    """

    page_size = 20
    ordering = ("-created_at", "-id")
