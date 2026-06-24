import React, { useState, useEffect, useMemo } from 'react';
import {
  Smile,
  Search,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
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
import {
  subscribeMoodLogs,
  subscribeMoodInsights,
  computeMoodAnalytics,
  updateMoodLog,
} from './firestoreMood';

export default function MoodInsightsPage() {
  const [moodLogs, setMoodLogs] = useState([]);
  const [moodInsightsFeed, setMoodInsightsFeed] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [moodTypeFilter, setMoodTypeFilter] = useState('All');
  const [stressFilter, setStressFilter] = useState('All');
  const [anxietyFilter, setAnxietyFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let unsubLogs = () => {};
    let unsubInsights = () => {};
    const timeout = setTimeout(() => setLoading(false), 10000);

    try {
      unsubLogs = subscribeMoodLogs(
        (data) => {
          setMoodLogs(data ?? []);
          setLoading(false);
          setError(null);
        },
        () => {
          setMoodLogs([]);
          setLoading(false);
          setError('Unable to load mood insights.');
        }
      );
      unsubInsights = subscribeMoodInsights((data) => setMoodInsightsFeed(data ?? []));
    } catch (err) {
      console.error('Mood insights setup failed:', err);
      setError('Unable to load mood insights.');
      setLoading(false);
    }

    return () => {
      clearTimeout(timeout);
      unsubLogs?.();
      unsubInsights?.();
    };
  }, []);

  const analytics = useMemo(() => computeMoodAnalytics(moodLogs), [moodLogs]);

  const filtered = useMemo(() => {
    return (moodLogs || []).filter((log) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        (log.userDisplay || '').toLowerCase().includes(q) ||
        (log.moodType || '').toLowerCase().includes(q);
      const matchMood = moodTypeFilter === 'All' || log.moodType === moodTypeFilter;
      const matchStress = stressFilter === 'All' || log.stressLevel === stressFilter;
      const matchAnxiety = anxietyFilter === 'All' || log.anxietyLevel === anxietyFilter;
      return matchSearch && matchMood && matchStress && matchAnxiety;
    });
  }, [moodLogs, searchQuery, moodTypeFilter, stressFilter, anxietyFilter]);

  const pageSize = 5;
  const totalResults = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  const markReviewed = async (log) => {
    try {
      await updateMoodLog(log.id, { status: 'Reviewed', counselorRecommendation: log.counselorRecommendation });
      setFeedback('Marked as reviewed.');
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('updateMoodLog failed:', err);
      setFeedback('Unable to update log.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading mood insights</p>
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

  const chartData = analytics.distribution.length > 0 ? analytics.distribution : [{ name: 'Neutral', value: 0, count: 0, color: '#eab308' }];
  const moodEmoji = { Happy: '', Neutral: '', Sad: '', Anxious: '', Stressed: '' };

  return (
    <div className="space-y-6">
      {feedback && <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>}

      <div>
        <h1 className="text-2xl font-extrabold text-slate-800">Mood Insights</h1>
        <p className="text-xs text-slate-400 font-semibold mt-1">Real-time student mood monitoring from MindMate mobile.</p>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Average Mood', value: `${analytics.averageMood} / 5` },
          { title: 'Positive Mood Count', value: String(analytics.positiveCount) },
          { title: 'Anxiety Reports', value: String(analytics.anxietyReports) },
          { title: 'Stress Reports', value: String(analytics.stressReports) },
        ].map((card, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
            <Smile className="w-5 h-5 text-green-600 mb-2" />
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-[9px] font-bold text-slate-400 uppercase">{card.title}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-sm mb-4">Mood Distribution</h3>
          <div className="h-48 flex">
            <ResponsiveContainer width="50%" height="100%">
              <PieChart>
                <Pie data={chartData} dataKey="count" nameKey="name" innerRadius={40} outerRadius={60}>
                  {chartData.map((e, i) => (
                    <Cell key={i} fill={e.color} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="flex-1 text-xs space-y-1">
              {chartData.map((item) => (
                <p key={item.name} className="font-semibold text-slate-600">
                  {item.name}: {item.count}
                </p>
              ))}
            </div>
          </div>
        </div>
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-sm mb-4">Weekly Mood Trend</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.weeklyTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis domain={[1, 5]} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="#16a34a" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="bg-white p-4 border border-slate-100 rounded-2xl shadow-soft grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="w-full pl-9 py-2 text-xs border rounded-xl bg-slate-50"
            placeholder="Search mood logs..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
        <select className="text-xs border rounded-xl px-3 py-2" value={moodTypeFilter} onChange={(e) => setMoodTypeFilter(e.target.value)}>
          <option value="All">All Mood Types</option>
          {['Happy', 'Neutral', 'Sad', 'Anxious', 'Stressed'].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <select className="text-xs border rounded-xl px-3 py-2" value={stressFilter} onChange={(e) => setStressFilter(e.target.value)}>
          <option value="All">All Stress Levels</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
        </select>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        {paginated.length === 0 ? (
          <p className="p-12 text-center font-bold text-slate-600">
            {moodLogs.length === 0 ? 'No mood insights available yet.' : 'No logs match filters.'}
          </p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-slate-50">
              <tr>
                {['Mood', 'User', 'Date', 'Stress', 'Anxiety', 'Recommendation', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-bold text-slate-500 uppercase text-[9px]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginated.map((log) => (
                <tr key={log.id} className="border-t border-slate-50">
                  <td className="px-4 py-3">
                    {moodEmoji[log.moodType]} {log.moodType}
                  </td>
                  <td className="px-4 py-3">{log.userDisplay}</td>
                  <td className="px-4 py-3">{log.dateLabel}</td>
                  <td className="px-4 py-3">{log.stressLevel}</td>
                  <td className="px-4 py-3">{log.anxietyLevel}</td>
                  <td className="px-4 py-3 truncate max-w-[120px]">{log.counselorRecommendation}</td>
                  <td className="px-4 py-3">{log.status}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => markReviewed(log)} className="p-1 hover:bg-green-50 rounded">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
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

      {moodInsightsFeed.length > 0 && (
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
          <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Recent Activity</h3>
          {moodInsightsFeed.slice(0, 5).map((a) => (
            <p key={a.id} className="text-[10px] text-slate-600 py-1">
              {a.text}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
