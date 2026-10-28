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
    summary = models.TextField()
    content = models.TextField()
    is_official = models.BooleanField(default=True)
    issued_by = models.CharField(max_length=150, default='Office of the Registrar')
    target_departments = models.CharField(max_length=150, default='All Departments')
    importance = models.CharField(max_length=20, default='normal', choices=[('high', 'High Priority'), ('normal', 'General Notice'), ('urgent', 'Urgent Alert')])
    pdf_attachment_url = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.category}] {self.title}"
