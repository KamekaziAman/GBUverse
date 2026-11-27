import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { SPRING_GENTLE } from '../../utils/motionPresets';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Crown,
  LogOut,
  Search,
  Shield,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
  Edit3,
  Check,
} from 'lucide-react';
import api, { resolveMediaUrl } from '../../services/api';

export default function GroupInfoDrawer({
  isOpen,
  onClose,
  conversation,
  currentUserId,
  onConversationUpdated,
  onLeaveGroup,
}) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [addSearch, setAddSearch] = useState('');
  const [candidateUsers, setCandidateUsers] = useState([]);
  const [showAddMembers, setShowAddMembers] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (conversation) {
      setTitleInput(conversation.title || '');
      setDescInput(conversation.description || '');
    }
  }, [conversation]);

  useEffect(() => {
    if (!showAddMembers || !isOpen) return;
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(`/messaging/users/?q=${encodeURIComponent(addSearch.trim())}`);
        const existingIds = new Set((conversation?.participants || []).map((p) => p.user?.id));
        setCandidateUsers((Array.isArray(res.data) ? res.data : []).filter((u) => !existingIds.has(u.id)));
      } catch {
        setCandidateUsers([]);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [addSearch, showAddMembers, isOpen, conversation]);

  const myRole = conversation?.my_membership?.role || 'member';
  const isOwner = myRole === 'owner';
  const isAdmin = myRole === 'owner' || myRole === 'admin';
  const isMuted = Boolean(conversation?.my_membership?.is_muted);

  const handleSaveDetails = async (e) => {
    e.preventDefault();
    if (!titleInput.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.patch(`/messaging/conversations/${conversation.id}/`, {
        title: titleInput.trim(),
        description: descInput.trim(),
      });
      onConversationUpdated?.(res.data);
      setEditingTitle(false);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not update group details.');
    } finally {
      setBusy(false);
    }
  };

  const handleManageMember = async (payload) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/messaging/conversations/${conversation.id}/members/`, payload);
      if (payload.action === 'leave') {
        onLeaveGroup?.(conversation.id);
        onClose();
      } else {
        onConversationUpdated?.(res.data);
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePreference = async (field, value) => {
    setBusy(true);
    try {
      const res = await api.post(`/messaging/conversations/${conversation.id}/preferences/`, {
        [field]: value,
      });
      onConversationUpdated?.(res.data);
    } catch {
      setError('Could not update preference.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && conversation && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs"
        >
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={SPRING_GENTLE}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white h-full shadow-2xl border-l border-slate-100 flex flex-col"
          >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#ee6963]" />
            <h3 className="text-sm font-bold text-slate-900">Group Details</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Group Header */}
          <div className="text-center space-y-2">
            <img
              src={
                resolveMediaUrl(conversation.avatar) ||
                `https://api.dicebear.com/7.x/identicon/svg?seed=group-${conversation.id}`
              }
              alt={conversation.title}
              className="w-16 h-16 rounded-2xl object-cover mx-auto bg-rose-50 ring-2 ring-slate-100"
            />
            {editingTitle ? (
              <form onSubmit={handleSaveDetails} className="space-y-2 text-left">
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                  placeholder="Group title"
                />
                <textarea
                  rows="2"
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
                  placeholder="Group description"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingTitle(false)}
                    className="px-3 py-1 rounded-lg text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3 py-1 rounded-lg text-xs font-bold bg-[#ee6963] text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Save
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <div className="flex items-center justify-center gap-1.5">
                  <h4 className="text-base font-bold text-slate-900">{conversation.title}</h4>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setEditingTitle(true)}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                      title="Edit group info"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {conversation.description || 'Campus Group Channel'} • {conversation.members_count} members
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs font-medium">{error}</div>
          )}

          {/* Preferences */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTogglePreference('is_muted', !isMuted)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isMuted ? <Bell className="w-3.5 h-3.5 text-emerald-600" /> : <BellOff className="w-3.5 h-3.5 text-slate-400" />}
              {isMuted ? 'Unmute' : 'Mute'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.delete(`/messaging/conversations/${conversation.id}/`);
                  onLeaveGroup?.(conversation.id);
                  onClose();
                } catch {
                  setError('Could not delete chat.');
                } finally {
                  setBusy(false);
                }
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Chat
            </button>
          </div>

          {/* Add Member Panel */}
          {isAdmin && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowAddMembers((prev) => !prev)}
                className="w-full py-2 px-3 rounded-xl bg-rose-50 text-[#ee6963] hover:bg-rose-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showAddMembers ? 'Hide Add Members' : 'Add Campus Members'}
              </button>

              {showAddMembers && (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={addSearch}
                      onChange={(e) => setAddSearch(e.target.value)}
                      placeholder="Search user to add..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto divide-y divide-slate-100">
                    {candidateUsers.length === 0 ? (
                      <p className="text-[11px] text-slate-400 text-center py-2">No eligible users found.</p>
                    ) : (
                      candidateUsers.map((u) => (
                        <div key={u.id} className="flex items-center justify-between py-1.5 gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-800 truncate">{u.display_name}</div>
                            <div className="text-[10px] text-slate-500 truncate">@{u.username}</div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleManageMember({ action: 'add', user_id: u.id })}
                            className="px-2.5 py-1 rounded-lg bg-[#ee6963] text-white text-[11px] font-bold cursor-pointer shrink-0"
                          >
                            Add
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Members List */}
          <div>
            <h5 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              Members ({conversation.participants?.length || 0})
            </h5>
            <div className="divide-y divide-slate-100">
              {(conversation.participants || []).map((p) => {
                const u = p.user;
                if (!u) return null;
                const isSelf = u.id === currentUserId;
                const avatar =
                  resolveMediaUrl(u.avatar) ||
                  `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.username}`;
                const canRemove =
                  !isSelf &&
                  isAdmin &&
                  p.role !== 'owner' &&
                  (isOwner || p.role === 'member');

                return (
                  <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                    <Link
                      to={`/profile/${u.username}`}
                      onClick={onClose}
                      className="flex items-center gap-2.5 min-w-0"
                    >
                      <div className="relative shrink-0">
                        <img src={avatar} alt={u.display_name} className="w-8 h-8 rounded-full object-cover bg-slate-100" />
                        {u.is_online && (
                          <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                          <span className="truncate">{u.display_name}{isSelf ? ' (You)' : ''}</span>
                          {u.is_verified && <CheckCircle2 className="w-3 h-3 text-blue-500 shrink-0" />}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1">
                          {p.role === 'owner' && (
                            <span className="text-amber-600 font-semibold inline-flex items-center gap-0.5">
                              <Crown className="w-2.5 h-2.5" /> Owner
                            </span>
                          )}
                          {p.role === 'admin' && (
                            <span className="text-indigo-600 font-semibold inline-flex items-center gap-0.5">
                              <Shield className="w-2.5 h-2.5" /> Admin
                            </span>
                          )}
                          {p.role === 'member' && <span>@{u.username}</span>}
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-1 shrink-0">
                      {isOwner && !isSelf && p.role !== 'owner' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleManageMember({
                              action: 'role',
                              user_id: u.id,
                              role: p.role === 'admin' ? 'member' : 'admin',
                            })
                          }
                          title={p.role === 'admin' ? 'Demote to member' : 'Promote to admin'}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-700 cursor-pointer"
                        >
                          {p.role === 'admin' ? 'Demote' : 'Make Admin'}
                        </button>
                      )}
                      {canRemove && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleManageMember({ action: 'remove', user_id: u.id })}
                          title="Remove from group"
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer: Leave Group */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/70">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleManageMember({ action: 'leave' })}
            className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Leave Group
          </button>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

