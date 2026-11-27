from django.db import models


class Notice(models.Model):
    CATEGORY_CHOICES = [
        ('examination', 'Examination Cell'),
        ('library', 'Central Library'),
        ('hostel', 'Hostel Administration'),
        ('academic', 'Academic Affairs'),
        ('scholarship', 'Scholarship & Financial Aid'),
        ('admissions', 'Admissions Office'),
        ('clubs', 'Clubs & Cultural'),
        ('general', 'General Administration'),
    ]

    title = models.CharField(max_length=255)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='general')
    summary = models.TextField(blank=True, default='')
    content = models.TextField(blank=True, default='')
    is_official = models.BooleanField(default=True)
    issued_by = models.CharField(max_length=150, default='Gautam Buddha University')
    target_departments = models.CharField(max_length=150, default='All Departments')
    importance = models.CharField(
        max_length=20,
        default='normal',
        choices=[('high', 'High Priority'), ('normal', 'General Notice'), ('urgent', 'Urgent Alert')],
    )
    pdf_attachment_url = models.TextField(blank=True, null=True)
    published_date = models.DateField(null=True, blank=True, db_index=True)
    published_date_text = models.CharField(max_length=50, blank=True, default='')
    source_url = models.URLField(max_length=500, blank=True, default='')
    external_key = models.CharField(max_length=64, blank=True, default='', db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-published_date', '-created_at']

    def __str__(self):
        return f"[{self.category}] {self.title}"


class NoticeSyncState(models.Model):
    source_url = models.URLField(max_length=500, default='https://www.gbu.ac.in/page/notices')
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_status = models.CharField(
        max_length=20,
        default='pending',
        choices=[('pending', 'Pending'), ('success', 'Success'), ('error', 'Error')],
    )
    last_error = models.TextField(blank=True, default='')
    total_notices = models.IntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"NoticeSyncState({self.last_status}, count={self.total_notices})"
