import React, { useState, useEffect, useMemo } from 'react';
import {
  Brain, AlertTriangle, Activity, TrendingUp, Search, Filter,
  Download, Eye, X, RefreshCw, ChevronLeft, ChevronRight,
  Plus, Calendar, MessageSquare, FileText, User, Clock,
  AlertCircle, Smile, Check, Edit3, Shield, Info, Heart,
  CheckCircle2, XCircle, BookOpen, MoreVertical, ShieldAlert,
  BarChart2, Users, Clipboard,
} from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import {
  computeRiskScore, getRiskLevel, RISK_STYLES, fmtDate, fmtDatetime,
  subscribeWellnessStudents, subscribeAllMoodLogs, subscribeAllReferrals,
  subscribeStudentMoodLogs, subscribeStudentReferrals, subscribeStudentAppointments,
  subscribeStudentNotes, subscribeStudentJournals, subscribeStudentNlpAlerts,
  subscribeMasterStudents, subscribeRiskScores, subscribeNLPAlerts,
  mergeMasterStudentData, filterStudentReferrals, filterStudentMoodLogs,
  findRiskRecord, computeNlpScore, computeStudentRiskScore,
  severityToScore, addCounselorNote, updateCounselorNote,
} from './firestoreWellness';
import { ALL_DEPARTMENTS_OPTION, DepartmentSelect, getDepartmentLabel } from './departmentOptions';

const PER_PAGE = 8;

//  Helpers 

function moodEmoji(score) {
  if (score >= 4.5) return '';
  if (score >= 3.5) return '';
  if (score >= 2.5) return '';
  if (score >= 1.5) return '';
  return '';
}

function moodLabel(score) {
  if (score >= 4.5) return 'Happy';
  if (score >= 3.5) return 'Good';
  if (score >= 2.5) return 'Neutral';
  if (score >= 1.5) return 'Sad';
  return 'Very Sad';
}

function severityStyle(s) {
  const v = (s || '').toLowerCase();
  if (v === 'high' || v === 'critical') return 'bg-red-100 text-red-700 border-red-200';
  if (v === 'medium' || v === 'moderate') return 'bg-amber-100 text-amber-700 border-amber-200';
  return 'bg-green-100 text-green-700 border-green-200';
}

function apptStatusStyle(s) {
  const v = (s || '').toLowerCase();
  if (v === 'completed') return 'bg-blue-100 text-blue-700';
  if (['upcoming', 'approved', 'pending'].includes(v)) return 'bg-green-100 text-green-700';
  return 'bg-red-100 text-red-700';
}

function weeklyBuckets(logs, valueKey, fallback) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const buckets = days.map(d => ({ name: d, sum: 0, count: 0 }));
  logs.forEach(log => {
    const ts = log.createdAt || log.timestamp;
    if (!ts) return;
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return;
    const name = d.toLocaleDateString('en-US', { weekday: 'short' });
    const b = buckets.find(x => x.name === name);
    if (b) { b.sum += Number(log[valueKey]) || fallback; b.count++; }
  });
  return buckets.map(b => ({
    name: b.name,
    score: b.count ? Math.round((b.sum / b.count) * 10) / 10 : null,
  }));
}

//  Loading Skeleton 

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft flex items-center gap-4">
        <div className="w-12 h-12 bg-slate-100 rounded-xl" />
        <div className="space-y-2 flex-1">
          <div className="w-56 h-5 bg-slate-100 rounded-lg" />
          <div className="w-72 h-3 bg-slate-100 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft space-y-3">
            <div className="w-10 h-10 bg-slate-100 rounded-xl" />
            <div className="w-12 h-8 bg-slate-100 rounded-lg" />
            <div className="w-28 h-3 bg-slate-100 rounded-lg" />
            <div className="w-full h-10 bg-slate-50 rounded-xl" />
          </div>
        ))}
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="w-48 h-5 bg-slate-100 rounded-lg" />
        </div>
        <div className="p-5 space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="w-8 h-8 bg-slate-100 rounded-full" />
              <div className="flex-1 h-4 bg-slate-100 rounded-lg" />
              <div className="w-24 h-4 bg-slate-100 rounded-lg" />
              <div className="w-16 h-4 bg-slate-100 rounded-lg" />
              <div className="w-20 h-6 bg-slate-100 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

//  Student Profile Panel 

function StudentProfilePanel({ record, onClose }) {
  const student = record.student;
  const studentId = student?.id;

  const [moodLogs,     setMoodLogs]     = useState([]);
  const [referrals,    setReferrals]    = useState([]);
  const [nlpAlerts,    setNlpAlerts]    = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [notes,        setNotes]        = useState([]);
  const [journals,     setJournals]     = useState([]);
  const [profileLoading, setProfileLoading] = useState(true);
  const [newNote,      setNewNote]      = useState('');
  const [editingNote,  setEditingNote]  = useState(null);
  const [editText,     setEditText]     = useState('');
  const [savingNote,   setSavingNote]   = useState(false);
  const [noteFeedback, setNoteFeedback] = useState(null);

  useEffect(() => {
    if (!studentId) return;
    setProfileLoading(true);
    const unsubs = [];
    let ready = 0;

    const tick = () => { if (++ready >= 6) setProfileLoading(false); };
    const timeout = setTimeout(() => setProfileLoading(false), 8000);

    unsubs.push(subscribeStudentMoodLogs(studentId,     d => { setMoodLogs(d);     tick(); }, () => tick()));
    unsubs.push(subscribeStudentReferrals(studentId,    d => { setReferrals(d);    tick(); }, () => tick()));
    unsubs.push(subscribeStudentNlpAlerts(studentId,    d => { setNlpAlerts(d);    tick(); }, () => tick()));
    unsubs.push(subscribeStudentAppointments(studentId, d => { setAppointments(d); tick(); }, () => tick()));
    unsubs.push(subscribeStudentNotes(studentId,        d => { setNotes(d);        tick(); }, () => tick()));
    unsubs.push(subscribeStudentJournals(studentId,     d => { setJournals(d);     tick(); }, () => tick()));

    return () => { clearTimeout(timeout); unsubs.forEach(u => { try { u(); } catch {} }); };
  }, [studentId]);

  const avgMood = useMemo(() => {
    const scores = moodLogs.slice(0, 7).map(l => Number(l.moodScore) || 3).filter(n => !isNaN(n));
    return scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10
      : (Number(record.moodScore) || 3);
  }, [moodLogs, record.moodScore]);

  const nlpScore = useMemo(() => {
    const alertScores = nlpAlerts
      .map(a => Number(a.riskScore) || severityToScore(a.severity) || severityToScore(a.priority))
      .filter(n => n > 0);
    if (alertScores.length) {
      return Math.round(alertScores.reduce((a, b) => a + b, 0) / alertScores.length);
    }
    const journalScores = journals.map(j => Number(j.nlpScore || j.riskScore || j.sentimentScore) || 0).filter(n => n > 0);
    return journalScores.length
      ? Math.round(journalScores.reduce((a, b) => a + b, 0) / journalScores.length)
      : (Number(record.nlpScore) || 0);
  }, [nlpAlerts, journals, record.nlpScore]);

  const riskScore = record.riskScore ?? computeStudentRiskScore(avgMood, nlpScore, referrals.length, record.riskRecord);
  const riskLevel = getRiskLevel(riskScore);
  const rs = RISK_STYLES[riskLevel];

  const moodTrend = useMemo(() => weeklyBuckets(moodLogs, 'moodScore', 3), [moodLogs]);

  const sentimentTrend = useMemo(() => {
    const alertPoints = nlpAlerts.map(a => ({
      timestamp: a.createdAt,
      score: Number(a.riskScore) || severityToScore(a.severity) || severityToScore(a.priority),
    }));
    return weeklyBuckets(alertPoints, 'score', 0);
  }, [nlpAlerts]);

  const topKeywords = useMemo(() => {
    const map = {};
    const addKeywords = (items) => {
      items.forEach(item => {
        const list = item.keywords || item.nlpKeywords || item.detectedKeywords || [];
        list.forEach(kw => {
          const word  = typeof kw === 'string' ? kw : (kw?.word || kw?.text || '');
          const count = typeof kw === 'object' ? (kw?.count || kw?.frequency || 1) : 1;
          if (word) map[word] = (map[word] || 0) + count;
        });
      });
    };
    addKeywords(journals);
    addKeywords(nlpAlerts);
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([word, count]) => ({ word, count }));
  }, [journals, nlpAlerts]);

  const upcoming  = appointments.filter(a => ['upcoming','approved','pending'].includes((a.status||'').toLowerCase()));
  const completed = appointments.filter(a => (a.status||'').toLowerCase() === 'completed');
  const missed    = appointments.filter(a => ['missed','cancelled'].includes((a.status||'').toLowerCase()));

  const recommended = useMemo(() => {
    if (riskScore >= 81) return 'Immediate counseling intervention required';
    if (riskScore >= 61) return 'Schedule counseling session this week';
    if (riskScore >= 31) return 'Monitor mood and follow up';
    return 'Continue monitoring  no immediate action needed';
  }, [riskScore]);

  const handleAddNote = async () => {
    if (!newNote.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await addCounselorNote(studentId, newNote.trim(), 'Counselor Admin');
      setNewNote('');
      setNoteFeedback('Note saved successfully!');
      setTimeout(() => setNoteFeedback(null), 3000);
    } catch (err) {
      console.error('addNote:', err);
      setNoteFeedback('Failed to save note.');
    } finally { setSavingNote(false); }
  };

  const handleUpdateNote = async (id) => {
    if (!editText.trim() || savingNote) return;
    setSavingNote(true);
    try {
      await updateCounselorNote(id, editText.trim());
      setEditingNote(null); setEditText('');
      setNoteFeedback('Note updated!');
      setTimeout(() => setNoteFeedback(null), 3000);
    } catch (err) { console.error('updateNote:', err); }
    finally { setSavingNote(false); }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full md:w-[420px] bg-white shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 animate-in slide-in-from-right-4 duration-300">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        <h2 className="text-base font-bold text-slate-800">Student Wellness Profile</h2>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {profileLoading ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <RefreshCw className="w-7 h-7 text-green-500 animate-spin" />
          <p className="text-sm font-medium text-slate-400">Loading profile data</p>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {/* Student header card */}
          <div className="px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <img
                src={student?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(student?.name||'S')}&background=16A34A&color=fff&size=80`}
                alt={student?.name}
                className="w-14 h-14 rounded-xl object-cover ring-2 ring-green-100"
                onError={e => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(student?.name||'S')}&background=16A34A&color=fff&size=80`; }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-800 text-sm">{student?.name || 'Unknown'}</h3>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${rs.bg} ${rs.text} ${rs.border}`}>{riskLevel}</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{student?.studentId || student?.id || ''}  {getDepartmentLabel(student, '')}  {student?.yearLevel || ''}</p>
              </div>
            </div>
          </div>

          <div className="px-5 py-4 space-y-5">
            {/* A. Personal Information */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">A. Personal Information</h4>
                <span className="text-xs text-green-600 font-semibold cursor-pointer hover:underline">Edit</span>
              </div>
              <div className="grid grid-cols-2 gap-y-3 gap-x-4">
                {[['Full Name', student?.name], ['Student Number', student?.studentId || student?.id], ['Department / School', getDepartmentLabel(student, '')], ['Year Level', student?.yearLevel]].map(([label, val]) => (
                  <div key={label}>
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">{label}</p>
                    <p className="text-xs font-semibold text-slate-700">{val || ''}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* B. Mood Monitoring */}
            <section className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">B. Mood Monitoring</h4>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400">Average Mood Score</span>
                  <span className="text-sm font-extrabold text-amber-500">{avgMood}</span>
                </div>
              </div>
              {moodLogs.length > 0 ? (
                <ResponsiveContainer width="100%" height={90}>
                  <LineChart data={moodTrend} margin={{ top: 4, right: 4, left: -32, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 5]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e2e8f0' }} formatter={v => [v, 'Mood']} />
                    <Line type="monotone" dataKey="score" stroke="#eab308" strokeWidth={2} dot={{ r: 3, fill: '#eab308' }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-16 flex items-center justify-center bg-slate-50 rounded-xl">
                  <p className="text-xs text-slate-400">No mood data available yet</p>
                </div>
              )}
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-3 mb-2">Recent Mood Entries</p>
              {moodLogs.slice(0, 5).length > 0 ? (
                <div className="space-y-1.5">
                  {moodLogs.slice(0, 5).map(log => {
                    const sc = Number(log.moodScore) || 3;
                    return (
                      <div key={log.id} className="flex items-center justify-between text-xs">
                        <span className="text-slate-400 text-[11px]">{fmtDate(log.createdAt || log.timestamp)}</span>
                        <span className="font-medium text-slate-600">{log.moodType || moodLabel(sc)}</span>
                        <span>{moodEmoji(sc)}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-2">No recent mood entries</p>
              )}
            </section>

            {/* C. NLP Analysis */}
            <section className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">C. NLP Analysis</h4>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] text-slate-400">NLP Risk Score</span>
                  <span className={`text-sm font-extrabold ${nlpScore >= 61 ? 'text-red-500' : nlpScore >= 31 ? 'text-amber-500' : 'text-green-500'}`}>{nlpScore}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Top Detected Keywords</p>
                  {topKeywords.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {topKeywords.map(kw => (
                        <span key={kw.word} className="text-[10px] font-semibold px-2 py-0.5 bg-red-50 text-red-700 rounded-full border border-red-100">
                          {kw.word} ({kw.count})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No keywords detected</p>
                  )}
                </div>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-2">Sentiment Trend</p>
                  <ResponsiveContainer width="100%" height={65}>
                    <LineChart data={sentimentTrend} margin={{ top: 2, right: 2, left: -38, bottom: 0 }}>
                      <XAxis dataKey="name" tick={{ fontSize: 8, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
                      <YAxis domain={[0, 100]} hide />
                      <Line type="monotone" dataKey="score" stroke="#ef4444" strokeWidth={1.5} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            {/* D. Teacher Referrals */}
            <section className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">D. Teacher Referrals</h4>
                <span className="text-xs font-bold text-slate-600">Total Referrals <span className="text-green-600">{referrals.length}</span></span>
              </div>
              {referrals.length > 0 ? (
                <div className="space-y-2">
                  {referrals.slice(0, 3).map(ref => (
                    <div key={ref.id} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div>
                          <p className="text-[10px] text-slate-400">{fmtDate(ref.createdAt || ref.date)}</p>
                          <p className="text-xs font-semibold text-slate-700">{ref.referredBy || ref.teacherName || 'Teacher'}</p>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityStyle(ref.severity)}`}>
                          {ref.severity || 'Low'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{ref.observationReport || ref.observation || ref.notes || ref.reason || ''}</p>
                    </div>
                  ))}
                  {referrals.length > 3 && (
                    <p className="text-xs text-green-600 font-semibold cursor-pointer hover:underline">View All Referrals ({referrals.length})</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-3">No teacher referrals yet</p>
              )}
            </section>

            {/* E. Appointment History */}
            <section className="border-t border-slate-100 pt-4">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">E. Appointment History</h4>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  { label: 'Upcoming',  count: upcoming.length,  cls: 'text-green-700 bg-green-50 border-green-100' },
                  { label: 'Completed', count: completed.length, cls: 'text-blue-700 bg-blue-50 border-blue-100' },
                  { label: 'Missed',    count: missed.length,    cls: 'text-red-700 bg-red-50 border-red-100' },
                ].map(item => (
                  <div key={item.label} className={`rounded-xl p-2 text-center border ${item.cls}`}>
                    <p className="text-lg font-extrabold">{item.count}</p>
                    <p className="text-[10px] font-semibold">{item.label}</p>
                  </div>
                ))}
              </div>
              {appointments.length > 0 ? (
                <div className="space-y-2">
                  {appointments.slice(0, 3).map(appt => (
                    <div key={appt.id} className="flex items-start gap-2 p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                      <Calendar className="w-3.5 h-3.5 text-green-500 mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-semibold text-slate-700 truncate">{appt.type || appt.sessionType || 'Counseling Session'}</p>
                        <p className="text-[10px] text-slate-400">{fmtDatetime(appt.createdAt || appt.date)}</p>
                      </div>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${apptStatusStyle(appt.status)}`}>{appt.status || ''}</span>
                    </div>
                  ))}
                  {appointments.length > 3 && (
                    <p className="text-xs text-green-600 font-semibold cursor-pointer hover:underline mt-1">View All Appointments ({appointments.length})</p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-2">No appointments yet</p>
              )}
            </section>

            {/* F. Counselor Notes */}
            <section className="border-t border-slate-100 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">F. Counselor Notes</h4>
                <span className="text-xs text-green-600 font-semibold cursor-pointer hover:underline">View All</span>
              </div>
              {noteFeedback && (
                <div className="mb-2 px-3 py-2 bg-green-50 text-green-700 text-xs font-semibold rounded-xl border border-green-100">{noteFeedback}</div>
              )}
              <div className="flex gap-2 mb-3">
                <textarea
                  value={newNote}
                  onChange={e => setNewNote(e.target.value)}
                  placeholder="Add a counselor note"
                  rows={2}
                  className="flex-1 text-xs p-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-200 focus:border-green-300 resize-none"
                />
                <button
                  onClick={handleAddNote}
                  disabled={!newNote.trim() || savingNote}
                  className="px-3 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-40 text-white text-xs font-bold rounded-xl transition-colors self-end"
                >
                  {savingNote ? '' : 'Save'}
                </button>
              </div>
              {notes.length > 0 ? (
                <div className="space-y-2">
                  {notes.slice(0, 3).map(note => (
                    <div key={note.id} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div>
                          <p className="text-[10px] text-slate-400">{fmtDatetime(note.createdAt)}</p>
                          <p className="text-[10px] font-semibold text-green-600">{note.authorName || 'Counselor Admin'}</p>
                        </div>
                        <button onClick={() => { setEditingNote(note.id); setEditText(note.note || ''); }} className="p-1 hover:bg-slate-200 rounded-lg transition-colors">
                          <Edit3 className="w-3 h-3 text-slate-400" />
                        </button>
                      </div>
                      {editingNote === note.id ? (
                        <div className="space-y-2 mt-2">
                          <textarea value={editText} onChange={e => setEditText(e.target.value)} rows={2} className="w-full text-xs p-2 border border-green-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-200 resize-none" />
                          <div className="flex gap-2">
                            <button onClick={() => handleUpdateNote(note.id)} className="text-[10px] px-2 py-1 bg-green-600 text-white rounded-lg font-bold">Save</button>
                            <button onClick={() => { setEditingNote(null); setEditText(''); }} className="text-[10px] px-2 py-1 bg-slate-200 text-slate-600 rounded-lg font-bold">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-600 leading-relaxed">{note.note}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center py-2">No counselor notes yet</p>
              )}
            </section>

            {/* G. Risk Assessment */}
            <section className="border-t border-slate-100 pt-4 pb-2">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">G. Risk Assessment</h4>
              <div className="grid grid-cols-3 gap-3 mb-3">
                <div>
                  <p className="text-[9px] text-slate-400 mb-1.5 uppercase tracking-wide font-bold">Current Risk Level</p>
                  <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-lg border ${rs.bg} ${rs.text} ${rs.border}`}>{riskLevel}</span>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 mb-1.5 uppercase tracking-wide font-bold">Risk Score</p>
                  <p className="text-2xl font-extrabold text-slate-800">{riskScore}<span className="text-xs text-slate-400 font-normal">/100</span></p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 mb-1.5 uppercase tracking-wide font-bold">Recommended Action</p>
                  <p className="text-[11px] font-semibold text-slate-600 leading-snug">{recommended}</p>
                </div>
              </div>
              <p className="text-[9px] text-slate-300 font-medium">Formula: 40% Mood  40% NLP  20% Referrals</p>
            </section>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="px-4 py-3.5 border-t border-slate-100 shrink-0">
        <button className="w-full py-2.5 bg-green-600 hover:bg-green-700 active:scale-[0.98] text-white text-sm font-bold rounded-xl transition-all">
          Schedule Session
        </button>
      </div>
    </div>
  );
}

//  Main Page 

export default function StudentWellnessMonitoringPage() {
  const [students,      setStudents]      = useState([]);
  const [masterStudents,setMasterStudents]= useState([]);
  const [moodLogs,      setMoodLogs]      = useState([]);
  const [referrals,     setReferrals]     = useState([]);
  const [riskScores,    setRiskScores]    = useState([]);
  const [nlpAlerts,     setNlpAlerts]     = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [error,      setError]      = useState(null);
  const [selected,   setSelected]   = useState(null);
  const [search,     setSearch]     = useState('');
  const [course,     setCourse]     = useState(ALL_DEPARTMENTS_OPTION);
  const [riskFilter, setRiskFilter] = useState('All');
  const [page,       setPage]       = useState(1);
  const [exportMsg,  setExportMsg]  = useState(null);

  // Firebase subscriptions
  useEffect(() => {
    let cancelled = false;
    const unsubs = [];
    let s = false, ms = false, m = false, r = false, rs = false, nlp = false;
    const timeout = setTimeout(() => { if (!cancelled) setLoading(false); }, 10000);
    const check = () => {
      if (s && ms && m && r && rs && nlp && !cancelled) {
        setLoading(false);
        clearTimeout(timeout);
      }
    };

    unsubs.push(subscribeWellnessStudents(
      data => { if (!cancelled) { setStudents(data); s = true; check(); } },
      err  => { if (!cancelled) { setError('Unable to load student data.'); s = true; check(); } }
    ));
    unsubs.push(subscribeMasterStudents(
      data => { if (!cancelled) { setMasterStudents(data); ms = true; check(); } },
      ()   => { if (!cancelled) { ms = true; check(); } }
    ));
    unsubs.push(subscribeAllMoodLogs(
      data => { if (!cancelled) { setMoodLogs(data); m = true; check(); } },
      ()   => { if (!cancelled) { m = true; check(); } }
    ));
    unsubs.push(subscribeAllReferrals(
      data => { if (!cancelled) { setReferrals(data); r = true; check(); } },
      ()   => { if (!cancelled) { r = true; check(); } }
    ));
    unsubs.push(subscribeRiskScores(
      data => { if (!cancelled) { setRiskScores(data); rs = true; check(); } },
      ()   => { if (!cancelled) { rs = true; check(); } }
    ));
    unsubs.push(subscribeNLPAlerts(
      data => { if (!cancelled) { setNlpAlerts(data); nlp = true; check(); } },
      ()   => { if (!cancelled) { nlp = true; check(); } }
    ));

    return () => { cancelled = true; clearTimeout(timeout); unsubs.forEach(u => { try { u(); } catch {} }); };
  }, []);

  const enrichedStudents = useMemo(
    () => mergeMasterStudentData(students, masterStudents),
    [students, masterStudents]
  );

  // Compute per-student wellness records from live app data
  const wellnessData = useMemo(() => {
    return enrichedStudents.map(student => {
      const studentMoods = filterStudentMoodLogs(moodLogs, student);
      const moodScores = studentMoods.slice(0, 7).map(l => Number(l.moodScore) || 3);
      const moodScore = moodScores.length
        ? Math.round(moodScores.reduce((a, b) => a + b, 0) / moodScores.length * 10) / 10
        : Number(student.moodScore) || 3;

      const studentRefs = filterStudentReferrals(referrals, student);
      const refCount = studentRefs.length;
      const riskRecord = findRiskRecord(riskScores, student);
      const nlpScore = computeNlpScore(student, nlpAlerts, riskRecord);
      const riskScore = computeStudentRiskScore(moodScore, nlpScore, refCount, riskRecord);
      const riskLevel = getRiskLevel(riskScore);
      const lastActivity = studentMoods[0]?.timestamp || studentMoods[0]?.createdAt
        || riskRecord?.updatedAt || student.updatedAt || null;

      return { student, moodScore, nlpScore, referralCount: refCount, riskScore, riskLevel, lastActivity, riskRecord };
    });
  }, [enrichedStudents, moodLogs, referrals, riskScores, nlpAlerts]);

  // Summary counts
  const summary = useMemo(() => {
    const total = wellnessData.length || 1;
    const c = { 'Low Risk': 0, 'Moderate Risk': 0, 'High Risk': 0, 'Critical Risk': 0 };
    wellnessData.forEach(w => { c[w.riskLevel] = (c[w.riskLevel] || 0) + 1; });
    const pct = v => Math.round((v / total) * 100);
    return {
      total: wellnessData.length,
      low:      { count: c['Low Risk'],      pct: pct(c['Low Risk']) },
      moderate: { count: c['Moderate Risk'], pct: pct(c['Moderate Risk']) },
      high:     { count: c['High Risk'],     pct: pct(c['High Risk']) },
      critical: { count: c['Critical Risk'], pct: pct(c['Critical Risk']) },
    };
  }, [wellnessData]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return wellnessData.filter(w => {
      const name = (w.student.name || '').toLowerCase();
      const id   = String(w.student.studentId || w.student.id || '').toLowerCase();
      return (
        (!q || name.includes(q) || id.includes(q) || getDepartmentLabel(w.student, '').toLowerCase().includes(q)) &&
        (course === ALL_DEPARTMENTS_OPTION || getDepartmentLabel(w.student, '') === course) &&
        (riskFilter === 'All' || w.riskLevel === riskFilter)
      );
    });
  }, [wellnessData, search, course, riskFilter]);

  const totalPages   = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated    = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  // Analytics data
  const riskPieData = [
    { name: 'Low Risk',      value: summary.low.count,      color: '#16a34a' },
    { name: 'Moderate Risk', value: summary.moderate.count, color: '#d97706' },
    { name: 'High Risk',     value: summary.high.count,     color: '#ea580c' },
    { name: 'Critical Risk', value: summary.critical.count, color: '#dc2626' },
  ].filter(d => d.value > 0);

  const moodTrendData     = useMemo(() => weeklyBuckets(moodLogs, 'moodScore', 3), [moodLogs]);
  const nlpTrendData = useMemo(() => {
    const alertPoints = nlpAlerts.map(a => ({
      timestamp: a.createdAt,
      score: Number(a.riskScore) || severityToScore(a.severity) || severityToScore(a.priority),
    }));
    return weeklyBuckets(alertPoints, 'score', 0);
  }, [nlpAlerts]);

  const referralTrendData = useMemo(() => {
    const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
    const buckets = weeks.map(w => ({ name: w, count: 0 }));
    const now = Date.now();
    referrals.forEach(ref => {
      const ts = ref.createdAt || ref.date;
      if (!ts) return;
      const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
      if (isNaN(d.getTime())) return;
      const wk = Math.floor((now - d.getTime()) / (7 * 24 * 60 * 60 * 1000));
      if (wk >= 0 && wk < 4) buckets[3 - wk].count++;
    });
    return buckets;
  }, [referrals]);

  const handleExport = () => {
    const rows = filtered.map(w =>
      [w.student.name, w.student.id, w.moodScore, w.nlpScore, w.referralCount, w.riskLevel, w.riskScore, fmtDate(w.lastActivity)].join(',')
    );
    const csv = ['Student Name,Student Number,Mood Score,NLP Score,Referral Count,Risk Level,Risk Score,Last Activity', ...rows].join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
      download: `mindmate_wellness_${new Date().toISOString().split('T')[0]}.csv`,
    });
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setExportMsg('Report exported successfully!');
    setTimeout(() => setExportMsg(null), 3000);
  };

  if (loading) return <LoadingSkeleton />;

  const SUMMARY_CARDS = [
    { label: 'Low Risk Students',      data: summary.low,      iconBg: 'bg-green-100',  iconColor: 'text-green-600',  lineColor: '#16a34a', dotStyle: 'bg-green-500' },
    { label: 'Moderate Risk Students', data: summary.moderate, iconBg: 'bg-amber-100',  iconColor: 'text-amber-600',  lineColor: '#d97706', dotStyle: 'bg-amber-500' },
    { label: 'High Risk Students',     data: summary.high,     iconBg: 'bg-orange-100', iconColor: 'text-orange-600', lineColor: '#ea580c', dotStyle: 'bg-orange-500' },
    { label: 'Critical Risk Students', data: summary.critical, iconBg: 'bg-red-100',    iconColor: 'text-red-600',    lineColor: '#dc2626', dotStyle: 'bg-red-500' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Export feedback toast */}
      {exportMsg && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl flex items-center gap-2 shadow-lg shadow-green-600/15 animate-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 shrink-0" />
          <span className="text-sm font-semibold">{exportMsg}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-green-100 rounded-xl shrink-0">
            <Brain className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Student Wellness Monitoring</h1>
            <p className="text-xs text-slate-400 font-medium mt-0.5">Monitor and track student mental wellness and risk levels in real-time.</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <DepartmentSelect
            includeAll
            value={course}
            onChange={value => { setCourse(value); setPage(1); }}
            className="text-xs px-3 py-2.5 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer"
          />
          <button className="flex items-center gap-1.5 px-3 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition-colors">
            <Filter className="w-3.5 h-3.5" /> Filter
          </button>
          <button
            onClick={handleExport}
            className="flex items-center gap-1.5 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md shadow-green-600/10"
          >
            <Download className="w-3.5 h-3.5" /> Export Report
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error} Live Firebase data may be unavailable.
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {SUMMARY_CARDS.map(({ label, data, iconBg, iconColor, lineColor, dotStyle }) => {
          const sparkData = [
            { v: Math.max(0, data.count - 3) }, { v: Math.max(0, data.count - 1) },
            { v: Math.max(0, data.count - 2) }, { v: Math.max(0, data.count + 1) },
            { v: Math.max(0, data.count - 1) }, { v: data.count },
          ];
          return (
            <div key={label} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 group">
              <div className="flex items-start justify-between mb-3">
                <div className={`p-2.5 rounded-xl ${iconBg} group-hover:scale-105 transition-transform`}>
                  <Users className={`w-4 h-4 ${iconColor}`} />
                </div>
                <button className="p-1 text-slate-200 hover:text-slate-400 transition-colors">
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>
              <p className="text-3xl font-extrabold text-slate-800 mb-1">{data.count}</p>
              <p className="text-slate-400 text-xs font-semibold mb-3">{data.pct}% of all students</p>
              <div className="h-10 -mx-1 mb-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={sparkData}>
                    <Line type="monotone" dataKey="v" stroke={lineColor} strokeWidth={1.5} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-3 h-3 text-green-500" />
                <span className="text-[10px] text-slate-400 font-medium">from last month</span>
              </div>
              <p className="text-xs font-semibold text-slate-600 mt-1">{label}</p>
            </div>
          );
        })}
      </div>

      {/* Main Wellness Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        {/* Table header */}
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-slate-800">All Students Wellness Overview</h2>
            <p className="text-xs text-slate-400 mt-0.5">{filtered.length} students monitored</p>
          </div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search students"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-200 bg-slate-50 w-44"
              />
            </div>
            <select
              value={riskFilter}
              onChange={e => { setRiskFilter(e.target.value); setPage(1); }}
              className="text-xs px-3 py-2 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer"
            >
              <option value="All">All Risk Levels</option>
              <option value="Low Risk">Low Risk</option>
              <option value="Moderate Risk">Moderate Risk</option>
              <option value="High Risk">High Risk</option>
              <option value="Critical Risk">Critical Risk</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Student Number</th>
                <th className="py-3 px-4"><span className="flex items-center gap-1">Mood Score <Info className="w-3 h-3" /></span></th>
                <th className="py-3 px-4"><span className="flex items-center gap-1">NLP Score <Info className="w-3 h-3" /></span></th>
                <th className="py-3 px-4">Referral Count</th>
                <th className="py-3 px-4">Risk Level</th>
                <th className="py-3 px-4">Last Activity</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center">
                        <Brain className="w-8 h-8 text-slate-200" />
                      </div>
                      <p className="text-sm font-semibold text-slate-500">No student wellness data available yet.</p>
                      <p className="text-xs text-slate-400 max-w-xs">Students will appear here once they log activity in the MindMate app.</p>
                    </div>
                  </td>
                </tr>
              ) : paginated.map(w => {
                const rs = RISK_STYLES[w.riskLevel];
                const dotColors = { 'Low Risk': 'bg-green-500', 'Moderate Risk': 'bg-amber-500', 'High Risk': 'bg-orange-500', 'Critical Risk': 'bg-red-500' };
                return (
                  <tr key={w.student.id} className="hover:bg-slate-50/60 transition-colors group">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <img
                          src={w.student.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(w.student.name||'S')}&background=16A34A&color=fff&size=60`}
                          alt={w.student.name}
                          className="w-8 h-8 rounded-full object-cover"
                          onError={e => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(w.student.name||'S')}&background=16A34A&color=fff&size=60`; }}
                        />
                        <span className="font-bold text-slate-800">{w.student.name || ''}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-medium">{w.student.studentId || w.student.id || ''}</td>
                    <td className="py-3.5 px-4">
                      <span className={`font-bold ${w.moodScore >= 3.5 ? 'text-green-600' : w.moodScore >= 2.5 ? 'text-amber-600' : 'text-red-600'}`}>{w.moodScore}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`font-bold ${w.nlpScore <= 30 ? 'text-green-600' : w.nlpScore <= 60 ? 'text-amber-600' : 'text-red-600'}`}>{w.nlpScore}</span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">{w.referralCount}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] font-bold rounded-full border ${rs.bg} ${rs.text} ${rs.border}`}>
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColors[w.riskLevel]}`} />
                        {w.riskLevel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-medium whitespace-nowrap">{fmtDate(w.lastActivity)}</td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => setSelected(w)}
                        className="px-3 py-1.5 text-green-600 border border-green-200 hover:bg-green-50 rounded-xl text-[10px] font-bold transition-colors"
                      >
                        View Student
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > PER_PAGE && (
          <div className="px-5 py-4 border-t border-slate-50 flex items-center justify-between">
            <p className="text-xs text-slate-400 font-medium">
              Showing {(page - 1) * PER_PAGE + 1}{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length} students
            </p>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronLeft className="w-4 h-4 text-slate-500" />
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(n => (
                <button key={n} onClick={() => setPage(n)} className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${page === n ? 'bg-green-600 text-white' : 'border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>{n}</button>
              ))}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Risk Distribution */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-slate-800 text-sm mb-1">Risk Distribution</h3>
          {riskPieData.length > 0 ? (
            <>
              <div className="relative flex items-center justify-center h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={riskPieData} cx="50%" cy="50%" innerRadius={42} outerRadius={62} paddingAngle={3} dataKey="value">
                      {riskPieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={v => [v, 'Students']} contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute text-center pointer-events-none">
                  <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wide">Total</p>
                  <p className="text-xl font-extrabold text-slate-800">{summary.total}</p>
                </div>
              </div>
              <div className="space-y-1.5">
                {riskPieData.map(d => (
                  <div key={d.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} /><span className="text-slate-500 font-medium">{d.name}</span></div>
                    <span className="font-bold text-slate-700">{d.value}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-36 flex items-center justify-center">
              <p className="text-xs text-slate-400">No data available yet</p>
            </div>
          )}
        </div>

        {/* Average Mood Trend */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-slate-800 text-sm">Average Mood Trend</h3>
          <p className="text-[10px] text-slate-400 mb-3">(This Week)</p>
          <ResponsiveContainer width="100%" height={120}>
            <LineChart data={moodTrendData} margin={{ top: 5, right: 5, left: -32, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 5]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={v => [v, 'Avg Mood']} />
              <Line type="monotone" dataKey="score" stroke="#16a34a" strokeWidth={2} dot={{ r: 3, fill: '#16a34a' }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* NLP Score Trend */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-slate-800 text-sm">NLP Score Trend</h3>
          <p className="text-[10px] text-slate-400 mb-3">(This Week)</p>
          <ResponsiveContainer width="100%" height={120}>
            <LineChart data={nlpTrendData} margin={{ top: 5, right: 5, left: -32, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={v => [v, 'NLP Score']} />
              <Line type="monotone" dataKey="score" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3, fill: '#3b82f6' }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Referral Trend */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-slate-800 text-sm">Referral Trend</h3>
          <p className="text-[10px] text-slate-400 mb-3">(This Month)</p>
          <ResponsiveContainer width="100%" height={120}>
            <BarChart data={referralTrendData} margin={{ top: 5, right: 5, left: -32, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} formatter={v => [v, 'Referrals']} />
              <Bar dataKey="count" fill="#a78bfa" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Student Profile Panel overlay */}
      {selected && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]" onClick={() => setSelected(null)} />
          <StudentProfilePanel record={selected} onClose={() => setSelected(null)} />
        </>
      )}
    </div>
  );
}
