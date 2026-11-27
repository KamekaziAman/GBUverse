from rest_framework import views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Notification
from .serializers import NotificationSerializer
from events.services import dispatch_due_event_reminders


class NotificationListView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        dispatch_due_event_reminders(request.user)
        notifications = Notification.objects.filter(recipient=request.user).exclude(notification_type='message')
        unread_count = notifications.filter(is_read=False).count()
        serializer = NotificationSerializer(notifications[:25], many=True)
        return Response({
            'unread_count': unread_count,
            'notifications': serializer.data
        })

    def patch(self, request):
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({'message': 'All notifications marked as read', 'unread_count': 0})


class MarkSingleNotificationReadView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk, recipient=request.user)
        notification.is_read = True
        notification.save(update_fields=['is_read'])
        return Response({'message': 'Marked as read', 'id': notification.id})
