from django.contrib import admin
from .models import Club, ClubProject, ClubAnnouncement

@admin.register(Club)
class ClubAdmin(admin.ModelAdmin):
    list_display = ('name', 'code', 'category', 'is_recruiting', 'faculty_coordinator', 'student_head')
    list_filter = ('category', 'is_recruiting')
    search_fields = ('name', 'code', 'faculty_coordinator', 'student_head')

admin.site.register(ClubProject)
admin.site.register(ClubAnnouncement)
