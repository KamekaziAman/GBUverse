import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Plus,
  Search,
  Sparkles,
  Ticket,
  Clock,
  History,
  ShieldCheck,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import EventCard from '../components/events/EventCard';
import EventPassModal from '../components/events/EventPassModal';
import EventFormModal from '../components/events/EventFormModal';
import { PageReveal, SkeletonShimmer, StaggerCard } from '../components/common/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  EVENT_CATEGORIES,
  isAuthorizedOrganizer,
  shareCampusEvent,
} from '../utils/eventUtils';

export default function EventsPage() {
  const { user, profile } = useAuth();
  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, past: 0, my: 0, organizing: 0 });
  const [canCreateEvent, setCanCreateEvent] = useState(() => isAuthorizedOrganizer(user));

  const [activeTab, setActiveTab] = useState('upcoming');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [availability, setAvailability] = useState('all');
  const [sortBy, setSortBy] = useState('soonest');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyEventId, setBusyEventId] = useState(null);

  const [passEvent, setPassEvent] = useState(null);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        tab: activeTab,
        category: selectedCategory,
        availability,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (sortBy && sortBy !== 'soonest') params.set('sort', sortBy);

      const res = await api.get(`/events/?${params.toString()}`);
      const list = Array.isArray(res.data) ? res.data : (res.data?.events || []);
      setEvents(list);
      if (res.data?.counts) setCounts(res.data.counts);
      if (typeof res.data?.permissions?.can_create_event === 'boolean') {
        setCanCreateEvent(res.data.permissions.can_create_event);
      }
    } catch {
      setEvents([]);
      setError('Unable to load campus events right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedCategory, availability, debouncedSearch, sortBy]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const handleRegister = async (event) => {
    setBusyEventId(event.id);
    try {
      const res = await api.post(`/events/${event.id}/register/`, {});
      const updatedFields = {
        is_registered: true,
        attendees_count: res.data.attendees_count,
        spots_remaining: res.data.spots_remaining,
        my_registration: res.data.registration,
      };
      setEvents((prev) =>
        prev.map((ev) => (ev.id === event.id ? { ...ev, ...updatedFields } : ev))
      );
      setCounts((prev) => ({ ...prev, my: prev.my + (res.data?.already_registered ? 0 : 1) }));
      setPassEvent({ ...event, ...updatedFields });
      showToast(res.data?.message || `Registered for ${event.title}!`);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not complete registration.', 'error');
    } finally {
      setBusyEventId(null);
    }
  };

  const handleToggleReminder = async (event) => {
    const isActive = Boolean(event.reminder?.is_active);
    try {
      if (isActive) {
        await api.delete(`/events/${event.id}/reminder/`);
        setEvents((prev) =>
          prev.map((ev) => (ev.id === event.id ? { ...ev, reminder: null } : ev))
        );
        showToast(`Reminder turned off for ${event.title}.`);
      } else {
        const res = await api.post(`/events/${event.id}/reminder/`, {
          remind_before_minutes: 1440,
        });
        setEvents((prev) =>
          prev.map((ev) => (ev.id === event.id ? { ...ev, reminder: res.data?.reminder } : ev))
        );
        showToast(res.data?.message || 'Event reminder enabled.');
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update reminder.', 'error');
    }
  };

  const handleShare = async (event) => {
    const res = await shareCampusEvent(event);
    if (res.ok) {
      showToast(
        res.method === 'clipboard'
          ? 'Event link copied to clipboard!'
          : 'Event shared successfully.'
      );
    }
  };

  const handleEventCreated = (createdEvent) => {
    showToast(`Published "${createdEvent.title}"!`);
    fetchEvents();
  };

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming, icon: Clock },
    { id: 'past', label: 'Past', count: counts.past, icon: History },
    { id: 'my', label: 'My Events', count: counts.my, icon: Ticket },
    ...(canCreateEvent
      ? [{ id: 'organizing', label: 'Organizing', count: counts.organizing, icon: ShieldCheck }]
      : []),
  ];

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
            {/* Hero Header */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-9 h-9 rounded-2xl bg-rose-50 text-[#ee6963] flex items-center justify-center">
                    <Calendar className="w-5 h-5" />
                  </span>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Campus Events Hub
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> QR Passes & Calendar Sync
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1.5">
                  Discover hackathons, workshops, Euphoria cultural fests, sports meets, and student competitions across GBU.
                </p>
              </div>

              {canCreateEvent && (
                <button
                  type="button"
                  onClick={() => setFormModalOpen(true)}
                  className="px-4 py-2.5 rounded-2xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" /> Create Event
                </button>
              )}
            </div>

            {/* Tabs + Search + Filter Controls */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
              {/* Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 overflow-x-auto no-scrollbar">
                  {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#ee6963]' : ''}`} />
                        <span>{tab.label}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                            active
                              ? 'bg-rose-50 text-[#ee6963]'
                              : 'bg-slate-200/70 text-slate-600'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Availability & Sort */}
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </div>
                  <select
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                    aria-label="Filter by availability"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none"
                  >
                    <option value="all">All Availability</option>
                    <option value="open">Open Spots Only</option>
                  </select>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort events"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none"
                  >
                    <option value="soonest">Sort: Chronological</option>
                    <option value="popular">Sort: Most Popular</option>
                    <option value="newest">Sort: Recently Added</option>
                  </select>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search events by title, venue, organizer, or tag (e.g. Hackathon, Sports, Auditorium)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100/70 focus:bg-white border border-slate-200/80 focus:border-[#ee6963] focus:outline-none text-xs sm:text-sm text-slate-800 transition-colors"
                />
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {EVENT_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 border ${
                        active
                          ? 'bg-[#ee6963] text-white border-[#ee6963] shadow-xs'
                          : 'bg-slate-50 text-slate-600 border-slate-200/70 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Events Grid */}
            {error ? (
              <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center space-y-3">
                <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">{error}</p>
                <button
                  type="button"
                  onClick={fetchEvents}
                  className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold cursor-pointer hover:bg-[#db4d46]"
                >
                  Try Again
                </button>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-3xl overflow-hidden border border-slate-100 p-3 space-y-3"
                  >
                    <SkeletonShimmer className="h-44 rounded-2xl" />
                    <div className="flex items-center justify-between gap-2 px-1">
                      <SkeletonShimmer className="h-4 w-28" />
                      <SkeletonShimmer className="h-8 w-20 rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-3">
                <Calendar className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">
                  {activeTab === 'my'
                    ? 'You have not registered for any events yet'
                    : activeTab === 'past'
                    ? 'No past events match your filters'
                    : 'No campus events found'}
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  {activeTab === 'my'
                    ? 'Explore upcoming hackathons, workshops, and fests to grab your QR digital pass.'
                    : 'Try clearing your search query or switching categories.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {activeTab !== 'upcoming' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('upcoming');
                        setSelectedCategory('all');
                        setSearch('');
                        setAvailability('all');
                      }}
                      className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold cursor-pointer hover:bg-[#db4d46]"
                    >
                      Browse Upcoming Events
                    </button>
                  )}
                  {(selectedCategory !== 'all' || search || availability !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('all');
                        setSearch('');
                        setAvailability('all');
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer hover:bg-slate-200"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {events.map((event, idx) => (
                  <StaggerCard key={event.id} index={idx}>
                    <EventCard
                      event={event}
                      busyEventId={busyEventId}
                      onRegister={handleRegister}
                      onOpenPass={(ev) => setPassEvent(ev)}
                      onToggleReminder={handleToggleReminder}
                      onShare={handleShare}
                    />
                  </StaggerCard>
                ))}
              </div>
            )}
          </PageReveal>
        </div>
      </main>

      {/* QR Digital Pass Modal */}
      <EventPassModal
        isOpen={Boolean(passEvent)}
        onClose={() => setPassEvent(null)}
        event={passEvent}
        user={user}
        profile={profile}
      />

      {/* Create Event Modal (Organizers Only) */}
      <EventFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        onSaved={handleEventCreated}
      />
    </div>
  );
}
