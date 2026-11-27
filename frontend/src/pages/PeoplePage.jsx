import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { PageReveal, SkeletonShimmer, StaggerCard } from '../components/common/MotionPrimitives';
import {
  Users,
  Search,
  UserPlus,
  CheckCircle2,
  X,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';

export default function PeoplePage() {
  const { user, profile, refreshUser } = useAuth();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const fetchSuggestions = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/profiles/suggested/?all=true');
      const list = Array.isArray(res.data) ? res.data : [];
      setPeople(
        list.filter(
          (p) => p.username !== user?.username && p.id !== profile?.id && !p.is_following
        )
      );
    } catch {
      setPeople([]);
      setError('Unable to load student suggestions right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuggestions();
  }, [user?.username, profile?.id]);

  const handleFollow = async (username) => {
    try {
      const res = await api.post(`/profiles/${username}/follow/`);
      if (res.data?.following) {
        setPeople((prev) => prev.filter((p) => p.username !== username));
      }
      if (refreshUser) refreshUser();
    } catch (err) {
      console.warn('Could not follow user', err);
    }
  };

  const handleDismiss = (id) => {
    setPeople((prev) => prev.filter((p) => p.id !== id));
  };

  const filtered = people.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (p.display_name || '').toLowerCase().includes(q) ||
      (p.username || '').toLowerCase().includes(q) ||
      (p.department || '').toLowerCase().includes(q) ||
      (p.roll_number || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            {/* Page Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Users className="w-6 h-6 text-[#ee6963]" />
                  <span>People you may know</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Connect with GBU students and faculty you are not following yet.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by name, roll no, dept..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                />
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-700">
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" /> {error}
                </span>
                <button
                  type="button"
                  onClick={fetchSuggestions}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-200 font-bold cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div key={idx} className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
                    <div className="flex items-center gap-3">
                      <SkeletonShimmer className="w-12 h-12 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <SkeletonShimmer className="h-3.5 w-2/3" />
                        <SkeletonShimmer className="h-3 w-1/2" />
                      </div>
                    </div>
                    <SkeletonShimmer className="h-8 w-full" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center space-y-2">
                <Users className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">No suggestions right now</h3>
                <p className="text-xs text-slate-500">
                  {search
                    ? `No students found matching "${search}".`
                    : 'You are already following everyone or no new suggestions are available.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filtered.map((p, idx) => {
                  const mutualCount = Number(p.mutual_followers_count ?? 0);
                  return (
                    <StaggerCard key={p.id} index={idx}>
                    <div
                      className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between gap-4 relative"
                    >
                      <button
                        type="button"
                        onClick={() => handleDismiss(p.id)}
                        title="Dismiss"
                        className="absolute top-3.5 right-3.5 p-1 text-slate-300 hover:text-slate-500 rounded-lg cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      <Link to={`/profile/${p.username}`} className="flex items-start gap-3 pr-5 group">
                        <img
                          src={p.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.username}`}
                          alt={p.display_name}
                          className="w-12 h-12 rounded-full object-cover shrink-0 bg-slate-100 group-hover:ring-2 group-hover:ring-[#ee6963] transition-all"
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate group-hover:text-[#ee6963] flex items-center gap-1">
                            <span className="truncate">{p.display_name}</span>
                            {p.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            {p.department}{p.academic_year ? ` • ${p.academic_year}` : ''}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                            <Users className="w-3 h-3" /> {mutualCount} mutual {mutualCount === 1 ? 'follower' : 'followers'}
                          </p>
                        </div>
                      </Link>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleFollow(p.username)}
                          className="flex-1 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> {p.follows_me ? 'Follow Back' : 'Follow'}
                        </button>
                        {p.is_following && p.follows_me && (
                          <Link
                            to={`/messages?user=${encodeURIComponent(p.username)}`}
                            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#ee6963] text-xs font-bold inline-flex items-center gap-1 transition-colors"
                            title={`Message ${p.display_name}`}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        <Link
                          to={`/profile/${p.username}`}
                          className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold"
                        >
                          View
                        </Link>
                      </div>
                    </div>
                    </StaggerCard>
                  );
                })}
              </div>
            )}
          </PageReveal>
        </div>
      </main>

    </div>
  );
}

