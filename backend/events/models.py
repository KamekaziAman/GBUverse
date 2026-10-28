from django.db import models
from django.conf import settings
import uuid

class Event(models.Model):
    CATEGORY_CHOICES = [
        ('hackathon', 'Hackathon'),
        ('workshop', 'Workshop'),
        ('cultural', 'Cultural Fest'),
        ('seminar', 'Seminar & Tech Talk'),
        ('competition', 'Competition'),
        ('sports', 'Sports & Tournaments'),
    ]

    title = models.CharField(max_length=255)
    slug = models.SlugField(unique=True)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='hackathon')
    short_desc = models.CharField(max_length=255) # e.g. "24H Build • Innovate • Collaborate"
    description = models.TextField()
    banner_image = models.TextField()
    date_badge = models.CharField(max_length=30) # e.g. "OCT 12"
    start_date = models.DateTimeField()
    end_date = models.DateTimeField(blank=True, null=True)
    location = models.CharField(max_length=200) # e.g. "Academic Block"
    organizer = models.CharField(max_length=150) # e.g. "GBU Coding Club"
    organizer_club = models.ForeignKey('clubs.Club', null=True, blank=True, on_delete=models.SET_NULL, related_name='events')
    max_spots = models.IntegerField(default=500)
    attendees_count = models.IntegerField(default=0)
    registration_open = models.BooleanField(default=True)
    is_featured_campus = models.BooleanField(default=True) # Shows on top horizontal scroll in home
    tags = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['start_date']

    def __str__(self):
        return f"{self.title} ({self.date_badge})"

class EventRegistration(models.Model):
    event = models.ForeignKey(Event, related_name='registrations', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='event_registrations', on_delete=models.CASCADE)
    registered_at = models.DateTimeField(auto_now_add=True)
    ticket_code = models.CharField(max_length=50, unique=True, default=uuid.uuid4)

    class Meta:
        unique_together = ('event', 'user')

    def __str__(self):
        return f"{self.user.username} registered for {self.event.title}"
