import React, { useState, useEffect, useMemo } from 'react';
import { History, Search, Download, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  subscribeActivityLogs,
  computeActivityStats,
  exportLogsCsv,
  clearActivityLogs,
} from './firestoreActivityLogs';

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [userFilter, setUserFilter] = useState('All');
  const [dateRange, setDateRange] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let unsub = () => {};
    const timeout = setTimeout(() => setLoading(false), 10000);
    try {
      unsub = subscribeActivityLogs(
        (data) => {
          setLogs(data ?? []);
          setLoading(false);
          setError(null);
        },
        () => {
          setLogs([]);
          setLoading(false);
          setError('Unable to load activity logs.');
        }
      );
    } catch (err) {
      console.error('Activity logs setup failed:', err);
      setError('Unable to load activity logs.');
      setLoading(false);
    }
    return () => {
      clearTimeout(timeout);
      unsub?.();
    };
  }, []);

  const stats = useMemo(() => computeActivityStats(logs), [logs]);

  const uniqueUsers = useMemo(
    () => [...new Set((logs || []).map((l) => l.user).filter(Boolean))].sort(),
    [logs]
  );

  const filtered = useMemo(() => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const q = searchQuery.toLowerCase();

    let list = (logs || []).filter((l) => {
      const matchSearch =
        !q ||
        (l.activity || '').toLowerCase().includes(q) ||
        (l.description || '').toLowerCase().includes(q) ||
        (l.user || '').toLowerCase().includes(q);
      const matchType = typeFilter === 'All' || l.type === typeFilter;
      const matchUser = userFilter === 'All' || l.user === userFilter;
      const matchDate =
        dateRange === 'all' ||
        (dateRange === 'today' && l.timestamp >= startOfDay.getTime()) ||
        (dateRange === 'week' && l.timestamp >= weekAgo);
      return matchSearch && matchType && matchUser && matchDate;
    });

    if (sortBy === 'oldest') {
      list = [...list].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    } else if (sortBy === 'type') {
      list = [...list].sort((a, b) => (a.type || '').localeCompare(b.type || ''));
    } else {
      list = [...list].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }
    return list;
  }, [logs, searchQuery, typeFilter, userFilter, dateRange, sortBy]);

  const pageSize = 8;
  const totalResults = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const downloadCsv = (todayOnly = false) => {
    try {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      let list = logs || [];
      if (todayOnly) list = list.filter((l) => l.timestamp >= startOfDay.getTime());
      const csv = exportLogsCsv(list);
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mindmate-activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      showMsg(todayOnly ? "Today's logs exported." : 'Logs exported.');
    } catch (err) {
      console.error('export failed:', err);
    }
  };

  const handleClearAll = async () => {
    if (!logs?.length) return;
    try {
      await clearActivityLogs(logs.map((l) => l.id));
      showMsg('Activity logs cleared.');
    } catch (err) {
      console.error('clear failed:', err);
      showMsg('Unable to clear logs.');
    }
  };

  const handleClearOld = async () => {
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const old = (logs || []).filter((l) => l.timestamp && l.timestamp < cutoff);
    if (!old.length) {
      showMsg('No logs older than 30 days.');
      return;
    }
    try {
      await clearActivityLogs(old.map((l) => l.id));
      showMsg(`Cleared ${old.length} old log(s).`);
    } catch (err) {
      showMsg('Unable to clear old logs.');
    }
  };

  const donutGradient = useMemo(() => {
    const parts = stats.summary || [];
    if (!parts.length) return 'conic-gradient(#e2e8f0 0deg 360deg)';
    let deg = 0;
    const slices = parts.map((p) => {
      const slice = (p.value / 100) * 360;
      const from = deg;
      deg += slice;
      return `${p.color} ${from}deg ${deg}deg`;
    });
    return `conic-gradient(${slices.join(', ')})`;
  }, [stats.summary]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <History className="w-8 h-8 text-green-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Activity Logs</h1>
            <p className="text-xs text-slate-400 font-semibold">
              Monitor system activities and administrator actions in real-time.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-100 rounded-2xl p-4 h-24 animate-pulse" />
          ))}
        </div>
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl">
          <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-600">Loading activity logs</p>
        </div>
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

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <History className="w-8 h-8 text-green-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Activity Logs</h1>
            <p className="text-xs text-slate-400 font-semibold">
              Monitor system activities and administrator actions in real-time.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadCsv(false)}
            className="px-4 py-2 border border-green-300 text-green-700 bg-green-50 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export Logs
          </button>
          <button
            type="button"
            onClick={handleClearAll}
            className="px-4 py-2 border border-red-200 text-red-700 bg-red-50 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Logs
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Total Activities', value: stats.total },
          { title: "Today's Activities", value: stats.today },
          { title: 'Admin Actions', value: stats.adminActions },
          { title: 'System Events', value: stats.systemEvents },
        ].map((card) => (
          <div key={card.title} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">{card.title}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white p-5 border border-slate-100 rounded-2xl shadow-soft">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold outline-none"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold"
              >
                <option value="All">All Types</option>
                {['Appointment', 'User', 'Admin', 'System', 'Mood', 'Video', 'Settings'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={userFilter}
                onChange={(e) => {
                  setUserFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold"
              >
                <option value="All">All Users</option>
                {uniqueUsers.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <select
                value={dateRange}
                onChange={(e) => {
                  setDateRange(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold"
              >
                <option value="all">All dates</option>
                <option value="today">Today</option>
                <option value="week">Last 7 days</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="type">By Type</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                  <th className="px-4 py-3">Activity</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">User/Admin</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Device</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center font-bold text-slate-600">
                      {logs.length === 0
                        ? 'No activity logs available yet.'
                        : 'No logs match your filters.'}
                    </td>
                  </tr>
                ) : (
                  paginated.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-bold text-slate-800">{log.activity}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${log.typeColor}`}>
                          {log.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 max-w-[200px] truncate">{log.description || ''}</td>
                      <td className="px-4 py-3 font-semibold">{log.user}</td>
                      <td className="px-4 py-3 text-slate-400">{log.timeLabel}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${
                            log.status === 'Warning'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-green-100 text-green-700'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{log.device}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white border border-slate-100 p-3 rounded-xl text-xs">
              <span className="text-slate-500">
                Showing {startIndex + 1} to {Math.min(startIndex + pageSize, totalResults)} of {totalResults}{' '}
                logs
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                  className="p-1.5 border rounded-lg disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {Array.from({ length: Math.min(totalPages, 5) }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setCurrentPage(i + 1)}
                    className={`px-2 py-1 rounded-lg font-bold ${
                      currentPage === i + 1 ? 'bg-green-600 text-white' : 'border'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="p-1.5 border rounded-lg disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-4">Activity Summary</h3>
            <div className="flex items-center gap-4">
              <div className="w-24 h-24 rounded-full shrink-0" style={{ background: donutGradient }} />
              <div className="space-y-1.5 flex-1">
                {(stats.summary || []).slice(0, 5).map((s) => (
                  <div key={s.name} className="flex justify-between text-[10px] font-semibold">
                    <span className="text-slate-600">{s.name}</span>
                    <span className="text-slate-500">{s.value}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Recent Critical Events</h3>
            {(stats.critical || []).length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-3">No critical events.</p>
            ) : (
              <div className="space-y-3">
                {stats.critical.map((ev) => (
                  <div key={ev.id} className="flex gap-2">
                    <span className="w-2 h-2 rounded-full bg-red-500 mt-1 shrink-0" />
                    <div>
                      <p className="text-[10px] font-semibold text-slate-700">{ev.activity}</p>
                      <p className="text-[9px] text-slate-400">{ev.timeLabel}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">System Health</h3>
            {['Database Connected', 'Server Online', 'Storage Healthy', 'Notifications Active'].map(
              (label) => (
                <div key={label} className="flex justify-between text-xs py-1">
                  <span className="font-semibold text-slate-600">{label}</span>
                  <span className="text-green-600 font-bold flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-green-500" />
                    Connected
                  </span>
                </div>
              )
            )}
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => downloadCsv(true)}
                className="w-full py-2.5 bg-green-50 text-green-700 rounded-xl text-xs font-bold"
              >
                Export Today&apos;s Logs
              </button>
              <button
                type="button"
                onClick={() => downloadCsv(false)}
                className="w-full py-2.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold"
              >
                Download CSV
              </button>
              <button
                type="button"
                onClick={handleClearOld}
                className="w-full py-2.5 bg-amber-50 text-amber-700 rounded-xl text-xs font-bold"
              >
                Clear Old Logs
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
