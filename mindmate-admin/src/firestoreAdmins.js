import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { db, auth } from './firebase';

const ADMINS_COL = 'admins';
const COUNSELORS_COL = 'counselors';
const MOOD_ALERTS_COL = 'moodAlerts';

const firebaseConfig = {
  apiKey: 'AIzaSyD4duQiF4IQDxLCBoi3IpRvYpxiSucWlCo',
  authDomain: 'mindmate-a8fd8.firebaseapp.com',
  projectId: 'mindmate-a8fd8',
  storageBucket: 'mindmate-a8fd8.firebasestorage.app',
  messagingSenderId: '313350279912',
  appId: '1:313350279912:web:2ce53a8b1004080d29ef5d',
};

export const ROLE_PERMISSIONS = {
  'Super Admin': {
    accessLevel: 'Full Access',
    tabs: [
      'Dashboard',
      'Appointments',
      'Student Chat',
      'MindSpace Management',
      'Users',
      'Counselors',
      'Sage Content Library',
      'Journal Entries',
      'Mood Insights',
      'Notifications',
      'Self-Assessments',
      'Student Wellness Monitoring',
      'Teacher Referrals',
      'NLP Alerts',
      'Student Case Profiles',
      'Automatic Risk Scoring',
      'Counselor Notes',
      'Mental Health Analytics',
      'Reports & Analytics',
      'Settings',
      'Admins & Counselors',
      'Activity Logs',
    ],
  },
  Admin: {
    accessLevel: 'Full Access',
    tabs: [
      'Dashboard',
      'Appointments',
      'Student Chat',
      'MindSpace Management',
      'Users',
      'Counselors',
      'Sage Content Library',
      'Journal Entries',
      'Mood Insights',
      'Notifications',
      'Self-Assessments',
      'Student Wellness Monitoring',
      'Teacher Referrals',
      'NLP Alerts',
      'Student Case Profiles',
      'Automatic Risk Scoring',
      'Counselor Notes',
      'Mental Health Analytics',
      'Reports & Analytics',
      'Settings',
      'Admins & Counselors',
      'Activity Logs',
    ],
  },
  Counselor: {
    accessLevel: 'Limited Access',
    tabs: ['Dashboard', 'Appointments', 'Users', 'Mood Insights', 'Notifications'],
  },
};

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face';

function formatLastActive(ts) {
  if (!ts) return 'Recently';
  try {
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    const ms = date.getTime();
    if (isNaN(ms)) return 'Recently';
    const diff = Date.now() - ms;
    if (diff < 3600000) return 'Just now';
    if (diff < 86400000) return 'Today';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (_) {
    return 'Recently';
  }
}

export function normalizeAdminAccount(raw, source = 'admins') {
  const d = raw || {};
  const role =
    d.role ||
    (source === 'counselors' ? 'Counselor' : d.accessRole || 'Admin');
  const isCounselor = role === 'Counselor';
  return {
    id: d.id,
    uid: d.uid || d.authUid || null,
    name: d.name || d.fullName || 'Unknown',
    email: d.email || '',
    role,
    roleColor:
      role === 'Super Admin'
        ? 'bg-green-100 text-green-700'
        : role === 'Counselor'
          ? 'bg-blue-100 text-blue-700'
          : 'bg-purple-100 text-purple-700',
    accessLevel:
      d.accessLevel ||
      ROLE_PERMISSIONS[role]?.accessLevel ||
      (isCounselor ? 'Limited Access' : 'Full Access'),
    status: d.status || 'Active',
    assignedStudents:
      d.assignedStudents ||
      (isCounselor ? (d.assignedStudentCount ?? 0) : 'All Students'),
    lastActive: d.lastActiveLabel || formatLastActive(d.lastActive || d.updatedAt),
    avatar: d.avatar || DEFAULT_AVATAR,
    permissions: d.permissions || ROLE_PERMISSIONS[role]?.tabs || [],
    source,
    specialty: d.specialty || null,
  };
}

export function normalizeMoodAlert(raw) {
  const d = raw || {};
  const priority = d.priority || (d.severity === 'critical' ? 'High' : 'Medium');
  return {
    id: d.id,
    studentName: d.studentName || d.student || 'Student',
    alertType: d.alertType || d.type || 'Mood Alert',
    message: d.message || d.description || '',
    priority,
    priorityColor:
      priority === 'High'
        ? 'bg-red-100 text-red-700'
        : priority === 'Low'
          ? 'bg-blue-100 text-blue-700'
          : 'bg-amber-100 text-amber-700',
    userId: d.userId || null,
    status: d.status || 'Open',
    recommendAppointment: d.recommendAppointment !== false,
    timestamp:
      typeof d.timestamp === 'number'
        ? d.timestamp
        : d.createdAt?.toMillis?.() || 0,
    timeLabel: d.timeLabel || formatLastActive(d.createdAt),
  };
}

export function mergeAdminAccounts(admins, counselors) {
  const adminRows = (admins || []).map((a) =>
    normalizeAdminAccount(a, 'admins')
  );
  const counselorRows = (counselors || []).map((c) =>
    normalizeAdminAccount({ ...c, role: 'Counselor' }, 'counselors')
  );
  const counselorIds = new Set(counselorRows.map((c) => c.uid).filter(Boolean));
  const dedupedAdmins = adminRows.filter((a) => !a.uid || !counselorIds.has(a.uid));
  return [...dedupedAdmins, ...counselorRows];
}

export function computeAdminsStats(accounts, moodAlerts, appointments) {
  const list = accounts || [];
  const alerts = moodAlerts || [];
  const appts = appointments || [];
  const totalAdmins = list.filter(
    (a) => a.role === 'Super Admin' || a.role === 'Admin'
  ).length;
  const activeCounselors = list.filter(
    (a) => a.role === 'Counselor' && a.status === 'Active'
  ).length;
  const studentsNeedingSupport = alerts.filter(
    (a) => a.status !== 'Resolved'
  ).length;
  const pendingAppts = appts.filter((a) => {
    const s = (a.status || '').toLowerCase();
    return s === 'pending' || s === 'upcoming';
  }).length;

  return {
    totalAdmins,
    activeCounselors,
    studentsNeedingSupport,
    pendingAppts,
  };
}

export function subscribeAdmins(onData, onError) {
  try {
    return onSnapshot(
      collection(db, ADMINS_COL),
      (snap) => {
        const rows = (snap?.docs || []).map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        onData(rows);
      },
      (err) => {
        console.error('admins listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}

export function subscribeMoodAlerts(onData, onError) {
  try {
    return onSnapshot(
      collection(db, MOOD_ALERTS_COL),
      (snap) => {
        const rows = (snap?.docs || [])
          .map((d) => normalizeMoodAlert({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        onData(rows);
      },
      (err) => {
        console.error('moodAlerts listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    onError?.(err);
    return () => {};
  }
}

export async function createAuthUserAccount(email, password) {
  const secondary = initializeApp(firebaseConfig, `Secondary_${Date.now()}`);
  const secondaryAuth = getAuth(secondary);
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    return cred.user;
  } finally {
    await deleteApp(secondary);
  }
}

export async function createAdminAccount({ name, email, password, role = 'Admin' }) {
  const user = await createAuthUserAccount(email, password);
  const ref = await addDoc(collection(db, ADMINS_COL), {
    uid: user.uid,
    name,
    email,
    role: role === 'Super Admin' ? 'Super Admin' : 'Admin',
    accessLevel: 'Full Access',
    status: 'Active',
    assignedStudents: 'All Students',
    permissions: ROLE_PERMISSIONS[role]?.tabs || ROLE_PERMISSIONS.Admin.tabs,
    avatar: DEFAULT_AVATAR,
    createdAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });
  return { id: ref.id, uid: user.uid };
}

export async function createCounselorAccount({
  name,
  email,
  password,
  specialty = 'Guidance Counselor',
  phone = '',
}) {
  const user = await createAuthUserAccount(email, password);
  const ref = await addDoc(collection(db, COUNSELORS_COL), {
    uid: user.uid,
    authUid: user.uid,
    name,
    email,
    phone,
    specialty,
    role: 'Counselor',
    accountType: 'counselor',
    accessLevel: 'Limited Access',
    status: 'Active',
    availability: 'Available',
    assignedStudents: 0,
    assignedStudentIds: [],
    permissions: ROLE_PERMISSIONS.Counselor.tabs,
    sessions: 0,
    rating: 5,
    experience: '1',
    avatar: 'https://images.unsplash.com/photo-1579684389782-64d84b5e902a?w=80&h=80&fit=crop&crop=face',
    bio: 'MindMate counselor account.',
    weeklySchedule: { Monday: true, Tuesday: true, Wednesday: true, Thursday: true, Friday: true },
    timeSlots: ['09:00 AM', '11:00 AM', '02:00 PM'],
    createdAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });
  return { id: ref.id, uid: user.uid };
}

export async function updateAccountStatus(collectionName, id, status) {
  await updateDoc(doc(db, collectionName, id), {
    status,
    updatedAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });
}

export async function resolveMoodAlert(id) {
  await updateDoc(doc(db, MOOD_ALERTS_COL, id), {
    status: 'Resolved',
    resolvedAt: serverTimestamp(),
  });
}

export async function findRoleForUid(uid) {
  if (!uid) return 'Super Admin';
  try {
    const adminSnap = await getDocs(
      query(collection(db, ADMINS_COL), where('uid', '==', uid))
    );
    if (!adminSnap.empty) {
      return adminSnap.docs[0].data().role || 'Admin';
    }
    const cSnap = await getDocs(
      query(collection(db, COUNSELORS_COL), where('uid', '==', uid))
    );
    if (!cSnap.empty) return 'Counselor';
    const cSnap2 = await getDocs(
      query(collection(db, COUNSELORS_COL), where('authUid', '==', uid))
    );
    if (!cSnap2.empty) return 'Counselor';
  } catch (err) {
    console.error('findRoleForUid failed:', err);
  }
  return 'Super Admin';
}

export function canAccessTab(role, tabName) {
  const perms = ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS['Super Admin'];
  return perms.tabs.includes(tabName);
}

export { auth };
