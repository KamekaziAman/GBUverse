import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  User, Award, Edit3, CheckCircle2, Bookmark, Grid, 
  BookOpen, Users, Flag, Sparkles, MapPin, Calendar, Check, X, Camera, Upload,
  UserPlus, MessageSquare, Heart, MessageCircle, Copy, List, Play
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import PostCard from '../components/feed/PostCard';
import api from '../services/api';

export default function ProfilePage() {
  const { username } = useParams();
  const { user, profile: myProfile, updateProfile } = useAuth();

  const isOwnProfile = !username || username === user?.username || username === myProfile?.roll_number;

  const [targetProfile, setTargetProfile] = useState(isOwnProfile ? myProfile : null);
  const [loadingProfile, setLoadingProfile] = useState(!isOwnProfile);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);

  const [activeTab, setActiveTab] = useState('posts');
  const [postViewMode, setPostViewMode] = useState('grid'); // 'grid' | 'feed'
  const [selectedPostModal, setSelectedPostModal] = useState(null);
  const [userPosts, setUserPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [editModalOpen, setEditModalOpen] = useState(false);

  const bannerInputRef = useRef(null);
  const avatarInputRef = useRef(null);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [editData, setEditData] = useState({
    display_name: myProfile?.display_name || '',
    bio: myProfile?.bio || '',
    skills: myProfile?.skills || [],
    interests: myProfile?.interests || [],
  });

  // Fallback map for instant client demo display
  const demoProfiles = {
    'amit.singh': {
      id: 3,
      username: 'amit.singh',
      display_name: 'Amit Singh',
      department: 'Electronics & Communication Engineering',
      school: 'School of ICT',
      course: 'B.Tech ECE',
      branch: 'ECE',
      specialization: '',
      academic_year: '2nd Year',
      batch: '2024–2028',
      roll_number: '24/BECE/042',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
      cover_image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
      bio: 'Robotics & Embedded Systems geek 🤖 IoT developer with IEEE GBU. Building campus sensors.',
      skills: ['Embedded C', 'IoT', 'Robotics', 'Python'],
      interests: ['Drones', 'Circuits', 'Badminton'],
      posts_count: 35,
      followers_count: 1420,
      following_count: 310,
      is_verified: true,
      is_following: false,
    },
    'riya.sharma': {
      id: 2,
      username: 'riya.sharma',
      display_name: 'Riya Sharma',
      department: 'Computer Science & Engineering',
      school: 'School of ICT',
      course: 'B.Tech CSE',
      branch: 'CSE',
      specialization: '',
      academic_year: '3rd Year',
      batch: '2023–2027',
      roll_number: '23/BCSE/112',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
      cover_image: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
      bio: 'Nature lover, amateur campus photographer & code enthusiast 📸✨',
      skills: ['Python', 'Photography', 'Algorithms'],
      interests: ['Campus Life', 'Mobile Dev', 'Music'],
      posts_count: 84,
      followers_count: 4320,
      following_count: 320,
      is_verified: true,
      is_following: true,
    },
    'pritesh.mishra': {
      id: 9,
      username: 'pritesh.mishra',
      display_name: 'Pritesh Mishra',
      department: 'School of ICT',
      school: 'School of ICT',
      course: 'Administration',
      branch: 'Administration',
      specialization: '',
      academic_year: 'Senior Assistant',
      batch: 'Staff',
      roll_number: 'STAFF/GBU/042',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
      cover_image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
      bio: 'Senior Assistant @ Gautam Buddha University. UPITS 2026 Volunteer Coordinator.',
      skills: ['Administration', 'Event Management', 'Student Coordination'],
      interests: ['University Events', 'Public Relations'],
      posts_count: 12,
      followers_count: 2450,
      following_count: 180,
      is_verified: true,
      is_following: false,
    },
    'dr.rksharma': {
      id: 6,
      username: 'dr.rksharma',
      display_name: 'Dr. R.K. Sharma',
      department: 'Computer Science & Engineering',
      school: 'School of ICT',
      course: 'Dean / Professor',
      branch: 'CSE',
      specialization: '',
      academic_year: 'Faculty Coordinator',
      batch: 'Faculty Member',
      roll_number: 'FAC/SOICT/014',
      avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&auto=format&fit=crop&q=80',
      cover_image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
      bio: 'Professor of Computer Science & Dean, School of ICT. Coordinator for IEEE Student Branch GBU.',
      skills: ['Distributed Systems', 'Cloud Computing', 'Research & Patents', 'AI Ethics'],
      interests: ['Academic Research', 'Student Innovation', 'Industry Partnerships'],
      posts_count: 45,
      followers_count: 18200,
      following_count: 120,
      is_verified: true,
      is_following: false,
    },
    'aditya.kumar': {
      id: 5,
      username: 'aditya.kumar',
      display_name: 'Aditya Kumar',
      department: 'Computer Science & Engineering',
      school: 'School of ICT',
      course: 'B.Tech CSE',
      branch: 'CSE',
      specialization: '',
      academic_year: '2nd Year',
      batch: '2024–2028',
      roll_number: '24/BCSE/019',
      avatar: 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=300&auto=format&fit=crop&q=80',
      cover_image: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200&auto=format&fit=crop&q=80',
      bio: 'Full Stack enthusiast, Competitive Programmer & GBU Hackathon 2025 finalist.',
      skills: ['TypeScript', 'Next.js', 'Go', 'Docker'],
      interests: ['Gaming', 'Web3', 'Hackathons'],
      posts_count: 35,
      followers_count: 980,
      following_count: 310,
      is_verified: true,
      is_following: false,
    }
  };

  useEffect(() => {
    if (isOwnProfile) {
      setTargetProfile(myProfile);
      setFollowersCount(myProfile?.followers_count || 298400);
      setLoadingProfile(false);
      if (myProfile) {
        setEditData({
          display_name: myProfile.display_name || '',
          bio: myProfile.bio || '',
          skills: myProfile.skills || [],
          interests: myProfile.interests || [],
        });
      }
    } else {
      setLoadingProfile(true);
      const fetchUserProfile = async () => {
        try {
          const res = await api.get(`/profiles/${username}/`);
          setTargetProfile(res.data);
          setIsFollowing(res.data.is_following || false);
          setFollowersCount(res.data.followers_count || 0);
        } catch (err) {
          console.warn('Backend profile fetch fallback for', username);
          if (demoProfiles[username]) {
            setTargetProfile(demoProfiles[username]);
            setIsFollowing(demoProfiles[username].is_following);
            setFollowersCount(demoProfiles[username].followers_count);
          } else {
            // General fallback
            setTargetProfile({
              username: username,
              display_name: username.replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase()),
              department: 'School of ICT',
              school: 'School of ICT',
              course: 'B.Tech',
              branch: 'CSE',
              academic_year: 'Student',
              batch: '2023–2027',
              roll_number: username.toUpperCase(),
              avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
              bio: `GBU student member @ ${username}`,
              followers_count: 120,
              following_count: 85,
              posts_count: 0,
              is_verified: true,
              is_following: false,
            });
          }
        } finally {
          setLoadingProfile(false);
        }
      };
      fetchUserProfile();
    }

    // Fetch user posts
    const fetchPosts = async () => {
      const authorQuery = isOwnProfile ? (user?.username || 'jane.cooper') : username;
      try {
        const res = await api.get(`/posts/?author=${authorQuery}`);
        setUserPosts(res.data);
      } catch (e) {
        setUserPosts([]);
      }

      if (isOwnProfile) {
        try {
          const savedRes = await api.get('/posts/?saved=true');
          setSavedPosts(savedRes.data);
        } catch (e) {}
      }
    };
    fetchPosts();
  }, [username, isOwnProfile, myProfile, user]);

  const handleToggleFollow = async () => {
    const nextState = !isFollowing;
    setIsFollowing(nextState);
    setFollowersCount(prev => nextState ? prev + 1 : Math.max(0, prev - 1));
    try {
      await api.post(`/profiles/${username}/follow/`);
    } catch (e) {
      console.warn('Follow toggle error, kept optimistic state');
    }
  };

  const handleBannerUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image file size must be under 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      setBannerUploading(true);
      try {
        await updateProfile({ cover_image: dataUrl });
      } catch (err) {
        console.error('Failed to update banner:', err);
      } finally {
        setBannerUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file (JPG, PNG, WebP).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert('Image file size must be under 5MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const dataUrl = event.target.result;
      setAvatarUploading(true);
      try {
        await updateProfile({ avatar: dataUrl });
      } catch (err) {
        console.error('Failed to update avatar:', err);
      } finally {
        setAvatarUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    await updateProfile(editData);
    setEditModalOpen(false);
  };

  // Profile data derivations
  const displayProfile = targetProfile || (isOwnProfile ? myProfile : null);

  const schoolName = displayProfile?.school || 'School of ICT';
  const degreeName = displayProfile?.course || 'B.Tech';
  const branchName = displayProfile?.branch || (displayProfile?.department?.includes('Computer') ? 'CSE' : displayProfile?.department) || 'CSE';
  const rawSpec = displayProfile?.specialization || '';
  const specName = rawSpec && rawSpec !== 'Core / None'
    ? (rawSpec.includes('(DS)') || rawSpec.toLowerCase().includes('data science') ? 'DS' :
       rawSpec.includes('(AI)') || rawSpec.toLowerCase().includes('artificial intelligence') ? 'AI' :
       rawSpec)
    : '';
  const batchName = displayProfile?.batch || '2023–2027';

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Profile Hero Card */}
            <div className="bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
              {/* Cover Banner */}
              <div className="h-44 sm:h-56 w-full relative bg-slate-900 group">
                <img
                  src={displayProfile?.cover_image || 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80'}
                  alt="Profile Banner"
                  className="w-full h-full object-cover opacity-85 transition-opacity duration-200"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

                {/* Change Banner Button (Only for own profile) */}
                {isOwnProfile && (
                  <>
                    <input
                      ref={bannerInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleBannerUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      disabled={bannerUploading}
                      className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-semibold backdrop-blur-md border border-white/20 transition-all shadow-md cursor-pointer disabled:opacity-50 group/btn"
                      title="Upload New Banner Photo"
                    >
                      {bannerUploading ? (
                        <>
                          <Sparkles className="w-3.5 h-3.5 animate-spin text-indigo-400" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <Camera className="w-3.5 h-3.5 text-slate-300 group-hover/btn:text-white transition-colors" />
                          <span>Change Banner</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>

              {/* Profile Details Container */}
              <div className="px-6 pb-6 pt-0 relative">
                
                {/* Avatar & Action Button Row */}
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-16 sm:-mt-20 mb-4">
                  <div className="relative inline-block group">
                    <img
                      src={displayProfile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80'}
                      alt=""
                      className="w-28 h-28 sm:w-36 sm:h-36 rounded-full object-cover ring-4 ring-white shadow-xl bg-white"
                    />
                    {isOwnProfile && (
                      <>
                        <input
                          ref={avatarInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => avatarInputRef.current?.click()}
                          disabled={avatarUploading}
                          className="absolute inset-0 rounded-full bg-black/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white transition-opacity cursor-pointer shadow-inner"
                          title="Change Profile Photo"
                        >
                          <Camera className="w-5 h-5 mb-0.5 text-white" />
                          <span className="text-[10px] font-bold tracking-tight">{avatarUploading ? 'Saving...' : 'Change'}</span>
                        </button>
                      </>
                    )}
                    {displayProfile?.is_verified && (
                      <div className="absolute bottom-2 right-2 w-7 h-7 bg-blue-500 rounded-full flex items-center justify-center text-white ring-4 ring-white shadow-md pointer-events-none">
                        <CheckCircle2 className="w-5 h-5 fill-blue-500 text-white" />
                      </div>
                    )}
                  </div>

                  {/* Actions: Edit Profile (Own) OR Follow & Message (Other Person) */}
                  {isOwnProfile ? (
                    <button
                      onClick={() => setEditModalOpen(true)}
                      className="px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 flex items-center gap-1.5 transition-colors self-start sm:self-auto shadow-sm cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Profile
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 self-start sm:self-auto">
                      <button
                        onClick={handleToggleFollow}
                        className={`px-5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                          isFollowing
                            ? 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                            : 'bg-[#ee6963] hover:bg-[#db4d46] text-white'
                        }`}
                      >
                        {isFollowing ? (
                          <>
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" /> Following
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3.5 h-3.5" /> Follow
                          </>
                        )}
                      </button>

                      <Link
                        to={`/messages?user=${displayProfile?.username || ''}`}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> Message
                      </Link>
                    </div>
                  )}
                </div>

                {/* Name, Badges & Academic Department */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight">
                      {displayProfile?.display_name || displayProfile?.username}
                    </h1>
                    <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                      {displayProfile?.roll_number || 'Roll No'}
                    </span>
                  </div>

                  {/* Minimalist Academic Information (School, Degree, Branch, Specialization, Batch) */}
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                      <span className="text-[11px] font-medium text-slate-400">School:</span>
                      <span className="font-semibold text-slate-900">{schoolName}</span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                      <span className="text-[11px] font-medium text-slate-400">Degree:</span>
                      <span className="font-semibold text-slate-900">{degreeName}</span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                      <span className="text-[11px] font-medium text-slate-400">Branch:</span>
                      <span className="font-semibold text-slate-900">{branchName}</span>
                    </div>

                    {specName && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                        <span className="text-[11px] font-medium text-slate-400">Specialization:</span>
                        <span className="font-semibold text-slate-900">{specName}</span>
                      </div>
                    )}

                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                      <span className="text-[11px] font-medium text-slate-400">Batch:</span>
                      <span className="font-semibold text-slate-900">{batchName}</span>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed pt-1">
                    {displayProfile?.bio || 'Campus member at Gautam Buddha University.'}
                  </p>

                  {/* Skills & Interests Tags */}
                  {displayProfile?.skills && displayProfile.skills.length > 0 && (
                    <div className="pt-2 flex flex-wrap gap-1.5">
                      {displayProfile.skills.map((s, idx) => (
                        <span key={idx} className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700">
                          #{s}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Stats Row */}
                  <div className="flex items-center gap-6 pt-3 text-xs text-slate-600">
                    <span><strong className="text-slate-900 font-bold text-sm">{displayProfile?.posts_count ?? userPosts.length}</strong> Posts</span>
                    <span><strong className="text-slate-900 font-bold text-sm">{followersCount > 1000 ? `${(followersCount / 1000).toFixed(1)}K` : followersCount}</strong> Followers</span>
                    <span><strong className="text-slate-900 font-bold text-sm">{displayProfile?.following_count || '120'}</strong> Following</span>
                  </div>
                </div>

              </div>

              {/* Tabs Navigation with Instagram View Mode Switcher */}
              <div className="flex items-center justify-between border-t border-slate-100 px-4 sm:px-6 bg-slate-50/50">
                <div className="flex">
                  <button
                    onClick={() => setActiveTab('posts')}
                    className={`py-3.5 px-3 sm:px-4 text-xs font-bold transition-colors border-b-2 flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'posts' 
                        ? 'border-[#ee6963] text-[#ee6963]' 
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Grid className="w-4 h-4" /> {isOwnProfile ? 'My Posts' : 'Posts'} ({userPosts.length})
                  </button>
                  {isOwnProfile && (
                    <button
                      onClick={() => setActiveTab('saved')}
                      className={`py-3.5 px-3 sm:px-4 text-xs font-bold transition-colors border-b-2 flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'saved' 
                          ? 'border-[#ee6963] text-[#ee6963]' 
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" /> Saved Items ({savedPosts.length})
                    </button>
                  )}
                </div>

                {/* View Mode Toggle: Instagram 3x3 Grid vs Feed List */}
                <div className="flex items-center gap-1 bg-slate-200/60 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPostViewMode('grid')}
                    title="Instagram 3x3 Grid View"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      postViewMode === 'grid' 
                        ? 'bg-white text-slate-900 shadow-xs font-bold' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Grid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPostViewMode('feed')}
                    title="Feed Stream View"
                    className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                      postViewMode === 'feed' 
                        ? 'bg-white text-slate-900 shadow-xs font-bold' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tab Content */}
            <div className="space-y-4">
              {activeTab === 'posts' ? (
                userPosts.length > 0 ? (
                  postViewMode === 'grid' ? (
                    /* Instagram 3-Column Square Post Grid */
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3.5">
                      {userPosts.map((p) => {
                        const hasImages = p.images && p.images.length > 0;
                        const mainImage = hasImages ? p.images[0] : null;
                        const isMulti = hasImages && p.images.length > 1;

                        return (
                          <div
                            key={p.id}
                            onClick={() => setSelectedPostModal(p)}
                            className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-slate-900 cursor-pointer shadow-xs border border-slate-100 select-none transition-all duration-200 hover:shadow-md"
                          >
                            {/* Post Media Thumbnail */}
                            {hasImages ? (
                              <img
                                src={mainImage}
                                alt={p.content || 'Post'}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              /* Stylized Text Post Card */
                              <div className="w-full h-full p-2.5 sm:p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col justify-between text-white">
                                <span className="text-[10px] font-mono font-bold text-[#ee6963] uppercase tracking-wider">
                                  Campus Post
                                </span>
                                <p className="text-[11px] sm:text-xs font-medium line-clamp-3 leading-snug text-slate-200">
                                  {p.content}
                                </p>
                                <div className="flex items-center gap-1 text-[9px] text-slate-400">
                                  <span>GBUverse</span>
                                </div>
                              </div>
                            )}

                            {/* Top Right Badges: Multi-photo Carousel or Video */}
                            {isMulti && (
                              <div className="absolute top-2 right-2 p-1 sm:p-1.5 rounded-lg bg-black/60 text-white backdrop-blur-xs shadow-sm">
                                <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 drop-shadow-sm" />
                              </div>
                            )}
                            {p.video_url && (
                              <div className="absolute top-2 right-2 p-1 sm:p-1.5 rounded-lg bg-black/60 text-white backdrop-blur-xs shadow-sm">
                                <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-white drop-shadow-sm" />
                              </div>
                            )}

                            {/* Instagram Hover Overlay with Like & Comment Counts */}
                            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-3 sm:gap-6 text-white font-bold">
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm drop-shadow-md">
                                <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white stroke-white" />
                                <span>{p.likes_count || 0}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm drop-shadow-md">
                                <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white stroke-white" />
                                <span>{p.comments_count || p.top_comments?.length || 0}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Feed View */
                    <div className="space-y-4">
                      {userPosts.map(p => <PostCard key={p.id} post={p} />)}
                    </div>
                  )
                ) : (
                  <div className="bg-white rounded-2xl p-10 text-center border border-slate-100">
                    <p className="text-xs text-slate-400">
                      {isOwnProfile ? "You haven't posted yet." : `No campus posts from ${displayProfile?.display_name || 'this user'} yet.`}
                    </p>
                  </div>
                )
              ) : (
                savedPosts.length > 0 ? (
                  postViewMode === 'grid' ? (
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-3.5">
                      {savedPosts.map((p) => {
                        const hasImages = p.images && p.images.length > 0;
                        const mainImage = hasImages ? p.images[0] : null;
                        const isMulti = hasImages && p.images.length > 1;

                        return (
                          <div
                            key={p.id}
                            onClick={() => setSelectedPostModal(p)}
                            className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-slate-900 cursor-pointer shadow-xs border border-slate-100 select-none transition-all duration-200 hover:shadow-md"
                          >
                            {hasImages ? (
                              <img
                                src={mainImage}
                                alt={p.content || 'Saved Post'}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full p-2.5 sm:p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col justify-between text-white">
                                <span className="text-[10px] font-mono font-bold text-[#ee6963] uppercase tracking-wider">
                                  Saved Post
                                </span>
                                <p className="text-[11px] sm:text-xs font-medium line-clamp-3 leading-snug text-slate-200">
                                  {p.content}
                                </p>
                                <div className="flex items-center gap-1 text-[9px] text-slate-400">
                                  <span>GBUverse</span>
                                </div>
                              </div>
                            )}

                            {isMulti && (
                              <div className="absolute top-2 right-2 p-1 sm:p-1.5 rounded-lg bg-black/60 text-white backdrop-blur-xs">
                                <Copy className="w-3 h-3 sm:w-3.5 sm:h-3.5 drop-shadow-sm" />
                              </div>
                            )}

                            <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-3 sm:gap-6 text-white font-bold">
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm drop-shadow-md">
                                <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white stroke-white" />
                                <span>{p.likes_count || 0}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-xs sm:text-sm drop-shadow-md">
                                <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-white stroke-white" />
                                <span>{p.comments_count || 0}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {savedPosts.map(p => <PostCard key={p.id} post={p} />)}
                    </div>
                  )
                ) : (
                  <div className="bg-white rounded-2xl p-10 text-center border border-slate-100">
                    <p className="text-xs text-slate-400">No saved campus posts yet.</p>
                  </div>
                )
              )}
            </div>

          </div>

        </div>
      </main>

      <MobileNav />

      {/* Edit Profile Modal (Only for own profile) */}
      {isOwnProfile && editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">Edit Student Profile</h3>
              <button onClick={() => setEditModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Display Name</label>
                <input
                  type="text"
                  value={editData.display_name}
                  onChange={(e) => setEditData({ ...editData, display_name: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bio / Headline</label>
                <textarea
                  rows="3"
                  value={editData.bio}
                  onChange={(e) => setEditData({ ...editData, bio: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-[#ee6963] hover:bg-[#db4d46] rounded-xl shadow-xs"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Instagram Post Detail Modal */}
      {selectedPostModal && (
        <div 
          onClick={() => setSelectedPostModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-sm animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl relative bg-white"
          >
            <button
              onClick={() => setSelectedPostModal(null)}
              className="absolute top-4 right-4 z-30 w-8 h-8 rounded-full bg-slate-900/60 hover:bg-slate-900 text-white flex items-center justify-center transition-all cursor-pointer shadow-md"
            >
              <X className="w-4 h-4" />
            </button>
            <PostCard post={selectedPostModal} />
          </div>
        </div>
      )}

    </div>
  );
}
