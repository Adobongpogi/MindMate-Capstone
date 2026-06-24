import React, { useState, useEffect } from 'react';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import {
  Users, Briefcase, UserCheck, ClipboardList, AlertTriangle, Heart,
  TrendingUp, Brain, MessageSquare, Activity, BarChart2,
  Download, FileText, Calendar, BookOpen, ChevronDown,
  AlertCircle, CheckCircle, Clock, Target,
} from 'lucide-react';
import { subscribeMentalHealthAnalytics } from './firestoreMentalHealthAnalytics';

//  Helpers 

function Avatar({ src, name }) {
  const [err, setErr] = useState(false);
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (!src || err) {
    return (
      <div className="h-7 w-7 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-semibold text-xs flex-shrink-0">
        {initials}
      </div>
    );
  }
  return <img src={src} alt={name} onError={() => setErr(true)} className="h-7 w-7 rounded-full object-cover flex-shrink-0" />;
}

function SectionCard({ title, icon: Icon, iconBg, iconColor, children, topRight }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <div className={`h-7 w-7 rounded-lg flex items-center justify-center ${iconBg || 'bg-green-50'}`}>
              <Icon className={`h-4 w-4 ${iconColor || 'text-green-600'}`} />
            </div>
          )}
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
        </div>
        {topRight}
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

//  Circle Gauge (for self-assessment categories) 

function CircleGauge({ score, name, color }) {
  const r = 28, cx = 36, cy = 36;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - score / 100);
  const rating = score >= 70 ? 'Good' : score >= 50 ? 'Moderate' : 'Poor';
  const ratingColor = score >= 70 ? 'text-green-600' : score >= 50 ? 'text-amber-600' : 'text-red-600';
  const label = name.replace('\\n', '\n');

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <svg width="72" height="72" viewBox="0 0 72 72">
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e2e8f0" strokeWidth="7" />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth="7"
            strokeDasharray={circumference} strokeDashoffset={offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${cx} ${cy})`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-sm font-bold text-slate-800 leading-none">{score}</span>
        </div>
      </div>
      <p className="text-[10px] text-slate-600 font-medium text-center leading-tight">{label}</p>
      <span className={`text-[9px] font-bold ${ratingColor}`}>{rating}</span>
    </div>
  );
}

//  Keyword Cloud 

function KeywordCloud({ words }) {
  if (!words?.length) {
    return (
      <div className="flex items-center justify-center p-3 bg-slate-50 rounded-xl min-h-[80px]">
        <p className="text-xs text-slate-400">No keywords detected yet.</p>
      </div>
    );
  }
  const maxCount = Math.max(...words.map(w => w.count), 1);
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-2 p-3 bg-slate-50 rounded-xl min-h-[80px] items-center justify-center">
      {words.map(w => {
        const size = 10 + Math.round((w.count / maxCount) * 16);
        const weight = w.count > maxCount * 0.6 ? 700 : 500;
        return (
          <span key={w.word} style={{ fontSize: size, fontWeight: weight, color: w.color }}
            className="cursor-default leading-tight">
            {w.word}
          </span>
        );
      })}
    </div>
  );
}

//  Risk Heatmap 

function HeatCell({ value, isTotal }) {
  const n = Number(value) || 0;
  let bg, text;
  if (isTotal) {
    bg = n >= 70 ? 'bg-red-100'    : n >= 50 ? 'bg-orange-100' : 'bg-amber-50';
    text = n >= 70 ? 'text-red-700' : n >= 50 ? 'text-orange-700' : 'text-amber-700';
  } else {
    bg = n >= 25 ? 'bg-red-100'    : n >= 20 ? 'bg-orange-100' : n >= 15 ? 'bg-amber-100' : 'bg-green-100';
    text = n >= 25 ? 'text-red-700' : n >= 20 ? 'text-orange-700' : n >= 15 ? 'text-amber-700' : 'text-green-700';
  }
  return (
    <td className={`px-3 py-2 text-center text-xs font-semibold ${bg} ${text} border border-white`}>
      {n}%
    </td>
  );
}

//  Dropdown Stub 

function DropBtn({ label }) {
  return (
    <button className="flex items-center gap-1 text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 hover:bg-slate-50 transition-colors">
      {label} <ChevronDown className="h-3 w-3" />
    </button>
  );
}

//  Custom Tooltip 

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold text-slate-700 mb-1.5">{label}</p>
      {payload.map(p => (
        <div key={p.name} className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-600">{p.name}:</span>
          <span className="font-semibold text-slate-800">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

//  Safe number formatting 

function fmtNum(value) {
  const n = Number(value);
  return (Number.isFinite(n) ? n : 0).toLocaleString();
}

function fmtPct(value) {
  const n = Number(value);
  return `${Number.isFinite(n) ? n : 0}%`;
}

const EMPTY_SA_STATS = {
  totalAssessments: 0, averageScore: 0, highRiskResponses: 0, mostFailedCategory: '',
};
const EMPTY_NLP_STATS = {
  totalAlerts: 0, negativeKeywords: 0, highRiskPosts: 0, repeatedUsers: 0,
};
const EMPTY_MS_STATS = {
  totalPosts: 0, totalComments: 0, positivePosts: 0, flaggedByNLP: 0,
};
const EMPTY_C_STATS = {
  totalSessions: 0, completedCases: 0, activeCases: 0, followUpCases: 0, improvementRate: 0,
};

//  Main Page 

export default function MentalHealthAnalyticsPage() {
  const [trendPeriod]       = useState('Last 12 Weeks');
  const [referralPeriod]    = useState('This Month');
  const [concernsPeriod]    = useState('This Month');
  const [mindspacePeriod]   = useState('This Month');

  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    return subscribeMentalHealthAnalytics(setAnalytics, err => {
      console.error('mental health analytics:', err);
    });
  }, []);

  const summary              = analytics?.summary              || {};
  const trendData            = analytics?.trendData            || [];
  const riskDistribution     = analytics?.riskDistribution     || [];
  const referralSources      = analytics?.referralSources      || [];
  const studentConcerns      = analytics?.studentConcerns      || [];
  const selfAssessmentAnalytics = analytics?.selfAssessmentAnalytics || { stats: EMPTY_SA_STATS, categories: [] };
  const nlpAnalytics         = analytics?.nlpAnalytics         || { stats: EMPTY_NLP_STATS, topKeywords: [], wordCloud: [] };
  const mindspaceData          = analytics?.mindspaceData          || { stats: EMPTY_MS_STATS, sentiment: [], activityTrend: [] };
  const counselingData         = analytics?.counselingData         || { stats: EMPTY_C_STATS, improvementTrend: [] };
  const riskHeatmap            = analytics?.riskHeatmap            || [];
  const urgentStudents         = analytics?.urgentStudents         || [];
  const studentCount           = analytics?.studentCount           || 0;

  const handleExportCSV = () => {
    const rows = [
      ['Metric', 'Value'],
      ['Total Students Monitored', summary.totalStudents.value],
      ['Mental Health Cases', summary.mentalHealthCases.value],
      ['Counselor Interventions', summary.counselorInterventions.value],
      ['Teacher Referrals', summary.teacherReferrals.value],
      ['NLP Alerts', summary.nlpAlerts.value],
      ['Avg Wellness Score', summary.avgWellnessScore.value],
    ];
    const csv = rows.map(r => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'mental_health_analytics.csv';
    a.click();
  };

  const summaryCards = [
    { label: 'Total Students\nMonitored',         key: 'totalStudents',          icon: Users,         bg: 'bg-teal-50',   color: 'text-teal-600',   border: 'border-teal-100' },
    { label: 'Total Mental\nHealth Cases',         key: 'mentalHealthCases',      icon: Briefcase,     bg: 'bg-orange-50', color: 'text-orange-600', border: 'border-orange-100' },
    { label: 'Active Counselor\nInterventions',    key: 'counselorInterventions', icon: UserCheck,     bg: 'bg-blue-50',   color: 'text-blue-600',   border: 'border-blue-100' },
    { label: 'Teacher Referrals\nReceived',        key: 'teacherReferrals',       icon: ClipboardList, bg: 'bg-green-50',  color: 'text-green-600',  border: 'border-green-100' },
    { label: 'NLP Alerts\nDetected',               key: 'nlpAlerts',              icon: AlertTriangle, bg: 'bg-red-50',    color: 'text-red-600',    border: 'border-red-100' },
    { label: 'Average Wellness\nScore',            key: 'avgWellnessScore',       icon: Heart,         bg: 'bg-purple-50', color: 'text-purple-600', border: 'border-purple-100' },
  ];

  const { stats: saStats, categories: saCategories } = selfAssessmentAnalytics;
  const { stats: nlpStats, topKeywords, wordCloud }   = nlpAnalytics;
  const { stats: msStats, sentiment, activityTrend }  = mindspaceData;
  const { stats: cStats, improvementTrend }           = counselingData;

  const safeSaStats = { ...EMPTY_SA_STATS, ...saStats };
  const safeNlpStats = { ...EMPTY_NLP_STATS, ...nlpStats };
  const safeMsStats = { ...EMPTY_MS_STATS, ...msStats };
  const safeCStats = { ...EMPTY_C_STATS, ...cStats };

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="p-6 space-y-5 max-w-[1600px]">

        {/*  Header  */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Mental Health Analytics</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Comprehensive overview of student mental health trends, insights, and intervention effectiveness.
            </p>
          </div>
          {/* Export Buttons */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm">
              <FileText className="h-3.5 w-3.5 text-red-500" /> Export PDF
            </button>
            <button onClick={handleExportCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm">
              <Download className="h-3.5 w-3.5 text-green-600" /> Export Excel
            </button>
            <button
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm">
              <Calendar className="h-3.5 w-3.5 text-blue-500" /> Monthly Report
            </button>
            <button
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-green-600 hover:bg-green-700 rounded-xl transition-colors shadow-sm">
              <BookOpen className="h-3.5 w-3.5" /> Semester Report
            </button>
          </div>
        </div>

        {/*  Summary Cards  */}
        <div className="grid grid-cols-6 gap-3">
          {summaryCards.map(({ label, key, icon: Icon, bg, color, border }) => {
            const d = summary[key];
              const val = d?.value ?? 0;
            const lines = label.split('\n');
            return (
              <div key={key} className={`bg-white rounded-2xl border ${border} shadow-sm p-4`}>
                <div className="flex items-start justify-between mb-3">
                  <div className={`h-10 w-10 rounded-xl flex items-center justify-center ${bg} flex-shrink-0`}>
                    <Icon className={`h-5 w-5 ${color}`} />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-800 leading-none mb-1">
                  {typeof val === 'number' && val % 1 !== 0 ? val.toFixed(1) : fmtNum(val)}
                </p>
                <p className="text-xs text-slate-500 leading-tight">{lines[0]}</p>
                {lines[1] && <p className="text-xs text-slate-500 leading-tight">{lines[1]}</p>}
              </div>
            );
          })}
        </div>

        {/*  Row 1: 4 Charts  */}
        <div className="grid grid-cols-12 gap-4">

          {/* Mental Health Trend */}
          <div className="col-span-4">
            <SectionCard title="Mental Health Trend"
              icon={TrendingUp} iconBg="bg-green-50" iconColor="text-green-600"
              topRight={<DropBtn label={trendPeriod} />}>
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={trendData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="week" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false}
                    interval={2} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                  <Line type="monotone" dataKey="mood" name="Avg Mood Score" stroke="#16a34a"
                    strokeWidth={2} dot={{ r: 2, fill: '#16a34a' }} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="risk" name="Avg Risk Score" stroke="#ef4444"
                    strokeWidth={2} dot={{ r: 2, fill: '#ef4444' }} activeDot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </SectionCard>
          </div>

          {/* Risk Distribution */}
          <div className="col-span-3">
            <SectionCard title="Risk Distribution"
              icon={Target} iconBg="bg-amber-50" iconColor="text-amber-600">
              <div className="flex items-center gap-3">
                <div className="relative flex-shrink-0">
                  <ResponsiveContainer width={120} height={120}>
                    <PieChart>
                      <Pie data={riskDistribution} cx={56} cy={56}
                        innerRadius={36} outerRadius={56} dataKey="value"
                        startAngle={90} endAngle={-270} strokeWidth={0}>
                        {riskDistribution.map((d, i) => <Cell key={i} fill={d.color} />)}
                      </Pie>
                      <Tooltip formatter={(v, n) => [fmtNum(v), n]} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-base font-bold text-slate-800 leading-none">{fmtNum(studentCount)}</span>
                    <span className="text-[9px] text-slate-500 leading-none mt-0.5">Students</span>
                  </div>
                </div>
                <div className="flex-1 space-y-2">
                  {riskDistribution.map(d => (
                    <div key={d.name} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: d.color }} />
                        <span className="text-[10px] text-slate-600 leading-tight">{d.name}</span>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <span className="text-[10px] font-semibold text-slate-700">{fmtNum(d.value)}</span>
                        <span className="text-[9px] text-slate-400 ml-1">({d.pct}%)</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Referral Sources */}
          <div className="col-span-2">
            <SectionCard title="Referral Sources"
              icon={ClipboardList} iconBg="bg-blue-50" iconColor="text-blue-600"
              topRight={<DropBtn label={referralPeriod} />}>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={referralSources} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="source" tick={{ fontSize: 8, fill: '#94a3b8' }} tickLine={false} />
                  <YAxis tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="count" name="Count" radius={[4, 4, 0, 0]}>
                    {referralSources.map((d, i) => <Cell key={i} fill={d.fill} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </SectionCard>
          </div>

          {/* Most Common Student Concerns */}
          <div className="col-span-3">
            <SectionCard title="Most Common Student Concerns"
              icon={Brain} iconBg="bg-purple-50" iconColor="text-purple-600"
              topRight={<DropBtn label={concernsPeriod} />}>
              <div className="space-y-2.5">
                {studentConcerns.length === 0
                  ? <p className="text-xs text-slate-400 text-center py-4">No referral data available.</p>
                  : studentConcerns.map(c => (
                  <div key={c.label} className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-600 w-28 text-right leading-tight flex-shrink-0">{c.label}</span>
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${c.pct * 4}%`, backgroundColor: c.color }} />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-700 w-16 flex-shrink-0">
                      {c.value} <span className="text-slate-400 font-normal">({c.pct}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </div>

        {/*  Row 2: Analytics Panels  */}
        <div className="grid grid-cols-3 gap-4">

          {/* Self-Assessment Analytics */}
          <SectionCard title="Self-Assessment Analytics"
            icon={CheckCircle} iconBg="bg-teal-50" iconColor="text-teal-600">
            {/* 4 stats */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { label: 'Total Assessments\nSubmitted', value: fmtNum(safeSaStats.totalAssessments), color: 'text-blue-600' },
                { label: 'Average Score\n(Out of 100)', value: safeSaStats.averageScore,                        color: 'text-slate-800' },
                { label: 'High Risk\nResponses',         value: safeSaStats.highRiskResponses,                  color: 'text-orange-600' },
                { label: 'Most Failed\nCategory',        value: safeSaStats.mostFailedCategory || '',         color: 'text-red-600' },
              ].map(s => (
                <div key={s.label} className="text-center p-2 bg-slate-50 rounded-xl">
                  <p className={`text-lg font-bold leading-none ${s.color}`}>{s.value}</p>
                  {s.label.split('\n').map((line, i) => (
                    <p key={i} className="text-[9px] text-slate-500 leading-tight mt-0.5">{line}</p>
                  ))}
                </div>
              ))}
            </div>
            {/* Category Breakdown */}
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-3">Category Breakdown</p>
            <div className="grid grid-cols-4 gap-2">
              {saCategories.map(cat => (
                <CircleGauge key={cat.name} score={Number(cat.score) || 0} name={cat.name} color={cat.color} />
              ))}
            </div>
            <button className="mt-3 text-xs text-green-600 hover:text-green-700 font-medium">
              View Detailed Report 
            </button>
          </SectionCard>

          {/* NLP Analytics */}
          <SectionCard title="NLP Analytics"
            icon={Brain} iconBg="bg-indigo-50" iconColor="text-indigo-600">
            {/* 4 stats */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { label: 'Total NLP\nAlerts',               value: fmtNum(safeNlpStats.totalAlerts),      color: 'text-blue-600' },
                { label: 'Negative Keywords\nDetected',      value: fmtNum(safeNlpStats.negativeKeywords), color: 'text-red-600' },
                { label: 'High Risk Posts\nDetected',        value: safeNlpStats.highRiskPosts,                     color: 'text-orange-600' },
                { label: 'Repeated Users\nFlagged',          value: safeNlpStats.repeatedUsers,                     color: 'text-amber-600' },
              ].map(s => (
                <div key={s.label} className="text-center p-2 bg-slate-50 rounded-xl">
                  <p className={`text-lg font-bold leading-none ${s.color}`}>{s.value}</p>
                  {s.label.split('\n').map((line, i) => (
                    <p key={i} className="text-[9px] text-slate-500 leading-tight mt-0.5">{line}</p>
                  ))}
                </div>
              ))}
            </div>
            {/* Top keywords */}
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Top Triggered Keywords</p>
            <div className="space-y-1.5 mb-3">
              {topKeywords.map(k => (
                <div key={k.word} className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 w-16">{k.word}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${k.pct * 5.5}%`, backgroundColor: k.color }} />
                  </div>
                  <span className="text-[10px] text-slate-500 w-14 text-right">
                    {k.count} ({k.pct}%)
                  </span>
                </div>
              ))}
            </div>
            <button className="text-xs text-green-600 hover:text-green-700 font-medium">View All Keywords </button>
            {/* Word Cloud */}
            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mt-3 mb-2">Keyword Cloud</p>
            <KeywordCloud words={wordCloud} />
          </SectionCard>

          {/* MindSpace Analytics */}
          <SectionCard title="MindSpace Analytics"
            icon={MessageSquare} iconBg="bg-rose-50" iconColor="text-rose-600">
            {/* 4 stats */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { label: 'Total\nPosts',          value: fmtNum(safeMsStats.totalPosts),    color: 'text-blue-600' },
                { label: 'Total\nComments',        value: fmtNum(safeMsStats.totalComments), color: 'text-slate-800' },
                { label: 'Positive\nPosts',        value: fmtPct(safeMsStats.positivePosts),            color: 'text-green-600' },
                { label: 'Posts Flagged\nBy NLP',  value: fmtPct(safeMsStats.flaggedByNLP),             color: 'text-red-600' },
              ].map(s => (
                <div key={s.label} className="text-center p-2 bg-slate-50 rounded-xl">
                  <p className={`text-lg font-bold leading-none ${s.color}`}>{s.value}</p>
                  {s.label.split('\n').map((line, i) => (
                    <p key={i} className="text-[9px] text-slate-500 leading-tight mt-0.5">{line}</p>
                  ))}
                </div>
              ))}
            </div>
            {/* Sentiment + Activity side by side */}
            <div className="grid grid-cols-2 gap-3">
              {/* Sentiment donut */}
              <div>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">Sentiment Analysis</p>
                <div className="flex items-center gap-2">
                  <div className="relative flex-shrink-0">
                    <ResponsiveContainer width={80} height={80}>
                      <PieChart>
                        <Pie data={sentiment} cx={38} cy={38} innerRadius={22} outerRadius={38}
                          dataKey="value" startAngle={90} endAngle={-270} strokeWidth={0}>
                          {sentiment.map((s, i) => <Cell key={i} fill={s.color} />)}
                        </Pie>
                        <Tooltip formatter={(v, n) => [v, n]} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5">
                    {sentiment.map(s => (
                      <div key={s.name} className="flex items-center gap-1.5">
                        <div className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: s.color }} />
                        <span className="text-[9px] text-slate-600">{s.name}</span>
                        <span className="text-[9px] font-semibold text-slate-700">{s.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              {/* Activity trend */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Recent Activity Trend</p>
                  <DropBtn label={mindspacePeriod} />
                </div>
                <ResponsiveContainer width="100%" height={80}>
                  <LineChart data={activityTrend} margin={{ top: 0, right: 0, left: -30, bottom: 0 }}>
                    <XAxis dataKey="date" tick={{ fontSize: 8, fill: '#94a3b8' }} tickLine={false} />
                    <YAxis tick={{ fontSize: 8, fill: '#94a3b8' }} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Line type="monotone" dataKey="posts"    name="Posts"    stroke="#16a34a" strokeWidth={1.5} dot={{ r: 2 }} />
                    <Line type="monotone" dataKey="comments" name="Comments" stroke="#2563eb" strokeWidth={1.5} dot={{ r: 2 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </SectionCard>
        </div>

        {/*  Row 3: Counseling / Heatmap / Attention  */}
        <div className="grid grid-cols-3 gap-4">

          {/* Counseling Effectiveness */}
          <SectionCard title="Counseling Effectiveness"
            icon={UserCheck} iconBg="bg-emerald-50" iconColor="text-emerald-600">
            {/* 5 stats */}
            <div className="grid grid-cols-4 gap-2 mb-4">
              {[
                { label: 'Total Counseling\nSessions', value: safeCStats.totalSessions,   color: 'text-blue-600' },
                { label: 'Completed\nCases',           value: safeCStats.completedCases,  color: 'text-green-600' },
                { label: 'Active\nCases',              value: safeCStats.activeCases,     color: 'text-orange-600' },
                { label: 'Follow-up\nCases',           value: safeCStats.followUpCases,   color: 'text-amber-600' },
              ].map(s => (
                <div key={s.label} className="text-center p-2 bg-slate-50 rounded-xl">
                  <p className={`text-lg font-bold leading-none ${s.color}`}>{s.value}</p>
                  {s.label.split('\n').map((line, i) => (
                    <p key={i} className="text-[9px] text-slate-500 leading-tight mt-0.5">{line}</p>
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mb-1">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Case Improvement Rate</p>
              <span className="text-sm font-bold text-green-600">{fmtPct(safeCStats.improvementRate)}</span>
            </div>
            {/* Improvement Trend */}
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">Improvement Trend</p>
              <DropBtn label="Last 6 Months" />
            </div>
            <ResponsiveContainer width="100%" height={130}>
              <LineChart data={improvementTrend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} />
                <YAxis domain={[20, 80]} tick={{ fontSize: 9, fill: '#94a3b8' }} tickLine={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="before" name="Before Intervention" stroke="#ef4444"
                  strokeWidth={2} strokeDasharray="4 2" dot={{ r: 3, fill: '#ef4444' }} />
                <Line type="monotone" dataKey="after"  name="After Intervention"  stroke="#16a34a"
                  strokeWidth={2} dot={{ r: 3, fill: '#16a34a' }} />
              </LineChart>
            </ResponsiveContainer>
          </SectionCard>

          {/* Risk Heatmap */}
          <SectionCard title="Risk Heatmap by Department and Year Level"
            icon={BarChart2} iconBg="bg-orange-50" iconColor="text-orange-600">
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-separate border-spacing-0.5">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left text-[10px] font-semibold text-slate-500 bg-slate-50 rounded-l-lg">Department</th>
                    {['1st Year', '2nd Year', '3rd Year', '4th Year', 'Total'].map(h => (
                      <th key={h} className="px-3 py-2 text-center text-[10px] font-semibold text-slate-500 bg-slate-50 whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {riskHeatmap.length === 0
                    ? <tr><td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-400">No data available.</td></tr>
                    : riskHeatmap.map(row => (
                    <tr key={row.course}>
                      <td className="px-3 py-2 text-[10px] font-medium text-slate-700 bg-slate-50 whitespace-nowrap">{row.course}</td>
                      <HeatCell value={row.y1} />
                      <HeatCell value={row.y2} />
                      <HeatCell value={row.y3} />
                      <HeatCell value={row.y4} />
                      <HeatCell value={row.total} isTotal />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Legend */}
            <div className="flex items-center gap-3 mt-4 flex-wrap">
              {[
                { label: 'Low (029%)',       bg: 'bg-green-100',  text: 'text-green-700' },
                { label: 'Moderate (3049%)', bg: 'bg-amber-100',  text: 'text-amber-700' },
                { label: 'High (5074%)',     bg: 'bg-orange-100', text: 'text-orange-700' },
                { label: 'Critical (75100%)',bg: 'bg-red-100',    text: 'text-red-700' },
              ].map(l => (
                <div key={l.label} className={`flex items-center gap-1 px-2 py-0.5 rounded-md ${l.bg}`}>
                  <span className={`text-[9px] font-semibold ${l.text}`}>{l.label}</span>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* Students Requiring Immediate Attention */}
          <SectionCard title="Students Requiring Immediate Attention"
            icon={AlertCircle} iconBg="bg-red-50" iconColor="text-red-600"
            topRight={
              <button className="text-xs text-green-600 hover:text-green-700 font-medium">View All</button>
            }>
            {/* Table header */}
            <div className="grid grid-cols-12 gap-1 text-[9px] font-semibold text-slate-400 uppercase tracking-wider mb-2 px-1">
              <div className="col-span-4">Student</div>
              <div className="col-span-2 text-center">Risk Score</div>
              <div className="col-span-2 text-center">Level</div>
              <div className="col-span-4">Reason</div>
            </div>
            <div className="space-y-2">
              {urgentStudents.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No high-risk students found.</p>
              ) : urgentStudents.map(s => {
                const isCritical = s.level === 'Critical';
                const scoreColor = isCritical ? 'text-red-700 bg-red-50 border-red-200'
                  : 'text-orange-700 bg-orange-50 border-orange-200';
                const levelColor = isCritical ? 'bg-red-100 text-red-700 border-red-200'
                  : 'bg-orange-100 text-orange-700 border-orange-200';
                return (
                  <div key={s.id} className="grid grid-cols-12 gap-1 items-center p-2 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="col-span-4 flex items-center gap-2 min-w-0">
                      <Avatar src={s.photo} name={s.name} />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate leading-tight">{s.name}</p>
                        <p className="text-[9px] text-slate-400 leading-tight">{s.course} / {s.year}</p>
                      </div>
                    </div>
                    <div className="col-span-2 flex justify-center">
                      <span className={`text-sm font-bold px-2 py-0.5 rounded-lg border ${scoreColor}`}>{s.score}</span>
                    </div>
                    <div className="col-span-2 flex justify-center">
                      <span className={`text-[9px] font-semibold px-2 py-0.5 rounded-full border ${levelColor}`}>
                        {s.level}
                      </span>
                    </div>
                    <div className="col-span-4">
                      <p className="text-[9px] text-slate-500 leading-tight">{s.reasons}</p>
                      <p className="text-[9px] text-slate-400 leading-tight mt-0.5">{s.updated}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </div>

      </div>
    </div>
  );
}
