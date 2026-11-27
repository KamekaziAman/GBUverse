import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MapPin,
  Users,
  Clock,
  Bell,
  BellRing,
  Share2,
  QrCode,
  CheckCircle2,
  ArrowUpRight,
} from 'lucide-react';
import {
  formatEventTime,
  getBadgeParts,
  getCategoryMeta,
  getEventDetailPath,
} from '../../utils/eventUtils';

export default function EventCard({
  event,
  onRegister,
  onOpenPass,
  onToggleReminder,
  onShare,
  busyEventId,
}) {
  const navigate = useNavigate();
  const detailPath = getEventDetailPath(event);
  const { month, day } = getBadgeParts(event);
  const categoryMeta = getCategoryMeta(event.category);
  const timeText = event.time_label || formatEventTime(event.start_date);
  const isBusy = busyEventId === event.id;

  const isRegistered = Boolean(event.is_registered);
  const isPast = Boolean(event.is_past);
  const isFull = Boolean(event.is_full);
  const hasReminder = Boolean(event.reminder?.is_active);

  const participantLabel = event.max_spots
    ? `${event.attendees_count} / ${event.max_spots} going`
    : `${event.attendees_count}+ students`;

  return (
    <article
      onClick={() => navigate(detailPath)}
      className="group bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col cursor-pointer"
    >
      {/* Image Banner Hero (Matches reference card aesthetic) */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-900 select-none">
        <img
          src={
            event.banner_image ||
            'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=900&auto=format&fit=crop&q=80'
          }
          alt={event.title}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25" />

        {/* Top Row: Date Badge + Category & Status Pills */}
        <div className="relative z-10 p-3.5 flex items-start justify-between gap-2">
          <div className="px-2.5 py-1 rounded-xl bg-white/95 text-slate-900 text-center shadow-md shrink-0">
            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-rose-600">
              {month}
            </span>
            <span className="block text-sm font-black leading-none text-slate-900">{day}</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold backdrop-blur-sm ${categoryMeta.badgeClass}`}>
              {categoryMeta.label}
            </span>
            {isRegistered && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500 text-white inline-flex items-center gap-1 shadow-xs">
                <CheckCircle2 className="w-3 h-3" /> Registered
              </span>
            )}
            {!isRegistered && isPast && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-800/85 text-slate-200">
                Past
              </span>
            )}
            {!isRegistered && !isPast && isFull && (
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                Full
              </span>
            )}
          </div>
        </div>

        {/* Bottom Overlay: Title, Short Desc, Venue, Time, Participants */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">
          <h3 className="font-bold text-base leading-snug text-white group-hover:text-rose-200 transition-colors line-clamp-1">
            {event.title}
          </h3>
          <p className="text-xs text-slate-200/90 mt-0.5 line-clamp-1">{event.short_desc}</p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5 text-[11px] text-slate-200 font-medium">
            <span className="inline-flex items-center gap-1 truncate max-w-[155px]">
              <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
            {timeText && (
              <span className="inline-flex items-center gap-1 shrink-0">
                <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                {timeText}
              </span>
            )}
            <span className="inline-flex items-center gap-1 shrink-0">
              <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              {participantLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Strip: Organizer + Quick Actions */}
      <div
        className="px-4 py-3 flex items-center justify-between gap-2 bg-white border-t border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-slate-400 truncate">
            By <span className="text-slate-700">{event.organizer}</span>
          </div>
          {!isPast && event.spots_remaining !== null && event.spots_remaining <= 20 && event.spots_remaining > 0 && (
            <div className="text-[10px] font-bold text-amber-600 mt-0.5">
              Only {event.spots_remaining} spot{event.spots_remaining === 1 ? '' : 's'} left
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isPast && (
            <button
              type="button"
              onClick={() => onToggleReminder?.(event)}
              title={hasReminder ? 'Reminder active (click to turn off)' : 'Set event reminder'}
              aria-label={hasReminder ? 'Turn off reminder' : 'Set reminder'}
              className={`p-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                hasReminder
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-slate-50 border-slate-200/70 text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              {hasReminder ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => onShare?.(event)}
            title="Share event"
            aria-label="Share event"
            className="p-2 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>

          {isRegistered ? (
            <button
              type="button"
              onClick={() => onOpenPass?.(event)}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            >
              <QrCode className="w-3.5 h-3.5" /> QR Pass
            </button>
          ) : isPast || !event.registration_open || isFull ? (
            <button
              type="button"
              onClick={() => navigate(detailPath)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              Details <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRegister?.(event)}
              className="px-3.5 py-1.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs disabled:opacity-60"
            >
              {isBusy ? 'Saving...' : 'Register'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
