import React from 'react';

const EMOJI_GROUPS = [
  {
    label: 'Quick',
    emojis: ['👍', '❤️', '😂', '😮', '😢', '🔥', '👏', '🎉'],
  },
  {
    label: 'Campus & Study',
    emojis: ['🎓', '📚', '💻', '📝', '🚀', '⚡', '☕', '🤝'],
  },
  {
    label: 'Faces',
    emojis: ['😊', '😁', '😎', '🥳', '🤔', '😅', '🙏', '💯'],
  },
];

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export default function EmojiPickerPopover({ onSelect, compact = false }) {
  if (compact) {
    return (
      <div className="bg-white rounded-full shadow-xl border border-slate-200 px-2 py-1 flex items-center gap-1 z-40">
        {QUICK_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onSelect(emoji)}
            className="w-7 h-7 rounded-full hover:bg-slate-100 hover:scale-115 transition-transform flex items-center justify-center text-base cursor-pointer"
          >
            {emoji}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="w-64 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-2xl border border-slate-100 p-3 space-y-2.5 z-50">
      {EMOJI_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 px-1">
            {group.label}
          </div>
          <div className="grid grid-cols-8 gap-1">
            {group.emojis.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => onSelect(emoji)}
                className="w-7 h-7 rounded-lg hover:bg-rose-50 hover:scale-110 transition-all flex items-center justify-center text-base cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

