import React, { useState, useEffect, useCallback } from 'react';
import { Calendar, Plus, Search, AlertCircle } from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import EventCard from '../components/events/EventCard';
import EventPassModal from '../components/events/EventPassModal';
import EventFormModal from '../components/events/EventFormModal';
import { PageReveal, SkeletonShimmer, StaggerCard } from '../components/common/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { EVENT_CATEGORIES } from '../utils/eventUtils';

export default function EventsPage() {
  const { user, profile } = useAuth();
  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState({ upcoming: 0, past: 0, my: 0, organizing: 0 });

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
    } catch {
      setEvents([]);
      setError('Unable to load campus events right now.');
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

  const handleEventCreated = (createdEvent) => {
    showToast(`Published "${createdEvent.title}"!`);
    fetchEvents();
  };

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', count: counts.upcoming },
    { id: 'past', label: 'Past', count: counts.past },
    { id: 'my', label: 'My Events', count: counts.my },
    ...(counts.organizing > 0
      ? [{ id: 'organizing', label: 'Created', count: counts.organizing }]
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
            {/* Minimal Header + Create Button */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Campus Events
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Hackathons, workshops, fests, sports & competitions at GBU
                </p>
              </div>

              <button
                type="button"
                onClick={() => setFormModalOpen(true)}
                className="self-start sm:self-auto px-4 py-2.5 rounded-2xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-all active:scale-[0.98] cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" /> Create Event
              </button>
            </div>

            {/* Minimal Controls Card */}
            <div className="bg-white rounded-3xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3.5">
              {/* Row 1: Tabs + Search + Sort */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100/80 overflow-x-auto no-scrollbar">
                  {tabs.map((tab) => {
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-500 hover:text-slate-900'
                        }`}
                      >
                        <span>{tab.label}</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            active ? 'text-[#ee6963]' : 'text-slate-400'
                          }`}
                        >
                          {tab.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 flex-1 lg:max-w-md">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search events, venues..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 focus:bg-white border border-slate-200/80 focus:border-[#ee6963] focus:outline-none text-xs text-slate-800 transition-colors"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setAvailability((prev) => (prev === 'open' ? 'all' : 'open'))}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                      availability === 'open'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                        : 'bg-slate-50 border-slate-200/80 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Open only
                  </button>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort events"
                    className="px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-600 focus:outline-none"
                  >
                    <option value="soonest">Soonest</option>
                    <option value="popular">Popular</option>
                    <option value="newest">Newest</option>
                  </select>
                </div>
              </div>

              {/* Row 2: Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {EVENT_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                        active
                          ? 'bg-[#ee6963] text-white'
                          : 'bg-slate-100/70 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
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
                <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">{error}</p>
                <button
                  type="button"
                  onClick={fetchEvents}
                  className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold cursor-pointer hover:bg-[#db4d46]"
                >
                  Retry
                </button>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-3xl overflow-hidden border border-slate-100 p-3 space-y-3"
                  >
                    <SkeletonShimmer className="h-44 rounded-2xl" />
                    <div className="flex items-center justify-between gap-2 px-1">
                      <SkeletonShimmer className="h-3.5 w-28" />
                      <SkeletonShimmer className="h-7 w-16 rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="bg-white rounded-3xl p-12 border border-slate-100 text-center space-y-3">
                <Calendar className="w-9 h-9 text-slate-300 mx-auto" />
                <h3 className="text-sm font-bold text-slate-900">
                  {activeTab === 'my'
                    ? 'No registered events yet'
                    : 'No events match your filters'}
                </h3>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {activeTab !== 'upcoming' ? (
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
                      Browse Upcoming
                    </button>
                  ) : (
                    (selectedCategory !== 'all' || search || availability !== 'all') && (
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
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {events.map((event, idx) => (
                  <StaggerCard key={event.id} index={idx}>
                    <EventCard
                      event={event}
                      busyEventId={busyEventId}
                      onRegister={handleRegister}
                      onOpenPass={(ev) => setPassEvent(ev)}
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

      {/* Create Event Modal (Available to all authenticated users) */}
      <EventFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        onSaved={handleEventCreated}
      />
    </div>
  );
}
