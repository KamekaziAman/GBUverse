import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, MessageSquarePlus, Search, Users, X, Loader2 } from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';
import { MotionModal } from '../common/MotionPrimitives';

export default function NewChatModal({ isOpen, onClose, onStartDirect, onCreateGroup }) {
  const [mode, setMode] = useState('direct'); // 'direct' | 'group'
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Group fields
  const [groupTitle, setGroupTitle] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await api.get(`/messaging/users/?q=${encodeURIComponent(query.trim())}`);
        setUsers(Array.isArray(res.data) ? res.data : []);
      } catch {
        setUsers([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [isOpen, query]);

  const toggleMember = (u) => {
    setSelectedMembers((prev) =>
      prev.some((m) => m.id === u.id) ? prev.filter((m) => m.id !== u.id) : [...prev, u]
    );
  };

  const handleDirectClick = async (u) => {
    setSubmitting(true);
    setError('');
    try {
      await onStartDirect(u);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || err?.response?.data?.detail || 'Could not start conversation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGroupSubmit = async (e) => {
    e.preventDefault();
    if (!groupTitle.trim()) {
      setError('Please enter a group name.');
      return;
    }
    if (selectedMembers.length === 0) {
      setError('Select at least one member for the group.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onCreateGroup({
        title: groupTitle.trim(),
        description: groupDesc.trim(),
        member_ids: selectedMembers.map((m) => m.id),
      });
      setGroupTitle('');
      setGroupDesc('');
      setSelectedMembers([]);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.error || err?.response?.data?.detail || 'Could not create group.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div
        className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center">
              {mode === 'direct' ? <MessageSquarePlus className="w-4 h-4" /> : <Users className="w-4 h-4" />}
            </div>
            <h3 className="text-base font-bold text-slate-900">
              {mode === 'direct' ? 'New Message' : 'Create Group Chat'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('direct');
              setError('');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === 'direct'
                ? 'bg-[#ee6963] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Direct Message
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('group');
              setError('');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              mode === 'group'
                ? 'bg-[#ee6963] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            New Group Chat
          </button>
        </div>

        {/* Group Details Form */}
        {mode === 'group' && (
          <div className="px-5 pt-3 space-y-2.5">
            <input
              type="text"
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Group name (e.g. SOICT Hackathon Team)"
              maxLength={120}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
            />
            <input
              type="text"
              value={groupDesc}
              onChange={(e) => setGroupDesc(e.target.value)}
              placeholder="Group description (optional)"
              maxLength={300}
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
            />
            {selectedMembers.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {selectedMembers.map((m) => (
                  <span
                    key={m.id}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-[#ee6963] text-[11px] font-semibold"
                  >
                    {m.display_name}
                    <button
                      type="button"
                      onClick={() => toggleMember(m)}
                      className="hover:text-rose-800 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Search Input */}
        <div className="px-5 py-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search GBU students & faculty by name, username, dept..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] focus:bg-white"
            />
          </div>
          {error && (
            <p className="mt-2 text-xs text-rose-600 font-medium">{error}</p>
          )}
        </div>

        {/* User List */}
        <div className="flex-1 overflow-y-auto px-3 pb-3 divide-y divide-slate-50">
          {loading ? (
            <div className="py-10 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#ee6963]" />
              <span>Finding campus members...</span>
            </div>
          ) : users.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1">
              <p className="text-xs font-semibold text-slate-600">
                {query.trim() ? `No mutual followers match "${query}".` : 'No mutual followers yet.'}
              </p>
              <p className="text-[11px] text-slate-400">
                You can message people here once you follow each other.
              </p>
            </div>
          ) : (
            users.map((u) => {
              const isSelected = selectedMembers.some((m) => m.id === u.id);
              const canMsg = Boolean(u.can_message);
              const avatarUrl =
                resolveMediaUrl(u.avatar) ||
                `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`;

              return (
                <button
                  key={u.id}
                  type="button"
                  disabled={submitting || !canMsg}
                  onClick={() => {
                    if (!canMsg) return;
                    if (mode === 'direct') handleDirectClick(u);
                    else toggleMember(u);
                  }}
                  className={`w-full px-3 py-2.5 flex items-center justify-between gap-3 rounded-xl transition-colors text-left ${
                    canMsg
                      ? 'hover:bg-slate-50 cursor-pointer'
                      : 'opacity-55 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative shrink-0">
                      <img
                        src={avatarUrl}
                        alt={u.display_name}
                        className="w-10 h-10 rounded-full object-cover bg-slate-100"
                      />
                      {u.is_online && (
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                        <span className="truncate">{u.display_name}</span>
                        {u.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        @{u.username} {u.department ? `• ${u.department}` : ''}
                      </div>
                    </div>
                  </div>

                  {!canMsg ? (
                    <span className="text-[10px] font-semibold text-slate-400 bg-slate-100 px-2 py-1 rounded-full shrink-0">
                      Follow each other
                    </span>
                  ) : mode === 'group' ? (
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center border transition-colors shrink-0 ${
                        isSelected
                          ? 'bg-[#ee6963] border-[#ee6963] text-white'
                          : 'border-slate-300 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  ) : (
                    <span className="text-[11px] font-bold text-[#ee6963] shrink-0">Message</span>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer for Group Create */}
        {mode === 'group' && (
          <form onSubmit={handleGroupSubmit} className="p-4 border-t border-slate-100 bg-slate-50/70 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !groupTitle.trim() || selectedMembers.length === 0}
              className="px-5 py-2 rounded-xl text-xs font-bold bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-xs disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create Group ({selectedMembers.length + 1})
            </button>
          </form>
        )}
      </div>
    </MotionModal>
  );
}

