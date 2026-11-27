from django.utils import timezone
from rest_framework import serializers
from zoneinfo import ZoneInfo

from accounts.serializers import validate_safe_media_url
from .models import Event, EventRegistration, EventReminder, format_date_badge
from .services import can_manage_event

IST = ZoneInfo('Asia/Kolkata')


class EventRegistrationDetailSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source='user.id', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)
    email = serializers.EmailField(source='user.email', read_only=True)
    roll_number = serializers.CharField(source='user.roll_number', read_only=True)
    display_name = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()
    academic_year = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    qr_payload = serializers.SerializerMethodField()

    class Meta:
        model = EventRegistration
        fields = [
            'id',
            'user_id',
            'username',
            'display_name',
            'email',
            'roll_number',
            'department',
            'academic_year',
            'avatar',
            'ticket_code',
            'qr_payload',
            'status',
            'note',
            'registered_at',
            'checked_in_at',
        ]

    def get_display_name(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return (profile.display_name if profile and profile.display_name else obj.user.username)

    def get_department(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.department if profile else ''

    def get_academic_year(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.academic_year if profile else ''

    def get_avatar(self, obj):
        profile = getattr(obj.user, 'profile', None)
        return profile.avatar if profile else ''

    def get_qr_payload(self, obj):
        return obj.build_qr_payload()


class EventSerializer(serializers.ModelSerializer):
    is_registered = serializers.SerializerMethodField()
    my_registration = serializers.SerializerMethodField()
    reminder = serializers.SerializerMethodField()
    can_manage = serializers.SerializerMethodField()
    created_by_username = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    is_past = serializers.BooleanField(read_only=True)
    is_full = serializers.BooleanField(read_only=True)
    spots_remaining = serializers.IntegerField(read_only=True, allow_null=True)
    is_unlimited = serializers.SerializerMethodField()
    time_label = serializers.SerializerMethodField()

    class Meta:
        model = Event
        fields = [
            'id',
            'title',
            'slug',
            'category',
            'short_desc',
            'description',
            'banner_image',
            'date_badge',
            'start_date',
            'end_date',
            'registration_deadline',
            'location',
            'organizer',
            'contact_email',
            'created_by_username',
            'created_by_name',
            'max_spots',
            'attendees_count',
            'spots_remaining',
            'is_unlimited',
            'is_full',
            'is_past',
            'registration_open',
            'is_featured_campus',
            'tags',
            'highlights',
            'time_label',
            'is_registered',
            'my_registration',
            'reminder',
            'can_manage',
            'created_at',
            'updated_at',
        ]

    def _get_user_registration(self, obj):
        reg_map = self.context.get('user_registrations')
        if reg_map is not None:
            return reg_map.get(obj.id)
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return EventRegistration.objects.filter(event=obj, user=request.user).first()
        return None

    def _get_user_reminder(self, obj):
        rem_map = self.context.get('user_reminders')
        if rem_map is not None:
            return rem_map.get(obj.id)
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return EventReminder.objects.filter(event=obj, user=request.user).first()
        return None

    def get_is_registered(self, obj):
        return self._get_user_registration(obj) is not None

    def get_my_registration(self, obj):
        reg = self._get_user_registration(obj)
        if not reg:
            return None
        return {
            'id': reg.id,
            'ticket_code': reg.ticket_code,
            'qr_payload': reg.build_qr_payload(),
            'status': reg.status,
            'note': reg.note,
            'registered_at': reg.registered_at,
            'checked_in_at': reg.checked_in_at,
        }

    def get_reminder(self, obj):
        rem = self._get_user_reminder(obj)
        if not rem or not rem.is_active:
            return None
        return {
            'id': rem.id,
            'is_active': rem.is_active,
            'remind_before_minutes': rem.remind_before_minutes,
            'notified_at': rem.notified_at,
        }

    def get_can_manage(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None)
        return can_manage_event(user, obj)

    def get_created_by_username(self, obj):
        return obj.created_by.username if obj.created_by else None

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return obj.organizer
        profile = getattr(obj.created_by, 'profile', None)
        return profile.display_name if profile and profile.display_name else obj.created_by.username

    def get_is_unlimited(self, obj):
        return not obj.max_spots or obj.max_spots <= 0

    def get_time_label(self, obj):
        if not obj.start_date:
            return ''
        local_dt = timezone.localtime(obj.start_date, IST) if timezone.is_aware(obj.start_date) else obj.start_date
        return local_dt.strftime('%I:%M %p').lstrip('0')


class EventWriteSerializer(serializers.ModelSerializer):
    max_spots = serializers.IntegerField(required=False, allow_null=True, min_value=0)
    banner_image = serializers.CharField(required=False, allow_blank=True)
    date_badge = serializers.CharField(required=False, allow_blank=True, max_length=30)
    tags = serializers.ListField(child=serializers.CharField(max_length=40), required=False)
    highlights = serializers.ListField(child=serializers.CharField(max_length=160), required=False)

    class Meta:
        model = Event
        fields = [
            'title',
            'category',
            'short_desc',
            'description',
            'banner_image',
            'date_badge',
            'start_date',
            'end_date',
            'registration_deadline',
            'location',
            'organizer',
            'contact_email',
            'max_spots',
            'registration_open',
            'is_featured_campus',
            'tags',
            'highlights',
        ]

    def validate_banner_image(self, value):
        if not value:
            return ''
        return validate_safe_media_url(value, allow_data_image=True)

    def validate_tags(self, value):
        cleaned = []
        for item in value or []:
            tag = str(item).strip().lstrip('#')
            if tag and tag not in cleaned:
                cleaned.append(tag[:40])
        return cleaned[:8]

    def validate_highlights(self, value):
        return [str(item).strip() for item in (value or []) if str(item).strip()][:8]

    def validate(self, attrs):
        start_date = attrs.get('start_date') or getattr(self.instance, 'start_date', None)
        end_date = attrs.get('end_date', getattr(self.instance, 'end_date', None))
        reg_deadline = attrs.get('registration_deadline', getattr(self.instance, 'registration_deadline', None))

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({'end_date': 'End date/time cannot be earlier than start date/time.'})

        if start_date and reg_deadline and reg_deadline > start_date:
            raise serializers.ValidationError({
                'registration_deadline': 'Registration deadline cannot be after the event start time.'
            })

        if 'max_spots' in attrs:
            raw_spots = attrs['max_spots']
            if raw_spots == 0:
                attrs['max_spots'] = None
            elif raw_spots is not None and self.instance is not None:
                active_regs = self.instance.registrations.count()
                min_required = max(active_regs, self.instance.attendees_count)
                if raw_spots < min_required:
                    raise serializers.ValidationError({
                        'max_spots': f'Participant limit cannot be lower than current attendees ({min_required}).'
                    })

        if start_date and ('date_badge' in attrs and not attrs.get('date_badge')):
            attrs['date_badge'] = format_date_badge(start_date)
        elif 'start_date' in attrs and 'date_badge' not in attrs:
            attrs['date_badge'] = format_date_badge(attrs['start_date'])

        return attrs
