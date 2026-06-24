import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  getDocs,
  query,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';

const COLLECTION = 'activityLogs';

const TYPE_COLORS = {
  Appointment: 'bg-green-100 text-green-700',
  User: 'bg-amber-100 text-amber-700',
  Admin: 'bg-blue-100 text-blue-700',
  System: 'bg-slate-100 text-slate-700',
  Mood: 'bg-purple-100 text-purple-700',
  Video: 'bg-emerald-100 text-emerald-700',
  Settings: 'bg-teal-100 text-teal-700',
  Notification: 'bg-indigo-100 text-indigo-700',
  Counselor: 'bg-cyan-100 text-cyan-700',
  Category: 'bg-orange-100 text-orange-700',
  Tip: 'bg-pink-100 text-pink-700',
};

export function formatLogTime(ts, fallback = 'Just now') {
  if (!ts) return fallback;
  try {
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    const ms = date.getTime();
    if (isNaN(ms)) return fallback;
    const diff = Date.now() - ms;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
    if (diff < 172800000) return 'Yesterday';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch (_) {
    return fallback;
  }
}

export function normalizeActivityLog(raw) {
  const d = raw || {};
  const type = d.type || 'System';
  const ts = d.createdAt ?? d.timestamp;
  const ms =
    typeof d.timestamp === 'number'
      ? d.timestamp
      : ts
        ? typeof ts?.toMillis === 'function'
          ? ts.toMillis()
          : new Date(ts).getTime()
        : 0;

  return {
    id: d.id,
    activity: d.activity || d.title || 'System Event',
    title: d.title || d.activity || 'System Event',
    type,
    typeColor: TYPE_COLORS[type] || TYPE_COLORS.System,
    description: d.description || d.message || '',
    user: d.user || d.userName || d.admin || 'System',
    userId: d.userId || null,
    status: d.status || 'Success',
    device: d.device || d.platform || 'System',
    severity: d.severity || 'normal',
    timestamp: ms,
    timeLabel: d.timeLabel || formatLogTime(ts),
    createdAt: ts,
  };
}

export async function logAdminActivity(payload) {
  try {
    await addDoc(collection(db, COLLECTION), {
      activity: payload.activity || payload.title,
      title: payload.title || payload.activity,
      type: payload.type || 'Admin',
      description: payload.description || '',
      user: payload.user || 'Admin User',
      userId: payload.userId || null,
      status: payload.status || 'Success',
      device: payload.device || 'Web',
      severity: payload.severity || 'normal',
      createdAt: serverTimestamp(),
      timestamp: Date.now(),
    });
  } catch (err) {
    console.error('logAdminActivity failed:', err);
  }
}

export function computeActivityStats(logs) {
  const list = logs || [];
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const todayCount = list.filter((l) => l.timestamp >= startOfDay).length;
  const adminCount = list.filter(
    (l) => l.type === 'Admin' || (l.device || '').toLowerCase() === 'web' || (l.user || '').toLowerCase().includes('admin')
  ).length;
  const systemCount = list.filter((l) => l.type === 'System' || l.device === 'System').length;

  const typeCounts = {};
  list.forEach((l) => {
    const t = l.type || 'System';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });
  const total = list.length || 1;
  const summary = Object.entries(typeCounts)
    .map(([name, count]) => ({
      name,
      count,
      value: Math.round((count / total) * 100),
      color:
        name === 'Appointment'
          ? '#16a34a'
          : name === 'User'
            ? '#eab308'
            : name === 'Admin'
              ? '#3b82f6'
              : '#94a3b8',
    }))
    .sort((a, b) => b.count - a.count);

  const critical = list.filter(
    (l) => l.severity === 'critical' || l.status === 'Warning' || l.type === 'Mood'
  );

  return {
    total: list.length,
    today: todayCount,
    adminActions: adminCount,
    systemEvents: systemCount,
    summary,
    critical: critical.slice(0, 6),
  };
}

export function subscribeActivityLogs(onData, onError) {
  try {
    return onSnapshot(
      collection(db, COLLECTION),
      (snapshot) => {
        const logs = (snapshot?.docs || [])
          .map((docSnap) =>
            normalizeActivityLog({ id: docSnap.id, ...docSnap.data() })
          )
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          .slice(0, 500);
        onData(logs);
      },
      (err) => {
        console.error('Activity logs listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.error('subscribeActivityLogs failed:', err);
    onError?.(err);
    return () => {};
  }
}

export async function createActivityLog(data) {
  const ref = await addDoc(collection(db, COLLECTION), {
    activity: data.activity || data.title,
    title: data.title || data.activity,
    type: data.type || 'System',
    description: data.description || '',
    user: data.user || 'System',
    userId: data.userId || null,
    status: data.status || 'Success',
    device: data.device || 'System',
    severity: data.severity || 'normal',
    createdAt: serverTimestamp(),
    timestamp: Date.now(),
  });
  return ref.id;
}

export async function deleteActivityLog(id) {
  await deleteDoc(doc(db, COLLECTION, id));
}

export async function clearActivityLogs(ids) {
  await Promise.all((ids || []).map((id) => deleteActivityLog(id)));
}

export async function fetchActivityLogsForExport(max = 500) {
  const snap = await getDocs(
    query(collection(db, COLLECTION), orderBy('timestamp', 'desc'), limit(max))
  );
  return (snap?.docs || []).map((docSnap) =>
    normalizeActivityLog({ id: docSnap.id, ...docSnap.data() })
  );
}

export function exportLogsCsv(logs) {
  const header = 'Activity,Type,Description,User,Time,Status,Device\n';
  const rows = (logs || [])
    .map(
      (l) =>
        `"${(l.activity || '').replace(/"/g, '""')}","${l.type}","${(l.description || '').replace(/"/g, '""')}","${l.user}","${l.timeLabel}","${l.status}","${l.device}"`
    )
    .join('\n');
  return header + rows;
}
