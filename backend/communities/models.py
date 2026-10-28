from django.db import models
from django.conf import settings

class Community(models.Model):
    CATEGORY_CHOICES = [
        ('tech', 'Technology & Coding'),
        ('academic', 'Academic & Departments'),
        ('career', 'Placements & Internships'),
        ('gaming', 'Gaming & Esports'),
        ('sports', 'Sports & Fitness'),
        ('hostel', 'Hostel Life'),
        ('help', 'Lost & Found / Student Support'),
        ('general', 'General Discussion'),
    ]

    name = models.CharField(max_length=150, unique=True)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='general')
    icon = models.CharField(max_length=50, default='Code')
    color = models.CharField(max_length=30, default='blue')
    banner_image = models.TextField(blank=True, default='')
    creator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name='created_communities')
    members_count = models.PositiveIntegerField(default=1)
    is_verified = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = 'Communities'
        ordering = ['-members_count']

    def __str__(self):
        return self.name

class CommunityMember(models.Model):
    community = models.ForeignKey(Community, related_name='memberships', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='community_memberships', on_delete=models.CASCADE)
    role = models.CharField(max_length=20, default='member', choices=[('member', 'Member'), ('moderator', 'Moderator'), ('admin', 'Admin')])
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('community', 'user')

    def __str__(self):
        return f"{self.user.username} in {self.community.name}"
