import {
  collection,
  onSnapshot,
  updateDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

const MOOD_LOGS = 'moodLogs';
const MOOD_INSIGHTS = 'moodInsights';

const MOOD_COLORS = {
  Happy: '#16a34a',
  Neutral: '#eab308',
  Sad: '#3b82f6',
  Anxious: '#f43f5e',
  Stressed: '#f97316',
};

export function moodTypeToScore(moodType) {
  const map = { Happy: 5, Neutral: 3, Sad: 2, Anxious: 2, Stressed: 2 };
  return map[moodType] ?? 3;
}

export function normalizeMoodLog(raw) {
  const d = raw || {};
  const ts = d.timestamp || d.createdAt;
  let dateLabel = '';
  if (ts) {
    try {
      const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
      if (!isNaN(date.getTime())) {
        dateLabel = date.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        });
      }
    } catch (_) {
      /* ignore */
    }
  }
  const moodType = d.moodType || d.mood || 'Neutral';
  const anonymous = !!(d.anonymousUser || d.isAnonymous);
  const userDisplay = anonymous
    ? 'Anonymous User'
    : d.studentName || (d.studentId ? `Student ID: ${d.studentId}` : 'Student');

  return {
    id: d.id,
    moodType,
    moodScore: Number(d.moodScore) || moodTypeToScore(moodType),
    studentName: d.studentName || null,
    studentId: d.studentId || d.userId || null,
    anonymousUser: anonymous,
    userDisplay,
    timestamp: ts,
    dateLabel,
    stressLevel: d.stressLevel || 'Low',
    anxietyLevel: d.anxietyLevel || 'Low',
    counselorRecommendation: d.counselorRecommendation || d.recommendation || '',
    notes: d.notes || '',
    status: d.status || 'Pending',
  };
}

export function normalizeMoodInsight(raw) {
  const d = raw || {};
  return {
    id: d.id,
    type: d.type || 'activity',
    text: d.text || d.message || '',
    time: d.time || d.relativeTime || 'Just now',
    createdAt: d.createdAt || d.timestamp,
    averageMood: d.averageMood,
    positiveCount: d.positiveCount,
    anxietyReports: d.anxietyReports,
    stressReports: d.stressReports,
  };
}

export function computeMoodAnalytics(logs, days = 7) {
  const list = logs || [];
  const now = Date.now();
  const weekMs = days * 24 * 60 * 60 * 1000;
  const recent = list.filter((log) => {
    const ts = log.timestamp;
    if (!ts) return true;
    const ms = typeof ts?.toDate === 'function' ? ts.toDate().getTime() : new Date(ts).getTime();
    return !isNaN(ms) && now - ms <= weekMs;
  });

  const scores = recent.map((l) => l.moodScore).filter((n) => !isNaN(n));
  const averageMood = scores.length
    ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)
    : '';

  const positiveCount = recent.filter((l) =>
    ['Happy'].includes(l.moodType) || l.moodScore >= 4
  ).length;
  const anxietyReports = recent.filter(
    (l) => l.moodType === 'Anxious' || (l.anxietyLevel || '').toLowerCase() === 'high'
  ).length;
  const stressReports = recent.filter(
    (l) => l.moodType === 'Stressed' || (l.stressLevel || '').toLowerCase() === 'high'
  ).length;

  const typeCounts = {};
  recent.forEach((l) => {
    const t = l.moodType || 'Neutral';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });
  const total = recent.length || 1;
  const distribution = Object.entries(typeCounts).map(([name, count]) => ({
    name,
    value: Math.round((count / total) * 100),
    count,
    color: MOOD_COLORS[name] || '#94a3b8',
  }));

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklyBuckets = dayNames.map((name) => ({ name, score: 0, count: 0 }));
  recent.forEach((log) => {
    const ts = log.timestamp;
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts || Date.now());
    const day = dayNames[date.getDay()];
    const bucket = weeklyBuckets.find((b) => b.name === day);
    if (bucket) {
      bucket.score += log.moodScore;
      bucket.count += 1;
    }
  });
  const weeklyTrend = weeklyBuckets.map((b) => ({
    name: b.name,
    score: b.count ? Number((b.score / b.count).toFixed(1)) : 0,
  }));

  return {
    averageMood,
    positiveCount,
    anxietyReports,
    stressReports,
    distribution,
    weeklyTrend,
    totalLogs: list.length,
    recentCount: recent.length,
  };
}

export function subscribeMoodLogs(onData, onError) {
  try {
    return onSnapshot(
      collection(db, MOOD_LOGS),
      (snapshot) => {
        const docs = snapshot?.docs || [];
        const logs = docs
          .map((docSnap) => normalizeMoodLog({ id: docSnap.id, ...docSnap.data() }))
          .sort((a, b) => {
            const ta = a.timestamp?.toMillis?.() || new Date(a.timestamp || 0).getTime();
            const tb = b.timestamp?.toMillis?.() || new Date(b.timestamp || 0).getTime();
            return tb - ta;
          });
        onData(logs);
      },
      (err) => {
        console.error('Mood logs listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.error('Failed to subscribe to moodLogs:', err);
    onError?.(err);
    return () => {};
  }
}

export function subscribeMoodInsights(onData, onError) {
  try {
    return onSnapshot(
      collection(db, MOOD_INSIGHTS),
      (snapshot) => {
        const docs = (snapshot?.docs || []).map((docSnap) =>
          normalizeMoodInsight({ id: docSnap.id, ...docSnap.data() })
        );
        onData(docs);
      },
      (err) => {
        console.error('Mood insights listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.error('Failed to subscribe to moodInsights:', err);
    onError?.(err);
    return () => {};
  }
}

export async function updateMoodLog(id, data) {
  await updateDoc(doc(db, MOOD_LOGS, id), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}
