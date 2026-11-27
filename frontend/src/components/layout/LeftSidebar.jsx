import React, { useEffect, useState } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Home, Users, Clock, Calendar, Megaphone, BookOpen,
  ShoppingBag, MapPin, MessageSquare, User,
  Copy, Check
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMessaging } from '../../context/MessagingContext';
import { SPRING_SNAPPY } from '../../utils/motionPresets';
import { AnimatedCounter } from '../common/MotionPrimitives';

let prevSidebarNavIdx = null;

const formatCompactCount = (count) => {
  const num = Number(count) || 0;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
};

export function LeftSidebar({ onNavigate, inDrawer = false } = {}) {
  const { user, profile } = useAuth();
  const { totalUnreadMessages } = useMessaging();
  const location = useLocation();
  const [copied, setCopied] = useState(false);

  const rollNumber = profile?.roll_number || user?.roll_number || user?.username || 'Roll No';

  const copyRollNo = () => {
    navigator.clipboard.writeText(rollNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/communities', label: 'Communities', icon: Users },
    { to: '/timetable', label: 'Time Table', icon: Clock },
    { to: '/events', label: 'Events', icon: Calendar },
    { to: '/notices', label: 'Notices', icon: Megaphone },
    { to: '/library', label: 'Library', icon: BookOpen },
    { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
    { to: '/campus-map', label: 'Campus Map', icon: MapPin },
    { to: '/messages', label: 'Messages', icon: MessageSquare, countBadge: totalUnreadMessages },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  const activeNavIdx = navItems.findIndex((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
  );
  const slideDelta =
    prevSidebarNavIdx !== null && activeNavIdx !== -1 && prevSidebarNavIdx !== activeNavIdx
      ? prevSidebarNavIdx - activeNavIdx
      : 0;

  useEffect(() => {
    if (activeNavIdx !== -1) {
      prevSidebarNavIdx = activeNavIdx;
    }
  }, [activeNavIdx]);

  return (
    <aside className={`w-full space-y-4 ${inDrawer ? 'pb-6' : 'sidebar-scroll pr-1 pb-8'}`}>

      {/* User Profile Card (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] text-center">
        {/* Avatar & Name (clickable to open profile) */}
        <Link to="/profile" onClick={onNavigate} className="group block">
          <div className="relative inline-block mx-auto mb-3">
            <img
              src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
              alt={profile?.display_name || user?.username}
              className="w-20 h-20 rounded-full object-cover ring-4 ring-slate-50 shadow-sm group-hover:ring-[#ee6963]/40 transition-all"
            />
            {profile?.is_verified && (
              <div className="absolute bottom-0 right-0 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white ring-2 ring-white shadow-sm">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </div>
            )}
          </div>

          <h2 className="font-bold text-base text-slate-900 group-hover:text-[#ee6963] transition-colors leading-tight">
            {profile?.display_name || user?.username || 'Jane Cooper'}
          </h2>
        </Link>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          {profile?.bio?.slice(0, 30) || 'Graphic / UI Designer'}
        </p>

        {/* Student Roll Number with Copy Button */}
        <button
          onClick={copyRollNo}
          className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200/70 text-xs font-semibold text-slate-700 hover:text-slate-900 transition-colors font-mono cursor-pointer"
          title="Click to copy Roll Number"
        >
          <span>RN: {rollNumber}</span>
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {/* Stats Row (Posts, Followers, Following) */}
        <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100">
          <Link to="/profile" onClick={onNavigate} className="rounded-lg py-1 hover:bg-slate-50 transition-colors">
            <div className="font-bold text-slate-900 text-sm">{formatCompactCount(profile?.posts_count ?? 0)}</div>
            <div className="text-[11px] text-slate-400 font-medium">Posts</div>
          </Link>
          <Link to="/profile?tab=followers" onClick={onNavigate} className="rounded-lg py-1 hover:bg-slate-50 transition-colors">
            <div className="font-bold text-slate-900 text-sm">{formatCompactCount(profile?.followers_count ?? 0)}</div>
            <div className="text-[11px] text-slate-400 font-medium">Followers</div>
          </Link>
          <Link to="/profile?tab=following" onClick={onNavigate} className="rounded-lg py-1 hover:bg-slate-50 transition-colors">
            <div className="font-bold text-slate-900 text-sm">{formatCompactCount(profile?.following_count ?? 0)}</div>
            <div className="text-[11px] text-slate-400 font-medium">Following</div>
          </Link>
        </div>
      </div>

      {/* Main Navigation Menu (Matches Screenshot) */}
      <nav className="bg-white rounded-2xl p-2.5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) => `
                group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150 active:scale-[0.98]
                ${isActive
                  ? 'text-white font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }
              `}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      initial={slideDelta !== 0 ? { y: slideDelta * 44 } : false}
                      animate={{ y: 0 }}
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 rounded-xl bg-[#ee6963] shadow-sm pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 transition-transform duration-150 ${
                        isActive ? 'text-white' : 'text-slate-500 group-hover:translate-x-0.5 group-hover:text-slate-800'
                      }`}
                    />
                    <span>{item.label}</span>
                  </div>
                  <div className="relative z-10 flex items-center">
                    <AnimatePresence mode="popLayout">
                      {item.countBadge > 0 ? (
                        <motion.span
                          key="count-badge"
                          initial={{ scale: 0.6, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.6, opacity: 0 }}
                          transition={SPRING_SNAPPY}
                          className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                            isActive ? 'bg-white text-[#ee6963]' : 'bg-[#ee6963] text-white'
                          }`}
                        >
                          <AnimatedCounter value={item.countBadge > 99 ? '99+' : item.countBadge} />
                        </motion.span>
                      ) : item.badge ? (
                        <span
                          key="dot-badge"
                          className={`w-2 h-2 rounded-full ${isActive ? 'bg-white' : 'bg-rose-500'}`}
                        />
                      ) : null}
                    </AnimatePresence>
                  </div>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

    </aside>
  );
}

export default LeftSidebar;
