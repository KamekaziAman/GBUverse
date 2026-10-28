import React, { useState } from 'react';
import { 
  MoreVertical, Check, MessageSquare, ShieldCheck, 
  Users, Share2, Bell, ExternalLink 
} from 'lucide-react';

// Default banner images mapped by category
const categoryBanners = {
  academic: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=600&auto=format&fit=crop&q=80',
  tech: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=600&auto=format&fit=crop&q=80',
  career: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600&auto=format&fit=crop&q=80',
  gaming: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=600&auto=format&fit=crop&q=80',
  sports: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=600&auto=format&fit=crop&q=80',
  hostel: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=600&auto=format&fit=crop&q=80',
  help: 'https://images.unsplash.com/photo-1562774053-701939374585?w=600&auto=format&fit=crop&q=80',
  general: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=600&auto=format&fit=crop&q=80',
};

// Default member avatars for the overlapping stack
const sampleAvatars = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=100&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80',
];

export default function CommunityCard({ community, isJoined, onToggleJoin }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const bannerUrl = community.banner_image || categoryBanners[community.category] || categoryBanners.general;
  
  // Format members count nicely
  const members = community.members_count || 12;
  const membersDisplay = typeof members === 'number' 
    ? (members > 999 ? `${(members / 1000).toFixed(1)}K` : members) 
    : members;

  // Category tags
  const primaryTag = community.category ? community.category.charAt(0).toUpperCase() + community.category.slice(1) : 'General';
  const secondaryTag = community.category === 'tech' ? 'Coding' 
    : community.category === 'academic' ? 'SOICT' 
    : community.category === 'career' ? 'Jobs' 
    : community.category === 'gaming' ? 'eSports' 
    : 'Campus';

  return (
    <div className="group relative bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between">
      
      {/* Top Banner Image with Organic Wave Cutout */}
      <div className="relative h-28 sm:h-32 w-full overflow-hidden bg-slate-900 select-none">
        <img
          src={bannerUrl}
          alt={community.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

        {/* 3-Dots Action Button in Top Right */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen(!menuOpen);
          }}
          className="absolute top-3.5 right-3.5 z-20 w-8 h-8 rounded-full bg-white/95 backdrop-blur-md shadow-sm border border-slate-100/80 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-all hover:scale-105 cursor-pointer"
          title="More options"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {/* Dropdown Menu */}
        {menuOpen && (
          <div 
            onClick={(e) => e.stopPropagation()}
            className="absolute top-13 right-3.5 z-30 w-36 bg-white rounded-2xl shadow-xl border border-slate-100 p-1.5 animate-in fade-in zoom-in-95 duration-100 text-xs font-semibold text-slate-700 space-y-0.5"
          >
            <button 
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-400" /> Share
            </button>
            <button 
              onClick={() => setMenuOpen(false)}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5 text-slate-400" /> Mute
            </button>
          </div>
        )}
      </div>

      {/* SVG Transition Curve Cutout (Replicating exact Organic Scoop from Screenshot) */}
      <div className="relative -mt-6 z-10">
        <svg 
          viewBox="0 0 340 38" 
          preserveAspectRatio="none" 
          className="w-full h-9 text-white fill-white block drop-shadow-[0_-1px_0_rgba(255,255,255,1)]"
        >
          <path 
            d="M 0,38 
               L 0,16 
               Q 0,0 16,0 
               L 220,0 
               C 242,0 248,26 268,26 
               L 316,26 
               C 330,26 338,18 340,12 
               L 340,38 
               Z" 
          />
        </svg>
      </div>

      {/* Card Body Content */}
      <div className="px-5 pb-5 -mt-1 flex-1 flex flex-col justify-between bg-white">
        <div>
          {/* Metadata line: e.g. "5 days ago • Active" */}
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium tracking-tight">
            <span>Active circle</span>
            <span>•</span>
            <span className="text-emerald-600 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Active
            </span>
          </div>

          {/* Title */}
          <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug mt-1 group-hover:text-[#ee6963] transition-colors line-clamp-1">
            {community.name}
          </h3>

          {/* Thin Divider */}
          <div className="w-full h-px bg-slate-100 my-2.5" />

          {/* Description */}
          <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed line-clamp-2 min-h-[2.5rem]">
            {community.description}
          </p>

          {/* Tags / Pills matching screenshot */}
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200/80">
              {primaryTag}
            </span>
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200/80">
              {secondaryTag}
            </span>
          </div>
        </div>

        {/* Footer: Left overlapping avatars + Right Squircles / Join */}
        <div className="pt-4 mt-4 border-t border-slate-50 flex items-center justify-between">
          
          {/* Left: Overlapping Student Avatars + Count */}
          <div className="flex items-center">
            <div className="flex -space-x-2">
              {sampleAvatars.map((url, i) => (
                <img 
                  key={i} 
                  src={url} 
                  alt="" 
                  className="w-7 h-7 rounded-full border-2 border-white object-cover shadow-2xs" 
                />
              ))}
            </div>
            <span className="text-xs font-bold text-slate-600 ml-2">
              +{membersDisplay}
            </span>
          </div>

          {/* Right: Big Prominent Join Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleJoin(community.id);
            }}
            className={`px-5 sm:px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md active:scale-95 flex items-center gap-1.5 ${
              isJoined
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80'
                : 'bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-[#ee6963]/20'
            }`}
          >
            {isJoined ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5px] text-emerald-600" />
                <span>Joined</span>
              </>
            ) : (
              <span>Join</span>
            )}
          </button>

        </div>

      </div>

    </div>
  );
}
