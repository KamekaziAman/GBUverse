import React, { useState, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { 
  Image as ImageIcon, BarChart2, X, Plus, 
  Trash2, CheckCircle2
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { EASE_OUT_EXPO } from '../../utils/motionPresets';
import api from '../../services/api';

export default function CreatePostBox({ onPostCreated }) {
  const { user, profile, refreshUser } = useAuth();
  const [isExpanded, setIsExpanded] = useState(false);
  const [content, setContent] = useState('');
  const [imagesList, setImagesList] = useState([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['Option 1', 'Option 2']);
  const [submitting, setSubmitting] = useState(false);

  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const expandBox = (mode = 'text') => {
    setIsExpanded(true);
    if (mode === 'poll') setShowPoll(true);
    if (mode === 'image') {
      setTimeout(() => fileInputRef.current?.click(), 100);
    }
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 150);
  };

  const collapseBox = () => {
    if (!content.trim() && imagesList.length === 0 && !pollQuestion.trim()) {
      setIsExpanded(false);
      setShowPoll(false);
    } else {
      if (window.confirm('Discard post draft?')) {
        resetForm();
      }
    }
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    files.forEach((file) => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (uploadEvent) => {
          if (uploadEvent.target?.result) {
            setImagesList((prev) => [...prev, uploadEvent.target.result]);
          }
        };
        reader.readAsDataURL(file);
      }
    });

    e.target.value = '';
  };

  const removeImage = (idx) => {
    setImagesList((prev) => prev.filter((_, i) => i !== idx));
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

    // Extract tags written naturally inside the content (e.g. #GBU #SOICT #AI)
    const extractedTags = (content.match(/#[a-zA-Z0-9_]+/g) || []);
    const tags = extractedTags.length > 0 ? extractedTags : ['#GBU'];

    const postPayload = {
      content: content.trim(),
      images: imagesList,
      tags: tags,
      poll_question: showPoll ? pollQuestion.trim() : '',
      poll_options: showPoll ? pollOptions.map((opt, i) => ({ id: i + 1, text: opt, votes: 0, voters: [] })) : [],
    };

    try {
      const res = await api.post('/posts/', postPayload);
      if (onPostCreated) onPostCreated(res.data);
      if (refreshUser) refreshUser();
      resetForm();
    } catch (err) {
      // Offline fallback
      const mockPost = {
        id: Date.now(),
        author: {
          id: user?.id || 1,
          username: user?.username || 'campus.student',
          display_name: profile?.display_name || user?.username || 'Campus Student',
          avatar: profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
          department: profile?.department || 'Computer Science & Engineering',
          academic_year: profile?.academic_year || '3rd Year',
          is_verified: true,
        },
        content: content.trim(),
        images: imagesList,
        tags: tags,
        likes_count: 0,
        comments_count: 0,
        saves_count: 0,
        shares_count: 0,
        poll_question: showPoll ? pollQuestion.trim() : null,
        poll_options: showPoll ? pollOptions.map((opt, i) => ({ id: i + 1, text: opt, votes: 0 })) : [],
        top_comments: [],
        created_at: 'Just now',
      };
      if (onPostCreated) onPostCreated(mockPost);
      resetForm();
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setContent('');
    setImagesList([]);
    setShowPoll(false);
    setPollQuestion('');
    setPollOptions(['Option 1', 'Option 2']);
    setIsExpanded(false);
  };

  return (
    <div 
      id="create-post-box" 
      className="bg-white rounded-2xl border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] overflow-hidden transition-all duration-200"
    >
      {/* Hidden File Input for Image Upload */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        multiple
        className="hidden"
      />

      <AnimatePresence mode="wait" initial={false}>
      {!isExpanded ? (
        /* Collapsed View (Minimalist & Compact) */
        <motion.div
          key="collapsed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="p-3 sm:p-4"
        >
          <div className="flex items-center gap-3">
            <img
              src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
              alt={profile?.display_name || user?.username}
              className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-slate-100"
            />

            <div 
              onClick={() => expandBox('text')}
              className="flex-1 px-4 py-2 bg-slate-50 hover:bg-slate-100/70 text-xs sm:text-sm text-slate-400 rounded-full border border-slate-100 transition-all cursor-pointer select-none"
            >
              Start a post, share ideas or #tags...
            </div>

            <button
              type="button"
              onClick={() => expandBox('image')}
              className="p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-emerald-600 transition-colors active:scale-95 cursor-pointer"
              title="Upload Photos"
            >
              <ImageIcon className="w-5 h-5 text-emerald-500" />
            </button>
          </div>
        </motion.div>
      ) : (
        /* Expanded View (Compact & Minimalist, No Tags row, Real Image Upload) */
        <motion.form
          key="expanded"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
          onSubmit={handleSubmit}
          className="p-4 space-y-3"
        >
          
          {/* Header Row: Author details & Close button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src={profile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
                alt=""
                className="w-8 h-8 rounded-full object-cover shrink-0 ring-1 ring-slate-100"
              />
              <div>
                <div className="text-xs font-bold text-slate-900 flex items-center gap-1 leading-none">
                  <span>{profile?.display_name || user?.username}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white shrink-0" />
                </div>
                <span className="text-[10px] text-slate-400 font-medium">
                  Posting to {profile?.school || profile?.department || 'Campus'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={collapseBox}
              className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Minimal Textarea */}
          <textarea
            ref={textareaRef}
            rows="3"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What do you want to talk about? (type #tags directly in your post)"
            className="w-full text-xs sm:text-sm text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none transition-all resize-none leading-relaxed"
          />

          {/* Uploaded Images Preview Strip */}
          {imagesList.length > 0 && (
            <div className="flex gap-2 overflow-x-auto py-1 scrollbar-none">
              {imagesList.map((img, i) => (
                <div key={i} className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-200 group shadow-2xs">
                  <img src={img} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-1 right-1 p-0.5 bg-black/60 hover:bg-black text-white rounded-full transition-colors cursor-pointer"
                    title="Remove photo"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-16 h-16 rounded-xl border border-dashed border-slate-200 hover:border-slate-400 flex flex-col items-center justify-center text-slate-400 hover:text-slate-600 transition-colors shrink-0 cursor-pointer"
                title="Add more photos"
              >
                <Plus className="w-4 h-4" />
                <span className="text-[9px] mt-0.5">Add</span>
              </button>
            </div>
          )}

          {/* Compact Poll Builder (Only when toggled) */}
          {showPoll && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 space-y-2 animate-in fade-in duration-150">
              <div className="flex justify-between items-center">
                <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <BarChart2 className="w-3.5 h-3.5 text-amber-500" />
                  Campus Poll
                </span>
                <button
                  type="button"
                  onClick={() => setShowPoll(false)}
                  className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>

              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="w-full px-3 py-1.5 text-xs bg-white rounded-lg border border-slate-200 focus:outline-none focus:border-[#ee6963]"
              />

              <div className="space-y-1.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex gap-1.5 items-center">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => updatePollOption(idx, e.target.value)}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3 py-1 text-xs bg-white rounded-lg border border-slate-200 focus:outline-none"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removePollOption(idx)}
                        className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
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
                  className="text-[11px] text-[#ee6963] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Choice
                </button>
              )}
            </div>
          )}

          {/* Compact Bottom Toolbar */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            {/* Left: Quick Attachment Icons */}
            <div className="flex items-center gap-1 text-slate-500">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 rounded-lg hover:bg-slate-100 hover:text-emerald-600 transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                title="Upload Photo"
              >
                <ImageIcon className="w-4 h-4 text-emerald-500" />
                <span className="text-[11px]">Photo</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPoll(!showPoll)}
                className={`p-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-medium cursor-pointer ${
                  showPoll ? 'bg-amber-50 text-amber-600' : 'hover:bg-slate-100 hover:text-amber-600'
                }`}
                title="Create Poll"
              >
                <BarChart2 className="w-4 h-4 text-amber-500" />
                <span className="text-[11px]">Poll</span>
              </button>
            </div>

            {/* Right: Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={collapseBox}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-slate-500 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={submitting || (!content.trim() && imagesList.length === 0 && !pollQuestion.trim())}
                className="px-4 py-1.5 rounded-full bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-xs hover:shadow transition-all disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Posting...' : 'Post'}
              </button>
            </div>
          </div>

        </motion.form>
      )}
      </AnimatePresence>
    </div>
  );
}
