import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { dropdownVariants } from '../../utils/motionPresets';
import {
  MoreVertical,
  Check,
  Share2,
  Bell,
  BellOff,
  ExternalLink,
  Flag,
  Edit3,
  Users,
  Trash2,
  LogOut,
  Lock,
  Clock,
} from 'lucide-react';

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

export default function CommunityCard({
  community,
  onToggleJoin,
  onToggleMute,
  onShare,
  onReport,
  onEdit,
  onDelete,
}) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const detailPath = `/communities/${community.slug || community.id}`;
  const bannerUrl = community.banner_image || categoryBanners[community.category] || categoryBanners.general;
  const membersCount = Number(community.members_count ?? 0);
  const membersDisplay = membersCount > 999 ? `${(membersCount / 1000).toFixed(1)}K` : String(membersCount);
  const memberAvatars = Array.isArray(community.member_avatars) ? community.member_avatars : [];

  const isJoined = Boolean(community.is_joined);
  const isPending = community.my_status === 'pending';
  const myRole = community.my_role;
  const isOwner = myRole === 'owner';
  const canEdit = myRole === 'owner' || myRole === 'admin';
  const canManageMembers = myRole === 'owner' || myRole === 'admin' || myRole === 'moderator';

  const primaryTag = community.category
    ? community.category.charAt(0).toUpperCase() + community.category.slice(1)
    : 'General';
  const customTags = Array.isArray(community.tags) ? community.tags.slice(0, 2) : [];

  return (
    <div
      onClick={() => navigate(detailPath)}
      className="group relative bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between cursor-pointer"
    >
      {/* Top Banner Image */}
      <div className="relative h-28 sm:h-32 w-full overflow-hidden bg-slate-900 select-none">
        <img
          src={bannerUrl}
          alt={community.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

        {community.privacy === 'private' && (
          <span className="absolute top-3.5 left-3.5 z-10 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-bold inline-flex items-center gap-1 backdrop-blur-sm">
            <Lock className="w-3 h-3" /> Private
          </span>
        )}

        {/* 3-Dots Menu */}
        <div ref={menuRef} className="absolute top-3.5 right-3.5 z-20" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md shadow-sm border border-slate-100/80 flex items-center justify-center text-slate-600 hover:text-slate-900 transition-all hover:scale-105 cursor-pointer"
            title="Community options"
            aria-label="Community options"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                variants={dropdownVariants}
                initial="initial"
                animate="animate"
                exit="exit"
                className="absolute right-0 mt-1.5 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 p-1.5 z-30 text-xs font-semibold text-slate-700 space-y-0.5 origin-top-right"
              >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  navigate(detailPath);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" /> View Community
              </button>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (onShare) onShare(community);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-400" /> Share Community
              </button>

              {isJoined && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onToggleMute) onToggleMute(community);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  {community.is_muted ? (
                    <>
                      <Bell className="w-3.5 h-3.5 text-slate-400" /> Unmute Alerts
                    </>
                  ) : (
                    <>
                      <BellOff className="w-3.5 h-3.5 text-slate-400" /> Mute Alerts
                    </>
                  )}
                </button>
              )}

              {!isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onToggleJoin) onToggleJoin(community);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-slate-400" />
                  <span>{isJoined ? 'Leave Community' : isPending ? 'Cancel Request' : 'Join Community'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (onReport) onReport(community);
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-amber-50 text-amber-700 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" /> Report Community
              </button>

              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onEdit) onEdit(community);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-400" /> Edit Community
                </button>
              )}

              {canManageMembers && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate(`${detailPath}?tab=members`);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-slate-400" /> Manage Members
                </button>
              )}

              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (onDelete) onDelete(community);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-50 text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete Community
                </button>
              )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Organic Wave Cutout */}
      <div className="relative -mt-6 z-10">
        <svg
          viewBox="0 0 340 38"
          preserveAspectRatio="none"
          className="w-full h-9 text-white fill-white block drop-shadow-[0_-1px_0_rgba(255,255,255,1)]"
        >
          <path d="M 0,38 L 0,16 Q 0,0 16,0 L 220,0 C 242,0 248,26 268,26 L 316,26 C 330,26 338,18 340,12 L 340,38 Z" />
        </svg>
        {community.profile_image && (
          <img
            src={community.profile_image}
            alt={community.name}
            className="w-11 h-11 rounded-2xl object-cover border-2 border-white shadow-md absolute left-5 -top-3 bg-white"
          />
        )}
      </div>

      {/* Card Body */}
      <div className={`px-5 pb-5 ${community.profile_image ? 'pt-3' : '-mt-1'} flex-1 flex flex-col justify-between bg-white`}>
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-400 font-medium">
            <span className="flex items-center gap-1.5">
              <span>{community.posts_count ?? 0} posts</span>
              <span>•</span>
              <span className="text-emerald-600 font-semibold flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {community.privacy === 'private' ? 'Private' : 'Public'}
              </span>
            </span>
            {myRole && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 capitalize">
                {myRole}
              </span>
            )}
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight leading-snug mt-1 group-hover:text-[#ee6963] transition-colors line-clamp-1">
            {community.name}
          </h3>

          <div className="w-full h-px bg-slate-100 my-2.5" />

          <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed line-clamp-2 min-h-[2.5rem]">
            {community.description}
          </p>

          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            <span className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200/80">
              {primaryTag}
            </span>
            {customTags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200/80"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-4 mt-4 border-t border-slate-50 flex items-center justify-between">
          <div className="flex items-center">
            {memberAvatars.length > 0 && (
              <div className="flex -space-x-2">
                {memberAvatars.map((m) => (
                  <img
                    key={m.username}
                    src={m.avatar}
                    alt={m.display_name}
                    title={m.display_name}
                    className="w-7 h-7 rounded-full border-2 border-white object-cover shadow-2xs bg-slate-100"
                  />
                ))}
              </div>
            )}
            <span className={`text-xs font-bold text-slate-600 ${memberAvatars.length > 0 ? 'ml-2' : ''}`}>
              {membersDisplay} {membersCount === 1 ? 'member' : 'members'}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onToggleJoin) onToggleJoin(community);
            }}
            className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer shadow-xs hover:shadow-md active:scale-95 flex items-center gap-1.5 ${
              isJoined
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200/80'
                : isPending
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
                  : 'bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-[#ee6963]/20'
            }`}
          >
            {isJoined ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5px] text-emerald-600" />
                <span>Joined</span>
              </>
            ) : isPending ? (
              <>
                <Clock className="w-3.5 h-3.5" />
                <span>Requested</span>
              </>
            ) : (
              <span>{community.privacy === 'private' ? 'Request' : 'Join'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
