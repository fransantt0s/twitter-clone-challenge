from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.notifications.models import Notification
from apps.notifications.serializers import NotificationSerializer
from apps.notifications.services import mark_all_read, unread_count


class NotificationListView(ListAPIView):
    serializer_class = NotificationSerializer
    pagination_class = StandardPagination

    def get_queryset(self):
        return Notification.objects.filter(recipient=self.request.user).select_related(
            "actor", "tweet"
        )


class UnreadCountView(APIView):
    def get(self, request: Request) -> Response:
        return Response({"count": unread_count(request.user)})


class MarkReadView(APIView):
    def post(self, request: Request) -> Response:
        mark_all_read(request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
