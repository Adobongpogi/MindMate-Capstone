import React, { useState, useEffect, useMemo } from 'react';
import {
  Search, Download, Eye, Bell, Trash2, ChevronLeft, ChevronRight,
  X, ThumbsUp, MessageCircle, Globe, Shield, Users, MessageSquare,
  Flag, AlertTriangle, Ghost, UserCheck,
} from 'lucide-react';
import {
  subscribeMindSpaceManagement,
  hideMindSpacePost, restoreMindSpacePost, deleteMindSpacePost,
  markPostReviewed, notifyCounselorForPost, createMindSpaceNLPAlert,
  hideMindSpaceComment, deleteMindSpaceComment, markReportReviewed,
  POST_STATUS_STYLES, PRIORITY_STYLES,
  SEVERITY_STYLES, CRISIS_KEYWORDS,
} from './firestoreMindSpaceManagement';
import { ConfirmModal } from './uiActions';

const TABS = ['All Posts', 'Comments', 'Reports', 'Flagged Content'];

const MOOD_FILTERS = ['All Moods', 'Great', 'Good', 'Okay', 'Low', 'Sad', 'Stressed', 'Anxious', 'Tired'];
const STATUS_FILTERS = ['All Statuses', 'Active', 'Flagged', 'Under Review', 'Reported', 'Hidden', 'Counselor Notified'];
const CATEGORY_FILTERS = [
  'All Categories', 'Academic Stress', 'Anxiety', 'Motivation', 'Study Tips',
  'Relationship', 'Family', 'Vent', 'Success Story', 'Advice Needed', 'Mental Wellness',
];

function fmtNum(v) {
  const n = Number(v);
  return (Number.isFinite(n) ? n : 0).toLocaleString();
}

function fmtTrend(trend) {
  const n = Number(trend) || 0;
  const sign = n > 0 ? '' : n < 0 ? '' : '';
  return `${sign} ${Math.abs(n)}% vs last 7 days`;
}

function Avatar({ src, name, isAnonymous }) {
  const initials = (name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  if (isAnonymous) {
    return (
      <div className="h-8 w-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 flex-shrink-0">
        <Ghost className="w-4 h-4" />
      </div>
    );
  }
  if (!src) {
    return (
      <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold flex-shrink-0">
        {initials}
      </div>
    );
  }
  return <img src={src} alt={name} className="h-8 w-8 rounded-full object-cover flex-shrink-0" />;
}

function StatusBadge({ status, styles = POST_STATUS_STYLES }) {
  const s = styles[status] || styles.Active || { text: 'text-slate-600', bg: 'bg-slate-100', border: 'border-slate-200' };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.bg} ${s.text} ${s.border}`}>
      {status}
    </span>
  );
}

function SeverityBadge({ severity }) {
  const s = SEVERITY_STYLES[severity] || SEVERITY_STYLES.Low;
  return (
    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${s.bg} ${s.text} ${s.border}`}>
      {severity}
    </span>
  );
}

function PriorityBadge({ priority }) {
  const s = PRIORITY_STYLES[priority] || PRIORITY_STYLES.Medium;
  return (
    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${s.bg} ${s.text} ${s.border}`}>
      {priority}
    </span>
  );
}

function HighlightedContent({ text, keywords = [] }) {
  if (!text) return <span className="text-slate-400"></span>;
  const lower = text.toLowerCase();
  const matches = [...new Set([
    ...keywords,
    ...CRISIS_KEYWORDS.filter(k => lower.includes(k.toLowerCase())),
  ])];
  if (!matches.length) return <span className="text-slate-600">{text}</span>;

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

function ActionBtn({ icon: Icon, title, onClick, danger }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`p-1.5 rounded-lg border transition-colors ${
        danger
          ? 'border-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200'
          : 'border-slate-100 text-slate-400 hover:bg-green-50 hover:text-green-600 hover:border-green-200'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
    </button>
  );
}

function toMs(value) {
  if (!value) return 0;
  try {
    const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
    return Number.isNaN(date.getTime()) ? 0 : date.getTime();
  } catch {
    return 0;
  }
}

function isWithinDateRange(item, startDate, endDate) {
  if (!startDate && !endDate) return true;
  const ms = toMs(item.createdAt);
  if (!ms) return false;
  if (startDate) {
    const start = new Date(`${startDate}T00:00:00`).getTime();
    if (ms < start) return false;
  }
  if (endDate) {
    const end = new Date(`${endDate}T23:59:59`).getTime();
    if (ms > end) return false;
  }
  return true;
}

export default function MindSpaceManagementPage({ onCreateAnnouncement, onViewNLPAlerts, onCreateNLPAlert }) {
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('All Posts');
  const [activeSummary, setActiveSummary] = useState('totalPosts');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [moodFilter, setMoodFilter] = useState('All Moods');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(8);
  const [selectedPost, setSelectedPost] = useState(null);
  const [selectedComment, setSelectedComment] = useState(null);
  const [selectedReport, setSelectedReport] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  useEffect(() => {
    return subscribeMindSpaceManagement(setData, err => console.error('mindspace:', err));
  }, []);

  const summary = data?.summary || {};
  const posts = data?.posts || [];
  const comments = data?.comments || [];
  const reports = data?.reports || [];
  const flaggedPosts = data?.flaggedPosts || [];
  const insights = data?.insights || {};
  const isEmpty = data?.isEmpty ?? true;
  const studentMap = data?.studentMap;

  const summaryCards = [
    { key: 'totalPosts', title: 'Total Posts', Icon: Globe, color: 'bg-green-50 text-green-700', tab: 'All Posts' },
    { key: 'totalComments', title: 'Total Comments', Icon: MessageSquare, color: 'bg-blue-50 text-blue-700', tab: 'Comments' },
    { key: 'flaggedPosts', title: 'Flagged Posts', Icon: Flag, color: 'bg-red-50 text-red-700', tab: 'Flagged Content' },
    { key: 'reportedContent', title: 'Reported Content', Icon: AlertTriangle, color: 'bg-orange-50 text-orange-700', tab: 'Reports' },
    { key: 'anonymousPosts', title: 'Anonymous Posts', Icon: Ghost, color: 'bg-purple-50 text-purple-700', tab: 'All Posts' },
    { key: 'activeStudents', title: 'Active Students', Icon: UserCheck, color: 'bg-teal-50 text-teal-700', tab: 'All Posts' },
  ];

  const selectedSummaryLabel = summaryCards.find(card => card.key === activeSummary)?.title || activeTab;

  const handleSummaryClick = (card) => {
    setActiveSummary(card.key);
    setActiveTab(card.tab);
    setSearchQuery('');
    setCategoryFilter('All Categories');
    setMoodFilter('All Moods');
    setStatusFilter(card.key === 'flaggedPosts' ? 'Flagged' : 'All Statuses');
  };

  const handleTabClick = (tab) => {
    setActiveTab(tab);
    if (tab === 'Comments') setActiveSummary('totalComments');
    else if (tab === 'Reports') setActiveSummary('reportedContent');
    else if (tab === 'Flagged Content') setActiveSummary('flaggedPosts');
    else setActiveSummary('totalPosts');
  };

  const tabData = useMemo(() => {
    const q = searchQuery.toLowerCase();
    if (activeTab === 'Comments') {
      return comments.filter(c => {
        if (!isWithinDateRange(c, startDate, endDate)) return false;
        if (!q) return true;
        return (c.content || '').toLowerCase().includes(q)
          || (c.studentName || '').toLowerCase().includes(q)
          || (c.postPreview || '').toLowerCase().includes(q);
      });
    }
    if (activeTab === 'Reports') {
      return reports.filter(r => {
        if (!isWithinDateRange(r, startDate, endDate)) return false;
        if (!q) return true;
        return (r.reportedContent || '').toLowerCase().includes(q)
          || (r.reason || '').toLowerCase().includes(q)
          || (r.reportedBy || '').toLowerCase().includes(q);
      });
    }
    if (activeTab === 'Flagged Content') return flaggedPosts.filter(p => {
      if (!isWithinDateRange(p, startDate, endDate)) return false;
      if (!q) return true;
      return (p.content || '').toLowerCase().includes(q) || (p.studentName || '').toLowerCase().includes(q);
    });

    return posts.filter(p => {
      if (!isWithinDateRange(p, startDate, endDate)) return false;
      const matchSearch = !q
        || (p.content || '').toLowerCase().includes(q)
        || (p.studentName || '').toLowerCase().includes(q)
        || (p.category || '').toLowerCase().includes(q);
      const matchSummary = activeSummary === 'anonymousPosts'
        ? p.isAnonymous
        : activeSummary === 'activeStudents'
          ? toMs(p.createdAt) >= Date.now() - 7 * 86400000
          : true;
      const matchCat = categoryFilter === 'All Categories' || p.category === categoryFilter;
      const matchMood = moodFilter === 'All Moods' || p.mood === moodFilter;
      const matchStatus = statusFilter === 'All Statuses' || p.status === statusFilter;
      return matchSearch && matchSummary && matchCat && matchMood && matchStatus;
    });
  }, [activeTab, activeSummary, posts, comments, reports, flaggedPosts, searchQuery, categoryFilter, moodFilter, statusFilter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(tabData.length / rowsPerPage));
  const startIndex = (currentPage - 1) * rowsPerPage;
  const paginated = tabData.slice(startIndex, startIndex + rowsPerPage);

  useEffect(() => { setCurrentPage(1); }, [activeTab, activeSummary, searchQuery, categoryFilter, moodFilter, statusFilter, startDate, endDate, rowsPerPage]);

  const resolveStudent = (userId) => studentMap?.get?.(String(userId)) || null;

  const runAction = async (fn) => {
    setActionLoading(true);
    try {
      await fn();
    } catch (err) {
      console.error(err);
      showFeedback(err?.message || 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleHidePost = (post) => runAction(async () => {
    await hideMindSpacePost(post.id);
    showFeedback('Post hidden.');
  });

  const handleRestorePost = (post) => runAction(async () => {
    await restoreMindSpacePost(post.id);
    showFeedback('Post restored.');
  });

  const handleDeletePost = (post) => {
    setConfirmAction({
      title: 'Delete MindSpace post?',
      message: 'This permanently deletes the selected post from Firestore.',
      confirmLabel: 'Delete post',
      danger: true,
      run: async () => {
        await deleteMindSpacePost(post.id);
        showFeedback('Post deleted.');
        setSelectedPost(null);
      },
    });
  };

  const handleMarkReviewed = (post) => runAction(async () => {
    await markPostReviewed(post.id);
    showFeedback('Marked as under review.');
  });

  const handleNotifyCounselor = (post) => runAction(async () => {
    const student = resolveStudent(post.userId);
    await notifyCounselorForPost(post, student);
    showFeedback('Counselor notified.');
  });

  const handleCreateNLPAlert = (post) => runAction(async () => {
    const student = resolveStudent(post.userId);
    await createMindSpaceNLPAlert({ post, student, severity: post.severity });
    showFeedback('NLP alert created.');
  });

  const handleExportCSV = () => {
    const rows = [['Student', 'Anonymous', 'Category', 'Mood', 'Content', 'Status', 'Created At']];
    posts.forEach(p => {
      rows.push([
        p.displayName, p.isAnonymous ? 'Yes' : 'No', p.category, p.mood,
        `"${(p.content || '').replace(/"/g, '""')}"`, p.status, p.createdAtLabel,
      ]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'mindspace_posts.csv';
    a.click();
  };

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading MindSpace data</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <PageHeader onExport={handleExportCSV} />

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {summaryCards.map(card => {
          const stat = summary[card.key] || { value: 0, trend: 0 };
          const selected = activeSummary === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleSummaryClick(card)}
              className={`text-left bg-white border rounded-2xl p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] ${
                selected ? 'border-green-500 bg-green-50/60 shadow-green-100' : 'border-slate-100'
              }`}
            >
              <div className={`p-2.5 rounded-xl ${card.color} inline-block mb-2`}>
                <card.Icon className="w-5 h-5" />
              </div>
              <p className="text-2xl font-bold text-slate-800">{fmtNum(stat.value)}</p>
              <p className="text-[10px] text-slate-400 font-medium">{fmtTrend(stat.trend)}</p>
              <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">{card.title}</p>
            </button>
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
                  onClick={() => handleTabClick(tab)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                    activeTab === tab
                      ? 'bg-green-600 text-white shadow-md'
                      : 'text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  {tab}
                  {tab === 'Flagged Content' && flaggedPosts.length > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 bg-red-500 text-white rounded-full text-[9px]">{flaggedPosts.length}</span>
                  )}
                </button>
              ))}
            </div>

            <div className="p-4 border-b border-slate-50">
              <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-bold text-slate-600">
                  Showing: <span className="text-green-700">{selectedSummaryLabel}</span> ({fmtNum(tabData.length)})
                </p>
                {isEmpty && <p className="text-xs font-semibold text-slate-400">No MindSpace activity yet.</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="relative sm:col-span-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    placeholder={activeTab === 'Comments' ? 'Search comments...' : activeTab === 'Reports' ? 'Search reports...' : 'Search posts...'}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none font-semibold"
                    />
                </div>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold text-slate-600"
                  aria-label="Start date"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold text-slate-600"
                  aria-label="End date"
                />
                {activeTab === 'All Posts' && (
                  <>
                    <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold text-slate-600">
                      {CATEGORY_FILTERS.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                    <select value={moodFilter} onChange={e => setMoodFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold text-slate-600">
                      {MOOD_FILTERS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </>
                )}
                {(activeTab === 'All Posts' || activeTab === 'Flagged Content') && (
                  <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold text-slate-600">
                    {STATUS_FILTERS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              {activeTab === 'Comments' ? (
                <CommentsTable
                  rows={paginated}
                  onView={setSelectedComment}
                  onHide={c => runAction(async () => { await hideMindSpaceComment(c.id); showFeedback('Comment hidden.'); })}
                  onDelete={c => {
                    setConfirmAction({
                      title: 'Delete comment?',
                      message: 'This permanently deletes the selected comment from Firestore.',
                      confirmLabel: 'Delete comment',
                      danger: true,
                      run: async () => {
                        await deleteMindSpaceComment(c.id);
                        showFeedback('Comment deleted.');
                      },
                    });
                  }}
                />
              ) : activeTab === 'Reports' ? (
                <ReportsTable
                  rows={paginated}
                  onReview={r => runAction(async () => { await markReportReviewed(r.id); showFeedback('Report marked reviewed.'); })}
                  onView={setSelectedReport}
                />
              ) : (
                <PostsTable
                  rows={paginated}
                  onView={setSelectedPost}
                  onHide={handleHidePost}
                  onRestore={handleRestorePost}
                  onDelete={handleDeletePost}
                  onReview={handleMarkReviewed}
                  onNotify={handleNotifyCounselor}
                  onNLP={handleCreateNLPAlert}
                />
              )}
            </div>

            <Pagination
              startIndex={startIndex}
              total={tabData.length}
              rowsPerPage={rowsPerPage}
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
              onRowsChange={setRowsPerPage}
              label={activeTab === 'Comments' ? 'comments' : activeTab === 'Reports' ? 'reports' : 'posts'}
            />
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-4 pb-3 border-b border-slate-50">MindSpace Insights</h3>
            <div className="space-y-3 text-xs">
              <InsightRow label="Most Active Category" value={insights.mostActiveCategory} />
              <InsightRow label="Most Reported Reason" value={insights.mostReportedReason} />
              <InsightRow label="Top Mood This Week" value={insights.topMood} />
              <div className="flex justify-between items-center pt-1">
                <span className="text-slate-500 font-semibold">Flagged Increase</span>
                <span className={`font-bold ${(insights.flaggedIncrease || 0) > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {(insights.flaggedIncrease || 0) > 0 ? '' : ''} {Math.abs(insights.flaggedIncrease || 0)}% vs last 7 days
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-4 pb-3 border-b border-slate-50">Quick Actions</h3>
            <div className="space-y-2 text-xs font-bold">
              <button type="button" onClick={() => onCreateAnnouncement?.()} className="w-full py-2.5 px-3 bg-green-50 text-green-700 rounded-xl text-left">Create Announcement</button>
              <button type="button" onClick={() => onViewNLPAlerts?.()} className="w-full py-2.5 px-3 bg-purple-50 text-purple-700 rounded-xl text-left">View NLP Alerts</button>
              <button type="button" onClick={() => showFeedback('Community guidelines review panel opened.')} className="w-full py-2.5 px-3 bg-orange-50 text-orange-700 rounded-xl text-left">Community Guidelines</button>
              <button type="button" onClick={() => flaggedPosts[0] ? handleCreateNLPAlert(flaggedPosts[0]) : onCreateNLPAlert?.()} className="w-full py-2.5 px-3 bg-red-50 text-red-700 rounded-xl text-left">Create NLP Alert</button>
            </div>
          </div>

          <div className="bg-green-600 rounded-2xl p-5 text-white shadow-soft">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-5 h-5" />
              <h3 className="font-bold text-sm">Need Help?</h3>
            </div>
            <p className="text-xs text-green-100 leading-relaxed mb-4">
              If you see content that requires immediate attention, create an NLP alert or notify a counselor.
            </p>
            <button
              type="button"
              disabled={actionLoading || !flaggedPosts.length}
              onClick={() => flaggedPosts[0] && handleCreateNLPAlert(flaggedPosts[0])}
              className="w-full py-2.5 bg-white text-green-700 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              Create NLP Alert
            </button>
          </div>
        </div>
      </div>

      {selectedPost && (
        <PostDetailModal
          post={selectedPost}
          student={resolveStudent(selectedPost.userId)}
          onClose={() => setSelectedPost(null)}
          onHide={() => handleHidePost(selectedPost)}
          onRestore={() => handleRestorePost(selectedPost)}
          onDelete={() => handleDeletePost(selectedPost)}
          onReview={() => handleMarkReviewed(selectedPost)}
          onNotify={() => handleNotifyCounselor(selectedPost)}
          onNLP={() => handleCreateNLPAlert(selectedPost)}
          loading={actionLoading}
        />
      )}

      {selectedComment && (
        <CommentDetailModal comment={selectedComment} onClose={() => setSelectedComment(null)} />
      )}

      {selectedReport && (
        <ReportDetailModal
          report={selectedReport}
          post={posts.find(p => p.id === selectedReport.postId)}
          onClose={() => setSelectedReport(null)}
          onReview={() => runAction(async () => { await markReportReviewed(selectedReport.id); showFeedback('Report reviewed.'); setSelectedReport(null); })}
        />
      )}
      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        danger={confirmAction?.danger}
        loading={actionLoading}
        onConfirm={() => {
          if (!confirmAction) return;
          runAction(async () => {
            await confirmAction.run();
            setConfirmAction(null);
          });
        }}
        onCancel={() => actionLoading ? null : setConfirmAction(null)}
      />
    </div>
  );
}

function PageHeader({ onExport }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-green-50 text-green-600">
          <Users className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 tracking-tight">MindSpace Management</h1>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">Monitor and manage all MindSpace community activity.</p>
        </div>
      </div>
      <button type="button" onClick={onExport} className="px-4 py-2 bg-white border border-slate-200 text-slate-600 rounded-xl text-xs font-bold flex items-center gap-1.5 hover:bg-slate-50">
        <Download className="w-3.5 h-3.5" />
        Export CSV
      </button>
    </div>
  );
}

function InsightRow({ label, value }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-slate-500 font-semibold">{label}</span>
      <span className="font-bold text-slate-800">{value || ''}</span>
    </div>
  );
}

function PostsTable({ rows, onView, onHide, onRestore, onDelete, onReview, onNotify, onNLP }) {
  if (!rows.length) return <EmptyTable message="No posts match your filters." />;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
          <th className="text-left px-4 py-3">Student</th>
          <th className="text-left px-3 py-3">Anonymous</th>
          <th className="text-left px-3 py-3">Category</th>
          <th className="text-left px-3 py-3">Mood</th>
          <th className="text-left px-3 py-3 min-w-[180px]">Content Preview</th>
          <th className="text-left px-3 py-3">Reactions</th>
          <th className="text-left px-3 py-3">Comments</th>
          <th className="text-left px-3 py-3">Status</th>
          <th className="text-left px-3 py-3">Created At</th>
          <th className="text-left px-3 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(post => (
          <tr key={post.id} className="border-t border-slate-50 hover:bg-slate-50/50">
            <td className="px-4 py-3">
              <div className="flex items-center gap-2">
                <Avatar src={post.studentPhoto} name={post.displayName} isAnonymous={post.isAnonymous} />
                <div>
                  <p className="font-bold text-slate-800">{post.displayName}</p>
                  {!post.isAnonymous && <p className="text-[10px] text-slate-400">{post.studentNumber}</p>}
                  {post.isAnonymous && post.userId && (
                    <p className="text-[9px] text-amber-600 font-semibold" title="Admin-only linked ID">
                      ID: {post.userId.slice(0, 8)}
                    </p>
                  )}
                </div>
              </div>
            </td>
            <td className="px-3 py-3">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${post.isAnonymous ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                {post.isAnonymous ? 'Yes' : 'No'}
              </span>
            </td>
            <td className="px-3 py-3 text-blue-700 font-semibold">{post.category}</td>
            <td className="px-3 py-3"><span>{post.moodEmoji} {post.mood}</span></td>
            <td className="px-3 py-3 max-w-xs">
              <HighlightedContent text={post.contentPreview} keywords={post.crisisKeywords} />
            </td>
            <td className="px-3 py-3">
              <span className="flex items-center gap-1 text-slate-500">
                <ThumbsUp className="w-3 h-3" /> {post.reactionCount}
              </span>
            </td>
            <td className="px-3 py-3">
              <span className="flex items-center gap-1 text-slate-500">
                <MessageCircle className="w-3 h-3" /> {post.commentCount}
              </span>
            </td>
            <td className="px-3 py-3">
              <div className="flex flex-col gap-1">
                <StatusBadge status={post.status} />
                {post.flagged && <SeverityBadge severity={post.severity} />}
              </div>
            </td>
            <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{post.createdAtLabel}</td>
            <td className="px-3 py-3">
              <div className="flex flex-wrap gap-1">
                <ActionBtn icon={Eye} title="View" onClick={() => onView(post)} />
                {post.status === 'Hidden'
                  ? <ActionBtn icon={Shield} title="Restore Post" onClick={() => onRestore(post)} />
                  : <ActionBtn icon={Shield} title="Hide Post" onClick={() => onHide(post)} />}
                <ActionBtn icon={CheckCircle} title="Mark as Reviewed" onClick={() => onReview(post)} />
                <ActionBtn icon={Bell} title="Notify Counselor" onClick={() => onNotify(post)} />
                <ActionBtn icon={AlertTriangle} title="Create NLP Alert" onClick={() => onNLP(post)} />
                <ActionBtn icon={Trash2} title="Delete" onClick={() => onDelete(post)} danger />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CommentsTable({ rows, onView, onHide, onDelete }) {
  if (!rows.length) return <EmptyTable message="No comments found." />;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
          <th className="text-left px-4 py-3">Student</th>
          <th className="text-left px-3 py-3">Post Preview</th>
          <th className="text-left px-3 py-3">Comment Preview</th>
          <th className="text-left px-3 py-3">Reactions</th>
          <th className="text-left px-3 py-3">Status</th>
          <th className="text-left px-3 py-3">Created At</th>
          <th className="text-left px-3 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(c => (
          <tr key={c.id} className="border-t border-slate-50 hover:bg-slate-50/50">
            <td className="px-4 py-3">
              <div className="flex items-center gap-2">
                <Avatar src={c.studentPhoto} name={c.displayName} isAnonymous={c.isAnonymous} />
                <div>
                  <p className="font-bold text-slate-800">{c.displayName}</p>
                  {c.isAnonymous && c.userId && <p className="text-[9px] text-amber-600">ID: {c.userId.slice(0, 8)}</p>}
                </div>
              </div>
            </td>
            <td className="px-3 py-3 text-slate-500 max-w-[140px] truncate">{c.postPreview}</td>
            <td className="px-3 py-3 max-w-xs"><HighlightedContent text={c.contentPreview} keywords={c.crisisKeywords} /></td>
            <td className="px-3 py-3">{c.reactionCount}</td>
            <td className="px-3 py-3"><StatusBadge status={c.status} /></td>
            <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{c.createdAtLabel}</td>
            <td className="px-3 py-3">
              <div className="flex flex-wrap gap-1">
                <ActionBtn icon={Eye} title="View" onClick={() => onView(c)} />
                <ActionBtn icon={Shield} title="Hide Comment" onClick={() => onHide(c)} />
                <ActionBtn icon={Trash2} title="Delete" onClick={() => onDelete(c)} danger />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ReportsTable({ rows, onReview, onView }) {
  if (!rows.length) return <EmptyTable message="No reports found." />;
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
          <th className="text-left px-4 py-3">Reported Content</th>
          <th className="text-left px-3 py-3">Reason</th>
          <th className="text-left px-3 py-3">Reported By</th>
          <th className="text-left px-3 py-3">Status</th>
          <th className="text-left px-3 py-3">Date Reported</th>
          <th className="text-left px-3 py-3">Actions</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(r => (
          <tr key={r.id} className="border-t border-slate-50 hover:bg-slate-50/50">
            <td className="px-4 py-3 max-w-xs truncate text-slate-600">{r.reportedContent}</td>
            <td className="px-3 py-3">
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-slate-700">{r.reason}</span>
                <PriorityBadge priority={r.priority} />
              </div>
            </td>
            <td className="px-3 py-3 text-slate-600">{r.reportedBy}</td>
            <td className="px-3 py-3"><StatusBadge status={r.status} styles={{ Open: POST_STATUS_STYLES.Reported, Reviewed: POST_STATUS_STYLES['Under Review'], Resolved: POST_STATUS_STYLES.Active }} /></td>
            <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{r.createdAtLabel}</td>
            <td className="px-3 py-3">
              <div className="flex gap-1">
                <ActionBtn icon={Eye} title="View" onClick={() => onView(r)} />
                <ActionBtn icon={CheckCircle} title="Mark Reviewed" onClick={() => onReview(r)} />
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CheckCircle(props) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" /><path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function EmptyTable({ message }) {
  return <div className="p-12 text-center text-sm font-semibold text-slate-500">{message}</div>;
}

function Pagination({ startIndex, total, rowsPerPage, currentPage, totalPages, onPageChange, onRowsChange, label }) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 border-t border-slate-50 text-xs">
      <span className="text-slate-500">
        Showing {total === 0 ? 0 : startIndex + 1} to {Math.min(startIndex + rowsPerPage, total)} of {total} {label}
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

function PostDetailModal({ post, student, onClose, onHide, onRestore, onDelete, onReview, onNotify, onNLP, loading }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-lg w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-5 border-b border-slate-50 flex items-center justify-between">
          <h3 className="font-bold text-slate-800">View Original Post</h3>
          <button type="button" onClick={onClose} className="p-1 hover:bg-slate-50 rounded-lg"><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm">
          <div className="flex items-center gap-3">
            <Avatar src={post.studentPhoto} name={post.displayName} isAnonymous={post.isAnonymous} />
            <div>
              <p className="font-bold text-slate-800">{post.displayName}</p>
              {post.isAnonymous ? (
                <p className="text-xs text-amber-600 font-semibold">Admin linked studentId: {post.userId || ''}</p>
              ) : (
                <p className="text-xs text-slate-500">{student?.name || post.studentName}  {post.studentNumber}</p>
              )}
            </div>
            <div className="ml-auto flex gap-2">
              <StatusBadge status={post.status} />
              {post.flagged && <SeverityBadge severity={post.severity} />}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-lg font-bold">{post.category}</span>
            <span className="px-2 py-1 bg-slate-50 text-slate-600 rounded-lg">{post.moodEmoji} {post.mood}</span>
            <span className="px-2 py-1 bg-slate-50 text-slate-500 rounded-lg">{post.createdAtLabel}</span>
          </div>
          <div className="bg-slate-50 rounded-2xl p-4 leading-relaxed">
            <HighlightedContent text={post.content} keywords={post.crisisKeywords} />
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-xs">
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Reactions</p><p className="font-bold text-lg">{post.reactionCount}</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Comments</p><p className="font-bold text-lg">{post.commentCount}</p></div>
            <div className="bg-slate-50 p-3 rounded-xl"><p className="text-slate-400">Anonymous</p><p className="font-bold text-lg">{post.isAnonymous ? 'Yes' : 'No'}</p></div>
          </div>
        </div>
        <div className="p-5 border-t bg-slate-50/50 flex flex-wrap gap-2 justify-end">
          <button type="button" disabled={loading} onClick={onReview} className="px-3 py-2 bg-amber-50 text-amber-700 rounded-xl text-xs font-bold">Mark Reviewed</button>
          <button type="button" disabled={loading} onClick={onNotify} className="px-3 py-2 bg-purple-50 text-purple-700 rounded-xl text-xs font-bold">Notify Counselor</button>
          <button type="button" disabled={loading} onClick={onNLP} className="px-3 py-2 bg-red-50 text-red-700 rounded-xl text-xs font-bold">Create NLP Alert</button>
          {post.status === 'Hidden'
            ? <button type="button" disabled={loading} onClick={onRestore} className="px-3 py-2 bg-green-50 text-green-700 rounded-xl text-xs font-bold">Restore Post</button>
            : <button type="button" disabled={loading} onClick={onHide} className="px-3 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold">Hide Post</button>}
          <button type="button" disabled={loading} onClick={onDelete} className="px-3 py-2 bg-red-600 text-white rounded-xl text-xs font-bold">Delete Post</button>
        </div>
      </div>
    </div>
  );
}

function CommentDetailModal({ comment, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border w-full max-w-lg p-6">
        <div className="flex justify-between mb-4">
          <h3 className="font-bold">Comment Details</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <p className="text-xs text-slate-400 mb-2">On post: {comment.postPreview}</p>
        <div className="bg-slate-50 p-4 rounded-xl text-sm"><HighlightedContent text={comment.content} keywords={comment.crisisKeywords} /></div>
        {comment.isAnonymous && comment.userId && (
          <p className="text-xs text-amber-600 mt-3 font-semibold">Admin linked studentId: {comment.userId}</p>
        )}
      </div>
    </div>
  );
}

function ReportDetailModal({ report, post, onClose, onReview }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-3xl border w-full max-w-lg p-6">
        <div className="flex justify-between mb-4">
          <h3 className="font-bold">Report Details</h3>
          <button type="button" onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="space-y-3 text-sm">
          <div><span className="text-slate-400 text-xs">Reason</span><p className="font-bold">{report.reason}</p></div>
          <div className="flex gap-2"><PriorityBadge priority={report.priority} /><StatusBadge status={report.status} styles={{ Open: POST_STATUS_STYLES.Reported, Reviewed: POST_STATUS_STYLES['Under Review'] }} /></div>
          <div><span className="text-slate-400 text-xs">Reported Content</span><p className="text-slate-700">{report.reportedContent}</p></div>
          {post && (
            <div className="bg-slate-50 p-3 rounded-xl">
              <p className="text-xs text-slate-400 mb-1">Linked Post</p>
              <HighlightedContent text={post.contentPreview} keywords={post.crisisKeywords} />
            </div>
          )}
          <p className="text-xs text-slate-500">Reported by {report.reportedBy}  {report.createdAtLabel}</p>
        </div>
        <button type="button" onClick={onReview} className="mt-4 w-full py-2.5 bg-green-600 text-white rounded-xl text-sm font-bold">Mark as Reviewed</button>
      </div>
    </div>
  );
}
