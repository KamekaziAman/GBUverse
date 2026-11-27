import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Hammer } from 'lucide-react';
import Header from '../layout/Header';
import LeftSidebar from '../layout/LeftSidebar';
import { PageReveal } from './MotionPrimitives';

export default function WorkInProgress({ title, description, icon: Icon }) {
  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-8 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9">
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-8 sm:p-12 text-center flex flex-col items-center justify-center min-h-[380px]">
              <div className="w-14 h-14 rounded-2xl bg-rose-50/80 border border-rose-100 text-[#ee6963] flex items-center justify-center mb-4">
                {Icon ? <Icon className="w-6 h-6" /> : <Hammer className="w-6 h-6" />}
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#ee6963] animate-pulse" />
                Work in Progress
              </span>

              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {title}
              </h1>

              {description && (
                <p className="text-xs sm:text-sm text-slate-500 max-w-sm mt-2 leading-relaxed">
                  {description}
                </p>
              )}

              <Link
                to="/"
                className="mt-6 px-4 py-2 rounded-xl bg-[#ee6963] hover:bg-[#db4d46] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Campus Feed
              </Link>
            </div>
          </PageReveal>
        </div>
      </main>
    </div>
  );
}
