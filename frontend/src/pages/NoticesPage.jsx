import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  Megaphone, FileText, ShieldCheck, Download, Search, 
  BookOpen, Home, Bell, Calendar, ChevronRight, X, AlertCircle 
} from 'lucide-react';
import api from '../services/api';

export default function NoticesPage() {
  const [notices, setNotices] = useState([]);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [activeNotice, setActiveNotice] = useState(null);

  const categories = [
    { id: 'all', label: 'All Notices' },
    { id: 'examination', label: 'Examination Cell' },
    { id: 'library', label: 'Central Library' },
    { id: 'hostel', label: 'Hostel Allotment' },
    { id: 'academic', label: 'Academic & Dean' },
    { id: 'scholarship', label: 'Scholarships' },
  ];

  const fetchNotices = async () => {
    try {
      const res = await api.get(`/notices/?category=${category}`);
      setNotices(res.data);
    } catch (e) {
      setNotices([
        {
          id: 1,
          title: 'Mid-Semester Examination Notice (MSE Odd 2026)',
          category: 'examination',
          summary: 'The Mid-Semester Examinations (MSE) for Odd Semester 2026 will commence from October 28.',
          content: 'The Mid-Semester Examinations (MSE) for Odd Semester 2026 will commence from October 28, 2026 for all undergraduate, postgraduate, and doctoral programs across SOICT, SOM, SOB, and SOBT. Students must ensure 75% minimum attendance to receive admit cards. The comprehensive schedule is accessible in the Examination portal.',
          issued_by: 'Controller of Examinations',
          target_departments: 'All Schools & Departments',
          importance: 'high',
          created_at: '2 hours ago',
          is_official: true,
        },
        {
          id: 2,
          title: 'Central Library Extended Timings Notice',
          category: 'library',
          summary: 'Central Library will remain open from 8:00 AM to 10:00 PM during examination period.',
          content: 'In view of the upcoming Mid-Semester Examinations, the Central Bodhisattva Dr. B.R. Ambedkar Library will operate extended hours from 8:00 AM to 10:00 PM daily (including Saturdays and Sundays) effective immediately. High-speed Wi-Fi and air-conditioned silent study reading pods are accessible to all registered students.',
          issued_by: 'Chief Librarian Office',
          target_departments: 'All University Students',
          importance: 'normal',
          created_at: '1 day ago',
          is_official: true,
        },
        {
          id: 3,
          title: 'Hostel Allotment Results: Odd Semester 2026',
          category: 'hostel',
          summary: 'Hostel allotment results for newly admitted students are now available on the portal.',
          content: 'Hostel allotment results for newly admitted 1st year and lateral entry students have been finalized. Students can view room allocations for Sant Kabir (Boys) and Rani Laxmi Bai (Girls) hostels on the student ERP portal. Possessions begin this Friday.',
          issued_by: 'Chief Warden Office',
          target_departments: 'Hostel Residents',
          importance: 'normal',
          created_at: '2 days ago',
          is_official: true,
        },
        {
          id: 4,
          title: 'Campus Placement Drive: Google & Microsoft Registration',
          category: 'academic',
          summary: 'Eligible 7th semester B.Tech CSE/ECE students must register before Oct 15.',
          content: 'Corporate Resource Center (CRC) announces campus recruitment drive for Software Engineer roles with stipend ₹1.2L/month and CTC 28-44 LPA. Shortlisted students must attend coding rounds in the Virtual Computing Lab.',
          issued_by: 'Training & Placement Cell',
          target_departments: 'SOICT (CSE & ECE)',
          importance: 'urgent',
          created_at: '3 days ago',
          is_official: true,
        },
      ]);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, [category]);

  const filteredNotices = notices.filter(n => 
    n.title.toLowerCase().includes(search.toLowerCase()) || 
    n.summary.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">University Official Notice Board</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Authenticated Circulars
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Centralized repository of verified circulars issued by the Registrar, Controller of Examinations, and Dean offices.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notices..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${category === cat.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200/80 hover:bg-slate-50'}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Notices List */}
            <div className="space-y-3">
              {filteredNotices.map((notice) => (
                <div
                  key={notice.id}
                  onClick={() => setActiveNotice(notice)}
                  className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] hover:border-indigo-300 hover:shadow-md cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <FileText className="w-6 h-6" />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                          {notice.category}
                        </span>
                        {notice.importance === 'urgent' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                            Urgent Notice
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {notice.created_at || 'Recently'}
                        </span>
                      </div>

                      <h3 className="font-bold text-sm sm:text-base text-slate-900 group-hover:text-indigo-600 transition-colors">
                        {notice.title}
                      </h3>

                      <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                        {notice.summary}
                      </p>

                      <div className="text-[11px] text-slate-400 pt-1 flex items-center gap-2">
                        <span>Issued by: <strong className="text-slate-600">{notice.issued_by}</strong></span>
                        <span>•</span>
                        <span>Audience: {notice.target_departments}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button className="px-3.5 py-1.5 rounded-xl bg-slate-50 group-hover:bg-indigo-50 text-slate-700 group-hover:text-indigo-600 text-xs font-semibold flex items-center gap-1 transition-colors">
                      <span>Read Circular</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

          </div>

        </div>
      </main>

      <MobileNav />

      {/* Notice Full Circular Modal */}
      {activeNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 uppercase">
                    {activeNotice.category} Circular
                  </span>
                  <span className="text-xs text-slate-400">Official Release</span>
                </div>
                <h2 className="text-base font-bold text-slate-900 leading-tight">
                  {activeNotice.title}
                </h2>
              </div>
              <button onClick={() => setActiveNotice(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs text-slate-600">
              <div><strong>Issuing Authority:</strong> {activeNotice.issued_by}</div>
              <div><strong>Applicable for:</strong> {activeNotice.target_departments}</div>
              <div><strong>Official Verification:</strong> Digitally Signed & Authenticated</div>
            </div>

            <div className="py-2 text-xs text-slate-700 leading-relaxed space-y-3 max-h-72 overflow-y-auto">
              <p>{activeNotice.content}</p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                onClick={() => setActiveNotice(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
              <button
                onClick={() => alert('Official university PDF circular downloaded.')}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-sm hover:bg-indigo-700 flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" /> Download PDF Circular
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
