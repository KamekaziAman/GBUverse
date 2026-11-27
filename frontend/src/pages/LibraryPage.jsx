import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import { 
  BookOpen, Download, Bookmark, Search, Upload, Filter, 
  FileText, Check, Star, ExternalLink, X, Eye, ShieldCheck 
} from 'lucide-react';
import api from '../services/api';
import ModernBookCoverPreview from '../components/library/ModernBookCoverPreview';
import { PageReveal } from '../components/common/MotionPrimitives';

export default function LibraryPage() {
  const [resources, setResources] = useState([]);
  const [department, setDepartment] = useState('all');
  const [resourceType, setResourceType] = useState('all');
  const [year, setYear] = useState('all');
  const [search, setSearch] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [previewResource, setPreviewResource] = useState(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [bookmarkedMap, setBookmarkedMap] = useState({});

  const [newResource, setNewResource] = useState({
    title: '',
    resource_type: 'notes',
    department: 'Computer Science & Engineering',
    course: 'B.Tech CSE',
    year_semester: '3rd Year (Sem 5)',
    subject: '',
    subject_code: '',
    description: '',
    file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    file_size: '3.4 MB',
    file_format: 'PDF',
  });

  const resourceTypes = [
    { id: 'all', label: 'All Resources' },
    { id: 'notes', label: 'Lecture Notes' },
    { id: 'pyq', label: 'PYQ Papers' },
    { id: 'ebook', label: 'E-Books & References' },
    { id: 'lab', label: 'Lab Manuals' },
    { id: 'assignment', label: 'Assignments' },
  ];

  const fetchResources = async () => {
    try {
      const res = await api.get(`/library/?department=${department}&type=${resourceType}&year=${year}&search=${search}&bookmarked=${bookmarkedOnly}`);
      setResources(res.data);
    } catch (e) {
      setResources([
        {
          id: 1,
          title: 'Design & Analysis of Algorithms Complete Lecture Notes',
          resource_type: 'notes',
          department: 'Computer Science & Engineering',
          course: 'B.Tech CSE',
          year_semester: '3rd Year (Sem 5)',
          subject: 'Design & Analysis of Algorithms',
          subject_code: 'CS-301',
          description: 'Comprehensive notes covering Asymptotic Notations, Divide & Conquer, Dynamic Programming, Greedy Algorithms, Graph Algorithms, and NP-Completeness.',
          file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
          file_size: '4.2 MB',
          downloads_count: 342,
          bookmarks_count: 45,
          is_verified: true,
          uploader_name: 'jane.cooper',
          is_bookmarked: true,
        },
        {
          id: 2,
          title: 'Previous 5 Years Question Papers: Theory of Computation',
          resource_type: 'pyq',
          department: 'Computer Science & Engineering',
          course: 'B.Tech CSE',
          year_semester: '3rd Year (Sem 5)',
          subject: 'Theory of Computation',
          subject_code: 'CS-303',
          description: 'Compiled mid-semester and end-semester university question papers from 2021 to 2025 with step-by-step solutions for DFA/NFA minimization.',
          file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
          file_size: '5.8 MB',
          downloads_count: 418,
          bookmarks_count: 67,
          is_verified: true,
          uploader_name: 'kritika.verma',
          is_bookmarked: false,
        },
        {
          id: 3,
          title: 'Operating Systems (CS-302) Concept Maps & Process Synchronization Labs',
          resource_type: 'notes',
          department: 'Computer Science & Engineering',
          course: 'B.Tech CSE',
          year_semester: '3rd Year (Sem 5)',
          subject: 'Operating Systems',
          subject_code: 'CS-302',
          description: 'Summarized cheat sheets for Peterson’s Algorithm, Semaphores, Deadlock Avoidance (Banker’s Algorithm), and Virtual Memory.',
          file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
          file_size: '3.1 MB',
          downloads_count: 287,
          bookmarks_count: 32,
          is_verified: true,
          uploader_name: 'aditya.kumar',
          is_bookmarked: false,
        },
      ]);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [department, resourceType, year, search, bookmarkedOnly]);

  const handleDownload = async (resource) => {
    try {
      await api.post(`/library/${resource.id}/download/`);
    } catch (e) {}
    // Open file
    window.open(resource.file_url, '_blank');
    setResources(resources.map(r => r.id === resource.id ? { ...r, downloads_count: r.downloads_count + 1 } : r));
  };

  const toggleBookmark = async (id) => {
    try {
      await api.post(`/library/${id}/bookmark/`);
      setBookmarkedMap(prev => ({ ...prev, [id]: !prev[id] }));
    } catch (e) {
      setBookmarkedMap(prev => ({ ...prev, [id]: !prev[id] }));
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!newResource.title.trim()) return;

    try {
      const res = await api.post('/library/', newResource);
      setResources([res.data, ...resources]);
      setUploadModalOpen(false);
    } catch (err) {
      const mockNew = {
        id: Date.now(),
        ...newResource,
        downloads_count: 0,
        bookmarks_count: 0,
        is_verified: true,
        uploader_name: 'jane.cooper',
      };
      setResources([mockNew, ...resources]);
      setUploadModalOpen(false);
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
            
            {/* Page Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">Central Academic Library</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" /> Syllabus Verified
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Department → Course → Semester → Subject hierarchy for notes, previous year question papers, and lab manuals.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 cursor-pointer ${bookmarkedOnly ? 'bg-amber-50 text-amber-700 border-amber-300' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${bookmarkedOnly ? 'fill-amber-500 text-amber-500' : ''}`} />
                  <span>Saved Notes</span>
                </button>

                <button
                  onClick={() => setUploadModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4" /> Share Resource
                </button>
              </div>
            </div>

            {/* Hierarchy Filters Row */}
            <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Department Filter */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Department</label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                  >
                    <option value="all">All Departments</option>
                    <option value="Computer Science">Computer Science (SOICT)</option>
                    <option value="Electronics">Electronics & Communication</option>
                    <option value="Mechanical">Mechanical Engineering</option>
                    <option value="Biotechnology">Biotechnology</option>
                    <option value="Management">School of Management</option>
                  </select>
                </div>

                {/* Academic Year Filter */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Academic Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                  >
                    <option value="all">All Years</option>
                    <option value="1st">1st Year (Sem 1 & 2)</option>
                    <option value="2nd">2nd Year (Sem 3 & 4)</option>
                    <option value="3rd">3rd Year (Sem 5 & 6)</option>
                    <option value="4th">4th Year (Sem 7 & 8)</option>
                  </select>
                </div>

                {/* Search */}
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Search Subject / Code</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="e.g. CS-301, Algorithms..."
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#ee6963]"
                    />
                  </div>
                </div>
              </div>

              {/* Resource Type Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar border-t border-slate-50">
                {resourceTypes.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setResourceType(t.id)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${resourceType === t.id ? 'bg-[#ee6963] text-white shadow-xs' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 3D Modern Book Cover Component */}
            <ModernBookCoverPreview
              onPreview={setPreviewResource}
              onDownload={handleDownload}
            />

          </PageReveal>

        </div>
      </main>


      {/* PDF / Document Preview Modal */}
      {previewResource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="font-bold text-sm text-slate-900">{previewResource.title}</h3>
                <p className="text-xs text-slate-500">{previewResource.subject} ({previewResource.subject_code})</p>
              </div>
              <button onClick={() => setPreviewResource(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto shadow-sm">
                <FileText className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-bold text-base text-slate-900">{previewResource.title}</h4>
                <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">{previewResource.description}</p>
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl max-w-sm mx-auto text-xs text-slate-600 text-left space-y-1">
                <div><strong>Department:</strong> {previewResource.department}</div>
                <div><strong>Target Course:</strong> {previewResource.course}</div>
                <div><strong>Semester:</strong> {previewResource.year_semester}</div>
                <div><strong>File Format:</strong> {previewResource.file_format} ({previewResource.file_size})</div>
                <div><strong>Uploaded By:</strong> {previewResource.uploader_name}</div>
              </div>

              <button
                onClick={() => handleDownload(previewResource)}
                className="px-6 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-md hover:bg-indigo-700 inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Complete Material
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Resource Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">Share Study Material / PYQs</h3>
              <button onClick={() => setUploadModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Title</label>
                <input
                  type="text"
                  required
                  value={newResource.title}
                  onChange={(e) => setNewResource({ ...newResource, title: e.target.value })}
                  placeholder="e.g. Design & Analysis of Algorithms Handwritten Notes"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Resource Type</label>
                  <select
                    value={newResource.resource_type}
                    onChange={(e) => setNewResource({ ...newResource, resource_type: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="notes">Lecture Notes</option>
                    <option value="pyq">Previous Year Paper (PYQ)</option>
                    <option value="ebook">E-Book / Reference</option>
                    <option value="lab">Lab Manual</option>
                    <option value="assignment">Assignment Solution</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    value={newResource.subject_code}
                    onChange={(e) => setNewResource({ ...newResource, subject_code: e.target.value })}
                    placeholder="e.g. CS-301"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Subject Name</label>
                  <input
                    type="text"
                    required
                    value={newResource.subject}
                    onChange={(e) => setNewResource({ ...newResource, subject: e.target.value })}
                    placeholder="e.g. Algorithms"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Year / Semester</label>
                  <input
                    type="text"
                    required
                    value={newResource.year_semester}
                    onChange={(e) => setNewResource({ ...newResource, year_semester: e.target.value })}
                    placeholder="e.g. 3rd Year (Sem 5)"
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Description</label>
                <textarea
                  rows="2"
                  value={newResource.description}
                  onChange={(e) => setNewResource({ ...newResource, description: e.target.value })}
                  placeholder="Summary of topics covered in this document..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Publish Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
