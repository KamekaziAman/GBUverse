from django.db import models
from django.conf import settings

class ContentReport(models.Model):
    REPORT_TYPES = [
        ('post', 'Post'),
        ('comment', 'Comment'),
        ('community', 'Community'),
        ('user', 'User Profile'),
        ('resource', 'Library Resource'),
        ('marketplace', 'Marketplace Item'),
        ('message', 'Chat Message'),
    ]

    REASON_CHOICES = [
        ('spam', 'Spam or Misleading Content'),
        ('harassment', 'Harassment or Bullying'),
        ('copyright', 'Unauthorized Copyright Material'),
        ('offensive', 'Hate Speech or Offensive Language'),
        ('scam', 'Scam / Fraudulent Listing'),
        ('other', 'Other University Policy Violation'),
    ]

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reports_submitted')
    content_type = models.CharField(max_length=30, choices=REPORT_TYPES)
    target_id = models.IntegerField()
    reason = models.CharField(max_length=50, choices=REASON_CHOICES)
    details = models.TextField(blank=True)
    status = models.CharField(max_length=30, default='pending', choices=[('pending', 'Pending Review'), ('resolved', 'Action Taken'), ('dismissed', 'Dismissed')])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Report #{self.id} on {self.content_type} ({self.reason})"

class UserBlock(models.Model):
    blocker = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='blocked_users_set', on_delete=models.CASCADE)
    blocked = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='blocked_by_set', on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('blocker', 'blocked')
