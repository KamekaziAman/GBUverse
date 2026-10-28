import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  Users, Plus, Search, Code2, Briefcase, Gamepad2, 
  Activity, Megaphone, Home, Check, MessageSquare, ShieldCheck, CheckCircle2
} from 'lucide-react';
import api from '../services/api';
import CommunityCard from '../components/communities/CommunityCard';

export default function CommunitiesPage() {
  const [communities, setCommunities] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [joinedMap, setJoinedMap] = useState({});
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newCommunity, setNewCommunity] = useState({
    name: '',
    description: '',
    category: 'tech',
    icon: 'Code',
  });

  const categories = [
    { id: 'all', label: 'All Communities' },
    { id: 'joined', label: 'Joined', isJoinedTab: true },
    { id: 'academic', label: 'Academic' },
    { id: 'tech', label: 'Tech & Coding' },
    { id: 'career', label: 'Placements' },
    { id: 'hostel', label: 'Hostel Life' },
    { id: 'gaming', label: 'Gaming' },
    { id: 'sports', label: 'Sports & Fitness' },
    { id: 'help', label: 'Lost & Found' },
  ];

  const fetchCommunities = async () => {
    try {
      const categoryParam = selectedCategory === 'joined' ? 'joined' : selectedCategory;
      const res = await api.get(`/communities/?category=${categoryParam}&search=${search}`);
      setCommunities(res.data);
    } catch (e) {
      setCommunities([
        { id: 1, name: 'CSE Discussion', members_count: 1200, category: 'academic', is_joined: true, description: 'Notes, doubts, projects and course syllabi for CSE students.' },
        { id: 2, name: 'Placements & Internships', members_count: 2100, category: 'career', is_joined: false, description: 'Interview drives, referrals, DSA questions, and resume reviews.' },
        { id: 3, name: 'Gaming @ GBU', members_count: 842, category: 'gaming', is_joined: false, description: 'Campus eSports leagues for Valorant, BGMI, and FIFA.' },
        { id: 4, name: 'Sports & Fitness', members_count: 1300, category: 'sports', is_joined: false, description: 'Cricket tournaments, gym routines, and football friendlies.' },
        { id: 5, name: 'Lost & Found', members_count: 612, category: 'help', is_joined: false, description: 'Community lost and found hub for student belongings and ID cards.' },
        { id: 6, name: 'Hostel Life & Mess Reviews', members_count: 980, category: 'hostel', is_joined: true, description: 'Sant Kabir and Rani Laxmi Bai hostel discussions and queries.' },
      ]);
    }
  };

  useEffect(() => {
    fetchCommunities();
  }, [selectedCategory, search]);

  const toggleJoin = async (id) => {
    const currentStatus = joinedMap[id] !== undefined 
      ? joinedMap[id] 
      : communities.find(c => c.id === id)?.is_joined || false;
    const nextStatus = !currentStatus;
    setJoinedMap(prev => ({ ...prev, [id]: nextStatus }));

    try {
      await api.post(`/communities/${id}/join/`);
    } catch (e) {
      console.warn('Backend toggle error, optimistic state retained');
    }
  };

  // Compute how many communities are currently joined
  const joinedCount = communities.filter(c => {
    return joinedMap[c.id] !== undefined ? joinedMap[c.id] : c.is_joined;
  }).length;

  // Filter communities by selected category and joined status
  const displayedCommunities = communities.filter(c => {
    const isJoined = joinedMap[c.id] !== undefined ? joinedMap[c.id] : c.is_joined;
    if (selectedCategory === 'joined') {
      return isJoined;
    }
    return true;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newCommunity.name.trim()) return;

    try {
      const slug = newCommunity.name.toLowerCase().replace(/\s+/g, '-');
      const res = await api.post('/communities/', { ...newCommunity, slug });
      setCommunities([res.data, ...communities]);
      setCreateModalOpen(false);
    } catch (err) {
      const mockCreated = {
        id: Date.now(),
        name: newCommunity.name,
        description: newCommunity.description,
        category: newCommunity.category,
        members_count: 1,
        is_joined: true,
      };
      setCommunities([mockCreated, ...communities]);
      setCreateModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Page Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                  <Users className="w-6 h-6 text-indigo-600" />
                  <span>Campus Communities</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Discover student-created interest circles, department study groups, and campus channels.
                </p>
              </div>

              <button
                onClick={() => setCreateModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create Community
              </button>
            </div>

            {/* Filter Tabs & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {categories.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
                        isSelected 
                          ? 'bg-[#ee6963] text-white shadow-xs font-bold' 
                          : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {cat.id === 'joined' && (
                        <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-emerald-500'}`} />
                      )}
                      <span>{cat.label}</span>
                      {cat.id === 'joined' && joinedCount > 0 && (
                        <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                          isSelected ? 'bg-white/25 text-white' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                        }`}>
                          {joinedCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter communities..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                />
              </div>
            </div>

            {/* Communities Grid */}
            {displayedCommunities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedCommunities.map((c) => {
                  const isJoined = joinedMap[c.id] !== undefined ? joinedMap[c.id] : c.is_joined;
                  return (
                    <CommunityCard
                      key={c.id}
                      community={c}
                      isJoined={isJoined}
                      onToggleJoin={toggleJoin}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center shadow-xs space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 text-[#ee6963] mx-auto flex items-center justify-center">
                  <Users className="w-7 h-7" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedCategory === 'joined' ? 'No Joined Communities Yet' : 'No Communities Found'}
                </h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {selectedCategory === 'joined' 
                    ? "You haven't joined any campus communities yet. Explore the All Communities tab to find student circles and clubs."
                    : `No communities found matching "${search}". Try searching with different keywords.`}
                </p>
                {selectedCategory === 'joined' && (
                  <button
                    onClick={() => setSelectedCategory('all')}
                    className="px-5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                  >
                    Explore All Communities
                  </button>
                )}
              </div>
            )}

          </div>

        </div>
      </main>

      <MobileNav />

      {/* Create Community Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Start a New Community</h3>
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Community Name</label>
                <input
                  type="text"
                  required
                  value={newCommunity.name}
                  onChange={(e) => setNewCommunity({ ...newCommunity, name: e.target.value })}
                  placeholder="e.g. Competitive Coders GBU"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                <select
                  value={newCommunity.category}
                  onChange={(e) => setNewCommunity({ ...newCommunity, category: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 bg-white"
                >
                  <option value="tech">Technology & Coding</option>
                  <option value="academic">Academic / Department</option>
                  <option value="career">Placements & Career</option>
                  <option value="gaming">Gaming & eSports</option>
                  <option value="sports">Sports & Fitness</option>
                  <option value="hostel">Hostel Life</option>
                  <option value="help">Lost & Found</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea
                  rows="3"
                  value={newCommunity.description}
                  onChange={(e) => setNewCommunity({ ...newCommunity, description: e.target.value })}
                  placeholder="What is this community about? Who should join?"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Create Community
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
