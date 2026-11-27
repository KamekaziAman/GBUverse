import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronUp,
  FileText,
  Flag,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  MoreVertical,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldBan,
  Smile,
  Trash2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import EmojiPickerPopover from '../components/messaging/EmojiPickerPopover';
import GroupInfoDrawer from '../components/messaging/GroupInfoDrawer';
import MessageBubble from '../components/messaging/MessageBubble';
import NewChatModal from '../components/messaging/NewChatModal';
import ReportModal from '../components/messaging/ReportModal';
import { useAuth } from '../context/AuthContext';
import { useMessaging } from '../context/MessagingContext';
import { AnimatedCounter, MotionModal, PageReveal } from '../components/common/MotionPrimitives';
import { dropdownVariants, EASE_OUT_EXPO, popoverUpVariants, SPRING_SNAPPY } from '../utils/motionPresets';
import api, { resolveMediaUrl } from '../services/api';

function generateClientId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatConversationTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const diffDays = Math.floor((now.setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diffDays === 0) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatDateSeparator(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatLastSeen(iso) {
  if (!iso) return 'Offline';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Offline';
  const diffSecs = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diffSecs < 60) return 'Last seen just now';
  if (diffSecs < 3600) return `Last seen ${Math.floor(diffSecs / 60)}m ago`;
  if (diffSecs < 86400) return `Last seen ${Math.floor(diffSecs / 3600)}h ago`;
  return `Last seen ${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export default function MessagesPage() {
  const { user } = useAuth();
  const { wsStatus, subscribe, sendWsEvent, refreshUnreadSummary } = useMessaging();
  const [searchParams, setSearchParams] = useSearchParams();

  // Sidebar state
  const [conversations, setConversations] = useState([]);
  const [convLoading, setConvLoading] = useState(true);
  const [convError, setConvError] = useState('');
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'unread' | 'groups' | 'archived'
  const [convSearch, setConvSearch] = useState('');
  const [mobileView, setMobileView] = useState('list'); // 'list' | 'chat'

  // Active conversation state
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [msgError, setMsgError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  // Composer & interactive states
  const [inputText, setInputText] = useState('');
  const [pendingAttachments, setPendingAttachments] = useState([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [replyTarget, setReplyTarget] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  // Header & modals
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [chatMenuOpen, setChatMenuOpen] = useState(false);
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatQuery, setInChatQuery] = useState('');
  const [inChatResults, setInChatResults] = useState([]);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null);
  const [deleteChatModalOpen, setDeleteChatModalOpen] = useState(false);
  const [deletingChat, setDeletingChat] = useState(false);

  // Typing indicators per conversation: { [convId]: { [userId]: displayName } }
  const [typingMap, setTypingMap] = useState({});

  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const composerInputRef = useRef(null);
  const chatMenuRef = useRef(null);
  const emojiContainerRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const typingSentRef = useRef(false);
  const activeConvIdRef = useRef(activeConvId);

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || null,
    [conversations, activeConvId]
  );

  // Click outside dropdowns
  useEffect(() => {
    const handleDocClick = (e) => {
      if (chatMenuRef.current && !chatMenuRef.current.contains(e.target)) setChatMenuOpen(false);
      if (emojiContainerRef.current && !emojiContainerRef.current.contains(e.target)) setEmojiPickerOpen(false);
    };
    document.addEventListener('mousedown', handleDocClick);
    return () => document.removeEventListener('mousedown', handleDocClick);
  }, []);

  const fetchConversations = useCallback(async (mode = filterMode) => {
    setConvLoading(true);
    setConvError('');
    try {
      const res = await api.get(`/messaging/conversations/?filter=${encodeURIComponent(mode)}`);
      const list = res.data?.conversations || [];
      setConversations(list);
      return list;
    } catch {
      setConvError('Could not load conversations. Check your connection.');
      return [];
    } finally {
      setConvLoading(false);
    }
  }, [filterMode]);

  useEffect(() => {
    fetchConversations(filterMode);
  }, [filterMode, fetchConversations]);

  // Handle ?user=<username> or ?c=<conversation_id> query params
  useEffect(() => {
    const targetUser = searchParams.get('user');
    const targetConv = searchParams.get('c');

    if (targetUser) {
      if (targetUser.toLowerCase() === (user?.username || '').toLowerCase()) {
        setSearchParams({}, { replace: true });
        return;
      }
      (async () => {
        try {
          const res = await api.post('/messaging/conversations/direct/', { username: targetUser });
          const conv = res.data?.conversation;
          if (conv) {
            setFilterMode('all');
            setConversations((prev) => {
              const exists = prev.some((c) => c.id === conv.id);
              return exists ? prev.map((c) => (c.id === conv.id ? conv : c)) : [conv, ...prev];
            });
            setActiveConvId(conv.id);
            setMobileView('chat');
            setSearchParams({ c: String(conv.id) }, { replace: true });
          }
        } catch (err) {
          setConvError(err?.response?.data?.error || 'Could not open conversation with this user.');
        }
      })();
      return;
    }

    if (targetConv) {
      const cid = Number(targetConv);
      if (!Number.isNaN(cid) && cid > 0) {
        setActiveConvId(cid);
        setMobileView('chat');
      }
    }
  }, [searchParams, user?.username, setSearchParams]);

  // Auto-select first conversation on desktop if none selected
  useEffect(() => {
    if (!activeConvId && conversations.length > 0 && !searchParams.get('user') && !searchParams.get('c')) {
      setActiveConvId(conversations[0].id);
    }
  }, [activeConvId, conversations, searchParams]);

  const scrollToBottom = useCallback((smooth = true) => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    });
  }, []);

  const markRead = useCallback(
    async (convId, messageId = null) => {
      if (!convId) return;
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unread_count: 0 } : c))
      );
      if (sendWsEvent({ type: 'conversation.read', conversation_id: convId, message_id: messageId })) {
        return;
      }
      try {
        await api.post(`/messaging/conversations/${convId}/read/`, messageId ? { message_id: messageId } : {});
        refreshUnreadSummary();
      } catch {
        // Ignore transient read error
      }
    },
    [sendWsEvent, refreshUnreadSummary]
  );

  // Load messages when activeConvId changes
  const loadInitialMessages = useCallback(
    async (convId) => {
      if (!convId) return;
      setMsgLoading(true);
      setMsgError('');
      setMessages([]);
      setHasMore(false);
      setNextCursor(null);
      setReplyTarget(null);
      setEditingMessage(null);
      setPendingAttachments([]);
      setInChatSearchOpen(false);
      setInChatQuery('');
      setInChatResults([]);

      try {
        const res = await api.get(`/messaging/conversations/${convId}/messages/?limit=30`);
        if (activeConvIdRef.current !== convId) return;
        const batch = res.data?.messages || [];
        setMessages(batch);
        setHasMore(Boolean(res.data?.has_more));
        setNextCursor(res.data?.next_cursor || null);
        scrollToBottom(false);

        const lastMsg = batch[batch.length - 1];
        markRead(convId, lastMsg?.id || null);
      } catch (err) {
        if (activeConvIdRef.current !== convId) return;
        setMsgError(err?.response?.data?.error || 'Could not load messages.');
      } finally {
        if (activeConvIdRef.current === convId) {
          setMsgLoading(false);
        }
      }
    },
    [markRead, scrollToBottom]
  );

  useEffect(() => {
    if (activeConvId) {
      loadInitialMessages(activeConvId);
    }
  }, [activeConvId, loadInitialMessages]);

  // Cursor-based older message loading
  const loadOlderMessages = async () => {
    if (!activeConvId || !hasMore || !nextCursor || loadingOlder) return;
    const container = messagesContainerRef.current;
    const prevScrollHeight = container ? container.scrollHeight : 0;
    const prevScrollTop = container ? container.scrollTop : 0;

    setLoadingOlder(true);
    try {
      const res = await api.get(
        `/messaging/conversations/${activeConvId}/messages/?limit=30&before=${nextCursor}`
      );
      const older = res.data?.messages || [];
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const filtered = older.filter((m) => !seen.has(m.id));
        return [...filtered, ...prev];
      });
      setHasMore(Boolean(res.data?.has_more));
      setNextCursor(res.data?.next_cursor || null);

      requestAnimationFrame(() => {
        if (container) {
          const newScrollHeight = container.scrollHeight;
          container.scrollTop = prevScrollTop + (newScrollHeight - prevScrollHeight);
        }
      });
    } catch {
      // Allow retry
    } finally {
      setLoadingOlder(false);
    }
  };

  // Real-time WebSocket event subscription
  useEffect(() => {
    const unsubscribe = subscribe((event) => {
      const { type, payload } = event || {};
      if (!type) return;

      if (type === 'message.new') {
        const incoming = payload?.message;
        const updatedConv = payload?.conversation;
        if (!incoming || !updatedConv) return;

        const isViewing = activeConvIdRef.current === updatedConv.id;

        setConversations((prev) => {
          const exists = prev.some((c) => c.id === updatedConv.id);
          const convWithRead = isViewing ? { ...updatedConv, unread_count: 0 } : updatedConv;
          const rest = exists ? prev.filter((c) => c.id !== updatedConv.id) : prev;
          if (filterMode === 'archived' && !convWithRead.my_membership?.is_archived) return rest;
          if (filterMode !== 'archived' && convWithRead.my_membership?.is_archived) return rest;
          return [convWithRead, ...rest];
        });

        if (isViewing) {
          setMessages((prev) => {
            const idx = prev.findIndex(
              (m) =>
                m.id === incoming.id ||
                (incoming.client_msg_id && m.client_msg_id === incoming.client_msg_id)
            );
            if (idx !== -1) {
              const next = [...prev];
              next[idx] = incoming;
              return next;
            }
            return [...prev, incoming];
          });
          scrollToBottom(true);

          if (incoming.sender?.id !== user?.id) {
            markRead(updatedConv.id, incoming.id);
          }
        }
      } else if (type === 'message.updated' || type === 'message.deleted' || type === 'message.reaction') {
        const updatedMsg = payload?.message;
        if (!updatedMsg) return;
        if (activeConvIdRef.current === payload.conversation_id) {
          setMessages((prev) => prev.map((m) => (m.id === updatedMsg.id ? updatedMsg : m)));
        }
        if (payload.last_message_preview !== undefined) {
          setConversations((prev) =>
            prev.map((c) =>
              c.id === payload.conversation_id
                ? { ...c, last_message_preview: payload.last_message_preview }
                : c
            )
          );
        }
      } else if (type === 'read.receipt') {
        const { conversation_id, user_id: readerId, last_read_message_id } = payload || {};
        if (!conversation_id || readerId === user?.id) return;
        if (activeConvIdRef.current === conversation_id) {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.sender?.id === user?.id && (!last_read_message_id || m.id <= last_read_message_id)) {
                return { ...m, delivery_status: 'read' };
              }
              return m;
            })
          );
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversation_id && c.last_message_sender_id === user?.id
              ? { ...c, last_message_delivery_status: 'read' }
              : c
          )
        );
      } else if (type === 'delivery.receipt') {
        const { conversation_id, user_id: receiverId } = payload || {};
        if (!conversation_id || receiverId === user?.id) return;
        if (activeConvIdRef.current === conversation_id) {
          setMessages((prev) =>
            prev.map((m) => {
              if (m.sender?.id === user?.id && m.delivery_status === 'sent') {
                return { ...m, delivery_status: 'delivered' };
              }
              return m;
            })
          );
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === conversation_id &&
            c.last_message_sender_id === user?.id &&
            c.last_message_delivery_status === 'sent'
              ? { ...c, last_message_delivery_status: 'delivered' }
              : c
          )
        );
      } else if (type === 'typing.update') {
        const { conversation_id, user_id: typerId, display_name, is_typing } = payload || {};
        if (!conversation_id || typerId === user?.id) return;
        setTypingMap((prev) => {
          const convTypers = { ...(prev[conversation_id] || {}) };
          if (is_typing) {
            convTypers[typerId] = display_name;
          } else {
            delete convTypers[typerId];
          }
          return { ...prev, [conversation_id]: convTypers };
        });
      } else if (type === 'presence.update') {
        const { user_id: targetId, is_online, last_seen_at } = payload || {};
        setConversations((prev) =>
          prev.map((c) => {
            let changed = false;
            let otherUser = c.other_user;
            if (otherUser && otherUser.id === targetId) {
              otherUser = { ...otherUser, is_online, last_seen_at };
              changed = true;
            }
            const participants = (c.participants || []).map((p) => {
              if (p.user?.id === targetId) {
                changed = true;
                return { ...p, user: { ...p.user, is_online, last_seen_at } };
              }
              return p;
            });
            return changed ? { ...c, other_user: otherUser, participants } : c;
          })
        );
      } else if (type === 'conversation.created' || type === 'conversation.updated') {
        const conv = payload?.conversation;
        if (!conv) return;
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === conv.id);
          const isArchived = Boolean(conv.my_membership?.is_archived);
          if ((filterMode === 'archived' && !isArchived) || (filterMode !== 'archived' && isArchived)) {
            return prev.filter((c) => c.id !== conv.id);
          }
          if (exists) {
            return prev.map((c) => (c.id === conv.id ? conv : c));
          }
          return [conv, ...prev];
        });
      } else if (type === 'conversation.removed') {
        const cid = payload?.conversation_id;
        setConversations((prev) => prev.filter((c) => c.id !== cid));
        if (activeConvIdRef.current === cid) {
          setActiveConvId(null);
          setMessages([]);
          setMobileView('list');
        }
      } else if (type === 'block.updated') {
        fetchConversations(filterMode);
      }
    });

    return unsubscribe;
  }, [subscribe, user?.id, filterMode, markRead, scrollToBottom, fetchConversations]);

  // In-conversation search
  useEffect(() => {
    if (!inChatSearchOpen || !activeConvId || !inChatQuery.trim()) {
      setInChatResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get(
          `/messaging/conversations/${activeConvId}/messages/?q=${encodeURIComponent(inChatQuery.trim())}`
        );
        setInChatResults(res.data?.messages || []);
      } catch {
        setInChatResults([]);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [inChatSearchOpen, inChatQuery, activeConvId]);

  const jumpToMessage = (msgId) => {
    const el = document.getElementById(`msg-${msgId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(msgId);
      setTimeout(() => setHighlightedMsgId(null), 2000);
    }
  };

  // Typing indicator emission
  const handleComposerChange = (e) => {
    const val = e.target.value;
    setInputText(val);

    if (!activeConvId || activeConversation?.is_blocked || editingMessage) return;

    if (val.trim() && !typingSentRef.current) {
      typingSentRef.current = true;
      sendWsEvent({ type: 'typing.start', conversation_id: activeConvId });
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (typingSentRef.current) {
        typingSentRef.current = false;
        sendWsEvent({ type: 'typing.stop', conversation_id: activeConvId });
      }
    }, 2200);
  };

  // File attachment upload
  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length || !activeConvId) return;

    setUploadError('');
    setUploadingFiles(true);
    try {
      for (const file of files.slice(0, 4)) {
        const formData = new FormData();
        formData.append('file', file);
        const res = await api.post(`/messaging/conversations/${activeConvId}/attachments/`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        setPendingAttachments((prev) => [...prev, res.data]);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        (Array.isArray(err?.response?.data) ? err.response.data[0] : '') ||
        'File upload failed. Check size (5MB image / 10MB file) and format.';
      setUploadError(String(msg));
    } finally {
      setUploadingFiles(false);
    }
  };

  // Send or Edit Message
  const dispatchMessage = async ({ convId, content, replyToId, attachmentIds, attachmentsSnapshot, clientMsgId }) => {
    try {
      const res = await api.post(`/messaging/conversations/${convId}/messages/`, {
        content,
        reply_to_id: replyToId || null,
        attachment_ids: attachmentIds || [],
        client_msg_id: clientMsgId,
      });
      const confirmed = res.data;
      setMessages((prev) => {
        const idx = prev.findIndex(
          (m) => m.id === confirmed.id || m.client_msg_id === clientMsgId
        );
        if (idx !== -1) {
          const next = [...prev];
          next[idx] = confirmed;
          return next;
        }
        return [...prev, confirmed];
      });
      refreshUnreadSummary();
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.client_msg_id === clientMsgId
            ? {
                ...m,
                localStatus: 'failed',
                retryPayload: { convId, content, replyToId, attachmentIds, attachmentsSnapshot, clientMsgId },
              }
            : m
        )
      );
    }
  };

  const handleSubmitComposer = async (e) => {
    e?.preventDefault();
    if (!activeConvId) return;

    if (editingMessage) {
      const trimmed = inputText.trim();
      if (!trimmed) return;
      const targetId = editingMessage.id;
      setEditingMessage(null);
      setInputText('');
      try {
        const res = await api.patch(`/messaging/messages/${targetId}/`, { content: trimmed });
        setMessages((prev) => prev.map((m) => (m.id === targetId ? res.data : m)));
      } catch {
        setUploadError('Could not edit message.');
      }
      return;
    }

    const trimmed = inputText.trim();
    if (!trimmed && pendingAttachments.length === 0) return;

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    if (typingSentRef.current) {
      typingSentRef.current = false;
      sendWsEvent({ type: 'typing.stop', conversation_id: activeConvId });
    }

    const clientMsgId = generateClientId();
    const attachmentIds = pendingAttachments.map((a) => a.id);
    const attachmentsSnapshot = [...pendingAttachments];
    const replySnapshot = replyTarget
      ? {
          id: replyTarget.id,
          sender_name: replyTarget.sender?.display_name || replyTarget.sender?.username,
          content: replyTarget.content || 'Attachment',
        }
      : null;

    const optimisticMsg = {
      id: `temp-${clientMsgId}`,
      conversation_id: activeConvId,
      client_msg_id: clientMsgId,
      sender: {
        id: user?.id,
        username: user?.username,
        display_name: user?.profile?.display_name || user?.username,
        avatar: user?.profile?.avatar || '',
      },
      message_type: trimmed ? 'text' : attachmentsSnapshot[0]?.attachment_kind || 'file',
      content: trimmed,
      reply_to: replySnapshot,
      attachments: attachmentsSnapshot,
      reactions: [],
      is_edited: false,
      is_deleted: false,
      delivery_status: 'sent',
      localStatus: 'sending',
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setInputText('');
    setPendingAttachments([]);
    setReplyTarget(null);
    setEmojiPickerOpen(false);
    scrollToBottom(true);

    await dispatchMessage({
      convId: activeConvId,
      content: trimmed,
      replyToId: replySnapshot?.id || null,
      attachmentIds,
      attachmentsSnapshot,
      clientMsgId,
    });
  };

  const handleRetryMessage = async (failedMsg) => {
    if (!failedMsg.retryPayload) return;
    setMessages((prev) =>
      prev.map((m) =>
        m.client_msg_id === failedMsg.client_msg_id ? { ...m, localStatus: 'sending' } : m
      )
    );
    await dispatchMessage(failedMsg.retryPayload);
  };

  const handleReact = async (messageId, emoji) => {
    try {
      const res = await api.post(`/messaging/messages/${messageId}/react/`, { emoji });
      if (res.data?.message) {
        setMessages((prev) => prev.map((m) => (m.id === messageId ? res.data.message : m)));
      }
    } catch {
      // Ignore transient failure
    }
  };

  const handleDeleteMessage = async (msg) => {
    try {
      const res = await api.delete(`/messaging/messages/${msg.id}/`);
      setMessages((prev) => prev.map((m) => (m.id === msg.id ? res.data : m)));
    } catch {
      setUploadError('You do not have permission to delete this message.');
    }
  };

  const handleStartDirect = async (targetUser) => {
    const res = await api.post('/messaging/conversations/direct/', { user_id: targetUser.id });
    const conv = res.data?.conversation;
    if (conv) {
      setFilterMode('all');
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conv.id);
        return exists ? prev.map((c) => (c.id === conv.id ? conv : c)) : [conv, ...prev];
      });
      setActiveConvId(conv.id);
      setMobileView('chat');
      setSearchParams({ c: String(conv.id) }, { replace: true });
    }
  };

  const handleCreateGroup = async (groupPayload) => {
    const res = await api.post('/messaging/conversations/group/', groupPayload);
    const conv = res.data?.conversation;
    if (conv) {
      setFilterMode('all');
      setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
      setActiveConvId(conv.id);
      setMobileView('chat');
      setSearchParams({ c: String(conv.id) }, { replace: true });
    }
  };

  const handleTogglePref = async (field, value) => {
    if (!activeConversation) return;
    setChatMenuOpen(false);
    try {
      const res = await api.post(`/messaging/conversations/${activeConversation.id}/preferences/`, {
        [field]: value,
      });
      const updated = res.data;
      setConversations((prev) => {
        if (field === 'is_archived') {
          if (filterMode === 'archived' && !value) return prev.filter((c) => c.id !== updated.id);
          if (filterMode !== 'archived' && value) return prev.filter((c) => c.id !== updated.id);
        }
        return prev.map((c) => (c.id === updated.id ? updated : c));
      });
      if (field === 'is_archived' && value && activeConvId === updated.id) {
        setActiveConvId(null);
        setMessages([]);
        setMobileView('list');
      }
      refreshUnreadSummary();
    } catch {
      setUploadError('Could not update conversation preference.');
    }
  };

  const handleToggleBlock = async () => {
    const peer = activeConversation?.other_user;
    if (!peer?.username) return;
    setChatMenuOpen(false);
    try {
      await api.post(`/moderation/block/${peer.username}/`);
      await fetchConversations(filterMode);
    } catch {
      setUploadError('Could not update block status.');
    }
  };

  const handleDeleteChat = async () => {
    if (!activeConversation) return;
    const targetId = activeConversation.id;
    setDeletingChat(true);
    try {
      await api.delete(`/messaging/conversations/${targetId}/`);
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
      setActiveConvId(null);
      setMessages([]);
      setMobileView('list');
      setDeleteChatModalOpen(false);
      refreshUnreadSummary();
    } catch {
      setUploadError('Could not delete conversation.');
    } finally {
      setDeletingChat(false);
    }
  };

  // Filtered conversations in sidebar
  const visibleConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    return conversations.filter((c) => {
      if (filterMode === 'unread' && c.unread_count <= 0) return false;
      if (filterMode === 'groups' && c.conversation_type !== 'group') return false;
      if (!q) return true;
      return (
        (c.title || '').toLowerCase().includes(q) ||
        (c.last_message_preview || '').toLowerCase().includes(q) ||
        (c.other_user?.username || '').toLowerCase().includes(q) ||
        (c.other_user?.department || '').toLowerCase().includes(q)
      );
    });
  }, [conversations, filterMode, convSearch]);

  // Active typing indicator string
  const activeTypers = useMemo(() => {
    if (!activeConvId || !typingMap[activeConvId]) return [];
    return Object.values(typingMap[activeConvId]);
  }, [activeConvId, typingMap]);

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 240);
    if (el.scrollTop < 60 && hasMore && !loadingOlder) {
      loadOlderMessages();
    }
  };

  const isGroup = activeConversation?.conversation_type === 'group';
  const peer = activeConversation?.other_user;
  const canAdminDelete =
    isGroup && ['owner', 'admin'].includes(activeConversation?.my_membership?.role || 'member');

  return (
    <div className="min-h-[100dvh] bg-transparent text-slate-800 pb-0 sm:pb-6">
      <Header />

      <main className="max-w-[1440px] mx-auto px-0 sm:px-6 lg:px-8 py-0 sm:py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          {/* Two-Panel Messenger Shell */}
          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 bg-white rounded-none sm:rounded-3xl border-0 sm:border sm:border-slate-100 shadow-[0_4px_24px_rgba(15,23,42,0.04)] overflow-hidden flex h-[calc(100dvh-4rem)] sm:h-[calc(100dvh-7.5rem)] md:h-[calc(100vh-118px)] md:min-h-[520px] md:max-h-[820px]">
            {/* LEFT PANEL: Conversations Sidebar */}
            <section
              className={`w-full md:w-80 lg:w-[340px] shrink-0 border-r border-slate-100 flex-col bg-slate-50/40 ${
                mobileView === 'chat' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* Sidebar Top Bar */}
              <div className="p-4 border-b border-slate-100 bg-white space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
                      <MessageSquare className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h1 className="text-base font-extrabold text-slate-900 tracking-tight truncate">
                        Messages
                      </h1>
                      <div className="flex items-center gap-1 text-[10px] font-semibold">
                        {wsStatus === 'connected' ? (
                          <span className="text-emerald-600 inline-flex items-center gap-1">
                            <Wifi className="w-2.5 h-2.5" /> Live
                          </span>
                        ) : wsStatus === 'reconnecting' || wsStatus === 'connecting' ? (
                          <span className="text-amber-600 inline-flex items-center gap-1">
                            <RefreshCw className="w-2.5 h-2.5 animate-spin" /> Reconnecting...
                          </span>
                        ) : (
                          <span className="text-slate-400 inline-flex items-center gap-1">
                            <WifiOff className="w-2.5 h-2.5" /> Offline
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setNewChatOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
                    title="New message or group chat"
                  >
                    <MessageSquarePlus className="w-3.5 h-3.5" />
                    <span>New</span>
                  </button>
                </div>

                {/* Search Box */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={convSearch}
                    onChange={(e) => setConvSearch(e.target.value)}
                    placeholder="Search chats, peers, depts..."
                    className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200/80 focus:outline-none focus:border-[#ee6963] focus:bg-white transition-all"
                  />
                  {convSearch && (
                    <button
                      type="button"
                      onClick={() => setConvSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter Pills */}
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all', label: 'All' },
                    { id: 'unread', label: 'Unread' },
                    { id: 'groups', label: 'Groups' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                        filterMode === tab.id
                          ? 'bg-[#ee6963] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conversation List */}
              <div className="flex-1 overflow-y-auto divide-y divide-slate-100/70">
                {convLoading ? (
                  <div className="p-3 space-y-2.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="flex items-center gap-3 p-2.5 rounded-2xl bg-white animate-pulse">
                        <div className="w-11 h-11 rounded-full bg-slate-100 shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-3 bg-slate-100 rounded w-2/3" />
                          <div className="h-2.5 bg-slate-100 rounded w-4/5" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : convError ? (
                  <div className="p-6 text-center space-y-2">
                    <p className="text-xs text-rose-600 font-medium">{convError}</p>
                    <button
                      type="button"
                      onClick={() => fetchConversations(filterMode)}
                      className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : visibleConversations.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-rose-50 text-[#ee6963] flex items-center justify-center mx-auto">
                      <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">
                        {filterMode === 'unread'
                          ? 'All caught up!'
                          : filterMode === 'archived'
                          ? 'No archived chats'
                          : filterMode === 'groups'
                          ? 'No group chats yet'
                          : 'No conversations yet'}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Start a direct message or group chat with fellow GBU students and faculty.
                      </p>
                    </div>
                    {filterMode === 'all' && (
                      <button
                        type="button"
                        onClick={() => setNewChatOpen(true)}
                        className="px-4 py-2 rounded-xl bg-[#ee6963] text-white text-xs font-bold shadow-xs cursor-pointer"
                      >
                        Start a Conversation
                      </button>
                    )}
                  </div>
                ) : (
                  visibleConversations.map((c) => {
                    const isActive = c.id === activeConvId;
                    const avatarUrl =
                      resolveMediaUrl(c.avatar) ||
                      (c.conversation_type === 'group'
                        ? `https://api.dicebear.com/7.x/identicon/svg?seed=group-${c.id}`
                        : `https://api.dicebear.com/7.x/avataaars/svg?seed=${c.other_user?.username || c.id}`);
                    const typers = typingMap[c.id] ? Object.values(typingMap[c.id]) : [];
                    const lastIsMine = c.last_message_sender_id === user?.id;

                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveConvId(c.id);
                          setMobileView('chat');
                          setSearchParams({ c: String(c.id) }, { replace: true });
                        }}
                        className={`w-full text-left px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-rose-50/80 border-l-3 border-l-[#ee6963]'
                            : 'hover:bg-white/90'
                        }`}
                      >
                        <div className="relative shrink-0">
                          <img
                            src={avatarUrl}
                            alt={c.title}
                            className="w-11 h-11 rounded-full object-cover bg-slate-100 ring-1 ring-slate-200/70"
                          />
                          {c.conversation_type === 'direct' && c.other_user?.is_online && (
                            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full ring-2 ring-white" />
                          )}
                          {c.conversation_type === 'group' && (
                            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-slate-800 text-white rounded-full flex items-center justify-center ring-2 ring-white">
                              <Users className="w-2.5 h-2.5" />
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                              <span className="truncate">{c.title}</span>
                              {c.conversation_type === 'direct' && c.other_user?.is_verified && (
                                <CheckCircle2 className="w-3 h-3 text-blue-500 shrink-0" />
                              )}
                            </span>
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatConversationTime(c.last_message_at || c.updated_at)}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1">
                            <div className="text-[11px] truncate flex items-center gap-1 min-w-0">
                              {typers.length > 0 ? (
                                <span className="text-[#ee6963] font-semibold italic truncate">
                                  {c.conversation_type === 'group' ? `${typers[0]} is typing...` : 'typing...'}
                                </span>
                              ) : (
                                <>
                                  {lastIsMine && c.last_message_delivery_status && (
                                    <span className="shrink-0">
                                      {c.last_message_delivery_status === 'read' ? (
                                        <CheckCheck className="w-3 h-3 text-sky-500" />
                                      ) : c.last_message_delivery_status === 'delivered' ? (
                                        <CheckCheck className="w-3 h-3 text-slate-400" />
                                      ) : (
                                        <Check className="w-3 h-3 text-slate-400" />
                                      )}
                                    </span>
                                  )}
                                  <span
                                    className={`truncate ${
                                      c.unread_count > 0 ? 'font-bold text-slate-800' : 'text-slate-500'
                                    }`}
                                  >
                                    {c.last_message_preview || 'No messages yet'}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {c.my_membership?.is_muted && (
                                <BellOff className="w-3 h-3 text-slate-400" />
                              )}
                              <AnimatePresence mode="popLayout">
                                {c.unread_count > 0 && (
                                  <motion.span
                                    initial={{ scale: 0.6, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.6, opacity: 0 }}
                                    transition={SPRING_SNAPPY}
                                    className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#ee6963] text-white text-[10px] font-bold flex items-center justify-center"
                                  >
                                    <AnimatedCounter value={c.unread_count > 99 ? '99+' : c.unread_count} />
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            {/* RIGHT PANEL: Active Chat Window */}
            <section
              className={`flex-1 flex-col bg-white min-w-0 ${
                mobileView === 'list' ? 'hidden md:flex' : 'flex'
              }`}
            >
              {!activeConversation ? (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/30">
                  <div className="w-16 h-16 rounded-3xl bg-rose-50 text-[#ee6963] flex items-center justify-center mb-4 shadow-xs">
                    <MessageSquare className="w-8 h-8" />
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">GBUverse Campus Messenger</h2>
                  <p className="text-xs text-slate-500 max-w-sm mt-1.5 leading-relaxed">
                    Select a conversation from the left or start a new direct or group chat with verified GBU students and faculty.
                  </p>
                  <button
                    type="button"
                    onClick={() => setNewChatOpen(true)}
                    className="mt-5 px-5 py-2.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <MessageSquarePlus className="w-4 h-4" /> New Message
                  </button>
                </div>
              ) : (
                <>
                  {/* Chat Header */}
                  <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-white shrink-0">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedMsgId(null);
                          setMobileView('list');
                        }}
                        className="md:hidden p-1.5 -ml-1 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer shrink-0"
                        title="Back to chats"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>

                      <div
                        onClick={() => {
                          if (isGroup) setGroupInfoOpen(true);
                        }}
                        className={`flex items-center gap-2.5 sm:gap-3 min-w-0 ${isGroup ? 'cursor-pointer' : ''}`}
                      >
                        <div className="relative shrink-0">
                          <img
                            src={
                              resolveMediaUrl(activeConversation.avatar) ||
                              (isGroup
                                ? `https://api.dicebear.com/7.x/identicon/svg?seed=group-${activeConversation.id}`
                                : `https://api.dicebear.com/7.x/avataaars/svg?seed=${peer?.username || 'user'}`)
                            }
                            alt={activeConversation.title}
                            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover bg-slate-100 ring-1 ring-slate-200"
                          />
                          {!isGroup && peer?.is_online && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-white" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            {isGroup ? (
                              <h2 className="text-sm font-bold text-slate-900 truncate">
                                {activeConversation.title}
                              </h2>
                            ) : (
                              <Link
                                to={`/profile/${peer?.username}`}
                                className="text-sm font-bold text-slate-900 hover:text-[#ee6963] truncate transition-colors"
                              >
                                {activeConversation.title}
                              </Link>
                            )}
                            {!isGroup && peer?.is_verified && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            )}
                          </div>

                          <p className="text-[11px] truncate">
                            {activeTypers.length > 0 ? (
                              <span className="text-[#ee6963] font-semibold">
                                {isGroup ? `${activeTypers.join(', ')} typing...` : 'typing...'}
                              </span>
                            ) : activeConversation.is_blocked ? (
                              <span className="text-rose-500 font-medium">Blocked conversation</span>
                            ) : isGroup ? (
                              <span className="text-slate-400">
                                {activeConversation.members_count} members • Click for group info
                              </span>
                            ) : peer?.is_online ? (
                              <span className="text-emerald-600 font-semibold">
                                Active now{peer?.department ? ` • ${peer.department}` : ''}
                              </span>
                            ) : (
                              <span className="text-slate-400">
                                {formatLastSeen(peer?.last_seen_at)}
                                {peer?.department ? ` • ${peer.department}` : ''}
                              </span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Header Action Controls (Only functional controls) */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInChatSearchOpen((prev) => !prev)}
                        className={`p-2 rounded-xl transition-colors cursor-pointer ${
                          inChatSearchOpen
                            ? 'bg-rose-50 text-[#ee6963]'
                            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                        }`}
                        title="Search in conversation"
                      >
                        <Search className="w-4 h-4" />
                      </button>

                      {isGroup && (
                        <button
                          type="button"
                          onClick={() => setGroupInfoOpen(true)}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                          title="Group info & members"
                        >
                          <Users className="w-4 h-4" />
                        </button>
                      )}

                      <div ref={chatMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setChatMenuOpen((prev) => !prev)}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-800 transition-colors cursor-pointer"
                          title="Conversation options"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        <AnimatePresence>
                          {chatMenuOpen && (
                            <motion.div
                              variants={dropdownVariants}
                              initial="initial"
                              animate="animate"
                              exit="exit"
                              className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-slate-100 py-1.5 z-50 text-xs origin-top-right"
                            >
                            {!isGroup && peer?.username && (
                              <Link
                                to={`/profile/${peer.username}`}
                                onClick={() => setChatMenuOpen(false)}
                                className="px-3.5 py-2 text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> View Student Profile
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                handleTogglePref('is_muted', !activeConversation.my_membership?.is_muted)
                              }
                              className="w-full px-3.5 py-2 text-left text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                            >
                              {activeConversation.my_membership?.is_muted ? (
                                <>
                                  <Bell className="w-3.5 h-3.5 text-emerald-600" /> Unmute Notifications
                                </>
                              ) : (
                                <>
                                  <BellOff className="w-3.5 h-3.5 text-slate-400" /> Mute Notifications
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setChatMenuOpen(false);
                                setDeleteChatModalOpen(true);
                              }}
                              className="w-full px-3.5 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Delete Chat
                            </button>
                            {!isGroup && peer && (
                              <>
                                <button
                                  type="button"
                                  onClick={handleToggleBlock}
                                  className="w-full px-3.5 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <ShieldBan className="w-3.5 h-3.5" />
                                  {activeConversation.is_blocked_by_me ? 'Unblock User' : 'Block User'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setChatMenuOpen(false);
                                    setReportTarget({
                                      contentType: 'user',
                                      targetId: peer.id,
                                      label: peer.display_name || peer.username,
                                    });
                                  }}
                                  className="w-full px-3.5 py-2 text-left text-amber-600 hover:bg-amber-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <Flag className="w-3.5 h-3.5" /> Report User
                                </button>
                              </>
                            )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  </div>

                  {/* Collapsible In-Conversation Search Bar */}
                  {inChatSearchOpen && (
                    <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 space-y-2 shrink-0">
                      <div className="relative flex items-center gap-2">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3" />
                        <input
                          type="text"
                          autoFocus
                          value={inChatQuery}
                          onChange={(e) => setInChatQuery(e.target.value)}
                          placeholder="Search messages in this conversation..."
                          className="w-full pl-9 pr-8 py-1.5 text-xs bg-white rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setInChatSearchOpen(false);
                            setInChatQuery('');
                          }}
                          className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {inChatQuery.trim() && (
                        <div className="max-h-32 overflow-y-auto space-y-1">
                          {inChatResults.length === 0 ? (
                            <p className="text-[11px] text-slate-400 px-1">No matching messages found.</p>
                          ) : (
                            inChatResults.map((r) => (
                              <button
                                key={r.id}
                                type="button"
                                onClick={() => jumpToMessage(r.id)}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50/70 border border-slate-100 text-[11px] flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="truncate">
                                  <strong className="text-slate-800">{r.sender?.display_name}: </strong>
                                  <span className="text-slate-600">{r.content}</span>
                                </span>
                                <span className="text-[10px] text-slate-400 shrink-0">
                                  {formatConversationTime(r.created_at)}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Messages Stream */}
                  <motion.div
                    key={activeConvId}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                    ref={messagesContainerRef}
                    onScroll={handleMessagesScroll}
                    onClick={() => setSelectedMsgId(null)}
                    className="flex-1 overflow-y-auto px-3 sm:px-5 py-3 sm:py-4 space-y-2 bg-slate-50/40 relative"
                  >
                    {hasMore && (
                      <div className="flex justify-center pb-2">
                        <button
                          type="button"
                          disabled={loadingOlder}
                          onClick={loadOlderMessages}
                          className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 shadow-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {loadingOlder ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ChevronUp className="w-3 h-3" />
                          )}
                          Load older messages
                        </button>
                      </div>
                    )}

                    {msgLoading ? (
                      <div className="space-y-4 py-4">
                        {[1, 2, 3, 4].map((i) => (
                          <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                            <div className={`h-12 rounded-2xl animate-pulse ${i % 2 === 0 ? 'w-56 bg-rose-100/70' : 'w-64 bg-white border border-slate-100'}`} />
                          </div>
                        ))}
                      </div>
                    ) : msgError ? (
                      <div className="py-12 text-center space-y-2">
                        <p className="text-xs text-rose-600 font-medium">{msgError}</p>
                        <button
                          type="button"
                          onClick={() => loadInitialMessages(activeConvId)}
                          className="px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="py-16 text-center space-y-2">
                        <p className="text-xs font-bold text-slate-600">Say hello to {activeConversation.title}!</p>
                        <p className="text-[11px] text-slate-400">
                          Messages are stored securely on GBUverse campus servers.
                        </p>
                      </div>
                    ) : (
                      messages.map((m, idx) => {
                        const prev = idx > 0 ? messages[idx - 1] : null;
                        const next = idx < messages.length - 1 ? messages[idx + 1] : null;
                        const dateLabel = formatDateSeparator(m.created_at);
                        const prevDateLabel = prev ? formatDateSeparator(prev.created_at) : null;
                        const showDateDivider = dateLabel && dateLabel !== prevDateLabel;

                        const isMine = m.sender?.id === user?.id;
                        const samePrevSender = prev && prev.message_type !== 'system' && prev.sender?.id === m.sender?.id && !showDateDivider;
                        const sameNextSender = next && next.message_type !== 'system' && next.sender?.id === m.sender?.id;

                        return (
                          <React.Fragment key={m.id || m.client_msg_id}>
                            {showDateDivider && (
                              <div className="flex justify-center my-3">
                                <span className="px-3 py-1 rounded-full bg-white border border-slate-200/70 text-[10px] font-bold text-slate-500 shadow-2xs">
                                  {dateLabel}
                                </span>
                              </div>
                            )}

                            <MessageBubble
                              message={m}
                              isMine={isMine}
                              isGroup={isGroup}
                              canAdminDelete={canAdminDelete}
                              showAvatar={!isMine && !sameNextSender}
                              showSenderName={!isMine && !samePrevSender}
                              highlight={highlightedMsgId === m.id}
                              isMobileSelected={selectedMsgId === m.id}
                              onToggleMobileSelect={(id) =>
                                setSelectedMsgId((prev) => (prev === id ? null : id))
                              }
                              onReply={(msg) => {
                                setEditingMessage(null);
                                setReplyTarget(msg);
                                composerInputRef.current?.focus();
                              }}
                              onEdit={(msg) => {
                                setReplyTarget(null);
                                setEditingMessage(msg);
                                setInputText(msg.content || '');
                                composerInputRef.current?.focus();
                              }}
                              onDelete={handleDeleteMessage}
                              onReact={handleReact}
                              onRetry={handleRetryMessage}
                              onReport={(msg) =>
                                setReportTarget({
                                  contentType: 'message',
                                  targetId: msg.id,
                                  label: `message from ${msg.sender?.display_name || 'user'}`,
                                })
                              }
                              onJumpToMessage={jumpToMessage}
                              onPreviewImage={(url, name) => setImagePreview({ url, name })}
                            />
                          </React.Fragment>
                        );
                      })
                    )}

                    {/* Typing Indicator Bubble */}
                    <AnimatePresence>
                      {activeTypers.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.16, ease: EASE_OUT_EXPO }}
                          className="flex items-center gap-2 pt-1"
                        >
                          <div className="px-3.5 py-2 rounded-2xl rounded-bl-md bg-white border border-slate-100 shadow-xs inline-flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '0ms' }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }} />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <div ref={messagesEndRef} />
                  </motion.div>

                  {/* Scroll-to-bottom button */}
                  {showScrollBottom && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => scrollToBottom(true)}
                        className="absolute right-5 bottom-3 w-9 h-9 rounded-full bg-white border border-slate-200 shadow-lg flex items-center justify-center text-slate-600 hover:text-[#ee6963] cursor-pointer z-20"
                        title="Scroll to latest"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {/* Fixed Bottom Composer, Mutual-Follow Gate, or Blocked Banner */}
                  {activeConversation.is_blocked ? (
                    <div className="p-4 border-t border-slate-100 bg-rose-50/70 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-2 text-xs text-rose-700 font-medium">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>
                          {activeConversation.is_blocked_by_me
                            ? 'You blocked this user. Unblock them to resume messaging.'
                            : 'You cannot send messages to this user.'}
                        </span>
                      </div>
                      {activeConversation.is_blocked_by_me && (
                        <button
                          type="button"
                          onClick={handleToggleBlock}
                          className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer shrink-0"
                        >
                          Unblock
                        </button>
                      )}
                    </div>
                  ) : activeConversation.can_send_messages === false ? (
                    <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                      <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
                        <ShieldAlert className="w-4 h-4 shrink-0 text-slate-400" />
                        <span>You can only message each other while following each other.</span>
                      </div>
                      {activeConversation.other_user?.username && (
                        <Link
                          to={`/profile/${activeConversation.other_user.username}`}
                          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 shrink-0"
                        >
                          View Profile
                        </Link>
                      )}
                    </div>
                  ) : (
                    <div className="border-t border-slate-100 bg-white p-2.5 sm:p-3.5 space-y-2 shrink-0">
                      {/* Reply / Edit Banner */}
                      {(replyTarget || editingMessage) && (
                        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border-l-3 border-l-[#ee6963] text-xs">
                          <div className="min-w-0">
                            <div className="font-bold text-[#ee6963]">
                              {editingMessage
                                ? 'Editing message'
                                : `Replying to ${replyTarget.sender?.display_name || replyTarget.sender?.username}`}
                            </div>
                            <div className="text-slate-500 truncate">
                              {editingMessage ? editingMessage.content : replyTarget.content || 'Attachment'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTarget(null);
                              setEditingMessage(null);
                              if (editingMessage) setInputText('');
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      {/* Pending Attachments Preview */}
                      {pendingAttachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {pendingAttachments.map((att) => (
                            <div
                              key={att.id}
                              className="relative flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs max-w-[200px]"
                            >
                              {att.attachment_kind === 'image' ? (
                                <img
                                  src={resolveMediaUrl(att.file_url)}
                                  alt={att.file_name}
                                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                                />
                              ) : (
                                <FileText className="w-4 h-4 text-[#ee6963] shrink-0" />
                              )}
                              <span className="truncate font-medium text-slate-700">{att.file_name}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAttachments((prev) => prev.filter((a) => a.id !== att.id))
                                }
                                className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {uploadError && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
                          <span>{uploadError}</span>
                          <button type="button" onClick={() => setUploadError('')} className="cursor-pointer">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {/* Input Row */}
                      <form onSubmit={handleSubmitComposer} className="flex items-end gap-1.5 sm:gap-2">
                        <div ref={emojiContainerRef} className="relative flex items-center gap-0.5 sm:gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEmojiPickerOpen((prev) => !prev)}
                            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                            title="Insert emoji"
                          >
                            <Smile className="w-5 h-5" />
                          </button>
                          <AnimatePresence>
                            {emojiPickerOpen && (
                              <motion.div
                                variants={popoverUpVariants}
                                initial="initial"
                                animate="animate"
                                exit="exit"
                                className="absolute bottom-12 left-0 z-50 origin-bottom-left"
                              >
                                <EmojiPickerPopover
                                  onSelect={(emoji) => {
                                    setInputText((prev) => prev + emoji);
                                    composerInputRef.current?.focus();
                                  }}
                                />
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {!editingMessage && (
                            <>
                              <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,.doc,.docx,.ppt,.pptx,.xlsx,.csv,.txt,.zip"
                                onChange={handleFileSelect}
                                className="hidden"
                              />
                              <button
                                type="button"
                                disabled={uploadingFiles}
                                onClick={() => fileInputRef.current?.click()}
                                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                                title="Attach image or document"
                              >
                                {uploadingFiles ? (
                                  <Loader2 className="w-5 h-5 animate-spin text-[#ee6963]" />
                                ) : (
                                  <Paperclip className="w-5 h-5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>

                        <textarea
                          ref={composerInputRef}
                          rows={1}
                          value={inputText}
                          onChange={handleComposerChange}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSubmitComposer();
                            }
                          }}
                          placeholder={`Message ${activeConversation.title}...`}
                          className="min-w-0 flex-1 px-3.5 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-[13px] bg-slate-50 rounded-2xl border border-slate-200 focus:outline-none focus:border-[#ee6963] focus:bg-white transition-all resize-none max-h-32"
                        />

                        <button
                          type="submit"
                          disabled={
                            uploadingFiles || (!inputText.trim() && pendingAttachments.length === 0)
                          }
                          className="p-2.5 bg-[#ee6963] hover:bg-[#db4d46] disabled:opacity-40 text-white rounded-2xl shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
                          title={editingMessage ? 'Save edit' : 'Send message'}
                        >
                          {editingMessage ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                        </button>
                      </form>
                    </div>
                  )}
                </>
              )}
            </section>
          </PageReveal>
        </div>
      </main>

      <NewChatModal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onStartDirect={handleStartDirect}
        onCreateGroup={handleCreateGroup}
      />

      <GroupInfoDrawer
        isOpen={groupInfoOpen}
        onClose={() => setGroupInfoOpen(false)}
        conversation={activeConversation}
        currentUserId={user?.id}
        onConversationUpdated={(updated) => {
          setConversations((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        }}
        onLeaveGroup={(cid) => {
          setConversations((prev) => prev.filter((c) => c.id !== cid));
          if (activeConvId === cid) {
            setActiveConvId(null);
            setMessages([]);
            setMobileView('list');
          }
          refreshUnreadSummary();
        }}
      />

      <ReportModal target={reportTarget} onClose={() => setReportTarget(null)} />

      {/* Delete Chat Confirmation Modal */}
      <MotionModal isOpen={deleteChatModalOpen} onClose={() => setDeleteChatModalOpen(false)} maxWidth="max-w-sm">
        <div className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Delete Chat?</h3>
            </div>
            <button
              type="button"
              onClick={() => setDeleteChatModalOpen(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            {activeConversation?.conversation_type === 'group' &&
            !activeConversation?.participants?.some((p) => p.user_id === user?.id && p.role === 'owner') ? (
              <>
                This will remove <strong className="text-slate-800">{activeConversation?.title}</strong> from your chat list and clear its message history on your account.
              </>
            ) : (
              <>
                This will permanently delete the chat with <strong className="text-slate-800">{activeConversation?.title}</strong> and all its messages for everyone.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setDeleteChatModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingChat}
              onClick={handleDeleteChat}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {deletingChat && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Delete Chat
            </button>
          </div>
        </div>
      </MotionModal>

      {/* Image Lightbox */}
      {imagePreview && (
        <div
          onClick={() => setImagePreview(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="relative max-w-3xl max-h-[90vh]">
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white text-slate-900 shadow-lg flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={imagePreview.url}
              alt={imagePreview.name}
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
