import React, { useState } from 'react';
import { Flag, X, Loader2, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import { MotionModal } from '../common/MotionPrimitives';

const REASONS = [
  { id: 'harassment', label: 'Harassment or Bullying' },
  { id: 'spam', label: 'Spam or Misleading Content' },
  { id: 'offensive', label: 'Hate Speech or Offensive Language' },
  { id: 'scam', label: 'Scam / Fraudulent Activity' },
  { id: 'other', label: 'Other University Policy Violation' },
];

export default function ReportModal({ target, onClose }) {
  const [reason, setReason] = useState('harassment');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/moderation/report/', {
        content_type: target.contentType,
        target_id: target.targetId,
        reason,
        details: details.trim(),
      });
      setSubmitted(true);
      setTimeout(() => onClose(), 1300);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionModal isOpen={Boolean(target)} onClose={onClose} maxWidth="max-w-sm">
      {target && (
      <div className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Flag className="w-4 h-4" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">Report {target.label}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {submitted ? (
          <div className="py-6 text-center space-y-2">
            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
            <p className="text-xs font-bold text-slate-800">Report Submitted</p>
            <p className="text-[11px] text-slate-500">University moderators have been notified.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#ee6963]"
              >
                {REASONS.map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">Details (optional)</label>
              <textarea
                rows="3"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Provide additional context for campus moderators..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
              />
            </div>
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer">
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-xs font-bold bg-[#ee6963] hover:bg-[#db4d46] text-white rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit Report
              </button>
            </div>
          </form>
        )}
      </div>
      )}
    </MotionModal>
  );
}

