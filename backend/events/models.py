from django.conf import settings
from django.db import models
from django.utils import timezone
from zoneinfo import ZoneInfo
import uuid

IST = ZoneInfo('Asia/Kolkata')


def format_date_badge(dt):
    if not dt:
        return ''
    local_dt = timezone.localtime(dt, IST) if timezone.is_aware(dt) else dt
    return local_dt.strftime('%b %d').upper()


class Event(models.Model):
    CATEGORY_CHOICES = [
        ('hackathon', 'Hackathon'),
        ('workshop', 'Workshop'),
        ('cultural', 'Cultural Fest'),
        ('sports', 'Sports & Tournaments'),
        ('competition', 'Competition'),
        ('seminar', 'Seminar & Tech Talk'),
    ]

    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=280, unique=True)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='hackathon')
    short_desc = models.CharField(max_length=255)
    description = models.TextField()
    banner_image = models.TextField(blank=True, default='')
    date_badge = models.CharField(max_length=30, blank=True, default='')
    start_date = models.DateTimeField()
    end_date = models.DateTimeField(blank=True, null=True)
    registration_deadline = models.DateTimeField(blank=True, null=True)
    location = models.CharField(max_length=200)
    organizer = models.CharField(max_length=150)
    contact_email = models.EmailField(blank=True, default='')
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='organized_events',
    )
    max_spots = models.PositiveIntegerField(blank=True, null=True, default=500)
    attendees_count = models.PositiveIntegerField(default=0)
    registration_open = models.BooleanField(default=True)
    is_featured_campus = models.BooleanField(default=True)
    tags = models.JSONField(default=list, blank=True)
    highlights = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['start_date']

    def save(self, *args, **kwargs):
        if self.start_date and not self.date_badge:
            self.date_badge = format_date_badge(self.start_date)
        super().save(*args, **kwargs)

    @property
    def is_past(self):
        reference_dt = self.end_date or self.start_date
        return bool(reference_dt and reference_dt < timezone.now())

    @property
    def is_full(self):
        return bool(self.max_spots and self.max_spots > 0 and self.attendees_count >= self.max_spots)

    @property
    def spots_remaining(self):
        if not self.max_spots or self.max_spots <= 0:
            return None
        return max(0, self.max_spots - self.attendees_count)

    def __str__(self):
        return f"{self.title} ({self.date_badge})"


class EventRegistration(models.Model):
    STATUS_REGISTERED = 'registered'
    STATUS_CHECKED_IN = 'checked_in'
    STATUS_CHOICES = [
        (STATUS_REGISTERED, 'Registered'),
        (STATUS_CHECKED_IN, 'Checked In'),
    ]

    event = models.ForeignKey(Event, related_name='registrations', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='event_registrations', on_delete=models.CASCADE)
    registered_at = models.DateTimeField(auto_now_add=True)
    ticket_code = models.CharField(max_length=50, unique=True, default=uuid.uuid4)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_REGISTERED)
    checked_in_at = models.DateTimeField(blank=True, null=True)
    checked_in_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='checked_in_event_passes',
    )
    note = models.CharField(max_length=255, blank=True, default='')

    class Meta:
        unique_together = ('event', 'user')
        ordering = ['-registered_at']

    def build_qr_payload(self):
        return f"GBUVERSE-PASS|{self.ticket_code}|{self.event_id}|{self.user.username}"

    def __str__(self):
        return f"{self.user.username} registered for {self.event.title}"


class EventReminder(models.Model):
    event = models.ForeignKey(Event, related_name='reminders', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='event_reminders', on_delete=models.CASCADE)
    remind_before_minutes = models.PositiveIntegerField(default=1440)
    is_active = models.BooleanField(default=True)
    notified_at = models.DateTimeField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('event', 'user')
        ordering = ['event__start_date']

    def __str__(self):
        return f"Reminder ({self.remind_before_minutes}m) for {self.user.username} -> {self.event.title}"
