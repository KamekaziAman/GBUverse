from django.conf import settings
from django.db import models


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

    PRIVACY_CHOICES = [
        ('public', 'Public'),
        ('private', 'Private'),
    ]

    name = models.CharField(max_length=150, unique=True)
    slug = models.SlugField(unique=True)
    description = models.TextField()
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='general')
    icon = models.CharField(max_length=50, default='Code')
    color = models.CharField(max_length=30, default='blue')
    profile_image = models.TextField(blank=True, default='')
    banner_image = models.TextField(blank=True, default='')
    tags = models.JSONField(default=list, blank=True)
    rules = models.JSONField(default=list, blank=True)
    privacy = models.CharField(max_length=20, choices=PRIVACY_CHOICES, default='public')
    creator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name='created_communities',
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='owned_communities',
    )
    members_count = models.PositiveIntegerField(default=1)
    is_verified = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = 'Communities'
        ordering = ['-members_count', '-created_at']

    def __str__(self):
        return self.name


class CommunityMember(models.Model):
    ROLE_CHOICES = [
        ('owner', 'Owner'),
        ('admin', 'Admin'),
        ('moderator', 'Moderator'),
        ('member', 'Member'),
    ]

    STATUS_CHOICES = [
        ('active', 'Active'),
        ('pending', 'Pending Approval'),
        ('banned', 'Banned'),
    ]

    community = models.ForeignKey(Community, related_name='memberships', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='community_memberships', on_delete=models.CASCADE)
    role = models.CharField(max_length=20, default='member', choices=ROLE_CHOICES)
    status = models.CharField(max_length=20, default='active', choices=STATUS_CHOICES)
    is_muted = models.BooleanField(default=False)
    joined_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('community', 'user')

    def __str__(self):
        return f"{self.user.username} in {self.community.name} ({self.role}, {self.status})"


class CommunityInvite(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('accepted', 'Accepted'),
        ('declined', 'Declined'),
    ]

    community = models.ForeignKey(Community, related_name='invites', on_delete=models.CASCADE)
    inviter = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='sent_community_invites', on_delete=models.CASCADE)
    invitee = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='received_community_invites', on_delete=models.CASCADE)
    status = models.CharField(max_length=20, default='pending', choices=STATUS_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('community', 'invitee')
        ordering = ['-created_at']

    def __str__(self):
        return f"Invite {self.invitee.username} -> {self.community.name} ({self.status})"


class CommunityModerationLog(models.Model):
    community = models.ForeignKey(Community, related_name='moderation_logs', on_delete=models.CASCADE)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.SET_NULL, related_name='community_mod_actions')
    action = models.CharField(max_length=60)
    target_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='community_mod_targets',
    )
    target_post_id = models.IntegerField(null=True, blank=True)
    details = models.TextField(blank=True, default='')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.community.name}] {self.action}"
