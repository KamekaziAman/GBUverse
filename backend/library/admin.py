from django.contrib import admin
from .models import AcademicResource, ResourceBookmark

@admin.register(AcademicResource)
class AcademicResourceAdmin(admin.ModelAdmin):
    list_display = ('title', 'resource_type', 'department', 'subject_code', 'downloads_count', 'is_verified')
    list_filter = ('resource_type', 'department', 'is_verified')
    search_fields = ('title', 'subject', 'subject_code', 'description')

admin.site.register(ResourceBookmark)
