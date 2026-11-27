import json
from django.db import transaction
from django.db.models import F, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import permissions, status, views
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from notifications.models import Notification
from .models import Event, EventRegistration, EventReminder, format_date_badge
from .serializers import (
    EventRegistrationDetailSerializer,
    EventSerializer,
    EventWriteSerializer,
)
from .services import (
    build_event_ics,
    can_manage_event,
    dispatch_due_event_reminders,
    generate_ticket_code,
    generate_unique_event_slug,
    is_event_organizer_user,
    save_event_banner_file,
)

DEFAULT_CATEGORY_BANNERS = {
    'hackathon': 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1000&auto=format&fit=crop&q=80',
    'workshop': 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=1000&auto=format&fit=crop&q=80',
    'cultural': 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1000&auto=format&fit=crop&q=80',
    'sports': 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&auto=format&fit=crop&q=80',
    'competition': 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1000&auto=format&fit=crop&q=80',
    'seminar': 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1000&auto=format&fit=crop&q=80',
}

ALLOWED_REMINDER_MINUTES = {15, 60, 360, 1440}


def _resolve_event(identifier):
    if str(identifier).isdigit():
        obj = Event.objects.filter(pk=int(identifier)).first()
        if obj:
            return obj
    return get_object_or_404(Event, slug=str(identifier))


def _build_event_context(request, events):
    event_ids = [ev.id for ev in events]
    user_registrations = {}
    user_reminders = {}
    if request.user.is_authenticated and event_ids:
        for reg in EventRegistration.objects.filter(user=request.user, event_id__in=event_ids):
            user_registrations[reg.event_id] = reg
        for rem in EventReminder.objects.filter(user=request.user, event_id__in=event_ids, is_active=True):
            user_reminders[rem.event_id] = rem
    return {
        'request': request,
        'user_registrations': user_registrations,
        'user_reminders': user_reminders,
    }


def _extract_event_payload(request):
    """Normalize JSON and multipart FormData payloads for event create/update."""
    if hasattr(request.data, 'getlist'):
        data = {}
        for key in request.data.keys():
            if key == 'banner_file':
                continue
            if key in {'tags', 'highlights'}:
                raw_values = request.data.getlist(key)
                if len(raw_values) == 1:
                    val = raw_values[0]
                    try:
                        parsed = json.loads(val)
                        if isinstance(parsed, list):
                            data[key] = parsed
                            continue
                    except (ValueError, TypeError):
                        pass
                    data[key] = [item.strip() for item in str(val).split(',') if item.strip()]
                else:
                    data[key] = [str(v).strip() for v in raw_values if str(v).strip()]
            else:
                data[key] = request.data.get(key)
    else:
        data = dict(request.data)

    for bool_key in ('registration_open', 'is_featured_campus'):
        if bool_key in data and isinstance(data[bool_key], str):
            data[bool_key] = data[bool_key].strip().lower() in {'true', '1', 'yes', 'on'}

    if 'max_spots' in data and data['max_spots'] in ('', None, 'null', 'unlimited'):
        data['max_spots'] = None

    for dt_key in ('end_date', 'registration_deadline'):
        if dt_key in data and data[dt_key] in ('', 'null'):
            data[dt_key] = None

    banner_file = request.FILES.get('banner_file')
    if banner_file:
        data['banner_image'] = save_event_banner_file(banner_file)

    return data


def _past_q(now):
    return Q(end_date__lt=now) | (Q(end_date__isnull=True) & Q(start_date__lt=now))


def _upcoming_q(now):
    return Q(end_date__gte=now) | (Q(end_date__isnull=True) & Q(start_date__gte=now))


class EventListCreateView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        dispatch_due_event_reminders(request.user)

        now = timezone.now()
        featured = (request.query_params.get('featured') or '').strip().lower()
        tab = (request.query_params.get('tab') or 'upcoming').strip().lower()
        category = (request.query_params.get('category') or 'all').strip().lower()
        search = (request.query_params.get('search') or '').strip()
        availability = (request.query_params.get('availability') or 'all').strip().lower()
        sort = (request.query_params.get('sort') or '').strip().lower()

        base_qs = Event.objects.select_related('created_by', 'created_by__profile')

        upcoming_qs = base_qs.filter(_upcoming_q(now))
        past_qs = base_qs.filter(_past_q(now))
        my_qs = base_qs.filter(registrations__user=request.user).distinct()
        organizing_qs = (
            base_qs if (request.user.is_superuser or request.user.is_staff or request.user.role in {'admin', 'moderator'})
            else base_qs.filter(created_by=request.user)
        )

        counts = {
            'upcoming': upcoming_qs.count(),
            'past': past_qs.count(),
            'my': my_qs.count(),
            'organizing': organizing_qs.count() if is_event_organizer_user(request.user) else 0,
        }

        if featured == 'true':
            queryset = upcoming_qs.filter(is_featured_campus=True)
        elif tab == 'past':
            queryset = past_qs
        elif tab == 'my':
            queryset = my_qs
        elif tab == 'organizing':
            if not is_event_organizer_user(request.user):
                return Response({'error': 'Only authorized organizers can view managed events.'}, status=status.HTTP_403_FORBIDDEN)
            queryset = organizing_qs
        else:
            queryset = upcoming_qs

        if category and category != 'all':
            queryset = queryset.filter(category=category)

        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(short_desc__icontains=search)
                | Q(description__icontains=search)
                | Q(location__icontains=search)
                | Q(organizer__icontains=search)
                | Q(tags__icontains=search)
            )

        if availability == 'open':
            queryset = queryset.filter(registration_open=True).filter(_upcoming_q(now)).filter(
                Q(max_spots__isnull=True) | Q(max_spots=0) | Q(attendees_count__lt=F('max_spots'))
            )

        if sort == 'popular':
            queryset = queryset.order_by('-attendees_count', 'start_date')
        elif sort == 'newest':
            queryset = queryset.order_by('-created_at')
        elif tab == 'past' and not sort:
            queryset = queryset.order_by('-start_date')
        else:
            queryset = queryset.order_by('start_date')

        events = list(queryset)
        context = _build_event_context(request, events)
        serialized = EventSerializer(events, many=True, context=context).data

        return Response({
            'events': serialized,
            'counts': counts,
            'permissions': {
                'can_create_event': is_event_organizer_user(request.user),
            },
        })

    def post(self, request):
        if not is_event_organizer_user(request.user):
            return Response(
                {'error': 'Only authorized club admins, faculty, staff, or administrators can create events.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            payload = _extract_event_payload(request)
        except ValueError as exc:
            return Response({'banner_image': [str(exc)]}, status=status.HTTP_400_BAD_REQUEST)

        serializer = EventWriteSerializer(data=payload)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        validated = serializer.validated_data
        category = validated.get('category', 'hackathon')
        banner = validated.get('banner_image') or DEFAULT_CATEGORY_BANNERS.get(category, DEFAULT_CATEGORY_BANNERS['hackathon'])
        slug = generate_unique_event_slug(validated['title'])
        date_badge = validated.get('date_badge') or format_date_badge(validated['start_date'])

        event = Event.objects.create(
            **{**validated, 'banner_image': banner, 'date_badge': date_badge},
            slug=slug,
            created_by=request.user,
            attendees_count=0,
        )
        context = _build_event_context(request, [event])
        return Response(EventSerializer(event, context=context).data, status=status.HTTP_201_CREATED)


class EventDetailView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request, identifier):
        dispatch_due_event_reminders(request.user)
        event = _resolve_event(identifier)
        context = _build_event_context(request, [event])
        return Response(EventSerializer(event, context=context).data)

    def patch(self, request, identifier):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'You do not have permission to edit this event.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            payload = _extract_event_payload(request)
        except ValueError as exc:
            return Response({'banner_image': [str(exc)]}, status=status.HTTP_400_BAD_REQUEST)

        serializer = EventWriteSerializer(event, data=payload, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        updated = serializer.save()
        if not updated.banner_image:
            updated.banner_image = DEFAULT_CATEGORY_BANNERS.get(updated.category, DEFAULT_CATEGORY_BANNERS['hackathon'])
            updated.save(update_fields=['banner_image'])

        context = _build_event_context(request, [updated])
        return Response(EventSerializer(updated, context=context).data)

    def put(self, request, identifier):
        return self.patch(request, identifier)

    def delete(self, request, identifier):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'You do not have permission to delete this event.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        title = event.title
        event.delete()
        return Response({'message': f'Deleted "{title}".'}, status=status.HTTP_200_OK)


class EventRegistrationView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        with transaction.atomic():
            base_event = _resolve_event(identifier)
            event = Event.objects.select_for_update().get(pk=base_event.pk)

            existing = EventRegistration.objects.filter(event=event, user=request.user).first()
            if existing:
                return Response({
                    'registered': True,
                    'already_registered': True,
                    'attendees_count': event.attendees_count,
                    'spots_remaining': event.spots_remaining,
                    'ticket_code': existing.ticket_code,
                    'qr_payload': existing.build_qr_payload(),
                    'registration': EventRegistrationDetailSerializer(existing).data,
                    'message': f'You are already registered for {event.title}.',
                })

            if event.is_past:
                return Response(
                    {'error': 'Registrations are closed because this event has already ended.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not event.registration_open:
                return Response(
                    {'error': 'Registrations are currently closed by the organizer.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if event.registration_deadline and timezone.now() > event.registration_deadline:
                return Response(
                    {'error': 'The registration deadline for this event has passed.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if event.is_full:
                return Response(
                    {'error': 'All participant spots for this event are full.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            note = str(request.data.get('note') or '').strip()[:255]
            ticket_code = generate_ticket_code(event.id)
            while EventRegistration.objects.filter(ticket_code=ticket_code).exists():
                ticket_code = generate_ticket_code(event.id)

            reg = EventRegistration.objects.create(
                event=event,
                user=request.user,
                ticket_code=ticket_code,
                note=note,
            )
            event.attendees_count = event.attendees_count + 1
            event.save(update_fields=['attendees_count'])

            if request.data.get('set_reminder'):
                minutes = request.data.get('remind_before_minutes', 1440)
                if minutes in ALLOWED_REMINDER_MINUTES:
                    EventReminder.objects.update_or_create(
                        event=event,
                        user=request.user,
                        defaults={'remind_before_minutes': minutes, 'is_active': True, 'notified_at': None},
                    )

            Notification.objects.create(
                recipient=request.user,
                notification_type='event',
                title=f'Pass Confirmed: {event.title}',
                message=f'Your QR pass ({reg.ticket_code}) for {event.title} at {event.location} is ready.',
                link_url=f'/events/{event.slug or event.id}',
            )

        return Response(
            {
                'registered': True,
                'attendees_count': event.attendees_count,
                'spots_remaining': event.spots_remaining,
                'ticket_code': reg.ticket_code,
                'qr_payload': reg.build_qr_payload(),
                'registration': EventRegistrationDetailSerializer(reg).data,
                'message': f'Successfully registered for {event.title}!',
            },
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request, identifier):
        with transaction.atomic():
            base_event = _resolve_event(identifier)
            event = Event.objects.select_for_update().get(pk=base_event.pk)
            reg = EventRegistration.objects.filter(event=event, user=request.user).first()
            if not reg:
                return Response(
                    {'error': 'You are not registered for this event.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if event.is_past:
                return Response(
                    {'error': 'Cannot cancel registration after an event has ended.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            reg.delete()
            if event.attendees_count > 0:
                event.attendees_count = event.attendees_count - 1
                event.save(update_fields=['attendees_count'])

        return Response({
            'registered': False,
            'attendees_count': event.attendees_count,
            'spots_remaining': event.spots_remaining,
            'message': f'Registration cancelled for {event.title}.',
        })


class EventCancelRegistrationView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        return EventRegistrationView().delete(request, identifier)


class EventReminderView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        event = _resolve_event(identifier)
        if event.is_past:
            return Response(
                {'error': 'Cannot set a reminder for a past event.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_minutes = request.data.get('remind_before_minutes', 1440)
        try:
            minutes = int(raw_minutes)
        except (ValueError, TypeError):
            minutes = 1440
        if minutes not in ALLOWED_REMINDER_MINUTES:
            return Response(
                {'error': 'Reminder lead time must be 15, 60, 360, or 1440 minutes.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reminder, _ = EventReminder.objects.update_or_create(
            event=event,
            user=request.user,
            defaults={
                'remind_before_minutes': minutes,
                'is_active': True,
                'notified_at': None,
            },
        )
        dispatched = dispatch_due_event_reminders(request.user)
        reminder.refresh_from_db()

        return Response({
            'reminder': {
                'id': reminder.id,
                'is_active': reminder.is_active,
                'remind_before_minutes': reminder.remind_before_minutes,
                'notified_at': reminder.notified_at,
            },
            'dispatched_now': dispatched > 0,
            'message': (
                'Reminder notification sent to your inbox!'
                if dispatched > 0
                else 'Event reminder saved. We will notify you before it begins.'
            ),
        })

    def delete(self, request, identifier):
        event = _resolve_event(identifier)
        deleted, _ = EventReminder.objects.filter(event=event, user=request.user).delete()
        if not deleted:
            return Response({'reminder': None, 'message': 'No active reminder found.'})
        return Response({'reminder': None, 'message': 'Event reminder turned off.'})


class EventRegistrationsManageView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'Only event organizers can manage registrations.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        search = (request.query_params.get('search') or '').strip()
        status_filter = (request.query_params.get('status') or 'all').strip().lower()

        qs = event.registrations.select_related('user', 'user__profile')
        if status_filter in {EventRegistration.STATUS_REGISTERED, EventRegistration.STATUS_CHECKED_IN}:
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(
                Q(ticket_code__icontains=search)
                | Q(user__username__icontains=search)
                | Q(user__email__icontains=search)
                | Q(user__roll_number__icontains=search)
                | Q(user__profile__display_name__icontains=search)
            )

        regs = list(qs)
        total_regs = event.registrations.count()
        checked_in_count = event.registrations.filter(status=EventRegistration.STATUS_CHECKED_IN).count()

        return Response({
            'registrations': EventRegistrationDetailSerializer(regs, many=True).data,
            'stats': {
                'total_registrations': total_regs,
                'attendees_count': event.attendees_count,
                'checked_in_count': checked_in_count,
                'max_spots': event.max_spots,
                'spots_remaining': event.spots_remaining,
            },
        })


class EventRegistrationItemManageView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request, identifier, reg_id):
        with transaction.atomic():
            base_event = _resolve_event(identifier)
            event = Event.objects.select_for_update().get(pk=base_event.pk)
            if not can_manage_event(request.user, event):
                return Response(
                    {'error': 'Only event organizers can remove participants.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            reg = get_object_or_404(EventRegistration, pk=reg_id, event=event)
            username = reg.user.username
            recipient = reg.user
            reg.delete()
            if event.attendees_count > 0:
                event.attendees_count = event.attendees_count - 1
                event.save(update_fields=['attendees_count'])

        Notification.objects.create(
            recipient=recipient,
            sender=request.user,
            notification_type='event',
            title=f'Registration Updated: {event.title}',
            message=f'Your registration for {event.title} was removed by the event organizer.',
            link_url=f'/events/{event.slug or event.id}',
        )

        return Response({
            'message': f'Removed {username} from {event.title}.',
            'attendees_count': event.attendees_count,
            'spots_remaining': event.spots_remaining,
        })


class EventCheckInView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier, reg_id):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'Only event organizers can check in participants.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        reg = get_object_or_404(EventRegistration, pk=reg_id, event=event)
        if reg.status == EventRegistration.STATUS_CHECKED_IN:
            reg.status = EventRegistration.STATUS_REGISTERED
            reg.checked_in_at = None
            reg.checked_in_by = None
            msg = f'Marked {reg.user.username} as not checked in.'
        else:
            reg.status = EventRegistration.STATUS_CHECKED_IN
            reg.checked_in_at = timezone.now()
            reg.checked_in_by = request.user
            msg = f'Checked in {reg.user.username} ({reg.ticket_code}).'

        reg.save(update_fields=['status', 'checked_in_at', 'checked_in_by'])
        return Response({
            'registration': EventRegistrationDetailSerializer(reg).data,
            'message': msg,
        })


class EventVerifyPassView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'Only event organizers can verify QR event passes.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        raw_code = str(request.data.get('code') or '').strip()
        if not raw_code:
            return Response({'error': 'Ticket code or QR payload is required.'}, status=status.HTTP_400_BAD_REQUEST)

        ticket_code = raw_code
        if raw_code.startswith('GBUVERSE-PASS|'):
            parts = raw_code.split('|')
            if len(parts) >= 2:
                ticket_code = parts[1].strip()
            if len(parts) >= 3 and parts[2].isdigit() and int(parts[2]) != event.id:
                return Response(
                    {'error': 'This QR pass belongs to a different campus event.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        reg = EventRegistration.objects.select_related('user', 'user__profile').filter(
            event=event,
            ticket_code__iexact=ticket_code,
        ).first()
        if not reg:
            return Response(
                {'error': f'No valid pass found for "{ticket_code}" in {event.title}.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        already_checked_in = reg.status == EventRegistration.STATUS_CHECKED_IN
        if not already_checked_in:
            reg.status = EventRegistration.STATUS_CHECKED_IN
            reg.checked_in_at = timezone.now()
            reg.checked_in_by = request.user
            reg.save(update_fields=['status', 'checked_in_at', 'checked_in_by'])

        return Response({
            'valid': True,
            'already_checked_in': already_checked_in,
            'registration': EventRegistrationDetailSerializer(reg).data,
            'message': (
                f'Pass {reg.ticket_code} was already checked in.'
                if already_checked_in
                else f'Pass {reg.ticket_code} verified & checked in!'
            ),
        })


class EventNotifyAttendeesView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, identifier):
        event = _resolve_event(identifier)
        if not can_manage_event(request.user, event):
            return Response(
                {'error': 'Only event organizers can notify attendees.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        message = str(request.data.get('message') or '').strip()
        if not message:
            message = f'Reminder: {event.title} is scheduled at {event.location}. Keep your QR pass ready!'

        recipient_ids = list(
            event.registrations.exclude(user=request.user).values_list('user_id', flat=True)
        )
        if not recipient_ids:
            return Response({'sent_count': 0, 'message': 'No other registered participants to notify yet.'})

        Notification.objects.bulk_create([
            Notification(
                recipient_id=uid,
                sender=request.user,
                notification_type='event',
                title=f'Event Update: {event.title}',
                message=message[:500],
                link_url=f'/events/{event.slug or event.id}',
            )
            for uid in recipient_ids
        ])
        return Response({
            'sent_count': len(recipient_ids),
            'message': f'Sent reminder to {len(recipient_ids)} registered participant(s).',
        })


class EventICSView(views.APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, identifier):
        event = _resolve_event(identifier)
        ics_content = build_event_ics(event)
        filename = f"{event.slug or f'event-{event.id}'}.ics"
        response = HttpResponse(ics_content, content_type='text/calendar; charset=utf-8')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response
