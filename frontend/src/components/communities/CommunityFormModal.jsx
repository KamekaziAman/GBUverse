import React, { useState, useEffect, useRef } from 'react';
import { X, Upload, Plus, Trash2, Lock, Globe, Loader2 } from 'lucide-react';
import api from '../../services/api';

const CATEGORIES = [
  { id: 'tech', label: 'Technology & Coding' },
  { id: 'academic', label: 'Academic & Departments' },
  { id: 'career', label: 'Placements & Internships' },
  { id: 'hostel', label: 'Hostel Life' },
  { id: 'gaming', label: 'Gaming & Esports' },
  { id: 'sports', label: 'Sports & Fitness' },
  { id: 'help', label: 'Lost & Found / Support' },
  { id: 'general', label: 'General Discussion' },
];

export default function CommunityFormModal({
  isOpen,
  onClose,
  onSaved,
  initialCommunity = null,
  onNotify,
}) {
  const isEdit = Boolean(initialCommunity?.id);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('tech');
  const [privacy, setPrivacy] = useState('public');
  const [tagsText, setTagsText] = useState('');
  const [rules, setRules] = useState(['']);
  const [profileImage, setProfileImage] = useState('');
  const [bannerImage, setBannerImage] = useState('');
  const [uploadingField, setUploadingField] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const profileInputRef = useRef(null);
  const bannerInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialCommunity) {
      setName(initialCommunity.name || '');
      setDescription(initialCommunity.description || '');
      setCategory(initialCommunity.category || 'tech');
      setPrivacy(initialCommunity.privacy || 'public');
      setTagsText(Array.isArray(initialCommunity.tags) ? initialCommunity.tags.join(', ') : '');
      setRules(
        Array.isArray(initialCommunity.rules) && initialCommunity.rules.length > 0
          ? initialCommunity.rules
          : ['']
      );
      setProfileImage(initialCommunity.profile_image || '');
      setBannerImage(initialCommunity.banner_image || '');
    } else {
      setName('');
      setDescription('');
      setCategory('tech');
      setPrivacy('public');
      setTagsText('');
      setRules(['Be respectful to fellow GBU students', 'Stay on topic and avoid spam']);
      setProfileImage('');
      setBannerImage('');
    }
  }, [isOpen, initialCommunity]);

  if (!isOpen) return null;

  const handleImageUpload = async (file, field) => {
    if (!file) return;
    setUploadingField(field);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('kind', 'image');
      const res = await api.post('/communities/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (field === 'profile') setProfileImage(res.data.url);
      else setBannerImage(res.data.url);
    } catch (err) {
      setError(err.response?.data?.error || 'Image upload failed. Use JPG/PNG/WebP under 5MB.');
    } finally {
      setUploadingField('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !description.trim()) {
      setError('Community name and description are required.');
      return;
    }

    setSubmitting(true);
    setError('');
    const payload = {
      name: name.trim(),
      description: description.trim(),
      category,
      privacy,
      profile_image: profileImage,
      banner_image: bannerImage,
      tags: tagsText
        .split(',')
        .map((t) => t.trim().replace(/^#/, ''))
        .filter(Boolean)
        .slice(0, 10),
      rules: rules.map((r) => r.trim()).filter(Boolean).slice(0, 15),
    };

    try {
      const res = isEdit
        ? await api.patch(`/communities/${initialCommunity.id}/`, payload)
        : await api.post('/communities/', payload);
      if (onSaved) onSaved(res.data, isEdit);
      if (onNotify) {
        onNotify(isEdit ? 'Community updated successfully.' : 'Community created successfully.', 'success');
      }
      onClose();
    } catch (err) {
      const data = err.response?.data;
      const msg =
        data?.error ||
        data?.name?.[0] ||
        data?.description?.[0] ||
        'Could not save community. Please check your inputs.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            {isEdit ? 'Edit Community Settings' : 'Create a Campus Community'}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Profile Image
              </label>
              <input
                ref={profileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'profile')}
              />
              <button
                type="button"
                onClick={() => profileInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl border border-dashed border-slate-300 hover:border-[#ee6963] text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {uploadingField === 'profile' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{profileImage ? 'Change Avatar' : 'Upload Avatar'}</span>
              </button>
              {profileImage && (
                <img src={profileImage} alt="Profile preview" className="mt-2 w-12 h-12 rounded-xl object-cover border border-slate-200" />
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Cover Banner
              </label>
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'banner')}
              />
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                className="w-full px-3 py-2 rounded-xl border border-dashed border-slate-300 hover:border-[#ee6963] text-xs font-semibold text-slate-600 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {uploadingField === 'banner' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{bannerImage ? 'Change Cover' : 'Upload Cover'}</span>
              </button>
              {bannerImage && (
                <img src={bannerImage} alt="Cover preview" className="mt-2 w-full h-12 rounded-xl object-cover border border-slate-200" />
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Community Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Competitive Coders GBU"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Privacy
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPrivacy('public')}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                    privacy === 'public'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" /> Public
                </button>
                <button
                  type="button"
                  onClick={() => setPrivacy('private')}
                  className={`px-2.5 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1 cursor-pointer ${
                    privacy === 'private'
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" /> Private
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Description *
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this community about?"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="e.g. DSA, CP, SOICT, Placements"
              className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Community Rules
              </label>
              <button
                type="button"
                onClick={() => setRules((prev) => [...prev, ''])}
                className="text-[11px] font-bold text-[#ee6963] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Rule
              </button>
            </div>
            <div className="space-y-2">
              {rules.map((rule, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={rule}
                    onChange={(e) => {
                      const next = [...rules];
                      next[idx] = e.target.value;
                      setRules(next);
                    }}
                    placeholder={`Rule #${idx + 1}`}
                    className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                  />
                  {rules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setRules((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(uploadingField)}
              className="px-5 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isEdit ? 'Save Changes' : 'Create Community'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

