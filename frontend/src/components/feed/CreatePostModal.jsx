import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { 
  X, Image as ImageIcon, BarChart2, Plus, Trash2, 
  Sparkles, CheckCircle2 
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { modalContentVariants, modalOverlayVariants } from '../../utils/motionPresets';
import api from '../../services/api';

export default function CreatePostModal({ isOpen, onClose, onPostCreated, initialData }) {
  const { user, profile, refreshUser } = useAuth();

  const [content, setContent] = useState(initialData?.initialContent || '');
  const [imageUrl, setImageUrl] = useState('');
  const [imagesList, setImagesList] = useState([]);
  const [showPoll, setShowPoll] = useState(initialData?.mode === 'poll');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['Option 1', 'Option 2']);
  const [selectedTag, setSelectedTag] = useState('#GBU');
  const [submitting, setSubmitting] = useState(false);

  const popularTags = ['#GBU', '#CampusLife', '#CSE', '#SOICT', '#Hackathon', '#Placements', '#DhyanKendra'];

  const addImage = () => {
    if (imageUrl.trim()) {
      setImagesList([...imagesList, imageUrl.trim()]);
      setImageUrl('');
    }
  };

  const removeImage = (idx) => {
    setImagesList(imagesList.filter((_, i) => i !== idx));
  };

  const addPollOption = () => {
    if (pollOptions.length < 5) {
      setPollOptions([...pollOptions, `Option ${pollOptions.length + 1}`]);
    }
  };

  const updatePollOption = (idx, val) => {
    const next = [...pollOptions];
    next[idx] = val;
    setPollOptions(next);
  };

  const removePollOption = (idx) => {
    if (pollOptions.length > 2) {
      setPollOptions(pollOptions.filter((_, i) => i !== idx));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!content.trim() && imagesList.length === 0 && !pollQuestion.trim()) return;

    setSubmitting(true);

    const postPayload = {
      content: content.trim(),
      images: imagesList,
      tags: [selectedTag],
      poll_question: showPoll ? pollQuestion.trim() : '',
      poll_options: showPoll ? pollOptions.map((opt, i) => ({ id: i + 1, text: opt, votes: 0, voters: [] })) : [],
    };

    try {
      const res = await api.post('/posts/', postPayload);
      onPostCreated(res.data);
      if (refreshUser) refreshUser();
      onClose();
    } catch (err) {
      // Offline fallback
      const mockPost = {
        id: Date.now(),
        author: {
          id: user?.id || 1,
          username: user?.username || 'jane.cooper',
          display_name: profile?.display_name || 'Jane Cooper',
          avatar: profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
          department: profile?.department || 'Computer Science & Engineering',
          academic_year: profile?.academic_year || '3rd Year',
          is_verified: true,
        },
        content: content.trim(),
        images: imagesList,
        tags: [selectedTag],
        likes_count: 0,
        comments_count: 0,
        saves_count: 0,
        poll_question: showPoll ? pollQuestion.trim() : null,
        poll_options: showPoll ? pollOptions.map((opt, i) => ({ id: i + 1, text: opt, votes: 0 })) : [],
        top_comments: [],
        created_at: new Date().toISOString(),
      };
      onPostCreated(mockPost);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={modalOverlayVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <motion.div
            variants={modalContentVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
          >
        
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <span>Create Campus Post</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-600">
              GBU Community
            </span>
          </h2>
          <button
            onClick={onClose}
            className="p-1 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          
          {/* Author Tag */}
          <div className="flex items-center gap-3">
            <img
              src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80'}
              alt=""
              className="w-9 h-9 rounded-full object-cover"
            />
            <div>
              <div className="text-xs font-bold text-slate-900 flex items-center gap-1">
                {profile?.display_name || user?.username}
                <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white" />
              </div>
              <div className="text-[11px] text-slate-500">
                Posting to <span className="font-semibold text-indigo-600">{profile?.department || 'SOICT'}</span>
              </div>
            </div>
          </div>

          {/* Text Area */}
          <textarea
            rows="3"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's happening on campus? Share projects, events, achievements or questions..."
            className="w-full text-sm text-slate-800 placeholder-slate-400 bg-slate-50/60 focus:bg-white rounded-2xl p-3 border border-slate-200/80 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 focus:outline-none transition-all resize-none"
          />

          {/* Hashtag Quick Select */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mr-1">Tags:</span>
            {popularTags.map(tag => (
              <button
                type="button"
                key={tag}
                onClick={() => setSelectedTag(tag)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${selectedTag === tag ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                {tag}
              </button>
            ))}
          </div>

          {/* Image Input Section */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="url"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Paste image URL (e.g. Unsplash or campus photo)..."
                className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-400"
              />
              <button
                type="button"
                onClick={addImage}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Add Image
              </button>
            </div>

            {/* Quick Demo Presets */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setImagesList([...imagesList, 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80'])}
                className="text-[10px] text-indigo-600 hover:underline"
              >
                + Preset: Campus Sunset
              </button>
              <button
                type="button"
                onClick={() => setImagesList([...imagesList, 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=1200&auto=format&fit=crop&q=80'])}
                className="text-[10px] text-indigo-600 hover:underline"
              >
                + Preset: Central Library
              </button>
            </div>

            {/* Added Images Preview */}
            {imagesList.length > 0 && (
              <div className="flex gap-2 overflow-x-auto py-1">
                {imagesList.map((img, i) => (
                  <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200 group">
                    <img src={img} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeImage(i)}
                      className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Poll Builder Section */}
          {showPoll ? (
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">Campus Poll</span>
                <button
                  type="button"
                  onClick={() => setShowPoll(false)}
                  className="text-xs text-rose-500 hover:underline"
                >
                  Cancel Poll
                </button>
              </div>

              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a campus poll question..."
                className="w-full px-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-400"
              />

              <div className="space-y-1.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => updatePollOption(idx, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-1 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removePollOption(idx)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {pollOptions.length < 5 && (
                <button
                  type="button"
                  onClick={addPollOption}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Choice
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowPoll(true)}
              className="text-xs text-slate-600 hover:text-indigo-600 font-medium inline-flex items-center gap-1.5"
            >
              <BarChart2 className="w-4 h-4 text-amber-500" />
              <span>Add a Campus Poll</span>
            </button>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Only verified university members will see this post.
            </span>

            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-md hover:shadow transition-all disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Post'}
            </button>
          </div>

        </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
