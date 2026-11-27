import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, CalendarClock, ChevronRight, Clock, MapPin, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

function formatCountdown(minutesUntil) {
  const mins = Number(minutesUntil);
  if (Number.isNaN(mins) || mins < 0) return '';
  if (mins < 60) return `in ${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `in ${h}h ${m}m` : `in ${h}h`;
}

export default function TodayTimetableWidget() {
  const { profile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    const loadToday = async () => {
      setLoading(true);
      try {
        const res = await api.get('/timetable/today/');
        if (active) setData(res.data);
      } catch {
        if (active) setData(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadToday();
    const poll = setInterval(loadToday, 5 * 60 * 1000);
    const timer = setInterval(() => setTick((t) => t + 1), 60 * 1000);
    return () => {
      active = false;
      clearInterval(poll);
      clearInterval(timer);
    };
  }, [profile?.saved_timetable_section_id, profile?.timetable_reminders_enabled]);

  // Trigger optional browser reminder notification within 10 mins of next lecture today
  useEffect(() => {
    if (!data?.has_saved_timetable || !data?.reminders_enabled) return;
    const next = data?.live?.next_lecture;
    if (!next || !next.is_today) return;
    const mins = Number(next.minutes_until);
    if (mins < 0 || mins > 10) return;

    const dedupKey = `gbu_tt_rem_${data.section_id}_${next.day}_${next.start_slot}_${new Date().toDateString()}`;
    if (sessionStorage.getItem(dedupKey)) return;
    sessionStorage.setItem(dedupKey, '1');

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      const firstEntry = next.entries?.[0];
      new Notification(`Upcoming Class (${mins === 0 ? 'Now' : `in ${mins}m`})`, {
        body: `${firstEntry?.subject_name || firstEntry?.subject_code || 'Lecture'} • ${firstEntry?.room || 'Campus'} (${next.display_range})`,
      });
    }
  }, [data]);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-xs space-y-2.5 animate-pulse">
        <div className="h-3.5 w-1/2 bg-slate-100 rounded" />
        <div className="h-12 w-full bg-slate-100 rounded-xl" />
      </div>
    );
  }

  if (!data?.has_saved_timetable) {
    return (
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
              <CalendarClock className="w-4 h-4" />
            </span>
            <h3 className="font-bold text-sm text-slate-900">Today&apos;s Classes</h3>
          </div>
          <Link to="/timetable" className="text-xs font-semibold text-[#ee6963] hover:underline flex items-center gap-0.5">
            Set up <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed">
          Save your section in <Link to="/timetable" className="text-[#ee6963] font-semibold hover:underline">Time Table</Link> to see today&apos;s lectures and live countdowns here.
        </p>
      </div>
    );
  }

  const live = data.live || {};
  const current = live.current_lecture;
  const next = live.next_lecture;
  const todayBlocks = live.today_blocks || [];

  return (
    <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3">
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-50">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-bold text-sm text-slate-900 truncate">Today&apos;s Classes</h3>
            <p className="text-[10px] text-slate-400 font-medium truncate">
              {data.section_code} • {live.today_day}
            </p>
          </div>
        </div>
        <Link
          to="/timetable"
          className="text-xs font-semibold text-[#ee6963] hover:text-[#db4d46] flex items-center gap-0.5 shrink-0"
        >
          Full <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Current Lecture Pill */}
      {current && (
        <Link
          to="/timetable"
          className="block p-2.5 rounded-xl bg-rose-50/80 border border-rose-200/70 space-y-1 hover:bg-rose-50 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold text-[#ee6963] uppercase tracking-wider">
            <span className="inline-flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ee6963] animate-pulse" />
              Ongoing Now
            </span>
            <span>{current.minutes_remaining}m left</span>
          </div>
          <p className="text-xs font-bold text-slate-900 truncate">
            {current.entries?.[0]?.subject_name || current.entries?.[0]?.subject_code}
          </p>
          <p className="text-[11px] text-slate-500 flex items-center gap-2 truncate">
            <span>{current.display_range}</span>
            {current.entries?.[0]?.room && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-slate-700">
                <MapPin className="w-3 h-3 text-[#ee6963]" /> {current.entries[0].room}
              </span>
            )}
          </p>
        </Link>
      )}

      {/* Next Upcoming Lecture */}
      {next && (
        <Link
          to="/timetable"
          className="block p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1 hover:bg-slate-100/70 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 text-indigo-500" />
              {next.is_today ? 'Next Lecture' : `Next (${next.day})`}
            </span>
            <span className="text-indigo-600">{formatCountdown(next.minutes_until)}</span>
          </div>
          <p className="text-xs font-bold text-slate-900 truncate">
            {next.entries?.[0]?.subject_name || next.entries?.[0]?.subject_code}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {next.display_range}{next.entries?.[0]?.room ? ` • ${next.entries[0].room}` : ''}
          </p>
        </Link>
      )}

      {/* Today's Compact Schedule List */}
      {todayBlocks.length === 0 ? (
        <div className="py-2 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
          <span>No classes scheduled today.</span>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
          {todayBlocks.map((blk) => {
            const isNow = current && current.start_slot === blk.start_slot;
            const e0 = blk.entries?.[0];
            return (
              <div
                key={`${blk.start_slot}-${blk.end_slot}`}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[11px] ${
                  isNow ? 'bg-rose-50/70 text-[#ee6963] font-semibold' : 'bg-slate-50/60 text-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">
                    {e0?.subject_code}{blk.entries?.length > 1 ? ` +${blk.entries.length - 1}` : ''} • {e0?.subject_name}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {blk.display_range}{e0?.room ? ` • ${e0.room}` : ''}
                  </div>
                </div>
                {data.reminders_enabled && (
                  <BellRing className="w-3 h-3 text-slate-300 shrink-0" />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

