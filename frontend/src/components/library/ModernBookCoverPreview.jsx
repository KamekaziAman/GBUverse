import React, { useState } from 'react';
import {
  ModernBookCover,
  BookHeader,
  BookTitle,
  BookDescription,
} from '@/cuicui/other/books/modern-book-cover/modern-book-cover';
import { BookIcon, Sparkles, Download, Eye } from 'lucide-react';

export function ModernBookCoverPreview({ onPreview, onDownload }) {
  const [activeEdition, setActiveEdition] = useState('theme');

  // 6 books with equal size ('md') and 6 different colors
  const originalBooks = [
    {
      id: 'book-cuicui-neutral',
      size: 'md',
      color: 'neutral',
      title: 'Cuicui',
      description: 'Learn CSS, by the creator of the language.',
      subtitle: 'Micro-interactions & 3D CSS',
      badge: 'Edition 1.0',
    },
    {
      id: 'book-cuicui-coral',
      size: 'md',
      color: 'coral',
      title: 'Cuicui',
      description: 'Learn CSS, by the creator of the language.',
      subtitle: 'GBUverse Coral Edition',
      badge: 'Theme Special',
    },
    {
      id: 'book-modul-blue',
      size: 'md',
      color: 'blue',
      title: 'Modul',
      description: 'The best all in one productivity tool',
      subtitle: 'Complete Academic Suite',
      badge: 'Pro Guide',
    },
    {
      id: 'book-amber',
      size: 'md',
      color: 'amber',
      title: 'Cuicui Amber',
      description: 'Design systems, tokens & tactile typography.',
      subtitle: 'Creative Web Lab',
      badge: 'Design Edition',
    },
    {
      id: 'book-emerald',
      size: 'md',
      color: 'emerald',
      title: 'Cuicui Mint',
      description: 'Modern performance & reactive animations.',
      subtitle: 'Engineering Handout',
      badge: 'Green Sprint',
    },
    {
      id: 'book-purple',
      size: 'md',
      color: 'purple',
      title: 'Modul Studio',
      description: 'Cloud architecture & distributed collaboration.',
      subtitle: 'Developer Essentials',
      badge: 'Studio Suite',
    },
  ];

  const academicBooks = [
    {
      id: 'book-dsa-coral',
      size: 'md',
      color: 'coral',
      title: 'Algorithms & DS',
      description: 'Complete syllabus guide, DP, Graphs & Asymptotic bounds.',
      subtitle: 'CS-301 • Cormen & Leiserson',
      badge: '3rd Year Core',
    },
    {
      id: 'book-os-neutral',
      size: 'md',
      color: 'neutral',
      title: 'Operating Systems',
      description: 'Concurrency, Peterson algorithm, virtual memory & labs.',
      subtitle: 'CS-302 • Silberschatz & Galvin',
      badge: 'Syllabus Verified',
    },
    {
      id: 'book-cn-blue',
      size: 'md',
      color: 'blue',
      title: 'Computer Networks',
      description: 'TCP/IP, Routing algorithms, socket programming & OSI.',
      subtitle: 'CS-304 • Andrew Tanenbaum',
      badge: 'Lab Companion',
    },
    {
      id: 'book-toc-amber',
      size: 'md',
      color: 'amber',
      title: 'Automata Theory',
      description: 'DFA, NFA, Context-Free Grammars & Turing computability.',
      subtitle: 'CS-303 • Michael Sipser',
      badge: 'Exam Solved',
    },
    {
      id: 'book-dbms-emerald',
      size: 'md',
      color: 'emerald',
      title: 'Database Systems',
      description: 'Relational algebra, SQL normalization & transaction ACID.',
      subtitle: 'CS-305 • Korth & Sudarshan',
      badge: 'Semester Top',
    },
    {
      id: 'book-se-purple',
      size: 'md',
      color: 'purple',
      title: 'Software Engg',
      description: 'Agile sprints, design patterns, UML & testing pipelines.',
      subtitle: 'CS-306 • Roger Pressman',
      badge: 'Project Manual',
    },
  ];

  const currentBooks = activeEdition === 'theme' ? originalBooks : academicBooks;

  return (
    <section className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] transition-all overflow-hidden">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#ee6963]/10 text-[#ee6963]">
            <BookIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Modern 3D Book Showcase
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-[#ee6963] border border-rose-100 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#ee6963]" /> 6 Interactive 3D Covers
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Hover over any book to view realistic 3D perspective tilt and subtle spine depth.
            </p>
          </div>
        </div>

        {/* Minimalist Switcher */}
        <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl border border-slate-100 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveEdition('theme')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeEdition === 'theme'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Preview Books
          </button>
          <button
            type="button"
            onClick={() => setActiveEdition('academic')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeEdition === 'academic'
                ? 'bg-white text-slate-800 shadow-xs'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Academic Textbooks
          </button>
        </div>
      </div>

      {/* 4 Columns 3D Books Grid / Shelf */}
      <div className="py-8 px-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-y-12 gap-x-8 justify-items-center overflow-visible">
        {currentBooks.map((book) => (
          <div key={book.id} className="flex flex-col items-center group w-full max-w-[210px]">
            {/* 3D Modern Book Cover with equal size and reduced soft shadow */}
            <div className="transition-transform duration-300 group-hover:-translate-y-2 cursor-pointer select-none">
              <ModernBookCover size={book.size} color={book.color}>
                <BookHeader>
                  <div className="p-1 rounded-md bg-white/15 backdrop-blur-xs text-white">
                    <BookIcon size={16} />
                  </div>
                  <span className="text-[10px] font-mono tracking-wider font-semibold uppercase opacity-90 text-white/90">
                    {book.badge}
                  </span>
                </BookHeader>
                <BookTitle className="text-sm font-bold">{book.title}</BookTitle>
                <BookDescription className="text-[10px] leading-tight opacity-80">
                  {book.description}
                </BookDescription>
              </ModernBookCover>
            </div>

            {/* Minimalist metadata & action controls */}
            <div className="mt-4 text-center flex flex-col items-center w-full">
              <h3 className="text-xs font-bold text-slate-900 group-hover:text-[#ee6963] transition-colors leading-snug truncate w-full">
                {book.title}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5 truncate w-full">
                {book.subtitle}
              </p>

              <div className="flex items-center gap-1.5 mt-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onPreview?.({
                      title: book.title,
                      subject: book.title,
                      subject_code: book.badge,
                      description: book.description,
                      department: 'School of ICT',
                      course: 'B.Tech CSE',
                      year_semester: '3rd Year (Sem 5)',
                      file_format: 'PDF',
                      file_size: '5.2 MB',
                      uploader_name: 'Library Curator',
                      file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                    })
                  }
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> Preview
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onDownload?.({
                      id: book.id,
                      title: book.title,
                      file_url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
                    })
                  }
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-xs flex items-center gap-1 transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export default ModernBookCoverPreview;
