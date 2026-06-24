import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity, AlertTriangle, BarChart2, Bell, Brain, ChevronDown,
  ChevronLeft, ChevronRight, CheckCircle, Download, ExternalLink,
  Eye, Filter, MessageCircle, MoreVertical, Search, Shield,
  TrendingUp, User, X, Zap, BookOpen, Smile, ClipboardList,
  Globe, MessageSquare,
} from 'lucide-react';
import {
  LineChart, Line, AreaChart, Area, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  aggregateRiskAnalytics, RISK_LEVEL_STYLES, SOURCE_META,
  subscribeRiskScores, scoreTextColor, fmtDate, fmtDatetime,
} from './firestoreRiskScoring';

//  Constants 

const PAGE_SIZE = 8;

const COURSES = ['All Courses', 'BSCS', 'BSEd', 'BSIT', 'BSBA', 'BSMkt', 'BSArch', 'BSE', 'BSAcc', 'BSNurs', 'BSPsych', 'BSComm', 'BSMedTech', 'BSCrim', 'BSCE'];
const YEARS   = ['All Year Levels', '1st Year', '2nd Year', '3rd Year', '4th Year'];
const RISKS   = ['All Risk Levels', 'Critical', 'High', 'Moderate', 'Low'];

const SOURCE_ICONS = {
  'Chatbot NLP':        MessageSquare,
  'Journal NLP':        BookOpen,
  'Mood Logs':          Smile,
  'Self Assessment':    ClipboardList,
  'Teacher Referral':   User,
  'MindSpace Activity': Globe,
};

//  Risk Gauge (SVG half-circle speedometer) 

function RiskGauge({ score }) {
  const r = 60;
  const circumference = Math.PI * r;
  const offset = circumference * (1 - Math.max(0, Math.min(100, score)) / 100);
  const color = score >= 75 ? '#dc2626' : score >= 50 ? '#ea580c' : score >= 30 ? '#d97706' : '#16a34a';
  const level = score >= 75 ? 'Critical' : score >= 50 ? 'High' : score >= 30 ? 'Moderate' : 'Low';
  const range = score >= 75 ? '(75 - 100)' : score >= 50 ? '(50 - 74)' : score >= 30 ? '(30 - 49)' : '(0 - 29)';

  return (
    <div className="flex flex-col items-center">
      <div className="relative">
        <svg viewBox="0 0 160 90" width="160" height="90">
          {/* Track */}
          <path d="M 20 80 A 60 60 0 0 0 140 80" fill="none" stroke="#f1f5f9" strokeWidth="14" strokeLinecap="round" />
          {/* Progress */}
          <path d="M 20 80 A 60 60 0 0 0 140 80" fill="none" stroke={color} strokeWidth="14" strokeLinecap="round"
            strokeDasharray={circumference} strokeDashoffset={offset} />
          {/* Score text */}
          <text x="80" y="70" textAnchor="middle" fontSize="30" fontWeight="800" fill={color}>{score}</text>
          <text x="80" y="84" textAnchor="middle" fontSize="10" fill="#94a3b8">/100</text>
        </svg>
      </div>
      <div className="flex items-center gap-3 -mt-1">
        <span className="text-xs text-slate-400">Risk Level</span>
        <div>
          <span className="text-sm font-bold" style={{ color }}>{level}</span>
          <span className="text-xs text-slate-400 ml-1">{range}</span>
        </div>
      </div>
    </div>
  );
}

//  Student Risk Breakdown Panel 

function StudentRiskPanel({ student, onClose }) {
  const rl = RISK_LEVEL_STYLES[student.riskLevel] || RISK_LEVEL_STYLES.Low;

  const autoActions = useMemo(() => {
    if (student.riskLevel === 'Critical') return [
      'Notify counselor immediately',
      'Create student case profile',
      'Recommend emergency appointment',
      'Move to critical review queue',
    ];
    if (student.riskLevel === 'High') return [
      'Notify counselor',
      'Create NLP alert',
      'Add to priority monitoring',
    ];
    if (student.riskLevel === 'Moderate') return [
      'Add to monitoring list',
    ];
    return ['Continue regular monitoring'];
  }, [student.riskLevel]);

  return (
    <div className="w-[360px] bg-white border-l border-slate-200 shadow-2xl flex-shrink-0 flex flex-col overflow-hidden">
      {/* Panel header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-white sticky top-0 z-10">
        <span className="font-bold text-slate-800 text-sm uppercase tracking-wide">Student Risk Breakdown</span>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/*  Student Info  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <img
              src={student.profilePhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.studentName)}&background=16a34a&color=fff&size=80`}
              alt={student.studentName}
              className="w-14 h-14 rounded-full object-cover border-2 border-slate-200 flex-shrink-0"
              onError={e => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(student.studentName)}&background=16a34a&color=fff&size=80`; }}
            />
            <div>
              <h3 className="font-bold text-slate-900 text-base">{student.studentName}</h3>
              <p className="text-xs text-slate-500">{student.studentNumber}</p>
              <p className="text-xs text-slate-500">{student.courseAbbr || student.course}  {student.yearLevel}</p>
              <button className="mt-1 flex items-center gap-1 text-xs text-green-600 hover:underline font-medium">
                View Full Profile <ExternalLink size={10} />
              </button>
            </div>
          </div>
        </div>

        {/*  Final Risk Score Gauge  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Final Risk Score</p>
          <RiskGauge score={student.finalRiskScore} />
        </div>

        {/*  Score Breakdown  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Score Breakdown</p>
          <div className="space-y-3">
            {SOURCE_META.map(src => {
              const score = student[src.key] || 0;
              return (
                <div key={src.key}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-slate-600 font-medium">{src.label} ({src.weight}%)</span>
                    <span className="text-xs font-bold text-slate-700">{score}/100</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: src.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/*  Risk History  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Risk History</p>
          <div className="space-y-2">
            {(student.riskHistory || []).slice().reverse().map((h, i, arr) => (
              <div key={i} className="flex items-start gap-3">
                <div className="w-5 h-5 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-white text-[10px] font-bold">{arr.length - i}</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500">{fmtDatetime(h.date)}</p>
                    <span className={`text-sm font-bold ${h.score >= 75 ? 'text-red-600' : h.score >= 50 ? 'text-orange-600' : h.score >= 30 ? 'text-amber-600' : 'text-green-600'}`}>{h.score}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{h.reason}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/*  Automated Recommendations  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Automated Recommendations</p>
          <div className="space-y-2">
            {(student.recommendations || []).map((rec, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle size={14} className="text-green-500 flex-shrink-0" />
                <span className="text-xs text-slate-700">{rec}</span>
              </div>
            ))}
          </div>
        </div>

        {/*  Auto Actions  */}
        <div className="px-5 py-4 border-b border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Automated Actions</p>
          <div className="space-y-2">
            {autoActions.map((a, i) => (
              <div key={i} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium ${student.riskLevel === 'Critical' ? 'bg-red-50 text-red-700 border border-red-200' : student.riskLevel === 'High' ? 'bg-orange-50 text-orange-700 border border-orange-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                <Zap size={12} />
                {a}
              </div>
            ))}
          </div>
        </div>

        {/*  Create Case Profile  */}
        <div className="px-5 py-4">
          <button className="w-full py-3 bg-green-700 hover:bg-green-800 text-white text-sm font-bold rounded-xl transition-colors shadow-sm">
            Create Case Profile
          </button>
        </div>
      </div>
    </div>
  );
}

//  Custom Pie Label 

function PieLabel({ cx, cy, midAngle, innerRadius, outerRadius, pct }) {
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * Math.PI / 180);
  const y = cy + r * Math.sin(-midAngle * Math.PI / 180);
  if (pct < 5) return null;
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight="600">
      {pct}%
    </text>
  );
}

//  Main Page 

export default function AutomaticRiskScoringPage() {
  const [students, setStudents]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState(null);
  const [selected, setSelected]         = useState(null);
  const [search, setSearch]             = useState('');
  const [filterCourse, setFilterCourse] = useState('All Courses');
  const [filterYear, setFilterYear]     = useState('All Year Levels');
  const [filterRisk, setFilterRisk]     = useState('All Risk Levels');
  const [page, setPage]                 = useState(1);

  useEffect(() => {
    const unsub = subscribeRiskScores(
      data => { setStudents(data); setLoading(false); },
      err  => { setError('Unable to load risk scores. Check your Firestore connection.'); setLoading(false); }
    );
    return unsub;
  }, []);

  //  Filtered list 
  const filtered = useMemo(() => {
    let list = students;
    if (filterCourse !== 'All Courses')    list = list.filter(s => s.courseAbbr === filterCourse);
    if (filterYear   !== 'All Year Levels')list = list.filter(s => s.yearLevel  === filterYear);
    if (filterRisk   !== 'All Risk Levels')list = list.filter(s => s.riskLevel  === filterRisk);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(s =>
        s.studentName?.toLowerCase().includes(q) ||
        s.studentNumber?.toLowerCase().includes(q) ||
        s.courseAbbr?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [students, filterCourse, filterYear, filterRisk, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageData   = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [filterCourse, filterYear, filterRisk, search]);

  //  CSV Export 
  function exportReport() {
    const cols = ['Student Name', 'Number', 'Course', 'Year', 'Chatbot', 'Journal', 'Mood', 'Self-Assessment', 'Teacher Referral', 'MindSpace', 'Final Score', 'Risk Level', 'Updated'];
    const rows = filtered.map(s => [
      s.studentName, s.studentNumber, s.courseAbbr, s.yearLevel,
      s.chatbotScore, s.journalScore, s.moodScore, s.selfAssessmentScore,
      s.teacherReferralScore, s.mindSpaceScore, s.finalRiskScore, s.riskLevel,
      fmtDate(s.updatedAt),
    ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));
    const csv = [cols.join(','), ...rows].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'risk_scores.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const an = useMemo(() => aggregateRiskAnalytics(students), [students]);

  //  Render 
  return (
    <div className="flex flex-1 min-h-0 overflow-hidden">
      {/*  Left: Main scrollable content  */}
      <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">
        <div className="p-6 space-y-5 max-w-[1300px]">

          {/* Header */}
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Automatic Risk Scoring</h1>
            <p className="text-sm text-slate-500 mt-0.5">Automatically calculate and monitor student risk levels using multiple wellness indicators.</p>
          </div>

          {error && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-700">{error}</div>
          )}

          {/*  Summary Cards  */}
          <div className="grid grid-cols-6 gap-3">
            {[
              { label: 'Total Students Scored', value: an.summary.totalScored.toLocaleString(), icon: Users2, iconBg: 'bg-green-100', iconColor: 'text-green-600' },
              { label: 'Low Risk (0 - 29)',       value: an.summary.lowRisk.toLocaleString(),     icon: Shield,  iconBg: 'bg-green-100', iconColor: 'text-green-600', textColor: 'text-green-700' },
              { label: 'Moderate Risk (30 - 49)', value: an.summary.moderateRisk.toLocaleString(),icon: AlertTriangle, iconBg: 'bg-amber-100', iconColor: 'text-amber-500', textColor: 'text-amber-700' },
              { label: 'High Risk (50 - 74)',      value: an.summary.highRisk.toLocaleString(),    icon: TrendingUp, iconBg: 'bg-orange-100', iconColor: 'text-orange-500', textColor: 'text-orange-700' },
              { label: 'Critical Risk (75 - 100)',value: an.summary.criticalRisk.toLocaleString(),icon: AlertTriangle, iconBg: 'bg-red-100', iconColor: 'text-red-500', textColor: 'text-red-700' },
              { label: 'Average System Risk Score',value: an.summary.avgScore,                     icon: Activity, iconBg: 'bg-slate-100', iconColor: 'text-slate-500', textColor: 'text-slate-700' },
            ].map((c, i) => {
              const Icon = c.icon;
              return (
                <div key={i} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`w-9 h-9 ${c.iconBg} rounded-lg flex items-center justify-center flex-shrink-0`}>
                      <Icon size={16} className={c.iconColor} />
                    </div>
                    <span className="text-xs text-slate-500 leading-tight">{c.label}</span>
                  </div>
                  <p className={`text-2xl font-bold ${c.textColor || 'text-slate-800'}`}>{c.value}</p>
                </div>
              );
            })}
          </div>

          {/*  Formula + Classification  */}
          <div className="grid grid-cols-2 gap-5">
            {/* Formula */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-1">Risk Scoring Formula</h3>
              <p className="text-xs text-green-600 font-medium mb-4">Final Risk Score is calculated using weighted values from multiple data sources.</p>
              <div className="space-y-2">
                {SOURCE_META.map(src => {
                  const Icon = SOURCE_ICONS[src.label] || Activity;
                  return (
                    <div key={src.key} className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: src.color + '20' }}>
                        <Icon size={13} style={{ color: src.color }} />
                      </div>
                      <div className="flex-1 flex items-center justify-between">
                        <span className="text-sm text-slate-700">{src.label}</span>
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${src.weight / 25 * 100}%`, background: src.color }} />
                          </div>
                          <span className="text-sm font-bold text-slate-600 w-8 text-right">{src.weight}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Classification */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-4">Risk Classification</h3>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { range: '0 - 29',    label: 'LOW RISK',      color: '#16a34a', bg: 'bg-green-50',  border: 'border-green-200', desc: 'Student shows normal wellness indicators.' },
                  { range: '30 - 49',   label: 'MODERATE RISK', color: '#d97706', bg: 'bg-amber-50',  border: 'border-amber-200', desc: 'Student may require additional observation.' },
                  { range: '50 - 74',   label: 'HIGH RISK',     color: '#ea580c', bg: 'bg-orange-50', border: 'border-orange-200', desc: 'Student should be reviewed by a counselor.' },
                  { range: '75 - 100',  label: 'CRITICAL RISK', color: '#dc2626', bg: 'bg-red-50',    border: 'border-red-200',    desc: 'Immediate counselor intervention recommended.' },
                ].map((c, i) => (
                  <div key={i} className={`${c.bg} border ${c.border} rounded-xl p-3 text-center`}>
                    <p className="text-lg font-bold mb-0.5" style={{ color: c.color }}>{c.range}</p>
                    <p className="text-xs font-bold mb-2" style={{ color: c.color }}>{c.label}</p>
                    <p className="text-xs text-slate-500">{c.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/*  Filter Bar  */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search student..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            {[
              { value: filterCourse,  options: COURSES, onChange: setFilterCourse },
              { value: filterYear,    options: YEARS,   onChange: setFilterYear },
              { value: filterRisk,    options: RISKS,   onChange: setFilterRisk },
            ].map((f, i) => (
              <div key={i} className="relative">
                <select value={f.value} onChange={e => f.onChange(e.target.value)}
                  className="appearance-none pl-3 pr-8 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer">
                  {f.options.map(o => <option key={o}>{o}</option>)}
                </select>
                <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            ))}
            <div className="relative">
              <select className="appearance-none pl-3 pr-8 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 cursor-pointer">
                <option>Last Updated</option>
                <option>Highest Risk</option>
                <option>Lowest Risk</option>
              </select>
              <ChevronDown size={13} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <button onClick={exportReport}
              className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white text-sm font-semibold rounded-lg transition-colors shadow-sm whitespace-nowrap">
              <Download size={14} />Export Report
            </button>
          </div>

          {/*  Main Table  */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            {loading ? (
              <div className="divide-y divide-slate-100">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4 px-5 py-3.5 animate-pulse">
                    <div className="w-8 h-8 bg-slate-200 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <div className="h-3 bg-slate-200 rounded w-1/3" />
                      <div className="h-2 bg-slate-100 rounded w-1/4" />
                    </div>
                    {[...Array(8)].map((_, j) => <div key={j} className="h-5 bg-slate-100 rounded w-12" />)}
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-20 text-center">
                <Activity size={36} className="mx-auto text-slate-300 mb-3" />
                <p className="text-slate-600 font-semibold">No Risk Scores Available</p>
                <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">Student risk scores will automatically appear once wellness data becomes available.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[1000px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap sticky left-0 bg-slate-50">Student</th>
                      <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">Course</th>
                      <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Year</th>
                      {SOURCE_META.map(s => (
                        <th key={s.key} className="px-3 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">
                          <span>{s.label.split(' ')[0]}</span>
                          <span className="block text-[10px] text-slate-400 font-normal normal-case">({s.weight}%)</span>
                        </th>
                      ))}
                      <th className="px-3 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">Final Score</th>
                      <th className="px-3 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Risk Level</th>
                      <th className="px-3 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide whitespace-nowrap">Updated</th>
                      <th className="px-3 py-3 text-center text-xs font-semibold text-slate-500 uppercase tracking-wide">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {pageData.map(s => {
                      const rl  = RISK_LEVEL_STYLES[s.riskLevel] || RISK_LEVEL_STYLES.Low;
                      const isSelected = selected?.id === s.id;
                      return (
                        <tr key={s.id} className={`hover:bg-green-50/30 transition-colors ${isSelected ? 'bg-green-50/50' : ''}`}>
                          {/* Student */}
                          <td className="px-4 py-3 sticky left-0 bg-white hover:bg-green-50/30 whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={s.profilePhoto || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.studentName)}&background=16a34a&color=fff&size=40`}
                                alt={s.studentName}
                                className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0"
                                onError={e => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(s.studentName)}&background=16a34a&color=fff&size=40`; }}
                              />
                              <div>
                                <p className="font-semibold text-slate-800 text-sm">{s.studentName}</p>
                                <p className="text-xs text-slate-400">{s.studentNumber}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-600 font-medium">{s.courseAbbr}</td>
                          <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">{s.yearLevel}</td>
                          {/* Source scores */}
                          {SOURCE_META.map(src => (
                            <td key={src.key} className="px-3 py-3 text-center">
                              <span className={`text-sm ${scoreTextColor(s[src.key] || 0)}`}>{s[src.key] || 0}</span>
                            </td>
                          ))}
                          {/* Final score */}
                          <td className="px-3 py-3 text-center">
                            <span className={`text-base font-bold ${scoreTextColor(s.finalRiskScore)}`}>{s.finalRiskScore}</span>
                          </td>
                          {/* Risk level badge */}
                          <td className="px-3 py-3 text-center">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${rl.bg} ${rl.text} ${rl.border}`}>
                              {s.riskLevel}
                            </span>
                          </td>
                          {/* Updated */}
                          <td className="px-3 py-3 text-xs text-slate-400 whitespace-nowrap">{fmtDatetime(s.updatedAt)}</td>
                          {/* Actions */}
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => setSelected(isSelected ? null : s)}
                                className={`p-1.5 rounded-lg transition-colors ${isSelected ? 'bg-green-100 text-green-600' : 'hover:bg-green-100 text-slate-400 hover:text-green-600'}`}
                                title="View breakdown"
                              >
                                <Eye size={14} />
                              </button>
                              <button className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
                                <MoreVertical size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {filtered.length > 0 && (
              <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 bg-slate-50">
                <span className="text-xs text-slate-500">
                  Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length} entries
                </span>
                <div className="flex items-center gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="p-1.5 rounded-lg hover:bg-white disabled:opacity-40 text-slate-500 transition-colors">
                    <ChevronLeft size={15} />
                  </button>
                  {[...Array(Math.min(totalPages, 5))].map((_, i) => {
                    const pg = i + 1;
                    return (
                      <button key={pg} onClick={() => setPage(pg)}
                        className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${page === pg ? 'bg-green-600 text-white' : 'text-slate-500 hover:bg-white'}`}>
                        {pg}
                      </button>
                    );
                  })}
                  {totalPages > 5 && <span className="text-slate-400 text-xs px-1">...</span>}
                  {totalPages > 5 && (
                    <button onClick={() => setPage(totalPages)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${page === totalPages ? 'bg-green-600 text-white' : 'text-slate-500 hover:bg-white'}`}>
                      {totalPages}
                    </button>
                  )}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="p-1.5 rounded-lg hover:bg-white disabled:opacity-40 text-slate-500 transition-colors">
                    <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/*  Analytics Section  */}
          <div className="grid grid-cols-3 gap-5">
            {/* Risk Distribution */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4 uppercase tracking-wide">Risk Distribution</h3>
              <div className="flex items-center gap-3">
                <div className="relative flex-shrink-0">
                  <PieChart width={130} height={130}>
                    <Pie data={an.riskDistribution} dataKey="value" cx={60} cy={60}
                      innerRadius={38} outerRadius={58} strokeWidth={0}
                      labelLine={false} label={<PieLabel />}>
                      {an.riskDistribution.map((d, i) => <Cell key={i} fill={d.color} />)}
                    </Pie>
                  </PieChart>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-lg font-bold text-slate-700">{an.summary.totalScored.toLocaleString()}</span>
                    <span className="text-[10px] text-slate-400">Total</span>
                  </div>
                </div>
                <div className="flex-1 space-y-1.5">
                  {an.riskDistribution.map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <span className="text-slate-500 text-[11px]">{d.name}</span>
                      </div>
                      <span className="font-bold text-slate-700">{d.value.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Risk Trend */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">Risk Trend</h3>
                <div className="relative">
                  <select className="appearance-none text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 pr-6 focus:outline-none focus:ring-1 focus:ring-green-500 bg-white text-slate-600">
                    <option>Last 30 Days</option>
                    <option>Last 7 Days</option>
                    <option>Last 90 Days</option>
                  </select>
                  <ChevronDown size={11} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>
              </div>
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={an.riskTrend} margin={{ top: 4, right: 8, bottom: 4, left: -20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis domain={[30, 60]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #e2e8f0' }} formatter={v => [`${v}`, 'Avg Risk Score']} />
                    <Line type="monotone" dataKey="avgScore" stroke="#16a34a" strokeWidth={2.5}
                      dot={{ fill: '#16a34a', r: 3 }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Top Risk Factors */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4 uppercase tracking-wide">Top Risk Factors</h3>
              <div className="space-y-3">
                {an.topRiskFactors.map((f, i) => {
                  const colors = ['#dc2626', '#ea580c', '#d97706', '#d97706', '#16a34a'];
                  return (
                    <div key={i}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-slate-600">{f.factor}</span>
                        <span className="font-bold text-slate-700">{f.pct}%</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${f.pct}%`, background: colors[i] }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

        </div>
      </div>

      {/*  Right: Student Risk Panel  */}
      {selected && (
        <StudentRiskPanel student={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

// Inline SVG component alias (avoids external import issues)
function Users2({ size = 24, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
