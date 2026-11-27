import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import { 
  Plus, Search, CheckCircle2, ImagePlus, Loader2,
  X, ShieldCheck, Check 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Card from '../components/marketplace/Card';
import { PageReveal, StaggerCard } from '../components/common/MotionPrimitives';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);

const prepareListingImage = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = (event) => {
      const rawDataUrl = event.target?.result;
      if (typeof rawDataUrl !== 'string') {
        reject(new Error('Invalid image file.'));
        return;
      }
      if (ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase()) && file.size <= 900 * 1024) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / img.width, maxDim / img.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });

const EMPTY_LISTING = {
  title: '',
  category: 'cycles',
  price: '',
  condition: 'good',
  description: '',
  location_on_campus: 'Sant Kabir Hostel',
  images: [],
};

export default function MarketplacePage() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [contactSuccess, setContactSuccess] = useState(false);
  const [contactMessage, setContactMessage] = useState('');
  const [contactSending, setContactSending] = useState(false);
  const [contactError, setContactError] = useState('');
  const [sentConvId, setSentConvId] = useState(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');
  const imageInputRef = useRef(null);

  const [newItem, setNewItem] = useState(EMPTY_LISTING);

  const categories = [
    { id: 'all', label: 'All Items' },
    { id: 'cycles', label: 'Cycles & Bikes' },
    { id: 'calculators', label: 'Scientific Calculators' },
    { id: 'books', label: 'Engineering Books' },
    { id: 'electronics', label: 'Electronics & Audio' },
    { id: 'furniture', label: 'Study Desks & Chairs' },
    { id: 'hostel', label: 'Hostel Essentials' },
  ];

  const fetchItems = async () => {
    try {
      const res = await api.get(`/marketplace/?category=${category}&search=${search}`);
      setItems(res.data);
    } catch (e) {
      setItems([
        {
          id: 1,
          title: 'Hero Sprint Pro 21-Speed Mountain Bike',
          category: 'cycles',
          price: '3600.00',
          condition: 'good',
          description: 'Dual disc brakes, front suspension, smooth Shimano gear shifting. Great for commuting between Sant Kabir hostel and SOICT academic block. Free cable lock included!',
          images: ['https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&auto=format&fit=crop&q=80'],
          location_on_campus: 'Sant Kabir Hostel / SOICT',
          seller_name: 'Amit Singh',
          seller_department: 'ECE',
          seller_year: '2nd Year',
          seller_avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
        },
        {
          id: 2,
          title: 'Casio fx-991EX Classwiz Scientific Calculator',
          category: 'calculators',
          price: '750.00',
          condition: 'like_new',
          description: 'Authentic natural textbook display scientific calculator. Used for one semester in Mathematics III. Works flawlessly with solar and battery.',
          images: ['https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=800&auto=format&fit=crop&q=80'],
          location_on_campus: 'Academic Block / Central Library',
          seller_name: 'Jane Cooper',
          seller_department: 'CSE',
          seller_year: '3rd Year',
          seller_avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        },
        {
          id: 3,
          title: 'Introduction to Algorithms (CLRS) 4th Edition',
          category: 'books',
          price: '850.00',
          condition: 'like_new',
          description: 'Essential standard textbook for CSE data structures and algorithms. Clean pages, no highlights, pristine hardcover condition.',
          images: ['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80'],
          location_on_campus: 'Rani Laxmi Bai Hostel / Central Library',
          seller_name: 'Kritika Verma',
          seller_department: 'CSE',
          seller_year: '3rd Year',
          seller_avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150&auto=format&fit=crop&q=80',
        },
        {
          id: 4,
          title: 'Wooden Hostel Study Desk with Bookshelf',
          category: 'furniture',
          price: '1200.00',
          condition: 'good',
          description: 'Solid wooden table with lower bookshelf and drawer. Perfect for hostel rooms. Available for pickup from Sant Kabir.',
          images: ['https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=800&auto=format&fit=crop&q=80'],
          location_on_campus: 'Sant Kabir Hostel',
          seller_name: 'Aditya Kumar',
          seller_department: 'CSE',
          seller_year: '2nd Year',
          seller_avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
        },
      ]);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [category, search]);

  const handleListingImageSelect = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;

    const remaining = 5 - newItem.images.length;
    if (remaining <= 0) {
      setCreateError('You can upload up to 5 photos per listing.');
      return;
    }

    const toProcess = files.slice(0, remaining);
    setCreateError('');
    setImageLoading(true);
    try {
      const dataUrls = [];
      for (const file of toProcess) {
        if (!file.type.startsWith('image/')) {
          throw new Error('Please select valid image files (JPG, PNG, WebP).');
        }
        if (file.size > 10 * 1024 * 1024) {
          throw new Error('Each image must be under 10MB.');
        }
        dataUrls.push(await prepareListingImage(file));
      }
      setNewItem((prev) => ({
        ...prev,
        images: [...prev.images, ...dataUrls].slice(0, 5),
      }));
    } catch (err) {
      setCreateError(err?.message || 'Could not process image.');
    } finally {
      setImageLoading(false);
    }
  };

  const handleRemoveListingImage = (idx) => {
    setNewItem((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!newItem.title.trim() || !newItem.price) return;
    if (newItem.images.length === 0) {
      setCreateError('Please add at least one photo of your item.');
      return;
    }

    setCreateSubmitting(true);
    setCreateError('');
    try {
      const res = await api.post('/marketplace/', {
        ...newItem,
        description: newItem.description.trim() || `${newItem.title.trim()} available at ${newItem.location_on_campus}.`,
      });
      setItems((prev) => [res.data, ...prev]);
      setNewItem(EMPTY_LISTING);
      setCreateModalOpen(false);
    } catch (err) {
      const data = err?.response?.data;
      const msg =
        data?.images?.[0] ||
        data?.price?.[0] ||
        data?.description?.[0] ||
        data?.error ||
        'Could not post listing. Please check your inputs.';
      setCreateError(msg);
    } finally {
      setCreateSubmitting(false);
    }
  };

  const getConditionBadge = (cond) => {
    switch (cond) {
      case 'like_new':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">Like New (Mint)</span>;
      case 'good':
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700">Good Condition</span>;
      default:
        return <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700">Fair Condition</span>;
    }
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">University Student Marketplace</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Student-to-Student
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Buy, sell, or exchange cycles, scientific calculators, engineering textbooks, and hostel furniture exclusively within GBU.
                </p>
              </div>

              <button
                onClick={() => {
                  setCreateError('');
                  setCreateModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Sell an Item
              </button>
            </div>

            {/* Filter Tabs & Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${category === cat.id ? 'bg-[#ee6963] text-white shadow-xs' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'}`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search cycles, books..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                />
              </div>
            </div>

            {/* Items Grid using the Card component */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 justify-items-center py-2">
              {items.map((item, idx) => (
                <StaggerCard key={item.id} index={idx} className="w-full">
                  <Card
                    item={item}
                    onContact={(selected) => {
                      setSelectedItem(selected);
                      setContactSuccess(false);
                      setContactError('');
                      setSentConvId(null);
                      setContactMessage(
                        `Hi ${selected.seller_name}, is this ${selected.title} still available? Can we meet at ${selected.location_on_campus}?`
                      );
                    }}
                  />
                </StaggerCard>
              ))}
            </div>

          </PageReveal>

        </div>
      </main>


      {/* Contact Seller Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">Contact Student Seller</h3>
              <button onClick={() => setSelectedItem(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-2xl">
              <img src={selectedItem.seller_avatar} alt="" className="w-11 h-11 rounded-full object-cover" />
              <div>
                <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1">
                  {selectedItem.seller_name}
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500 fill-blue-500 text-white" />
                </h4>
                <p className="text-[11px] text-slate-500">{selectedItem.seller_department} • {selectedItem.seller_year}</p>
                <p className="text-[10px] text-indigo-600 font-mono">📍 {selectedItem.location_on_campus}</p>
              </div>
            </div>

            {selectedItem.seller_username === user?.username ? (
              <div className="p-3 bg-slate-50 text-slate-600 text-xs font-medium rounded-xl">
                This is your own marketplace listing.
              </div>
            ) : contactSuccess ? (
              <div className="space-y-3">
                <div className="p-3 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Message sent to {selectedItem.seller_name}!</span>
                </div>
                {sentConvId && (
                  <Link
                    to={`/messages?c=${sentConvId}`}
                    className="w-full py-2.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold flex items-center justify-center shadow-sm"
                  >
                    Open Conversation in Messages
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Asking about: <strong>{selectedItem.title}</strong> (₹{selectedItem.price})
                </p>
                <textarea
                  rows="3"
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-[#ee6963] resize-none"
                />
                {contactError && <p className="text-xs text-rose-600">{contactError}</p>}
                <button
                  type="button"
                  disabled={contactSending || !contactMessage.trim()}
                  onClick={async () => {
                    setContactSending(true);
                    setContactError('');
                    try {
                      const payload = selectedItem.seller_username
                        ? { username: selectedItem.seller_username }
                        : { user_id: selectedItem.seller };
                      const convRes = await api.post('/messaging/conversations/direct/', payload);
                      const cid = convRes.data?.conversation?.id;
                      if (cid) {
                        await api.post(`/messaging/conversations/${cid}/messages/`, {
                          content: contactMessage.trim(),
                        });
                        setSentConvId(cid);
                        setContactSuccess(true);
                      }
                    } catch (err) {
                      setContactError(err?.response?.data?.error || 'Could not send message to seller.');
                    } finally {
                      setContactSending(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] disabled:opacity-50 text-white text-xs font-bold shadow-md transition-all cursor-pointer"
                >
                  {contactSending ? 'Sending...' : 'Send Campus Message'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Post an Item Modal */}
      {createModalOpen && (
        <div
          onClick={() => !createSubmitting && setCreateModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-5 sm:p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">List an Item on Campus Marketplace</h3>
              <button
                type="button"
                onClick={() => !createSubmitting && setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-3">
              {/* Item Photos Upload */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Item Photos ({newItem.images.length}/5)
                  </label>
                  <span className="text-[10px] text-slate-400">Required</span>
                </div>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleListingImageSelect}
                  className="hidden"
                />

                {newItem.images.length === 0 ? (
                  <button
                    type="button"
                    disabled={imageLoading || createSubmitting}
                    onClick={() => imageInputRef.current?.click()}
                    className="w-full h-28 rounded-2xl border-2 border-dashed border-slate-200 hover:border-[#ee6963] bg-slate-50/70 hover:bg-rose-50/30 transition-colors flex flex-col items-center justify-center gap-1.5 text-slate-500 hover:text-[#ee6963] cursor-pointer disabled:opacity-50"
                  >
                    {imageLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#ee6963]" />
                    ) : (
                      <ImagePlus className="w-6 h-6" />
                    )}
                    <span className="text-xs font-semibold">
                      {imageLoading ? 'Processing photo...' : 'Upload Item Photos'}
                    </span>
                    <span className="text-[10px] text-slate-400">JPG, PNG, WebP (up to 5 photos)</span>
                  </button>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {newItem.images.map((imgSrc, idx) => (
                      <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100 group">
                        <img src={imgSrc} alt={`Item ${idx + 1}`} className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[9px] font-bold">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveListingImage(idx)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer transition-colors"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {newItem.images.length < 5 && (
                      <button
                        type="button"
                        disabled={imageLoading || createSubmitting}
                        onClick={() => imageInputRef.current?.click()}
                        className="aspect-square rounded-xl border-2 border-dashed border-slate-200 hover:border-[#ee6963] bg-slate-50/70 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-[#ee6963] cursor-pointer transition-colors disabled:opacity-50"
                        title="Add more photos"
                      >
                        {imageLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin text-[#ee6963]" />
                        ) : (
                          <Plus className="w-4 h-4" />
                        )}
                        <span className="text-[10px] font-semibold">Add</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Item Title</label>
                <input
                  type="text"
                  required
                  value={newItem.title}
                  onChange={(e) => setNewItem({ ...newItem, title: e.target.value })}
                  placeholder="e.g. Hero Sprint Cycle 21-Speed"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Category</label>
                  <select
                    value={newItem.category}
                    onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="cycles">Cycles & Mobility</option>
                    <option value="calculators">Calculators</option>
                    <option value="books">Engineering Books</option>
                    <option value="electronics">Electronics & Audio</option>
                    <option value="furniture">Furniture</option>
                    <option value="hostel">Hostel Essentials</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Price (₹ INR)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newItem.price}
                    onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                    placeholder="e.g. 1500"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Condition</label>
                  <select
                    value={newItem.condition}
                    onChange={(e) => setNewItem({ ...newItem, condition: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="like_new">Like New (Mint)</option>
                    <option value="good">Good Condition</option>
                    <option value="fair">Fair / Used</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Pickup Location</label>
                  <input
                    type="text"
                    required
                    value={newItem.location_on_campus}
                    onChange={(e) => setNewItem({ ...newItem, location_on_campus: e.target.value })}
                    placeholder="e.g. Sant Kabir / SOICT"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea
                  rows="2"
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  placeholder="Details, accessories included, reason for sale..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              {createError && (
                <p className="text-xs text-rose-600 font-medium bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {createError}
                </p>
              )}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={createSubmitting}
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting || imageLoading}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#ee6963] hover:bg-[#db4d46] rounded-xl shadow-sm inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {createSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {createSubmitting ? 'Posting...' : 'Post Listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
