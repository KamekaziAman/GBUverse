import React, { useRef } from 'react';

/**
 * Responsive 6-digit numeric OTP input with automatic focus advance,
 * backspace navigation, and clipboard paste support.
 */
export default function OtpInput({ value, onChange, disabled = false, idPrefix = 'otp-input' }) {
  const inputRefs = useRef([]);

  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '');

  const focusIndex = (idx) => {
    const el = inputRefs.current[idx];
    if (el) el.focus();
  };

  const handleChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      onChange(next);
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6).split('');
      const next = [...digits];
      pasted.forEach((ch, offset) => {
        if (index + offset < 6) {
          next[index + offset] = ch;
        }
      });
      onChange(next);
      focusIndex(Math.min(index + pasted.length, 5));
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    onChange(next);

    if (index < 5) {
      focusIndex(index + 1);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      focusIndex(index - 1);
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusIndex(index - 1);
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      focusIndex(index + 1);
    }
  };

  const handlePaste = (e) => {
    const text = (e.clipboardData?.getData('text') || '').replace(/\D/g, '');
    if (!text) return;
    e.preventDefault();
    const pasted = text.slice(0, 6).split('');
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] || '');
    onChange(next);
    focusIndex(Math.min(pasted.length, 5));
  };

  return (
    <div className="flex justify-center gap-1.5 sm:gap-2.5" onPaste={handlePaste}>
      {digits.map((digit, idx) => (
        <input
          key={idx}
          id={`${idPrefix}-${idx}`}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={6}
          disabled={disabled}
          aria-label={`Verification digit ${idx + 1}`}
          value={digit}
          onChange={(e) => handleChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          className="w-10 h-11 sm:w-12 sm:h-13 text-center text-lg sm:text-xl font-bold font-mono rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/5 focus:outline-none transition-all text-slate-900 disabled:opacity-50"
        />
      ))}
    </div>
  );
}

