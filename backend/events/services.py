import secrets
import uuid
from datetime import timedelta, timezone as dt_timezone
from pathlib import Path

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.utils import timezone
from django.utils.text import slugify

from notifications.models import Notification
from .models import Event, EventReminder

ORGANIZER_ROLES = {'club_admin', 'faculty', 'staff', 'moderator', 'admin'}
ELEVATED_ROLES = {'admin', 'moderator'}
ALLOWED_IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
MAX_BANNER_BYTES = 5 * 1024 * 1024


def is_event_organizer_user(user):
    if not user or not user.is_authenticated:
        return False
    return bool(user.is_superuser or user.is_staff or user.role in ORGANIZER_ROLES)


def can_manage_event(user, event):
    if not user or not user.is_authenticated or not event:
        return False
    if user.is_superuser or user.is_staff or user.role in ELEVATED_ROLES:
        return True
    return bool(is_event_organizer_user(user) and event.created_by_id == user.id)


def generate_unique_event_slug(title, exclude_pk=None):
    base = slugify(title or '')[:220] or 'campus-event'
    candidate = base
    counter = 2
    qs = Event.objects.all()
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    while qs.filter(slug=candidate).exists():
        suffix = f'-{counter}'
        candidate = f"{base[:260 - len(suffix)]}{suffix}"
        counter += 1
    return candidate


def generate_ticket_code(event_id):
    token = secrets.token_hex(4).upper()
    return f"GBU-{event_id}-{token}"


def save_event_banner_file(uploaded_file):
    if not uploaded_file:
        return ''
    if uploaded_file.size > MAX_BANNER_BYTES:
        raise ValueError('Banner image must be 5 MB or smaller.')
    ext = Path(uploaded_file.name or '').suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTS:
        raise ValueError('Unsupported image format. Please upload JPG, PNG, WEBP, or GIF.')
    filename = f"events/banners/{uuid.uuid4().hex}{ext}"
    saved_path = default_storage.save(filename, ContentFile(uploaded_file.read()))
    return default_storage.url(saved_path)


def dispatch_due_event_reminders(user):
    """
    Create in-app Notification entries for any active EventReminder whose window
    has arrived before the event begins.
    """
    if not user or not user.is_authenticated:
        return 0

    now = timezone.now()
    due_reminders = (
        EventReminder.objects.select_related('event')
        .filter(
            user=user,
            is_active=True,
            notified_at__isnull=True,
            event__start_date__gt=now,
        )
    )

    to_notify = []
    for reminder in due_reminders:
        trigger_at = reminder.event.start_date - timedelta(minutes=reminder.remind_before_minutes)
        if now >= trigger_at:
            to_notify.append(reminder)

    if not to_notify:
        return 0

    notifications = []
    reminder_ids = []
    for reminder in to_notify:
        ev = reminder.event
        minutes = reminder.remind_before_minutes
        if minutes >= 1440:
            lead = f"{minutes // 1440} day(s)"
        elif minutes >= 60:
            lead = f"{minutes // 60} hour(s)"
        else:
            lead = f"{minutes} minute(s)"

        notifications.append(
            Notification(
                recipient=user,
                notification_type='event',
                title=f"Event Reminder: {ev.title}",
                message=f"{ev.title} at {ev.location} starts in less than {lead}.",
                link_url=f"/events/{ev.slug or ev.id}",
            )
        )
        reminder_ids.append(reminder.id)

    Notification.objects.bulk_create(notifications)
    EventReminder.objects.filter(id__in=reminder_ids).update(notified_at=now)
    return len(notifications)


def _escape_ics_text(value):
    text = str(value or '')
    text = text.replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,')
    text = text.replace('\r\n', '\\n').replace('\n', '\\n').replace('\r', '\\n')
    return text


def build_event_ics(event):
    start_utc = event.start_date.astimezone(dt_timezone.utc) if timezone.is_aware(event.start_date) else event.start_date
    end_dt = event.end_date or (event.start_date + timedelta(hours=2))
    end_utc = end_dt.astimezone(dt_timezone.utc) if timezone.is_aware(end_dt) else end_dt
    now_utc = timezone.now().astimezone(dt_timezone.utc)

    fmt = '%Y%m%dT%H%M%SZ'
    lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//GBUverse//Campus Events//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        f"UID:event-{event.id}@gbuverse.gbu.ac.in",
        f"DTSTAMP:{now_utc.strftime(fmt)}",
        f"DTSTART:{start_utc.strftime(fmt)}",
        f"DTEND:{end_utc.strftime(fmt)}",
        f"SUMMARY:{_escape_ics_text(event.title)}",
        f"DESCRIPTION:{_escape_ics_text(event.description or event.short_desc)}",
        f"LOCATION:{_escape_ics_text(event.location)}",
        f"ORGANIZER;CN={_escape_ics_text(event.organizer)}:mailto:{event.contact_email or 'events@gbu.ac.in'}",
        'END:VEVENT',
        'END:VCALENDAR',
    ]
    return '\r\n'.join(lines) + '\r\n'
