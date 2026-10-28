from django.db import models

class CampusLocation(models.Model):
    CATEGORY_CHOICES = [
        ('academic', 'Academic Block / School'),
        ('library', 'Central Library'),
        ('hostel', 'Student Hostels'),
        ('sports', 'Indoor Stadium & Grounds'),
        ('food', 'Cafeterias & Food Court'),
        ('admin', 'Administration & Vice Chancellor Office'),
        ('meditation', 'Mahatma Jyotiba Phule Dhyan Kendra'),
        ('health', 'Health Centre & Medical'),
        ('gate', 'Campus Gates & Security'),
    ]

    name = models.CharField(max_length=150)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='academic')
    description = models.TextField()
    image = models.TextField()
    coordinates = models.JSONField(default=dict) # e.g. {"x": 50, "y": 45} on campus map canvas
    facilities = models.JSONField(default=list, blank=True) # e.g. ["Wi-Fi", "Computer Labs", "Auditorium"]
    timings = models.CharField(max_length=100, default='8:00 AM - 8:00 PM')
    popular_for = models.CharField(max_length=200, blank=True)
    building_code = models.CharField(max_length=30, blank=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name
