import React, { useState, useEffect, useMemo } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { subscribeWellnessStudents } from './firestoreWellness';
import { subscribeCounselors } from './firestoreService';
import {
  FileText, Plus, Search, Eye, Pencil, UserPlus, Paperclip,
  MoreHorizontal, ChevronLeft, ChevronRight, X, BookOpen,
  ListChecks, MessageSquare, ClipboardList, Users, Archive,
  Download, Layout, BarChart2, AlertCircle, Clock, CheckCircle,
} from 'lucide-react';
import {
  NOTE_TYPE_STYLES, PRIORITY_STYLES, STATUS_STYLES,
  aggregateCounselorNotes,
  subscribeCounselorNotes, addCounselorNote, updateCounselorNote, deleteCounselorNote,
  fmtDate, fmtDatetime,
} from './firestoreCounselorNotes';
import { ConfirmModal } from './uiActions';

const NOTE_TYPES = Object.keys(NOTE_TYPE_STYLES);
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const STATUSES   = ['Draft', 'Finalized', 'Follow-up Required', 'Archived'];
const PER_PAGE   = 8;

const NOTE_TYPE_ICONS = {
  'Initial Assessment':          BookOpen,
  'Follow-up Note':              ListChecks,
  'Counseling Session Note':     MessageSquare,
  'Intervention Plan Note':      ClipboardList,
  'Parent/Teacher Communication': Users,
  'Case Closure Note':           Archive,
};

//  Helpers 

function Badge({ label, styles }) {
  const s = styles?.[label] || {};
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${s.bg || 'bg-slate-100'} ${s.text || 'text-slate-600'} ${s.border || 'border-slate-200'}`}>
      {label}
    </span>
  );
}

function NoteTypeBadge({ type }) {
  const s = NOTE_TYPE_STYLES[type] || {};
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${s.bg || 'bg-slate-100'} ${s.text || 'text-slate-600'} ${s.border || 'border-slate-200'} whitespace-nowrap`}>
      {type}
    </span>
  );
}

function Avatar({ src, name, size = 7 }) {
  const [err, setErr] = useState(false);
  const initials = name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
  const sz = `h-${size} w-${size}`;
  if (!src || err) {
    return (
      <div className={`${sz} rounded-full bg-green-100 flex items-center justify-center text-green-700 font-semibold text-xs flex-shrink-0`}>
        {initials}
      </div>
    );
  }
  return <img src={src} alt={name} onError={() => setErr(true)} className={`${sz} rounded-full object-cover flex-shrink-0`} />;
}

function emptyNote() {
  return {
    studentId: '', studentName: '', studentNumber: '', profilePhoto: '',
    counselorName: '', noteType: '', priority: '', status: 'Draft',
    sessionDate: '', observationSummary: '', studentConcern: '',
    counselorRecommendation: '', followUpPlan: '',
  };
}

//  Add / Edit Modal 

function NoteFormModal({ mode, initialData, onClose, onSave, liveStudents = [], liveCounselors = [] }) {
  const [form, setForm] = useState(() => initialData || emptyNote());
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleStudentChange = (e) => {
    const student = liveStudents.find(s => s.id === e.target.value);
    if (student) {
      set('studentId', student.id);
      set('studentName', student.name || student.displayName || '');
      set('studentNumber', student.studentNumber || student.number || '');
      set('profilePhoto', student.photoURL || student.profilePhoto || '');
    } else {
      set('studentId', '');
      set('studentName', '');
      set('studentNumber', '');
      set('profilePhoto', '');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.studentId || !form.counselorName || !form.noteType || !form.priority || !form.sessionDate) return;
    setSaving(true);
    try { await onSave(form); } finally { setSaving(false); }
  };

  const isEdit = mode === 'edit';
  const title = isEdit ? 'Edit Counselor Note' : 'Add New Counselor Note';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.5)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 bg-green-100 rounded-xl flex items-center justify-center">
              <FileText className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-800">{title}</h2>
              <p className="text-xs text-slate-500">Fill in the fields below to {isEdit ? 'update' : 'create'} a note</p>
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1">
          <div className="p-6 space-y-5">
            {/* Row 1: Student / Counselor */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Student <span className="text-red-500">*</span></label>
                <select value={form.studentId} onChange={handleStudentChange} required
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent">
                  <option value="">Select student...</option>
                  {liveStudents.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name || s.displayName || 'Unknown'} ({s.studentNumber || s.number || s.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Counselor <span className="text-red-500">*</span></label>
                <select value={form.counselorName} onChange={e => set('counselorName', e.target.value)} required
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent">
                  <option value="">Select counselor...</option>
                  {liveCounselors.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            {/* Row 2: Note Type / Priority */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Note Type <span className="text-red-500">*</span></label>
                <select value={form.noteType} onChange={e => set('noteType', e.target.value)} required
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent">
                  <option value="">Select note type...</option>
                  {NOTE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Priority <span className="text-red-500">*</span></label>
                <select value={form.priority} onChange={e => set('priority', e.target.value)} required
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent">
                  <option value="">Select priority...</option>
                  {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
            </div>

            {/* Row 3: Session Date / Status */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Session Date <span className="text-red-500">*</span></label>
                <input type="date" value={form.sessionDate} onChange={e => set('sessionDate', e.target.value)} required
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Status</label>
                <select value={form.status} onChange={e => set('status', e.target.value)}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent">
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            {/* Textareas */}
            {[
              { key: 'observationSummary',      label: 'Observation Summary',      placeholder: 'Describe the student\'s current state, mood, and behaviors observed during the session...' },
              { key: 'studentConcern',           label: 'Student Concern',          placeholder: 'Document the concerns shared by the student during this session...' },
              { key: 'counselorRecommendation',  label: 'Counselor Recommendation', placeholder: 'List actionable recommendations based on the session...' },
              { key: 'followUpPlan',             label: 'Follow-up Plan',           placeholder: 'Outline next steps and timeline for follow-up actions...' },
            ].map(({ key, label, placeholder }) => (
              <div key={key}>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">{label}</label>
                <textarea value={form[key]} onChange={e => set(key, e.target.value)} rows={3} placeholder={placeholder}
                  className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent resize-none placeholder-slate-400" />
              </div>
            ))}
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
            Cancel
          </button>
          <button onClick={handleSubmit} disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-2">
            {saving && <div className="h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
            {isEdit ? 'Save Changes' : 'Create Note'}
          </button>
        </div>
      </div>
    </div>
  );
}

//  View Note Modal 

function ViewNoteModal({ note, onClose, onEdit }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.5)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <Avatar src={note.profilePhoto} name={note.studentName} size={10} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-slate-800">{note.studentName}</h2>
                <span className="text-xs text-slate-400">{note.studentNumber}</span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <NoteTypeBadge type={note.noteType} />
                <Badge label={note.priority} styles={PRIORITY_STYLES} />
                <Badge label={note.status} styles={STATUS_STYLES} />
              </div>
            </div>
          </div>
          <button onClick={onClose} className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-6 space-y-5">
          {/* Meta */}
          <div className="grid grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl">
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Counselor</p>
              <p className="text-sm font-medium text-slate-800">{note.counselorName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Session Date</p>
              <p className="text-sm font-medium text-slate-800">{fmtDate(note.sessionDate)}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-0.5">Note ID</p>
              <p className="text-sm font-medium text-slate-800">{note.noteId || note.id}</p>
            </div>
          </div>

          {/* Sections */}
          {[
            { label: 'Observation Summary',     key: 'observationSummary',     icon: Eye },
            { label: 'Student Concern',         key: 'studentConcern',         icon: AlertCircle },
            { label: 'Counselor Recommendation',key: 'counselorRecommendation',icon: CheckCircle },
            { label: 'Follow-up Plan',          key: 'followUpPlan',           icon: Clock },
          ].map(({ label, key, icon: Icon }) => note[key] ? (
            <div key={key}>
              <div className="flex items-center gap-2 mb-2">
                <Icon className="h-4 w-4 text-green-600" />
                <h3 className="text-sm font-semibold text-slate-700">{label}</h3>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 rounded-lg p-3">{note[key]}</p>
            </div>
          ) : null)}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50">
          <p className="text-xs text-slate-400">Created: {fmtDatetime(note.createdAt)}</p>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
              Close
            </button>
            <button onClick={() => { onClose(); onEdit(note); }}
              className="px-4 py-2 text-sm font-medium text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors flex items-center gap-2">
              <Pencil className="h-3.5 w-3.5" /> Edit Note
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

//  Right Sidebar 

function RightSidebar({ notes, onAddNote, onExport }) {
  const summary    = useMemo(() => aggregateCounselorNotes(notes), [notes]);
  const { donutData, totalNotes } = summary;
  const recentNotes = notes.slice(0, 5);

  return (
    <div className="w-72 flex-shrink-0 bg-white border-l border-slate-200 overflow-y-auto">
      {/* NOTE SUMMARY */}
      <div className="p-4 border-b border-slate-100">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Note Summary</h3>
        {/* Donut + Legend */}
        <div className="flex items-center gap-3">
          <div className="relative flex-shrink-0" style={{ width: 96, height: 96 }}>
            <ResponsiveContainer width={96} height={96}>
              <PieChart>
                <Pie data={donutData} cx={44} cy={44} innerRadius={28} outerRadius={44}
                  dataKey="value" startAngle={90} endAngle={-270} strokeWidth={0}>
                  {donutData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip formatter={(v, n) => [v, n]} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-base font-bold text-slate-800 leading-none">{totalNotes}</span>
              <span className="text-[9px] text-slate-500 leading-none mt-0.5">Total</span>
            </div>
          </div>
          <div className="flex-1 space-y-1.5">
            {donutData.map((d, i) => (
              <div key={i} className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                  <span className="text-[10px] text-slate-600 truncate leading-tight">{d.name}</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-700 flex-shrink-0">{d.pct}%</span>
              </div>
            ))}
          </div>
        </div>
        <button className="mt-3 text-xs text-green-600 hover:text-green-700 font-medium flex items-center gap-1">
          View Full Report <span></span>
        </button>
      </div>

      {/* RECENT NOTES */}
      <div className="p-4 border-b border-slate-100">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Recent Notes</h3>
          <button className="text-xs text-green-600 hover:text-green-700 font-medium">View All</button>
        </div>
        <div className="space-y-3">
          {recentNotes.map(note => {
            const ps = PRIORITY_STYLES[note.priority] || {};
            return (
              <div key={note.id} className="flex items-start gap-2.5">
                <Avatar src={note.profilePhoto} name={note.studentName} size={7} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-slate-800 truncate">{note.studentName}</p>
                  <p className="text-[10px] text-slate-500 truncate">{note.noteType}</p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full border ${ps.bg} ${ps.text} ${ps.border}`}>
                    {note.priority}
                  </span>
                  <span className="text-[9px] text-slate-400">{fmtDate(note.sessionDate)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* QUICK ACTIONS */}
      <div className="p-4 border-b border-slate-100">
        <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">Quick Actions</h3>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: '+ Add New Note',          icon: Plus,        action: onAddNote,    green: true },
            { label: 'View All Notes',           icon: Eye,         action: null },
            { label: 'Pending Follow-ups',       icon: Clock,       action: null },
            { label: 'Attach to Case Profile',   icon: Paperclip,   action: null },
            { label: 'Export Notes',             icon: Download,    action: onExport },
            { label: 'Note Templates',           icon: Layout,      action: null },
          ].map(({ label, icon: Icon, action, green }) => (
            <button key={label} onClick={action || undefined}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center transition-all
                ${green
                  ? 'bg-green-50 border-green-200 text-green-700 hover:bg-green-100'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'}`}>
              <Icon className="h-4 w-4" />
              <span className="text-[10px] font-medium leading-tight">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* NOTE TYPES */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-widest">Note Types</h3>
          <button className="text-xs text-green-600 hover:text-green-700 font-medium">View All</button>
        </div>
        <div className="space-y-2.5">
          {NOTE_TYPES.map(type => {
            const s = NOTE_TYPE_STYLES[type];
            const Icon = NOTE_TYPE_ICONS[type] || FileText;
            return (
              <div key={type} className="flex items-start gap-2.5">
                <div className={`h-7 w-7 rounded-lg flex items-center justify-center flex-shrink-0 ${s.bg}`}>
                  <Icon className={`h-3.5 w-3.5 ${s.text}`} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-700 leading-tight">{type}</p>
                  <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

//  Main Page 

export default function CounselorNotesPage() {
  const [notes, setNotes]               = useState([]);
  const [liveStudents, setLiveStudents] = useState([]);
  const [liveCounselorDocs, setLiveCouns] = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [search, setSearch]             = useState('');
  const [filterCounselor, setFC]        = useState('All Counselors');
  const [filterType, setFT]             = useState('All Note Types');
  const [filterPriority, setFP]         = useState('All Priorities');
  const [filterStatus, setFS]           = useState('All Statuses');
  const [page, setPage]                 = useState(1);
  const [modal, setModal]               = useState(null); // null | 'add' | 'edit' | 'view'
  const [activeNote, setActiveNote]     = useState(null);
  const [feedback, setFeedback]         = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmSaving, setConfirmSaving] = useState(false);

  const showFeedback = (message, type = 'success') => {
    setFeedback({ message, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Firebase subscriptions
  useEffect(() => {
    const unsubStudents   = subscribeWellnessStudents(setLiveStudents);
    const unsubCounselors = subscribeCounselors(setLiveCouns);
    return () => { unsubStudents(); unsubCounselors(); };
  }, []);

  useEffect(() => {
    const unsub = subscribeCounselorNotes(
      data => { setNotes(data); setLoading(false); },
      ()   => { setLoading(false); }
    );
    return unsub;
  }, []);

  // Filtered + paginated notes
  const filtered = useMemo(() => {
    return notes.filter(n => {
      const q = search.toLowerCase();
      if (q && !n.studentName?.toLowerCase().includes(q) && !n.studentNumber?.includes(q) && !n.noteType?.toLowerCase().includes(q)) return false;
      if (filterCounselor !== 'All Counselors' && n.counselorName !== filterCounselor) return false;
      if (filterType !== 'All Note Types' && n.noteType !== filterType) return false;
      if (filterPriority !== 'All Priorities' && n.priority !== filterPriority) return false;
      if (filterStatus !== 'All Statuses' && n.status !== filterStatus) return false;
      return true;
    });
  }, [notes, search, filterCounselor, filterType, filterPriority, filterStatus]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const pageNotes  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  useEffect(() => { setPage(1); }, [search, filterCounselor, filterType, filterPriority, filterStatus]);

  // CRUD handlers
  const handleSave = async (formData) => {
    if (modal === 'add') {
      const newNote = {
        ...formData,
        id: `cn-${Date.now()}`,
        noteId: `NOTE-${new Date().getFullYear()}-${String(notes.length + 1).padStart(3, '0')}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      try { await addCounselorNote(newNote); showFeedback('Counselor note saved.'); }
      catch { showFeedback('Unable to save counselor note.', 'error'); return; }
      setNotes(prev => [newNote, ...prev]);
    } else if (modal === 'edit' && activeNote) {
      const updated = { ...activeNote, ...formData, updatedAt: new Date().toISOString() };
      try { await updateCounselorNote(activeNote.id, formData); showFeedback('Counselor note updated.'); }
      catch { showFeedback('Unable to update counselor note.', 'error'); return; }
      setNotes(prev => prev.map(n => n.id === activeNote.id ? updated : n));
    }
    setModal(null);
    setActiveNote(null);
  };

  const handleDelete = async (note) => {
    setConfirmAction({
      title: 'Delete counselor note?',
      message: `Delete note for ${note.studentName}? This cannot be undone.`,
      confirmLabel: 'Delete note',
      danger: true,
      run: async () => {
        await deleteCounselorNote(note.id);
        setNotes(prev => prev.filter(n => n.id !== note.id));
        showFeedback('Counselor note deleted.');
      },
    });
  };

  const runConfirmAction = async () => {
    if (!confirmAction) return;
    setConfirmSaving(true);
    try {
      await confirmAction.run();
      setConfirmAction(null);
    } catch (err) {
      console.error('delete counselor note failed:', err);
      showFeedback('Unable to delete counselor note.', 'error');
    } finally {
      setConfirmSaving(false);
    }
  };

  const handleExport = () => {
    const headers = ['Student', 'Student Number', 'Counselor', 'Note Type', 'Priority', 'Status', 'Session Date'];
    const rows = filtered.map(n => [
      n.studentName, n.studentNumber, n.counselorName, n.noteType, n.priority, n.status, n.sessionDate,
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'counselor_notes.csv';
    a.click();
  };

  // Derived lists (live)
  const liveCounselors = useMemo(() => {
    const fromDocs = liveCounselorDocs.map(c => c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim()).filter(Boolean);
    const fromNotes = [...new Set(notes.map(n => n.counselorName).filter(Boolean))];
    const merged = [...new Set([...fromDocs, ...fromNotes])];
    return merged.length ? merged : fromNotes;
  }, [liveCounselorDocs, notes]);

  // Computed summary stats
  const { totalNotes, followUpNotes, highPrioNotes, notesThisMonth, month } = useMemo(
    () => aggregateCounselorNotes(notes),
    [notes]
  );

  const summaryCards = [
    { label: 'Total Notes',          value: totalNotes,     sub: 'All time',               icon: FileText,      color: 'text-blue-600',   bg: 'bg-blue-50',   border: 'border-blue-100' },
    { label: 'Follow-up Notes',      value: followUpNotes,  sub: 'Requires attention',      icon: Clock,         color: 'text-amber-600',  bg: 'bg-amber-50',  border: 'border-amber-100' },
    { label: 'High Priority Notes',  value: highPrioNotes,  sub: 'Needs immediate review',  icon: AlertCircle,   color: 'text-red-600',    bg: 'bg-red-50',    border: 'border-red-100' },
    { label: 'Notes This Month',     value: notesThisMonth, sub: month,                     icon: BarChart2,     color: 'text-green-600',  bg: 'bg-green-50',  border: 'border-green-100' },
  ];

  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/*  Main Content  */}
      <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">
        <div className="p-6 space-y-5">

          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-800">Counselor Notes</h1>
              <p className="text-sm text-slate-500 mt-0.5">Create, manage, and organize counseling notes for students.</p>
            </div>
            <button onClick={() => { setActiveNote(null); setModal('add'); }}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-xl shadow-sm transition-colors">
              <Plus className="h-4 w-4" /> Add New Note
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              Unable to connect to database. Displaying whatever data was cached.
            </div>
          )}
          {feedback && (
            <div className={`p-3 rounded-xl text-sm font-semibold ${
              feedback.type === 'error'
                ? 'bg-red-50 border border-red-200 text-red-700'
                : 'bg-green-600 text-white'
            }`}>
              {feedback.message}
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-4 gap-4">
            {summaryCards.map(({ label, value, sub, icon: Icon, color, bg, border }) => (
              <div key={label} className={`bg-white rounded-xl p-4 border ${border} shadow-sm`}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <div className={`h-8 w-8 rounded-lg flex items-center justify-center ${bg}`}>
                    <Icon className={`h-4 w-4 ${color}`} />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-800">{value.toLocaleString()}</p>
                <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3">
            <div className="flex items-center gap-2 flex-wrap">
              {/* Search */}
              <div className="relative flex-1 min-w-[180px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search student name or ID..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent placeholder-slate-400" />
              </div>

              {/* Counselor */}
              <select value={filterCounselor} onChange={e => setFC(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent cursor-pointer">
                <option>All Counselors</option>
                {liveCounselors.map(c => <option key={c}>{c}</option>)}
              </select>

              {/* Note Type */}
              <select value={filterType} onChange={e => setFT(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent cursor-pointer">
                <option>All Note Types</option>
                {NOTE_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>

              {/* Priority */}
              <select value={filterPriority} onChange={e => setFP(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent cursor-pointer">
                <option>All Priorities</option>
                {PRIORITIES.map(p => <option key={p}>{p}</option>)}
              </select>

              {/* Status */}
              <select value={filterStatus} onChange={e => setFS(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-green-400 focus:border-transparent cursor-pointer">
                <option>All Statuses</option>
                {STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>

              {/* Date Range placeholder */}
              <button className="flex items-center gap-1.5 text-sm border border-slate-200 rounded-lg px-3 py-2 bg-white text-slate-600 hover:bg-slate-50 transition-colors">
                May 1  May 31, 2024
              </button>

              {/* Reset */}
              {(search || filterCounselor !== 'All Counselors' || filterType !== 'All Note Types' || filterPriority !== 'All Priorities' || filterStatus !== 'All Statuses') && (
                <button onClick={() => { setSearch(''); setFC('All Counselors'); setFT('All Note Types'); setFP('All Priorities'); setFS('All Statuses'); }}
                  className="flex items-center gap-1 text-sm text-red-500 hover:text-red-600 px-2 py-2 rounded-lg hover:bg-red-50 transition-colors">
                  <X className="h-3.5 w-3.5" /> Clear
                </button>
              )}
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-8 space-y-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-10 bg-slate-100 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-16 text-center">
                <FileText className="h-10 w-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-medium text-slate-500">No notes found</p>
                <p className="text-xs text-slate-400 mt-1">Try adjusting your filters or create a new note.</p>
                <button onClick={() => { setActiveNote(null); setModal('add'); }}
                  className="mt-4 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors">
                  + Add New Note
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      {['Student', 'Student Number', 'Counselor', 'Note Type', 'Priority', 'Date Created', 'Status', 'Actions'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageNotes.map(note => (
                      <tr key={note.id} className="hover:bg-slate-50 transition-colors group">
                        {/* Student */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <Avatar src={note.profilePhoto} name={note.studentName} size={7} />
                            <span className="font-medium text-slate-800 whitespace-nowrap">{note.studentName}</span>
                          </div>
                        </td>
                        {/* Student Number */}
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{note.studentNumber}</td>
                        {/* Counselor */}
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{note.counselorName}</td>
                        {/* Note Type */}
                        <td className="px-4 py-3"><NoteTypeBadge type={note.noteType} /></td>
                        {/* Priority */}
                        <td className="px-4 py-3"><Badge label={note.priority} styles={PRIORITY_STYLES} /></td>
                        {/* Date Created */}
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{fmtDatetime(note.createdAt)}</td>
                        {/* Status */}
                        <td className="px-4 py-3"><Badge label={note.status} styles={STATUS_STYLES} /></td>
                        {/* Actions */}
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {/* View */}
                            <button onClick={() => { setActiveNote(note); setModal('view'); }}
                              title="View Note"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors">
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {/* Edit */}
                            <button onClick={() => { setActiveNote(note); setModal('edit'); }}
                              title="Edit Note"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-green-600 hover:bg-green-50 transition-colors">
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {/* Add Follow-up */}
                            <button onClick={() => {
                                setActiveNote(null);
                                setModal('add');
                                // Pre-fill via a tiny trick: store follow-up seed in a ref-like approach
                                // We open modal, default note type will be set by user; workaround below
                              }}
                              title="Add Follow-up Note"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-purple-600 hover:bg-purple-50 transition-colors">
                              <UserPlus className="h-3.5 w-3.5" />
                            </button>
                            {/* Attach */}
                            <button title="Attach to Case Profile"
                              onClick={() => { setActiveNote(note); setModal('view'); }}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-teal-600 hover:bg-teal-50 transition-colors">
                              <Paperclip className="h-3.5 w-3.5" />
                            </button>
                            {/* More */}
                            <button onClick={() => handleDelete(note)}
                              title="Delete Note"
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors">
                              <MoreHorizontal className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {!loading && filtered.length > 0 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
                <p className="text-xs text-slate-500">
                  Showing {Math.min((page - 1) * PER_PAGE + 1, filtered.length)} to{' '}
                  {Math.min(page * PER_PAGE, filtered.length)} of {filtered.length} entries
                </p>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-white hover:text-slate-700 disabled:opacity-40 border border-slate-200 bg-white transition-colors">
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => {
                    let p;
                    if (totalPages <= 5) p = i + 1;
                    else if (page <= 3) p = i + 1;
                    else if (page >= totalPages - 2) p = totalPages - 4 + i;
                    else p = page - 2 + i;
                    return (
                      <button key={p} onClick={() => setPage(p)}
                        className={`h-7 w-7 rounded-lg text-xs font-medium border transition-colors ${
                          page === p
                            ? 'bg-green-600 text-white border-green-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                        {p}
                      </button>
                    );
                  })}
                  {totalPages > 5 && page < totalPages - 2 && (
                    <>
                      <span className="text-slate-400 text-xs px-1"></span>
                      <button onClick={() => setPage(totalPages)}
                        className="h-7 w-7 rounded-lg text-xs font-medium border bg-white text-slate-600 border-slate-200 hover:bg-slate-100 transition-colors">
                        {totalPages}
                      </button>
                    </>
                  )}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-500 hover:bg-white hover:text-slate-700 disabled:opacity-40 border border-slate-200 bg-white transition-colors">
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/*  Right Sidebar  */}
      <RightSidebar notes={notes} onAddNote={() => { setActiveNote(null); setModal('add'); }} onExport={handleExport} />

      {/*  Modals  */}
      {(modal === 'add' || modal === 'edit') && (
        <NoteFormModal
          mode={modal}
          initialData={modal === 'edit' ? activeNote : null}
          onClose={() => { setModal(null); setActiveNote(null); }}
          onSave={handleSave}
          liveStudents={liveStudents}
          liveCounselors={liveCounselors}
        />
      )}
      {modal === 'view' && activeNote && (
        <ViewNoteModal
          note={activeNote}
          onClose={() => { setModal(null); setActiveNote(null); }}
          onEdit={(n) => { setActiveNote(n); setModal('edit'); }}
        />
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
