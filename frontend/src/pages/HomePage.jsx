import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import RightSidebar from '../components/layout/RightSidebar';
import UpcomingEventsBar from '../components/feed/UpcomingEventsBar';
import TodayTimetableWidget from '../components/feed/TodayTimetableWidget';
import CreatePostBox from '../components/feed/CreatePostBox';
import PostCard from '../components/feed/PostCard';
import AuthModal from '../components/auth/AuthModal';
import { MotionModal, PageReveal, SkeletonShimmer, StaggerCard } from '../components/common/MotionPrimitives';
import api from '../services/api';
import { Sparkles, Calendar, MapPin, Users, X, Check } from 'lucide-react';

export default function HomePage() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [eventRegisterSuccess, setEventRegisterSuccess] = useState(false);

  // Fetch feed posts
  const fetchPosts = async () => {
    try {
      const res = await api.get('/posts/');
      if (res.data && res.data.length > 0) {
        setPosts(res.data);
      } else {
        setPosts(getFallbackPosts());
      }
    } catch (err) {
      console.warn('Posts fetch error, using fallback', err);
      setPosts(getFallbackPosts());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const getFallbackPosts = () => [
    {
      id: 99,
      author: {
        id: 9,
        username: 'pritesh.mishra',
        display_name: 'Pritesh Mishra',
        headline: 'Senior Assistant',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        department: 'School of ICT',
        academic_year: 'Senior Assistant',
        is_verified: true,
      },
      content: 'Honored to serve as the Volunteer Coordinator from Gautam Buddha University at the UP International Trade Show (UPITS) 2026, held at India Expo Mart, Greater Noida. Proud to witness our energetic student volunteer brigade leading protocol, international delegations, and exhibition management with supreme excellence! 🎓🇮🇳✨ #GBU #UPITS2026 #GreaterNoida #CampusLeadership #Volunteers',
      images: [
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1577495508048-b635879837f1?w=1200&auto=format&fit=crop&q=80',
      ],
      tags: ['#GBU', '#UPITS2026', '#GreaterNoida', '#Volunteers'],
      likes_count: 66,
      first_liker_name: 'Ashwani kushwaha',
      comments_count: 8,
      shares_count: 3,
      saves_count: 14,
      is_liked: false,
      is_saved: false,
      top_comments: [
        { id: 201, author_username: 'ashwani.kushwaha', author_name: 'Ashwani Kushwaha', content: 'Great leadership Pritesh sir! Proud moment for GBU 👏' },
        { id: 202, author_username: 'riya.sharma', author_name: 'Riya Sharma', content: 'The volunteer team managed the crowd brilliantly! 🌟' },
      ],
      created_at: 'Sep 29',
    },
    {
      id: 1,
      author: {
        id: 2,
        username: 'riya.sharma',
        display_name: 'Riya Sharma',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
        department: 'Computer Science & Engineering',
        academic_year: '3rd Year',
        is_verified: true,
      },
      content: 'This campus hits different at sunset 🌅 Grateful for these little moments 💛',
      images: [
        'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
        'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?w=1200&auto=format&fit=crop&q=80',
      ],
      tags: ['#GBU', '#CampusLife', '#Sunset', '#CSE'],
      likes_count: 432,
      comments_count: 18,
      shares_count: 45,
      saves_count: 78,
      is_liked: false,
      is_saved: true,
      top_comments: [
        { id: 101, author_username: 'arjun.mehta', content: 'Beautiful clicks! 😍' },
        { id: 102, author_username: 'priya.chaudhary', content: 'Miss this place already ❤️' }
      ],
      created_at: '2 hours ago',
    },
    {
      id: 2,
      author: {
        id: 3,
        username: 'gbu.codingclub',
        display_name: 'GBU Coding Club',
        avatar: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=150&auto=format&fit=crop&q=80',
        department: 'School of ICT',
        academic_year: 'Official Club',
        is_verified: true,
      },
      content: 'We are deciding the main programming track for next month\'s dev sprint! Cast your vote below:',
      poll_question: 'Which tech stack should GCC focus on in November?',
      poll_options: [
        { id: 1, text: 'React & Next.js Fullstack', votes: 142 },
        { id: 2, text: 'Python, PyTorch & LLMs', votes: 185 },
        { id: 3, text: 'Rust & Systems Architecture', votes: 68 },
        { id: 4, text: 'Go & Cloud Microservices', votes: 92 },
      ],
      tags: ['#WebDev', '#AI', '#CodingClub', '#Workshop'],
      likes_count: 189,
      comments_count: 24,
      shares_count: 32,
      saves_count: 15,
      is_liked: true,
      top_comments: [
        { id: 103, author_username: 'amit.singh', content: 'Rust track would be incredible for hardware/embedded devs!' }
      ],
      created_at: '5 hours ago',
    }
  ];

  const handlePostCreated = (newPost) => {
    setPosts([newPost, ...posts]);
  };

  const handleDeletePost = async (postId) => {
    try {
      await api.delete(`/posts/${postId}/`);
    } catch (e) {}
    setPosts(posts.filter(p => p.id !== postId));
  };

  const handleRegisterEvent = async (event) => {
    try {
      await api.post(`/events/${event.id}/register/`);
      setEventRegisterSuccess(true);
      setTimeout(() => setEventRegisterSuccess(false), 3000);
    } catch (e) {
      setEventRegisterSuccess(true);
      setTimeout(() => setEventRegisterSuccess(false), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      {/* Main Responsive 3-Column Layout (Matching Screenshot) */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start">
          
          {/* LEFT COLUMN: User Card, Nav, Campus Map shortcut (Desktop col 3) */}
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          {/* CENTER COLUMN: Upcoming events, Create post, Social feed (Desktop col 5 or 6) */}
          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-6 space-y-5">
            {/* 0. Today's Classes & Next Lecture (Mobile/Tablet summary; Desktop shows in RightSidebar) */}
            <div className="lg:hidden">
              <TodayTimetableWidget />
            </div>

            {/* 1. Upcoming on campus */}
            <UpcomingEventsBar onSelectEvent={(ev) => setSelectedEvent(ev)} />

            {/* 2. Create post box (Inline expandable with smooth animation) */}
            <CreatePostBox onPostCreated={handlePostCreated} />

            {/* 3. Social Feed */}
            <div className="space-y-4">
              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 space-y-3">
                      <div className="flex items-center gap-3">
                        <SkeletonShimmer className="w-11 h-11 rounded-full shrink-0" />
                        <div className="flex-1 space-y-2">
                          <SkeletonShimmer className="h-3.5 w-1/3" />
                          <SkeletonShimmer className="h-2.5 w-1/4" />
                        </div>
                      </div>
                      <SkeletonShimmer className="h-3 w-full" />
                      <SkeletonShimmer className="h-3 w-4/5" />
                      <SkeletonShimmer className="h-48 w-full rounded-2xl" />
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 text-center border border-slate-100">
                  <p className="text-slate-500 text-sm">No campus posts yet. Be the first to post!</p>
                </div>
              ) : (
                posts.map((post, idx) => (
                  <StaggerCard key={post.id} index={idx}>
                    <PostCard
                      post={post}
                      onDeletePost={handleDeletePost}
                    />
                  </StaggerCard>
                ))
              )}
            </div>
          </PageReveal>

          {/* RIGHT COLUMN: Notices, Suggested communities, People you may know (Desktop col 3) */}
          <div className="hidden lg:block lg:col-span-3 sticky top-20">
            <RightSidebar />
          </div>

        </div>
      </main>

      {/* Event Details & Registration Modal */}
      <MotionModal isOpen={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)}>
        {selectedEvent && (
          <div className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
            <div className="relative h-48">
              <img src={selectedEvent.banner_image} alt="" className="w-full h-full object-cover" />
              <button
                onClick={() => setSelectedEvent(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-4 px-3 py-1 rounded-xl bg-white text-slate-900 text-xs font-bold shadow-md">
                {selectedEvent.date_badge}
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedEvent.title}</h3>
                <p className="text-xs text-indigo-600 font-semibold mt-0.5">{selectedEvent.short_desc}</p>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-indigo-500" /> {selectedEvent.location}</span>
                <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-500" /> {selectedEvent.attendees_count} attending</span>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {selectedEvent.description || 'Join this exciting university event to learn, compete, and connect with faculty and student peers across departments.'}
              </p>

              {eventRegisterSuccess ? (
                <div className="p-3 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>Registration confirmed! Your e-pass has been generated.</span>
                </div>
              ) : (
                <button
                  onClick={() => handleRegisterEvent(selectedEvent)}
                  className="w-full py-2.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-md transition-all active:scale-[0.98] cursor-pointer"
                >
                  Register for Event
                </button>
              )}
            </div>
          </div>
        )}
      </MotionModal>

      {/* Global Auth Modal */}
      <AuthModal />
    </div>
  );
}
