import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Clock,
  MapPin,
  Users,
  Share2,
  Bell,
  BellOff,
  BellRing,
  QrCode,
  CheckCircle2,
  Edit3,
  Trash2,
  ClipboardList,
  ExternalLink,
  Download,
  Mail,
  Sparkles,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import EventPassModal from '../components/events/EventPassModal';
import EventFormModal from '../components/events/EventFormModal';
import ManageRegistrationsModal from '../components/events/ManageRegistrationsModal';
import { MotionModal, PageReveal, SkeletonShimmer } from '../components/common/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  REMINDER_OPTIONS,
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  downloadEventICS,
  formatEventDateTimeRange,
  getBadgeParts,
  getCategoryMeta,
  shareCampusEvent,
} from '../utils/eventUtils';

export default function EventDetailPage() {
  const { identifier } = useParams();
  const navigate = useNavigate();
  const { user, profile } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submittingReg, setSubmittingReg] = useState(false);
  const [noteInput, setNoteInput] = useState('');

  const [miniQrUrl, setMiniQrUrl] = useState('');
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [manageModalOpen, setManageModalOpen] = useState(false);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [calendarMenuOpen, setCalendarMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchEvent = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/events/${identifier}/`);
      setEvent(res.data);
    } catch (err) {
      setEvent(null);
      setError(
        err.response?.status === 404
          ? 'This campus event could not be found.'
          : 'Unable to load event details right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    fetchEvent();
  }, [fetchEvent]);

  const qrPayload = event?.my_registration?.qr_payload;
  useEffect(() => {
    let active = true;
    if (!qrPayload) {
      return undefined;
    }
    QRCode.toDataURL(qrPayload, { width: 160, margin: 1 })
      .then((url) => {
        if (active) setMiniQrUrl(url);
      })
      .catch(() => {
        if (active) setMiniQrUrl('');
      });
    return () => {
      active = false;
    };
  }, [qrPayload]);

  const handleRegister = async () => {
    if (!event) return;
    setSubmittingReg(true);
    try {
      const res = await api.post(`/events/${event.id}/register/`, {
        note: noteInput.trim(),
        set_reminder: true,
        remind_before_minutes: 1440,
      });
      setEvent((prev) => ({
        ...prev,
        is_registered: true,
        attendees_count: res.data.attendees_count,
        spots_remaining: res.data.spots_remaining,
        my_registration: res.data.registration,
      }));
      setNoteInput('');
      setPassModalOpen(true);
      showToast(res.data?.message || 'Registration confirmed!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not register for this event.', 'error');
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleCancelRegistration = async () => {
    if (!event) return;
    setSubmittingReg(true);
    try {
      const res = await api.delete(`/events/${event.id}/register/`);
      setEvent((prev) => ({
        ...prev,
        is_registered: false,
        attendees_count: res.data.attendees_count,
        spots_remaining: res.data.spots_remaining,
        my_registration: null,
      }));
      setMiniQrUrl('');
      setCancelConfirmOpen(false);
      showToast(res.data?.message || 'Registration cancelled.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not cancel registration.', 'error');
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleSetReminder = async (minutes) => {
    if (!event) return;
    try {
      const res = await api.post(`/events/${event.id}/reminder/`, {
        remind_before_minutes: minutes,
      });
      setEvent((prev) => ({ ...prev, reminder: res.data?.reminder || null }));
      showToast(res.data?.message || 'Reminder saved!');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not set reminder.', 'error');
    }
  };

  const handleRemoveReminder = async () => {
    if (!event) return;
    try {
      await api.delete(`/events/${event.id}/reminder/`);
      setEvent((prev) => ({ ...prev, reminder: null }));
      showToast('Event reminder turned off.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not remove reminder.', 'error');
    }
  };

  const handleShare = async () => {
    const res = await shareCampusEvent(event);
    if (res.ok) {
      showToast(
        res.method === 'clipboard'
          ? 'Event link copied to clipboard!'
          : 'Event shared successfully.'
      );
    }
  };

  const handleDeleteEvent = async () => {
    if (!event) return;
    try {
      await api.delete(`/events/${event.id}/`);
      navigate('/events');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete event.', 'error');
      setDeleteConfirmOpen(false);
    }
  };

  const categoryMeta = getCategoryMeta(event?.category);
  const { month, day } = getBadgeParts(event);
  const capacityPct =
    event?.max_spots && event.max_spots > 0
      ? Math.min(100, Math.round((event.attendees_count / event.max_spots) * 100))
      : null;

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 bg-slate-900 text-white">
          <span
            className={`w-2 h-2 rounded-full ${
              toast.type === 'error' ? 'bg-rose-400' : 'bg-emerald-400'
            }`}
          />
          <span>{toast.message}</span>
        </div>
      )}

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            {/* Back Link */}
            <div className="flex items-center justify-between gap-3">
              <Link
                to="/events"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-xl bg-white border border-slate-100 shadow-xs transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Campus Events
              </Link>

              {event?.can_manage && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setManageModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <ClipboardList className="w-3.5 h-3.5 text-indigo-500" /> Manage Registrations
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-500" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirmOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div className="bg-white rounded-3xl p-6 border border-slate-100 space-y-4">
                <SkeletonShimmer className="h-64 rounded-2xl" />
                <SkeletonShimmer className="h-8 w-2/3" />
                <SkeletonShimmer className="h-24 rounded-2xl" />
              </div>
            ) : error || !event ? (
              <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-3">
                <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
                <h2 className="text-base font-bold text-slate-900">
                  {error || 'Event not found'}
                </h2>
                <Link
                  to="/events"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold"
                >
                  Return to Events Hub
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Main Event Card (8 cols) */}
                <div className="lg:col-span-8 bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)]">
                  {/* Hero Image */}
                  <div className="relative h-64 sm:h-72 bg-slate-900 overflow-hidden">
                    <img
                      src={
                        event.banner_image ||
                        'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1000&auto=format&fit=crop&q=80'
                      }
                      alt={event.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/25" />

                    <div className="absolute top-4 left-4 px-3 py-1.5 rounded-2xl bg-white/95 text-slate-900 text-center shadow-lg">
                      <span className="block text-[10px] font-extrabold uppercase tracking-wider text-rose-600">
                        {month}
                      </span>
                      <span className="block text-lg font-black leading-none text-slate-900">
                        {day}
                      </span>
                    </div>

                    <div className="absolute top-4 right-4 flex items-center gap-2 flex-wrap">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${categoryMeta.badgeClass}`}>
                        {categoryMeta.label}
                      </span>
                      {event.is_past && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-900/85 text-white">
                          Past Event
                        </span>
                      )}
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
                      <h1 className="text-xl sm:text-2xl font-extrabold leading-tight">
                        {event.title}
                      </h1>
                      <p className="text-xs sm:text-sm text-slate-200 mt-1">{event.short_desc}</p>
                    </div>
                  </div>

                  {/* Metadata & Description */}
                  <div className="p-6 space-y-6">
                    {/* Info Pills */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-400 uppercase">
                            Date & Time (IST)
                          </div>
                          <div className="text-xs font-bold text-slate-800 mt-0.5">
                            {formatEventDateTimeRange(event.start_date, event.end_date)}
                          </div>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 flex items-start gap-3">
                        <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-slate-400 uppercase">
                            Campus Venue
                          </div>
                          <div className="text-xs font-bold text-slate-800 mt-0.5">
                            {event.location}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* About */}
                    <div className="space-y-2">
                      <h2 className="text-sm font-bold text-slate-900">About this Event</h2>
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {event.description}
                      </p>
                    </div>

                    {/* Highlights */}
                    {Array.isArray(event.highlights) && event.highlights.length > 0 && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2.5">
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Event Highlights
                        </h3>
                        <ul className="space-y-1.5">
                          {event.highlights.map((item, idx) => (
                            <li
                              key={idx}
                              className="text-xs text-slate-700 flex items-start gap-2"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 shrink-0" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Tags & Organizer */}
                    <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-500">
                        Organized by{' '}
                        <span className="font-bold text-slate-800">{event.organizer}</span>
                        {event.contact_email && (
                          <a
                            href={`mailto:${event.contact_email}`}
                            className="ml-2 inline-flex items-center gap-1 text-indigo-600 hover:underline"
                          >
                            <Mail className="w-3 h-3" /> {event.contact_email}
                          </a>
                        )}
                      </div>

                      {Array.isArray(event.tags) && event.tags.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {event.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Action Column (4 cols) */}
                <div className="lg:col-span-4 space-y-4">
                  {/* Registration & Capacity Card */}
                  <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-emerald-600" />
                        <span className="text-sm font-bold text-slate-900">
                          {event.attendees_count} Participating
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-slate-500">
                        {event.max_spots ? `Limit: ${event.max_spots}` : 'Unlimited'}
                      </span>
                    </div>

                    {capacityPct !== null && (
                      <div className="space-y-1.5">
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              capacityPct >= 90 ? 'bg-[#ee6963]' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${capacityPct}%` }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-500 flex justify-between">
                          <span>{capacityPct}% filled</span>
                          <span>
                            {event.spots_remaining === 0
                              ? 'Event full'
                              : `${event.spots_remaining} spots left`}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Registration State */}
                    {event.is_registered ? (
                      <div className="space-y-3">
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
                          {miniQrUrl ? (
                            <img
                              src={miniQrUrl}
                              alt="QR Pass preview"
                              className="w-14 h-14 rounded-xl bg-white p-1 border border-emerald-200 shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center shrink-0">
                              <QrCode className="w-7 h-7 text-emerald-600" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-emerald-800">
                              Your Digital Pass is Ready
                            </div>
                            <div className="text-[11px] font-mono text-emerald-700 truncate mt-0.5">
                              {event.my_registration?.ticket_code}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPassModalOpen(true)}
                          className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <QrCode className="w-4 h-4" /> View QR Entry Pass
                        </button>

                        {!event.is_past && (
                          <button
                            type="button"
                            onClick={() => setCancelConfirmOpen(true)}
                            className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Cancel Registration
                          </button>
                        )}
                      </div>
                    ) : event.is_past ? (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-500 text-center">
                        This event has ended. Registrations are closed.
                      </div>
                    ) : !event.registration_open ? (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-800 text-center">
                        Registrations are currently paused by the organizer.
                      </div>
                    ) : event.is_full ? (
                      <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 text-center">
                        Maximum participant capacity reached.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <input
                          type="text"
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Optional note / team name..."
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
                        />
                        <button
                          type="button"
                          disabled={submittingReg}
                          onClick={handleRegister}
                          className="w-full py-3 px-4 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-md transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                        >
                          {submittingReg ? 'Generating QR Pass...' : 'Register & Get QR Pass'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Calendar, Reminder & Share Card */}
                  <div className="bg-white rounded-3xl p-5 border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] space-y-3">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Sync, Remind & Share
                    </h3>

                    {/* Calendar Dropdown / Buttons */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setCalendarMenuOpen((p) => !p)}
                        className="w-full py-2.5 px-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 text-xs font-bold text-slate-800 flex items-center justify-between cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-2">
                          <CalendarPlus className="w-4 h-4 text-indigo-600" /> Add to Calendar
                        </span>
                        <span className="text-[11px] text-slate-400">Google • Outlook • .ics</span>
                      </button>

                      {calendarMenuOpen && (
                        <div className="mt-2 p-2 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1">
                          <a
                            href={buildGoogleCalendarUrl(event)}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full px-3 py-2 rounded-xl hover:bg-white text-xs font-semibold text-slate-700 flex items-center justify-between"
                          >
                            <span>Google Calendar</span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          </a>
                          <a
                            href={buildOutlookCalendarUrl(event)}
                            target="_blank"
                            rel="noreferrer"
                            className="w-full px-3 py-2 rounded-xl hover:bg-white text-xs font-semibold text-slate-700 flex items-center justify-between"
                          >
                            <span>Outlook Calendar</span>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              downloadEventICS(event);
                              setCalendarMenuOpen(false);
                              showToast('Downloaded .ics calendar invite!');
                            }}
                            className="w-full px-3 py-2 rounded-xl hover:bg-white text-xs font-semibold text-slate-700 flex items-center justify-between cursor-pointer"
                          >
                            <span>Download .ics (Apple / Desktop)</span>
                            <Download className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Reminders */}
                    {!event.is_past && (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                            {event.reminder?.is_active ? (
                              <BellRing className="w-3.5 h-3.5 text-amber-500" />
                            ) : (
                              <Bell className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            Event Reminder
                          </span>
                          {event.reminder?.is_active && (
                            <button
                              type="button"
                              onClick={handleRemoveReminder}
                              className="text-[11px] font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <BellOff className="w-3 h-3" /> Turn off
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {REMINDER_OPTIONS.map((opt) => {
                            const selected =
                              event.reminder?.is_active &&
                              event.reminder?.remind_before_minutes === opt.minutes;
                            return (
                              <button
                                key={opt.minutes}
                                type="button"
                                onClick={() => handleSetReminder(opt.minutes)}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Share Button */}
                    <button
                      type="button"
                      onClick={handleShare}
                      className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                    >
                      <Share2 className="w-4 h-4" /> Share Event Link
                    </button>
                  </div>
                </div>
              </div>
            )}
          </PageReveal>
        </div>
      </main>

      {/* Modals */}
      <EventPassModal
        isOpen={passModalOpen}
        onClose={() => setPassModalOpen(false)}
        event={event}
        user={user}
        profile={profile}
      />

      <EventFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        initialEvent={event}
        onSaved={(updated) => {
          setEvent(updated);
          showToast('Event details updated!');
        }}
      />

      <ManageRegistrationsModal
        isOpen={manageModalOpen}
        onClose={() => setManageModalOpen(false)}
        event={event}
        onToast={showToast}
        onEventUpdated={(partial) => setEvent((prev) => (prev ? { ...prev, ...partial } : prev))}
      />

      {/* Cancel Registration Confirm */}
      <MotionModal
        isOpen={cancelConfirmOpen}
        onClose={() => setCancelConfirmOpen(false)}
        maxWidth="max-w-sm"
      >
        <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4">
          <h3 className="font-bold text-base text-slate-900">Cancel Registration?</h3>
          <p className="text-xs text-slate-600">
            Your QR digital pass (<span className="font-mono">{event?.my_registration?.ticket_code}</span>) will be deactivated and your spot will open for other GBU students.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelConfirmOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Keep Pass
            </button>
            <button
              type="button"
              disabled={submittingReg}
              onClick={handleCancelRegistration}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {submittingReg ? 'Cancelling...' : 'Cancel Registration'}
            </button>
          </div>
        </div>
      </MotionModal>

      {/* Delete Event Confirm */}
      <MotionModal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        maxWidth="max-w-sm"
      >
        <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 space-y-4">
          <h3 className="font-bold text-base text-slate-900">Delete Event?</h3>
          <p className="text-xs text-slate-600">
            Deleting <span className="font-bold">{event?.title}</span> permanently removes the event and all participant registrations.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Keep Event
            </button>
            <button
              type="button"
              onClick={handleDeleteEvent}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
            >
              Delete Event
            </button>
          </div>
        </div>
      </MotionModal>
    </div>
  );
}
