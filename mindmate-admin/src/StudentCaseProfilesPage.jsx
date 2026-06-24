import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, ArrowLeft, Bell, BookOpen, Brain, Briefcase,
  Calendar, CheckCircle, ChevronDown, ChevronLeft, ChevronRight,
  Clock, Download, Edit2, Eye, FileText, Filter, Flag, Globe,
  MessageCircle, MessageSquare, MoreVertical, Pencil, Plus,
  Search, Shield, Star, Trash2, TrendingDown, TrendingUp, User,
  Users, X, XCircle, Activity, ClipboardList, Printer, RefreshCw,
} from 'lucide-react';
import {
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell, RadarChart, Radar,
  PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { useParams } from 'react-router-dom';
import {
  CASE_STATUS_STYLES, RISK_LEVEL_STYLES, PRIORITY_STYLES,
  APPOINTMENT_STATUS_STYLES, INTERVENTION_STATUS_STYLES, SEVERITY_STYLES,
  TIMELINE_TYPE_CONFIG, subscribeStudentCaseProfiles, updateCaseStatus,
  updateCaseProfile, createCaseProfile, saveCounselorCaseNote, updateCounselorCaseNote, deleteCounselorCaseNote,
  fmtDate, fmtDatetime, getRiskLevel,
} from './firestoreStudentCaseProfiles';
import { subscribeStudentAdminMessages } from './firestoreStudentChat';
import { ALL_DEPARTMENTS_OPTION, DepartmentSelect, getDepartmentLabel } from './departmentOptions';
import { ConfirmModal } from './uiActions';

//  Constants 

const DETAIL_TABS = [
  'Overview', 'NLP Findings', 'Assessments', 'Referrals',
  'MindSpace Activity', 'Appointments', 'Notes', 'Intervention Plan', 'Timeline',
];

const RISK_COLORS = {
  Critical: '#dc2626', High: '#ea580c', Moderate: '#d97706', Low: '#16a34a',
};

const PIE_COLORS = ['#ef4444', '#16a34a', '#3b82f6', '#8b5cf6', '#f97316'];

//  Small helpers 

function Avatar({ name, photo, size = 10 }) {
  return (
    <img
      src={photo || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=16a34a&color=fff&size=80`}
      alt={name}
      className={`w-${size} h-${size} rounded-full object-cover border-2 border-slate-200 flex-shrink-0`}
      onError={e => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=16a34a&color=fff&size=80`; }}
    />
  );
}

function Badge({ label, styles }) {
  if (!styles) return <span className="text-xs text-slate-400">{label}</span>;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles.bg} ${styles.text} ${styles.border}`}>
      {label}
    </span>
  );
}

function ScoreBar({ score, max = 100, color = '#16a34a' }) {
  return (
    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${(score / max) * 100}%`, background: color }} />
    </div>
  );
}

function TrendBadge({ trend }) {
  if (trend === 'Improving') return <span className="flex items-center gap-1 text-xs text-green-600 font-medium"><TrendingUp size={12} />Improving</span>;
  if (trend === 'Declining') return <span className="flex items-center gap-1 text-xs text-red-500 font-medium"><TrendingDown size={12} />Declining</span>;
  return <span className="text-xs text-slate-400 font-medium"> Stable</span>;
}

function SectionTitle({ children }) {
  return <h3 className="text-sm font-semibold text-slate-700 mb-3">{children}</h3>;
}

//  Note Modal 

function NoteModal({ mode, note, onSave, onClose }) {
  const [title, setTitle] = useState(note?.title || '');
  const [body, setBody]   = useState(note?.body || '');
  const [priority, setPriority] = useState(note?.priority || 'Medium');

  function handleSave() {
    if (!title.trim() || !body.trim()) return;
    onSave({ title: title.trim(), body: body.trim(), priority });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(15,23,42,0.5)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">{mode === 'add' ? 'Add Counselor Note' : 'Edit Note'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Title</label>
            <input
              value={title} onChange={e => setTitle(e.target.value)} placeholder="Note title"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Notes</label>
            <textarea
              value={body} onChange={e => setBody(e.target.value)} rows={4} placeholder="Write your observations"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Priority</label>
            <div className="flex gap-2">
              {['Low', 'Medium', 'High', 'Urgent'].map(p => {
                const s = PRIORITY_STYLES[p];
                return (
                  <button
                    key={p} onClick={() => setPriority(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      priority === p ? `${s.bg} ${s.text} ${s.border}` : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                    }`}
                  >{p}</button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">Cancel</button>
          <button onClick={handleSave} disabled={!title.trim() || !body.trim()} className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed">
            {mode === 'add' ? 'Add Note' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

//  Intervention Modal 

function InterventionModal({ plan, counselor, onSave, onClose }) {
  const [form, setForm] = useState({
    type: plan?.type || '',
    assignedCounselor: plan?.assignedCounselor || counselor || '',
    objectives: plan?.objectives?.join('\n') || '',
    followUpSchedule: plan?.followUpSchedule || '',
    progressStatus: plan?.progressStatus || 'Planned',
    targetCompletion: plan?.targetCompletion || '',
    startDate: plan?.startDate || new Date().toISOString().slice(0, 10),
  });

  function handleSave() {
    onSave({
      ...form,
      objectives: form.objectives.split('\n').map(s => s.trim()).filter(Boolean),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ backgroundColor: 'rgba(15,23,42,0.5)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">{plan ? 'Edit Intervention Plan' : 'Create Intervention Plan'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-3 overflow-y-auto">
          {[
            { label: 'Intervention Type', key: 'type', placeholder: 'e.g. Individual Counseling & Academic Support' },
            { label: 'Assigned Counselor', key: 'assignedCounselor', placeholder: 'Counselor name' },
            { label: 'Follow-up Schedule', key: 'followUpSchedule', placeholder: 'e.g. Weekly sessions every Monday at 1:00 PM' },
          ].map(f => (
            <div key={f.key}>
              <label className="text-xs font-semibold text-slate-500 block mb-1">{f.label}</label>
              <input value={form[f.key]} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          ))}
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Objectives (one per line)</label>
            <textarea value={form.objectives} onChange={e => setForm(p => ({ ...p, objectives: e.target.value }))}
              rows={4} placeholder="Enter each objective on a new line"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Start Date</label>
              <input type="date" value={form.startDate} onChange={e => setForm(p => ({ ...p, startDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Target Completion</label>
              <input type="date" value={form.targetCompletion} onChange={e => setForm(p => ({ ...p, targetCompletion: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Progress Status</label>
            <div className="flex gap-2 flex-wrap">
              {['Planned', 'Active', 'Completed', 'Cancelled'].map(s => {
                const st = INTERVENTION_STATUS_STYLES[s];
                return (
                  <button key={s} onClick={() => setForm(p => ({ ...p, progressStatus: s }))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      form.progressStatus === s ? `${st.bg} ${st.text} ${st.border}` : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                    }`}
                  >{s}</button>
                );
              })}
            </div>
          </div>
        </div>
        <div className="flex gap-2 px-5 py-4 border-t border-slate-100">
          <button onClick={onClose} className="flex-1 px-4 py-2 text-sm font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50">Cancel</button>
          <button onClick={handleSave} className="flex-1 px-4 py-2 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg">
            {plan ? 'Update Plan' : 'Create Plan'}
          </button>
        </div>
      </div>
    </div>
  );
}

//  Main Page 

export default function StudentCaseProfilesPage({
  focusStudentId,
  focusStudent,
  onFocusConsumed,
  onMessageStudent,
  onCreateAppointment,
}) {
  const { studentId: routeStudentId } = useParams();
  const [profiles, setProfiles]     = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [selected, setSelected]     = useState(null);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [missingFocusId, setMissingFocusId] = useState(null);
  const [creatingFocusedProfile, setCreatingFocusedProfile] = useState(false);
  const [activeTab, setActiveTab]   = useState('Overview');
  const [search, setSearch]         = useState('');
  const [filterStatus, setFilterStatus]   = useState('All');
  const [filterRisk, setFilterRisk]       = useState('All');
  const [filterDepartment, setFilterDepartment] = useState(ALL_DEPARTMENTS_OPTION);
  // Local state for editable sections
  const [localNotes, setLocalNotes]       = useState([]);
  const [localPlan, setLocalPlan]         = useState(null);
  const [noteModal, setNoteModal]         = useState(null); // null | { mode, note }
  const [planModal, setPlanModal]         = useState(false);
  const [caseStatusDropdown, setCaseStatusDropdown] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmSaving, setConfirmSaving] = useState(false);

  useEffect(() => {
    const unsub = subscribeStudentCaseProfiles(
      data => {
        setProfiles(data);
        setLoading(false);
        setSelected(prev => {
          if (!prev) return prev;
          return data.find(p => p.id === prev.id || p.studentId === prev.studentId) || prev;
        });
      },
      err  => { setError('Unable to load student case profiles.'); setLoading(false); }
    );
    return unsub;
  }, []);

  useEffect(() => {
    const unsub = subscribeStudentAdminMessages(
      setChatMessages,
      err => console.warn('student chat messages:', err?.message),
    );
    return unsub;
  }, []);

  useEffect(() => {
    console.log('[Student Case Profiles] route param:', routeStudentId || null);
  }, [routeStudentId]);

  useEffect(() => {
    const targetStudentId = focusStudentId || routeStudentId;
    if (!targetStudentId) {
      setMissingFocusId(null);
      setIsProfileDrawerOpen(false);
      return;
    }
    const match = profiles.find(
      p => String(p.studentId) === String(targetStudentId) ||
        String(p.uid) === String(targetStudentId) ||
        String(p.id) === String(targetStudentId) ||
        String(p.studentNumber) === String(targetStudentId)
    );
    if (match) {
      if (String(selected?.studentId || selected?.id) !== String(match.studentId || match.id)) {
        setSelected(match);
      }
      setIsProfileDrawerOpen(true);
      setMissingFocusId(null);
      console.log('[Student Case Profiles] loaded profile:', match);
      console.log('[Student Case Profiles] drawer open state:', true);
      onFocusConsumed?.();
    } else if (!loading) {
      setMissingFocusId(targetStudentId);
      setIsProfileDrawerOpen(false);
      console.log('[Student Case Profiles] loaded profile:', null);
      console.log('[Student Case Profiles] drawer open state:', false);
    }
  }, [focusStudentId, routeStudentId, profiles, loading, selected?.studentId, selected?.id, onFocusConsumed]);

  // Sync local state when a student is selected or live data refreshes
  useEffect(() => {
    if (selected) {
      setLocalNotes([...(selected.counselorNotes || [])]);
      setLocalPlan(selected.interventionPlan || null);
    }
  }, [selected?.id, selected?.counselorNotes, selected?.interventionPlan]);

  useEffect(() => {
    if (selected) setActiveTab('Overview');
  }, [selected?.id]);

  //  Notes CRUD 
  async function addNote({ title, body, priority }) {
    if (!selected?.studentId) return;
    try {
      await saveCounselorCaseNote(selected.studentId, {
        title, body, priority, author: 'Counselor Admin',
      });
      setNoteModal(null);
    } catch (err) {
      console.error('addNote:', err);
    }
  }

  async function editNote(noteId, updates) {
    try {
      await updateCounselorCaseNote(noteId, updates);
      setNoteModal(null);
    } catch (err) {
      console.error('editNote:', err);
    }
  }

  async function deleteNote(noteId) {
    try {
      await deleteCounselorCaseNote(noteId);
    } catch (err) {
      console.error('deleteNote:', err);
    }
  }

  async function runConfirmAction() {
    if (!confirmAction) return;
    setConfirmSaving(true);
    try {
      await confirmAction.run();
      setConfirmAction(null);
    } finally {
      setConfirmSaving(false);
    }
  }

  //  Case Status Update 
  async function handleStatusChange(status) {
    if (!selected) return;
    try {
      await updateCaseStatus(selected.id, status, selected.studentId);
    } catch (err) {
      console.error('updateCaseStatus:', err);
    }
    setSelected(prev => ({ ...prev, caseStatus: status }));
    setProfiles(prev => prev.map(p => p.id === selected.id ? { ...p, caseStatus: status } : p));
    setCaseStatusDropdown(false);
  }

  async function saveInterventionPlan(plan) {
    if (!selected) return;
    try {
      await updateCaseProfile(selected.id, { interventionPlan: plan }, selected.studentId);
      setLocalPlan(plan);
      setSelected(prev => ({ ...prev, interventionPlan: plan }));
      setPlanModal(false);
    } catch (err) {
      console.error('saveInterventionPlan:', err);
    }
  }

  async function createFocusedCaseProfile() {
    const targetId = focusStudentId || focusStudent?.id || focusStudent?.uid || focusStudent?.studentId;
    if (!targetId) return;
    setCreatingFocusedProfile(true);
    setError(null);
    try {
      await createCaseProfile({
        studentId: targetId,
        studentName: focusStudent?.studentName || focusStudent?.name || 'Unknown Student',
        studentNumber: focusStudent?.studentNumber || focusStudent?.studentId || '',
        email: focusStudent?.email || '',
        department: focusStudent?.department || focusStudent?.course || focusStudent?.program || '',
        course: focusStudent?.course || focusStudent?.department || focusStudent?.program || '',
        yearLevel: focusStudent?.yearLevel || '',
        caseStatus: 'Monitoring',
        source: 'student_chat_profile_view',
      });
      setMissingFocusId(null);
    } catch (err) {
      console.error('createFocusedCaseProfile:', err);
      setError('Unable to create case profile for this student.');
    } finally {
      setCreatingFocusedProfile(false);
    }
  }

  //  Filtered List 
  const filteredProfiles = useMemo(() => {
    let list = profiles;
    if (filterStatus !== 'All') list = list.filter(p => p.caseStatus === filterStatus);
    if (filterRisk !== 'All')   list = list.filter(p => p.riskLevel === filterRisk);
    if (filterDepartment !== ALL_DEPARTMENTS_OPTION) list = list.filter(p => getDepartmentLabel(p, '') === filterDepartment);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.studentName?.toLowerCase().includes(q) ||
        p.studentNumber?.toLowerCase().includes(q) ||
        getDepartmentLabel(p, '').toLowerCase().includes(q) ||
        p.assignedCounselor?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [profiles, filterStatus, filterRisk, filterDepartment, search]);

  //  CSV Export 
  function exportCSV() {
    if (!selected) return;
    const lines = [
      `Student Case Report  ${selected.studentName}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      `Student Number: ${selected.studentNumber}`,
      `Department: ${getDepartmentLabel(selected, '')} | Year: ${selected.yearLevel}`,
      `Email: ${selected.email}`,
      `Risk Level: ${selected.riskLevel} (${selected.riskScore}/100)`,
      `Case Status: ${selected.caseStatus}`,
      `Assigned Counselor: ${selected.assignedCounselor}`,
      '',
      'SCORE BREAKDOWN',
      `Mood Score: ${selected.moodScore}/100`,
      `NLP Score: ${selected.nlpScore}/100`,
      `Self-Assessment Score: ${selected.selfAssessmentScore}/100`,
      `Teacher Referral Score: ${selected.teacherReferralScore}/100`,
      `MindSpace Score: ${selected.mindSpaceScore}/100`,
    ];
    const csv = lines.join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/plain' }));
    const a = document.createElement('a'); a.href = url;
    a.download = `case-report-${selected.studentNumber}.txt`; a.click();
    URL.revokeObjectURL(url);
  }

  //  Render: List View 
  if (!selected) {
    const allStatuses  = ['All', ...new Set(profiles.map(p => p.caseStatus))];
    const allRisks     = ['All', 'Critical', 'High', 'Moderate', 'Low'];

    return (
      <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">
        <div className="p-6 space-y-5 max-w-[1400px] mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Student Case Profiles</h1>
              <p className="text-sm text-slate-500 mt-0.5">Centralized student mental health case management system</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">{profiles.length} total cases</span>
              <button
                onClick={missingFocusId ? createFocusedCaseProfile : undefined}
                disabled={missingFocusId && creatingFocusedProfile}
                className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
              >
                <Plus size={16} />{creatingFocusedProfile ? 'Creating...' : 'Create Case Profile'}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700">{error}</div>
          )}

          {missingFocusId && (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <p className="text-sm font-extrabold text-green-900">Create case profile for this student</p>
                  <p className="mt-1 text-sm text-green-800">
                    {focusStudent?.name || focusStudent?.studentName || 'Selected student'} does not have a case profile yet.
                    Create one now so this page can open their live profile directly.
                  </p>
                  <p className="mt-1 text-xs font-semibold text-green-700">
                    Student ID: {focusStudent?.studentNumber || focusStudent?.studentId || missingFocusId}
                    {focusStudent?.email ? `  ${focusStudent.email}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={createFocusedCaseProfile}
                  disabled={creatingFocusedProfile}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus size={16} /> {creatingFocusedProfile ? 'Creating...' : 'Create Case Profile'}
                </button>
              </div>
            </div>
          )}

          {/* Summary strip */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Cases',         value: profiles.length,                              color: 'text-slate-700', bg: 'bg-white' },
              { label: 'Critical Cases',      value: profiles.filter(p => p.riskLevel === 'Critical').length, color: 'text-red-700', bg: 'bg-red-50' },
              { label: 'Ongoing Intervention',value: profiles.filter(p => p.caseStatus === 'Ongoing Intervention').length, color: 'text-orange-700', bg: 'bg-orange-50' },
              { label: 'Resolved',            value: profiles.filter(p => p.caseStatus === 'Resolved').length, color: 'text-green-700', bg: 'bg-green-50' },
            ].map((c, i) => (
              <div key={i} className={`${c.bg} border border-slate-200 rounded-xl p-4 shadow-sm`}>
                <p className="text-xs text-slate-500 mb-1">{c.label}</p>
                <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search student name, number, counselor"
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
              className="px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500">
              {allStatuses.map(s => <option key={s}>{s}</option>)}
            </select>
            <select value={filterRisk} onChange={e => setFilterRisk(e.target.value)}
              className="px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500">
              {allRisks.map(r => <option key={r}>{r}</option>)}
            </select>
            <DepartmentSelect
              includeAll
              value={filterDepartment}
              onChange={setFilterDepartment}
              className="px-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 max-w-full"
              style={{ minWidth: 220 }}
            />
          </div>

          {/* Case Cards Grid */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse">
                  <div className="flex gap-3 mb-4">
                    <div className="w-12 h-12 bg-slate-200 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-slate-200 rounded w-3/4" />
                      <div className="h-3 bg-slate-100 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-2 bg-slate-100 rounded w-full mb-2" />
                  <div className="h-8 bg-slate-100 rounded" />
                </div>
              ))}
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 py-24 text-center">
              <Shield size={40} className="mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-semibold text-slate-700 mb-2">No Student Case Profile Found</h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
                Case profiles appear here when students log activity in the MindMate app  such as teacher referrals, NLP alerts, self-assessment concerns, low mood patterns, or flagged MindSpace posts.
              </p>
              <button
                onClick={missingFocusId ? createFocusedCaseProfile : undefined}
                disabled={!missingFocusId || creatingFocusedProfile}
                className="px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-slate-300 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {creatingFocusedProfile ? 'Creating...' : 'Create Case Profile'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProfiles.map(profile => {
                const rl  = RISK_LEVEL_STYLES[profile.riskLevel]  || RISK_LEVEL_STYLES.Low;
                const cst = CASE_STATUS_STYLES[profile.caseStatus] || CASE_STATUS_STYLES.Monitoring;
                return (
                  <div key={profile.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md hover:border-green-300 transition-all cursor-pointer group"
                    onClick={() => setSelected(profile)}
                  >
                    <div className="flex items-start gap-3 mb-4">
                      <Avatar name={profile.studentName} photo={profile.profilePhoto} size={12} />
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-slate-900 truncate group-hover:text-green-700 transition-colors">{profile.studentName}</h3>
                        <p className="text-xs text-slate-400">{profile.studentNumber}  {profile.yearLevel}</p>
                        <p className="text-xs text-slate-400 truncate">{getDepartmentLabel(profile, '')}</p>
                      </div>
                      <Badge label={profile.riskLevel} styles={rl} />
                    </div>

                    {/* Risk bar */}
                    <div className="mb-3">
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs text-slate-400">Overall Risk Score</span>
                        <span className={`text-sm font-bold ${rl.text}`}>{profile.riskScore}/100</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${profile.riskScore}%`, background: RISK_COLORS[profile.riskLevel] || '#16a34a' }} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <Badge label={profile.caseStatus} styles={cst} />
                      <div className="flex items-center gap-1 text-xs text-slate-400">
                        <User size={11} />
                        <span className="truncate max-w-[100px]">{profile.assignedCounselor || 'Unassigned'}</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-400">
                      <span>Updated {fmtDate(profile.updatedAt)}</span>
                      <span className="text-green-600 font-semibold group-hover:underline">View Profile </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  //  Render: Detail View 
  const p  = selected;
  const rl = RISK_LEVEL_STYLES[p.riskLevel]  || RISK_LEVEL_STYLES.Low;
  const cs = CASE_STATUS_STYLES[p.caseStatus] || CASE_STATUS_STYLES.Monitoring;
  const recentSageMessages = chatMessages
    .filter(msg => (
      String(msg.studentId) === String(p.studentId) ||
      String(msg.studentId) === String(p.id) ||
      String(msg.studentNumber) === String(p.studentNumber)
    ))
    .slice()
    .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0))
    .slice(0, 4);

  const breakdownData = [
    { name: 'NLP Score (20%)',        value: Math.round(p.nlpScore * 0.20),            raw: p.nlpScore },
    { name: 'Mood Score (10%)',        value: Math.round(p.moodScore * 0.10),           raw: p.moodScore },
    { name: 'Self-Assessment (25%)',   value: Math.round(p.selfAssessmentScore * 0.25), raw: p.selfAssessmentScore },
    { name: 'Teacher Referral (15%)',  value: Math.round(p.teacherReferralScore * 0.15),raw: p.teacherReferralScore },
    { name: 'MindSpace Score (15%)',   value: Math.round(p.mindSpaceScore * 0.15),      raw: p.mindSpaceScore },
  ];

  const radarData = p.selfAssessment?.categories ? Object.values(p.selfAssessment.categories).map(c => ({
    subject: c.label.replace(' Well-being', ''), value: c.score, max: c.max,
  })) : [];

  const summaryCards = [
    { label: 'Overall Risk Score',   value: `${p.riskScore}/100`, sub: p.riskLevel,           tab: 'Overview',         color: rl.text, bg: 'bg-white' },
    { label: 'Total NLP Alerts',     value: p.alertHistory?.length || 0, sub: 'View Details', tab: 'NLP Findings',     color: 'text-slate-700', bg: 'bg-white' },
    { label: 'Teacher Referrals',    value: p.teacherReferrals?.length || 0, sub: 'View Details', tab: 'Referrals',    color: 'text-slate-700', bg: 'bg-white' },
    { label: 'Self-Assessment Score',value: `${p.selfAssessmentScore}/100`, sub: getRiskLevel(p.selfAssessmentScore), tab: 'Assessments', color: RISK_LEVEL_STYLES[getRiskLevel(p.selfAssessmentScore)]?.text || '', bg: 'bg-white' },
    { label: 'Total Appointments',   value: p.appointments?.length || 0, sub: 'View Details',  tab: 'Appointments',     color: 'text-slate-700', bg: 'bg-white' },
    { label: 'Counselor Notes',      value: localNotes.length, sub: 'View Details',            tab: 'Notes',            color: 'text-slate-700', bg: 'bg-white' },
  ];

  const wellnessRows = [
    { label: 'Mood Score',             score: p.moodScore,            trend: p.trends?.mood },
    { label: 'NLP Score',              score: p.nlpScore,             trend: p.trends?.nlp },
    { label: 'Self-Assessment Score',  score: p.selfAssessmentScore,  trend: p.trends?.selfAssessment },
    { label: 'Teacher Referral Score', score: p.teacherReferralScore, trend: p.trends?.teacherReferral },
    { label: 'MindSpace Score',        score: p.mindSpaceScore,       trend: p.trends?.mindSpace },
  ];

  //  Tab Content Renderers 

  function renderOverviewTab() {
    const recentTimeline = (p.timelineEvents || []).slice(0, 5);
    const recentNotes    = localNotes.slice(0, 2);
    const nextAppt       = (p.appointments || []).find(a => a.status === 'Upcoming');

    return (
      <div className="space-y-5">
        {/* 3-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: Wellness Overview + NLP Triggers */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-4">
                <SectionTitle>Wellness Overview</SectionTitle>
                <span className="text-xs text-slate-400">vs Last 30 Days</span>
              </div>
              <div className="space-y-3">
                {wellnessRows.map(row => (
                  <div key={row.label}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-600">{row.label}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold text-slate-700">{row.score}/100</span>
                        <TrendBadge trend={row.trend} />
                      </div>
                    </div>
                    <ScoreBar score={row.score} color={row.score >= 70 ? '#dc2626' : row.score >= 50 ? '#d97706' : '#16a34a'} />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <SectionTitle>Recent NLP Triggers</SectionTitle>
              <p className="text-xs text-slate-400 mb-3">Detected {p.nlpFindings?.totalOccurrences || 0} times in the last 30 days</p>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {(p.nlpFindings?.keywords || []).map((kw, i) => (
                  <span key={i} className="bg-red-50 text-red-700 border border-red-200 text-xs px-2 py-0.5 rounded-full font-medium">
                    {kw.word} ({kw.count})
                  </span>
                ))}
              </div>
              {p.nlpFindings?.recentTrigger && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-1">Recent Trigger Message</p>
                  <p className="text-sm text-slate-700 italic">{p.nlpFindings.recentTrigger.message}</p>
                  <p className="text-xs text-slate-400 mt-2">From {p.nlpFindings.recentTrigger.source}  {fmtDatetime(p.nlpFindings.recentTrigger.date)}</p>
                </div>
              )}
            </div>
          </div>

          {/* Center: Risk Trend + Risk Breakdown */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-4">
                <SectionTitle>Risk Trend (Last 30 Days)</SectionTitle>
              </div>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={p.riskTrend || []} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
                    <defs>
                      <linearGradient id="riskGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%"  stopColor="#ef4444" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }} />
                    <Area type="monotone" dataKey="risk" stroke="#ef4444" fill="url(#riskGrad)" strokeWidth={2} dot={{ fill: '#ef4444', r: 3 }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <SectionTitle>Risk Breakdown</SectionTitle>
              <div className="flex items-center gap-4">
                <div className="relative flex-shrink-0">
                  <PieChart width={120} height={120}>
                    <Pie data={breakdownData} dataKey="value" cx={55} cy={55} innerRadius={38} outerRadius={55} strokeWidth={0}>
                      {breakdownData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-xl font-bold ${rl.text}`}>{p.riskScore}</span>
                    <span className="text-[10px] text-slate-500">/100</span>
                    <span className={`text-[10px] font-semibold ${rl.text}`}>{p.riskLevel}</span>
                  </div>
                </div>
                <div className="flex-1 space-y-1.5">
                  {breakdownData.map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: PIE_COLORS[i] }} />
                        <span className="text-slate-600">{d.name}</span>
                      </div>
                      <span className="font-semibold text-slate-700">{d.raw}/100</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Timeline + Upcoming Appt + Notes preview */}
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-4">
                <SectionTitle>Case Timeline (Latest First)</SectionTitle>
                <button onClick={() => setActiveTab('Timeline')} className="text-xs text-green-600 hover:underline">View Full Timeline</button>
              </div>
              <div className="space-y-3">
                {recentTimeline.map(ev => {
                  const cfg = TIMELINE_TYPE_CONFIG[ev.type] || TIMELINE_TYPE_CONFIG.case;
                  return (
                    <div key={ev.id} className="flex gap-3">
                      <div className={`w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0 ${cfg.color}`} />
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-700">{ev.title}</p>
                          {ev.severity && <Badge label={ev.severity} styles={SEVERITY_STYLES[ev.severity]} />}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{ev.description}</p>
                        <p className="text-[11px] text-slate-400">{fmtDatetime(ev.date)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {nextAppt && (
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <SectionTitle>Upcoming Appointment</SectionTitle>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Calendar size={16} className="text-green-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-700">{nextAppt.type}</p>
                    <p className="text-xs text-slate-500">{nextAppt.counselor}</p>
                    <p className="text-xs text-green-600 font-medium">{fmtDatetime(nextAppt.date)}</p>
                  </div>
                  <button onClick={() => setActiveTab('Appointments')} className="text-xs text-green-600 hover:underline whitespace-nowrap">View Details</button>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-3">
                <SectionTitle>Recent Sage Messages</SectionTitle>
                <button onClick={() => onMessageStudent?.(p)} className="text-xs text-green-600 hover:underline">Open Chat</button>
              </div>
              {recentSageMessages.length === 0 ? (
                <p className="text-xs text-slate-400">No Sage messages with this student yet.</p>
              ) : (
                <div className="space-y-3">
                  {recentSageMessages.map(msg => (
                    <div key={msg.id} className={`rounded-lg border p-3 ${msg.senderRole === 'admin' ? 'border-green-100 bg-green-50' : 'border-slate-100 bg-slate-50'}`}>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-700">{msg.senderRole === 'admin' ? 'MindMate Admin' : p.studentName}</p>
                        <p className="text-[11px] font-semibold text-slate-400">{fmtDatetime(msg.createdAt)}</p>
                      </div>
                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">{msg.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex justify-between items-center mb-3">
                <SectionTitle>Counselor Notes (Latest)</SectionTitle>
                <button onClick={() => setActiveTab('Notes')} className="text-xs text-green-600 hover:underline">View All</button>
              </div>
              {recentNotes.length === 0 ? (
                <p className="text-xs text-slate-400">No notes yet.</p>
              ) : (
                <div className="space-y-3">
                  {recentNotes.map(n => {
                    const ps = PRIORITY_STYLES[n.priority] || PRIORITY_STYLES.Medium;
                    return (
                      <div key={n.id} className="border border-slate-100 rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-slate-700">{n.title}</p>
                          <Badge label={n.priority} styles={ps} />
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-2">{n.body}</p>
                        <p className="text-[11px] text-slate-400 mt-1">{n.author}  {fmtDate(n.createdAt)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
              <button onClick={() => setNoteModal({ mode: 'add', note: null })}
                className="mt-3 w-full flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-green-600 border border-dashed border-green-300 rounded-lg hover:bg-green-50 transition-colors">
                <Plus size={13} />Add New Note
              </button>
            </div>
          </div>
        </div>

        {/* Bottom: Alert History + Teacher Referrals */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Alert History */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex justify-between items-center px-5 py-3.5 border-b border-slate-100">
              <span className="text-sm font-semibold text-slate-700">Alert History</span>
              <button onClick={() => setActiveTab('NLP Findings')} className="text-xs text-green-600 hover:underline">View All Alerts</button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50">
                  {['Date', 'Source', 'Alert Type', 'Severity', 'Risk Score', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {(p.alertHistory || []).map(a => {
                  const s = SEVERITY_STYLES[a.severity] || SEVERITY_STYLES.Low;
                  return (
                    <tr key={a.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 text-slate-500">{fmtDatetime(a.date)}</td>
                      <td className="px-4 py-2.5 text-slate-700 font-medium">{a.source}</td>
                      <td className="px-4 py-2.5 text-slate-600">{a.alertType}</td>
                      <td className="px-4 py-2.5"><Badge label={a.severity} styles={s} /></td>
                      <td className="px-4 py-2.5 font-bold text-slate-700">{a.riskScore}</td>
                      <td className="px-4 py-2.5"><span className="text-slate-500">{a.status}</span></td>
                      <td className="px-4 py-2.5">
                        <button className="p-1 hover:bg-green-100 rounded text-green-600"><Eye size={13} /></button>
                        <button className="p-1 hover:bg-slate-100 rounded text-slate-400 ml-1"><MoreVertical size={13} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Teacher Referrals */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="flex justify-between items-center px-5 py-3.5 border-b border-slate-100">
              <span className="text-sm font-semibold text-slate-700">Teacher Referrals</span>
              <button onClick={() => setActiveTab('Referrals')} className="text-xs text-green-600 hover:underline">View All</button>
            </div>
            {(p.teacherReferrals || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No teacher referrals yet.</div>
            ) : (
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50">
                    {['Teacher', 'Type', 'Severity', 'Date', 'Status'].map(h => (
                      <th key={h} className="px-4 py-2.5 text-left text-[10px] font-semibold text-slate-400 uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {(p.teacherReferrals || []).map(r => {
                    const s = SEVERITY_STYLES[r.severity] || SEVERITY_STYLES.Low;
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-medium text-slate-700">{r.teacherName}</td>
                        <td className="px-4 py-2.5 text-slate-600">{r.type}</td>
                        <td className="px-4 py-2.5"><Badge label={r.severity} styles={s} /></td>
                        <td className="px-4 py-2.5 text-slate-400">{fmtDate(r.date)}</td>
                        <td className="px-4 py-2.5 text-slate-500">{r.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    );
  }

  function renderNLPFindingsTab() {
    const f = p.nlpFindings || {};
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <SectionTitle>Detected Keywords</SectionTitle>
            <p className="text-xs text-slate-500 mb-4">
              <strong className="text-red-600">{f.totalOccurrences || 0} occurrences</strong> detected in the last 30 days
            </p>
            <div className="flex flex-wrap gap-2">
              {(f.keywords || []).map((kw, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-full px-3 py-1">
                  <span className="text-red-700 text-xs font-semibold">{kw.word}</span>
                  <span className="bg-red-200 text-red-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{kw.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <SectionTitle>Alert Sources</SectionTitle>
            <div className="space-y-2">
              {(f.sources || []).map((src, i) => (
                <div key={i} className="flex items-center gap-3 bg-slate-50 rounded-lg px-3 py-2.5">
                  <MessageSquare size={14} className="text-green-600" />
                  <span className="text-sm text-slate-700 font-medium">{src}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <SectionTitle>Recent Trigger Messages</SectionTitle>
            {f.recentTrigger && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                <p className="text-xs text-slate-500 mb-2 font-semibold uppercase tracking-wide">Latest Trigger</p>
                <p className="text-sm text-slate-700 italic mb-3">{f.recentTrigger.message}</p>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-medium text-slate-600">From {f.recentTrigger.source}</span>
                  <span>{fmtDatetime(f.recentTrigger.date)}</span>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <SectionTitle>Alert History</SectionTitle>
            <div className="space-y-2">
              {(p.alertHistory || []).map(a => {
                const s = SEVERITY_STYLES[a.severity] || SEVERITY_STYLES.Low;
                return (
                  <div key={a.id} className="flex items-start gap-3 border border-slate-100 rounded-lg p-3">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${a.severity === 'Critical' ? 'bg-red-500' : a.severity === 'High' ? 'bg-orange-400' : a.severity === 'Moderate' ? 'bg-amber-400' : 'bg-green-400'}`} />
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className="text-xs font-semibold text-slate-700">{a.alertType}</span>
                        <Badge label={a.severity} styles={s} />
                      </div>
                      <p className="text-xs text-slate-500">{a.source}  Risk Score: <strong>{a.riskScore}</strong></p>
                      <p className="text-[11px] text-slate-400">{fmtDatetime(a.date)}  {a.status}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderAssessmentsTab() {
    const sa = p.selfAssessment || {};
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex justify-between items-center mb-4">
              <SectionTitle>Self-Assessment Results</SectionTitle>
              <span className="text-xs text-slate-400">Completed {fmtDate(sa.completedAt)}</span>
            </div>
            <div className="flex items-center gap-4 mb-5 p-4 bg-slate-50 rounded-xl">
              <div className={`text-4xl font-bold ${RISK_LEVEL_STYLES[getRiskLevel(sa.totalScore)]?.text || ''}`}>{sa.totalScore}</div>
              <div>
                <p className="text-xs text-slate-400">Total Score</p>
                <p className="text-sm font-bold text-slate-700">{getRiskLevel(sa.totalScore)} Level</p>
                <p className="text-xs text-slate-500">out of 100 points</p>
              </div>
            </div>
            <div className="space-y-4">
              {Object.values(sa.categories || {}).map((c, i) => {
                const pct = Math.round((c.score / c.max) * 100);
                const color = pct >= 75 ? '#dc2626' : pct >= 60 ? '#ea580c' : pct >= 40 ? '#d97706' : '#16a34a';
                return (
                  <div key={i}>
                    <div className="flex justify-between text-xs mb-1.5">
                      <span className="text-slate-600 font-medium">{c.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-700 font-semibold">{c.score}/{c.max}</span>
                        <span className="text-slate-400">({c.level})</span>
                      </div>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <SectionTitle>Assessment Radar</SectionTitle>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fontSize: 11, fill: '#64748b' }} />
                <PolarRadiusAxis domain={[0, 20]} tick={{ fontSize: 9, fill: '#94a3b8' }} />
                <Radar name="Score" dataKey="value" stroke="#16a34a" fill="#16a34a" fillOpacity={0.25} strokeWidth={2} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {Object.values(sa.categories || {}).map((c, i) => {
              const pct = Math.round((c.score / c.max) * 100);
              const rLevel = pct >= 75 ? 'Severe' : pct >= 60 ? 'High' : pct >= 40 ? 'Moderate' : 'Low';
              const styles = { Severe: 'text-red-700 bg-red-50', High: 'text-orange-700 bg-orange-50', Moderate: 'text-amber-700 bg-amber-50', Low: 'text-green-700 bg-green-50' };
              return (
                <div key={i} className="bg-slate-50 rounded-lg p-3 text-center">
                  <p className="text-xs text-slate-500 mb-1">{c.label}</p>
                  <p className="text-lg font-bold text-slate-800">{c.score}<span className="text-xs text-slate-400">/{c.max}</span></p>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${styles[rLevel] || ''}`}>{rLevel}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  function renderReferralsTab() {
    return (
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-sm font-semibold text-slate-700">Teacher Referral History <span className="text-slate-400 font-normal ml-1">({(p.teacherReferrals || []).length})</span></h3>
        </div>
        {(p.teacherReferrals || []).length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-sm">No teacher referrals on record.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {(p.teacherReferrals || []).map(r => {
              const s  = SEVERITY_STYLES[r.severity] || SEVERITY_STYLES.Low;
              return (
                <div key={r.id} className="px-5 py-4 hover:bg-slate-50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-bold text-slate-800">{r.teacherName}</span>
                        <span className="text-xs text-slate-400"></span>
                        <span className="text-xs text-slate-500">{r.department}</span>
                        <Badge label={r.severity} styles={s} />
                      </div>
                      <p className="text-xs font-semibold text-slate-600 mb-1">{r.type}</p>
                      <p className="text-xs text-slate-500">{r.description}</p>
                      <div className="flex gap-4 mt-2 text-xs text-slate-400">
                        <span>Submitted {fmtDate(r.date)}</span>
                        <span>Status: <strong className="text-slate-600">{r.status}</strong></span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function renderMindSpaceTab() {
    const ms = p.mindSpaceActivity || {};
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Posts',     value: ms.totalPosts || 0,      color: 'text-slate-700' },
            { label: 'Total Comments',  value: ms.totalComments || 0,   color: 'text-slate-700' },
            { label: 'Flagged Posts',   value: ms.flaggedPosts || 0,    color: 'text-red-700' },
            { label: 'Flagged Comments',value: ms.flaggedComments || 0, color: 'text-red-700' },
            { label: 'Risk Activities', value: ms.riskActivityCount || 0, color: 'text-orange-700' },
          ].map((c, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 text-center">
              <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
              <p className="text-xs text-slate-400 mt-1">{c.label}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <SectionTitle>Recent Activity</SectionTitle>
          {(ms.recentPosts || []).length === 0 ? (
            <p className="text-xs text-slate-400">No MindSpace activity recorded.</p>
          ) : (
            <div className="space-y-3">
              {(ms.recentPosts || []).map((post, i) => {
                const sentColor = post.sentiment === 'Positive' ? 'text-green-600 bg-green-50' : post.sentiment === 'Negative' ? 'text-red-600 bg-red-50' : 'text-slate-500 bg-slate-50';
                return (
                  <div key={i} className={`border rounded-xl p-4 ${post.flagged ? 'border-red-200 bg-red-50/30' : 'border-slate-200'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm text-slate-700 flex-1 italic">"{post.text}"</p>
                      {post.flagged && <span className="text-xs bg-red-100 text-red-700 border border-red-200 px-2 py-0.5 rounded-full font-semibold flex-shrink-0">Flagged</span>}
                    </div>
                    <div className="flex gap-3 mt-2 text-xs">
                      <span className={`px-2 py-0.5 rounded-full font-medium ${sentColor}`}>{post.sentiment}</span>
                      <span className="text-slate-400">{fmtDatetime(post.date)}</span>
                      <Badge label={post.riskLevel} styles={RISK_LEVEL_STYLES[post.riskLevel]} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderAppointmentsTab() {
    const upcoming  = (p.appointments || []).filter(a => a.status === 'Upcoming');
    const completed = (p.appointments || []).filter(a => a.status === 'Completed');
    const missed    = (p.appointments || []).filter(a => a.status === 'Missed');
    const rescheduled = (p.appointments || []).filter(a => a.status === 'Rescheduled');
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'Upcoming',    value: upcoming.length,    color: 'text-blue-700',  bg: 'bg-blue-50' },
            { label: 'Completed',   value: completed.length,   color: 'text-green-700', bg: 'bg-green-50' },
            { label: 'Missed',      value: missed.length,      color: 'text-red-700',   bg: 'bg-red-50' },
            { label: 'Rescheduled', value: rescheduled.length, color: 'text-amber-700', bg: 'bg-amber-50' },
          ].map((c, i) => (
            <div key={i} className={`${c.bg} border border-slate-200 rounded-xl p-4 text-center`}>
              <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
              <p className="text-xs text-slate-400 mt-1">{c.label}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <span className="text-sm font-semibold text-slate-700">All Appointments ({(p.appointments || []).length})</span>
          </div>
          {(p.appointments || []).length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">No appointments on record.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {(p.appointments || []).map(a => {
                const st = APPOINTMENT_STATUS_STYLES[a.status] || APPOINTMENT_STATUS_STYLES.Upcoming;
                return (
                  <div key={a.id} className="px-5 py-4 flex items-start gap-4 hover:bg-slate-50 transition-colors">
                    <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Calendar size={16} className="text-green-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-sm font-semibold text-slate-700">{a.type}</span>
                        <Badge label={a.status} styles={st} />
                      </div>
                      <p className="text-xs text-slate-500">{a.counselor}</p>
                      {a.notes && <p className="text-xs text-slate-400 mt-1 italic">{a.notes}</p>}
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">{fmtDatetime(a.date)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  function renderNotesTab() {
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          <button onClick={() => setNoteModal({ mode: 'add', note: null })}
            className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-colors">
            <Plus size={15} />Add Note
          </button>
        </div>
        {localNotes.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 py-16 text-center">
            <FileText size={32} className="mx-auto text-slate-300 mb-3" />
            <p className="text-sm text-slate-500">No counselor notes yet.</p>
            <button onClick={() => setNoteModal({ mode: 'add', note: null })}
              className="mt-3 text-sm text-green-600 hover:underline">Add the first note</button>
          </div>
        ) : (
          <div className="space-y-3">
            {localNotes.map(n => {
              const ps = PRIORITY_STYLES[n.priority] || PRIORITY_STYLES.Medium;
              return (
                <div key={n.id} className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-sm transition-shadow">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: n.priority === 'Urgent' ? '#dc2626' : n.priority === 'High' ? '#ea580c' : n.priority === 'Medium' ? '#d97706' : '#16a34a' }} />
                      <h4 className="font-semibold text-slate-800">{n.title}</h4>
                      <Badge label={n.priority} styles={ps} />
                    </div>
                    <div className="flex items-center gap-1">
                      <button onClick={() => setNoteModal({ mode: 'edit', note: n })}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                        <Pencil size={13} />
                      </button>
                      <button onClick={() => setConfirmAction({
                          title: 'Delete counselor note?',
                          message: 'Delete this note from the case profile? This cannot be undone.',
                          confirmLabel: 'Delete note',
                          danger: true,
                          run: () => deleteNote(n.id),
                        })}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{n.body}</p>
                  <p className="text-xs text-slate-400 mt-3">{n.author}  {fmtDatetime(n.createdAt)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  function renderInterventionTab() {
    const plan = localPlan;
    if (!plan) {
      return (
        <div className="bg-white rounded-xl border border-slate-200 py-20 text-center">
          <Briefcase size={36} className="mx-auto text-slate-300 mb-4" />
          <h3 className="text-base font-semibold text-slate-700 mb-2">No Intervention Plan Yet</h3>
          <p className="text-sm text-slate-400 mb-5">Create an intervention plan to track objectives and progress for this student.</p>
          <button onClick={() => setPlanModal(true)}
            className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-colors">
            Create Intervention Plan
          </button>
        </div>
      );
    }
    const ist = INTERVENTION_STATUS_STYLES[plan.progressStatus] || INTERVENTION_STATUS_STYLES.Active;
    return (
      <div className="space-y-5">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-start justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-800">{plan.type}</h3>
              <p className="text-sm text-slate-500 mt-0.5">Assigned to {plan.assignedCounselor}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge label={plan.progressStatus} styles={ist} />
              <button onClick={() => setPlanModal(true)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600">
                <Pencil size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-5 text-sm">
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-400 mb-0.5">Start Date</p>
              <p className="font-semibold text-slate-700">{fmtDate(plan.startDate)}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3">
              <p className="text-xs text-slate-400 mb-0.5">Target Completion</p>
              <p className="font-semibold text-slate-700">{fmtDate(plan.targetCompletion)}</p>
            </div>
            <div className="bg-slate-50 rounded-lg p-3 col-span-2">
              <p className="text-xs text-slate-400 mb-0.5">Follow-up Schedule</p>
              <p className="font-semibold text-slate-700">{plan.followUpSchedule}</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Objectives</p>
            <div className="space-y-2">
              {(plan.objectives || []).map((obj, i) => (
                <div key={i} className="flex items-start gap-3">
                  <CheckCircle size={15} className="text-green-500 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-slate-700">{obj}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  function renderTimelineTab() {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <SectionTitle>Complete Case Timeline</SectionTitle>
        {(p.timelineEvents || []).length === 0 ? (
          <p className="text-sm text-slate-400">No timeline events yet.</p>
        ) : (
          <div className="relative">
            <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-slate-200" />
            <div className="space-y-5 ml-10">
              {(p.timelineEvents || []).map((ev, i) => {
                const cfg = TIMELINE_TYPE_CONFIG[ev.type] || TIMELINE_TYPE_CONFIG.case;
                return (
                  <div key={ev.id} className="relative">
                    <div className={`absolute -left-[42px] w-6 h-6 rounded-full ${cfg.color} flex items-center justify-center`}>
                      <div className="w-2 h-2 rounded-full bg-white" />
                    </div>
                    <div className={`${cfg.light} border border-slate-200 rounded-xl p-4`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="text-sm font-bold text-slate-800">{ev.title}</h4>
                            {ev.severity && <Badge label={ev.severity} styles={SEVERITY_STYLES[ev.severity]} />}
                          </div>
                          <p className="text-xs text-slate-600">{ev.description}</p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-400 mt-2">{fmtDatetime(ev.date)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  const tabContent = {
    'Overview':            renderOverviewTab(),
    'NLP Findings':        renderNLPFindingsTab(),
    'Assessments':         renderAssessmentsTab(),
    'Referrals':           renderReferralsTab(),
    'MindSpace Activity':  renderMindSpaceTab(),
    'Appointments':        renderAppointmentsTab(),
    'Notes':               renderNotesTab(),
    'Intervention Plan':   renderInterventionTab(),
    'Timeline':            renderTimelineTab(),
  };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">
      <div className="max-w-[1400px] mx-auto">
        {/*  Breadcrumb  */}
        <div className="px-6 pt-5 flex items-center gap-2 text-xs text-slate-400">
          <button onClick={() => setSelected(null)} className="hover:text-green-600 transition-colors">Dashboard</button>
          <span></span>
          <button onClick={() => setSelected(null)} className="hover:text-green-600 transition-colors">Student Case Profiles</button>
          <span></span>
          <span className="text-slate-700 font-medium">{p.studentName}</span>
        </div>

        {/*  Student Header  */}
        <div className="px-6 pt-4 pb-0">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-start">
              {/* Photo */}
              <div className="relative flex-shrink-0">
                <Avatar name={p.studentName} photo={p.profilePhoto} size={20} />
                <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full" />
              </div>

              {/* Student info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="text-xl font-bold text-slate-900">{p.studentName}</h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs font-semibold rounded-full border border-green-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />Active
                  </span>
                </div>
                <p className="text-sm text-slate-500">{p.studentNumber}  {getDepartmentLabel(p, '')}</p>
                <p className="text-sm text-slate-500">Year Level: {p.yearLevel}  Section: {p.section}</p>
                <p className="text-sm text-slate-400">{p.email}</p>
              </div>

              {/* Risk + Status + Counselor */}
              <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4 xl:flex xl:gap-8 xl:flex-shrink-0">
                <div className="text-center">
                  <p className="text-xs text-slate-400 mb-1">Risk Level</p>
                  <Badge label={p.riskLevel} styles={rl} />
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-400 mb-1">Risk Score</p>
                  <p className={`text-2xl font-bold ${rl.text}`}>{p.riskScore}<span className="text-sm text-slate-400 font-normal">/ 100</span></p>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Case Status</p>
                  <div className="relative">
                    <button onClick={() => setCaseStatusDropdown(v => !v)} className="flex items-center gap-1.5">
                      <Badge label={p.caseStatus} styles={cs} />
                      <ChevronDown size={12} className="text-slate-400" />
                    </button>
                    {caseStatusDropdown && (
                      <div className="absolute top-full left-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-30 min-w-[180px]">
                        {Object.keys(CASE_STATUS_STYLES).map(s => (
                          <button key={s} onClick={() => handleStatusChange(s)}
                            className={`w-full text-left px-3 py-2 text-xs hover:bg-slate-50 transition-colors ${s === p.caseStatus ? 'font-semibold text-green-700' : 'text-slate-600'}`}>
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-1">Assigned Counselor</p>
                  <div className="flex items-center gap-1.5">
                    <User size={13} className="text-slate-400" />
                    <span className="text-sm font-medium text-slate-700">{p.assignedCounselor || 'Unassigned'}</span>
                  </div>
                </div>
              </div>

              {/* Quick actions */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:flex xl:flex-col xl:flex-shrink-0 xl:min-w-[180px]">
                <button onClick={() => onMessageStudent?.(p)} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-700 hover:bg-green-800 text-white text-xs font-semibold rounded-lg transition-colors w-full">
                  <MessageSquare size={13} />Message Student
                </button>
                <button className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-700 hover:bg-green-800 text-white text-xs font-semibold rounded-lg transition-colors w-full">
                  <User size={13} />Assign Counselor
                </button>
                <button onClick={() => onCreateAppointment?.(p)} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors w-full">
                  <Calendar size={13} />Create Appointment
                </button>
                <button onClick={() => { setNoteModal({ mode: 'add', note: null }); setActiveTab('Notes'); }} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors w-full">
                  <FileText size={13} />Add Counselor Note
                </button>
                <button onClick={exportCSV} className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 transition-colors w-full">
                  <Download size={13} />Export Case Report
                </button>
              </div>
            </div>
          </div>
        </div>

        {/*  Summary Cards  */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-6 gap-3">
            {summaryCards.map((c, i) => (
              <button key={i} onClick={() => setActiveTab(c.tab)}
                className="bg-white border border-slate-200 rounded-xl p-4 text-left hover:border-green-300 hover:shadow-sm transition-all group">
                <p className="text-xs text-slate-400 mb-1 leading-tight">{c.label}</p>
                <p className={`text-2xl font-bold ${c.color} group-hover:text-green-700 transition-colors`}>{c.value}</p>
                <p className="text-xs text-green-600 mt-0.5 font-medium">{c.sub}</p>
              </button>
            ))}
          </div>
        </div>

        {/*  Tabs  */}
        <div className="px-6 pt-5">
          <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
            {DETAIL_TABS.map(tab => (
              <button key={tab} onClick={() => setActiveTab(tab)}
                className={`px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-all border-b-2 -mb-px ${
                  activeTab === tab
                    ? 'border-green-600 text-green-700'
                    : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300'
                }`}
              >{tab}</button>
            ))}
          </div>
        </div>

        {/*  Tab Content  */}
        <div className="px-6 py-5">
          {tabContent[activeTab] || null}
        </div>
      </div>

      {/*  Modals  */}
      {noteModal && (
        <NoteModal
          mode={noteModal.mode}
          note={noteModal.note}
          onSave={noteModal.mode === 'add' ? addNote : updates => editNote(noteModal.note.id, updates)}
          onClose={() => setNoteModal(null)}
        />
      )}
      {planModal && (
        <InterventionModal
          plan={localPlan}
          counselor={p.assignedCounselor}
          onSave={saveInterventionPlan}
          onClose={() => setPlanModal(false)}
        />
      )}

      {/* Close dropdown on outside click */}
      {caseStatusDropdown && (
        <div className="fixed inset-0 z-20" onClick={() => setCaseStatusDropdown(false)} />
      )}
      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        danger={confirmAction?.danger}
        loading={confirmSaving}
        onConfirm={runConfirmAction}
        onCancel={() => confirmSaving ? null : setConfirmAction(null)}
      />
    </div>
  );
}
