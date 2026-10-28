import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Home, Users, Flag, Calendar, Megaphone, BookOpen,
  ShoppingBag, MapPin, MessageSquare, Bell, User,
  CheckCircle2, Copy, Check
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function LeftSidebar() {
  const { user, profile } = useAuth();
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
    { to: '/clubs', label: 'Clubs', icon: Flag },
    { to: '/events', label: 'Events', icon: Calendar },
    { to: '/notices', label: 'Notices', icon: Megaphone, badge: '4' },
    { to: '/library', label: 'Library', icon: BookOpen },
    { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
    { to: '/campus-map', label: 'Campus Map', icon: MapPin },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  return (
    <aside className="w-full space-y-4 sidebar-scroll pr-1 pb-8">

      {/* User Profile Card (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] text-center">
        {/* Avatar with Verified checkmark */}
        <div className="relative inline-block mx-auto mb-3">
          <img
            src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'}
            alt={profile?.display_name || user?.username}
            className="w-20 h-20 rounded-full object-cover ring-4 ring-slate-50 shadow-sm"
          />
          {profile?.is_verified && (
            <div className="absolute bottom-0 right-0 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white ring-2 ring-white shadow-sm">
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </div>
          )}
        </div>

        {/* Name and Designation */}
        <h2 className="font-bold text-base text-slate-900 leading-tight">
          {profile?.display_name || user?.username || 'Jane Cooper'}
        </h2>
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
          <div>
            <div className="font-bold text-slate-900 text-sm">{profile?.posts_count ?? '569'}</div>
            <div className="text-[11px] text-slate-400 font-medium">Posts</div>
          </div>
          <div>
            <div className="font-bold text-slate-900 text-sm">298.4K</div>
            <div className="text-[11px] text-slate-400 font-medium">Followers</div>
          </div>
          <div>
            <div className="font-bold text-slate-900 text-sm">2.07M</div>
            <div className="text-[11px] text-slate-400 font-medium">Following</div>
          </div>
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
              className={({ isActive }) => `
                flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-150
                ${isActive
                  ? 'bg-[#ee6963] text-white shadow-sm font-semibold'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }
              `}
            >
              {({ isActive }) => (
                <>
                  <div className="flex items-center gap-3">
                    <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-white' : 'bg-rose-500'}`}></span>
                  )}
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
