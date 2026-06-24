import React, { useState, useEffect, useMemo } from 'react';
import {
  BarChart3,
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  Calendar,
  CheckCircle2,
  Smile,
  Video,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { subscribeUsers, subscribeAppointments } from './firestoreAdmin';
import { subscribeMoodLogs } from './firestoreMood';
import { subscribeVideos } from './firestoreVideos';
import { computeReportsAnalytics, buildSystemReports } from './firestoreAnalytics';

export default function ReportsAnalyticsPage() {
  const [users, setUsers] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [moodLogs, setMoodLogs] = useState([]);
  const [counselors, setCounselors] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generatedReports, setGeneratedReports] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const unsubs = [];
    const timeout = setTimeout(() => setLoading(false), 10000);
    const onReady = () => {
      setLoading(false);
      setError(null);
    };
    const onFail = () => {
      setLoading(false);
      setError('Unable to load analytics.');
    };

    try {
      unsubs.push(
        subscribeUsers((data) => {
          setUsers(data ?? []);
          onReady();
        }, onFail)
      );
      unsubs.push(
        subscribeAppointments((data) => {
          setAppointments(data ?? []);
          onReady();
        }, onFail)
      );
      unsubs.push(
        subscribeMoodLogs((data) => {
          setMoodLogs(data ?? []);
          onReady();
        }, onFail)
      );
      unsubs.push(
        subscribeVideos((data) => {
          setVideos(data ?? []);
          onReady();
        }, onFail)
      );
      unsubs.push(
        onSnapshot(
          collection(db, 'counselors'),
          (snap) => {
            setCounselors((snap?.docs || []).map((d) => ({ id: d.id, ...d.data() })));
            onReady();
          },
          (err) => {
            console.error('Counselors listener:', err);
          }
        )
      );
    } catch (err) {
      console.error('Analytics setup failed:', err);
      onFail();
    }

    return () => {
      clearTimeout(timeout);
      unsubs.forEach((fn) => {
        try {
          fn?.();
        } catch (_) {
          /* ignore */
        }
      });
    };
  }, []);

  const analytics = useMemo(
    () =>
      computeReportsAnalytics({
        users,
        appointments,
        moodLogs,
        counselors,
        videos,
      }),
    [users, appointments, moodLogs, counselors, videos]
  );

  const systemReports = useMemo(() => buildSystemReports(analytics), [analytics]);
  const allReports = useMemo(
    () => [...generatedReports, ...systemReports],
    [generatedReports, systemReports]
  );

  const filteredReports = useMemo(() => {
    return allReports.filter((r) => {
      const q = searchQuery.toLowerCase();
      const matchSearch = !q || (r.name || '').toLowerCase().includes(q);
      const matchType = typeFilter === 'All' || r.type === typeFilter;
      const matchStatus = statusFilter === 'All' || r.status === statusFilter;
      return matchSearch && matchType && matchStatus;
    });
  }, [allReports, searchQuery, typeFilter, statusFilter]);

  const pageSize = 5;
  const totalResults = filteredReports.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = filteredReports.slice(startIndex, startIndex + pageSize);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading analytics</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-amber-200 rounded-2xl p-8 text-center">
        <p className="font-bold text-slate-800">{error}</p>
      </div>
    );
  }

  if (!analytics.hasData) {
    return (
      <div className="bg-white border border-slate-100 rounded-2xl p-12 text-center">
        <BarChart3 className="w-12 h-12 text-green-600 mx-auto mb-4" />
        <p className="font-bold text-slate-800">No analytics data available yet.</p>
      </div>
    );
  }

  const summaryCards = [
    { title: 'Total Users', value: analytics.totalUsers, Icon: Users },
    { title: 'Total Appointments', value: analytics.totalAppointments, Icon: Calendar },
    { title: 'Completed Sessions', value: analytics.completedSessions, Icon: CheckCircle2 },
    { title: 'Active Counselors', value: analytics.activeCounselors, Icon: Users },
    { title: 'Mood Reports', value: analytics.moodReports, Icon: Smile },
    { title: 'Video Engagement', value: analytics.videoEngagement, Icon: Video },
  ];

  const typeClass = (t) => {
    if (t === 'Appointment') return 'bg-green-100 text-green-700';
    if (t === 'Mood') return 'bg-purple-100 text-purple-700';
    if (t === 'Counselor') return 'bg-blue-100 text-blue-700';
    return 'bg-amber-100 text-amber-700';
  };

  const generateReport = () => {
    setGeneratedReports((prev) => [
      {
        id: `gen-${Date.now()}`,
        name: `Weekly Analytics Report  ${new Date().toLocaleDateString()}`,
        type: 'System',
        dateGenerated: new Date().toLocaleString(),
        generatedBy: 'Admin User',
        status: 'Completed',
      },
      ...prev,
    ]);
    showMsg('Report generated successfully.');
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <div className="flex flex-col sm:flex-row sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800">Reports & Analytics</h1>
          <p className="text-xs text-slate-400 font-semibold mt-1">
            Monitor system performance and student wellness statistics.
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={() => showMsg('PDF export prepared.')} className="px-4 py-2 border border-green-200 text-green-700 rounded-xl text-xs font-bold">
            Export PDF
          </button>
          <button type="button" onClick={generateReport} className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold">
            Generate Report
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map((card) => (
          <div key={card.title} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
            <card.Icon className="w-5 h-5 text-green-600 mb-2" />
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-[9px] font-bold text-slate-400 uppercase">{card.title}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h3 className="font-bold text-sm mb-4">Weekly Appointment Trends</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.weeklyAppointments}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="count" stroke="#16a34a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h3 className="font-bold text-sm mb-4">Mood Distribution</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.moodDistribution} dataKey="count" nameKey="name" innerRadius={50} outerRadius={70}>
                  {analytics.moodDistribution.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h3 className="font-bold text-sm mb-4">User Registration Growth</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.userRegistrationGrowth}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#16a34a" fill="#dcfce7" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-5">
          <h3 className="font-bold text-sm mb-4">Counseling Session Statistics</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={analytics.sessionStats} dataKey="value" nameKey="name" innerRadius={50} outerRadius={70}>
                  {analytics.sessionStats.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 border border-slate-100 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative md:col-span-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="w-full pl-9 py-2 text-xs border rounded-xl bg-slate-50"
            placeholder="Search reports..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
        <select className="text-xs border rounded-xl px-3 py-2" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="All">All Report Types</option>
          {['Appointment', 'Mood', 'Counselor', 'Video', 'System'].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select className="text-xs border rounded-xl px-3 py-2" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          <option value="Completed">Completed</option>
        </select>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50">
            <tr>
              {['Report Name', 'Type', 'Date Generated', 'Generated By', 'Status', 'Actions'].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-bold text-slate-500 uppercase text-[9px]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginated.map((r) => (
              <tr key={r.id} className="border-t border-slate-50">
                <td className="px-4 py-3 font-semibold text-slate-800">{r.name}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${typeClass(r.type)}`}>{r.type}</span>
                </td>
                <td className="px-4 py-3 text-slate-500">{r.dateGenerated}</td>
                <td className="px-4 py-3 text-slate-500">{r.generatedBy}</td>
                <td className="px-4 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-green-100 text-green-700">{r.status}</span>
                </td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => showMsg(`Download: ${r.name}`)} className="text-green-600 font-bold text-[10px]">
                    Download
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-between p-3 text-xs text-slate-500 border-t">
          <span>
            Showing {totalResults ? startIndex + 1 : 0}{Math.min(startIndex + pageSize, totalResults)} of {totalResults}
          </span>
          <div className="flex gap-1">
            <button type="button" disabled={currentPage === 1} onClick={() => setCurrentPage(currentPage - 1)} className="p-1 border rounded disabled:opacity-40">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button type="button" disabled={currentPage === totalPages} onClick={() => setCurrentPage(currentPage + 1)} className="p-1 border rounded disabled:opacity-40">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
