from django.contrib import admin
from .models import Notice

@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'importance', 'issued_by', 'created_at')
    list_filter = ('category', 'importance', 'is_official')
    search_fields = ('title', 'summary', 'content', 'issued_by')
