import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  ExternalLink,
  Monitor,
  Moon,
  Palette,
  Shield,
  ShieldBan,
  Sun,
  User,
  Settings as SettingsIcon,
  Sparkles,
} from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import { PageReveal } from '../components/common/MotionPrimitives';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../utils/motionPresets';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import api from '../services/api';

export default function SettingsPage() {
  const { user, profile } = useAuth();
  const { theme, resolvedTheme, isDark, setTheme, toggleDarkMode } = useTheme();
  const [activeTab, setActiveTab] = useState('appearance'); // 'appearance' | 'account' | 'safety'

  const [blockedUsers, setBlockedUsers] = useState([]);
  const [blockedLoading, setBlockedLoading] = useState(false);

  useEffect(() => {
    if (activeTab !== 'safety') return;
    setBlockedLoading(true);
    api
      .get('/moderation/blocked/')
      .then((res) => setBlockedUsers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setBlockedUsers([]))
      .finally(() => setBlockedLoading(false));
  }, [activeTab]);

  const handleUnblock = async (username) => {
    try {
      await api.post(`/moderation/block/${username}/`);
      setBlockedUsers((prev) => prev.filter((u) => u.username !== username));
    } catch {
      // Ignore error
    }
  };

  const themeOptions = [
    {
      id: 'light',
      title: 'Daylight Campus',
      subtitle: 'Crisp white cards on soft campus backdrop',
      icon: Sun,
      previewBg: 'bg-slate-100',
      previewCard: 'bg-white border-slate-200',
      previewText: 'bg-slate-800',
      previewSub: 'bg-slate-300',
    },
    {
      id: 'amoled',
      title: 'AMOLED Black',
      subtitle: 'True #000000 black canvas for OLED displays',
      icon: Moon,
      previewBg: 'bg-black',
      previewCard: 'bg-[#0a0a0c] border-zinc-800',
      previewText: 'bg-zinc-100',
      previewSub: 'bg-zinc-700',
    },
    {
      id: 'system',
      title: 'System Default',
      subtitle: 'Syncs with your OS light/dark preference',
      icon: Monitor,
      previewBg: 'bg-gradient-to-r from-slate-100 via-slate-100 to-black',
      previewCard: 'bg-zinc-900/90 border-zinc-700',
      previewText: 'bg-white',
      previewSub: 'bg-zinc-500',
    },
  ];

  const tabs = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'account', label: 'Account', icon: User },
    { id: 'safety', label: 'Privacy & Blocked', icon: Shield },
  ];

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            {/* Page Header */}
            <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
                  <SettingsIcon className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">Settings</h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Personalize your GBUverse appearance, theme, and safety preferences.
                  </p>
                </div>
              </div>

              {/* Tab Switcher */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl self-start sm:self-auto overflow-x-auto max-w-full">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#ee6963] text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* APPEARANCE TAB */}
            <AnimatePresence mode="wait">
            {activeTab === 'appearance' && (
              <motion.div
                key="appearance"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-6"
              >
                {/* Quick Dark Mode Toggle */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
                      <Moon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <span>AMOLED Dark Mode</span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-[#ee6963]">
                          #000000 Pure Black
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Enable true pitch-black AMOLED theme across the entire GBUverse website.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDark}
                    aria-label="Toggle AMOLED Dark Mode"
                    onClick={toggleDarkMode}
                    className={`relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer shrink-0 ${
                      isDark ? 'bg-[#ee6963]' : 'bg-slate-300'
                    }`}
                  >
                    <motion.span
                      layout
                      transition={SPRING_SNAPPY}
                      className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow-sm ${
                        isDark ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Theme Mode Cards */}
                <div className="space-y-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Theme Preference</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose how GBUverse looks on this device. Active theme:{' '}
                      <strong className="text-slate-800 capitalize">
                        {resolvedTheme === 'amoled' ? 'AMOLED Dark' : 'Light'}
                      </strong>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                    {themeOptions.map((opt) => {
                      const Icon = opt.icon;
                      const selected = theme === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTheme(opt.id)}
                          className={`text-left rounded-2xl p-3.5 border-2 transition-all cursor-pointer group ${
                            selected
                              ? 'border-[#ee6963] bg-rose-50/40 shadow-sm'
                              : 'border-slate-100 hover:border-slate-200 bg-slate-50/60'
                          }`}
                        >
                          {/* Mini UI Preview */}
                          <div className={`h-24 rounded-xl p-2.5 mb-3 border border-slate-200/60 flex flex-col justify-between ${opt.previewBg}`}>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1">
                                <span className="w-2.5 h-2.5 rounded-full bg-[#ee6963]" />
                                <span className={`w-10 h-2 rounded-full ${opt.previewText}`} />
                              </div>
                              <span className="w-3 h-3 rounded-full bg-[#ee6963]/80" />
                            </div>
                            <div className={`rounded-lg p-2 border ${opt.previewCard} space-y-1.5`}>
                              <div className={`w-3/4 h-2 rounded-full ${opt.previewText}`} />
                              <div className={`w-1/2 h-1.5 rounded-full ${opt.previewSub}`} />
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <Icon className={`w-4 h-4 shrink-0 ${selected ? 'text-[#ee6963]' : 'text-slate-500'}`} />
                              <span className="text-xs font-bold text-slate-900 truncate">{opt.title}</span>
                            </div>
                            {selected && (
                              <span className="w-5 h-5 rounded-full bg-[#ee6963] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 leading-snug">{opt.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accent Info */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-[#ee6963] shrink-0" />
                    <span className="text-xs text-slate-600">
                      GBUverse coral-red (<code className="font-mono font-bold text-[#ee6963]">#ee6963</code>) accent is calibrated for high readability in both Daylight and AMOLED Black themes.
                    </span>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ACCOUNT TAB */}
            {activeTab === 'account' && (
              <motion.div
                key="account"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-5"
              >
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                      alt={profile?.display_name || user?.username}
                      className="w-14 h-14 rounded-full object-cover border border-slate-200"
                    />
                    <div>
                      <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                        {profile?.display_name || user?.username}
                        <CheckCircle2 className="w-4 h-4 text-blue-500" />
                      </h2>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                      <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-[#ee6963] capitalize">
                        {user?.role || 'student'} • {profile?.roll_number || user?.roll_number || user?.username}
                      </span>
                    </div>
                  </div>

                  <Link
                    to="/profile"
                    className="px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    Edit Profile <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] text-slate-400 font-semibold">School / Department</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {profile?.school || 'School of ICT'} • {profile?.department || 'CSE'}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100">
                    <div className="text-[11px] text-slate-400 font-semibold">Course & Batch</div>
                    <div className="font-bold text-slate-900 mt-0.5">
                      {profile?.course || 'B.Tech'} • {profile?.batch || '2023–2027'}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {/* PRIVACY & BLOCKED USERS TAB */}
            {activeTab === 'safety' && (
              <motion.div
                key="safety"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                className="bg-white rounded-3xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4"
              >
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <ShieldBan className="w-4 h-4 text-[#ee6963]" />
                    <span>Blocked Campus Users</span>
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Blocked users cannot message you or view your live online presence.
                  </p>
                </div>

                {blockedLoading ? (
                  <p className="text-xs text-slate-400 py-6 text-center">Loading blocked users...</p>
                ) : blockedUsers.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-500">
                    You have not blocked any users.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                    {blockedUsers.map((bu) => (
                      <div key={bu.id} className="flex items-center justify-between gap-3 p-3.5 bg-slate-50/50">
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={bu.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${bu.username}`}
                            alt={bu.display_name}
                            className="w-9 h-9 rounded-full object-cover bg-slate-100"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">{bu.display_name}</div>
                            <div className="text-[11px] text-slate-500 truncate">@{bu.username}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleUnblock(bu.username)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer shrink-0"
                        >
                          Unblock
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
            </AnimatePresence>
          </PageReveal>
        </div>
      </main>
    </div>
  );
}

