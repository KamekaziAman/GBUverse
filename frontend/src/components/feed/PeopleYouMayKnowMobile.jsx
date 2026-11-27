import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { X, Check, UserPlus } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export default function PeopleYouMayKnowMobile() {
  const { user, profile, refreshUser } = useAuth();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followingMap, setFollowingMap] = useState({});
  const [busyUsername, setBusyUsername] = useState('');

  useEffect(() => {
    let active = true;

    async function loadSuggestions() {
      try {
        const res = await api.get('/profiles/suggested/');
        if (!active) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setPeople(
          list.filter(
            (p) => p.username !== user?.username && p.id !== profile?.id && !p.is_following
          )
        );
      } catch {
        if (active) setPeople([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSuggestions();
    return () => {
      active = false;
    };
  }, [user?.username, profile?.id]);

  const handleToggleFollow = async (username) => {
    setBusyUsername(username);
    try {
      const res = await api.post(`/profiles/${username}/follow/`);
      const nextFollowing = Boolean(res.data?.following);
      setFollowingMap((prev) => ({ ...prev, [username]: nextFollowing }));
      if (refreshUser) refreshUser();
    } catch {
      // Keep UI state unchanged on failure
    } finally {
      setBusyUsername('');
    }
  };

  const handleDismiss = (id) => {
    setPeople((prev) => prev.filter((p) => p.id !== id));
  };

  if (loading || people.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="People you may know"
      className="lg:hidden bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]"
    >
      {/* Header matching photo reference */}
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">
          People you may know
        </h3>
        <Link
          to="/people"
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 transition-colors"
        >
          See All
        </Link>
      </div>

      {/* Horizontal Carousel of Vertical Suggestion Cards */}
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-0.5">
        {people.map((person) => {
          const isFollowing = followingMap[person.username] ?? person.is_following ?? false;
          const isBusy = busyUsername === person.username;
          const avatarUrl =
            person.avatar ||
            `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(person.username)}`;
          const subtitle =
            [person.department, person.academic_year].filter(Boolean).join(' • ') ||
            `@${person.username}`;

          return (
            <div
              key={person.id}
              className="relative w-[152px] shrink-0 snap-start rounded-2xl bg-slate-50/70 border border-slate-200/70 p-3.5 flex flex-col items-center text-center"
            >
              {/* Dismiss X */}
              <button
                type="button"
                onClick={() => handleDismiss(person.id)}
                title="Dismiss suggestion"
                aria-label={`Dismiss ${person.display_name || person.username}`}
                className="absolute top-2.5 right-2.5 p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Centered Circular Avatar & Name */}
              <Link
                to={`/profile/${person.username}`}
                className="flex flex-col items-center w-full group mt-1"
              >
                <img
                  src={avatarUrl}
                  alt={person.display_name || person.username}
                  className="w-16 h-16 rounded-full object-cover border border-slate-200 shadow-xs mb-2.5 group-hover:ring-2 group-hover:ring-[#ee6963] transition-all"
                />
                <div className="text-xs font-bold text-slate-900 group-hover:text-[#ee6963] truncate w-full">
                  {person.display_name || person.username}
                </div>
                <div className="text-[11px] text-slate-500 truncate w-full mt-0.5">
                  {subtitle}
                </div>
              </Link>

              {/* Full-width Follow Button */}
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleToggleFollow(person.username)}
                className={`w-full mt-3 py-1.5 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 ${
                  isFollowing
                    ? 'bg-slate-200/80 text-slate-700 hover:bg-slate-200'
                    : 'bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-xs'
                }`}
              >
                {isFollowing ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{person.follows_me ? 'Follow Back' : 'Follow'}</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
