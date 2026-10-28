from rest_framework import status, views, permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import Notification
from .serializers import NotificationSerializer
from accounts.models import User

class NotificationListView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        if not user:
            return Response([])

        notifications = Notification.objects.filter(recipient=user)
        unread_count = notifications.filter(is_read=False).count()
        serializer = NotificationSerializer(notifications[:25], many=True)
        return Response({
            'unread_count': unread_count,
            'notifications': serializer.data
        })

    def patch(self, request):
        # Mark all as read
        user = request.user if request.user.is_authenticated else (
            User.objects.filter(email='jane.cooper@student.gbu.ac.in').first() or User.objects.first()
        )
        if user:
            Notification.objects.filter(recipient=user, is_read=False).update(is_read=True)
        return Response({'message': 'All notifications marked as read', 'unread_count': 0})

class MarkSingleNotificationReadView(views.APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk)
        notification.is_read = True
        notification.save()
        return Response({'message': 'Marked as read', 'id': notification.id})
