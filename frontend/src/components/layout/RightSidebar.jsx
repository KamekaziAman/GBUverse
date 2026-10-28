import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  FileText, BookOpen, Home, ChevronRight, Code2, 
  Briefcase, Gamepad2, Activity, Megaphone, Users,
  Check, X, Sparkles, UserPlus
} from 'lucide-react';
import api from '../../services/api';

export function RightSidebar() {
  const [notices, setNotices] = useState([]);
  const [communities, setCommunities] = useState([]);
  const [people, setPeople] = useState([]);
  const [joinedCommunities, setJoinedCommunities] = useState({});
  const [followingMap, setFollowingMap] = useState({});

  useEffect(() => {
    // 1. Fetch Notices
    const fetchNotices = async () => {
      try {
        const res = await api.get('/notices/?limit=3');
        setNotices(res.data);
      } catch (e) {
        setNotices([
          {
            id: 1,
            title: 'Mid-Semester Examination Notice',
            summary: 'The Mid-Semester Examinations (MSE) for Odd Semester 2026 will commence from...',
            category: 'examination',
            created_at: '2 hours ago',
          },
          {
            id: 2,
            title: 'Library Timing Update',
            summary: 'Central Library will remain open from 8:00 AM to 10:00 PM during examination...',
            category: 'library',
            created_at: '1 day ago',
          },
          {
            id: 3,
            title: 'Hostel Allotment Results',
            summary: 'Hostel allotment results for newly admitted students are now available on the portal...',
            category: 'hostel',
            created_at: '2 days ago',
          },
        ]);
      }
    };

    // 2. Fetch Suggested Communities
    const fetchCommunities = async () => {
      try {
        const res = await api.get('/communities/suggested/');
        setCommunities(res.data);
      } catch (e) {
        setCommunities([
          { id: 1, name: 'CSE Discussion', members_count: '1.2K', description: 'Notes, doubts, projects', category: 'tech', color: 'blue' },
          { id: 2, name: 'Placements & Internships', members_count: '2.1K', description: 'Opportunities & updates', category: 'career', color: 'green' },
          { id: 3, name: 'Gaming @ GBU', members_count: '842', description: 'Valorant, BGMI, Minecraft', category: 'gaming', color: 'purple' },
          { id: 4, name: 'Sports & Fitness', members_count: '1.3K', description: 'Cricket, Football, Gym', category: 'sports', color: 'orange' },
          { id: 5, name: 'Lost & Found', members_count: '612', description: 'Help each other', category: 'help', color: 'red' },
        ]);
      }
    };

    // 3. Fetch People you may know
    const fetchPeople = async () => {
      try {
        const res = await api.get('/profiles/suggested/');
        setPeople(res.data);
      } catch (e) {
        setPeople([
          {
            id: 1,
            display_name: 'Amit Singh',
            username: 'amit.singh',
            department: 'ECE',
            academic_year: '2nd Year',
            mutual_friends: 12,
            avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
          },
          {
            id: 2,
            display_name: 'Kritika Verma',
            username: 'kritika.verma',
            department: 'B.Tech',
            academic_year: '3rd Year',
            mutual_friends: 8,
            avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
          },
          {
            id: 3,
            display_name: 'Aditya Kumar',
            username: 'aditya.kumar',
            department: 'CSE',
            academic_year: '2nd Year',
            mutual_friends: 15,
            avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
          },
        ]);
      }
    };

    fetchNotices();
    fetchCommunities();
    fetchPeople();
  }, []);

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
      await api.post(`/profiles/${username}/follow/`);
      setFollowingMap(prev => ({ ...prev, [username]: !prev[username] }));
    } catch (e) {
      setFollowingMap(prev => ({ ...prev, [username]: !prev[username] }));
    }
  };

  const dismissPerson = (id) => {
    setPeople(prev => prev.filter(p => p.id !== id));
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
      
      {/* 1. University Notices (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-50">
          <h3 className="font-bold text-sm text-slate-900">University Notices</h3>
          <Link to="/notices" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {notices.map((n) => (
            <Link 
              key={n.id} 
              to="/notices" 
              className="flex items-start gap-3 group p-1.5 rounded-xl hover:bg-slate-50/80 transition-colors"
            >
              {getNoticeIcon(n.category)}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 transition-colors truncate">
                    {n.title}
                  </h4>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 shrink-0 ml-1" />
                </div>
                <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                  {n.created_at || 'Recently'}
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-snug">
                  {n.summary}
                </p>
              </div>
            </Link>
          ))}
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
          {communities.map((c) => {
            const isJoined = joinedCommunities[c.id] || c.is_joined;
            return (
              <div key={c.id} className="flex items-center justify-between gap-3 p-1 rounded-xl hover:bg-slate-50/50 transition-colors">
                <div className="flex items-center gap-3 min-w-0">
                  {getCommunityIcon(c.category, c.color)}
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-800 truncate">{c.name}</h4>
                    <p className="text-[11px] text-slate-400 truncate">
                      {typeof c.members_count === 'number' ? `${(c.members_count / 1000).toFixed(1)}K` : c.members_count} members • {c.description}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => toggleCommunity(c.id)}
                  className={`
                    px-3 py-1 rounded-lg text-xs font-semibold transition-all shrink-0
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
          })}
        </div>
      </div>

      {/* 3. People you may know (Matches Screenshot) */}
      <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
        <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-50">
          <h3 className="font-bold text-sm text-slate-900">People you may know</h3>
          <Link to="/communities" className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-0.5">
            See all <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="space-y-3">
          {people.map((p) => {
            const isFollowing = followingMap[p.username] || p.is_following;
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 p-1 rounded-xl">
                <Link to={`/profile/${p.username}`} className="flex items-center gap-2.5 min-w-0 group cursor-pointer">
                  <img
                    src={p.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
                    alt={p.display_name}
                    className="w-9 h-9 rounded-full object-cover shrink-0 group-hover:ring-2 group-hover:ring-[#ee6963] transition-all"
                  />
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-800 truncate group-hover:text-[#ee6963] group-hover:underline transition-colors">{p.display_name}</h4>
                    <p className="text-[11px] text-slate-400 truncate">
                      {p.department} • {p.academic_year}
                    </p>
                    <p className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Users className="w-2.5 h-2.5" /> {p.mutual_friends || 12} mutual friends
                    </p>
                  </div>
                </Link>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => toggleFollow(p.username)}
                    title={isFollowing ? 'Following' : 'Follow'}
                    aria-label={isFollowing ? 'Following' : 'Follow'}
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
                    className="p-1 text-slate-300 hover:text-slate-500 rounded-md"
                    title="Dismiss recommendation"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </aside>
  );
}

export default RightSidebar;
