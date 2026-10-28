from django.contrib import admin
from .models import Event, EventRegistration

@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ('title', 'category', 'date_badge', 'location', 'attendees_count', 'registration_open')
    list_filter = ('category', 'registration_open')
    search_fields = ('title', 'location', 'organizer')

admin.site.register(EventRegistration)
