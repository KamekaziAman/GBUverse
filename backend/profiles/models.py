from django.db import models
from django.conf import settings

class Profile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile')
    display_name = models.CharField(max_length=120, verbose_name="Full Name")
    roll_number = models.CharField(max_length=50, blank=True, default='')
    department = models.CharField(max_length=150, default='Computer Science & Engineering')
    school = models.CharField(max_length=150, blank=True, default='School of ICT')
    course = models.CharField(max_length=100, default='B.Tech')
    branch = models.CharField(max_length=50, blank=True, default='', verbose_name="Branch (e.g. CSE, IT)")
    specialization = models.CharField(max_length=150, blank=True, default='')
    academic_year = models.CharField(max_length=30, blank=True, default='3rd Year')
    batch = models.CharField(max_length=30, default='2023–2027')
    avatar = models.TextField(blank=True, default='')
    cover_image = models.TextField(blank=True, default='')
    bio = models.TextField(blank=True, default='')
    wallet_or_uid = models.CharField(max_length=100, blank=True, default='')
    skills = models.JSONField(default=list, blank=True)
    interests = models.JSONField(default=list, blank=True)
    badges = models.JSONField(default=list, blank=True)
    posts_count = models.IntegerField(default=0)
    followers_count = models.IntegerField(default=0)
    following_count = models.IntegerField(default=0)
    is_verified = models.BooleanField(default=True)
    is_onboarded = models.BooleanField(default=False)
    saved_timetable_school = models.CharField(max_length=40, blank=True, default='')
    saved_timetable_dept = models.CharField(max_length=40, blank=True, default='')
    saved_timetable_programme = models.CharField(max_length=64, blank=True, default='')
    saved_timetable_section_id = models.CharField(max_length=40, blank=True, default='')
    saved_timetable_section_label = models.CharField(max_length=120, blank=True, default='')
    timetable_reminders_enabled = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.display_name} ({self.roll_number}) - {self.department} • {self.course}"

    def save(self, *args, **kwargs):
        if not self.roll_number and hasattr(self.user, 'roll_number'):
            self.roll_number = self.user.roll_number or ''
        if not self.wallet_or_uid:
            self.wallet_or_uid = self.roll_number
        super().save(*args, **kwargs)

class Follow(models.Model):
    follower = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='following_set', on_delete=models.CASCADE)
    following = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='followers_set', on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('follower', 'following')

    def __str__(self):
        return f"{self.follower.username} follows {self.following.username}"
