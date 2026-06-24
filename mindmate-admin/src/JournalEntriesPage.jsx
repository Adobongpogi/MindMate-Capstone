import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen, Search, Download, Eye, Bell, Flag, ChevronLeft, ChevronRight,
  X, Lock, Users, Shield, Filter, AlertTriangle, TrendingUp, Tag,
} from 'lucide-react';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  subscribeJournalEntriesManagement,
  filterJournalEntries,
  queueJournalSafetySync,
  markJournalReviewed,
  createJournalNLPAlert,
  notifyCounselorForJournal,
  canViewFullJournalEntry,
  NLP_STATUS_STYLES,
  PRIVACY_STATUS_STYLES,
  RISK_LEVEL_STYLES,
  SAFETY_KEYWORDS,
} from './firestoreJournalEntries';

const TABS = ['All Entries', 'Flagged Entries', 'Shared With Counselor', 'Private Entries', 'Mood Trends'];
const MOOD_FILTERS = ['All Moods', 'Great', 'Good', 'Okay', 'Low', 'Sad', 'Anxious', 'Stressed', 'Frustrated', 'Overwhelmed'];
const PRIVACY_FILTERS = ['All Privacy', 'Private', 'Shared With Counselor', 'Case Review Access', 'Flagged Review'];
const NLP_FILTERS = ['All NLP Status', 'Pending Scan', 'Clean', 'Flagged', 'Reviewed'];
const RISK_FILTERS = ['All Risk Levels', 'Low', 'Moderate', 'High', 'Critical'];

const PIE_COLORS = ['#16a34a', '#3b82f6', '#ca8a04', '#ea580c', '#7c3aed', '#ef4444', '#f97316', '#64748b', '#0d9488'];

function fmtNum(v) {
  const n = Number(v);
  return (Number.isFinite(n) ? n : 0).toLocaleString();
}

function fmtTrend(trend) {
  const n = Number(trend) || 0;
  const sign = n > 0 ? '' : n < 0 ? '' : '';
  return `${sign} ${Math.abs(n)}% vs last 7 days`;
}

function Avatar({ src, name }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (!src) {
    return (
      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold flex-shrink-0">
        {initials}
      </div>
    );
  }
  return <img src={src} alt={name} className="h-8 w-8 rounded-full object-cover flex-shrink-0" />;
}

function Badge({ label, styles }) {
  const s = styles?.[label] || { text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.bg} ${s.text} ${s.border}`}>
      {label}
    </span>
  );
}

function HighlightedPreview({ text, keywords = [] }) {
  if (!text) return <span className="text-slate-400 italic">Preview hidden for privacy</span>;
  const lower = text.toLowerCase();
  const matches = [...new Set([
    ...keywords,
    ...SAFETY_KEYWORDS.filter(k => lower.includes(k.toLowerCase())),
  ])];
  if (!matches.length) return <span className="text-slate-600">{text}{text.length >= 80 ? '' : ''}</span>;

  const pattern = new RegExp(`(${matches.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  const parts = text.split(pattern);
  const matchSet = new Set(matches.map(k => k.toLowerCase()));
  return (
    <span className="text-slate-600">
      {parts.map((part, i) =>
        matchSet.has(part.toLowerCase())
          ? <mark key={i} className="bg-red-100 text-red-700 rounded px-0.5">{part}</mark>
          : part
      )}
      
    </span>
  );
}

export default function JournalEntriesPage({ onOpenCaseProfile }) {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('All Entries');
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState('All Moods');
  const [privacyFilter, setPrivacyFilter] = useState('All Privacy');
  const [nlpFilter, setNlpFilter] = useState('All NLP Status');
  const [riskFilter, setRiskFilter] = useState('All Risk Levels');
  const [courseFilter, setCourseFilter] = useState('All Courses');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(8);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    return subscribeJournalEntriesManagement((dashboard) => {
      setData(dashboard);
      queueJournalSafetySync(dashboard.entries, dashboard.studentMap);
    }, err => console.error('journal entries:', err));
  }, []);

  const entries = data?.entries || [];
  const summary = data?.summary || {};
  const analytics = data?.analytics || {};
  const isEmpty = data?.isEmpty ?? true;

  const courses = useMemo(() => {
    const set = new Set(entries.map(e => e.course).filter(c => c && c !== ''));
    return ['All Courses', ...Array.from(set).sort()];
  }, [entries]);

  const filters = useMemo(() => ({
    search: searchQuery,
    mood: moodFilter,
    privacy: privacyFilter,
    nlpStatus: nlpFilter,
    riskLevel: riskFilter,
    course: courseFilter,
    startDate: startDate || null,
    endDate: endDate || null,
  }), [searchQuery, moodFilter, privacyFilter, nlpFilter, riskFilter, courseFilter, startDate, endDate]);

  const tabEntries = useMemo(() => {
    let list = filterJournalEntries(entries, filters);
    if (activeTab === 'Flagged Entries') list = list.filter(e => e.isFlagged || e.nlpStatus === 'Flagged');
    else if (activeTab === 'Shared With Counselor') list = list.filter(e => e.sharedWithCounselor);
    else if (activeTab === 'Private Entries') list = list.filter(e => e.privacyStatus === 'Private' && !e.isFlagged);
    return list;
  }, [entries, filters, activeTab]);

  const totalPages = Math.max(1, Math.ceil(tabEntries.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginated = tabEntries.slice(startIndex, startIndex + rowsPerPage);

  useEffect(() => { setCurrentPage(1); }, [activeTab, filters, rowsPerPage]);

  const resolveStudent = (studentId) => data?.studentMap?.get(String(studentId)) || null;

  const runAction = async (fn) => {
    setActionLoading(true);
    try { await fn(); } catch (err) {
      console.error(err);
      showFeedback(err?.message || 'Action failed.');
    } finally { setActionLoading(false); }
  };

  const handleExport = () => {
    const rows = [['Student', 'Student Number', 'Mood', 'Title', 'Privacy', 'NLP Status', 'Risk Level', 'Date']];
    tabEntries.forEach(e => {
      rows.push([
        e.studentName, e.studentNumber, e.moodTag, `"${(e.title || '').replace(/"/g, '""')}"`,
        e.privacyStatus, e.nlpStatus, e.riskLevel, e.createdAtLabel,
      ]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'journal_entries_report.csv';
    a.click();
  };

  const clearFilters = () => {
    setSearchQuery('');
    setMoodFilter('All Moods');
    setPrivacyFilter('All Privacy');
    setNlpFilter('All NLP Status');
    setRiskFilter('All Risk Levels');
    setCourseFilter('All Courses');
    setStartDate('');
    setEndDate('');
  };

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading journal entries</p>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        <PageHeader onExport={handleExport} />
        <div className="bg-white border border-slate-100 rounded-2xl p-16 text-center shadow-soft">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="font-bold text-slate-700 text-lg">No journal entries yet.</p>
          <p className="text-sm text-slate-400 mt-2 max-w-md mx-auto">
            Journal entries from the MindMate app will appear here once students start writing.
          </p>
        </div>
      </div>
    );
  }

  const summaryCards = [
    { key: 'totalEntries', title: 'Total Journal Entries', Icon: BookOpen, color: 'bg-green-50 text-green-700', sub: e => fmtTrend(e.trend) },
    { key: 'entriesThisWeek', title: 'Entries This Week', Icon: TrendingUp, color: 'bg-blue-50 text-blue-700', sub: e => fmtTrend(e.trend) },
    { key: 'flaggedEntries', title: 'Flagged Entries', Icon: Flag, color: 'bg-red-50 text-red-700', sub: e => fmtTrend(e.trend) },
    { key: 'sharedWithCounselor', title: 'Shared With Counselor', Icon: Users, color: 'bg-orange-50 text-orange-700', sub: e => fmtTrend(e.trend) },
    { key: 'mostCommonMood', title: 'Most Common Mood', Icon: AlertTriangle, color: 'bg-purple-50 text-purple-700', sub: e => `${e.pct || 0}% of entries` },
    { key: 'avgFrequency', title: 'Avg. Journal Frequency', Icon: BookOpen, color: 'bg-teal-50 text-teal-700', sub: () => 'per active student / week' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <PageHeader onExport={handleExport} />

      <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map(card => {
          const stat = summary[card.key] || { value: 0 };
          const display = card.key === 'avgFrequency'
            ? `${stat.value || 0} / week`
            : card.key === 'mostCommonMood'
              ? stat.value || ''
              : fmtNum(stat.value);
          return (
            <div key={card.key} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
              <div className={`p-2.5 rounded-xl ${card.color} inline-block mb-2`}>
                <card.Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-slate-800">{display}</p>
              <p className="text-[10px] text-slate-400 font-medium">{card.sub(stat)}</p>
              <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">{card.title}</p>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
            <div className="flex flex-wrap gap-1 p-3 border-b border-slate-50">
              {TABS.map(tab => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeTab === tab ? 'bg-green-600 text-white shadow-md' : 'text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {tab}
                  {tab === 'Flagged Entries' && (data.flaggedEntries?.length || 0) > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 bg-red-500 text-white rounded-full text-[9px]">{data.flaggedEntries.length}</span>
                  )}
                  {tab === 'Shared With Counselor' && (data.sharedEntries?.length || 0) > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 bg-orange-500 text-white rounded-full text-[9px]">{data.sharedEntries.length}</span>
                  )}
                  {tab === 'Private Entries' && (data.privateEntries?.length || 0) > 0 && (
                    <span className="ml-1 px-1.5 py-0.5 bg-slate-500 text-white rounded-full text-[9px]">{data.privateEntries.length}</span>
                  )}
                </button>
              ))}
            </div>

            {activeTab !== 'Mood Trends' && (
              <>
                <div className="p-4 border-b border-slate-50 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="relative sm:col-span-2">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search student name, number, title, or tag"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none font-semibold"
                      />
                    </div>
                    <select value={moodFilter} onChange={e => setMoodFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
                      {MOOD_FILTERS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <select value={privacyFilter} onChange={e => setPrivacyFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
                      {PRIVACY_FILTERS.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <select value={nlpFilter} onChange={e => setNlpFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
                      {NLP_FILTERS.map(n => <option key={n} value={n}>{n}</option>)}
                    </select>
                    <select value={riskFilter} onChange={e => setRiskFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
                      {RISK_FILTERS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                    <select value={courseFilter} onChange={e => setCourseFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600">
                      {courses.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600" />
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold text-slate-600" />
                    <button type="button" onClick={clearFilters} className="px-3 py-2.5 text-xs font-bold text-green-700 bg-green-50 border border-green-200 rounded-xl flex items-center justify-center gap-1">
                      <Filter className="w-3.5 h-3.5" /> Clear
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <JournalTable
                    rows={paginated}
                    onView={setSelectedEntry}
                    onCaseProfile={id => onOpenCaseProfile?.(id)}
                    onNLP={entry => runAction(async () => {
                      await createJournalNLPAlert(entry, resolveStudent(entry.studentId));
                      showFeedback('NLP alert created.');
                    })}
                  />
                </div>

                <Pagination
                  startIndex={startIndex}
                  total={tabEntries.length}
                  rowsPerPage={rowsPerPage}
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                  onRowsChange={setRowsPerPage}
                />
              </>
            )}

            {activeTab === 'Mood Trends' && (
              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-slate-50 rounded-2xl p-4">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Mood Distribution</h4>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={analytics.moodDistribution || []} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                          {(analytics.moodDistribution || []).map((_, i) => (
                            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v, n, p) => [`${v} (${p.payload.pct}%)`, n]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(analytics.moodDistribution || []).map((m, i) => (
                        <span key={m.name} className="text-[10px] font-semibold text-slate-600 flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                          {m.name} {m.pct}%
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-4">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Journal Entries Per Day</h4>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={analytics.entriesPerDay || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                        <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#16a34a" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-slate-50 rounded-2xl p-4">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3 flex items-center gap-1"><Tag className="w-3.5 h-3.5" /> Most Common Tags</h4>
                    <div className="space-y-2">
                      {(analytics.topTags || []).map(t => (
                        <div key={t.tag} className="flex justify-between text-xs font-semibold">
                          <span className="text-slate-600">#{t.tag}</span>
                          <span className="text-slate-800">{t.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-2xl p-4">
                    <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">Repeated Low-Mood Patterns</h4>
                    <div className="space-y-2">
                      {(analytics.repeatedLowMoodStudents || []).length === 0 ? (
                        <p className="text-xs text-slate-400">No repeated patterns detected.</p>
                      ) : (analytics.repeatedLowMoodStudents || []).map(s => (
                        <div key={s.studentId} className="flex justify-between items-center text-xs">
                          <div>
                            <p className="font-bold text-slate-800">{s.studentName}</p>
                            <p className="text-slate-400">{s.course}</p>
                          </div>
                          <span className="font-bold text-red-600">{s.count} entries</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <Sidebar
          analytics={analytics}
          onExport={handleExport}
          onNLP={() => {
            const flagged = data.flaggedEntries?.[0];
            if (!flagged) return showFeedback('No flagged entries.');
            runAction(async () => {
              await createJournalNLPAlert(flagged, resolveStudent(flagged.studentId));
              showFeedback('NLP alert created.');
            });
          }}
        />
      </div>

      {selectedEntry && (
        <EntryDetailModal
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          loading={actionLoading}
          onReview={() => runAction(async () => {
            await markJournalReviewed(selectedEntry);
            showFeedback('Marked as reviewed.');
          })}
          onNotify={() => runAction(async () => {
            await notifyCounselorForJournal(selectedEntry, resolveStudent(selectedEntry.studentId));
            showFeedback('Counselor notified.');
          })}
          onNLP={() => runAction(async () => {
            await createJournalNLPAlert(selectedEntry, resolveStudent(selectedEntry.studentId));
            showFeedback('NLP alert created.');
          })}
          onCaseProfile={() => {
            onOpenCaseProfile?.(selectedEntry.studentId);
            setSelectedEntry(null);
          }}
        />
      )}
    </div>
  );
}

function PageHeader({ onExport }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-green-50 text-green-600"><BookOpen className="w-6 h-6" /></div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">Journal Entries</h1>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">
            Monitor student journal activity and emotional well-being trends while respecting privacy.
          </p>
        </div>
      </div>
      <button type="button" onClick={onExport} className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50">
        <Download className="w-3.5 h-3.5" /> Export Report
      </button>
    </div>
  );
}

function JournalTable({ rows, onView, onCaseProfile, onNLP }) {
  if (!rows.length) {
    return <div className="p-12 text-center text-sm font-semibold text-slate-500">No journal entries found.</div>;
  }
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
          <th className="text-left px-4 py-3">Student</th>
          <th className="text-left px-3 py-3">Student Number</th>
          <th className="text-left px-3 py-3">Mood</th>
          <th className="text-left px-3 py-3">Title</th>
          <th className="text-left px-3 py-3 min-w-[160px]">Content Preview</th>
          <th className="text-left px-3 py-3">Tags</th>
          <th className="text-left px-3 py-3">Privacy</th>
          <th className="text-left px-3 py-3">NLP Status</th>
          <th className="text-left px-3 py-3">Risk Level</th>
          <th className="text-left px-3 py-3">Date Created</th>
          <th className="text-left px-3 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(entry => (
          <tr key={entry.journalId} className="border-t border-slate-50 hover:bg-slate-50/50">
            <td className="px-4 py-3">
              <div className="flex items-center gap-2">
                <Avatar src={entry.studentPhoto} name={entry.studentName} />
                <div>
                  <p className="font-bold text-slate-800">{entry.studentName}</p>
                  <p className="text-[10px] text-slate-400">{entry.course}  {entry.yearLevel}</p>
                </div>
              </div>
            </td>
            <td className="px-3 py-3 text-slate-600 font-semibold">{entry.studentNumber}</td>
            <td className="px-3 py-3 whitespace-nowrap">{entry.moodEmoji} {entry.moodTag}</td>
            <td className="px-3 py-3 font-semibold text-slate-700 max-w-[120px] truncate">{entry.title}</td>
            <td className="px-3 py-3 max-w-[200px]">
              <HighlightedPreview
                text={entry.canViewFull ? entry.contentPreview : entry.contentPreview.slice(0, 80)}
                keywords={entry.isFlagged ? entry.flaggedKeywords : []}
              />
            </td>
            <td className="px-3 py-3">
              <div className="flex flex-wrap gap-1">
                {(entry.tags || []).slice(0, 2).map(t => (
                  <span key={t} className="px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded text-[9px] font-bold">{t}</span>
                ))}
              </div>
            </td>
            <td className="px-3 py-3">
              <span className="flex items-center gap-1">
                <Lock className="w-3 h-3 text-slate-400" />
                <Badge label={entry.privacyStatus} styles={PRIVACY_STATUS_STYLES} />
              </span>
            </td>
            <td className="px-3 py-3"><Badge label={entry.nlpStatus} styles={NLP_STATUS_STYLES} /></td>
            <td className="px-3 py-3"><Badge label={entry.riskLevel} styles={RISK_LEVEL_STYLES} /></td>
            <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{entry.createdAtLabel}</td>
            <td className="px-3 py-3">
              <div className="flex gap-1">
                <button type="button" title="View Metadata" onClick={() => onView(entry)} className="p-1.5 rounded-lg border border-slate-100 text-slate-400 hover:text-green-600 hover:bg-green-50"><Eye className="w-3.5 h-3.5" /></button>
                <button type="button" title="Case Profile" onClick={() => onCaseProfile(entry.studentId)} className="p-1.5 rounded-lg border border-slate-100 text-slate-400 hover:text-blue-600 hover:bg-blue-50"><Users className="w-3.5 h-3.5" /></button>
                <button type="button" title="Create NLP Alert" onClick={() => onNLP(entry)} className="p-1.5 rounded-lg border border-slate-100 text-slate-400 hover:text-red-600 hover:bg-red-50"><Flag className="w-3.5 h-3.5" /></button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Pagination({ startIndex, total, rowsPerPage, currentPage, totalPages, onPageChange, onRowsChange }) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-slate-50 text-xs">
      <span className="text-slate-500">
        Showing {total === 0 ? 0 : startIndex + 1} to {Math.min(startIndex + rowsPerPage, total)} of {total} entries
      </span>
      <div className="flex items-center gap-3">
        <select value={rowsPerPage} onChange={e => onRowsChange(Number(e.target.value))} className="px-2 py-1 border rounded-lg text-xs font-semibold">
          {[5, 8, 10, 20].map(n => <option key={n} value={n}>{n} rows</option>)}
        </select>
        <div className="flex gap-1">
          <button type="button" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)} className="p-1.5 border rounded-lg disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
          <span className="px-2 py-1 font-bold">{currentPage} / {totalPages}</span>
          <button type="button" disabled={currentPage === totalPages} onClick={() => onPageChange(currentPage + 1)} className="p-1.5 border rounded-lg disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}

function Sidebar({ analytics, onExport, onNLP }) {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-4 pb-3 border-b border-slate-50">Mood Distribution</h3>
        <div className="space-y-2">
          {(analytics.moodDistribution || []).slice(0, 6).map(m => (
            <div key={m.name} className="flex justify-between text-xs font-semibold">
              <span className="text-slate-600">{m.name}</span>
              <span className="text-slate-800">{m.pct}%</span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-4 pb-3 border-b border-slate-50">Top Tags</h3>
        <div className="space-y-2">
          {(analytics.topTags || []).slice(0, 6).map(t => (
            <div key={t.tag} className="flex justify-between text-xs font-semibold">
              <span className="text-slate-600">#{t.tag}</span>
              <span className="text-slate-800">{t.count}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Quick Actions</h3>
        <div className="space-y-2 text-xs font-bold">
          <button type="button" onClick={onNLP} className="w-full py-2.5 px-3 bg-red-50 text-red-700 rounded-xl text-left">Create NLP Alert</button>
          <button type="button" onClick={onExport} className="w-full py-2.5 px-3 bg-slate-50 text-slate-700 rounded-xl text-left flex items-center gap-2"><Download className="w-3.5 h-3.5" /> Export Journal Report</button>
        </div>
      </div>
      <div className="bg-green-600 rounded-2xl p-5 text-white shadow-soft">
        <div className="flex items-center gap-2 mb-2"><Shield className="w-5 h-5" /><h3 className="font-bold text-sm">Privacy Protected</h3></div>
        <p className="text-xs text-green-100 leading-relaxed">
          Full journal content is only visible when flagged, shared with counselor, or part of a case review.
        </p>
      </div>
    </div>
  );
}

function EntryDetailModal({ entry, onClose, loading, onReview, onNotify, onNLP, onCaseProfile }) {
  const canViewFull = canViewFullJournalEntry(entry);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b flex items-center justify-between">
          <h3 className="font-bold text-slate-800">{canViewFull ? 'Journal Entry' : 'Journal Metadata'}</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
          <div className="flex items-center gap-3">
            <Avatar src={entry.studentPhoto} name={entry.studentName} />
            <div>
              <p className="font-bold text-slate-800">{entry.studentName}</p>
              <p className="text-xs text-slate-500">{entry.studentNumber}  {entry.course}  {entry.yearLevel}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge label={entry.privacyStatus} styles={PRIVACY_STATUS_STYLES} />
            <Badge label={entry.nlpStatus} styles={NLP_STATUS_STYLES} />
            <Badge label={entry.riskLevel} styles={RISK_LEVEL_STYLES} />
            <span className="px-2 py-0.5 bg-slate-100 rounded-full text-xs font-bold">{entry.moodEmoji} {entry.moodTag}</span>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-bold mb-1">Title</p>
            <p className="font-semibold text-slate-800">{entry.title}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400 uppercase font-bold mb-1">Content</p>
            {canViewFull ? (
              <div className="bg-slate-50 p-4 rounded-xl leading-relaxed text-slate-700 whitespace-pre-wrap">
                {entry.content}
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-xs text-amber-800">
                <Lock className="w-4 h-4 inline mr-1" />
                Full content is private. Only metadata and a short preview are shown.
                <p className="mt-2 text-slate-600 italic">"{entry.contentPreview.slice(0, 80)}"</p>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Words</p><p className="font-bold text-lg">{entry.wordCount}</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Tags</p><p className="font-bold text-lg">{(entry.tags || []).length}</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Created</p><p className="font-bold text-[10px] mt-1">{entry.createdAtLabel}</p></div>
          </div>
          {(entry.tags || []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {entry.tags.map(t => <span key={t} className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold">{t}</span>)}
            </div>
          )}
        </div>
        <div className="p-5 border-t bg-slate-50/50 flex flex-wrap gap-2 justify-end">
          <button type="button" disabled={loading} onClick={onCaseProfile} className="px-3 py-2 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold">Open Case Profile</button>
          <button type="button" disabled={loading} onClick={onReview} className="px-3 py-2 bg-amber-50 text-amber-700 rounded-xl text-xs font-bold">Mark Reviewed</button>
          <button type="button" disabled={loading} onClick={onNotify} className="px-3 py-2 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold flex items-center gap-1"><Bell className="w-3.5 h-3.5" /> Notify Counselor</button>
          <button type="button" disabled={loading} onClick={onNLP} className="px-3 py-2 bg-red-50 text-red-700 rounded-xl text-xs font-bold">Create NLP Alert</button>
        </div>
      </div>
    </div>
  );
}
