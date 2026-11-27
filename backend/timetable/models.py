from django.db import models


class TimetableSyncMeta(models.Model):
    key = models.CharField(max_length=64, unique=True, default='catalog')
    source_url = models.URLField(max_length=500, default='https://mygbu.in/schd/')
    term_label = models.CharField(max_length=120, blank=True, default='')
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_status = models.CharField(
        max_length=20,
        choices=[('ok', 'OK'), ('error', 'Error'), ('pending', 'Pending')],
        default='pending',
    )
    last_error = models.TextField(blank=True, default='')

    def __str__(self):
        return f"TimetableSyncMeta({self.key}: {self.last_status})"


class TimetableSchool(models.Model):
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=160, blank=True, default='')
    term_label = models.CharField(max_length=120, blank=True, default='')
    last_synced_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return self.code


class TimetableBranch(models.Model):
    school = models.ForeignKey(TimetableSchool, on_delete=models.CASCADE, related_name='branches')
    code = models.CharField(max_length=40)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('school', 'code')
        ordering = ['code']

    def __str__(self):
        return f"{self.school.code} - {self.code}"


class TimetableProgramme(models.Model):
    branch = models.ForeignKey(TimetableBranch, on_delete=models.CASCADE, related_name='programmes')
    code = models.CharField(max_length=64)
    name = models.CharField(max_length=160, blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('branch', 'code')
        ordering = ['code']

    def __str__(self):
        return f"{self.branch} / {self.code}"


class TimetableSection(models.Model):
    programme = models.ForeignKey(TimetableProgramme, on_delete=models.CASCADE, related_name='sections')
    section_id = models.CharField(max_length=40, db_index=True)
    code = models.CharField(max_length=80)
    semester_label = models.CharField(max_length=40, blank=True, default='')
    batch_group = models.CharField(max_length=40, blank=True, default='')
    display_title = models.CharField(max_length=200, blank=True, default='')
    term_label = models.CharField(max_length=120, blank=True, default='')
    source_url = models.URLField(max_length=500, blank=True, default='')
    print_url = models.URLField(max_length=500, blank=True, default='')
    schedule_json = models.JSONField(default=dict, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_sync_status = models.CharField(
        max_length=20,
        choices=[('ok', 'OK'), ('error', 'Error'), ('pending', 'Pending')],
        default='pending',
    )
    last_sync_error = models.TextField(blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('programme', 'section_id')
        ordering = ['code']

    def __str__(self):
        return f"{self.code} ({self.section_id})"


class FacultyLoadRecord(models.Model):
    faculty_id = models.CharField(max_length=40, unique=True)
    name = models.CharField(max_length=160)
    school = models.CharField(max_length=40, blank=True, default='', db_index=True)
    department = models.CharField(max_length=40, blank=True, default='', db_index=True)
    total_load = models.IntegerField(default=0)
    unique_periods = models.IntegerField(default=0)
    distinct_subjects = models.IntegerField(default=0)
    synced_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f"{self.name} ({self.school}/{self.department})"

