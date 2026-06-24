/**
 * firestoreService.js  Single source of truth for MindMate Admin Panel.
 *
 * All modules connect through this service using Firestore real-time listeners.
 * studentId is the universal primary relationship key across every collection.
 *
 * Collections:
 *   students                master student records (synced from mobile app)
 *   users                   all user accounts (students + counselors)
 *   counselors              counselor profiles
 *   appointments            appointment bookings (linked to students + counselors)
 *   student_wellness        wellness profiles & risk scores
 *   moodLogs                daily mood check-ins
 *   nlp_alerts              NLP-detected risk alerts (linked to students)
 *   teacher_referrals       teacher referral submissions (linked to students)
 *   counselorNotes          clinical notes (linked to students)
 *   student_case_profiles   case management (linked to students)
 *   self_assessments        self-assessment results (linked to students)
 *   risk_scores             automatic risk scoring (linked to students)
 *   notifications           admin notifications (auto-generated from all modules)
 *   activityLogs            audit trail
 *   videos                  video library
 *   journalEntries          student journal entries (linked to students)
 */

import {
  collection, onSnapshot, query, orderBy, where, limit,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc,
  collectionGroup,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  computeRiskScore, getRiskLevel, getWellnessStatus,
  RISK_LEVEL_STYLES, WELLNESS_STATUS_STYLES,
  fmtDate, fmtDatetime,
} from './firestoreMaster';
import { getDepartmentLabel } from './departmentOptions';

//  Re-exports 

export {
  computeRiskScore, getRiskLevel, getWellnessStatus,
  RISK_LEVEL_STYLES, WELLNESS_STATUS_STYLES,
  fmtDate, fmtDatetime,
};

//  Internal helpers 

const FIRESTORE_STATUS_MAP = {
  upcoming: 'Pending', pending: 'Pending', approved: 'Approved',
  scheduled: 'Scheduled', ongoing: 'Ongoing', completed: 'Completed',
  cancelled: 'Cancelled', canceled: 'Cancelled', rescheduled: 'Rescheduled',
};
const ADMIN_STATUS_MAP = {
  Pending: 'pending', Approved: 'approved', Scheduled: 'scheduled',
  Ongoing: 'ongoing', Completed: 'completed', Cancelled: 'cancelled',
  Rescheduled: 'rescheduled',
};

export const mapApptStatusFromFS = (s) =>
  FIRESTORE_STATUS_MAP[String(s || '').toLowerCase()] || (s ? String(s) : 'Pending');
export const mapApptStatusToFS = (s) =>
  ADMIN_STATUS_MAP[s] || String(s || 'pending').toLowerCase();

function avatarFor(name) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'User')}&background=16A34A&color=fff&size=80`;
}

function safeSnapshot(ref, onData, onError) {
  try {
    return onSnapshot(ref,
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error(err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Students 

export function subscribeStudents(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'students'), orderBy('fullName')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), studentId: d.id }))),
      err => { console.error('students:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Users 

function normalizeUser(raw) {
  const d = raw || {};
  const name = d.name || d.fullName || 'Unknown User';
  return {
    id: d.id,
    studentId: d.studentId || d.id,
    name,
    email: d.email || '',
    role: d.role || 'Student',
    department: getDepartmentLabel(d),
    course: getDepartmentLabel(d),
    yearLevel: d.yearLevel || '',
    status: d.status || 'Active',
    dateRegistered: d.dateRegistered || fmtDatetime(d.createdAt),
    phone: d.phone || '',
    avatar: d.avatar || d.profileImage || avatarFor(name),
    moodStatus: d.moodStatus || '',
    journalEntriesCount: Number(d.journalEntriesCount) || 0,
    createdAt: d.createdAt,
  };
}

export function subscribeUsers(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'users'),
      snap => onData(snap.docs.map(d => normalizeUser({ id: d.id, ...d.data() }))),
      err => { console.error('users:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Counselors 

function normalizeCounselor(raw) {
  const d = raw || {};
  const name = d.name || d.fullName || d.displayName || d.counselorName || d.assignedCounselor || 'Unknown Counselor';
  const department = getDepartmentLabel(d, d.department || d.course || d.program || 'Guidance & Counseling');
  const availabilitySchedule = normalizeAvailabilitySchedule(d.availabilitySchedule, d.weeklySchedule, d.timeSlots);
  return {
    id: d.id,
    uid: d.uid || d.userId || d.id,
    name,
    specialty: d.specialty || d.specialization || d.counselorRole || d.roleTitle || 'Guidance Counselor',
    department,
    course: department,
    email: d.email || d.counselorEmail || '',
    phone: d.phone || '',
    experience: Number(d.experience) || 0,
    bio: d.bio || '',
    sessions: Number(d.sessions || d.totalSessions) || 0,
    completedSessions: Number(d.completedSessions || d.completedCount) || 0,
    ratingCount: Number(d.ratingCount || d.feedbackCount) || 0,
    rating: Number(d.rating || d.averageRating) || 0,
    nextAppointment: d.nextAppointment || null,
    availability: normalizeAvailability(d.availability || d.availabilityStatus || 'Offline'),
    avatar: d.avatar || d.profileImage || avatarFor(name),
    availabilitySchedule,
    weeklySchedule: availabilityScheduleToWeeklySchedule(availabilitySchedule),
    timeSlots: availabilityScheduleToSlotLabels(availabilitySchedule),
    status: d.status || 'Active',
  };
}

const AVAILABILITY_DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function normalizeSlot(slot) {
  if (typeof slot === 'string') return { start: slot, end: '' };
  return { start: slot?.start || '', end: slot?.end || '' };
}

function normalizeAvailabilitySchedule(schedule, weeklySchedule, timeSlots) {
  const next = Object.fromEntries(AVAILABILITY_DAYS.map(day => [day, []]));
  if (schedule && typeof schedule === 'object') {
    AVAILABILITY_DAYS.forEach((day) => {
      next[day] = Array.isArray(schedule[day])
        ? schedule[day].map(normalizeSlot).filter(slot => slot.start || slot.end)
        : [];
    });
    return next;
  }
  if (weeklySchedule && typeof weeklySchedule === 'object') {
    AVAILABILITY_DAYS.forEach((day) => {
      const titleDay = day.charAt(0).toUpperCase() + day.slice(1);
      if (weeklySchedule[day] || weeklySchedule[titleDay]) {
        next[day] = Array.isArray(timeSlots)
          ? timeSlots.map(normalizeSlot).filter(slot => slot.start || slot.end)
          : [];
      }
    });
  }
  return next;
}

function availabilityScheduleToWeeklySchedule(schedule) {
  return Object.fromEntries(AVAILABILITY_DAYS.map((day) => [
    day.charAt(0).toUpperCase() + day.slice(1),
    Array.isArray(schedule?.[day]) && schedule[day].length > 0,
  ]));
}

function availabilityScheduleToSlotLabels(schedule) {
  return AVAILABILITY_DAYS.flatMap((day) =>
    (schedule?.[day] || []).map((slot) => [slot.start, slot.end].filter(Boolean).join(' - '))
  ).filter(Boolean);
}

const LEGACY_APP_COUNSELORS = [
  {
    id: 'c1',
    name: 'Dan Casimero',
    fullName: 'Dan Casimero',
    displayName: 'Dan Casimero',
    specialty: 'Academic Advisor',
    specialization: 'Academic Advisor',
    counselorRole: 'Academic Advisor',
    availability: 'Offline',
    status: 'Available',
    rating: 4.9,
    nextAvailable: 'Next: Today 3PM',
    nextAppointment: 'Next: Today 3PM',
    avatar: 'https://randomuser.me/api/portraits/men/32.jpg',
    profileImage: 'https://randomuser.me/api/portraits/men/32.jpg',
    email: '',
    department: 'Guidance Office',
    course: 'Guidance Office',
    seedSource: 'student_app_legacy',
  },
  {
    id: 'c2',
    name: 'JAY LEANDRO A. BORELA',
    fullName: 'JAY LEANDRO A. BORELA',
    displayName: 'JAY LEANDRO A. BORELA',
    specialty: 'Academic Advisor',
    specialization: 'Academic Advisor',
    counselorRole: 'Academic Advisor',
    availability: 'Offline',
    status: 'Busy',
    rating: 4.8,
    nextAvailable: 'Next: Tomorrow 10AM',
    nextAppointment: 'Next: Tomorrow 10AM',
    avatar: 'https://randomuser.me/api/portraits/men/44.jpg',
    profileImage: 'https://randomuser.me/api/portraits/men/44.jpg',
    email: '',
    department: 'Guidance Office',
    course: 'Guidance Office',
    seedSource: 'student_app_legacy',
  },
];

async function seedLegacyAppCounselors() {
  await Promise.all(
    LEGACY_APP_COUNSELORS.map((counselor) => setDoc(
      doc(db, 'counselors', counselor.id),
      {
        ...counselor,
        uid: counselor.id,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    )),
  );
}

function normalizeAvailability(value) {
  const key = String(value || '').toLowerCase();
  if (key.includes('busy') || key.includes('session') || key.includes('ongoing')) return 'Busy';
  if (key.includes('offline') || key.includes('inactive') || key.includes('away')) return 'Offline';
  return 'Available';
}

export function subscribeCounselors(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'counselors'),
      snap => {
        if (snap.empty) {
          onData([]);
          seedLegacyAppCounselors().catch((err) => {
            console.error('legacy counselor seed:', err);
            onError?.(err);
          });
          return;
        }
        onData(
          snap.docs
            .map(d => normalizeCounselor({ id: d.id, ...d.data() }))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      },
      err => { console.error('counselors:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function updateCounselor(id, data) {
  const payload = {
    ...data,
    updatedAt: serverTimestamp(),
  };
  if (Object.prototype.hasOwnProperty.call(data, 'availabilitySchedule')) {
    const availabilitySchedule = normalizeAvailabilitySchedule(data.availabilitySchedule);
    payload.availabilitySchedule = availabilitySchedule;
    payload.weeklySchedule = availabilityScheduleToWeeklySchedule(availabilitySchedule);
    payload.timeSlots = availabilityScheduleToSlotLabels(availabilitySchedule);
  }
  await setDoc(doc(db, 'counselors', id), payload, { merge: true });
}

export async function createCounselor(data) {
  const name = data.name || data.fullName || data.displayName || 'New Counselor';
  const specialty = data.specialty || data.specialization || 'Guidance Counselor';
  const availabilitySchedule = normalizeAvailabilitySchedule(data.availabilitySchedule);
  return addDoc(collection(db, 'counselors'), {
    ...data,
    name,
    fullName: data.fullName || name,
    displayName: data.displayName || name,
    specialty,
    specialization: data.specialization || specialty,
    availabilitySchedule,
    weeklySchedule: availabilityScheduleToWeeklySchedule(availabilitySchedule),
    timeSlots: availabilityScheduleToSlotLabels(availabilitySchedule),
    sessions: 0,
    rating: 5.0,
    availability: data.availability || 'Offline',
    status: data.status || 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCounselor(id) {
  await deleteDoc(doc(db, 'counselors', id));
}

//  Appointments 

function normalizeAppointment(raw) {
  const d = raw || {};
  const studentName = d.user || d.studentName || d.fullName || d.name || 'Unknown Student';
  const appointmentType = d.appointmentType || d.type || d.category || d.sessionType || 'Counseling';
  const counselorName = d.counselorName || d.counselor || d.assignedCounselor || 'Guidance Office';
  const counselorSpecialty = d.counselorSpecialty || d.specialty || d.counselorRole || 'Guidance Counselor';
  return {
    id: d.id,
    studentId: d.studentId || d.userId || '',
    userId: d.userId || '',
    user: studentName,
    studentName,
    email: d.email || '',
    studentEmail: d.studentEmail || d.email || '',
    department: getDepartmentLabel(d, ''),
    course: getDepartmentLabel(d, ''),
    yearLevel: d.yearLevel || '',
    avatar: d.avatar || d.profileImage || avatarFor(studentName),
    type: appointmentType,
    appointmentType,
    counselor: counselorName,
    counselorName,
    counselorId: d.counselorId || '',
    counselorEmail: d.counselorEmail || '',
    counselorSpecialty,
    counselorRole: d.counselorRole || counselorSpecialty,
    date: d.date || '',
    time: d.time || '',
    status: mapApptStatusFromFS(d.status),
    reason: d.reason || '',
    notes: d.notes || '',
    createdAt: d.createdAt,
    riskLevel: d.riskLevel || null,
    riskScore: d.riskScore || null,
  };
}

export function subscribeAppointments(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'appointments'),
      snap => onData(snap.docs.map(d => normalizeAppointment({ id: d.id, ...d.data() }))),
      err => { console.error('appointments:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function updateAppointmentStatus(id, adminStatus, extra = {}) {
  await updateDoc(doc(db, 'appointments', id), {
    status: mapApptStatusToFS(adminStatus), ...extra, updatedAt: serverTimestamp(),
  });
}

export async function patchAppointment(id, data) {
  const payload = { ...data, updatedAt: serverTimestamp() };
  if (data.status) payload.status = mapApptStatusToFS(data.status);
  await updateDoc(doc(db, 'appointments', id), payload);
}

//  Student Wellness 

export function subscribeStudentWellness(onData, onError) {
  return safeSnapshot(collection(db, 'student_wellness'), onData, onError);
}

export function subscribeStudentWellnessById(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'student_wellness'), where('studentId', '==', studentId)),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))[0] || null),
      err => { onData(null); onError?.(err); }
    );
  } catch (err) { onData(null); onError?.(err); return () => {}; }
}

//  Mood Logs 

function toMillis(value) {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.toDate === 'function') return value.toDate().getTime();
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatEntryDate(value, fallback = '') {
  const millis = toMillis(value || fallback);
  if (!millis) return fallback || '';
  return new Date(millis).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function normalizeMoodName(value) {
  const text = String(value || 'Neutral').trim();
  if (!text) return 'Neutral';
  const normalized = text.toLowerCase();
  const moodMap = {
    happy: 'Happy',
    good: 'Good',
    neutral: 'Neutral',
    sad: 'Sad',
    anxious: 'Anxious',
    anxiety: 'Anxious',
    stressed: 'Stressed',
    stress: 'Stressed',
  };
  return moodMap[normalized] || text.charAt(0).toUpperCase() + text.slice(1);
}

function normalizeMoodLog(raw) {
  const d = raw || {};
  const mood = normalizeMoodName(d.mood || d.moodType || d.averageMood || d.label || d.status || 'Neutral');
  return {
    ...d,
    studentId: d.studentId || d.userId || '',
    userId: d.userId || d.studentId || '',
    studentName: d.studentName || d.userName || d.name || 'Unknown Student',
    mood,
    moodType: d.moodType || mood,
    createdAt: d.createdAt || d.date || d.timestamp || null,
    _sortMillis: toMillis(d.createdAt || d.date || d.timestamp),
  };
}

function normalizeJournalEntry(raw) {
  const d = raw || {};
  const name = d.studentName || d.userName || d.user || d.name || (d.isAnonymous ? 'Anonymous' : 'Unknown Student');
  const content = d.content || d.text || d.entry || d.journalText || d.body || d.message || '';
  const createdAt = d.createdAt || d.date || d.timestamp || d.updatedAt || null;
  return {
    ...d,
    studentId: d.studentId || d.userId || '',
    userId: d.userId || d.studentId || '',
    user: name,
    userName: name,
    studentName: name,
    content,
    text: d.text || content,
    date: d.date || formatEntryDate(createdAt),
    avatar: d.avatar || d.profileImage || `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'A')}&background=16A34A&color=fff&size=80`,
    createdAt,
    _sortMillis: toMillis(createdAt),
  };
}

function subscribeMergedCollections(configs, onData, onError, normalize = (x) => x) {
  const state = {};
  const emit = () => {
    const merged = Object.values(state)
      .flat()
      .reduce((map, item) => {
        const key = item.id || `${item._source}-${map.size}`;
        map.set(key, item);
        return map;
      }, new Map());

    onData(Array.from(merged.values()).sort((a, b) => {
      const left = b._sortMillis || toMillis(b.createdAt || b.date);
      const right = a._sortMillis || toMillis(a.createdAt || a.date);
      return left - right;
    }));
  };

  const unsubs = configs.map(({ collectionName, source, max }) => {
    try {
      return onSnapshot(
        collection(db, collectionName),
        snap => {
          state[collectionName] = snap.docs
            .map(d => normalize({ id: d.id, _source: source || collectionName, ...d.data() }))
            .sort((a, b) => (b._sortMillis || toMillis(b.createdAt || b.date)) - (a._sortMillis || toMillis(a.createdAt || a.date)))
            .slice(0, max || 100);
          emit();
        },
        err => {
          console.error(`${collectionName}:`, err);
          state[collectionName] = [];
          emit();
          onError?.(err);
        }
      );
    } catch (err) {
      console.error(`${collectionName}:`, err);
      state[collectionName] = [];
      emit();
      onError?.(err);
      return () => {};
    }
  });

  return () => unsubs.forEach(unsub => {
    try { unsub?.(); } catch {}
  });
}

export function subscribeMoodLogs(onData, onError) {
  try {
    return subscribeMergedCollections(
      [
        { collectionName: 'moodLogs', source: 'moodLogs', max: 500 },
        { collectionName: 'moodInsights', source: 'moodInsights', max: 500 },
      ],
      onData,
      onError,
      normalizeMoodLog
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentMoodLogs(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'moodLogs'), where('userId', '==', studentId), orderBy('createdAt', 'desc'), limit(30)),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  NLP Alerts 

export function subscribeNLPAlerts(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'nlp_alerts'), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('nlp_alerts:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function updateNLPAlertStatus(id, status) {
  await updateDoc(doc(db, 'nlp_alerts', id), { status, updatedAt: serverTimestamp() });
}

//  Teacher Referrals 

export function subscribeTeacherReferrals(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'teacher_referrals'), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('teacher_referrals:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentReferrals(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'teacher_referrals'), where('studentId', '==', studentId), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Counselor Notes 

export function subscribeCounselorNotes(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'counselorNotes'), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('counselorNotes:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentNotes(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'counselorNotes'), where('studentId', '==', studentId), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function addCounselorNote(studentId, noteText, authorName) {
  return addDoc(collection(db, 'counselorNotes'), {
    studentId, note: noteText,
    authorName: authorName ?? 'Counselor Admin',
    createdAt: serverTimestamp(),
  });
}

export async function updateCounselorNote(noteId, noteText) {
  return updateDoc(doc(db, 'counselorNotes', noteId), {
    note: noteText, updatedAt: serverTimestamp(),
  });
}

//  Risk Scores 

export function subscribeRiskScores(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'risk_scores'), orderBy('updatedAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('risk_scores:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function updateRiskScore(id, data) {
  await updateDoc(doc(db, 'risk_scores', id), { ...data, updatedAt: serverTimestamp() });
}

//  Student Case Profiles 

export function subscribeStudentCaseProfiles(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'student_case_profiles'), orderBy('updatedAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('student_case_profiles:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function updateCaseStatus(id, status) {
  await updateDoc(doc(db, 'student_case_profiles', id), {
    caseStatus: status, updatedAt: serverTimestamp(),
  });
}

//  Self Assessments 

export function subscribeSelfAssessments(onData, onError) {
  return safeSnapshot(collection(db, 'self_assessments'), onData, onError);
}

export function subscribeStudentAssessments(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'self_assessments'), where('studentId', '==', studentId), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Activity Logs 

export function subscribeActivityLogs(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'activityLogs'), orderBy('createdAt', 'desc'), limit(100)),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.error('activityLogs:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Videos 

export function subscribeVideos(onData, onError) {
  return safeSnapshot(collection(db, 'videos'), onData, onError);
}

//  Journal Entries 

export function subscribeJournalEntries(onData, onError) {
  try {
    return subscribeMergedCollections(
      [
        { collectionName: 'journalEntries', source: 'journalEntries', max: 50 },
        { collectionName: 'journal_entries', source: 'journal_entries', max: 50 },
      ],
      (entries) => onData(entries.slice(0, 50)),
      onError,
      normalizeJournalEntry
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentJournals(studentId, onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'journalEntries'), where('userId', '==', studentId), orderBy('createdAt', 'desc'), limit(10)),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Notifications 

const NOTIF_TYPE_COLORS = {
  Appointment:  'bg-green-100 text-green-600',
  User:         'bg-amber-100 text-amber-600',
  'Mood Alert': 'bg-purple-100 text-purple-600',
  Counselor:    'bg-blue-100 text-blue-600',
  Referral:     'bg-orange-100 text-orange-600',
  'NLP Alert':  'bg-red-100 text-red-600',
  System:       'bg-slate-100 text-slate-600',
  Reminder:     'bg-blue-100 text-blue-600',
};

function normalizeNotifType(raw) {
  const t = (raw || 'system').toLowerCase();
  if (['book', 'approve', 'cancel', 'appointment'].includes(t)) return 'Appointment';
  if (t === 'user') return 'User';
  if (t === 'mood' || t === 'mood alert') return 'Mood Alert';
  if (t === 'counselor') return 'Counselor';
  if (t === 'referral') return 'Referral';
  if (t === 'nlp' || t === 'nlp alert') return 'NLP Alert';
  if (t === 'reminder') return 'Reminder';
  return 'System';
}

function relativeTime(ts) {
  if (!ts) return 'Just now';
  try {
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    const diff = Date.now() - d.getTime();
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} hr ago`;
    return `${Math.floor(diff / 86400000)} day${diff >= 172800000 ? 's' : ''} ago`;
  } catch { return 'Just now'; }
}

function normalizeNotification(raw) {
  const d = raw || {};
  const ts = d.createdAt ?? d.timestamp ?? d.date ?? d.timeCreated ?? d.updatedAt;
  const type = normalizeNotifType(d.type || d.category || d.kind || d.alertType);
  const ms = typeof d.timestamp === 'number'
    ? d.timestamp
    : ts ? (typeof ts?.toMillis === 'function' ? ts.toMillis() : new Date(ts).getTime()) : 0;
  const isRead = d.read === true || d.status === 'Read';
  const text =
    d.message ||
    d.text ||
    d.description ||
    d.alertMessage ||
    d.reason ||
    d.summary ||
    d.title ||
    '';
  return {
    id: d.id,
    path: d.path || d.refPath || null,
    sourceCollection: d.sourceCollection || 'notifications',
    title: d.title || (type === 'NLP Alert' ? 'NLP Alert' : 'System Notification'),
    message: text,
    text,
    type,
    priority: d.priority || 'Medium',
    read: isRead,
    status: isRead ? 'Read' : 'Unread',
    userId: d.userId || null,
    studentId: d.studentId || null,
    color: d.color || NOTIF_TYPE_COLORS[type] || NOTIF_TYPE_COLORS.System,
    timestamp: ms,
    timeLabel: d.time || relativeTime(ts),
    time: d.time || relativeTime(ts),
    createdAt: ts,
    audience: d.audience || 'admin',
  };
}

export function subscribeAdminNotifications(onData, onError) {
  const rootCollections = ['notifications', 'counselor_notifications', 'teacher_notifications', 'nlp_alerts'];
  const state = new Map();
  const emit = () => {
    const list = Array.from(state.values())
      .filter(n => n.audience !== 'user')
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    onData(list);
  };

  try {
    const unsubs = rootCollections.map((collectionName) =>
      onSnapshot(
        collection(db, collectionName),
        snap => {
          snap.docChanges().forEach((change) => {
            const key = `${collectionName}/${change.doc.id}`;
            if (change.type === 'removed') {
              state.delete(key);
              return;
            }
            state.set(
              key,
              normalizeNotification({
                id: change.doc.id,
                path: change.doc.ref.path,
                sourceCollection: collectionName,
                ...change.doc.data(),
              })
            );
          });
          emit();
        },
        err => { console.error(`${collectionName} notifications:`, err); onError?.(err); }
      )
    );

    unsubs.push(
      onSnapshot(
        collectionGroup(db, 'items'),
        snap => {
          snap.docChanges().forEach((change) => {
            const key = change.doc.ref.path;
            if (!key.startsWith('user_notifications/')) return;
            if (change.type === 'removed') {
              state.delete(key);
              return;
            }
            state.set(
              key,
              normalizeNotification({
                id: change.doc.id,
                path: change.doc.ref.path,
                sourceCollection: 'user_notifications',
                audience: 'admin',
                ...change.doc.data(),
              })
            );
          });
          emit();
        },
        err => { console.error('user notification items:', err); onError?.(err); }
      )
    );

    return () => unsubs.forEach((unsub) => unsub?.());
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export async function createNotification(data) {
  const type = normalizeNotifType(data.type);
  return addDoc(collection(db, 'notifications'), {
    title: data.title || 'System Notification',
    message: data.message || data.text || '',
    text: data.message || data.text || '',
    type: data.type || 'System',
    priority: data.priority || 'Medium',
    read: false,
    status: 'Unread',
    userId: data.userId || null,
    studentId: data.studentId || null,
    audience: data.audience || 'admin',
    color: data.color || NOTIF_TYPE_COLORS[type] || NOTIF_TYPE_COLORS.System,
    timestamp: Date.now(),
    createdAt: serverTimestamp(),
  });
}

export async function markNotificationRead(id) {
  const ref = String(id || '').includes('/') ? doc(db, id) : doc(db, 'notifications', id);
  await updateDoc(ref, { read: true, status: 'Read', readAt: serverTimestamp() });
}

export async function markAllNotificationsRead(ids) {
  await Promise.all(ids.map(id => markNotificationRead(id)));
}

export async function deleteNotification(id) {
  await deleteDoc(doc(db, 'notifications', id));
}

export async function deleteNotifications(ids) {
  await Promise.all(ids.map(id => deleteNotification(id)));
}

//  Cross-module: Appointments + Student Wellness join 
// Enriches appointment records with student wellness data using studentId.

export function joinAppointmentsWithWellness(appointments, wellnessRecords) {
  const map = Object.fromEntries(wellnessRecords.map(w => [w.studentId, w]));
  return appointments.map(appt => {
    const w = map[appt.studentId] || map[appt.userId];
    if (!w) return appt;
    return {
      ...appt,
      riskLevel: w.riskLevel,
      riskScore: w.overallRiskScore,
      wellnessStatus: w.wellnessStatus,
    };
  });
}

//  Cross-module: Users + Wellness + Risk Scores join 
// Enriches user records with wellness and risk data using studentId.

export function joinUsersWithWellness(users, wellnessRecords, riskScores) {
  const wMap = Object.fromEntries(wellnessRecords.map(w => [w.studentId, w]));
  const rMap = Object.fromEntries((riskScores || []).map(r => [r.studentId, r]));
  return users.map(user => {
    const sid = user.studentId || user.id;
    const w = wMap[sid];
    const r = rMap[sid];
    return {
      ...user,
      riskLevel: w?.riskLevel || r?.riskLevel || '',
      riskScore: w?.overallRiskScore ?? r?.finalRiskScore ?? null,
      wellnessStatus: w?.wellnessStatus || '',
      moodRaw: w?.moodRaw ?? null,
    };
  });
}

//  Dashboard Aggregation 
// Computes all dashboard stats from live Firestore collections.
// Called in App.jsx whenever any subscribed collection updates.

export function computeDashboardStats({ users = [], appointments = [], moodLogs = [], journalEntries = [] }) {
  const totalUsers = users.length;
  const totalAppts = appointments.length;
  const pendingStatuses = new Set(['Pending', 'Scheduled', 'Ongoing']);
  const pending = appointments.filter(a => pendingStatuses.has(a.status)).length;
  const completed = appointments.filter(a => a.status === 'Completed').length;
  const today = new Date();
  const journalCount = journalEntries.filter((entry) => {
    const millis = toMillis(entry.createdAt || entry.date || entry.timestamp);
    if (!millis) return false;
    const date = new Date(millis);
    return date.getFullYear() === today.getFullYear()
      && date.getMonth() === today.getMonth()
      && date.getDate() === today.getDate();
  }).length;

  const moodMap = {};
  moodLogs.forEach(log => {
    const uid = log.userId || log.studentId;
    if (!uid) return;
    const existing = moodMap[uid];
    const ts = typeof log.createdAt?.toMillis === 'function'
      ? log.createdAt.toMillis()
      : new Date(log.createdAt || 0).getTime();
    if (!existing || ts > (existing._ts || 0)) moodMap[uid] = { ...log, _ts: ts };
  });
  const recentMoods = Object.values(moodMap);
  const MOOD_SCORES = { Happy: 5, Good: 4, Neutral: 3, Sad: 2, Anxious: 1, Stressed: 1 };
  const avg = recentMoods.length
    ? recentMoods.reduce((s, m) => s + (MOOD_SCORES[normalizeMoodName(m.mood || m.moodType)] || 3), 0) / recentMoods.length
    : 3;
  const moodLabel = avg >= 4.5 ? 'Very Good' : avg >= 3.5 ? 'Good' : avg >= 2.5 ? 'Neutral' : avg >= 1.5 ? 'Low' : 'Poor';

  return [
    { title: 'Total Users',            value: String(totalUsers),  trend: '', isPositive: true,  time: 'registered users',  color: 'bg-green-100 text-green-600'   },
    { title: 'Total Appointments',     value: String(totalAppts),  trend: '', isPositive: true,  time: 'all time',          color: 'bg-emerald-100 text-emerald-600' },
    { title: 'Pending Appointments',   value: String(pending),     trend: '', isPositive: false, time: 'awaiting action',   color: 'bg-amber-100 text-amber-600'   },
    { title: 'Completed Sessions',     value: String(completed),   trend: '', isPositive: true,  time: 'all time',          color: 'bg-teal-100 text-teal-600'     },
    { title: 'Daily Journal Entries',  value: String(journalCount),trend: '', isPositive: true,  time: 'today',             color: 'bg-purple-100 text-purple-600' },
    { title: 'Average Mood',           value: moodLabel,           trend: '', isPositive: avg >= 3, time: 'from mood logs', color: 'bg-blue-100 text-blue-600'    },
  ];
}

//  Chart Data 

export function computeAppointmentChartData(appointments) {
  const last30 = Date.now() - 30 * 86400000;
  const dayMap = {};
  appointments.forEach(a => {
    let d = typeof a.createdAt?.toDate === 'function' ? a.createdAt.toDate() : new Date(a.date || a.createdAt || 0);
    if (isNaN(d.getTime()) || d.getTime() < last30) return;
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dayMap[label] = (dayMap[label] || 0) + 1;
  });
  const result = Object.entries(dayMap)
    .map(([name, appointments]) => ({ name, appointments }))
    .sort((a, b) => new Date(a.name) - new Date(b.name))
    .slice(-7);
  return result.length ? result : [{ name: 'No data', appointments: 0 }];
}

export function computeMoodChartData(moodLogs) {
  const counts = {};
  moodLogs.forEach(log => {
    const mood = normalizeMoodName(log.mood || log.moodType || 'Neutral');
    counts[mood] = (counts[mood] || 0) + 1;
  });
  const total = Object.values(counts).reduce((s, v) => s + v, 0) || 1;
  const COLORS = {
    Happy: '#16a34a', Good: '#4ade80', Neutral: '#eab308',
    Sad: '#3b82f6', Anxious: '#f43f5e', Stressed: '#f97316',
  };
  const result = Object.entries(counts).map(([name, count]) => ({
    name, value: Math.round((count / total) * 100), count,
    color: COLORS[name] || '#94a3b8',
  }));
  return result.length ? result : [{ name: 'Neutral', value: 0, count: 0, color: '#eab308' }];
}

export function computeAppointmentTypeData(appointments) {
  const counts = {};
  appointments.forEach(a => {
    const type = a.type || 'Counseling';
    counts[type] = (counts[type] || 0) + 1;
  });
  const total = Object.values(counts).reduce((s, v) => s + v, 0) || 1;
  const COLORS = ['#16a34a', '#eab308', '#3b82f6', '#f43f5e', '#94a3b8'];
  const result = Object.entries(counts).map(([name, count], i) => ({
    name, value: Math.round((count / total) * 100), count,
    color: COLORS[i % COLORS.length],
  }));
  return result.length ? result : [{ name: 'No data', value: 0, count: 0, color: '#94a3b8' }];
}

//  Student record resolver 
// Joins module records (any array with studentId) to a student map.
// studentMap: { [studentId]: { fullName, studentNumber, profilePicture, ... } }

export function resolveStudentRecords(items, studentMap, idField = 'studentId') {
  return items.map(item => {
    const s = studentMap[item[idField]];
    if (!s) return item;
    return {
      ...item,
      studentName:   s.fullName   || item.studentName,
      studentNumber: s.studentNumber || item.studentNumber,
      profilePhoto:  s.profilePicture || item.profilePhoto,
      department:    s.department || item.department || s.course || item.course || item.program,
      course:        s.department || item.department || s.course || item.course || item.program,
      courseAbbr:    s.courseAbbr || item.courseAbbr,
      yearLevel:     s.yearLevel  || item.yearLevel,
      email:         s.email      || item.email,
    };
  });
}
