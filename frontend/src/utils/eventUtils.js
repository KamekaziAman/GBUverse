export const EVENT_CATEGORIES = [
  { id: 'all', label: 'All Events' },
  { id: 'hackathon', label: 'Hackathons' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'cultural', label: 'Cultural Fests' },
  { id: 'sports', label: 'Sports' },
  { id: 'competition', label: 'Competitions' },
  { id: 'seminar', label: 'Seminars' },
];

export const CATEGORY_META = {
  hackathon: {
    label: 'Hackathon',
    badgeClass: 'bg-rose-500/90 text-white',
    pillClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  workshop: {
    label: 'Workshop',
    badgeClass: 'bg-indigo-600/90 text-white',
    pillClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  cultural: {
    label: 'Cultural Fest',
    badgeClass: 'bg-amber-500/90 text-white',
    pillClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  sports: {
    label: 'Sports',
    badgeClass: 'bg-emerald-600/90 text-white',
    pillClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  competition: {
    label: 'Competition',
    badgeClass: 'bg-violet-600/90 text-white',
    pillClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  seminar: {
    label: 'Seminar',
    badgeClass: 'bg-sky-600/90 text-white',
    pillClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
};

export const REMINDER_OPTIONS = [
  { minutes: 1440, label: '1 day before' },
  { minutes: 360, label: '6 hours before' },
  { minutes: 60, label: '1 hour before' },
  { minutes: 15, label: '15 min before' },
];

export const ORGANIZER_ROLES = ['club_admin', 'faculty', 'staff', 'moderator', 'admin'];

export function isAuthorizedOrganizer(user) {
  return Boolean(user && ORGANIZER_ROLES.includes(user.role));
}

export function getCategoryMeta(category) {
  return CATEGORY_META[category] || CATEGORY_META.hackathon;
}

export function getEventDetailPath(event) {
  if (!event) return '/events';
  return `/events/${event.slug || event.id}`;
}

export function getBadgeParts(event) {
  if (event?.date_badge) {
    const parts = String(event.date_badge).trim().split(/\s+/);
    if (parts.length >= 2) {
      return { month: parts[0], day: parts[1] };
    }
  }
  if (event?.start_date) {
    const dt = new Date(event.start_date);
    if (!Number.isNaN(dt.getTime())) {
      const month = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'Asia/Kolkata' }).toUpperCase();
      const day = dt.toLocaleDateString('en-US', { day: '2-digit', timeZone: 'Asia/Kolkata' });
      return { month, day };
    }
  }
  return { month: 'TBA', day: '--' };
}

export function formatEventTime(isoString) {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
}

export function formatEventDate(isoString) {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function formatEventDateTimeRange(startIso, endIso) {
  if (!startIso) return '';
  const startDate = formatEventDate(startIso);
  const startTime = formatEventTime(startIso);
  if (!endIso) return `${startDate} • ${startTime}`;
  const endDate = formatEventDate(endIso);
  const endTime = formatEventTime(endIso);
  if (startDate === endDate) {
    return `${startDate} • ${startTime} – ${endTime}`;
  }
  return `${startDate}, ${startTime} – ${endDate}, ${endTime}`;
}

export function toDateTimeLocalInput(isoString) {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export function fromDateTimeLocalInput(localValue) {
  if (!localValue) return null;
  // Treat entered time as IST (+05:30)
  return `${localValue}:00+05:30`;
}

function toUtcCompact(isoString) {
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

export function buildGoogleCalendarUrl(event) {
  if (!event?.start_date) return '#';
  const startUtc = toUtcCompact(event.start_date);
  const fallbackEnd = new Date(new Date(event.start_date).getTime() + 2 * 60 * 60 * 1000).toISOString();
  const endUtc = toUtcCompact(event.end_date || fallbackEnd);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || 'GBUverse Campus Event',
    dates: `${startUtc}/${endUtc}`,
    details: `${event.description || event.short_desc || ''}\n\nOrganized by: ${event.organizer || 'GBU'}`,
    location: event.location || 'Gautam Buddha University',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(event) {
  if (!event?.start_date) return '#';
  const startDt = new Date(event.start_date).toISOString();
  const fallbackEnd = new Date(new Date(event.start_date).getTime() + 2 * 60 * 60 * 1000).toISOString();
  const endDt = new Date(event.end_date || fallbackEnd).toISOString();

  const params = new URLSearchParams({
    subject: event.title || 'GBUverse Campus Event',
    startdt: startDt,
    enddt: endDt,
    body: `${event.description || event.short_desc || ''}\n\nOrganized by: ${event.organizer || 'GBU'}`,
    location: event.location || 'Gautam Buddha University',
  });
  return `https://outlook.live.com/calendar/0/action/compose?${params.toString()}`;
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

export function downloadEventICS(event) {
  if (!event?.start_date) return;
  const startUtc = toUtcCompact(event.start_date);
  const fallbackEnd = new Date(new Date(event.start_date).getTime() + 2 * 60 * 60 * 1000).toISOString();
  const endUtc = toUtcCompact(event.end_date || fallbackEnd);
  const nowUtc = toUtcCompact(new Date().toISOString());

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GBUverse//Campus Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:event-${event.id}@gbuverse.gbu.ac.in`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.description || event.short_desc)}`,
    `LOCATION:${escapeIcsText(event.location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${event.slug || `gbu-event-${event.id}`}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function shareCampusEvent(event) {
  const url = `${window.location.origin}${getEventDetailPath(event)}`;
  const title = event?.title || 'GBUverse Event';
  const text = `${title} • ${event?.location || 'GBU Campus'} (${event?.date_badge || ''})`;

  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return { ok: true, method: 'native' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { ok: false, cancelled: true };
      }
    }
  }

  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return { ok: true, method: 'clipboard' };
  }

  return { ok: false };
}
