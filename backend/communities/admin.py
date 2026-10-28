from django.contrib import admin
from .models import Community, CommunityMember

@admin.register(Community)
class CommunityAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'members_count', 'is_verified')
    list_filter = ('category', 'is_verified')
    search_fields = ('name', 'description')

admin.site.register(CommunityMember)
