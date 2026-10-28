from rest_framework import serializers
from .models import Event, EventRegistration

class EventSerializer(serializers.ModelSerializer):
    is_registered = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id', 'title', 'slug', 'category', 'short_desc', 'description',
            'banner_image', 'date_badge', 'start_date', 'end_date', 'location',
            'organizer', 'organizer_club', 'max_spots', 'attendees_count',
            'registration_open', 'is_featured_campus', 'tags', 'is_registered', 'created_at'
        ]

    def get_is_registered(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return EventRegistration.objects.filter(event=obj, user=request.user).exists()
        return False
