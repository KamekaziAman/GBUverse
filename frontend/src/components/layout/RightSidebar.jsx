import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import TodayTimetableWidget from '../feed/TodayTimetableWidget';
import { 
  FileText, BookOpen, Home, ChevronRight, Code2, 
  Briefcase, Gamepad2, Activity, Megaphone, Users,
  Check, X, Sparkles, UserPlus, ExternalLink, AlertCircle, MessageSquare
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export function RightSidebar() {
  const { user, profile, refreshUser } = useAuth();
  const [notices, setNotices] = useState([]);
  const [noticesLoading, setNoticesLoading] = useState(true);
  const [noticesError, setNoticesError] = useState('');
  const [communities, setCommunities] = useState([]);
  const [people, setPeople] = useState([]);
  const [allPeople, setAllPeople] = useState([]);
  const [peopleModalOpen, setPeopleModalOpen] = useState(false);
  const [peopleModalLoading, setPeopleModalLoading] = useState(false);
  const [joinedCommunities, setJoinedCommunities] = useState({});
  const [followingMap, setFollowingMap] = useState({});

  useEffect(() => {
    // 1. Fetch 3 Latest Official GBU Notices
    const fetchNotices = async () => {
      setNoticesLoading(true);
      setNoticesError('');
      try {
        const res = await api.get('/notices/?limit=3');
        const list = Array.isArray(res.data) ? res.data : (res.data?.notices || []);
        setNotices(list.slice(0, 3));
      } catch (e) {
        setNotices([]);
        setNoticesError('Unable to load official notices right now.');
      } finally {
        setNoticesLoading(false);
      }
    };

    // 2. Fetch Suggested Communities
    const fetchCommunities = async () => {
      try {
        const res = await api.get('/communities/suggested/');
        setCommunities(Array.isArray(res.data) ? res.data : []);
      } catch (e) {
        setCommunities([]);
      }
    };

    // 3. Fetch People you may know
    const fetchPeople = async () => {
      try {
        const res = await api.get('/profiles/suggested/');
        const list = Array.isArray(res.data) ? res.data : [];
        setPeople(
          list.filter((p) => p.username !== user?.username && p.id !== profile?.id && !p.is_following)
        );
      } catch (e) {
        setPeople([]);
      }
    };

    fetchNotices();
    fetchCommunities();
    fetchPeople();
  }, [user?.username, profile?.id]);

  const openPeopleModal = async () => {
    setPeopleModalOpen(true);
    setPeopleModalLoading(true);
    try {
      const res = await api.get('/profiles/suggested/?all=true');
      const list = Array.isArray(res.data) ? res.data : [];
      setAllPeople(list.filter((p) => p.username !== user?.username && p.id !== profile?.id));
    } catch {
      setAllPeople(people);
    } finally {
      setPeopleModalLoading(false);
    }
  };

  const toggleCommunity = async (id) => {
    try {
      await api.post(`/communities/${id}/join/`);
      setJoinedCommunities(prev => ({ ...prev, [id]: !prev[id] }));
    } catch (e) {
      setJoinedCommunities(prev => ({ ...prev, [id]: !prev[id] }));
    }
  };

  const toggleFollow = async (username) => {
    try {
      const res = await api.post(`/profiles/${username}/follow/`);
      const nextFollowing = Boolean(res.data?.following);
      setFollowingMap(prev => ({ ...prev, [username]: nextFollowing }));
      if (nextFollowing) {
        setPeople(prev => prev.filter(p => p.username !== username));
        setAllPeople(prev => prev.filter(p => p.username !== username));
      } else {
        setPeople(prev => prev.map(p => (p.username === username ? { ...p, is_following: false } : p)));
        setAllPeople(prev => prev.map(p => (p.username === username ? { ...p, is_following: false } : p)));
      }
      if (refreshUser) refreshUser();
    } catch (e) {
      console.warn('Could not toggle follow', e);
    }
  };

  const dismissPerson = (id) => {
    setPeople(prev => prev.filter(p => p.id !== id));
    setAllPeople(prev => prev.filter(p => p.id !== id));
  };

  const getNoticeIcon = (category) => {
    switch (category) {
      case 'examination':
        return <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shrink-0"><FileText className="w-4 h-4" /></div>;
      case 'library':
        return <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-500 flex items-center justify-center shrink-0"><BookOpen className="w-4 h-4" /></div>;
      case 'hostel':
      default:
        return <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0"><Home className="w-4 h-4" /></div>;
    }
  };

  const getCommunityIcon = (category, color) => {
    switch (category) {
      case 'tech':
      case 'academic':
        return <div className="w-8 h-8 rounded-xl bg-blue-500 text-white flex items-center justify-center shrink-0"><Code2 className="w-4 h-4" /></div>;
      case 'career':
        return <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center shrink-0"><Briefcase className="w-4 h-4" /></div>;
      case 'gaming':
        return <div className="w-8 h-8 rounded-xl bg-purple-500 text-white flex items-center justify-center shrink-0"><Gamepad2 className="w-4 h-4" /></div>;
      case 'sports':
        return <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0"><Activity className="w-4 h-4" /></div>;
      case 'help':
      default:
        return <div className="w-8 h-8 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0"><Megaphone className="w-4 h-4" /></div>;
    }
  };

  return (
    <aside className="w-full space-y-4 sidebar-scroll pr-1 pb-8">
      
      {/* 0. Today's Classes & Next Lecture Widget */}
      <TodayTimetableWidget />

      {/* 1. University Notices (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-50">
          <h3 className="font-bold text-sm text-slate-900">University Notices</h3>
          <Link to="/notices" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {noticesLoading ? (
            [1, 2, 3].map((idx) => (
              <div key={idx} className="flex items-start gap-3 p-1.5 animate-pulse">
                <div className="w-8 h-8 rounded-xl bg-slate-100 shrink-0" />
                <div className="flex-1 space-y-1.5 py-0.5">
                  <div className="h-3 bg-slate-100 rounded w-5/6" />
                  <div className="h-2.5 bg-slate-100 rounded w-1/3" />
                </div>
              </div>
            ))
          ) : noticesError ? (
            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100 text-[11px] text-rose-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{noticesError}</span>
            </div>
          ) : notices.length === 0 ? (
            <p className="text-xs text-slate-400 py-3 text-center">No official notices available.</p>
          ) : (
            notices.map((n) => (
              <a
                key={n.id}
                href={n.pdf_attachment_url || 'https://www.gbu.ac.in/page/notices'}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 group p-1.5 rounded-xl hover:bg-slate-50/80 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors line-clamp-2 leading-snug">
                      {n.title}
                    </h4>
                    <ExternalLink className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 shrink-0" />
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium mt-1">
                    {n.formatted_date || n.published_date_text || ''}
                  </div>
                </div>
              </a>
            ))
          )}
        </div>
      </div>

      {/* 2. Suggested Communities (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-50">
          <h3 className="font-bold text-sm text-slate-900">Suggested communities</h3>
          <Link to="/communities" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {communities.length === 0 ? (
            <p className="text-xs text-slate-400 py-2 text-center">No communities yet.</p>
          ) : (
            communities.map((c) => {
              const isJoined = joinedCommunities[c.id] ?? c.is_joined ?? false;
              const countNum = Number(c.members_count ?? 0);
              const countStr = countNum > 999 ? `${(countNum / 1000).toFixed(1)}K` : String(countNum);
              return (
                <div key={c.id} className="flex items-center justify-between gap-3 p-1 rounded-xl hover:bg-slate-50/50 transition-colors">
                  <Link to={`/communities/${c.slug || c.id}`} className="flex items-center gap-3 min-w-0 group">
                    {getCommunityIcon(c.category, c.color)}
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-800 truncate group-hover:text-[#ee6963]">{c.name}</h4>
                      <p className="text-[11px] text-slate-400 truncate">
                        {countStr} {countNum === 1 ? 'member' : 'members'} • {c.description}
                      </p>
                    </div>
                  </Link>

                  <button
                    onClick={() => toggleCommunity(c.id)}
                    className={`
                      px-3 py-1 rounded-lg text-xs font-semibold transition-all shrink-0 cursor-pointer
                      ${isJoined 
                        ? 'bg-slate-100 text-slate-600 hover:bg-slate-200' 
                        : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'
                      }
                    `}
                  >
                    {isJoined ? 'Joined' : 'Join'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 3. People you may know (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-50">
          <h3 className="font-bold text-sm text-slate-900">People you may know</h3>
          <Link
            to="/people"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5"
          >
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {people.length === 0 ? (
            <p className="text-xs text-slate-400 py-2 text-center">No suggestions right now.</p>
          ) : (
            people.map((p) => {
              const isFollowing = followingMap[p.username] ?? p.is_following ?? false;
              const mutualCount = Number(p.mutual_followers_count ?? 0);
              return (
                <div key={p.id} className="flex items-center justify-between gap-2 p-1 rounded-xl">
                  <Link to={`/profile/${p.username}`} className="flex items-center gap-2.5 min-w-0 group cursor-pointer">
                    <img
                      src={p.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.username}`}
                      alt={p.display_name}
                      className="w-9 h-9 rounded-full object-cover shrink-0 group-hover:ring-2 group-hover:ring-[#ee6963] transition-all"
                    />
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-slate-800 truncate group-hover:text-[#ee6963] group-hover:underline transition-colors">{p.display_name}</h4>
                      <p className="text-[11px] text-slate-400 truncate">
                        {p.department} • {p.academic_year}
                      </p>
                      <p className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Users className="w-2.5 h-2.5" /> {mutualCount} mutual {mutualCount === 1 ? 'follower' : 'followers'}
                      </p>
                    </div>
                  </Link>

                  <div className="flex items-center gap-1 shrink-0">
                    {isFollowing && p.follows_me && (
                      <Link
                        to={`/messages?user=${encodeURIComponent(p.username)}`}
                        title={`Message ${p.display_name}`}
                        className="w-7 h-7 rounded-full flex items-center justify-center border border-slate-200 text-slate-500 hover:border-[#ee6963] hover:text-[#ee6963] transition-colors"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </Link>
                    )}
                    <button
                      onClick={() => toggleFollow(p.username)}
                      title={isFollowing ? 'Following' : p.follows_me ? 'Follow Back' : 'Follow'}
                      aria-label={isFollowing ? 'Following' : p.follows_me ? 'Follow Back' : 'Follow'}
                      className={`
                        w-7 h-7 rounded-full flex items-center justify-center transition-all border cursor-pointer
                        ${isFollowing 
                          ? 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200' 
                          : 'border-[#ee6963] text-[#ee6963] hover:bg-[#ee6963] hover:text-white'
                        }
                      `}
                    >
                      {isFollowing ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => dismissPerson(p.id)}
                      className="p-1 text-slate-300 hover:text-slate-500 rounded-md cursor-pointer"
                      title="Dismiss recommendation"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* People You May Know Modal Box */}
      {peopleModalOpen && (
        <div
          onClick={() => setPeopleModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">People you may know</h3>
              <button
                type="button"
                onClick={() => setPeopleModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {peopleModalLoading ? (
                <div className="p-8 text-center text-xs text-slate-500">Loading suggestions...</div>
              ) : allPeople.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">No suggestions available right now.</div>
              ) : (
                allPeople.map((p) => {
                  const isFollowing = followingMap[p.username] ?? p.is_following ?? false;
                  const mutualCount = Number(p.mutual_followers_count ?? 0);
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70">
                      <Link
                        to={`/profile/${p.username}`}
                        onClick={() => setPeopleModalOpen(false)}
                        className="flex items-center gap-3 min-w-0"
                      >
                        <img
                          src={p.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.username}`}
                          alt={p.display_name}
                          className="w-10 h-10 rounded-full object-cover shrink-0 bg-slate-100"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{p.display_name}</div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {p.department} • {p.academic_year}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Users className="w-2.5 h-2.5" /> {mutualCount} mutual {mutualCount === 1 ? 'follower' : 'followers'}
                          </div>
                        </div>
                      </Link>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isFollowing && p.follows_me && (
                          <Link
                            to={`/messages?user=${encodeURIComponent(p.username)}`}
                            onClick={() => setPeopleModalOpen(false)}
                            className="p-1.5 rounded-xl bg-rose-50 text-[#ee6963] hover:bg-rose-100 transition-colors"
                            title={`Message ${p.display_name}`}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleFollow(p.username)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                            isFollowing
                              ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                              : 'bg-[#ee6963] text-white hover:bg-[#db4d46]'
                          }`}
                        >
                          {isFollowing ? 'Following' : p.follows_me ? 'Follow Back' : 'Follow'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

    </aside>
  );
}

export default RightSidebar;
