import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { MapPin, Users, ChevronRight, Clock } from 'lucide-react';
import api from '../../services/api';
import { EASE_OUT_EXPO, TIMING } from '../../utils/motionPresets';
import { formatEventTime, getBadgeParts, getEventDetailPath } from '../../utils/eventUtils';

export default function UpcomingEventsBar({ onSelectEvent }) {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const res = await api.get('/events/?featured=true');
        const list = Array.isArray(res.data) ? res.data : (res.data?.events || []);
        setEvents(list);
      } catch {
        setEvents([]);
      }
    };
    fetchEvents();
  }, []);

  if (events.length === 0) {
    return null;
  }

  return (
    <div className="w-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-base font-bold text-slate-900 tracking-tight">
          Upcoming on campus
        </h2>
        <Link
          to="/events"
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
        >
          See all events <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Horizontal Swipeable Cards on phone, Grid on tablet/desktop */}
      <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-3 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0 no-scrollbar snap-x snap-mandatory">
        {events.slice(0, 3).map((item, idx) => {
          const { month, day } = getBadgeParts(item);
          const timeText = item.time_label || formatEventTime(item.start_date);
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: idx * TIMING.stagger, ease: EASE_OUT_EXPO }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                if (onSelectEvent) {
                  onSelectEvent(item);
                } else {
                  navigate(getEventDetailPath(item));
                }
              }}
              className="group relative h-36 sm:h-40 min-w-[250px] sm:min-w-0 flex-1 shrink-0 snap-center rounded-2xl overflow-hidden cursor-pointer shadow-xs hover:shadow-lg transition-shadow duration-200 border border-slate-200/60"
            >
              {/* Background Image with dark overlay */}
              <img
                src={item.banner_image}
                alt={item.title}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/30" />

              {/* Content Overlay */}
              <div className="relative h-full p-3.5 flex flex-col justify-between text-white">
                {/* Top Date Badge */}
                <div className="self-start px-2.5 py-1 rounded-xl bg-white/95 text-slate-900 text-center shadow-md">
                  <span className="block text-[9px] font-extrabold uppercase tracking-wider text-rose-600">
                    {month}
                  </span>
                  <span className="block text-sm font-black leading-none text-slate-900">
                    {day}
                  </span>
                </div>

                {/* Bottom Info */}
                <div>
                  <h3 className="font-bold text-sm leading-tight text-white group-hover:text-indigo-200 transition-colors drop-shadow-sm truncate">
                    {item.title}
                  </h3>
                  <p className="text-[11px] text-slate-200/90 mt-0.5 line-clamp-1">
                    {item.short_desc}
                  </p>

                  <div className="flex items-center gap-2.5 mt-2 text-[10px] text-slate-300 font-medium">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 text-indigo-400 shrink-0" />
                      <span className="truncate">{item.location}</span>
                    </span>
                    {timeText && (
                      <span className="hidden sm:flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3 text-amber-300 shrink-0" />
                        {timeText}
                      </span>
                    )}
                    <span className="flex items-center gap-1 shrink-0">
                      <Users className="w-3 h-3 text-emerald-400 shrink-0" />
                      {item.attendees_count}+
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
