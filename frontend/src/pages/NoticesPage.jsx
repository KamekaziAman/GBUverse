import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import {
  FileText,
  ShieldCheck,
  Search,
  ExternalLink,
  AlertCircle,
  RefreshCw,
  Calendar,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import api from '../services/api';
import { PageReveal } from '../components/common/MotionPrimitives';

const PAGE_SIZE = 5;

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('...');
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push('...');
  pages.push(totalPages);
  return pages;
}

export default function NoticesPage() {
  const [notices, setNotices] = useState([]);
  const [syncInfo, setSyncInfo] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: PAGE_SIZE,
    total_pages: 1,
    total_count: 0,
    has_next: false,
    has_previous: false,
  });
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const categories = [
    { id: 'all', label: 'All Notices' },
    { id: 'examination', label: 'Examination Cell' },
    { id: 'academic', label: 'Academic & Internships' },
    { id: 'scholarship', label: 'Scholarships' },
    { id: 'admissions', label: 'Admissions' },
    { id: 'hostel', label: 'Hostel' },
    { id: 'library', label: 'Library' },
    { id: 'general', label: 'General' },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchNotices = async (targetPage = page) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        category,
        page: String(targetPage),
        page_size: String(PAGE_SIZE),
      });
      if (debouncedSearch) {
        params.set('search', debouncedSearch);
      }
      const res = await api.get(`/notices/?${params.toString()}`);
      const list = Array.isArray(res.data) ? res.data : (res.data?.notices || []);
      setNotices(list);
      setSyncInfo(res.data?.sync || null);
      if (res.data?.pagination) {
        setPagination(res.data.pagination);
      } else {
        setPagination({
          page: 1,
          page_size: PAGE_SIZE,
          total_pages: 1,
          total_count: list.length,
          has_next: false,
          has_previous: false,
        });
      }
    } catch {
      setNotices([]);
      setError('Unable to load official university notices. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices(page);
  }, [category, debouncedSearch, page]);

  const handleCategoryChange = (catId) => {
    setCategory(catId);
    setPage(1);
  };

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > pagination.total_pages || nextPage === page) return;
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      await api.post('/notices/sync/');
      setPage(1);
      await fetchNotices(1);
    } catch {
      setError('Unable to sync with www.gbu.ac.in right now.');
    } finally {
      setSyncing(false);
    }
  };

  const startItem = pagination.total_count === 0 ? 0 : (pagination.page - 1) * pagination.page_size + 1;
  const endItem = Math.min(pagination.page * pagination.page_size, pagination.total_count);
  const pageNumbers = getPageNumbers(pagination.page, pagination.total_pages);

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
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">University Official Notice Board</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Official GBU Feed
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
                  <span>Synced from</span>
                  <a
                    href="https://www.gbu.ac.in/page/notices"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 hover:underline font-medium inline-flex items-center gap-1"
                  >
                    gbu.ac.in/page/notices <ExternalLink className="w-3 h-3" />
                  </a>
                </p>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={handleSearchChange}
                    placeholder="Search official notices..."
                    className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={syncing}
                  title="Refresh notices from gbu.ac.in"
                  className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Sync / Error Notice Banner */}
            {(error || syncInfo?.status === 'error') && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <span className="font-semibold">
                    {error || 'Official GBU website is temporarily unreachable.'}
                  </span>{' '}
                  {notices.length > 0 && 'Showing previously synced notices.'}
                </div>
              </div>
            )}

            {/* Notices List */}
            <div className="space-y-3">
              {loading ? (
                [1, 2, 3, 4, 5].map((idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-2xl p-5 border border-slate-100 flex items-center gap-4 animate-pulse"
                  >
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-slate-100 rounded w-1/4" />
                      <div className="h-4 bg-slate-100 rounded w-3/4" />
                    </div>
                  </div>
                ))
              ) : notices.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 border border-slate-100 text-center space-y-2">
                  <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-700">No official notices found</p>
                  <p className="text-xs text-slate-400">
                    {search ? 'Try a different search keyword or category.' : 'No notices are available for this category right now.'}
                  </p>
                </div>
              ) : (
                notices.map((notice) => (
                  <a
                    key={notice.id}
                    href={notice.pdf_attachment_url || 'https://www.gbu.ac.in/page/notices'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-indigo-300 hover:shadow-md transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <FileText className="w-6 h-6" />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                            {notice.category}
                          </span>
                          {(notice.formatted_date || notice.published_date_text) && (
                            <span className="text-[11px] text-slate-500 font-medium inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {notice.formatted_date || notice.published_date_text}
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-sm sm:text-base text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {notice.title}
                        </h3>

                        <div className="text-[11px] text-slate-400">
                          Source: <strong className="text-slate-600">{notice.issued_by || 'Gautam Buddha University'}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <span className="px-3.5 py-1.5 rounded-xl bg-slate-50 group-hover:bg-indigo-50 text-slate-700 group-hover:text-indigo-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors">
                        <span>Open Document</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </a>
                ))
              )}
            </div>

            {/* Pagination Controls */}
            {!loading && pagination.total_pages > 1 && (
              <div className="bg-white rounded-2xl px-5 py-3.5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Showing <strong className="text-slate-800">{startItem}</strong>–<strong className="text-slate-800">{endItem}</strong> of{' '}
                  <strong className="text-slate-800">{pagination.total_count}</strong> notices
                </p>

                <div className="flex items-center gap-1.5 flex-wrap justify-center">
                  <button
                    type="button"
                    onClick={() => handlePageChange(pagination.page - 1)}
                    disabled={!pagination.has_previous}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>

                  {pageNumbers.map((item, idx) =>
                    item === '...' ? (
                      <span key={`ellipsis-${idx}`} className="px-2 text-xs text-slate-400">
                        ...
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handlePageChange(item)}
                        className={`min-w-8 h-8 px-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                          item === pagination.page
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {item}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    onClick={() => handlePageChange(pagination.page + 1)}
                    disabled={!pagination.has_next}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 cursor-pointer"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </PageReveal>
        </div>
      </main>

    </div>
  );
}
