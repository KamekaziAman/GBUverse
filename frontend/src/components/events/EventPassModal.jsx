import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Calendar,
  MapPin,
  Clock,
  CheckCircle2,
  Download,
  Printer,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { MotionModal } from '../common/MotionPrimitives';
import { formatEventDate, formatEventTime, getCategoryMeta } from '../../utils/eventUtils';

export default function EventPassModal({ isOpen, onClose, event, user, profile }) {
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const registration = event?.my_registration;
  const ticketCode = registration?.ticket_code || '';
  const qrPayload = registration?.qr_payload || (ticketCode ? `GBUVERSE-PASS|${ticketCode}|${event?.id}` : '');

  useEffect(() => {
    let active = true;
    if (!isOpen || !qrPayload) {
      return undefined;
    }

    QRCode.toDataURL(qrPayload, {
      width: 240,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [isOpen, qrPayload]);

  if (!event || !registration) return null;

  const categoryMeta = getCategoryMeta(event.category);
  const attendeeName = profile?.display_name || user?.username || 'GBU Student';
  const rollNumber = profile?.roll_number || user?.roll_number || user?.username || '';
  const isCheckedIn = registration.status === 'checked_in';

  const handleCopyTicket = () => {
    if (!ticketCode || !navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(ticketCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${event.slug || 'event'}-pass-${ticketCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-md">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
        {/* Top Banner Header */}
        <div className="relative h-32 bg-slate-900 overflow-hidden">
          {event.banner_image && (
            <img
              src={event.banner_image}
              alt={event.title}
              className="w-full h-full object-cover opacity-75"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/50 to-slate-900/30" />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass modal"
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-black/55 hover:bg-black/80 text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <div className="flex items-center gap-2 mb-1">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${categoryMeta.badgeClass}`}>
                {categoryMeta.label}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 backdrop-blur-sm">
                Digital Entry Pass
              </span>
            </div>
            <h3 className="font-bold text-base leading-tight truncate">{event.title}</h3>
          </div>
        </div>

        {/* Ticket Body */}
        <div className="p-5 space-y-4">
          {/* Status + Attendee Info */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-dashed border-slate-200">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Pass Holder
              </div>
              <div className="text-sm font-bold text-slate-900 truncate">{attendeeName}</div>
              {rollNumber && (
                <div className="text-xs font-mono text-slate-500 mt-0.5">RN: {rollNumber}</div>
              )}
            </div>

            {isCheckedIn ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                <UserCheck className="w-3.5 h-3.5" /> Checked In
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
              </span>
            )}
          </div>

          {/* Event Schedule & Venue */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                <Calendar className="w-3 h-3 text-[#ee6963]" /> Date
              </div>
              <div className="font-semibold text-slate-800 mt-0.5">
                {formatEventDate(event.start_date)}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                <Clock className="w-3 h-3 text-indigo-500" /> Time
              </div>
              <div className="font-semibold text-slate-800 mt-0.5">
                {event.time_label || formatEventTime(event.start_date)}
              </div>
            </div>

            <div className="col-span-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 uppercase">
                <MapPin className="w-3 h-3 text-emerald-500" /> Venue
              </div>
              <div className="font-semibold text-slate-800 mt-0.5">{event.location}</div>
            </div>
          </div>

          {/* Real Scannable QR Code */}
          <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-100">
            <div className="p-2.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Pass ${ticketCode}`}
                  className="w-40 h-40 object-contain"
                />
              ) : (
                <div className="w-40 h-40 skeleton-shimmer rounded-xl" />
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyTicket}
              title="Click to copy ticket code"
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-mono font-bold text-slate-800 hover:border-[#ee6963] transition-colors cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5 text-[#ee6963]" />
              <span>{ticketCode}</span>
              {copiedCode && <span className="text-[10px] text-emerald-600 font-sans ml-1">Copied!</span>}
            </button>

            <p className="text-[11px] text-slate-400 text-center mt-1.5">
              Present this QR code at the venue entry desk for instant check-in.
            </p>
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleDownloadQr}
              disabled={!qrDataUrl}
              className="py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" /> Save QR PNG
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2.5 px-3 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <Printer className="w-3.5 h-3.5" /> Print Pass
            </button>
          </div>
        </div>
      </div>
    </MotionModal>
  );
}
