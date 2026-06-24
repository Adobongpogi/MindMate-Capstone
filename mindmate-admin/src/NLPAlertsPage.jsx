import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, Bell, BellOff, Calendar, CheckCircle, ChevronDown,
  ChevronLeft, ChevronRight, Download, Eye, Filter, Search, Shield,
  TrendingUp, User, X, XCircle, MessageSquare, BookOpen, Activity,
  ClipboardList, Globe, MessageCircle,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import {
  SEVERITY_STYLES, STATUS_STYLES, SOURCE_STYLES,
  subscribeNLPAlerts, updateAlertStatus, fmtDate, fmtDatetime,
} from './firestoreNLPAlerts';

//  Constants 

const PAGE_SIZE = 8;

const SOURCE_TABS = [
  'All Sources', 'Chatbot', 'Journal', 'Mood Logs', 'Self-Assessment',
  'Teacher Referral', 'MindSpace Post', 'MindSpace Comment',
];

const ALL_STATUSES  = ['All Statuses', 'New', 'Under Review', 'Counselor Notified', 'Appointment Scheduled', 'Resolved'];
const ALL_SEVERITIES = ['All Severities', 'Low', 'Moderate', 'High', 'Critical'];

const MOOD_ICONS = { 1: '', 2: '', 3: '', 4: '', 5: '' };

//  Source Icon Component 
function SourceIcon({ source, size = 14 }) {
  const icons = {
    'Chatbot': MessageSquare,
    'Journal': BookOpen,
    'Mood Logs': Activity,
    'Self-Assessment': ClipboardList,
    'Teacher Referral': User,
    'MindSpace Post': Globe,
    'MindSpace Comment': MessageCircle,
  };
  const Icon = icons[source] || AlertTriangle;
  return <Icon size={size} />;
}

//  Loading Skeleton 
function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-4 lg:grid-cols-6">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl p-4 border border-slate-200 animate-pulse">
            <div className="h-3 bg-slate-200 rounded w-2/3 mb-2" />
            <div className="h-7 bg-slate-200 rounded w-1/2 mb-1" />
            <div className="h-2 bg-slate-100 rounded w-1/3" />
          </div>
        ))}
      </div>
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-6 py-4 border-b border-slate-100 animate-pulse">
            <div className="h-8 w-8 bg-slate-200 rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="h-3 bg-slate-200 rounded w-1/4" />
              <div className="h-2 bg-slate-100 rounded w-1/3" />
            </div>
            <div className="h-5 bg-slate-200 rounded w-20" />
            <div className="h-5 bg-slate-200 rounded w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

//  Sentiment Bar 
function SentimentBar({ sentiment }) {
  const { positive = 0, neutral = 0, negative = 0 } = sentiment || {};
  return (
    <div className="space-y-2">
      <div className="flex h-4 rounded-full overflow-hidden">
        <div className="bg-green-400 transition-all" style={{ width: `${positive}%` }} title={`Positive ${positive}%`} />
        <div className="bg-slate-300 transition-all" style={{ width: `${neutral}%` }} title={`Neutral ${neutral}%`} />
        <div className="bg-red-400 transition-all" style={{ width: `${negative}%` }} title={`Negative ${negative}%`} />
      </div>
      <div className="flex gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-400 inline-block" />{positive}% Positive</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />{neutral}% Neutral</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" />{negative}% Negative</span>
      </div>
    </div>
  );
}

//  Self-Assessment Score Bar 
function AssessmentBar({ score, max = 20 }) {
  const pct = Math.round((score / max) * 100);
  const color = pct >= 75 ? 'bg-red-500' : pct >= 50 ? 'bg-orange-400' : pct >= 30 ? 'bg-amber-400' : 'bg-green-400';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-600 w-8 text-right">{score}/{max}</span>
    </div>
  );
}

//  Evidence Section 
function EvidenceSection({ alert }) {
  const ev = alert?.evidence;
  if (!ev) return null;

  if (ev.type === 'chatbot') return (
    <div className="space-y-2">
      {ev.messages?.map((m, i) => (
        <div key={i} className="flex items-start gap-2">
          <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
            <User size={12} className="text-green-700" />
          </div>
          <div className="bg-green-50 border border-green-100 rounded-lg px-3 py-2 flex-1">
            <p className="text-sm text-slate-700 italic">"{m.text}"</p>
            <p className="text-xs text-slate-400 mt-1">{m.time}</p>
          </div>
        </div>
      ))}
    </div>
  );

  if (ev.type === 'journal') return (
    <div className="space-y-3">
      {ev.entries?.map((e, i) => (
        <div key={i} className="bg-purple-50 border border-purple-100 rounded-lg p-3">
          <p className="text-sm text-slate-700 italic">"{e.text}"</p>
          <p className="text-xs text-slate-400 mt-2">{e.date}</p>
        </div>
      ))}
    </div>
  );

  if (ev.type === 'mood') return (
    <div className="space-y-2">
      {ev.logs?.map((l, i) => (
        <div key={i} className="flex items-center gap-3 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
          <span className="text-xl">{MOOD_ICONS[l.score] || ''}</span>
          <div className="flex-1">
            <span className="text-sm font-medium text-slate-700">{l.mood}</span>
            {l.note && <p className="text-xs text-slate-500 mt-0.5">{l.note}</p>}
          </div>
          <span className="text-xs text-slate-400">{l.date}</span>
        </div>
      ))}
    </div>
  );

  if (ev.type === 'selfassessment') return (
    <div className="space-y-3">
      {Object.values(ev.scores || {}).map((s, i) => (
        <div key={i}>
          <div className="flex justify-between text-xs text-slate-600 mb-1">
            <span>{s.label}</span>
            <span className="font-medium">{s.level}</span>
          </div>
          <AssessmentBar score={s.score} max={s.max} />
        </div>
      ))}
    </div>
  );

  if (ev.type === 'referral') return (
    <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 space-y-2">
      <p className="text-sm text-slate-700 italic">"{ev.note}"</p>
      <div className="flex gap-4 text-xs text-slate-500">
        <span>Referred by: <strong className="text-slate-700">{ev.teacher}</strong></span>
        <span>{ev.date}</span>
      </div>
    </div>
  );

  if (ev.type === 'mindspace') return (
    <div className="space-y-3">
      {ev.posts?.map((p, i) => (
        <div key={i} className="bg-teal-50 border border-teal-100 rounded-lg p-3">
          <p className="text-sm text-slate-700 italic">"{p.text}"</p>
          <div className="flex gap-4 text-xs text-slate-400 mt-2">
            <span>{p.date}</span>
            {p.likes !== undefined && <span> {p.likes}</span>}
            {p.comments !== undefined && <span> {p.comments}</span>}
          </div>
        </div>
      ))}
    </div>
  );

  return null;
}

//  Alert Drawer 
function AlertDrawer({ alert, onClose, onStatusChange }) {
  const [updating, setUpdating] = useState(false);

  if (!alert) return null;

  const sev    = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.Low;
  const st     = STATUS_STYLES[alert.status]     || STATUS_STYLES.New;
  const srcSt  = SOURCE_STYLES[alert.alertSource] || {};

  async function doStatus(status) {
    setUpdating(true);
    try {
      await updateAlertStatus(alert.id, status);
    } catch {
      // Mock mode: update locally
    }
    onStatusChange?.(alert.id, status);
    setUpdating(false);
  }

  const quickActions = [
    { label: 'Mark Reviewed',      status: 'Under Review',          color: 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200', icon: Eye },
    { label: 'Notify Counselor',   status: 'Counselor Notified',    color: 'bg-purple-50 hover:bg-purple-100 text-purple-700 border-purple-200', icon: Bell },
    { label: 'Schedule Appt.',     status: 'Appointment Scheduled', color: 'bg-green-50 hover:bg-green-100 text-green-700 border-green-200', icon: Calendar },
    { label: 'Resolve Alert',      status: 'Resolved',              color: 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200', icon: CheckCircle },
  ];

  return (
    <div className="fixed inset-0 z-50 flex" style={{ backgroundColor: 'rgba(15,23,42,0.45)' }}>
      {/* Backdrop */}
      <div className="flex-1" onClick={onClose} />

      {/* Drawer */}
      <div className="w-full max-w-xl bg-white h-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} className="text-green-600" />
            <span className="font-semibold text-slate-800">Alert Details</span>
            <span className="text-xs text-slate-400 ml-1">#{alert.alertId}</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/*  Student Info  */}
          <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-green-50 to-white">
            <div className="flex items-center gap-3">
              <img
                src={alert.profilePhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(alert.studentName)}&background=16a34a&color=fff&size=64`}
                alt={alert.studentName}
                className="w-14 h-14 rounded-full object-cover border-2 border-green-200 flex-shrink-0"
                onError={e => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(alert.studentName)}&background=16a34a&color=fff&size=64`; }}
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-slate-900 text-base truncate">{alert.studentName}</h3>
                <p className="text-xs text-slate-500">{alert.studentNumber}  {alert.yearLevel}</p>
                <p className="text-xs text-slate-500">{alert.course}</p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${sev.bg} ${sev.text} ${sev.border}`}>
                  {alert.severity}
                </span>
                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${st.bg} ${st.text} ${st.border}`}>
                  {alert.status}
                </span>
              </div>
            </div>
          </div>

          {/*  Alert Information  */}
          <div className="px-5 py-4 border-b border-slate-100">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Alert Information</h4>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Alert Source</span>
                <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium ${srcSt.bg || 'bg-slate-50'} ${srcSt.text || 'text-slate-700'}`}>
                  <SourceIcon source={alert.alertSource} size={12} />
                  {alert.alertSource}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Alert Type</span>
                <span className="text-slate-700 font-medium">{alert.alertType}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Risk Score</span>
                <div className="flex items-center gap-1.5">
                  <span className={`text-lg font-bold ${sev.text}`}>{alert.riskScore}</span>
                  <span className="text-xs text-slate-400">/ 100</span>
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-400 block mb-0.5">Detected</span>
                <span className="text-slate-700">{fmtDatetime(alert.createdAt)}</span>
              </div>
            </div>
          </div>

          {/*  NLP Analysis  */}
          <div className="px-5 py-4 border-b border-slate-100">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">NLP Analysis</h4>

            {/* Keywords */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-slate-500">Flagged Keywords</span>
                <span className="text-xs text-slate-400">{alert.keywordFrequency} occurrences detected</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {alert.detectedKeywords?.map((kw, i) => (
                  <span key={i} className="bg-red-50 text-red-700 border border-red-200 text-xs px-2 py-0.5 rounded-full font-medium">
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            {/* Sentiment */}
            <div className="mb-4">
              <span className="text-xs text-slate-500 block mb-2">Sentiment Distribution</span>
              <SentimentBar sentiment={alert.sentiment} />
            </div>

            {/* Risk Trend Chart */}
            <div>
              <span className="text-xs text-slate-500 block mb-2">Risk Score Trend (Last 4 weeks)</span>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={alert.riskTrend || []} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e2e8f0' }}
                      formatter={v => [`${v}`, 'Risk Score']}
                    />
                    <Line
                      type="monotone" dataKey="score" stroke="#16a34a"
                      strokeWidth={2} dot={{ fill: '#16a34a', r: 3 }} activeDot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/*  Evidence  */}
          <div className="px-5 py-4 border-b border-slate-100">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
              Evidence
              <span className={`ml-2 text-xs font-medium px-2 py-0.5 rounded-md ${srcSt.bg || 'bg-slate-50'} ${srcSt.text || 'text-slate-600'}`}>
                {alert.alertSource}
              </span>
            </h4>
            <EvidenceSection alert={alert} />
          </div>

          {/*  Quick Actions  */}
          <div className="px-5 py-4">
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Quick Actions</h4>
            <div className="grid grid-cols-2 gap-2">
              {quickActions.map(a => {
                const Icon = a.icon;
                const isCurrent = alert.status === a.status;
                return (
                  <button
                    key={a.status}
                    onClick={() => doStatus(a.status)}
                    disabled={updating || isCurrent}
                    className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-semibold transition-all ${a.color} ${isCurrent ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <Icon size={14} />
                    {a.label}
                    {isCurrent && <span className="ml-1 text-[10px] opacity-70">(current)</span>}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 pt-3 border-t border-slate-100">
              <button className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors">
                <Download size={14} />
                Export Alert Report
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

//  Main Page 
export default function NLPAlertsPage() {
  const [alerts, setAlerts]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState(null);
  const [selected, setSelected]       = useState(null);
  const [sourceTab, setSourceTab]     = useState('All Sources');
  const [search, setSearch]           = useState('');
  const [filterStatus, setFilterStatus]     = useState('All Statuses');
  const [filterSeverity, setFilterSeverity] = useState('All Severities');
  const [page, setPage]               = useState(1);

  //  Subscription 
  useEffect(() => {
    const unsub = subscribeNLPAlerts(
      data => { setAlerts(data); setLoading(false); },
      err  => { setError('Unable to connect to database.'); setLoading(false); }
    );
    return unsub;
  }, []);

  //  Local status update (mock-safe) 
  function handleStatusChange(id, status) {
    setAlerts(prev => prev.map(a => a.id === id ? { ...a, status } : a));
    setSelected(prev => prev?.id === id ? { ...prev, status } : prev);
  }

  //  Summary Counts 
  const summary = useMemo(() => {
    const total    = alerts.length;
    const critical = alerts.filter(a => a.severity === 'Critical').length;
    const high     = alerts.filter(a => a.severity === 'High').length;
    const newToday = alerts.filter(a => {
      const d = new Date(a.createdAt);
      const now = new Date();
      return d.toDateString() === now.toDateString();
    }).length;
    const unresolved = alerts.filter(a => a.status !== 'Resolved').length;
    const avgRisk  = total ? Math.round(alerts.reduce((s, a) => s + (a.riskScore || 0), 0) / total) : 0;
    return { total, critical, high, newToday, unresolved, avgRisk };
  }, [alerts]);

  //  Filters 
  const filtered = useMemo(() => {
    let list = alerts;
    if (sourceTab !== 'All Sources') list = list.filter(a => a.alertSource === sourceTab);
    if (filterStatus !== 'All Statuses') list = list.filter(a => a.status === filterStatus);
    if (filterSeverity !== 'All Severities') list = list.filter(a => a.severity === filterSeverity);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(a =>
        a.studentName?.toLowerCase().includes(q) ||
        a.studentNumber?.toLowerCase().includes(q) ||
        a.alertType?.toLowerCase().includes(q) ||
        a.alertId?.toLowerCase().includes(q) ||
        a.detectedKeywords?.some(k => k.toLowerCase().includes(q))
      );
    }
    return list;
  }, [alerts, sourceTab, filterStatus, filterSeverity, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageData   = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // Reset page on filter change
  useEffect(() => { setPage(1); }, [sourceTab, filterStatus, filterSeverity, search]);

  //  CSV Export 
  function exportCSV() {
    const cols = ['Alert ID', 'Student Name', 'Student No.', 'Course', 'Year Level', 'Source', 'Alert Type', 'Severity', 'Risk Score', 'Status', 'Detected At'];
    const rows = filtered.map(a => [
      a.alertId, a.studentName, a.studentNumber, a.course, a.yearLevel,
      a.alertSource, a.alertType, a.severity, a.riskScore, a.status,
      fmtDatetime(a.createdAt),
      ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
    const csv  = [cols.join(','), ...rows].join('\n');
    const url  = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a    = document.createElement('a');
    a.href     = url; a.download = 'nlp_alerts.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const summaryCards = [
    { label: 'Total Alerts',    value: summary.total,     icon: AlertTriangle, color: 'text-slate-700', bg: 'bg-slate-50', iconColor: 'text-slate-500' },
    { label: 'Critical',        value: summary.critical,  icon: XCircle,       color: 'text-red-700',   bg: 'bg-red-50',   iconColor: 'text-red-500' },
    { label: 'High Severity',   value: summary.high,      icon: TrendingUp,    color: 'text-orange-700',bg: 'bg-orange-50',iconColor: 'text-orange-500' },
    { label: 'New Today',       value: summary.newToday,  icon: Bell,          color: 'text-blue-700',  bg: 'bg-blue-50',  iconColor: 'text-blue-500' },
    { label: 'Unresolved',      value: summary.unresolved,icon: Shield,        color: 'text-amber-700', bg: 'bg-amber-50', iconColor: 'text-amber-500' },
    { label: 'Avg Risk Score',  value: summary.avgRisk,   icon: Activity,      color: 'text-green-700', bg: 'bg-green-50', iconColor: 'text-green-500' },
  ];

  //  Source tab counts 
  const tabCounts = useMemo(() => {
    const counts = { 'All Sources': alerts.length };
    SOURCE_TABS.slice(1).forEach(src => {
      counts[src] = alerts.filter(a => a.alertSource === src).length;
    });
    return counts;
  }, [alerts]);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">
      <div className="p-6 space-y-5 max-w-[1400px] mx-auto">

        {/*  Page Header  */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">NLP Alert Management</h1>
            <p className="text-sm text-slate-500 mt-0.5">AI-powered mental health signal detection across all student activity sources</p>
          </div>
          <button
            onClick={exportCSV}
            className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {error && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700 flex items-center gap-2">
            <BellOff size={15} />
            {error}
          </div>
        )}

        {loading ? <LoadingSkeleton /> : (
          <>
            {/*  Summary Cards  */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {summaryCards.map((c, i) => {
                const Icon = c.icon;
                return (
                  <div key={i} className={`${c.bg} rounded-xl p-4 border border-slate-200 shadow-sm`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-slate-500 font-medium leading-tight">{c.label}</span>
                      <Icon size={16} className={c.iconColor} />
                    </div>
                    <p className={`text-2xl font-bold ${c.color}`}>{c.value}</p>
                  </div>
                );
              })}
            </div>

            {/*  Source Tabs  */}
            <div className="flex gap-1 overflow-x-auto pb-1">
              {SOURCE_TABS.map(tab => (
                <button
                  key={tab}
                  onClick={() => setSourceTab(tab)}
                  className={`flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-lg text-xs font-semibold transition-colors border
                    ${sourceTab === tab
                      ? 'bg-green-600 text-white border-green-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                >
                  {tab !== 'All Sources' && <SourceIcon source={tab} size={12} />}
                  {tab}
                  <span className={`ml-0.5 ${sourceTab === tab ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-500'} text-[10px] rounded-full px-1.5`}>
                    {tabCounts[tab] || 0}
                  </span>
                </button>
              ))}
            </div>

            {/*  Filter Bar  */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search student, alert type, keyword"
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
                />
              </div>
              <div className="flex gap-2">
                <div className="relative">
                  <select
                    value={filterStatus}
                    onChange={e => setFilterStatus(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 cursor-pointer"
                  >
                    {ALL_STATUSES.map(s => <option key={s}>{s}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
                <div className="relative">
                  <select
                    value={filterSeverity}
                    onChange={e => setFilterSeverity(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 cursor-pointer"
                  >
                    {ALL_SEVERITIES.map(s => <option key={s}>{s}</option>)}
                  </select>
                  <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/*  Table  */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
                <span className="text-sm font-semibold text-slate-700">
                  {filtered.length} Alert{filtered.length !== 1 ? 's' : ''}
                  {sourceTab !== 'All Sources' && <span className="text-slate-400 font-normal ml-1"> {sourceTab}</span>}
                </span>
                <Filter size={14} className="text-slate-400" />
              </div>

              {filtered.length === 0 ? (
                <div className="py-20 text-center">
                  <Shield size={36} className="mx-auto text-slate-300 mb-3" />
                  <p className="text-slate-500 font-medium">No alerts found</p>
                  <p className="text-sm text-slate-400 mt-1">Try adjusting your filters or search query</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        {['Alert ID', 'Student', 'Source', 'Alert Type', 'Severity', 'Risk Score', 'Status', 'Detected', 'Action'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {pageData.map(alert => {
                        const sev   = SEVERITY_STYLES[alert.severity] || SEVERITY_STYLES.Low;
                        const st    = STATUS_STYLES[alert.status]     || STATUS_STYLES.New;
                        const srcSt = SOURCE_STYLES[alert.alertSource] || {};
                        return (
                          <tr
                            key={alert.id}
                            className="hover:bg-green-50/40 transition-colors cursor-pointer"
                            onClick={() => setSelected(alert)}
                          >
                            <td className="px-4 py-3.5 text-xs text-slate-400 font-mono whitespace-nowrap">{alert.alertId}</td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <img
                                  src={alert.profilePhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(alert.studentName)}&background=16a34a&color=fff&size=40`}
                                  alt={alert.studentName}
                                  className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0"
                                  onError={e => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(alert.studentName)}&background=16a34a&color=fff&size=40`; }}
                                />
                                <div>
                                  <p className="font-semibold text-slate-800 text-sm">{alert.studentName}</p>
                                  <p className="text-xs text-slate-400">{alert.studentNumber}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap ${srcSt.bg || 'bg-slate-50'} ${srcSt.text || 'text-slate-600'}`}>
                                <SourceIcon source={alert.alertSource} size={11} />
                                {alert.alertSource}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">{alert.alertType}</td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${sev.bg} ${sev.text} ${sev.border}`}>
                                <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: sev.dot }} />
                                {alert.severity}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${alert.riskScore}%`,
                                      background: alert.riskScore >= 75 ? '#dc2626' : alert.riskScore >= 50 ? '#ea580c' : alert.riskScore >= 30 ? '#d97706' : '#16a34a',
                                    }}
                                  />
                                </div>
                                <span className={`font-bold text-sm ${sev.text}`}>{alert.riskScore}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${st.bg} ${st.text} ${st.border}`}>
                                {alert.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-xs text-slate-400 whitespace-nowrap">{fmtDate(alert.createdAt)}</td>
                            <td className="px-4 py-3.5">
                              <button
                                onClick={e => { e.stopPropagation(); setSelected(alert); }}
                                className="p-1.5 rounded-lg hover:bg-green-100 text-green-600 transition-colors"
                                title="View details"
                              >
                                <Eye size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/*  Pagination  */}
              {filtered.length > PAGE_SIZE && (
                <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100 bg-slate-50">
                  <span className="text-xs text-slate-500">
                    Showing {(page - 1) * PAGE_SIZE + 1}{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(p => Math.max(1, p - 1))}
                      disabled={page === 1}
                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed text-slate-500 transition-colors"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {[...Array(totalPages)].map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setPage(i + 1)}
                        className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                          page === i + 1
                            ? 'bg-green-600 text-white'
                            : 'text-slate-500 hover:bg-white'
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                    <button
                      onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                      disabled={page === totalPages}
                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed text-slate-500 transition-colors"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/*  Alert Drawer  */}
      {selected && (
        <AlertDrawer
          alert={selected}
          onClose={() => setSelected(null)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
}
