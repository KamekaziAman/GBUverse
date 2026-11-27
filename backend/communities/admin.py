from django.contrib import admin
from .models import Community, CommunityInvite, CommunityMember, CommunityModerationLog


@admin.register(Community)
class CommunityAdmin(admin.ModelAdmin):
    list_display = ('name', 'category', 'privacy', 'owner', 'members_count', 'created_at')
    list_filter = ('category', 'privacy', 'is_verified')
    search_fields = ('name', 'slug', 'description')


@admin.register(CommunityMember)
class CommunityMemberAdmin(admin.ModelAdmin):
    list_display = ('community', 'user', 'role', 'status', 'is_muted', 'joined_at')
    list_filter = ('role', 'status', 'is_muted')
    search_fields = ('community__name', 'user__username')


@admin.register(CommunityInvite)
class CommunityInviteAdmin(admin.ModelAdmin):
    list_display = ('community', 'inviter', 'invitee', 'status', 'created_at')
    list_filter = ('status',)


@admin.register(CommunityModerationLog)
class CommunityModerationLogAdmin(admin.ModelAdmin):
    list_display = ('community', 'action', 'actor', 'target_user', 'created_at')
    list_filter = ('action',)
