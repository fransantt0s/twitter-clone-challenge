from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import TimelineCursorPagination
from apps.notifications.models import Notification
from apps.notifications.serializers import MarkReadSerializer, NotificationSerializer
from apps.notifications.services import mark_all_read, unread_count


class NotificationListView(ListAPIView):
    serializer_class = NotificationSerializer
    # Cursor, not page numbers: new notifications arrive at the top while you page down.
    pagination_class = TimelineCursorPagination

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user).select_related(
            "actor", "tweet"
        )


class UnreadCountView(APIView):
    def get(self, request: Request) -> Response:
        return Response({"count": unread_count(request.user)})


class MarkReadView(APIView):
    def post(self, request: Request) -> Response:
        params = MarkReadSerializer(data=request.data)
        params.is_valid(raise_exception=True)
        mark_all_read(request.user, up_to_id=params.validated_data.get("up_to_id"))
        return Response(status=status.HTTP_204_NO_CONTENT)
