import { computeMoodAnalytics, moodTypeToScore } from './firestoreMood';

const MOOD_TYPE_COLORS = {
  Happy: '#16a34a',
  Neutral: '#eab308',
  Sad: '#3b82f6',
  Anxious: '#f43f5e',
  Stressed: '#f97316',
};

export function parseDocDate(val) {
  if (!val) return null;
  try {
    if (typeof val?.toDate === 'function') return val.toDate();
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  } catch (_) {
    return null;
  }
}

/** Re-export mood analytics for charts */
export { computeMoodAnalytics, moodTypeToScore, MOOD_TYPE_COLORS };

export function computeReportsAnalytics({ users, appointments, moodLogs, counselors, videos }) {
  const userList = users || [];
  const apptList = appointments || [];
  const moodList = moodLogs || [];
  const counselorList = counselors || [];
  const videoList = videos || [];
  const moodAnalytics = computeMoodAnalytics(moodList);

  const normStatus = (s) => (s || '').toLowerCase();
  const completedSessions = apptList.filter((a) =>
    ['completed', 'complete'].includes(normStatus(a.status))
  ).length;
  const cancelledSessions = apptList.filter((a) =>
    ['cancelled', 'canceled'].includes(normStatus(a.status))
  ).length;
  const scheduledSessions = apptList.filter((a) =>
    ['pending', 'approved', 'upcoming', 'rescheduled'].includes(normStatus(a.status))
  ).length;

  const sessionStats = [
    { name: 'Completed', value: completedSessions, color: '#16a34a' },
    { name: 'Scheduled', value: scheduledSessions, color: '#3b82f6' },
    { name: 'Cancelled', value: cancelledSessions, color: '#ef4444' },
  ].filter((s) => s.value > 0);

  const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weeklyAppointments = dayOrder.map((name) => ({ name, count: 0 }));
  apptList.forEach((a) => {
    let d = parseDocDate(a.createdAt);
    if (!d && a.date) {
      const parsed = new Date(a.date);
      if (!isNaN(parsed.getTime())) d = parsed;
    }
    if (!d) return;
    const name = dayOrder[(d.getDay() + 6) % 7];
    const bucket = weeklyAppointments.find((b) => b.name === name);
    if (bucket) bucket.count += 1;
  });

  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const userRegistrationGrowth = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    userRegistrationGrowth.push({
      name: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: 0,
    });
  }
  userList.forEach((u) => {
    const d = parseDocDate(u.createdAt || u.dateRegistered);
    if (!d || now - d.getTime() > weekMs) return;
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const bucket = userRegistrationGrowth.find((r) => r.name === label);
    if (bucket) bucket.count += 1;
  });

  const activeCounselors = counselorList.filter((c) => (c.status || 'Active') === 'Active').length;
  const videoEngagement =
    videoList.reduce((sum, v) => sum + (Number(v.views) || 0), 0) ||
    videoList.filter((v) => v.status === 'Active').length;

  return {
    totalUsers: userList.length,
    totalAppointments: apptList.length,
    completedSessions,
    activeCounselors: activeCounselors || counselorList.length,
    moodReports: moodList.length,
    videoEngagement,
    weeklyAppointments,
    moodDistribution: moodAnalytics.distribution.length
      ? moodAnalytics.distribution
      : [{ name: 'Neutral', value: 0, count: 0, color: '#eab308' }],
    moodTotal: moodAnalytics.totalLogs || moodList.length,
    userRegistrationGrowth,
    sessionStats: sessionStats.length ? sessionStats : [{ name: 'Scheduled', value: 0, color: '#3b82f6' }],
    sessionTotal: completedSessions + scheduledSessions + cancelledSessions,
    hasData:
      userList.length > 0 || apptList.length > 0 || moodList.length > 0 || videoList.length > 0,
  };
}

export function buildSystemReports(analytics) {
  const nowLabel = new Date().toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return [
    {
      id: 'sys-appt',
      name: 'Appointment Summary Report',
      type: 'Appointment',
      dateGenerated: nowLabel,
      generatedBy: 'MindMate System',
      status: 'Completed',
      summary: `${analytics.totalAppointments} appointments, ${analytics.completedSessions} completed`,
    },
    {
      id: 'sys-mood',
      name: 'Student Mood Report',
      type: 'Mood',
      dateGenerated: nowLabel,
      generatedBy: 'MindMate System',
      status: 'Completed',
      summary: `${analytics.moodReports} mood logs`,
    },
    {
      id: 'sys-counselor',
      name: 'Counselor Activity Report',
      type: 'Counselor',
      dateGenerated: nowLabel,
      generatedBy: 'MindMate System',
      status: 'Completed',
      summary: `${analytics.activeCounselors} active counselors`,
    },
    {
      id: 'sys-video',
      name: 'Video Engagement Report',
      type: 'Video',
      dateGenerated: nowLabel,
      generatedBy: 'MindMate System',
      status: 'Completed',
      summary: `${analytics.videoEngagement} total engagement`,
    },
  ];
}
