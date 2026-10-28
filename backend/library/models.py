from django.db import models
from django.conf import settings

class AcademicResource(models.Model):
    RESOURCE_TYPES = [
        ('notes', 'Lecture Notes'),
        ('ebook', 'E-Book / Reference'),
        ('pyq', 'Previous Year Questions (PYQ)'),
        ('lab', 'Lab Manual / Code'),
        ('assignment', 'Solved Assignment'),
        ('study_material', 'Study Guide / Cheat Sheet'),
    ]

    title = models.CharField(max_length=255)
    resource_type = models.CharField(max_length=50, choices=RESOURCE_TYPES, default='notes')
    department = models.CharField(max_length=150, default='Computer Science & Engineering')
    course = models.CharField(max_length=100, default='B.Tech CSE')
    year_semester = models.CharField(max_length=50, default='3rd Year (Sem 5)')
    subject = models.CharField(max_length=150, default='Design & Analysis of Algorithms')
    subject_code = models.CharField(max_length=30, default='CS-301')
    description = models.TextField()
    file_url = models.TextField()
    file_size = models.CharField(max_length=30, default='3.8 MB')
    file_format = models.CharField(max_length=10, default='PDF')
    
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='uploaded_resources')
    downloads_count = models.PositiveIntegerField(default=128)
    upvotes_count = models.PositiveIntegerField(default=45)
    bookmarks_count = models.PositiveIntegerField(default=19)
    is_verified = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-downloads_count', '-created_at']

    def __str__(self):
        return f"{self.title} ({self.subject_code})"

class ResourceBookmark(models.Model):
    resource = models.ForeignKey(AcademicResource, related_name='bookmarks', on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name='bookmarked_resources', on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('resource', 'user')
