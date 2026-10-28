import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Search, Sun, Cloud, CloudRain, CloudSun, Bell, CheckCircle2, 
  UserCheck, LogOut, X, ArrowRight,
  BookOpen, Calendar, Flag, Users, FileText
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

export default function Header() {
  const { user, profile, setAuthModalOpen, setAuthMode, logout } = useAuth();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsData, setNotificationsData] = useState({ unread_count: 3, notifications: [] });
  const [personaMenuOpen, setPersonaMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const weatherPresets = [
    { temp: '26°C', condition: 'Sunny', icon: Sun, iconClass: 'text-amber-500 fill-amber-400', bgClass: 'bg-amber-50/70 border-amber-200/60' },
    { temp: '24°C', condition: 'Cloudy', icon: Cloud, iconClass: 'text-slate-500 fill-slate-200', bgClass: 'bg-slate-100/70 border-slate-200/60' },
    { temp: '22°C', condition: 'Rainy', icon: CloudRain, iconClass: 'text-blue-500 fill-blue-200', bgClass: 'bg-blue-50/70 border-blue-200/60' },
    { temp: '25°C', condition: 'Partly Cloudy', icon: CloudSun, iconClass: 'text-amber-500', bgClass: 'bg-amber-50/60 border-amber-100/80' },
  ];
  const [weatherIdx, setWeatherIdx] = useState(0);
  const currentWeather = weatherPresets[weatherIdx];
  const WeatherIcon = currentWeather.icon;

  const cycleWeather = () => {
    setWeatherIdx((prev) => (prev + 1) % weatherPresets.length);
  };

  const searchRef = useRef(null);
  const notifRef = useRef(null);
  const personaRef = useRef(null);

  // Fetch notifications
  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications/');
        setNotificationsData(res.data);
      } catch (e) {
        // Fallback demo notifications
        setNotificationsData({
          unread_count: 2,
          notifications: [
            { id: 1, title: 'Exam Schedule Out', message: 'MSE 2026 Timetable has been released by SOICT', created_at: '2 hours ago', is_read: false },
            { id: 2, title: 'Hackathon Alert', message: 'GBU Hackathon 2026 registration closing in 48 hours', created_at: '5 hours ago', is_read: false },
            { id: 3, title: 'riya.sharma liked your post', message: 'Liked your photography post', created_at: '1 day ago', is_read: true },
          ]
        });
      }
    };
    fetchNotifications();
  }, []);

  // Global search debounce
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      setSearchResults(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.get(`/search/?q=${encodeURIComponent(searchQuery)}`);
        setSearchResults(res.data);
        setSearchOpen(true);
      } catch (err) {
        console.error(err);
      } finally {
        setIsSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Click outside listener
  useEffect(() => {
    function handleClickOutside(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotificationsOpen(false);
      if (personaRef.current && !personaRef.current.contains(e.target)) setPersonaMenuOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAllNotificationsRead = async () => {
    try {
      await api.patch('/notifications/');
      setNotificationsData(prev => ({
        ...prev,
        unread_count: 0,
        notifications: prev.notifications.map(n => ({ ...n, is_read: true }))
      }));
    } catch (e) {
      setNotificationsData(prev => ({
        ...prev,
        unread_count: 0,
        notifications: prev.notifications.map(n => ({ ...n, is_read: true }))
      }));
    }
  };

  const handleSearchSelect = (type, idOrSlug) => {
    setSearchOpen(false);
    setSearchQuery('');
    if (type === 'people') navigate(`/profile/${idOrSlug}`);
    else if (type === 'community') navigate(`/communities`);
    else if (type === 'club') navigate(`/clubs`);
    else if (type === 'event') navigate(`/events`);
    else if (type === 'library') navigate(`/library`);
    else if (type === 'notice') navigate(`/notices`);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-4">
        
        {/* Brand / Logo */}
        <Link to="/" className="flex items-center gap-2 sm:gap-3 shrink-0 group">
          <img
            src="/images/logo.png"
            alt="GBUverse Logo"
            className="w-10 h-10 sm:w-14 sm:h-14 object-contain group-hover:scale-105 transition-transform duration-200 drop-shadow-xs"
          />
          <span className="font-extrabold text-xl sm:text-2xl tracking-tight text-slate-900 leading-none">
            GBUverse
          </span>
        </Link>

        {/* Global Search Bar (Matches Screenshot) */}
        <div ref={searchRef} className="relative flex-1 max-w-xl hidden md:block">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search for people, posts, clubs, events, notes..."
              className="w-full pl-11 pr-10 py-2.5 bg-slate-50 hover:bg-slate-100/70 focus:bg-white text-sm text-slate-800 placeholder-slate-400 rounded-full border border-transparent focus:border-indigo-400 focus:outline-none focus:ring-3 focus:ring-indigo-100 transition-all duration-200"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Search Results Dropdown */}
          {searchOpen && searchResults && (
            <div className="absolute left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 max-h-[480px] overflow-y-auto">
              <div className="p-3 bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider flex justify-between items-center">
                <span>Search Results for "{searchQuery}"</span>
                <span className="text-indigo-600 font-medium">{searchResults.total_results} results found</span>
              </div>

              {searchResults.total_results === 0 ? (
                <div className="p-8 text-center text-slate-400 text-sm">
                  No campus items match "{searchQuery}". Try searching for CSE, Hackathon, or IEEE.
                </div>
              ) : (
                <div className="p-2 space-y-4">
                  {/* People */}
                  {searchResults.people?.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-indigo-500" /> Students & Faculty
                      </div>
                      {searchResults.people.map(p => (
                        <div 
                          key={p.id}
                          onClick={() => handleSearchSelect('people', p.username)}
                          className="px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center justify-between transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <img src={p.avatar} alt={p.display_name} className="w-8 h-8 rounded-full object-cover" />
                            <div>
                              <div className="text-sm font-semibold text-slate-800 flex items-center gap-1">
                                {p.display_name}
                                {p.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white" />}
                              </div>
                              <div className="text-xs text-slate-500">{p.department} • {p.academic_year}</div>
                            </div>
                          </div>
                          <span className="text-xs text-indigo-600 font-medium">View</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Events */}
                  {searchResults.events?.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-amber-500" /> Events
                      </div>
                      {searchResults.events.map(ev => (
                        <div 
                          key={ev.id}
                          onClick={() => handleSearchSelect('event', ev.id)}
                          className="px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{ev.title}</div>
                            <div className="text-xs text-slate-500">{ev.date_badge} • {ev.location}</div>
                          </div>
                          <span className="text-xs text-indigo-600 font-medium">Details</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Clubs */}
                  {searchResults.clubs?.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Flag className="w-3.5 h-3.5 text-emerald-500" /> Official Clubs
                      </div>
                      {searchResults.clubs.map(c => (
                        <div 
                          key={c.id}
                          onClick={() => handleSearchSelect('club', c.code)}
                          className="px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{c.name}</div>
                            <div className="text-xs text-slate-500">{c.tagline}</div>
                          </div>
                          <span className="text-xs text-indigo-600 font-medium">Explore</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Library */}
                  {searchResults.library?.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-blue-500" /> Academic Resources
                      </div>
                      {searchResults.library.map(l => (
                        <div 
                          key={l.id}
                          onClick={() => handleSearchSelect('library', l.id)}
                          className="px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{l.title}</div>
                            <div className="text-xs text-slate-500">{l.subject} • {l.year_semester}</div>
                          </div>
                          <span className="text-xs text-indigo-600 font-medium">Download</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Notices */}
                  {searchResults.notices?.length > 0 && (
                    <div>
                      <div className="px-3 py-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-rose-500" /> University Notices
                      </div>
                      {searchResults.notices.map(n => (
                        <div 
                          key={n.id}
                          onClick={() => handleSearchSelect('notice', n.id)}
                          className="px-3 py-2 hover:bg-slate-50 rounded-xl cursor-pointer flex items-center justify-between"
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-800">{n.title}</div>
                            <div className="text-xs text-slate-500">{n.summary?.slice(0, 70)}...</div>
                          </div>
                          <span className="text-xs text-indigo-600 font-medium">Read</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Header Controls (Weather, Bell, User Profile / Switcher) */}
        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          
          {/* Mobile Search Icon Toggle */}
          <button
            onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
            className="md:hidden p-2 rounded-full hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
            title="Search"
            aria-label="Toggle mobile search"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Weather Widget (Displays condition: Sunny, Cloudy, Rainy) */}
          <button
            onClick={cycleWeather}
            title="Click to toggle campus weather condition"
            className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full ${currentWeather.bgClass} border text-xs sm:text-sm cursor-pointer transition-all hover:scale-105 active:scale-95 shadow-xs select-none`}
          >
            <WeatherIcon className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${currentWeather.iconClass}`} />
            <span className="font-bold text-slate-800 text-xs sm:text-sm">{currentWeather.temp}</span>
            <span className="text-slate-600 text-xs font-medium hidden sm:inline">{currentWeather.condition}</span>
          </button>


          {/* Notifications Bell (Matches Screenshot) */}
          <div ref={notifRef} className="relative">
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              className="relative p-2.5 rounded-full hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-colors"
              title="Campus Notifications"
            >
              <Bell className="w-5 h-5" />
              {notificationsData.unread_count > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-rose-500 rounded-full ring-2 ring-white"></span>
              )}
            </button>

            {/* Notifications Popover */}
            {notificationsOpen && (
              <div className="absolute right-0 mt-3 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50">
                <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-slate-900">Notifications</h3>
                    {notificationsData.unread_count > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-600">
                        {notificationsData.unread_count} new
                      </span>
                    )}
                  </div>
                  {notificationsData.unread_count > 0 && (
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                    >
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
                  {notificationsData.notifications && notificationsData.notifications.length > 0 ? (
                    notificationsData.notifications.map((item) => (
                      <div 
                        key={item.id} 
                        className={`p-3.5 hover:bg-slate-50/80 transition-colors flex gap-3 ${!item.is_read ? 'bg-indigo-50/30' : ''}`}
                      >
                        <div className="w-2 h-2 mt-2 rounded-full shrink-0" style={{ backgroundColor: item.is_read ? '#cbd5e1' : '#ee6963' }}></div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800">{item.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{item.message}</p>
                          <span className="text-[10px] text-slate-400 mt-1 block">Campus Alert</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center text-sm text-slate-400">
                      No notifications yet!
                    </div>
                  )}
                </div>

                <div className="p-3 bg-slate-50 border-t border-slate-100 text-center">
                  <Link 
                    to="/notices" 
                    onClick={() => setNotificationsOpen(false)}
                    className="text-xs text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                  >
                    View official university circulars <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* User Profile Avatar & Persona Switcher */}
          <div ref={personaRef} className="relative">
            <button
              onClick={() => setPersonaMenuOpen(!personaMenuOpen)}
              className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-indigo-100 transition-all"
            >
              <img
                src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                alt={profile?.display_name || user?.username || 'User'}
                className="w-9 h-9 rounded-full object-cover border border-slate-200"
              />
            </button>

            {/* Profile Dropdown */}
            {personaMenuOpen && (
              <div className="absolute right-0 mt-3 w-64 max-w-[calc(100vw-1.5rem)] bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                {/* Active User Header */}
                <div className="p-4 border-b border-slate-100 bg-slate-50/60">
                  <div className="flex items-center gap-3">
                    <img
                      src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                      alt=""
                      className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-xs"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-sm truncate flex items-center gap-1">
                        {profile?.display_name || user?.username}
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white shrink-0" />
                      </div>
                      <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#ee6963]/10 text-[#ee6963] capitalize">
                        {user?.role || 'Student'} • {profile?.academic_year || '3rd Year'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Profile Links: My Student Profile & Sign Out Only */}
                <div className="p-2 space-y-1">
                  <Link
                    to="/profile"
                    onClick={() => setPersonaMenuOpen(false)}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 rounded-xl transition-colors"
                  >
                    <UserCheck className="w-4 h-4 text-slate-400" /> My Student Profile
                  </Link>
                  <button
                    onClick={() => {
                      logout();
                      setPersonaMenuOpen(false);
                      navigate('/register');
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" /> Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Mobile Search Bar Drawer */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 pt-1 border-t border-slate-100 bg-white animate-in slide-in-from-top-2 duration-150">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search campus feed, clubs, notes..."
              className="w-full pl-10 pr-9 py-2 bg-slate-50 focus:bg-white text-xs text-slate-800 placeholder-slate-400 rounded-xl border border-slate-200 focus:border-[#ee6963] focus:outline-none"
            />
            <button
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchQuery('');
                setSearchOpen(false);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
