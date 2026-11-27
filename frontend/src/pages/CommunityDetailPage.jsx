import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import CommunityFormModal from '../components/communities/CommunityFormModal';
import { PageReveal } from '../components/common/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  ArrowLeft,
  Users,
  Lock,
  Globe,
  Pin,
  Heart,
  MessageSquare,
  Bookmark,
  Share2,
  Bell,
  BellOff,
  Flag,
  UserPlus,
  Image as ImageIcon,
  FileText,
  BarChart2,
  Trash2,
  Edit3,
  Shield,
  Check,
  X,
  Plus,
  Send,
  Settings,
  Download,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
} from 'lucide-react';

const categoryBanners = {
  academic: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=900&auto=format&fit=crop&q=80',
  tech: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=900&auto=format&fit=crop&q=80',
  career: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=900&auto=format&fit=crop&q=80',
  gaming: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=900&auto=format&fit=crop&q=80',
  sports: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=900&auto=format&fit=crop&q=80',
  hostel: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=900&auto=format&fit=crop&q=80',
  help: 'https://images.unsplash.com/photo-1562774053-701939374585?w=900&auto=format&fit=crop&q=80',
  general: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=900&auto=format&fit=crop&q=80',
};

function formatPostDate(ts) {
  if (!ts) return '';
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

export default function CommunityDetailPage() {
  const { identifier } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();

  const [community, setCommunity] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'feed');
  const [toast, setToast] = useState(null);

  // Feed state
  const [posts, setPosts] = useState([]);
  const [pinnedPosts, setPinnedPosts] = useState([]);
  const [postSort, setPostSort] = useState('latest');
  const [postPage, setPostPage] = useState(1);
  const [postPagination, setPostPagination] = useState({ page: 1, total_pages: 1, total_count: 0, has_next: false, has_previous: false });
  const [postsLoading, setPostsLoading] = useState(false);

  // Composer state
  const [postContent, setPostContent] = useState('');
  const [postImages, setPostImages] = useState([]);
  const [postAttachments, setPostAttachments] = useState([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pinAnnouncement, setPinAnnouncement] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [posting, setPosting] = useState(false);
  const imageInputRef = useRef(null);
  const docInputRef = useRef(null);

  // Post editing & comments
  const [editingPostId, setEditingPostId] = useState(null);
  const [editingPostContent, setEditingPostContent] = useState('');
  const [openComments, setOpenComments] = useState({});
  const [commentsMap, setCommentsMap] = useState({});
  const [commentText, setCommentText] = useState({});
  const [replyTarget, setReplyTarget] = useState({}); // { [postId]: { id, author_name } }

  // Members & Moderation state
  const [membersData, setMembersData] = useState({ members: [], pending_requests: [], banned_members: [] });
  const [modData, setModData] = useState({ pending_requests: [], reports: [], logs: [] });

  // Modals
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteIdentifier, setInviteIdentifier] = useState('');
  const [transferUsername, setTransferUsername] = useState('');
  const [confirmModal, setConfirmModal] = useState(null);
  const [reportModal, setReportModal] = useState(null); // { type: 'community' | 'post', targetId, label }
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  const fetchCommunity = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/communities/${identifier}/`);
      setCommunity(res.data);
    } catch {
      setError('Community not found or failed to load.');
    } finally {
      setLoading(false);
    }
  };

  const fetchPosts = async (targetPage = postPage, sortMode = postSort) => {
    if (!identifier) return;
    setPostsLoading(true);
    try {
      const res = await api.get(`/communities/${identifier}/posts/?sort=${sortMode}&page=${targetPage}&page_size=10`);
      setPosts(res.data?.posts || []);
      setPinnedPosts(res.data?.pinned_posts || []);
      if (res.data?.pagination) setPostPagination(res.data.pagination);
    } catch {
      setPosts([]);
    } finally {
      setPostsLoading(false);
    }
  };

  const fetchMembers = async () => {
    try {
      const res = await api.get(`/communities/${identifier}/members/`);
      setMembersData(res.data);
    } catch {
      setMembersData({ members: [], pending_requests: [], banned_members: [] });
    }
  };

  const fetchModeration = async () => {
    try {
      const res = await api.get(`/communities/${identifier}/moderation/`);
      setModData(res.data);
    } catch {
      setModData({ pending_requests: [], reports: [], logs: [] });
    }
  };

  useEffect(() => {
    fetchCommunity();
  }, [identifier]);

  useEffect(() => {
    if (!community) return;
    const canViewPrivate = community.privacy !== 'private' || community.is_joined;
    if (canViewPrivate) {
      fetchPosts(postPage, postSort);
      fetchMembers();
    }
    if (['owner', 'admin', 'moderator'].includes(community.my_role)) {
      fetchModeration();
    }
  }, [community?.id, community?.is_joined, postPage, postSort]);

  const myRole = community?.my_role;
  const isOwner = myRole === 'owner';
  const isAdminOrOwner = myRole === 'owner' || myRole === 'admin';
  const isModeratorOrAbove = ['owner', 'admin', 'moderator'].includes(myRole);
  const canViewContent = community && (community.privacy !== 'private' || community.is_joined);

  const handleToggleJoin = async () => {
    if (!community) return;
    if (community.is_joined) {
      setConfirmModal({ type: 'leave' });
      return;
    }
    try {
      const res = await api.post(`/communities/${community.id}/join/`);
      showToast(res.data?.message || 'Membership updated.');
      await fetchCommunity();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not update membership.', 'error');
    }
  };

  const handleConfirmAction = async () => {
    const action = confirmModal;
    setConfirmModal(null);
    if (!action) return;
    try {
      if (action.type === 'leave') {
        const res = await api.post(`/communities/${community.id}/join/`);
        showToast(res.data?.message || 'Left community.');
        await fetchCommunity();
      } else if (action.type === 'delete_community') {
        await api.delete(`/communities/${community.id}/`);
        showToast('Community deleted.');
        navigate('/communities');
      } else if (action.type === 'delete_post') {
        await api.delete(`/posts/${action.postId}/`);
        showToast('Post deleted.');
        fetchPosts(postPage, postSort);
        fetchCommunity();
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'Action failed.', 'error');
    }
  };

  const handleToggleMute = async () => {
    try {
      const res = await api.post(`/communities/${community.id}/mute/`);
      setCommunity((prev) => ({ ...prev, is_muted: Boolean(res.data?.is_muted) }));
      showToast(res.data?.is_muted ? 'Community notifications muted.' : 'Community notifications unmuted.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update mute setting.', 'error');
    }
  };

  const handleRespondInvite = async (decision) => {
    try {
      await api.post(`/communities/${community.id}/invite/respond/`, { decision });
      showToast(decision === 'accept' ? 'Invitation accepted!' : 'Invitation declined.');
      await fetchCommunity();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to respond to invite.', 'error');
    }
  };

  const handleFileUpload = async (file, kind) => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kind', kind);
      const res = await api.post('/communities/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (kind === 'image') {
        setPostImages((prev) => [...prev, res.data.url]);
      } else {
        setPostAttachments((prev) => [...prev, res.data]);
      }
    } catch (err) {
      showToast(err.response?.data?.error || 'File upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    const cleanedOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!postContent.trim() && postImages.length === 0 && postAttachments.length === 0 && !pollQuestion.trim()) {
      showToast('Add text, an image, a document, or a poll.', 'error');
      return;
    }
    if (showPoll && pollQuestion.trim() && cleanedOptions.length < 2) {
      showToast('A poll requires at least 2 options.', 'error');
      return;
    }

    setPosting(true);
    try {
      await api.post('/posts/', {
        content: postContent.trim(),
        images: postImages,
        attachments: postAttachments,
        community: community.id,
        is_pinned: isModeratorOrAbove ? pinAnnouncement : false,
        poll_question: showPoll ? pollQuestion.trim() : '',
        poll_options: showPoll && pollQuestion.trim()
          ? cleanedOptions.map((text, idx) => ({ id: idx + 1, text, votes: 0, voters: [] }))
          : [],
      });
      setPostContent('');
      setPostImages([]);
      setPostAttachments([]);
      setShowPoll(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      setPinAnnouncement(false);
      if (refreshUser) refreshUser();
      showToast('Post published.');
      setPostPage(1);
      await fetchPosts(1, postSort);
      await fetchCommunity();
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not publish post.', 'error');
    } finally {
      setPosting(false);
    }
  };

  const handleSaveEditPost = async (postId) => {
    try {
      const res = await api.patch(`/posts/${postId}/`, { content: editingPostContent });
      setPosts((prev) => prev.map((p) => (p.id === postId ? res.data : p)));
      setEditingPostId(null);
      showToast('Post updated.');
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to update post.', 'error');
    }
  };

  const handleTogglePin = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/pin/`);
      showToast(res.data?.is_pinned ? 'Post pinned.' : 'Post unpinned.');
      await fetchPosts(postPage, postSort);
      if (isModeratorOrAbove) fetchModeration();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to toggle pin.', 'error');
    }
  };

  const handleLike = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/like/`);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, is_liked: res.data.liked, likes_count: res.data.likes_count } : p
        )
      );
    } catch {}
  };

  const handleSaveBookmark = async (postId) => {
    try {
      const res = await api.post(`/posts/${postId}/save/`);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, is_saved: res.data.saved, saves_count: res.data.saves_count } : p
        )
      );
    } catch {}
  };

  const handleVotePoll = async (postId, optionId) => {
    try {
      const res = await api.post(`/posts/${postId}/vote/`, { option_id: optionId });
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, poll_options: res.data.poll_options } : p)));
    } catch {}
  };

  const toggleComments = async (postId) => {
    const next = !openComments[postId];
    setOpenComments((prev) => ({ ...prev, [postId]: next }));
    if (next) {
      try {
        const res = await api.get(`/posts/${postId}/comments/`);
        setCommentsMap((prev) => ({ ...prev, [postId]: res.data }));
      } catch {}
    }
  };

  const handleSubmitComment = async (postId) => {
    const text = (commentText[postId] || '').trim();
    if (!text) return;
    try {
      const payload = { content: text };
      if (replyTarget[postId]?.id) payload.parent = replyTarget[postId].id;
      await api.post(`/posts/${postId}/comments/`, payload);
      setCommentText((prev) => ({ ...prev, [postId]: '' }));
      setReplyTarget((prev) => ({ ...prev, [postId]: null }));
      const res = await api.get(`/posts/${postId}/comments/`);
      setCommentsMap((prev) => ({ ...prev, [postId]: res.data }));
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p)));
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not post comment.', 'error');
    }
  };

  const handleMemberAction = async (targetUserId, action) => {
    try {
      const res = await api.post(`/communities/${community.id}/members/${targetUserId}/action/`, { action });
      showToast(res.data?.message || 'Action completed.');
      await Promise.all([fetchMembers(), fetchCommunity(), fetchModeration()]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Moderation action failed.', 'error');
    }
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!inviteIdentifier.trim()) return;
    try {
      const res = await api.post(`/communities/${community.id}/invite/`, { identifier: inviteIdentifier.trim() });
      showToast(res.data?.message || 'Invitation sent.');
      setInviteIdentifier('');
      setInviteModalOpen(false);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not send invitation.', 'error');
    }
  };

  const handleTransferOwnership = async (e) => {
    e.preventDefault();
    if (!transferUsername.trim()) return;
    try {
      await api.post(`/communities/${community.id}/transfer-ownership/`, { username: transferUsername.trim() });
      showToast('Ownership transferred.');
      setTransferUsername('');
      await Promise.all([fetchCommunity(), fetchMembers(), fetchModeration()]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Transfer failed.', 'error');
    }
  };

  const handleReportAction = async (reportId, action) => {
    try {
      const res = await api.post(`/communities/${community.id}/moderation/reports/${reportId}/`, { action });
      showToast(res.data?.message || 'Report updated.');
      await Promise.all([fetchModeration(), fetchPosts(postPage, postSort)]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Report action failed.', 'error');
    }
  };

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!reportModal) return;
    try {
      if (reportModal.type === 'community') {
        await api.post(`/communities/${community.id}/report/`, { reason: reportReason, details: reportDetails });
      } else {
        await api.post('/moderation/report/', {
          content_type: 'post',
          target_id: reportModal.targetId,
          reason: reportReason,
          details: reportDetails,
        });
      }
      showToast('Report submitted to moderators.');
      setReportModal(null);
      setReportDetails('');
      if (isModeratorOrAbove) fetchModeration();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to submit report.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
        <Header />
        <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="bg-white rounded-3xl p-6 border border-slate-100 animate-pulse space-y-4">
            <div className="h-44 bg-slate-100 rounded-2xl" />
            <div className="h-6 bg-slate-100 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-2/3" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !community) {
    return (
      <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
        <Header />
        <main className="max-w-2xl mx-auto px-4 py-12 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h2 className="text-lg font-bold text-slate-900">{error || 'Community not found'}</h2>
          <Link to="/communities" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold">
            <ArrowLeft className="w-4 h-4" /> Back to Communities
          </Link>
        </main>
      </div>
    );
  }

  const bannerUrl = community.banner_image || categoryBanners[community.category] || categoryBanners.general;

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
            <Link to="/communities" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-900">
              <ArrowLeft className="w-4 h-4" /> All Campus Communities
            </Link>

            {/* Community Hero Header */}
            <div className="bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-xs">
              <div className="relative h-40 sm:h-52 bg-slate-900">
                <img src={bannerUrl} alt={community.name} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              </div>

              <div className="p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 relative z-10">
                  <div className="flex items-end gap-4">
                    <img
                      src={community.profile_image || `https://api.dicebear.com/7.x/shapes/svg?seed=${community.slug}`}
                      alt={community.name}
                      className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-md bg-white shrink-0"
                    />
                    <div className="pt-12 sm:pt-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{community.name}</h1>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 inline-flex items-center gap-1">
                          {community.privacy === 'private' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                          {community.privacy === 'private' ? 'Private' : 'Public'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {community.members_count} {community.members_count === 1 ? 'member' : 'members'} • {community.posts_count ?? 0} posts
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleJoin}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                        community.is_joined
                          ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          : community.my_status === 'pending'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-[#ee6963] text-white hover:bg-[#db4d46]'
                      }`}
                    >
                      {community.is_joined ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" /> Joined
                        </>
                      ) : community.my_status === 'pending' ? (
                        <>
                          <Clock className="w-3.5 h-3.5" /> Requested
                        </>
                      ) : (
                        <span>{community.privacy === 'private' ? 'Request to Join' : 'Join Community'}</span>
                      )}
                    </button>

                    {community.is_joined && (
                      <>
                        <button
                          type="button"
                          onClick={() => setInviteModalOpen(true)}
                          className="px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Invite
                        </button>
                        <button
                          type="button"
                          onClick={handleToggleMute}
                          title={community.is_muted ? 'Unmute notifications' : 'Mute notifications'}
                          className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                        >
                          {community.is_muted ? <BellOff className="w-4 h-4 text-rose-500" /> : <Bell className="w-4 h-4" />}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(window.location.href);
                        showToast('Community link copied.');
                      }}
                      className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                      title="Share community"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setReportModal({ type: 'community', targetId: community.id, label: community.name })}
                      className="p-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-amber-50 hover:text-amber-700 cursor-pointer"
                      title="Report community"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {community.my_pending_invite && (
                  <div className="mt-4 p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-indigo-900">
                      You have been invited to join <strong>{community.name}</strong>.
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleRespondInvite('accept')}
                        className="px-3.5 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Accept Invite
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespondInvite('decline')}
                        className="px-3.5 py-1.5 rounded-xl bg-white text-slate-600 border border-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                )}

                {/* Navigation Tabs */}
                <div className="flex flex-wrap items-center gap-1.5 mt-5 pt-4 border-t border-slate-100">
                  {[
                    { id: 'feed', label: 'Discussion Feed' },
                    { id: 'about', label: 'About & Rules' },
                    { id: 'members', label: `Members (${community.members_count})` },
                    ...(isModeratorOrAbove ? [{ id: 'moderation', label: `Moderation${community.pending_requests_count ? ` (${community.pending_requests_count})` : ''}` }] : []),
                    ...(isAdminOrOwner ? [{ id: 'settings', label: 'Settings' }] : []),
                  ].map((tab) => (
                    <button
                      type="button"
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        activeTab === tab.id
                          ? 'bg-[#ee6963] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!canViewContent ? (
              <div className="bg-white rounded-3xl p-10 border border-slate-100 text-center space-y-3">
                <Lock className="w-10 h-10 text-amber-500 mx-auto" />
                <h3 className="text-base font-bold text-slate-900">This is a Private Community</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Request to join and wait for moderator approval to view discussions, resources, and members.
                </p>
              </div>
            ) : (
              <>
                {/* DISCUSSION FEED TAB */}
                {activeTab === 'feed' && (
                  <div className="space-y-5">
                    {/* Pinned Announcements */}
                    {pinnedPosts.length > 0 && (
                      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
                        <div className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                          <Pin className="w-3.5 h-3.5" /> Pinned Announcements
                        </div>
                        {pinnedPosts.map((pin) => (
                          <div key={pin.id} className="bg-white/90 rounded-xl p-3 text-xs border border-amber-100">
                            <span className="font-bold text-slate-900">{pin.author?.display_name}:</span>{' '}
                            <span className="text-slate-700">{pin.content}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Post Composer (Active Members Only) */}
                    {community.is_joined && (
                      <form onSubmit={handleCreatePost} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-3">
                        <textarea
                          rows={3}
                          value={postContent}
                          onChange={(e) => setPostContent(e.target.value)}
                          placeholder={`Share something with ${community.name}...`}
                          className="w-full px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
                        />

                        {postImages.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {postImages.map((img, i) => (
                              <div key={i} className="relative">
                                <img src={img} alt="" className="w-16 h-16 rounded-xl object-cover border border-slate-200" />
                                <button
                                  type="button"
                                  onClick={() => setPostImages((prev) => prev.filter((_, idx) => idx !== i))}
                                  className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center text-[10px] cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {postAttachments.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {postAttachments.map((att, i) => (
                              <span key={i} className="px-3 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5">
                                <FileText className="w-3.5 h-3.5" /> {att.name}
                                <button
                                  type="button"
                                  onClick={() => setPostAttachments((prev) => prev.filter((_, idx) => idx !== i))}
                                  className="cursor-pointer"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}

                        {showPoll && (
                          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <input
                              type="text"
                              value={pollQuestion}
                              onChange={(e) => setPollQuestion(e.target.value)}
                              placeholder="Poll question..."
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                            />
                            {pollOptions.map((opt, idx) => (
                              <input
                                key={idx}
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const next = [...pollOptions];
                                  next[idx] = e.target.value;
                                  setPollOptions(next);
                                }}
                                placeholder={`Option ${idx + 1}`}
                                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                              />
                            ))}
                            {pollOptions.length < 5 && (
                              <button
                                type="button"
                                onClick={() => setPollOptions((prev) => [...prev, ''])}
                                className="text-[11px] font-bold text-indigo-600 cursor-pointer flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" /> Add Option
                              </button>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              ref={imageInputRef}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleFileUpload(e.target.files?.[0], 'image')}
                            />
                            <input
                              ref={docInputRef}
                              type="file"
                              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.xlsx,.csv"
                              className="hidden"
                              onChange={(e) => handleFileUpload(e.target.files?.[0], 'document')}
                            />
                            <button
                              type="button"
                              onClick={() => imageInputRef.current?.click()}
                              className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer"
                            >
                              <ImageIcon className="w-3.5 h-3.5 text-emerald-600" /> Image
                            </button>
                            <button
                              type="button"
                              onClick={() => docInputRef.current?.click()}
                              className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-indigo-600" /> Document
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowPoll((prev) => !prev)}
                              className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-600 flex items-center gap-1.5 cursor-pointer"
                            >
                              <BarChart2 className="w-3.5 h-3.5 text-amber-600" /> Poll
                            </button>
                            {isModeratorOrAbove && (
                              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer ml-1">
                                <input
                                  type="checkbox"
                                  checked={pinAnnouncement}
                                  onChange={(e) => setPinAnnouncement(e.target.checked)}
                                />
                                Pin Announcement
                              </label>
                            )}
                          </div>

                          <button
                            type="submit"
                            disabled={posting || uploading}
                            className="px-4 py-1.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
                          >
                            {(posting || uploading) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span>Post</span>
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Sort Bar */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        {[
                          { id: 'latest', label: 'Latest' },
                          { id: 'popular', label: 'Popular' },
                          { id: 'pinned', label: 'Pinned' },
                        ].map((s) => (
                          <button
                            type="button"
                            key={s.id}
                            onClick={() => {
                              setPostSort(s.id);
                              setPostPage(1);
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                              postSort === s.id
                                ? 'bg-slate-900 text-white'
                                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                      <span className="text-xs text-slate-400">{postPagination.total_count} posts</span>
                    </div>

                    {/* Posts List */}
                    {postsLoading ? (
                      <div className="space-y-3">
                        {[1, 2].map((i) => (
                          <div key={i} className="bg-white rounded-2xl p-5 border border-slate-100 animate-pulse space-y-3">
                            <div className="h-4 bg-slate-100 rounded w-1/3" />
                            <div className="h-3 bg-slate-100 rounded w-full" />
                          </div>
                        ))}
                      </div>
                    ) : posts.length === 0 ? (
                      <div className="bg-white rounded-2xl p-8 border border-slate-100 text-center text-xs text-slate-500">
                        No posts yet in this community.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {posts.map((post) => {
                          const isPostAuthor = post.author?.username === user?.username;
                          const totalVotes = (post.poll_options || []).reduce((acc, o) => acc + (o.votes || 0), 0);
                          return (
                            <div key={post.id} className="bg-white rounded-2xl p-5 border border-slate-100 shadow-xs space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <Link to={`/profile/${post.author?.username}`} className="flex items-center gap-3">
                                  <img
                                    src={post.author?.avatar}
                                    alt={post.author?.display_name}
                                    className="w-10 h-10 rounded-full object-cover bg-slate-100"
                                  />
                                  <div>
                                    <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                      <span>{post.author?.display_name}</span>
                                      {post.is_pinned && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-0.5">
                                          <Pin className="w-2.5 h-2.5" /> Pinned
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[11px] text-slate-400">
                                      @{post.author?.username} • {formatPostDate(post.created_at)}
                                    </div>
                                  </div>
                                </Link>

                                <div className="flex items-center gap-1">
                                  {isModeratorOrAbove && (
                                    <button
                                      type="button"
                                      onClick={() => handleTogglePin(post.id)}
                                      title={post.is_pinned ? 'Unpin' : 'Pin'}
                                      className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600 cursor-pointer"
                                    >
                                      <Pin className="w-4 h-4" />
                                    </button>
                                  )}
                                  {isPostAuthor && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPostId(post.id);
                                        setEditingPostContent(post.content || '');
                                      }}
                                      title="Edit post"
                                      className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                  )}
                                  {(isPostAuthor || isModeratorOrAbove) && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmModal({ type: 'delete_post', postId: post.id })}
                                      title="Delete post"
                                      className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setReportModal({ type: 'post', targetId: post.id, label: 'this post' })}
                                    title="Report post"
                                    className="p-1.5 rounded-lg text-slate-400 hover:bg-amber-50 hover:text-amber-600 cursor-pointer"
                                  >
                                    <Flag className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>

                              {editingPostId === post.id ? (
                                <div className="space-y-2">
                                  <textarea
                                    rows={3}
                                    value={editingPostContent}
                                    onChange={(e) => setEditingPostContent(e.target.value)}
                                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                                  />
                                  <div className="flex justify-end gap-2">
                                    <button type="button" onClick={() => setEditingPostId(null)} className="px-3 py-1 text-xs text-slate-500 cursor-pointer">
                                      Cancel
                                    </button>
                                    <button type="button" onClick={() => handleSaveEditPost(post.id)} className="px-3 py-1 text-xs font-bold bg-[#ee6963] text-white rounded-lg cursor-pointer">
                                      Save
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                post.content && <p className="text-xs sm:text-sm text-slate-700 whitespace-pre-line">{post.content}</p>
                              )}

                              {post.images?.length > 0 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {post.images.map((img, i) => (
                                    <img key={i} src={img} alt="" className="w-full max-h-72 object-cover rounded-xl border border-slate-100" />
                                  ))}
                                </div>
                              )}

                              {post.attachments?.length > 0 && (
                                <div className="space-y-1.5">
                                  {post.attachments.map((att, i) => (
                                    <a
                                      key={i}
                                      href={att.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                                    >
                                      <span className="inline-flex items-center gap-2 truncate">
                                        <FileText className="w-4 h-4 shrink-0" /> {att.name}
                                      </span>
                                      <Download className="w-3.5 h-3.5 shrink-0" />
                                    </a>
                                  ))}
                                </div>
                              )}

                              {post.poll_question && (
                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                  <div className="text-xs font-bold text-slate-900">{post.poll_question}</div>
                                  {(post.poll_options || []).map((opt) => {
                                    const pct = totalVotes > 0 ? Math.round(((opt.votes || 0) / totalVotes) * 100) : 0;
                                    const voted = Array.isArray(opt.voters) && opt.voters.includes(user?.username);
                                    return (
                                      <button
                                        type="button"
                                        key={opt.id}
                                        onClick={() => handleVotePoll(post.id, opt.id)}
                                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs relative overflow-hidden cursor-pointer ${
                                          voted ? 'border-[#ee6963] font-bold' : 'border-slate-200 bg-white'
                                        }`}
                                      >
                                        <div className="absolute inset-y-0 left-0 bg-rose-100/60" style={{ width: `${pct}%` }} />
                                        <div className="relative flex justify-between">
                                          <span>{opt.text}</span>
                                          <span>{pct}%</span>
                                        </div>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                                <div className="flex items-center gap-4">
                                  <button
                                    type="button"
                                    onClick={() => handleLike(post.id)}
                                    className={`inline-flex items-center gap-1.5 cursor-pointer font-semibold ${post.is_liked ? 'text-[#ee6963]' : 'hover:text-slate-800'}`}
                                  >
                                    <Heart className={`w-4 h-4 ${post.is_liked ? 'fill-current' : ''}`} /> {post.likes_count || 0}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleComments(post.id)}
                                    className="inline-flex items-center gap-1.5 hover:text-slate-800 cursor-pointer font-semibold"
                                  >
                                    <MessageSquare className="w-4 h-4" /> {post.comments_count || 0}
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleSaveBookmark(post.id)}
                                  className={`inline-flex items-center gap-1 cursor-pointer font-semibold ${post.is_saved ? 'text-indigo-600' : 'hover:text-slate-800'}`}
                                >
                                  <Bookmark className={`w-4 h-4 ${post.is_saved ? 'fill-current' : ''}`} /> Save
                                </button>
                              </div>

                              {/* Comments & Nested Replies */}
                              {openComments[post.id] && (
                                <div className="pt-3 border-t border-slate-100 space-y-3">
                                  {(commentsMap[post.id] || []).map((c) => (
                                    <div key={c.id} className="space-y-2">
                                      <div className="bg-slate-50 rounded-xl p-3 text-xs">
                                        <div className="flex items-center justify-between">
                                          <span className="font-bold text-slate-900">{c.author_name}</span>
                                          <button
                                            type="button"
                                            onClick={() => setReplyTarget((prev) => ({ ...prev, [post.id]: { id: c.id, author_name: c.author_name } }))}
                                            className="text-[11px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                                          >
                                            Reply
                                          </button>
                                        </div>
                                        <p className="text-slate-700 mt-1">{c.content}</p>
                                      </div>

                                      {(c.replies || []).map((rep) => (
                                        <div key={rep.id} className="ml-6 bg-slate-50/70 border-l-2 border-indigo-200 rounded-r-xl p-2.5 text-xs">
                                          <span className="font-bold text-slate-900">{rep.author_name}:</span>{' '}
                                          <span className="text-slate-700">{rep.content}</span>
                                        </div>
                                      ))}
                                    </div>
                                  ))}

                                  {replyTarget[post.id] && (
                                    <div className="text-[11px] text-indigo-600 flex items-center justify-between bg-indigo-50 px-3 py-1 rounded-lg">
                                      <span>Replying to {replyTarget[post.id].author_name}</span>
                                      <button type="button" onClick={() => setReplyTarget((prev) => ({ ...prev, [post.id]: null }))} className="cursor-pointer">
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}

                                  <div className="flex items-center gap-2">
                                    <input
                                      type="text"
                                      value={commentText[post.id] || ''}
                                      onChange={(e) => setCommentText((prev) => ({ ...prev, [post.id]: e.target.value }))}
                                      placeholder="Write a comment or reply..."
                                      className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSubmitComment(post.id)}
                                      className="p-2 rounded-xl bg-[#ee6963] text-white cursor-pointer"
                                    >
                                      <Send className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}

                        {postPagination.total_pages > 1 && (
                          <div className="flex items-center justify-between bg-white rounded-2xl px-4 py-3 border border-slate-100 text-xs">
                            <button
                              type="button"
                              disabled={!postPagination.has_previous}
                              onClick={() => setPostPage((p) => Math.max(1, p - 1))}
                              className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" /> Prev
                            </button>
                            <span>Page {postPagination.page} of {postPagination.total_pages}</span>
                            <button
                              type="button"
                              disabled={!postPagination.has_next}
                              onClick={() => setPostPage((p) => p + 1)}
                              className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                            >
                              Next <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ABOUT & RULES TAB */}
                {activeTab === 'about' && (
                  <div className="bg-white rounded-2xl p-6 border border-slate-100 space-y-5">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">About {community.name}</h3>
                      <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{community.description}</p>
                    </div>
                    {community.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {community.tags.map((tag) => (
                          <span key={tag} className="px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 mb-2">Community Rules</h4>
                      {community.rules?.length > 0 ? (
                        <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600">
                          {community.rules.map((r, i) => (
                            <li key={i}>{r}</li>
                          ))}
                        </ol>
                      ) : (
                        <p className="text-xs text-slate-400">No specific rules listed yet.</p>
                      )}
                    </div>
                  </div>
                )}

                {/* MEMBERS TAB */}
                {activeTab === 'members' && (
                  <div className="space-y-4">
                    {isModeratorOrAbove && membersData.pending_requests?.length > 0 && (
                      <div className="bg-white rounded-2xl p-5 border border-amber-200 space-y-3">
                        <h3 className="text-sm font-bold text-slate-900">Pending Join Requests</h3>
                        {membersData.pending_requests.map((m) => (
                          <div key={m.user_id} className="flex items-center justify-between gap-3 py-2 border-t border-slate-100">
                            <div className="flex items-center gap-2.5">
                              <img src={m.avatar} alt={m.display_name} className="w-8 h-8 rounded-full object-cover" />
                              <div>
                                <div className="text-xs font-bold text-slate-900">{m.display_name}</div>
                                <div className="text-[11px] text-slate-400">@{m.username}</div>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <button type="button" onClick={() => handleMemberAction(m.user_id, 'approve')} className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">
                                Approve
                              </button>
                              <button type="button" onClick={() => handleMemberAction(m.user_id, 'reject')} className="px-3 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer">
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Members ({membersData.members?.length || 0})</h3>
                      <div className="divide-y divide-slate-100">
                        {(membersData.members || []).map((m) => (
                          <div key={m.user_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <Link to={`/profile/${m.username}`} className="flex items-center gap-3">
                              <img src={m.avatar} alt={m.display_name} className="w-9 h-9 rounded-full object-cover" />
                              <div>
                                <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                                  <span>{m.display_name}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-indigo-50 text-indigo-700 capitalize">{m.role}</span>
                                </div>
                                <div className="text-[11px] text-slate-400">@{m.username} • {m.department}</div>
                              </div>
                            </Link>

                            {isModeratorOrAbove && m.username !== user?.username && m.role !== 'owner' && (
                              <div className="flex flex-wrap gap-1.5">
                                {isAdminOrOwner && m.role === 'member' && (
                                  <button type="button" onClick={() => handleMemberAction(m.user_id, 'promote_moderator')} className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold cursor-pointer">
                                    Make Mod
                                  </button>
                                )}
                                {isOwner && m.role !== 'admin' && (
                                  <button type="button" onClick={() => handleMemberAction(m.user_id, 'promote_admin')} className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-[11px] font-bold cursor-pointer">
                                    Make Admin
                                  </button>
                                )}
                                {isAdminOrOwner && m.role !== 'member' && (
                                  <button type="button" onClick={() => handleMemberAction(m.user_id, 'demote_member')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold cursor-pointer">
                                    Demote
                                  </button>
                                )}
                                <button type="button" onClick={() => handleMemberAction(m.user_id, 'remove')} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold cursor-pointer">
                                  Remove
                                </button>
                                <button type="button" onClick={() => handleMemberAction(m.user_id, 'ban')} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer">
                                  Ban
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {isModeratorOrAbove && membersData.banned_members?.length > 0 && (
                      <div className="bg-white rounded-2xl p-5 border border-rose-100 space-y-3">
                        <h3 className="text-sm font-bold text-rose-700">Banned Users</h3>
                        {membersData.banned_members.map((m) => (
                          <div key={m.user_id} className="flex items-center justify-between py-2 border-t border-slate-100 text-xs">
                            <span>{m.display_name} (@{m.username})</span>
                            <button type="button" onClick={() => handleMemberAction(m.user_id, 'unban')} className="px-3 py-1 rounded-lg bg-slate-100 font-semibold cursor-pointer">
                              Unban
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* MODERATION & LOGS TAB */}
                {activeTab === 'moderation' && isModeratorOrAbove && (
                  <div className="space-y-4">
                    <div className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Shield className="w-4 h-4 text-indigo-600" /> Reports Queue
                      </h3>
                      {modData.reports?.length === 0 ? (
                        <p className="text-xs text-slate-400">No reports to review.</p>
                      ) : (
                        modData.reports.map((rep) => (
                          <div key={rep.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div>
                              <div className="font-bold text-slate-900">
                                {rep.content_type.toUpperCase()} #{rep.target_id} • {rep.reason} ({rep.status})
                              </div>
                              <div className="text-slate-500">Reported by @{rep.reporter_username}{rep.details ? ` — ${rep.details}` : ''}</div>
                            </div>
                            {rep.status === 'pending' && (
                              <div className="flex gap-1.5">
                                {rep.content_type === 'post' && (
                                  <button type="button" onClick={() => handleReportAction(rep.id, 'resolve_delete')} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer">
                                    Delete Post
                                  </button>
                                )}
                                <button type="button" onClick={() => handleReportAction(rep.id, 'dismiss')} className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 font-semibold cursor-pointer">
                                  Dismiss
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="bg-white rounded-2xl p-5 border border-slate-100 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Moderation Activity Log</h3>
                      {modData.logs?.length === 0 ? (
                        <p className="text-xs text-slate-400">No moderation activity recorded yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-100 text-xs">
                          {modData.logs.map((log) => (
                            <div key={log.id} className="py-2 flex items-center justify-between gap-2">
                              <span>
                                <strong>{log.actor_name}</strong>: {log.details}
                              </span>
                              <span className="text-[11px] text-slate-400 shrink-0">{formatPostDate(log.created_at)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SETTINGS TAB */}
                {activeTab === 'settings' && isAdminOrOwner && (
                  <div className="bg-white rounded-2xl p-6 border border-slate-100 space-y-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <Settings className="w-4 h-4 text-slate-600" /> Community Settings
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">Update name, images, privacy, tags, and rules.</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditModalOpen(true)}
                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Edit Details
                      </button>
                    </div>

                    {isOwner && (
                      <>
                        <form onSubmit={handleTransferOwnership} className="pt-4 border-t border-slate-100 space-y-2">
                          <label className="block text-xs font-bold text-slate-900">Transfer Ownership</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={transferUsername}
                              onChange={(e) => setTransferUsername(e.target.value)}
                              placeholder="Active member username or email"
                              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200"
                            />
                            <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer">
                              Transfer
                            </button>
                          </div>
                        </form>

                        <div className="pt-4 border-t border-rose-100 flex items-center justify-between">
                          <div>
                            <div className="text-xs font-bold text-rose-700">Danger Zone</div>
                            <div className="text-[11px] text-slate-500">Permanently delete this community and its memberships.</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setConfirmModal({ type: 'delete_community' })}
                            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
                          >
                            Delete Community
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </PageReveal>
        </div>
      </main>


      <CommunityFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        initialCommunity={community}
        onSaved={(updated) => setCommunity(updated)}
        onNotify={showToast}
      />

      {/* Invite Modal */}
      {inviteModalOpen && (
        <div onClick={() => setInviteModalOpen(false)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Invite Student</h3>
            <form onSubmit={handleInviteSubmit} className="space-y-3">
              <input
                type="text"
                required
                value={inviteIdentifier}
                onChange={(e) => setInviteIdentifier(e.target.value)}
                placeholder="Roll number, username, or @gbu.ac.in email"
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setInviteModalOpen(false)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold cursor-pointer">
                  Send Invite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmModal && (
        <div onClick={() => setConfirmModal(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Confirm Action</h3>
            <p className="text-xs text-slate-500">
              {confirmModal.type === 'delete_community'
                ? `Permanently delete "${community.name}"?`
                : confirmModal.type === 'delete_post'
                  ? 'Delete this post permanently?'
                  : `Leave "${community.name}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmModal(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmAction} className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer">
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportModal && (
        <div onClick={() => setReportModal(null)} className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Report {reportModal.label}</h3>
            <form onSubmit={handleReportSubmit} className="space-y-3">
              <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
                <option value="spam">Spam or Misleading Content</option>
                <option value="harassment">Harassment or Bullying</option>
                <option value="offensive">Hate Speech or Offensive Content</option>
                <option value="other">Other Policy Violation</option>
              </select>
              <textarea
                rows={3}
                value={reportDetails}
                onChange={(e) => setReportDetails(e.target.value)}
                placeholder="Additional details..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setReportModal(null)} className="px-4 py-2 text-xs text-slate-600 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold cursor-pointer">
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

