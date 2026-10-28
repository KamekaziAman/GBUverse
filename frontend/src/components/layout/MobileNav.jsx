import React, { useState, useRef } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { 
  Home, Users, Flag, Calendar, Megaphone, 
  BookOpen, ShoppingBag, MapPin, MessageSquare, User 
} from 'lucide-react';

export default function MobileNav() {
  const location = useLocation();
  const dockRef = useRef(null);
  const [pointerX, setPointerX] = useState(null);
  const [activeBounceIdx, setActiveBounceIdx] = useState(null);
  const itemRefs = useRef([]);

  // All 10 items in exact order requested from the sidebar screenshot
  const navItems = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/communities', label: 'Communities', icon: Users },
    { to: '/clubs', label: 'Clubs', icon: Flag },
    { to: '/events', label: 'Events', icon: Calendar },
    { to: '/notices', label: 'Notices', icon: Megaphone, hasBadge: true },
    { to: '/library', label: 'Library', icon: BookOpen },
    { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
    { to: '/campus-map', label: 'Campus Map', icon: MapPin },
    { to: '/messages', label: 'Messages', icon: MessageSquare },
    { to: '/profile', label: 'Profile', icon: User },
  ];

  // Touch & Mouse hover proximity tracking for smooth magnification
  const handleTouchMove = (e) => {
    if (e.touches && e.touches[0]) {
      setPointerX(e.touches[0].clientX);
    }
  };

  const handleTouchEnd = () => {
    setTimeout(() => setPointerX(null), 200);
  };

  const getTransform = (idx) => {
    if (pointerX === null || !itemRefs.current[idx]) {
      return { scale: 1, translateY: 0, isHovered: false };
    }
    const rect = itemRefs.current[idx].getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const distance = Math.abs(pointerX - centerX);
    const maxDistance = 45;

    if (distance > maxDistance) {
      return { scale: 1, translateY: 0, isHovered: false };
    }

    const factor = Math.cos((distance / maxDistance) * (Math.PI / 2));
    const scale = 1 + 0.28 * factor;
    const translateY = -5 * factor;
    const isHovered = distance < 18;

    return { scale, translateY, isHovered };
  };

  const triggerBounce = (idx) => {
    setActiveBounceIdx(idx);
    setTimeout(() => setActiveBounceIdx(null), 500);
  };

  return (
    /* Only for phone: block on mobile, hidden on tablet and desktop (md:hidden) */
    <nav
      aria-label="Campus Mobile Dock"
      className="block md:hidden fixed bottom-3 left-0 right-0 z-50 pointer-events-none px-2"
    >
      <div className="flex justify-center">
        {/* White Translucent Capsule Dock */}
        <div
          ref={dockRef}
          onMouseMove={(e) => setPointerX(e.clientX)}
          onMouseLeave={() => setPointerX(null)}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="pointer-events-auto max-w-[430px] w-full px-2 py-1.5 bg-white/80 backdrop-blur-2xl rounded-full border border-white/70 shadow-[0_12px_36px_rgba(0,0,0,0.12),0_2px_8px_rgba(0,0,0,0.04)] select-none flex items-center justify-between gap-0.5 overflow-x-auto no-scrollbar"
        >
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const isActive = item.end 
              ? location.pathname === item.to 
              : location.pathname.startsWith(item.to);
            const { scale, translateY, isHovered } = getTransform(idx);
            const isBouncing = activeBounceIdx === idx;

            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                ref={(el) => (itemRefs.current[idx] = el)}
                onClick={() => triggerBounce(idx)}
                style={{
                  transform: `scale(${scale}) translateY(${translateY}px)`,
                  transition: 'transform 90ms cubic-bezier(0.2, 0, 0, 1)',
                  transformOrigin: 'bottom center',
                }}
                className={`relative flex items-center justify-center p-2 rounded-xl transition-all cursor-pointer focus:outline-none shrink-0 ${
                  isActive 
                    ? 'bg-[#ee6963] text-white shadow-xs' 
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/60'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                {/* Floating Tooltip Bubble on Hover / Touch */}
                {isHovered && (
                  <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-md bg-slate-900/90 text-white text-[9px] font-bold tracking-tight shadow-md whitespace-nowrap pointer-events-none backdrop-blur-xs z-30 animate-in fade-in zoom-in-95 duration-75">
                    {item.label}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900/90" />
                  </div>
                )}

                {/* Nav Icon */}
                <Icon 
                  className={`w-4 h-4 transition-transform ${
                    isBouncing ? 'scale-125' : ''
                  } ${isActive ? 'stroke-[2.5px]' : 'stroke-[1.8px]'}`} 
                />

                {/* Red Dot for Notices */}
                {item.hasBadge && (
                  <span 
                    className={`absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-red-500 rounded-full ${
                      isActive ? 'ring-1 ring-white' : 'ring-1.5 ring-white'
                    }`} 
                  />
                )}
              </NavLink>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
