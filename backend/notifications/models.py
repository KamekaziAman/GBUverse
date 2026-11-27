from django.db import models
from django.conf import settings

class Notification(models.Model):
    TYPE_CHOICES = [
        ('like', 'Post Like'),
        ('comment', 'Comment'),
        ('follow', 'Follower'),
        ('notice', 'University Notice'),
        ('event', 'Campus Event'),
        ('club', 'Club Announcement'),
        ('community', 'Community Activity'),
        ('library', 'Library Resource'),
        ('message', 'Direct / Group Message'),
    ]

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    sender = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='sent_notifications')
    notification_type = models.CharField(max_length=30, choices=TYPE_CHOICES, default='like')
    title = models.CharField(max_length=255)
    message = models.TextField()
    link_url = models.CharField(max_length=255, blank=True, default='')
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.notification_type}: {self.title} for {self.recipient.username}"
