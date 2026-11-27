import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Users,
  Search,
  CheckCircle2,
  UserCheck,
  Trash2,
  QrCode,
  Send,
  Download,
  RefreshCw,
} from 'lucide-react';
import { MotionModal } from '../common/MotionPrimitives';
import api from '../../services/api';

export default function ManageRegistrationsModal({
  isOpen,
  onClose,
  event,
  onEventUpdated,
  onToast,
}) {
  const [registrations, setRegistrations] = useState([]);
  const [stats, setStats] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState(null);

  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const fetchRegistrations = useCallback(async () => {
    if (!event?.id) return;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'all') params.set('status', statusFilter);
      const res = await api.get(`/events/${event.id}/registrations/?${params.toString()}`);
      setRegistrations(res.data?.registrations || []);
      setStats(res.data?.stats || null);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load participant registrations.');
    } finally {
      setLoading(false);
    }
  }, [event?.id, search, statusFilter]);

  useEffect(() => {
    if (isOpen) {
      fetchRegistrations();
      setVerifyFeedback(null);
    }
  }, [isOpen, fetchRegistrations]);

  const handleToggleCheckIn = async (reg) => {
    try {
      const res = await api.post(`/events/${event.id}/registrations/${reg.id}/check-in/`);
      const updated = res.data?.registration;
      if (updated) {
        setRegistrations((prev) => prev.map((r) => (r.id === reg.id ? updated : r)));
      }
      onToast?.(res.data?.message || 'Check-in status updated.');
      fetchRegistrations();
    } catch (err) {
      onToast?.(err.response?.data?.error || 'Failed to update check-in status.', 'error');
    }
  };

  const handleRemoveParticipant = async (reg) => {
    try {
      const res = await api.delete(`/events/${event.id}/registrations/${reg.id}/`);
      setRegistrations((prev) => prev.filter((r) => r.id !== reg.id));
      onToast?.(res.data?.message || 'Participant removed.');
      onEventUpdated?.({
        attendees_count: res.data?.attendees_count,
        spots_remaining: res.data?.spots_remaining,
      });
      fetchRegistrations();
    } catch (err) {
      onToast?.(err.response?.data?.error || 'Failed to remove participant.', 'error');
    }
  };

  const handleVerifyPass = async (e) => {
    e.preventDefault();
    if (!verifyCode.trim()) return;
    setVerifying(true);
    setVerifyFeedback(null);
    try {
      const res = await api.post(`/events/${event.id}/verify-pass/`, { code: verifyCode.trim() });
      setVerifyFeedback({ type: 'success', text: res.data?.message || 'Pass verified!' });
      setVerifyCode('');
      fetchRegistrations();
    } catch (err) {
      setVerifyFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Invalid ticket code or QR payload.',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleSendBroadcast = async (e) => {
    e.preventDefault();
    setSendingBroadcast(true);
    try {
      const res = await api.post(`/events/${event.id}/notify-attendees/`, {
        message: broadcastMsg.trim(),
      });
      onToast?.(res.data?.message || 'Notification sent to participants.');
      setBroadcastMsg('');
    } catch (err) {
      onToast?.(err.response?.data?.error || 'Could not send attendee notification.', 'error');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleExportCsv = () => {
    const header = ['Name', 'Username', 'Roll Number', 'Email', 'Department', 'Ticket Code', 'Status', 'Registered At'];
    const rows = registrations.map((r) => [
      r.display_name,
      r.username,
      r.roll_number || '',
      r.email || '',
      r.department || '',
      r.ticket_code,
      r.status,
      r.registered_at,
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${event.slug || 'event'}-registrations.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!event) return null;

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-3xl">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-bold text-base text-slate-900 truncate">
              Manage Registrations • {event.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Verify QR passes, track check-ins, and message registered attendees
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close registrations manager"
            className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Stats Strip */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-semibold text-slate-400">Pass Holders</div>
                <div className="text-lg font-extrabold text-slate-900">{stats.total_registrations}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
                <div className="text-[11px] font-semibold text-emerald-700">Checked In</div>
                <div className="text-lg font-extrabold text-emerald-700">{stats.checked_in_count}</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-semibold text-slate-400">Total Attending</div>
                <div className="text-lg font-extrabold text-slate-900">{stats.attendees_count}</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                <div className="text-[11px] font-semibold text-slate-400">Capacity Limit</div>
                <div className="text-lg font-extrabold text-slate-900">
                  {stats.max_spots ? stats.max_spots : 'Unlimited'}
                </div>
              </div>
            </div>
          )}

          {/* QR Pass Verify + Broadcast Tools */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <form
              onSubmit={handleVerifyPass}
              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2"
            >
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-[#ee6963]" /> Verify QR Pass / Ticket Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="GBU-7-XXXX or GBUVERSE-PASS|..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono focus:outline-none focus:border-[#ee6963]"
                />
                <button
                  type="submit"
                  disabled={verifying || !verifyCode.trim()}
                  className="px-3.5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {verifying ? '...' : 'Verify'}
                </button>
              </div>
              {verifyFeedback && (
                <p
                  className={`text-[11px] font-semibold ${
                    verifyFeedback.type === 'error' ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  {verifyFeedback.text}
                </p>
              )}
            </form>

            <form
              onSubmit={handleSendBroadcast}
              className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2"
            >
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Send className="w-3.5 h-3.5 text-indigo-500" /> Notify Registered Attendees
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="e.g. Doors open at 9:30 AM, bring ID card"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
                />
                <button
                  type="submit"
                  disabled={sendingBroadcast}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
                >
                  {sendingBroadcast ? '...' : 'Send'}
                </button>
              </div>
            </form>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, roll no, or ticket code..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="registered">Registered</option>
                <option value="checked_in">Checked In</option>
              </select>

              <button
                type="button"
                onClick={fetchRegistrations}
                title="Refresh list"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={registrations.length === 0}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> CSV
              </button>
            </div>
          </div>

          {/* List */}
          {error ? (
            <div className="p-6 text-center text-xs text-rose-600 font-semibold">{error}</div>
          ) : loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-2xl skeleton-shimmer" />
              ))}
            </div>
          ) : registrations.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-100">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-semibold text-slate-500">
                No matching registrations found for this event.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-100 overflow-hidden">
              {registrations.map((reg) => {
                const isCheckedIn = reg.status === 'checked_in';
                return (
                  <div
                    key={reg.id}
                    className="p-3 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={
                          reg.avatar ||
                          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80'
                        }
                        alt={reg.display_name}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 truncate">
                            {reg.display_name}
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            {reg.ticket_code}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {reg.roll_number ? `${reg.roll_number} • ` : ''}
                          {reg.department || reg.email}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleCheckIn(reg)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                          isCheckedIn
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {isCheckedIn ? (
                          <>
                            <UserCheck className="w-3.5 h-3.5" /> Checked In
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Check In
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveParticipant(reg)}
                        title="Remove participant"
                        aria-label={`Remove ${reg.display_name}`}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </MotionModal>
  );
}
