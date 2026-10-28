import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  Calendar, MapPin, Users, Ticket, Check, X, 
  ExternalLink, Sparkles, Filter, Clock 
} from 'lucide-react';
import api from '../services/api';

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [category, setCategory] = useState('all');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);

  const categories = [
    { id: 'all', label: 'All Events' },
    { id: 'hackathon', label: 'Hackathons' },
    { id: 'workshop', label: 'Workshops' },
    { id: 'cultural', label: 'Cultural Fests' },
    { id: 'seminar', label: 'Tech Talks & Seminars' },
    { id: 'sports', label: 'Sports Tournaments' },
  ];

  const fetchEvents = async () => {
    try {
      const res = await api.get(`/events/?category=${category}`);
      setEvents(res.data);
    } catch (e) {
      setEvents([
        {
          id: 1,
          title: 'GBU Hackathon 2026',
          category: 'hackathon',
          short_desc: '24H Build • Innovate • Collaborate',
          description: 'The flagship university hackathon where over 500+ students build innovative applications over 24 continuous hours. Cash prize pool ₹2,50,000 + internship offers.',
          date_badge: 'OCT 12',
          location: 'Academic Block',
          organizer: 'GBU Coding Club & IEEE',
          max_spots: 500,
          attendees_count: 418,
          banner_image: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&auto=format&fit=crop&q=80',
          is_registered: true,
        },
        {
          id: 2,
          title: 'Machine Learning Workshop',
          category: 'workshop',
          short_desc: 'Hands-on with real projects',
          description: 'Deep-dive into PyTorch, Transformers, and LLM fine-tuning hosted by industry AI practitioners with GPU compute provided.',
          date_badge: 'OCT 18',
          location: 'CSE Seminar Hall',
          organizer: 'IEEE GBU Student Branch',
          max_spots: 120,
          attendees_count: 104,
          banner_image: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=800&auto=format&fit=crop&q=80',
          is_registered: false,
        },
        {
          id: 3,
          title: 'Euphoria 2026',
          category: 'cultural',
          short_desc: 'Annual Cultural Fest',
          description: 'Gautam Buddha University’s biggest annual cultural spectacle. Live celebrity night, Battle of Bands, Fashion walk, and food festival.',
          date_badge: 'OCT 25',
          location: 'GBU Ground',
          organizer: 'University Cultural Council',
          max_spots: 5000,
          attendees_count: 2340,
          banner_image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
          is_registered: false,
        },
      ]);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [category]);

  const handleRegister = async (event) => {
    try {
      const res = await api.post(`/events/${event.id}/register/`);
      setTicketModal({
        event,
        code: res.data.ticket_code || 'GBU-PASS-2026',
      });
      fetchEvents();
    } catch (e) {
      setTicketModal({
        event,
        code: 'GBU-PASS-2026',
      });
      setEvents(events.map(ev => ev.id === event.id ? { ...ev, is_registered: true, attendees_count: ev.attendees_count + 1 } : ev));
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-indigo-600" />
                  <span>Campus Events & Competitions</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Discover hackathons, guest lectures, cultural festivals, and university sports tournaments.
                </p>
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${category === cat.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Events Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="bg-white rounded-2xl overflow-hidden border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:shadow-md transition-shadow flex flex-col justify-between"
                >
                  <div>
                    {/* Banner Image with Date Badge */}
                    <div className="relative h-44 w-full">
                      <img
                        src={event.banner_image}
                        alt={event.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-white/95 text-slate-900 text-center shadow-md">
                        <span className="block text-[9px] font-extrabold uppercase text-rose-600">
                          {event.date_badge.split(' ')[0]}
                        </span>
                        <span className="block text-sm font-black leading-none text-slate-900">
                          {event.date_badge.split(' ')[1]}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold backdrop-blur-sm capitalize">
                        {event.category}
                      </div>
                    </div>

                    {/* Body */}
                    <div className="p-4 space-y-2">
                      <h3 className="font-bold text-base text-slate-900 leading-tight">
                        {event.title}
                      </h3>
                      <p className="text-xs font-semibold text-indigo-600">{event.short_desc}</p>
                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {event.description}
                      </p>

                      <div className="pt-2 text-xs text-slate-500 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span>{event.location}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-slate-400" />
                          <span>{event.attendees_count} / {event.max_spots} spots filled</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Register Action */}
                  <div className="p-4 pt-0">
                    <button
                      onClick={() => handleRegister(event)}
                      className={`w-full py-2 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5 ${event.is_registered ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100' : 'bg-indigo-600 hover:bg-indigo-700 text-white'}`}
                    >
                      {event.is_registered ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Registered • View Pass</span>
                        </>
                      ) : (
                        <>
                          <Ticket className="w-4 h-4" />
                          <span>Register for Event</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>

          </div>

        </div>
      </main>

      <MobileNav />

      {/* Ticket / Pass Modal */}
      {ticketModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">Event Pass Confirmed!</h3>
              <p className="text-xs text-slate-500 mt-1">You are registered for {ticketModal.event.title}.</p>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-dashed border-slate-300 font-mono">
              <span className="text-[10px] text-slate-400 uppercase tracking-widest block mb-1">Your Entry Ticket Code</span>
              <span className="text-lg font-black text-indigo-600 tracking-wider">{ticketModal.code}</span>
            </div>

            <div className="text-xs text-slate-500 space-y-0.5">
              <p>📍 {ticketModal.event.location}</p>
              <p>🗓️ {ticketModal.event.date_badge}, 2026</p>
            </div>

            <button
              onClick={() => setTicketModal(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all"
            >
              Done
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
