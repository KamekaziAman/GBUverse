from django.contrib import admin
from .models import Profile, Follow

@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('display_name', 'roll_number', 'department', 'course', 'specialization', 'batch', 'is_onboarded')
    list_filter = ('department', 'course', 'batch', 'is_onboarded', 'is_verified')
    search_fields = ('display_name', 'roll_number', 'department', 'course', 'specialization')

@admin.register(Follow)
class FollowAdmin(admin.ModelAdmin):
    list_display = ('follower', 'following', 'created_at')
