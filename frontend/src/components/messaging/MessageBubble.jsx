import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCheck,
  Clock,
  Copy,
  Edit3,
  FileText,
  Reply,
  RotateCcw,
  SmilePlus,
  Trash2,
  Download,
  AlertCircle,
} from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { messageEnterVariants, popoverUpVariants } from '../../utils/motionPresets';
import EmojiPickerPopover from './EmojiPickerPopover';

function formatFileSize(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatMessageTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default function MessageBubble({
  message,
  isMine,
  isGroup,
  canAdminDelete,
  showAvatar,
  showSenderName,
  onReply,
  onReact,
  onEdit,
  onDelete,
  onRetry,
  onReport,
  onJumpToMessage,
  onPreviewImage,
  highlight,
  isMobileSelected,
  onToggleMobileSelect,
}) {
  const [reactOpen, setReactOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  if (message.message_type === 'system') {
    return (
      <div className="flex justify-center my-2">
        <span className="px-3 py-1 rounded-full bg-slate-100/90 text-slate-500 text-[11px] font-medium text-center max-w-md">
          {message.content}
        </span>
      </div>
    );
  }

  const handleCopy = () => {
    if (!message.content || message.is_deleted) return;
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const renderDeliveryIcon = () => {
    if (!isMine || message.is_deleted) return null;
    if (message.localStatus === 'sending') {
      return <Clock className="w-3 h-3 text-white/75" title="Sending..." />;
    }
    if (message.localStatus === 'failed') {
      return <AlertCircle className="w-3.5 h-3.5 text-amber-200" title="Failed to send" />;
    }
    if (message.delivery_status === 'read') {
      return <CheckCheck className="w-3.5 h-3.5 text-sky-200" title="Read" />;
    }
    if (message.delivery_status === 'delivered') {
      return <CheckCheck className="w-3.5 h-3.5 text-white/80" title="Delivered" />;
    }
    return <Check className="w-3.5 h-3.5 text-white/75" title="Sent" />;
  };

  const senderName = message.sender?.display_name || message.sender?.username || 'Campus Member';
  const senderAvatar =
    resolveMediaUrl(message.sender?.avatar) ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${message.sender?.username || 'user'}`;

  const canDelete = !message.is_deleted && !message.localStatus && (isMine || canAdminDelete);
  const canEdit = !message.is_deleted && !message.localStatus && isMine && Boolean(message.content);

  return (
    <motion.div
      id={`msg-${message.id}`}
      variants={messageEnterVariants}
      initial="initial"
      animate="animate"
      className={`group flex items-end gap-2 ${isMine ? 'justify-end' : 'justify-start'} ${
        highlight ? 'bg-amber-50/70 -mx-2 px-2 py-1 rounded-2xl transition-colors' : ''
      }`}
    >
      {/* Peer Avatar (in groups or when first of cluster) */}
      {!isMine && (
        <div className="w-7 shrink-0">
          {showAvatar ? (
            <img
              src={senderAvatar}
              alt={senderName}
              className="w-7 h-7 rounded-full object-cover bg-slate-100 ring-1 ring-slate-200"
            />
          ) : null}
        </div>
      )}

      <div className={`flex flex-col max-w-[85%] sm:max-w-[70%] ${isMine ? 'items-end' : 'items-start'}`}>
        {!isMine && isGroup && showSenderName && (
          <span className="text-[11px] font-semibold text-slate-500 ml-1 mb-0.5">
            {senderName}
          </span>
        )}

        <div className={`relative flex items-center gap-1.5 ${isMine ? 'flex-row-reverse' : 'flex-row'}`}>
          {/* Message Bubble */}
          <div
            onClick={(e) => {
              if (e.target.closest('a, button')) return;
              e.stopPropagation();
              onToggleMobileSelect?.(message.id);
            }}
            className={`relative px-3.5 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-xs transition-all cursor-pointer md:cursor-default ${
              message.is_deleted
                ? 'bg-slate-100 text-slate-400 italic border border-slate-200/70'
                : isMine
                ? 'bg-[#ee6963] text-white rounded-br-md'
                : 'bg-white text-slate-800 border border-slate-100 rounded-bl-md'
            } ${message.localStatus === 'failed' ? 'ring-2 ring-amber-400' : ''}`}
          >
            {/* Reply Preview */}
            {message.reply_to && !message.is_deleted && (
              <button
                type="button"
                onClick={() => onJumpToMessage?.(message.reply_to.id)}
                className={`w-full text-left mb-2 px-2.5 py-1.5 rounded-r-xl rounded-l-sm border-l-[3px] text-[11px] block cursor-pointer transition-colors ${
                  isMine
                    ? 'bg-black/15 border-white/85 text-white/95 hover:bg-black/20'
                    : 'bg-slate-50 border-[#ee6963] text-slate-600 hover:bg-slate-100'
                }`}
              >
                <div className="font-bold truncate">{message.reply_to.sender_name}</div>
                <div className="truncate opacity-85">{message.reply_to.content}</div>
              </button>
            )}

            {/* Attachments */}
            {!message.is_deleted && message.attachments && message.attachments.length > 0 && (
              <div className="space-y-2 mb-1.5">
                {message.attachments.map((att) => {
                  const fullUrl = resolveMediaUrl(att.file_url);
                  if (att.attachment_kind === 'image') {
                    return (
                      <button
                        key={att.id || att.file_name}
                        type="button"
                        onClick={() => onPreviewImage?.(fullUrl, att.file_name)}
                        className="block rounded-xl overflow-hidden max-w-[220px] sm:max-w-[260px] cursor-pointer focus:outline-none"
                      >
                        <img
                          src={fullUrl}
                          alt={att.file_name}
                          className="max-h-60 w-full object-cover rounded-xl hover:opacity-95 transition-opacity"
                        />
                      </button>
                    );
                  }
                  return (
                    <a
                      key={att.id || att.file_name}
                      href={fullUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={att.file_name}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                        isMine
                          ? 'bg-white/15 border-white/25 text-white hover:bg-white/20'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isMine ? 'bg-white/20' : 'bg-rose-50 text-[#ee6963]'}`}>
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold truncate">{att.file_name}</div>
                        <div className={`text-[10px] ${isMine ? 'text-white/75' : 'text-slate-400'}`}>
                          {formatFileSize(att.file_size)}
                        </div>
                      </div>
                      <Download className="w-4 h-4 shrink-0 opacity-80" />
                    </a>
                  );
                })}
              </div>
            )}

            {/* Message Text */}
            {(message.content || message.is_deleted) && (
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            )}

            {/* Footer: Edited + Timestamp + Delivery Ticks */}
            <div className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${isMine && !message.is_deleted ? 'text-white/80' : 'text-slate-400'}`}>
              {message.is_edited && !message.is_deleted && <span>edited</span>}
              <span>{formatMessageTime(message.created_at)}</span>
              {renderDeliveryIcon()}
            </div>
          </div>

          {/* Contextual Action Bar (Hover on desktop, tap bubble on phone) */}
          {!message.is_deleted && !message.localStatus && (
            <div
              onClick={(e) => e.stopPropagation()}
              className={`relative items-center gap-0.5 transition-opacity ${
                isMobileSelected || reactOpen
                  ? 'flex opacity-100'
                  : 'hidden md:flex md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100'
              }`}
            >
              <button
                type="button"
                onClick={() => setReactOpen((prev) => !prev)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="React"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onReply?.(message)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Reply"
              >
                <Reply className="w-3.5 h-3.5" />
              </button>

              {message.content && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                    copied
                      ? 'text-emerald-600 bg-emerald-50'
                      : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                  title={copied ? 'Copied!' : 'Copy text'}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              )}

              {canEdit && (
                <button
                  type="button"
                  onClick={() => onEdit?.(message)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                  title="Edit"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              )}

              {canDelete && (
                <button
                  type="button"
                  onClick={() => onDelete?.(message)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}

              <AnimatePresence>
                {reactOpen && (
                  <motion.div
                    variants={popoverUpVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className={`absolute bottom-9 ${isMine ? 'left-0' : 'right-0'} z-40`}
                  >
                    <EmojiPickerPopover
                      compact
                      onSelect={(emoji) => {
                        onReact?.(message.id, emoji);
                        setReactOpen(false);
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Failed retry bar */}
        {message.localStatus === 'failed' && (
          <button
            type="button"
            onClick={() => onRetry?.(message)}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Failed to send — Tap to retry
          </button>
        )}

        {/* Reactions Bar */}
        {!message.is_deleted && message.reactions && message.reactions.length > 0 && (
          <div className={`flex flex-wrap gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
            {message.reactions.map((r) => (
              <button
                key={r.emoji}
                type="button"
                onClick={() => onReact?.(message.id, r.emoji)}
                title={r.users?.map((u) => u.display_name).join(', ')}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                  r.reacted_by_me
                    ? 'bg-rose-50 border-[#ee6963]/50 text-[#ee6963]'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>{r.emoji}</span>
                <span>{r.count}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
}

