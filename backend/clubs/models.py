from django.db import models
from django.conf import settings

class Club(models.Model):
    CATEGORY_CHOICES = [
        ('technical', 'Technical Society'),
        ('cultural', 'Cultural Society'),
        ('sports', 'Sports Association'),
        ('social', 'Social & Community Service'),
        ('literary', 'Literary & Debating'),
    ]

    name = models.CharField(max_length=150, unique=True)
    code = models.CharField(max_length=30, unique=True)
    tagline = models.CharField(max_length=255)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='technical')
    logo = models.TextField()
    banner = models.TextField(blank=True, default='')
    about = models.TextField()
    
    faculty_coordinator = models.CharField(max_length=150)
    faculty_designation = models.CharField(max_length=150, default='Associate Professor, SOICT')
    student_head = models.CharField(max_length=150)
    student_deputy = models.CharField(max_length=150, blank=True)
    
    is_recruiting = models.BooleanField(default=True)
    recruitment_info = models.TextField(blank=True, default='Recruiting 1st, 2nd, and 3rd year students across Web, AI/ML, Design, and Logistics wings.')
    recruitment_deadline = models.CharField(max_length=100, blank=True, default='OCT 20, 2026')
    
    members_count = models.PositiveIntegerField(default=120)
    established_year = models.IntegerField(default=2012)
    is_official = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} (Official Club)"

class ClubProject(models.Model):
    club = models.ForeignKey(Club, related_name='projects', on_delete=models.CASCADE)
    title = models.CharField(max_length=200)
    description = models.TextField()
    image = models.TextField(blank=True)
    link = models.CharField(max_length=500, blank=True)
    tags = models.JSONField(default=list)

    def __str__(self):
        return f"{self.club.name} - {self.title}"

class ClubAnnouncement(models.Model):
    club = models.ForeignKey(Club, related_name='announcements', on_delete=models.CASCADE)
    title = models.CharField(max_length=200)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.club.name}] {self.title}"
