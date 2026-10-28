from django.contrib import admin
from .models import CampusLocation

@admin.register(CampusLocation)
class CampusLocationAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'building_code', 'timings')
    list_filter = ('category',)
    search_fields = ('name', 'description', 'popular_for')
