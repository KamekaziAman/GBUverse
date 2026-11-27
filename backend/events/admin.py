from django.contrib import admin
from .models import Event, EventRegistration, EventReminder


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = (
        'title', 'category', 'date_badge', 'start_date', 'location',
        'organizer', 'attendees_count', 'max_spots', 'registration_open', 'is_featured_campus',
    )
    list_filter = ('category', 'registration_open', 'is_featured_campus')
    search_fields = ('title', 'location', 'organizer', 'short_desc')
    prepopulated_fields = {'slug': ('title',)}


@admin.register(EventRegistration)
class EventRegistrationAdmin(admin.ModelAdmin):
    list_display = ('event', 'user', 'ticket_code', 'status', 'registered_at', 'checked_in_at')
    list_filter = ('status', 'event__category')
    search_fields = ('ticket_code', 'user__username', 'user__email', 'event__title')


@admin.register(EventReminder)
class EventReminderAdmin(admin.ModelAdmin):
    list_display = ('event', 'user', 'remind_before_minutes', 'is_active', 'notified_at')
    list_filter = ('is_active', 'remind_before_minutes')
    search_fields = ('user__username', 'event__title')
