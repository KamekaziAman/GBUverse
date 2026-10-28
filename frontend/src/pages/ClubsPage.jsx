import React, { useState, useEffect } from 'react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import MobileNav from '../components/layout/MobileNav';
import { 
  Flag, Award, ShieldCheck, Users, Calendar, ArrowRight, 
  ExternalLink, Check, Sparkles, X, UserCheck 
} from 'lucide-react';
import api from '../services/api';

export default function ClubsPage() {
  const [clubs, setClubs] = useState([]);
  const [selectedClub, setSelectedClub] = useState(null);
  const [recruitingFilter, setRecruitingFilter] = useState(false);
  const [applyModalOpen, setApplyModalOpen] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        const res = await api.get(`/clubs/?recruiting=${recruitingFilter}`);
        setClubs(res.data);
      } catch (e) {
        setClubs([
          {
            id: 1,
            name: 'IEEE GBU Student Branch',
            code: 'IEEE-GBU',
            tagline: 'Advancing Technology for Humanity • GBU Chapter',
            category: 'technical',
            about: 'The IEEE Gautam Buddha University Student Branch is a premier technical chapter promoting engineering innovation, research conferences, IoT projects, and international paper presentations.',
            faculty_coordinator: 'Dr. R.K. Sharma',
            faculty_designation: 'Professor & Dean, SOICT',
            student_head: 'Jane Cooper',
            is_recruiting: true,
            recruitment_info: 'Recruiting for Web, Machine Learning, Robotics, and Public Relations wings.',
            recruitment_deadline: 'OCT 20, 2026',
            members_count: 240,
            established_year: 2012,
            logo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=200&auto=format&fit=crop&q=80',
            projects: [
              { id: 1, title: 'Smart Campus Air & Noise Quality Mesh', description: 'LoRaWAN environmental sensors deployed across academic quads.' }
            ]
          },
          {
            id: 2,
            name: 'GBU Coding Club (GCC)',
            code: 'GCC',
            tagline: 'Code. Build. Ship. Repeat.',
            category: 'technical',
            about: 'GBU Coding Club fosters competitive coding culture, open-source development, and annual hackathons. Organizer of GBU Hackathon 2026.',
            faculty_coordinator: 'Dr. Pradeep Tomar',
            faculty_designation: 'Head of Department, CSE',
            student_head: 'Kritika Verma',
            is_recruiting: true,
            recruitment_info: 'Applications open for CP Problem Setters and Frontend Developers.',
            recruitment_deadline: 'OCT 22, 2026',
            members_count: 310,
            established_year: 2014,
            logo: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=200&auto=format&fit=crop&q=80',
          },
          {
            id: 3,
            name: 'Tarang - The Music Society',
            code: 'TARANG',
            tagline: 'Rhythms of Gautam Buddha University',
            category: 'cultural',
            about: 'The official university musical band and cultural society. Regular acoustic evenings at Dhyan Kendra and Euphoria mainstage performers.',
            faculty_coordinator: 'Dr. Indu Uprety',
            faculty_designation: 'Associate Professor, Humanities',
            student_head: 'Rohan Kapoor',
            is_recruiting: false,
            members_count: 95,
            established_year: 2011,
            logo: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&auto=format&fit=crop&q=80',
          },
          {
            id: 4,
            name: 'Drishti - Photography & Film Club',
            code: 'DRISHTI',
            tagline: 'Capturing Gautam Buddha University in Every Frame',
            category: 'cultural',
            about: 'Documenting campus life, cultural celebrations, architectural walks, and producing official festival video trailers.',
            faculty_coordinator: 'Dr. Manmohan Singh',
            faculty_designation: 'Assistant Professor, Mass Communication',
            student_head: 'Riya Sharma',
            is_recruiting: true,
            recruitment_info: 'Seeking photographers, drone pilots, and video editors.',
            recruitment_deadline: 'OCT 28, 2026',
            members_count: 85,
            established_year: 2013,
            logo: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=200&auto=format&fit=crop&q=80',
          }
        ]);
      }
    };
    fetchClubs();
  }, [recruitingFilter]);

  const handleApply = (e) => {
    e.preventDefault();
    setApplySuccess(true);
    setTimeout(() => {
      setApplySuccess(false);
      setApplyModalOpen(false);
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-28 md:pb-10">
      <Header />

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20">
            <LeftSidebar />
          </div>

          <div className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            
            {/* Page Header */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">Official Campus Clubs</h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200/80 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" /> Verified Societies
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Recognized university student chapters with official faculty coordinators, annual project grants, and leadership wings.
                </p>
              </div>

              <button
                onClick={() => setRecruitingFilter(!recruitingFilter)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all border ${recruitingFilter ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
              >
                {recruitingFilter ? '✓ Showing Recruiting Only' : 'Filter: Applications Open'}
              </button>
            </div>

            {/* Clubs Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {clubs.map((club) => (
                <div
                  key={club.id}
                  className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    {/* Top Row: Logo & Status */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={club.logo}
                          alt={club.name}
                          className="w-14 h-14 rounded-2xl object-cover border border-slate-100 shadow-sm"
                        />
                        <div>
                          <h3 className="font-bold text-base text-slate-900 leading-tight">{club.name}</h3>
                          <span className="text-[11px] font-mono font-semibold text-indigo-600">{club.code}</span>
                          <span className="text-[11px] text-slate-400 block mt-0.5">Est. {club.established_year}</span>
                        </div>
                      </div>

                      {club.is_recruiting ? (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 animate-pulse">
                          Recruiting
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-slate-500">
                          Recruitment Closed
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-semibold text-slate-700 mb-1">{club.tagline}</p>
                    <p className="text-xs text-slate-500 leading-relaxed line-clamp-3 mb-4">{club.about}</p>

                    {/* Leadership & Faculty Details */}
                    <div className="bg-slate-50/80 rounded-xl p-3 space-y-1.5 text-xs text-slate-600 mb-4">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Faculty Coordinator:</span>
                        <span className="font-semibold text-slate-800">{club.faculty_coordinator}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-medium">Student Head:</span>
                        <span className="font-semibold text-slate-800">{club.student_head}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {club.members_count} active members
                    </span>

                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedClub(club)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                      >
                        Club Details
                      </button>
                      {club.is_recruiting && (
                        <button
                          onClick={() => {
                            setSelectedClub(club);
                            setApplyModalOpen(true);
                          }}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all"
                        >
                          Apply Now
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

          </div>

        </div>
      </main>

      <MobileNav />

      {/* Club Details Modal */}
      {selectedClub && !applyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <img src={selectedClub.logo} alt="" className="w-12 h-12 rounded-xl object-cover" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">{selectedClub.name}</h3>
                  <span className="text-xs text-indigo-600 font-medium">{selectedClub.tagline}</span>
                </div>
              </div>
              <button onClick={() => setSelectedClub(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{selectedClub.about}</p>

            <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
              <div><strong className="text-slate-700">Faculty Coordinator:</strong> {selectedClub.faculty_coordinator} ({selectedClub.faculty_designation || 'SOICT'})</div>
              <div><strong className="text-slate-700">Student President:</strong> {selectedClub.student_head}</div>
              <div><strong className="text-slate-700">Active Members:</strong> {selectedClub.members_count}</div>
              {selectedClub.recruitment_deadline && (
                <div><strong className="text-slate-700">Recruitment Deadline:</strong> {selectedClub.recruitment_deadline}</div>
              )}
            </div>

            {selectedClub.is_recruiting && (
              <button
                onClick={() => setApplyModalOpen(true)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-md hover:bg-indigo-700 transition-all"
              >
                Apply to Join {selectedClub.name}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Apply Modal */}
      {applyModalOpen && selectedClub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-bold text-slate-900">Application: {selectedClub.name}</h3>
              <button onClick={() => setApplyModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {applySuccess ? (
              <div className="p-4 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-2xl flex items-center gap-2">
                <Check className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>Your application has been received by {selectedClub.name} leadership! Interview slots will be emailed to your university account.</span>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-3">
                <div className="text-xs text-slate-500">
                  {selectedClub.recruitment_info}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Preferred Wing</label>
                  <select className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white">
                    <option>Technical / Full-Stack Development</option>
                    <option>AI / Machine Learning Wing</option>
                    <option>Robotics & Hardware Systems</option>
                    <option>UI/UX & Graphic Design</option>
                    <option>Media, Photography & Video Editing</option>
                    <option>Events & Sponsorship Management</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">Why do you want to join?</label>
                  <textarea
                    rows="3"
                    required
                    placeholder="Briefly state your skills and previous campus projects..."
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:border-indigo-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-md hover:bg-indigo-700 transition-all"
                >
                  Submit Application
                </button>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
