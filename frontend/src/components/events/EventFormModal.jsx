import React, { useState, useEffect } from 'react';
import { X, Calendar, Image as ImageIcon, Upload, Sparkles } from 'lucide-react';
import { MotionModal } from '../common/MotionPrimitives';
import api from '../../services/api';
import {
  EVENT_CATEGORIES,
  fromDateTimeLocalInput,
  toDateTimeLocalInput,
} from '../../utils/eventUtils';

const PRESET_BANNERS = [
  {
    label: 'Hackathon',
    url: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1000&auto=format&fit=crop&q=80',
  },
  {
    label: 'Workshop',
    url: 'https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=1000&auto=format&fit=crop&q=80',
  },
  {
    label: 'Cultural',
    url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1000&auto=format&fit=crop&q=80',
  },
  {
    label: 'Sports',
    url: 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&auto=format&fit=crop&q=80',
  },
  {
    label: 'Competition',
    url: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1000&auto=format&fit=crop&q=80',
  },
];

function buildInitialState(initialEvent) {
  if (!initialEvent) {
    const defaultStart = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    defaultStart.setMinutes(0, 0, 0);
    const defaultEnd = new Date(defaultStart.getTime() + 3 * 60 * 60 * 1000);
    return {
      title: '',
      category: 'hackathon',
      short_desc: '',
      description: '',
      banner_image: PRESET_BANNERS[0].url,
      start_date: toDateTimeLocalInput(defaultStart.toISOString()),
      end_date: toDateTimeLocalInput(defaultEnd.toISOString()),
      registration_deadline: '',
      location: '',
      organizer: '',
      contact_email: '',
      unlimitedSpots: false,
      max_spots: 200,
      registration_open: true,
      is_featured_campus: true,
      tagsText: '',
      highlightsText: '',
    };
  }

  return {
    title: initialEvent.title || '',
    category: initialEvent.category || 'hackathon',
    short_desc: initialEvent.short_desc || '',
    description: initialEvent.description || '',
    banner_image: initialEvent.banner_image || '',
    start_date: toDateTimeLocalInput(initialEvent.start_date),
    end_date: toDateTimeLocalInput(initialEvent.end_date),
    registration_deadline: toDateTimeLocalInput(initialEvent.registration_deadline),
    location: initialEvent.location || '',
    organizer: initialEvent.organizer || '',
    contact_email: initialEvent.contact_email || '',
    unlimitedSpots: !initialEvent.max_spots || initialEvent.max_spots <= 0,
    max_spots: initialEvent.max_spots || 200,
    registration_open: initialEvent.registration_open ?? true,
    is_featured_campus: initialEvent.is_featured_campus ?? true,
    tagsText: Array.isArray(initialEvent.tags) ? initialEvent.tags.join(', ') : '',
    highlightsText: Array.isArray(initialEvent.highlights) ? initialEvent.highlights.join('\n') : '',
  };
}

export default function EventFormModal({ isOpen, onClose, initialEvent = null, onSaved }) {
  const isEditing = Boolean(initialEvent);
  const [form, setForm] = useState(() => buildInitialState(initialEvent));
  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialState(initialEvent));
      setBannerFile(null);
      setBannerPreview('');
      setError('');
    }
  }, [isOpen, initialEvent]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Banner image must be 5 MB or smaller.');
      return;
    }
    setBannerFile(file);
    const reader = new FileReader();
    reader.onload = () => setBannerPreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.title.trim() || !form.short_desc.trim() || !form.description.trim() || !form.location.trim() || !form.organizer.trim() || !form.start_date) {
      setError('Please fill in all required event fields.');
      return;
    }

    const startIso = fromDateTimeLocalInput(form.start_date);
    const endIso = form.end_date ? fromDateTimeLocalInput(form.end_date) : null;
    const deadlineIso = form.registration_deadline ? fromDateTimeLocalInput(form.registration_deadline) : null;

    if (endIso && new Date(endIso) < new Date(startIso)) {
      setError('End date & time cannot be earlier than start date & time.');
      return;
    }

    const tags = form.tagsText
      .split(',')
      .map((t) => t.trim().replace(/^#/, ''))
      .filter(Boolean);
    const highlights = form.highlightsText
      .split('\n')
      .map((h) => h.trim())
      .filter(Boolean);

    setSubmitting(true);
    try {
      let response;
      if (bannerFile) {
        const fd = new FormData();
        fd.append('title', form.title.trim());
        fd.append('category', form.category);
        fd.append('short_desc', form.short_desc.trim());
        fd.append('description', form.description.trim());
        fd.append('start_date', startIso);
        if (endIso) fd.append('end_date', endIso);
        else fd.append('end_date', '');
        if (deadlineIso) fd.append('registration_deadline', deadlineIso);
        else fd.append('registration_deadline', '');
        fd.append('location', form.location.trim());
        fd.append('organizer', form.organizer.trim());
        fd.append('contact_email', form.contact_email.trim());
        fd.append('max_spots', form.unlimitedSpots ? '0' : String(Math.max(1, Number(form.max_spots) || 1)));
        fd.append('registration_open', String(form.registration_open));
        fd.append('is_featured_campus', String(form.is_featured_campus));
        fd.append('tags', JSON.stringify(tags));
        fd.append('highlights', JSON.stringify(highlights));
        fd.append('banner_file', bannerFile);

        const config = { headers: { 'Content-Type': 'multipart/form-data' } };
        response = isEditing
          ? await api.patch(`/events/${initialEvent.id}/`, fd, config)
          : await api.post('/events/', fd, config);
      } else {
        const payload = {
          title: form.title.trim(),
          category: form.category,
          short_desc: form.short_desc.trim(),
          description: form.description.trim(),
          banner_image: form.banner_image.trim(),
          start_date: startIso,
          end_date: endIso,
          registration_deadline: deadlineIso,
          location: form.location.trim(),
          organizer: form.organizer.trim(),
          contact_email: form.contact_email.trim(),
          max_spots: form.unlimitedSpots ? null : Math.max(1, Number(form.max_spots) || 1),
          registration_open: form.registration_open,
          is_featured_campus: form.is_featured_campus,
          tags,
          highlights,
        };
        response = isEditing
          ? await api.patch(`/events/${initialEvent.id}/`, payload)
          : await api.post('/events/', payload);
      }

      onSaved?.(response.data, isEditing);
      onClose();
    } catch (err) {
      const data = err.response?.data;
      const firstErr =
        data?.error ||
        data?.detail ||
        data?.max_spots?.[0] ||
        data?.end_date?.[0] ||
        data?.registration_deadline?.[0] ||
        data?.banner_image?.[0] ||
        'Could not save event. Please review your inputs.';
      setError(firstErr);
    } finally {
      setSubmitting(false);
    }
  };

  const activePreview = bannerPreview || form.banner_image;

  return (
    <MotionModal isOpen={isOpen} onClose={onClose} maxWidth="max-w-2xl">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#ee6963] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900">
                {isEditing ? 'Edit Campus Event' : 'Create Campus Event'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing ? 'Update event schedule, capacity, or details' : 'Publish an official event to GBUverse'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {/* Banner Preview + Presets */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">Event Banner</label>
            {activePreview && (
              <div className="relative h-36 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <img src={activePreview} alt="Banner preview" className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={form.banner_image}
                onChange={(e) => {
                  setBannerFile(null);
                  setBannerPreview('');
                  setForm((p) => ({ ...p, banner_image: e.target.value }));
                }}
                placeholder="Paste image URL (https://...)"
                className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
              <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                <ImageIcon className="w-3 h-3" /> Presets:
              </span>
              {PRESET_BANNERS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setBannerFile(null);
                    setBannerPreview('');
                    setForm((p) => ({ ...p, banner_image: preset.url }));
                  }}
                  className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-slate-600 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Event Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. GBU Robotics & AI Challenge 2026"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              >
                {EVENT_CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Organizer / Club *</label>
              <input
                type="text"
                required
                value={form.organizer}
                onChange={(e) => setForm((p) => ({ ...p, organizer: e.target.value }))}
                placeholder="e.g. IEEE GBU Student Branch"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Short Tagline *</label>
              <input
                type="text"
                required
                maxLength={250}
                value={form.short_desc}
                onChange={(e) => setForm((p) => ({ ...p, short_desc: e.target.value }))}
                placeholder="e.g. 24H Build • Mentorship • ₹1L Prize Pool"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Venue / Location *</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="e.g. SOICT Auditorium"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Contact Email (Optional)</label>
              <input
                type="email"
                value={form.contact_email}
                onChange={(e) => setForm((p) => ({ ...p, contact_email: e.target.value }))}
                placeholder="events@gbu.ac.in"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Start Date & Time (IST) *</label>
              <input
                type="datetime-local"
                required
                value={form.start_date}
                onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">End Date & Time (IST)</label>
              <input
                type="datetime-local"
                value={form.end_date}
                onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Registration Deadline</label>
              <input
                type="datetime-local"
                value={form.registration_deadline}
                onChange={(e) => setForm((p) => ({ ...p, registration_deadline: e.target.value }))}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Participant Limit</label>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.unlimitedSpots}
                    onChange={(e) => setForm((p) => ({ ...p, unlimitedSpots: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  Unlimited
                </label>
              </div>
              <input
                type="number"
                min={1}
                disabled={form.unlimitedSpots}
                value={form.unlimitedSpots ? '' : form.max_spots}
                onChange={(e) => setForm((p) => ({ ...p, max_spots: e.target.value }))}
                placeholder={form.unlimitedSpots ? 'Unlimited spots' : 'Max participants'}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963] disabled:opacity-50"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Description *</label>
              <textarea
                required
                rows={4}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe tracks, schedule, eligibility, and prizes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tags (comma-separated)</label>
              <input
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm((p) => ({ ...p, tagsText: e.target.value }))}
                placeholder="AI, Coding, Prizes"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Highlights (one per line)
              </label>
              <textarea
                rows={2}
                value={form.highlightsText}
                onChange={(e) => setForm((p) => ({ ...p, highlightsText: e.target.value }))}
                placeholder="Certificates for all participants&#10;Cash prizes for top 3 teams"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-[#ee6963]"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.registration_open}
                onChange={(e) => setForm((p) => ({ ...p, registration_open: e.target.checked }))}
                className="rounded border-slate-300"
              />
              Registrations Open
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_featured_campus}
                onChange={(e) => setForm((p) => ({ ...p, is_featured_campus: e.target.checked }))}
                className="rounded border-slate-300"
              />
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Feature on Home Dashboard
              </span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Event'}
            </button>
          </div>
        </form>
      </div>
    </MotionModal>
  );
}
