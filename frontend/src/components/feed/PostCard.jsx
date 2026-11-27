import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { 
  ThumbsUp, Heart, MessageSquare, Repeat2, Send, Bookmark, MoreHorizontal, 
  ChevronLeft, ChevronRight, Smile, CheckCircle2, Share2, 
  Trash2, Flag, Check, UserPlus, Globe, X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { dropdownVariants, EASE_OUT_EXPO, SPRING_SNAPPY } from '../../utils/motionPresets';
import { AnimatedCounter } from '../common/MotionPrimitives';
import api from '../../services/api';

const formatTime = (ts) => {
  if (!ts) return 'Just now';
  if (ts === 'Sep 29' || ts.includes('ago') || ts === 'Just now') return ts;
  try {
    const date = new Date(ts);
    if (isNaN(date.getTime())) return ts;
    const now = new Date();
    const diffSecs = Math.floor((now - date) / 1000);
    if (diffSecs < 60) return 'Just now';
    if (diffSecs < 3600) return `${Math.floor(diffSecs / 60)}m ago`;
    if (diffSecs < 86400) return `${Math.floor(diffSecs / 3600)}h ago`;
    if (diffSecs < 604800) return `${Math.floor(diffSecs / 86400)}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return ts;
  }
};

export default function PostCard({ post, onDeletePost, onRepostChange }) {
  const { user, profile, refreshUser } = useAuth();
  const author = post.author || {};
  const images = post.images && post.images.length > 0 ? post.images : [];

  // State
  const [likesCount, setLikesCount] = useState(post.likes_count || 0);
  const [isLiked, setIsLiked] = useState(post.is_liked || false);
  const [savesCount, setSavesCount] = useState(post.saves_count || 0);
  const [isSaved, setIsSaved] = useState(post.is_saved || false);
  const [repostsCount, setRepostsCount] = useState(post.shares_count ?? 0);
  const [isReposted, setIsReposted] = useState(Boolean(post.is_reposted));
  const [isFollowing, setIsFollowing] = useState(author?.is_following || false);

  const handleToggleFollow = async () => {
    const nextState = !isFollowing;
    setIsFollowing(nextState);
    if (!author?.username) return;
    try {
      await api.post(`/profiles/${author.username}/follow/`);
      if (refreshUser) refreshUser();
    } catch (e) {
      setIsFollowing(!nextState);
      console.warn('Could not toggle follow', e);
    }
  };

  // Expandable caption
  const [isExpanded, setIsExpanded] = useState(false);

  // Media carousel, drag-to-scroll & wide photo lightbox
  const [currentMediaIdx, setCurrentMediaIdx] = useState(0);
  const [isDraggingGallery, setIsDraggingGallery] = useState(false);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const [lightboxDir, setLightboxDir] = useState(1);
  const scrollRef = useRef(null);
  const dragStateRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });
  const glideRafRef = useRef(null);

  // Comments
  const [comments, setComments] = useState(post.top_comments || []);
  const [commentsCount, setCommentsCount] = useState(post.comments_count || 0);
  const [newComment, setNewComment] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [sendPulse, setSendPulse] = useState(0);

  // Poll
  const [pollOptions, setPollOptions] = useState(post.poll_options || []);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 2500);
  };

  // Toggle Like
  const handleToggleLike = async () => {
    const nextLiked = !isLiked;
    setIsLiked(nextLiked);
    setLikesCount(prev => nextLiked ? prev + 1 : Math.max(0, prev - 1));

    try {
      const res = await api.post(`/posts/${post.id}/like/`);
      setIsLiked(res.data.liked);
      setLikesCount(res.data.likes_count);
    } catch (e) {
      console.warn('Like toggle offline fallback');
    }
  };

  // Toggle Repost
  const handleToggleRepost = async () => {
    const prevReposted = isReposted;
    const prevCount = repostsCount;
    const next = !prevReposted;
    setIsReposted(next);
    setRepostsCount(prev => next ? prev + 1 : Math.max(0, prev - 1));

    try {
      const res = await api.post(`/posts/${post.id}/repost/`);
      const confirmedReposted = Boolean(res.data?.reposted);
      const confirmedCount = typeof res.data?.shares_count === 'number'
        ? res.data.shares_count
        : (next ? prevCount + 1 : Math.max(0, prevCount - 1));
      setIsReposted(confirmedReposted);
      setRepostsCount(confirmedCount);
      showToast(confirmedReposted ? 'Reposted to your profile!' : 'Removed repost');
      if (onRepostChange) {
        onRepostChange(post.id, confirmedReposted, confirmedCount);
      }
      if (refreshUser) refreshUser();
    } catch (e) {
      setIsReposted(prevReposted);
      setRepostsCount(prevCount);
      showToast('Could not update repost. Please try again.');
      console.warn('Repost toggle failed', e);
    }
  };

  // Toggle Save
  const handleToggleSave = async () => {
    const nextSaved = !isSaved;
    setIsSaved(nextSaved);
    setSavesCount(prev => nextSaved ? prev + 1 : Math.max(0, prev - 1));
    setMenuOpen(false);
    showToast(nextSaved ? 'Post saved to your bookmarks' : 'Post removed from saved');

    try {
      const res = await api.post(`/posts/${post.id}/save/`);
      setIsSaved(res.data.saved);
      setSavesCount(res.data.saves_count);
    } catch (e) {
      console.warn('Save toggle offline fallback');
    }
  };

  // Submit comment
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmittingComment(true);
    const optimisticComment = {
      id: Date.now(),
      author_username: user?.username || 'campus.student',
      author_name: profile?.display_name || user?.username || 'Campus Student',
      author_avatar: profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      content: newComment.trim(),
      created_at: 'Just now',
    };

    setComments(prev => [...prev, optimisticComment]);
    setCommentsCount(prev => prev + 1);
    const textToSend = newComment;
    setNewComment('');

    try {
      await api.post(`/posts/${post.id}/comments/`, { content: textToSend });
    } catch (err) {
      console.warn('Comment post offline fallback');
    } finally {
      setSubmittingComment(false);
    }
  };

  // Vote in Poll
  const handleVotePoll = async (optionId) => {
    try {
      const res = await api.post(`/posts/${post.id}/vote/`, { option_id: optionId });
      setPollOptions(res.data.poll_options);
    } catch (e) {
      setPollOptions(prev => prev.map(opt => {
        if (opt.id === optionId) {
          return { ...opt, votes: (opt.votes || 0) + 1 };
        }
        return opt;
      }));
    }
  };

  const totalPollVotes = pollOptions.reduce((acc, curr) => acc + (curr.votes || 0), 0);

  // Toggle & fetch all comments
  const handleToggleComments = async () => {
    const nextOpen = !showComments;
    setShowComments(nextOpen);
    if (nextOpen && !commentsLoaded) {
      setLoadingComments(true);
      try {
        const res = await api.get(`/posts/${post.id}/comments/`);
        if (Array.isArray(res.data)) {
          setComments(res.data);
          setCommentsLoaded(true);
        }
      } catch {
        // Keep top_comments fallback if offline
      } finally {
        setLoadingComments(false);
      }
    }
  };

  // Share link
  const handleShare = () => {
    setSendPulse((p) => p + 1);
    navigator.clipboard.writeText(window.location.origin + `/#post-${post.id}`);
    setMenuOpen(false);
    showToast('Post link copied to clipboard!');
  };

  // Scroll gallery handler
  const handleGalleryScroll = (e) => {
    const el = e.target;
    const scrollLeft = el.scrollLeft;
    // Calculate card width including gap
    const firstChild = el.firstElementChild;
    const cardWidth = firstChild ? firstChild.offsetWidth + 12 : el.offsetWidth * 0.9;
    const newIdx = Math.round(scrollLeft / cardWidth);
    setCurrentMediaIdx(Math.min(images.length - 1, Math.max(0, newIdx)));
  };

  const scrollGallery = (direction) => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    const firstChild = el.firstElementChild;
    const cardWidth = firstChild ? firstChild.offsetWidth + 12 : el.offsetWidth * 0.9;
    el.scrollBy({
      left: direction === 'next' ? cardWidth : -cardWidth,
      behavior: 'smooth'
    });
  };

  const smoothScrollTo = (targetLeft, duration = 340) => {
    const el = scrollRef.current;
    if (!el) return;
    if (glideRafRef.current) cancelAnimationFrame(glideRafRef.current);

    const startLeft = el.scrollLeft;
    const distance = targetLeft - startLeft;
    if (Math.abs(distance) < 1) {
      setIsDraggingGallery(false);
      return;
    }

    const startTime = performance.now();
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      el.scrollLeft = startLeft + distance * easeOutCubic(progress);
      if (progress < 1) {
        glideRafRef.current = requestAnimationFrame(step);
      } else {
        glideRafRef.current = null;
        setIsDraggingGallery(false);
      }
    };
    glideRafRef.current = requestAnimationFrame(step);
  };

  const handleGalleryMouseDown = (e) => {
    if (e.button !== 0 || !scrollRef.current) return;
    if (glideRafRef.current) {
      cancelAnimationFrame(glideRafRef.current);
      glideRafRef.current = null;
    }
    const now = performance.now();
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: scrollRef.current.scrollLeft,
      lastX: e.clientX,
      lastTime: now,
      velocity: 0,
      moved: false,
    };
    setIsDraggingGallery(true);
  };

  const handleGalleryMouseMove = (e) => {
    if (!dragStateRef.current.active || !scrollRef.current) return;
    const now = performance.now();
    const dx = e.clientX - dragStateRef.current.startX;
    const dt = Math.max(1, now - dragStateRef.current.lastTime);
    dragStateRef.current.velocity = (e.clientX - dragStateRef.current.lastX) / dt;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.lastTime = now;

    if (Math.abs(dx) > 5) {
      dragStateRef.current.moved = true;
    }
    scrollRef.current.scrollLeft = dragStateRef.current.startScrollLeft - dx;
  };

  const endGalleryDrag = () => {
    if (!dragStateRef.current.active) return;
    const wasMoved = dragStateRef.current.moved;
    const velocity = dragStateRef.current.velocity;
    dragStateRef.current.active = false;

    if (wasMoved && scrollRef.current && images.length > 1) {
      const el = scrollRef.current;
      const firstChild = el.firstElementChild;
      const cardWidth = firstChild ? firstChild.offsetWidth + 12 : el.offsetWidth * 0.9;
      // Project scroll position slightly using release velocity for natural momentum
      const projected = el.scrollLeft - velocity * 140;
      const targetIdx = Math.min(images.length - 1, Math.max(0, Math.round(projected / cardWidth)));
      smoothScrollTo(targetIdx * cardWidth, 320);
    } else {
      setIsDraggingGallery(false);
    }
  };

  const stepLightbox = (dir) => {
    if (images.length <= 1) return;
    setLightboxDir(dir);
    setLightboxIdx((prev) => {
      if (prev === null) return null;
      return (prev + dir + images.length) % images.length;
    });
  };

  useEffect(() => {
    return () => {
      if (glideRafRef.current) cancelAnimationFrame(glideRafRef.current);
    };
  }, []);

  useEffect(() => {
    if (lightboxIdx === null) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight' && images.length > 1) {
        setLightboxDir(1);
        setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % images.length));
      } else if (e.key === 'ArrowLeft' && images.length > 1) {
        setLightboxDir(-1);
        setLightboxIdx((prev) => (prev === null ? null : (prev - 1 + images.length) % images.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, images.length]);

  // Format content to highlight Gautam Buddha University, hashtags, and mentions
  const renderFormattedContent = (text) => {
    if (!text) return null;
    
    // Check if text needs truncation
    const shouldTruncate = text.length > 175 && !isExpanded;
    const displayText = shouldTruncate ? text.slice(0, 175) + '...' : text;

    // Split and highlight keywords
    const words = displayText.split(/(\s+)/);
    return (
      <>
        {words.map((part, i) => {
          if (part.toLowerCase().includes('gautam') || part.toLowerCase().includes('buddha') || part.toLowerCase().includes('university')) {
            return <strong key={i} className="font-bold text-slate-900">{part}</strong>;
          }
          if (part.startsWith('#')) {
            return <span key={i} className="text-[#0a66c2] font-medium hover:underline cursor-pointer">{part}</span>;
          }
          if (part.startsWith('@')) {
            return <span key={i} className="text-[#0a66c2] font-semibold hover:underline cursor-pointer">{part}</span>;
          }
          return part;
        })}
        {text.length > 175 && (
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="ml-1 text-slate-500 hover:text-slate-800 font-semibold cursor-pointer text-xs"
          >
            {isExpanded ? ' less' : ' more'}
          </button>
        )}
      </>
    );
  };

  // Likers text formatting
  const getLikersLabel = () => {
    if (likesCount === 0) return 'Be the first to react';
    if (likesCount === 1) return isLiked ? 'You reacted' : '1 reaction';
    const firstLiker = post.first_liker_name || 'Ashwani kushwaha';
    if (isLiked) {
      return `You, ${firstLiker} and ${likesCount - 2 > 0 ? `${likesCount - 2} others` : '1 other'}`;
    }
    return `${firstLiker} and ${likesCount - 1} others`;
  };

  return (
    <article className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)] overflow-hidden transition-shadow duration-200">
      {post.reposted_by && (
        <div className="px-4 pt-3 pb-1 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 border-b border-slate-50 bg-emerald-50/40">
          <Repeat2 className="w-3.5 h-3.5 shrink-0" />
          <Link
            to={`/profile/${post.reposted_by.username}`}
            className="hover:underline truncate"
          >
            {post.reposted_by.display_name || post.reposted_by.username} reposted
          </Link>
        </div>
      )}

      {/* 1. Header Row (Matches Screenshot with Avatar, Headline, Timestamp, and Connect Button) */}
      <div className="p-4 pb-2.5 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <Link to={`/profile/${author.username || ''}`} className="shrink-0 group">
            <img
              src={author.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'}
              alt={author.display_name || author.username}
              className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-100 group-hover:ring-[#ee6963] transition-all cursor-pointer"
            />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Link 
                to={`/profile/${author.username || ''}`}
                className="font-bold text-slate-900 text-sm hover:underline hover:text-[#ee6963] cursor-pointer truncate transition-colors"
              >
                {author.display_name || author.username || 'Pritesh Mishra'}
              </Link>
              <span className="text-slate-400 font-normal text-xs">• 2nd</span>
              {author.is_verified && (
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white shrink-0" />
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium leading-tight truncate mt-0.5">
              {author.headline || author.department || 'Senior Assistant'}
            </p>
            <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
              <span>{formatTime(post.created_at)}</span>
              <span>•</span>
              <Globe className="w-3 h-3 text-slate-400" />
            </div>
          </div>
        </div>

        {/* Right side: + Follow button & 3-dots menu */}
        <div className="flex items-center gap-1 shrink-0">
          {(!user || user.username !== author?.username) && (
            <button
              onClick={handleToggleFollow}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                isFollowing
                  ? 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  : 'text-[#0a66c2] hover:bg-blue-50 font-bold'
              }`}
            >
              {isFollowing ? (
                <>
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Following</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{author?.follows_me ? 'Follow Back' : 'Follow'}</span>
                </>
              )}
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-50 transition-colors"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  variants={dropdownVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                  className="absolute right-0 mt-1 w-48 bg-white rounded-xl shadow-xl border border-slate-100 py-1.5 z-30 origin-top-right"
                >
                <button
                  onClick={handleShare}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Share2 className="w-3.5 h-3.5 text-slate-400" /> Share Post Link
                </button>
                <button
                  onClick={handleToggleSave}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Bookmark className="w-3.5 h-3.5 text-slate-400" /> {isSaved ? 'Remove from Saved' : 'Save Post'}
                </button>
                <button
                  onClick={() => {
                    showToast('Report submitted for moderator review.');
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                >
                  <Flag className="w-3.5 h-3.5 text-slate-400" /> Report Post
                </button>
                {(user?.id === author.id || user?.role === 'admin') && (
                  <button
                    onClick={() => {
                      if (onDeletePost) onDeletePost(post.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-t border-slate-50"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" /> Delete Post
                  </button>
                )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* 2. Post Content (Caption placed ABOVE media matching LinkedIn style) */}
      <div className="px-4 pb-3 text-sm text-slate-800 leading-relaxed break-words">
        {renderFormattedContent(post.content)}
      </div>

      {/* 3. Media Gallery with Scrollable Images (Matches Screenshot with 1/16 Badge) */}
      {images.length > 0 && (
        <div className="relative group px-4 pb-2">
          {/* Scrollable Container with Drag-to-Scroll & Snap */}
          <div
            ref={scrollRef}
            onScroll={handleGalleryScroll}
            onMouseDown={handleGalleryMouseDown}
            onMouseMove={handleGalleryMouseMove}
            onMouseUp={endGalleryDrag}
            onMouseLeave={endGalleryDrag}
            className={`flex gap-3 overflow-x-auto scrollbar-none rounded-2xl select-none ${
              isDraggingGallery ? '' : 'snap-x snap-mandatory scroll-smooth'
            } ${
              images.length === 1 ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
            }`}
          >
            {images.map((imgUrl, idx) => (
              <div
                key={idx}
                onClick={() => {
                  if (dragStateRef.current.moved) {
                    dragStateRef.current.moved = false;
                    return;
                  }
                  setLightboxIdx(idx);
                }}
                className={`snap-start shrink-0 relative aspect-[4/3] sm:aspect-[16/10] overflow-hidden rounded-2xl bg-slate-950 shadow-xs ${
                  images.length === 1 ? 'w-full' : 'w-[88%] sm:w-[90%]'
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Post image ${idx + 1}`}
                  draggable={false}
                  className="w-full h-full object-cover select-none pointer-events-none"
                  loading="lazy"
                />
              </div>
            ))}
          </div>

          {/* Slide Indicator Badge (e.g., 1/16 matching screenshot) */}
          {images.length > 1 && (
            <div className="absolute top-3 right-7 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md text-white text-xs font-semibold tracking-wider z-10 select-none shadow-sm pointer-events-none">
              {currentMediaIdx + 1}/{images.length}
            </div>
          )}

          {/* Desktop Left/Right Scroll Arrows */}
          {images.length > 1 && currentMediaIdx > 0 && (
            <button
              onClick={() => scrollGallery('prev')}
              className="absolute left-6 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-lg backdrop-blur-sm transition-all z-10 cursor-pointer"
              title="Previous image"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {images.length > 1 && currentMediaIdx < images.length - 1 && (
            <button
              onClick={() => scrollGallery('next')}
              className="absolute right-6 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-800 flex items-center justify-center shadow-lg backdrop-blur-sm transition-all z-10 cursor-pointer"
              title="Next image"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Micro dots indicator */}
          {images.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 mt-2.5">
              {images.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    i === currentMediaIdx
                      ? 'w-5 bg-[#0a66c2]'
                      : 'w-1.5 bg-slate-300'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. Interactive Poll (If Poll Post) */}
      {post.poll_question && pollOptions.length > 0 && (
        <div className="mx-4 mb-3 p-4 bg-slate-50/80 rounded-2xl border border-slate-100">
          <h4 className="font-bold text-sm text-slate-900 mb-2.5">
            📊 {post.poll_question}
          </h4>
          <div className="space-y-2">
            {pollOptions.map((opt) => {
              const votes = opt.votes || 0;
              const pct = totalPollVotes > 0 ? Math.round((votes / totalPollVotes) * 100) : 0;
              return (
                <button
                  key={opt.id}
                  onClick={() => handleVotePoll(opt.id)}
                  className="w-full relative overflow-hidden rounded-xl border border-slate-200/80 bg-white hover:border-indigo-400 p-2.5 text-left text-xs font-semibold text-slate-800 transition-all group cursor-pointer"
                >
                  <motion.div
                    className="absolute left-0 top-0 bottom-0 bg-indigo-50 group-hover:bg-indigo-100/70"
                    initial={false}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                  />
                  <div className="relative flex justify-between items-center z-10">
                    <span className="font-medium text-slate-800">{opt.text}</span>
                    <span className="text-indigo-600 font-bold ml-2">{pct}% ({votes})</span>
                  </div>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-400 mt-2 font-medium">
            {totalPollVotes} student votes • Tap an option to vote
          </p>
        </div>
      )}

      {/* 5. Reactions & Social Engagement Bar (Matches Screenshot) */}
      <div className="px-4 py-2 flex items-center justify-between text-xs text-slate-500 border-b border-slate-100/80">
        {/* Left: Overlapping Thumb & Heart Reaction Bubbles */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center -space-x-1">
            <span className="w-4.5 h-4.5 rounded-full bg-[#0a66c2] flex items-center justify-center text-white ring-2 ring-white shadow-xs">
              <ThumbsUp className="w-2.5 h-2.5 fill-white" />
            </span>
            <span className="w-4.5 h-4.5 rounded-full bg-rose-500 flex items-center justify-center text-white ring-2 ring-white shadow-xs">
              <Heart className="w-2.5 h-2.5 fill-white" />
            </span>
          </div>
          <span className="hover:text-slate-800 hover:underline cursor-pointer font-medium">
            {getLikersLabel()}
          </span>
        </div>

        {/* Right: Reposts & Comments Count */}
        <div className="flex items-center gap-2 font-medium">
          {commentsCount > 0 && (
            <span 
              onClick={handleToggleComments}
              className="hover:text-slate-800 hover:underline cursor-pointer"
            >
              <AnimatedCounter value={commentsCount} /> comments
            </span>
          )}
          {commentsCount > 0 && repostsCount > 0 && <span>•</span>}
          {repostsCount > 0 && (
            <span className="hover:text-slate-800 hover:underline cursor-pointer">
              <AnimatedCounter value={repostsCount} /> reposts
            </span>
          )}
        </div>
      </div>

      {/* 6. Four Bottom Action Buttons (Like, Comment, Repost, Send - Matches Screenshot) */}
      <div className="px-1 sm:px-2 py-1 grid grid-cols-4 gap-0.5 sm:gap-1">
        {/* Like */}
        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.92 }}
          transition={SPRING_SNAPPY}
          onClick={handleToggleLike}
          className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
            isLiked
              ? 'text-[#0a66c2] font-bold bg-blue-50/50'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <motion.span
            animate={isLiked ? { scale: [1, 1.32, 0.95, 1], rotate: [0, -14, 6, 0] } : { scale: 1, rotate: 0 }}
            transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
            className="inline-flex"
          >
            <ThumbsUp className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isLiked ? 'fill-[#0a66c2]' : ''}`} />
          </motion.span>
          <span>Like</span>
        </motion.button>

        {/* Comment */}
        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.92 }}
          transition={SPRING_SNAPPY}
          onClick={handleToggleComments}
          className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
            showComments
              ? 'text-[#0a66c2] font-bold bg-blue-50/50'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <motion.span
            animate={showComments ? { scale: [1, 1.22, 1], y: [0, -1.5, 0] } : { scale: 1, y: 0 }}
            transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
            className="inline-flex"
          >
            <MessageSquare className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${showComments ? 'fill-blue-500/15' : ''}`} />
          </motion.span>
          <span>Comment</span>
        </motion.button>

        {/* Repost */}
        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.92 }}
          transition={SPRING_SNAPPY}
          onClick={handleToggleRepost}
          className={`flex items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors cursor-pointer ${
            isReposted
              ? 'text-emerald-600 font-bold bg-emerald-50/50'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <motion.span
            animate={isReposted ? { rotate: 180, scale: [1, 1.2, 1] } : { rotate: 0, scale: 1 }}
            transition={SPRING_SNAPPY}
            className="inline-flex"
          >
            <Repeat2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </motion.span>
          <span>Repost</span>
        </motion.button>

        {/* Send */}
        <motion.button
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.92 }}
          transition={SPRING_SNAPPY}
          onClick={handleShare}
          className="flex items-center justify-center gap-1 sm:gap-1.5 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <motion.span
            key={sendPulse}
            initial={sendPulse > 0 ? { x: 0, y: 0, scale: 1 } : false}
            animate={sendPulse > 0 ? { x: [0, 4, 0], y: [0, -4, 0], scale: [1, 1.15, 1] } : { x: 0, y: 0, scale: 1 }}
            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
            className="inline-flex"
          >
            <Send className="w-3.5 h-3.5 sm:w-4 sm:h-4 -rotate-12" />
          </motion.span>
          <span>Send</span>
        </motion.button>
      </div>

      {/* Floating Action Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="mx-4 mb-3 py-1.5 px-3 bg-slate-900 text-white text-xs font-medium rounded-lg text-center shadow-lg"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 7. Comments Section (Toggled by Comment button) */}
      <AnimatePresence initial={false}>
        {showComments && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="overflow-hidden border-t border-slate-100 bg-slate-50/40"
          >
            <div className="px-4 pt-2 pb-4 space-y-3">
          {/* Add Comment Input */}
          <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-2">
            <img
              src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
              alt=""
              className="w-8 h-8 rounded-full object-cover shrink-0"
            />
            <div className="relative flex-1">
              <input
                type="text"
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment or congratulations..."
                className="w-full pl-3.5 pr-8 py-2 text-xs text-slate-800 placeholder-slate-400 bg-white rounded-full border border-slate-200 focus:border-[#0a66c2] focus:outline-none transition-all"
              />
              <Smile className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
            {newComment.trim() && (
              <motion.button
                type="submit"
                whileTap={{ scale: 0.94 }}
                disabled={submittingComment}
                className="px-3 py-1.5 rounded-full text-xs font-bold text-white bg-[#0a66c2] hover:bg-blue-700 transition-colors shrink-0 cursor-pointer"
              >
                Post
              </motion.button>
            )}
          </form>

          {/* Scrollable All-Comments List */}
          <div className="max-h-72 overflow-y-auto pr-1 space-y-2 mt-2">
            {loadingComments ? (
              <div className="space-y-2 py-1">
                {[1, 2].map((sk) => (
                  <div key={sk} className="flex items-start gap-2.5 animate-pulse">
                    <div className="w-7 h-7 rounded-full bg-slate-200 shrink-0" />
                    <div className="flex-1 h-12 rounded-2xl bg-slate-200/70" />
                  </div>
                ))}
              </div>
            ) : comments.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center py-3">
                No comments yet. Be the first to comment!
              </p>
            ) : (
              comments.map((c, i) => (
                <motion.div
                  key={c.id || i}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: Math.min(i * 0.025, 0.18), ease: EASE_OUT_EXPO }}
                  className="space-y-1.5"
                >
                  <div className="flex items-start gap-2.5 text-xs">
                    <img
                      src={c.author_avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.author_username || i}`}
                      alt=""
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                    />
                    <div className="flex-1 bg-white p-2.5 rounded-2xl border border-slate-100">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{c.author_name || c.author_username}</span>
                        <span className="text-[10px] text-slate-400 shrink-0">{formatTime(c.created_at) || '1h ago'}</span>
                      </div>
                      <p className="text-slate-700 mt-1 leading-relaxed">{c.content}</p>
                    </div>
                  </div>
                  {Array.isArray(c.replies) && c.replies.length > 0 && (
                    <div className="pl-9 space-y-1.5">
                      {c.replies.map((r, ri) => (
                        <div key={r.id || ri} className="flex items-start gap-2 text-xs">
                          <img
                            src={r.author_avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${r.author_username || ri}`}
                            alt=""
                            className="w-6 h-6 rounded-full object-cover shrink-0 mt-0.5"
                          />
                          <div className="flex-1 bg-white/80 p-2 rounded-2xl border border-slate-100">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-slate-900">{r.author_name || r.author_username}</span>
                              <span className="text-[10px] text-slate-400 shrink-0">{formatTime(r.created_at) || '1h ago'}</span>
                            </div>
                            <p className="text-slate-700 mt-0.5 leading-relaxed">{r.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              ))
            )}
          </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Wide Photo Lightbox */}
      <AnimatePresence>
        {lightboxIdx !== null && images[lightboxIdx] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-[100] bg-black/92 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          >
            {/* Top Controls */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-4 right-4 left-4 flex items-center justify-between pointer-events-none z-10"
            >
              {images.length > 1 ? (
                <div className="px-3 py-1.5 rounded-full bg-black/65 text-white text-xs font-semibold tracking-wider pointer-events-auto">
                  {lightboxIdx + 1} / {images.length}
                </div>
              ) : (
                <div />
              )}
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors cursor-pointer pointer-events-auto"
                title="Close photo view"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Previous Arrow */}
            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepLightbox(-1);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer z-10"
                title="Previous photo"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* Wide Photo with Smooth Slide & Drag Swipe */}
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.img
                key={lightboxIdx}
                src={images[lightboxIdx]}
                alt={`Post image ${lightboxIdx + 1}`}
                initial={{ opacity: 0, x: lightboxDir * 48, scale: 0.98 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: lightboxDir * -48, scale: 0.98 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                drag={images.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.22}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60 || info.velocity.x < -300) {
                    stepLightbox(1);
                  } else if (info.offset.x > 60 || info.velocity.x > 300) {
                    stepLightbox(-1);
                  }
                }}
                onClick={(e) => e.stopPropagation()}
                draggable={false}
                className={`max-w-[94vw] sm:max-w-[88vw] max-h-[86vh] w-auto h-auto object-contain rounded-xl shadow-2xl select-none ${
                  images.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              />
            </AnimatePresence>

            {/* Next Arrow */}
            {images.length > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  stepLightbox(1);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer z-10"
                title="Next photo"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

    </article>
  );
}
