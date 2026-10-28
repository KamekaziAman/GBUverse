from rest_framework import serializers
from .models import Notification

class NotificationSerializer(serializers.ModelSerializer):
    sender_name = serializers.CharField(source='sender.profile.display_name', read_only=True)
    sender_avatar = serializers.CharField(source='sender.profile.avatar', read_only=True)

    class Meta:
        model = Notification
        fields = [
            'id', 'recipient', 'sender', 'sender_name', 'sender_avatar',
            'notification_type', 'title', 'message', 'link_url', 'is_read', 'created_at'
        ]
