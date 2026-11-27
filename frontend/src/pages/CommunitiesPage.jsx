import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import {
  Users,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowUpDown,
} from 'lucide-react';
import api from '../services/api';
import CommunityCard from '../components/communities/CommunityCard';
import CommunityFormModal from '../components/communities/CommunityFormModal';
import { PageReveal, SkeletonShimmer, StaggerCard } from '../components/common/MotionPrimitives';

const CATEGORIES = [
  { id: 'all', label: 'All Communities' },
  { id: 'joined', label: 'Joined' },
  { id: 'academic', label: 'Academic' },
  { id: 'tech', label: 'Tech & Coding' },
  { id: 'career', label: 'Placements' },
  { id: 'hostel', label: 'Hostel Life' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'sports', label: 'Sports & Fitness' },
  { id: 'help', label: 'Lost & Found' },
  { id: 'general', label: 'General' },
];

export default function CommunitiesPage() {
  const [communities, setCommunities] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('trending');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCommunity, setEditingCommunity] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'leave' | 'delete', community }
  const [reportModal, setReportModal] = useState(null); // community
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [toast, setToast] = useState(null); // { message, type }

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchCommunities = async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        category: selectedCategory,
        sort: sortBy,
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      const res = await api.get(`/communities/?${params.toString()}`);
      setCommunities(Array.isArray(res.data) ? res.data : []);
    } catch {
      setCommunities([]);
      setError('Unable to load campus communities right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCommunities();
  }, [selectedCategory, sortBy, debouncedSearch]);

  const executeToggleJoin = async (community) => {
    try {
      const res = await api.post(`/communities/${community.id}/join/`);
      showToast(res.data?.message || 'Membership updated.', 'success');
      await fetchCommunities();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update membership.', 'error');
    }
  };

  const handleToggleJoin = (community) => {
    if (community.is_joined) {
      setConfirmModal({ type: 'leave', community });
      return;
    }
    executeToggleJoin(community);
  };

  const handleToggleMute = async (community) => {
    try {
      const res = await api.post(`/communities/${community.id}/mute/`);
      const muted = Boolean(res.data?.is_muted);
      setCommunities((prev) =>
        prev.map((c) => (c.id === community.id ? { ...c, is_muted: muted } : c))
      );
      showToast(muted ? `Muted notifications for ${community.name}.` : `Unmuted ${community.name}.`);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update notification settings.', 'error');
    }
  };

  const handleShare = (community) => {
    const shareUrl = `${window.location.origin}/communities/${community.slug || community.id}`;
    navigator.clipboard?.writeText(shareUrl);
    showToast('Community link copied to clipboard.');
  };

  const handleDeleteCommunity = async (community) => {
    try {
      await api.delete(`/communities/${community.id}/`);
      setCommunities((prev) => prev.filter((c) => c.id !== community.id));
      showToast(`Deleted "${community.name}".`);
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to delete community.', 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportModal) return;
    try {
      const res = await api.post(`/communities/${reportModal.id}/report/`, {
        reason: reportReason,
        details: reportDetails,
      });
      showToast(res.data?.message || 'Report submitted.');
      setReportModal(null);
      setReportDetails('');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to submit report.', 'error');
    }
  };

  const joinedCount = communities.filter((c) => c.is_joined).length;

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 bg-slate-900 text-white">
          <span className={`w-2 h-2 rounded-full ${toast.type === 'error' ? 'bg-rose-400' : 'bg-emerald-400'}`} />
          <span>{toast.message}</span>
        </div>
      )}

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
                  <Users className="w-6 h-6 text-indigo-600" />
                  <span>Campus Communities</span>
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Discover student-created interest circles, department study groups, and campus channels.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingCommunity(null);
                  setFormModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" /> Create Community
              </button>
            </div>

            {/* Responsive Category Pills + Search & Sort */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORIES.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  return (
                    <button
                      type="button"
                      key={cat.id}
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-[#ee6963] text-white shadow-xs font-bold'
                          : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50 hover:text-slate-900'
                      }`}
                    >
                      {cat.id === 'joined' && (
                        <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-emerald-500'}`} />
                      )}
                      <span>{cat.label}</span>
                      {cat.id === 'joined' && joinedCount > 0 && selectedCategory === 'all' && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">
                          {joinedCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search communities by name, topic, or tag..."
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="px-3 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 focus:outline-none focus:border-[#ee6963]"
                  >
                    <option value="trending">Trending</option>
                    <option value="recent">Recently Created</option>
                    <option value="members">Most Members</option>
                  </select>
                </div>
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs text-rose-700">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
                <button
                  type="button"
                  onClick={fetchCommunities}
                  className="px-3 py-1 rounded-lg bg-white border border-rose-200 font-bold hover:bg-rose-100 cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Communities Grid */}
            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3, 4, 5, 6].map((idx) => (
                  <div key={idx} className="bg-white rounded-3xl overflow-hidden border border-slate-100 p-5 space-y-4">
                    <SkeletonShimmer className="h-24 rounded-2xl" />
                    <SkeletonShimmer className="h-4 w-2/3" />
                    <SkeletonShimmer className="h-3 w-full" />
                    <SkeletonShimmer className="h-8 rounded-full w-24 ml-auto" />
                  </div>
                ))}
              </div>
            ) : communities.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {communities.map((c, idx) => (
                  <StaggerCard key={c.id} index={idx}>
                    <CommunityCard
                      community={c}
                      onToggleJoin={handleToggleJoin}
                      onToggleMute={handleToggleMute}
                      onShare={handleShare}
                      onReport={(item) => setReportModal(item)}
                      onEdit={(item) => {
                        setEditingCommunity(item);
                        setFormModalOpen(true);
                      }}
                      onDelete={(item) => setConfirmModal({ type: 'delete', community: item })}
                    />
                  </StaggerCard>
                ))}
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
                    ? "You haven't joined any campus communities yet. Explore All Communities or create a new circle."
                    : debouncedSearch
                      ? `No communities found matching "${debouncedSearch}".`
                      : 'Be the first to start a community in this category.'}
                </p>
                {selectedCategory === 'joined' ? (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="px-5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                  >
                    Explore All Communities
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommunity(null);
                      setFormModalOpen(true);
                    }}
                    className="px-5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-xs cursor-pointer transition-all"
                  >
                    Create Community
                  </button>
                )}
              </div>
            )}
          </PageReveal>
        </div>
      </main>


      <CommunityFormModal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingCommunity(null);
        }}
        initialCommunity={editingCommunity}
        onSaved={() => fetchCommunities()}
        onNotify={showToast}
      />

      {/* Confirmation Dialog */}
      {confirmModal && (
        <div
          onClick={() => setConfirmModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              {confirmModal.type === 'delete' ? 'Delete Community?' : 'Leave Community?'}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {confirmModal.type === 'delete'
                ? `Are you sure you want to permanently delete "${confirmModal.community.name}"? This cannot be undone.`
                : `Are you sure you want to leave "${confirmModal.community.name}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const { type, community } = confirmModal;
                  setConfirmModal(null);
                  if (type === 'delete') handleDeleteCommunity(community);
                  else executeToggleJoin(community);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                {confirmModal.type === 'delete' ? 'Delete' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Community Modal */}
      {reportModal && (
        <div
          onClick={() => setReportModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Report "{reportModal.name}"</h3>
              <button type="button" onClick={() => setReportModal(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="spam">Spam or Misleading Content</option>
                <option value="harassment">Harassment or Bullying</option>
                <option value="offensive">Hate Speech or Offensive Content</option>
                <option value="other">Other University Policy Violation</option>
              </select>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Provide optional details for moderators..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReportModal(null)} className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#ee6963] hover:bg-[#db4d46] text-white rounded-xl cursor-pointer">
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
