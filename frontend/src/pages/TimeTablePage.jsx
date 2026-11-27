import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Calendar,
  Clock,
  Coffee,
  ExternalLink,
  GraduationCap,
  MapPin,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import Header from '../components/layout/Header';
import LeftSidebar from '../components/layout/LeftSidebar';
import { MotionModal, PageReveal, SkeletonShimmer } from '../components/common/MotionPrimitives';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const CARD_PALETTES = [
  { bg: 'bg-rose-50/90 border-rose-200/80', accent: 'text-[#ee6963]', pill: 'bg-rose-100 text-[#d94d46]' },
  { bg: 'bg-sky-50/90 border-sky-200/80', accent: 'text-sky-700', pill: 'bg-sky-100 text-sky-700' },
  { bg: 'bg-emerald-50/90 border-emerald-200/80', accent: 'text-emerald-700', pill: 'bg-emerald-100 text-emerald-700' },
  { bg: 'bg-violet-50/90 border-violet-200/80', accent: 'text-violet-700', pill: 'bg-violet-100 text-violet-700' },
  { bg: 'bg-amber-50/90 border-amber-200/80', accent: 'text-amber-700', pill: 'bg-amber-100 text-amber-800' },
  { bg: 'bg-teal-50/90 border-teal-200/80', accent: 'text-teal-700', pill: 'bg-teal-100 text-teal-700' },
  { bg: 'bg-indigo-50/90 border-indigo-200/80', accent: 'text-indigo-700', pill: 'bg-indigo-100 text-indigo-700' },
];

function getSubjectPalette(subjectCode) {
  const str = String(subjectCode || '');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return CARD_PALETTES[hash % CARD_PALETTES.length];
}

function formatSyncTime(iso) {
  if (!iso) return 'Not synced yet';
  try {
    const dt = new Date(iso);
    const diffMin = Math.floor((Date.now() - dt.getTime()) / 60000);
    if (diffMin < 1) return 'Synced just now';
    if (diffMin < 60) return `Synced ${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `Synced ${diffHr}h ago`;
    return `Synced ${dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
  } catch {
    return 'Synced recently';
  }
}

function formatLiveCountdown(startsAtIso) {
  if (!startsAtIso) return '';
  const diffSec = Math.max(0, Math.floor((new Date(startsAtIso).getTime() - Date.now()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  }
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function mapProfileSchoolCode(rawSchool) {
  const s = (rawSchool || '').toUpperCase();
  if (!s) return 'SOICT';
  for (const code of ['SOICT', 'SOBSC', 'SOVSAS', 'SOHSS', 'SOLJG', 'SOBT', 'SOE', 'SOM']) {
    if (s.includes(code)) return code;
  }
  return 'SOICT';
}

export default function TimeTablePage() {
  const { profile, refreshUser } = useAuth();

  const [schools, setSchools] = useState([]);
  const [branches, setBranches] = useState([]);
  const [programmes, setProgrammes] = useState([]);

  const [selectedSchool, setSelectedSchool] = useState(
    () => profile?.saved_timetable_school || mapProfileSchoolCode(profile?.school)
  );
  const [selectedDept, setSelectedDept] = useState(() => profile?.saved_timetable_dept || '');
  const [selectedProg, setSelectedProg] = useState(() => profile?.saved_timetable_programme || '');
  const [selectedSemester, setSelectedSemester] = useState('ALL');
  const [selectedSectionId, setSelectedSectionId] = useState(() => profile?.saved_timetable_section_id || '');

  const [schedule, setSchedule] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [savingPref, setSavingPref] = useState(false);
  const [error, setError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [viewMode, setViewMode] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'today' : 'weekly'
  );
  const [selectedDay, setSelectedDay] = useState('');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [highlightedSubject, setHighlightedSubject] = useState('');
  const [detailSlot, setDetailSlot] = useState(null);
  const [, setClockTick] = useState(0);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  // Live 1s countdown tick when next lecture is within 2 hours (15s otherwise)
  useEffect(() => {
    const t = setInterval(() => setClockTick((c) => c + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // 1. Load Schools
  useEffect(() => {
    let active = true;
    (async () => {
      setCatalogLoading(true);
      try {
        const res = await api.get('/timetable/schools/');
        if (!active) return;
        const list = res.data?.schools || [];
        setSchools(list);
        if (!selectedSchool && list.length > 0) {
          setSelectedSchool(list[0].code);
        }
      } catch {
        if (active) setError('Could not load schools from timetable service.');
      } finally {
        if (active) setCatalogLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // 2. Load Branches when School changes
  useEffect(() => {
    if (!selectedSchool) return;
    let active = true;
    (async () => {
      setError('');
      try {
        const res = await api.get(`/timetable/branches/?school=${encodeURIComponent(selectedSchool)}`);
        if (!active) return;
        const list = res.data?.branches || [];
        setBranches(list);
        if (list.length > 0 && !list.some((b) => b.code.toLowerCase() === selectedDept.toLowerCase())) {
          const profBranch = (profile?.branch || '').toUpperCase();
          const match = list.find((b) => b.code.toUpperCase() === profBranch);
          setSelectedDept(match ? match.code : list[0].code);
        }
      } catch {
        if (active) setBranches([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedSchool]);

  // 3. Load Programmes & Sections when School + Dept changes
  useEffect(() => {
    if (!selectedSchool || !selectedDept) return;
    let active = true;
    (async () => {
      try {
        const res = await api.get(
          `/timetable/programmes/?school=${encodeURIComponent(selectedSchool)}&dept=${encodeURIComponent(selectedDept)}`
        );
        if (!active) return;
        const progs = res.data?.programmes || [];
        setProgrammes(progs);

        const allSecs = progs.flatMap((p) => p.sections.map((s) => ({ ...s, progCode: p.code })));
        const savedStillHere = allSecs.find((s) => s.section_id === selectedSectionId);
        if (savedStillHere) {
          setSelectedProg(savedStillHere.progCode);
        } else if (progs.length > 0) {
          const preferredProg =
            progs.find((p) => p.code === selectedProg && p.sections.length > 0) ||
            progs.find((p) => p.sections.length > 0) ||
            progs[0];
          setSelectedProg(preferredProg.code);
          setSelectedSemester('ALL');
          if (preferredProg.sections.length > 0) {
            setSelectedSectionId(preferredProg.sections[0].section_id);
          } else {
            setSelectedSectionId('');
            setSchedule(null);
          }
        }
      } catch {
        if (active) setProgrammes([]);
      }
    })();
    return () => {
      active = false;
    };
  }, [selectedSchool, selectedDept]);

  const currentProgramme = useMemo(
    () => programmes.find((p) => p.code === selectedProg) || null,
    [programmes, selectedProg]
  );

  const availableSemesters = useMemo(() => currentProgramme?.semesters || [], [currentProgramme]);

  const filteredSections = useMemo(() => {
    const secs = currentProgramme?.sections || [];
    if (selectedSemester === 'ALL') return secs;
    return secs.filter((s) => s.semester_label === selectedSemester);
  }, [currentProgramme, selectedSemester]);

  // Ensure selectedSectionId stays valid when programme or semester changes
  useEffect(() => {
    if (!filteredSections.length) return;
    if (!filteredSections.some((s) => s.section_id === selectedSectionId)) {
      setSelectedSectionId(filteredSections[0].section_id);
    }
  }, [filteredSections, selectedSectionId]);

  // 4. Load Schedule when Section changes
  const fetchSchedule = async (sectionId = selectedSectionId) => {
    if (!sectionId) return;
    setScheduleLoading(true);
    setError('');
    try {
      const res = await api.get(
        `/timetable/schedule/?school=${encodeURIComponent(selectedSchool)}&dept=${encodeURIComponent(selectedDept)}&section=${encodeURIComponent(sectionId)}`
      );
      setSchedule(res.data);
      const todayCode = res.data?.live?.today_day;
      const days = res.data?.days || [];
      if (!selectedDay || !days.some((d) => d.day === selectedDay)) {
        const hasToday = days.find((d) => d.day === todayCode && d.has_classes);
        const firstActiveDay = days.find((d) => d.has_classes) || days[0];
        setSelectedDay(hasToday ? todayCode : (firstActiveDay?.day || 'Mon'));
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load timetable for the selected section.');
    } finally {
      setScheduleLoading(false);
    }
  };

  useEffect(() => {
    if (selectedSectionId) {
      fetchSchedule(selectedSectionId);
    }
  }, [selectedSectionId]);

  // Auto-refresh every 30 minutes while page stays open
  useEffect(() => {
    if (!selectedSectionId) return undefined;
    const interval = setInterval(() => {
      fetchSchedule(selectedSectionId);
    }, 30 * 60 * 1000);
    return () => clearInterval(interval);
  }, [selectedSectionId, selectedSchool, selectedDept]);

  const handleManualSync = async () => {
    if (!selectedSectionId || syncing) return;
    setSyncing(true);
    setError('');
    try {
      const res = await api.post('/timetable/sync/', {
        school: selectedSchool,
        dept: selectedDept,
        section: selectedSectionId,
      });
      if (res.data?.schedule) {
        setSchedule(res.data.schedule);
        showToast(res.data.synced ? 'Timetable synchronized with mygbu.in' : 'Showing cached timetable (portal offline)');
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'Synchronization failed. Retaining last cached timetable.');
    } finally {
      setSyncing(false);
    }
  };

  const isSavedToProfile =
    Boolean(selectedSectionId) && profile?.saved_timetable_section_id === selectedSectionId;

  const handleSavePreference = async () => {
    if (!selectedSectionId) return;
    setSavingPref(true);
    try {
      await api.patch('/timetable/preference/', {
        school: selectedSchool,
        department: selectedDept,
        programme: selectedProg,
        section_id: selectedSectionId,
        section_label: schedule?.section_code || selectedSectionId,
      });
      if (refreshUser) await refreshUser();
      showToast('Timetable saved to your profile & Home dashboard!');
    } catch {
      showToast('Could not save timetable preference.');
    } finally {
      setSavingPref(false);
    }
  };

  const activeTimeSlots = useMemo(() => {
    const allSlots = schedule?.time_slots || [];
    const days = schedule?.days || [];
    if (!allSlots.length || !days.length) return allSlots;
    // Show periods from I..VIII (or up to last busy period so empty 5:30-7:30 columns don't bloat grid unless used)
    let maxUsed = 8;
    days.forEach((d) => {
      (d.slots || []).forEach((s) => {
        if (!s.is_free && s.slot > maxUsed) maxUsed = s.slot;
      });
    });
    return allSlots.filter((s) => s.slot <= maxUsed);
  }, [schedule]);

  const activeDays = useMemo(() => {
    const days = schedule?.days || [];
    return days.filter((d) => d.day !== 'Sun' || d.has_classes);
  }, [schedule]);

  const activeDayObj = useMemo(
    () => (schedule?.days || []).find((d) => d.day === selectedDay) || activeDays[0] || null,
    [schedule, selectedDay, activeDays]
  );

  const filteredSubjects = useMemo(() => {
    const list = schedule?.subjects || [];
    const q = subjectSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.subject_code.toLowerCase().includes(q) ||
        s.subject_name.toLowerCase().includes(q) ||
        s.faculty_name.toLowerCase().includes(q) ||
        s.faculty_abr.toLowerCase().includes(q)
    );
  }, [schedule, subjectSearch]);

  const live = schedule?.live || {};
  const currentLec = live.current_lecture;
  const nextLec = live.next_lecture;

  return (
    <div className="min-h-screen bg-transparent text-slate-800 pb-14 print:pb-0">
      <div className="print:hidden">
        <Header />
      </div>

      <main className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-5 print:p-0">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start print:block">
          <div className="hidden md:block md:col-span-4 lg:col-span-3 sticky top-20 print:hidden">
            <LeftSidebar />
          </div>

          <PageReveal className="col-span-1 md:col-span-8 lg:col-span-9 space-y-5">
            {/* Top Header & Action Controls */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-rose-50 text-[#ee6963] flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                        {schedule?.display_title || 'University Time Table'}
                      </h1>
                      {schedule?.term_label && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-[#ee6963]">
                          {schedule.term_label}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                      <span>{formatSyncTime(schedule?.last_synced_at)}</span>
                      <span>•</span>
                      <a
                        href={schedule?.source_url || 'https://mygbu.in/schd/'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#ee6963] hover:underline font-medium"
                      >
                        Official Portal <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Action Toolbar */}
                <div className="flex items-center gap-2 flex-wrap print:hidden">
                  <button
                    type="button"
                    disabled={!selectedSectionId || savingPref}
                    onClick={handleSavePreference}
                    className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
                      isSavedToProfile
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-[#ee6963] hover:bg-[#db4d46] text-white shadow-xs'
                    }`}
                  >
                    {isSavedToProfile ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
                    <span>{isSavedToProfile ? 'Saved' : 'Save Mine'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!selectedSectionId || syncing}
                    onClick={handleManualSync}
                    className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
                    title="Sync latest from mygbu.in"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-[#ee6963]' : ''}`} />
                  </button>
                </div>
              </div>

              {toastMsg && (
                <div className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium flex items-center justify-between">
                  <span>{toastMsg}</span>
                </div>
              )}

              {/* Cascading Selectors: School -> Department -> Programme -> Semester -> Section */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1 print:hidden">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">School</label>
                  <select
                    value={selectedSchool}
                    onChange={(e) => {
                      setSelectedSchool(e.target.value);
                      setSelectedDept('');
                      setSelectedProg('');
                      setSelectedSectionId('');
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                  >
                    {schools.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Branch / Dept</label>
                  <select
                    value={selectedDept}
                    onChange={(e) => {
                      setSelectedDept(e.target.value);
                      setSelectedProg('');
                      setSelectedSectionId('');
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                  >
                    {branches.map((b) => (
                      <option key={b.code} value={b.code}>
                        {b.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Programme</label>
                  <select
                    value={selectedProg}
                    onChange={(e) => {
                      const nextProg = e.target.value;
                      setSelectedProg(nextProg);
                      setSelectedSemester('ALL');
                      const found = programmes.find((p) => p.code === nextProg);
                      setSelectedSectionId(found?.sections?.[0]?.section_id || '');
                    }}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                  >
                    {programmes.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Year / Sem</label>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                  >
                    <option value="ALL">All Years</option>
                    {availableSemesters.map((sem) => (
                      <option key={sem} value={sem}>
                        Year {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Section</label>
                  <select
                    value={selectedSectionId}
                    onChange={(e) => setSelectedSectionId(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                  >
                    {filteredSections.length === 0 ? (
                      <option value="">No sections</option>
                    ) : (
                      filteredSections.map((sec) => (
                        <option key={sec.section_id} value={sec.section_id}>
                          {sec.code}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              {/* Stale / Error Banner */}
              {(schedule?.stale || error) && (
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>{error || schedule?.warning}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fetchSchedule(selectedSectionId)}
                    className="px-3 py-1 rounded-lg bg-white border border-amber-300 text-xs font-bold hover:bg-amber-100 cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>

            {/* Live Lecture Status + Countdown */}
            {schedule && (currentLec || nextLec) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:hidden">
                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ee6963]">
                      <span className={`w-2 h-2 rounded-full ${currentLec ? 'bg-[#ee6963] animate-pulse' : 'bg-slate-300'}`} />
                      {currentLec ? 'Current Lecture' : `Today (${live.today_day})`}
                    </span>
                    {currentLec ? (
                      <>
                        <h3 className="text-sm font-bold text-slate-900 truncate mt-1">
                          {currentLec.entries?.[0]?.subject_name || currentLec.entries?.[0]?.subject_code}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {currentLec.display_range} • {currentLec.entries?.[0]?.room || 'Room TBA'} • {currentLec.entries?.[0]?.faculty_name}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">
                        No class running right now.
                      </p>
                    )}
                  </div>
                  {currentLec && (
                    <span className="px-2.5 py-1 rounded-xl bg-rose-50 text-[#ee6963] text-xs font-bold shrink-0">
                      {currentLec.minutes_remaining}m left
                    </span>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                      <Calendar className="w-3 h-3" />
                      {nextLec?.is_today ? 'Next Lecture Today' : `Next Class (${nextLec?.day || ''})`}
                    </span>
                    {nextLec ? (
                      <>
                        <h3 className="text-sm font-bold text-slate-900 truncate mt-1">
                          {nextLec.entries?.[0]?.subject_name || nextLec.entries?.[0]?.subject_code}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {nextLec.display_range} • {nextLec.entries?.[0]?.room || 'Room TBA'} • {nextLec.entries?.[0]?.faculty_name}
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">No upcoming lectures found.</p>
                    )}
                  </div>
                  {nextLec?.starts_at && (
                    <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold font-mono shrink-0">
                      {formatLiveCountdown(nextLec.starts_at)}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* View Tabs (Today / Weekly) */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                <div className="inline-flex p-1 rounded-2xl bg-slate-100 self-start">
                  <button
                    type="button"
                    onClick={() => setViewMode('today')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === 'today' ? 'bg-white text-[#ee6963] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Day / Today View
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('weekly')}
                    className={`px-4 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === 'weekly' ? 'bg-white text-[#ee6963] shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Weekly Grid
                  </button>
                </div>

                {viewMode === 'today' && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {activeDays.map((d) => {
                      const isToday = d.day === live.today_day;
                      const isSel = d.day === activeDayObj?.day;
                      return (
                        <button
                          key={d.day}
                          type="button"
                          onClick={() => setSelectedDay(d.day)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1 ${
                            isSel
                              ? 'bg-[#ee6963] text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <span>{d.day}</span>
                          {isToday && (
                            <span className={`w-1.5 h-1.5 rounded-full ${isSel ? 'bg-white' : 'bg-[#ee6963]'}`} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Loading Skeleton */}
              {catalogLoading || scheduleLoading ? (
                <div className="space-y-3 py-2">
                  {[1, 2, 3, 4].map((i) => (
                    <SkeletonShimmer key={i} className="h-16 w-full rounded-2xl" />
                  ))}
                </div>
              ) : !schedule ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Select a School, Branch, Programme, and Section to view its live timetable.
                </div>
              ) : viewMode === 'today' ? (
                /* Chronological Day / Mobile View */
                <div className="space-y-2.5">
                  {!activeDayObj || !activeDayObj.has_classes ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      No classes scheduled on {activeDayObj?.day || 'this day'}.
                    </div>
                  ) : (
                    (() => {
                      const slots = activeDayObj.slots || [];
                      const blocks = activeDayObj.blocks || [];
                      const blockByStart = new Map(blocks.map((b) => [b.start_slot, b]));
                      const skipSlots = new Set();
                      blocks.forEach((b) => {
                        for (let s = b.start_slot + 1; s <= b.end_slot; s += 1) skipSlots.add(s);
                      });

                      const timelineItems = [];
                      slots.forEach((slotObj) => {
                        if (skipSlots.has(slotObj.slot)) return;
                        const blk = blockByStart.get(slotObj.slot);
                        if (blk) {
                          timelineItems.push({ kind: 'class', key: `c-${blk.start_slot}`, data: blk });
                        } else if (slotObj.is_free_period) {
                          timelineItems.push({ kind: 'free', key: `f-${slotObj.slot}`, data: slotObj });
                        }
                      });

                      return timelineItems.map((item) => {
                        if (item.kind === 'free') {
                          const f = item.data;
                          return (
                            <div
                              key={item.key}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-500"
                            >
                              <div className="flex items-center gap-2">
                                <Coffee className="w-3.5 h-3.5 text-amber-500" />
                                <span className="font-medium">
                                  {f.is_lunch_window ? 'Free / Lunch Window' : 'Free Period'}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-slate-400">{f.display_range}</span>
                            </div>
                          );
                        }

                        const blk = item.data;
                        const isLiveNow =
                          activeDayObj.day === live.today_day &&
                          currentLec?.start_slot === blk.start_slot;
                        const mainEntry = blk.entries?.[0];
                        const palette = getSubjectPalette(mainEntry?.subject_code);
                        const isHighlighted =
                          highlightedSubject &&
                          blk.entries?.some((e) => e.subject_code === highlightedSubject);

                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setDetailSlot({ day: activeDayObj.day, block: blk })}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${palette.bg} ${
                              isLiveNow ? 'ring-2 ring-[#ee6963] shadow-sm' : 'hover:shadow-sm'
                            } ${isHighlighted ? 'ring-2 ring-indigo-500' : ''}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${palette.pill}`}>
                                    {blk.session_type}
                                  </span>
                                  {isLiveNow && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ee6963] text-white inline-flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                      NOW
                                    </span>
                                  )}
                                  <span className="text-[11px] font-mono text-slate-500">
                                    {blk.display_range}
                                  </span>
                                </div>

                                {blk.entries.map((entry, idx) => (
                                  <div key={idx} className={idx > 0 ? 'pt-1.5 mt-1.5 border-t border-black/5' : ''}>
                                    <div className="text-sm font-bold text-slate-900">
                                      {entry.subject_name}{' '}
                                      <span className={`text-xs font-mono ${palette.accent}`}>
                                        ({entry.subject_code}{entry.group ? ` • ${entry.group}` : ''})
                                      </span>
                                    </div>
                                    <div className="text-xs text-slate-600 flex items-center gap-3 flex-wrap mt-0.5">
                                      {entry.faculty_name && (
                                        <span className="inline-flex items-center gap-1">
                                          <UserCheck className="w-3 h-3" /> {entry.faculty_name} ({entry.faculty_abr})
                                        </span>
                                      )}
                                      {entry.room && (
                                        <span className="inline-flex items-center gap-1 font-semibold">
                                          <MapPin className="w-3 h-3" /> {entry.room}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </button>
                        );
                      });
                    })()
                  )}
                </div>
              ) : (
                /* Desktop Weekly Calendar Grid */
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse min-w-[780px] text-left">
                    <thead>
                      <tr className="border-b border-slate-100">
                        <th className="py-2.5 px-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider w-16">
                          Day
                        </th>
                        {activeTimeSlots.map((ts) => {
                          const isCurrentSlot =
                            live.current_time &&
                            ts.start_time &&
                            ts.end_time &&
                            ts.start_time <= live.current_time &&
                            live.current_time < ts.end_time;
                          return (
                            <th
                              key={ts.slot}
                              className={`py-2 px-1.5 text-center border-l border-slate-100 ${
                                isCurrentSlot ? 'bg-rose-50/70' : ''
                              }`}
                            >
                              <div className={`text-xs font-bold ${isCurrentSlot ? 'text-[#ee6963]' : 'text-slate-800'}`}>
                                {ts.roman}
                              </div>
                              <div className="text-[10px] font-medium text-slate-400 whitespace-nowrap">
                                {ts.raw_range}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeDays.map((dayObj) => {
                        const isTodayRow = dayObj.day === live.today_day;
                        const blocks = dayObj.blocks || [];
                        const blockByStart = new Map(blocks.map((b) => [b.start_slot, b]));
                        const skipSet = new Set();
                        blocks.forEach((b) => {
                          for (let s = b.start_slot + 1; s <= b.end_slot; s += 1) skipSet.add(s);
                        });

                        return (
                          <tr
                            key={dayObj.day}
                            className={isTodayRow ? 'bg-rose-50/20' : 'hover:bg-slate-50/40'}
                          >
                            <th className="py-3 px-2 align-middle">
                              <div className="flex items-center gap-1.5">
                                <span className={`text-xs font-bold ${isTodayRow ? 'text-[#ee6963]' : 'text-slate-700'}`}>
                                  {dayObj.day}
                                </span>
                                {isTodayRow && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#ee6963]" />
                                )}
                              </div>
                            </th>

                            {activeTimeSlots.map((ts) => {
                              if (skipSet.has(ts.slot)) return null;
                              const blk = blockByStart.get(ts.slot);
                              const slotObj = (dayObj.slots || []).find((s) => s.slot === ts.slot);

                              if (!blk) {
                                return (
                                  <td key={ts.slot} className="p-1 border-l border-slate-100 align-middle text-center">
                                    {slotObj?.is_lunch_window ? (
                                      <div className="py-2 px-1 rounded-xl border border-dashed border-amber-200/80 bg-amber-50/30 text-[10px] font-medium text-amber-700/80">
                                        Lunch
                                      </div>
                                    ) : slotObj?.is_free_period ? (
                                      <div className="py-2 px-1 rounded-xl text-[10px] text-slate-300 font-medium">
                                        Free
                                      </div>
                                    ) : (
                                      <div className="h-10" />
                                    )}
                                  </td>
                                );
                              }

                              const first = blk.entries?.[0];
                              const palette = getSubjectPalette(first?.subject_code);
                              const isLiveCell = isTodayRow && currentLec?.start_slot === blk.start_slot;
                              const isHighlighted =
                                highlightedSubject &&
                                blk.entries?.some((e) => e.subject_code === highlightedSubject);

                              return (
                                <td
                                  key={ts.slot}
                                  colSpan={blk.span}
                                  className="p-1 border-l border-slate-100 align-top"
                                >
                                  <button
                                    type="button"
                                    onClick={() => setDetailSlot({ day: dayObj.day, block: blk })}
                                    className={`w-full text-left p-2 rounded-xl border transition-all cursor-pointer ${palette.bg} ${
                                      isLiveCell ? 'ring-2 ring-[#ee6963] shadow-xs' : 'hover:shadow-xs'
                                    } ${isHighlighted ? 'ring-2 ring-indigo-500' : ''}`}
                                  >
                                    <div className="flex items-center justify-between gap-1 mb-0.5">
                                      <span className={`text-[10px] font-extrabold ${palette.accent}`}>
                                        {first?.subject_code}
                                        {blk.entries.length > 1 ? ` / ${blk.entries[1].subject_code}` : ''}
                                      </span>
                                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase ${palette.pill}`}>
                                        {blk.session_type === 'lab' ? 'Lab' : 'Lec'}
                                      </span>
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-900 line-clamp-1">
                                      {first?.subject_name}
                                    </div>
                                    <div className="text-[10px] text-slate-500 truncate mt-0.5">
                                      {blk.entries.map((e) => `${e.faculty_abr}${e.room ? ` • ${e.room}` : ''}${e.group ? ` (${e.group})` : ''}`).join(' | ')}
                                    </div>
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Subject & Faculty Directory (from Official Remarks Table) */}
            {schedule?.subjects?.length > 0 && (
              <div className="bg-white rounded-3xl border border-slate-100 shadow-xs p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-[#ee6963]" />
                    <h2 className="text-sm sm:text-base font-bold text-slate-900">
                      Subjects &amp; Faculty ({schedule.subjects.length})
                    </h2>
                  </div>

                  <div className="relative w-full sm:w-64 print:hidden">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={subjectSearch}
                      onChange={(e) => setSubjectSearch(e.target.value)}
                      placeholder="Filter subject or faculty..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-[#ee6963]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredSubjects.map((sub, idx) => {
                    const palette = getSubjectPalette(sub.subject_code);
                    const active = highlightedSubject === sub.subject_code;
                    return (
                      <button
                        key={`${sub.subject_code}-${sub.faculty_abr}-${idx}`}
                        type="button"
                        onClick={() =>
                          setHighlightedSubject((prev) =>
                            prev === sub.subject_code ? '' : sub.subject_code
                          )
                        }
                        className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${palette.bg} ${
                          active ? 'ring-2 ring-indigo-500 shadow-xs' : 'hover:shadow-xs'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-extrabold font-mono ${palette.accent}`}>
                            {sub.subject_code}
                          </span>
                          {sub.credits && (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${palette.pill}`}>
                              Credits: {sub.credits}
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-slate-900 mt-1">
                          {sub.subject_name}
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1.5 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 truncate">
                            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                            {sub.faculty_name} ({sub.faculty_abr})
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </PageReveal>
        </div>
      </main>

      {/* Lecture Detail Modal */}
      <MotionModal
        isOpen={Boolean(detailSlot)}
        onClose={() => setDetailSlot(null)}
        maxWidth="max-w-md"
      >
        {detailSlot && (
          <div className="w-full bg-white rounded-3xl shadow-2xl border border-slate-100 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#ee6963]">
                  {detailSlot.day} • {detailSlot.block.display_range}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5 capitalize">
                  {detailSlot.block.session_type} Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailSlot(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {detailSlot.block.entries.map((entry, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold font-mono text-[#ee6963]">
                      {entry.subject_code}
                      {entry.group ? ` • ${entry.group}` : ''}
                    </span>
                    {entry.credits && (
                      <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-bold text-slate-600">
                        Credits: {entry.credits}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{entry.subject_name}</div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {entry.faculty_name} ({entry.faculty_abr})
                    </span>
                  </div>
                  {entry.room && (
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>Room: {entry.room}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </MotionModal>
    </div>
  );
}
