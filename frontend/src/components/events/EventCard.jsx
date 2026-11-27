import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Users, Clock, QrCode, CheckCircle2 } from 'lucide-react';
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

  const participantLabel = event.max_spots
    ? `${event.attendees_count}/${event.max_spots}`
    : `${event.attendees_count}+`;

  return (
    <article
      onClick={() => navigate(detailPath)}
      className="group bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_2px_14px_rgba(0,0,0,0.03)] hover:shadow-lg hover:-translate-y-0.5 transition-all duration-250 flex flex-col cursor-pointer"
    >
      {/* Clean Image Hero */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-900 select-none">
        <img
          src={
            event.banner_image ||
            'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=900&auto=format&fit=crop&q=80'
          }
          alt={event.title}
          className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20" />

        {/* Top Row: Date + Single Status/Category Pill */}
        <div className="relative z-10 p-3.5 flex items-start justify-between gap-2">
          <div className="px-2.5 py-1 rounded-xl bg-white/95 text-slate-900 text-center shadow-sm shrink-0">
            <span className="block text-[9px] font-extrabold uppercase tracking-wider text-rose-600">
              {month}
            </span>
            <span className="block text-sm font-black leading-none text-slate-900">{day}</span>
          </div>

          {isRegistered ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500 text-white inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> Registered
            </span>
          ) : isPast ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/60 text-slate-200 backdrop-blur-sm">
              Past
            </span>
          ) : isFull ? (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500 text-white">
              Full
            </span>
          ) : (
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-black/55 text-white/95 backdrop-blur-sm">
              {categoryMeta.label}
            </span>
          )}
        </div>

        {/* Bottom Overlay: Title + Clean Single-Row Meta */}
        <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">
          <h3 className="font-bold text-base leading-snug text-white group-hover:text-rose-200 transition-colors line-clamp-1">
            {event.title}
          </h3>

          <div className="flex items-center gap-2.5 mt-1.5 text-[11px] text-slate-200/95 font-medium">
            <span className="inline-flex items-center gap-1 truncate min-w-0">
              <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
            {timeText && (
              <span className="inline-flex items-center gap-1 shrink-0 text-slate-300">
                <Clock className="w-3 h-3 shrink-0" />
                {timeText}
              </span>
            )}
            <span className="inline-flex items-center gap-1 shrink-0 text-slate-300 ml-auto">
              <Users className="w-3 h-3 text-emerald-400 shrink-0" />
              {participantLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Minimal Footer */}
      <div
        className="px-4 py-2.5 flex items-center justify-between gap-3 bg-white border-t border-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-xs text-slate-500 truncate">{event.organizer}</span>

        {isRegistered ? (
          <button
            type="button"
            onClick={() => onOpenPass?.(event)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <QrCode className="w-3.5 h-3.5" /> Pass
          </button>
        ) : isPast || !event.registration_open || isFull ? (
          <button
            type="button"
            onClick={() => navigate(detailPath)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer shrink-0"
          >
            View
          </button>
        ) : (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onRegister?.(event)}
            className="px-3.5 py-1.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
          >
            {isBusy ? '...' : 'Register'}
          </button>
        )}
      </div>
    </article>
  );
}
