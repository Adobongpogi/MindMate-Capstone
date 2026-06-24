import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { getDepartmentLabel } from './departmentOptions';

const APPOINTMENTS_COLLECTION = 'appointments';
const USERS_COLLECTION = 'users';

const ADMIN_TO_FIRESTORE_STATUS = {
  Pending: 'pending',
  Approved: 'approved',
  Scheduled: 'scheduled',
  Ongoing: 'ongoing',
  Completed: 'completed',
  Cancelled: 'cancelled',
  Rescheduled: 'rescheduled',
};

const FIRESTORE_TO_ADMIN_STATUS = {
  upcoming: 'Pending',
  pending: 'Pending',
  approved: 'Approved',
  scheduled: 'Scheduled',
  ongoing: 'Ongoing',
  completed: 'Completed',
  cancelled: 'Cancelled',
  canceled: 'Cancelled',
  rescheduled: 'Rescheduled',
};

export function mapStatusToFirestore(adminStatus) {
  if (!adminStatus) return 'pending';
  return ADMIN_TO_FIRESTORE_STATUS[adminStatus] || String(adminStatus).toLowerCase();
}

export function mapStatusFromFirestore(firestoreStatus) {
  if (!firestoreStatus) return 'Pending';
  const key = String(firestoreStatus).toLowerCase();
  return FIRESTORE_TO_ADMIN_STATUS[key] || firestoreStatus;
}

function formatRegisteredDate(createdAt) {
  if (!createdAt) return '-';
  try {
    const date =
      typeof createdAt?.toDate === 'function'
        ? createdAt.toDate()
        : new Date(createdAt);
    if (Number.isNaN(date.getTime())) return '-';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '-';
  }
}

function avatarForName(name) {
  const safeName = encodeURIComponent(name || 'User');
  return `https://ui-avatars.com/api/?name=${safeName}&background=16A34A&color=fff&size=80`;
}

function parseDateTime(date, time) {
  if (!date || !time) return null;
  const parsed = new Date(`${date} ${time}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toDate(value) {
  if (!value) return null;
  if (typeof value?.toDate === 'function') return value.toDate();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toMillis(value) {
  const date = toDate(value);
  return date ? date.getTime() : 0;
}

function appointmentSortMillis(appointment) {
  if (!appointment) return 0;
  return toMillis(appointment.createdAt)
    || toMillis(appointment.updatedAt)
    || toMillis(appointment.dateTime)
    || toMillis(appointment.startDateTime)
    || toMillis([appointment.date, appointment.time].filter(Boolean).join(' '));
}

function formatAppointmentDate(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatAppointmentTime(value) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60000);
}

export function normalizeAppointment(raw) {
  const d = raw || {};
  const studentName =
    d.studentName || d.userName || d.user || d.fullName || d.name || 'Unknown Student';
  const studentId = d.studentId || d.userId || '-';
  const appointmentType = d.appointmentType || d.type || d.category || 'Counseling';
  const counselorName = d.counselorName || d.counselor || d.assignedCounselor || 'Guidance Office';
  const counselorSpecialty = d.counselorSpecialty || d.specialty || d.counselorRole || 'Guidance Counselor';
  const startDate = toDate(d.startDateTime || d.dateTime || d.scheduleAt || d.scheduledDate || d.appointmentDate);
  const rawDate = d.date || d.scheduledDate || d.appointmentDate || startDate || d.createdAt;
  const rawTime = d.time || d.timeBlock || d.scheduledTime || d.appointmentTime || '';
  const date = typeof rawDate === 'string' ? rawDate : formatAppointmentDate(rawDate);
  const time = rawTime || formatAppointmentTime(startDate || d.createdAt);

  return {
    id: d.id,
    user: studentName,
    studentName,
    studentId,
    email: d.studentEmail || d.email || '',
    studentEmail: d.studentEmail || d.email || '',
    department: getDepartmentLabel(d, ''),
    course: getDepartmentLabel(d, ''),
    yearLevel: d.yearLevel || '',
    avatar: d.avatar || d.profileImage || avatarForName(studentName),
    type: appointmentType,
    appointmentType,
    counselor: counselorName,
    counselorName,
    counselorId: d.counselorId || '',
    counselorEmail: d.counselorEmail || '',
    counselorSpecialty,
    counselorRole: d.counselorRole || counselorSpecialty,
    date,
    time,
    scheduledDate: d.scheduledDate || d.appointmentDate || '',
    appointmentDate: d.appointmentDate || d.scheduledDate || '',
    timeBlock: d.timeBlock || d.scheduledTime || '',
    scheduledTime: d.scheduledTime || d.timeBlock || '',
    startDateTime: d.startDateTime || d.dateTime || d.scheduleAt || null,
    endDateTime: d.endDateTime || null,
    status: mapStatusFromFirestore(d.status),
    source: d.source || 'manual',
    sessionType: d.sessionType || 'video',
    meetingProvider: d.meetingProvider || '',
    meetingRoomId: d.meetingRoomId || '',
    meetingLink: d.meetingLink || '',
    duration: Number(d.duration) || 45,
    cancellationReason: d.cancellationReason || '',
    cancellationNotes: d.cancellationNotes || '',
    cancelledAt: d.cancelledAt || null,
    cancelledBy: d.cancelledBy || '',
    rescheduleReason: d.rescheduleReason || '',
    rescheduleNotes: d.rescheduleNotes || '',
    oldDate: d.oldDate || '',
    oldTime: d.oldTime || '',
    newDate: d.newDate || '',
    newTime: d.newTime || '',
    rescheduledAt: d.rescheduledAt || null,
    rescheduledBy: d.rescheduledBy || '',
    reason: d.reason || '',
    notes: d.notes || '',
    userId: d.userId || d.studentId || '',
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    _sortMillis: appointmentSortMillis(d),
  };
}

export function normalizeUser(raw) {
  const d = raw || {};
  const name = d.name || d.fullName || 'Unknown User';
  const id = d.id || '-';

  return {
    ...d,
    id,
    studentId: d.studentId || id,
    studentNumber: d.studentNumber || d.studentId || '',
    fullName: d.fullName || name,
    displayName: d.displayName || name,
    studentName: d.studentName || name,
    name,
    email: d.email || '',
    role: d.role || 'Student',
    department: getDepartmentLabel(d, '-'),
    course: getDepartmentLabel(d, '-'),
    yearLevel: d.yearLevel || '-',
    status: d.status || 'Active',
    dateRegistered: d.dateRegistered || formatRegisteredDate(d.createdAt),
    phone: d.phone || '',
    avatar: d.avatar || d.profileImage || avatarForName(name),
    appointmentHistory: Array.isArray(d.appointmentHistory) ? d.appointmentHistory : [],
    moodStatus: d.moodStatus || '-',
    journalEntriesCount: d.journalEntriesCount ?? 0,
  };
}

export function subscribeAppointments(onData, onError) {
  try {
    const byId = new Map();
    const emit = () => {
      onData(
        Array.from(byId.values())
          .sort((a, b) => (b._sortMillis || appointmentSortMillis(b)) - (a._sortMillis || appointmentSortMillis(a)))
      );
    };
    const handleSnapshot = (snapshot) => {
      const docs = snapshot?.docs || [];
      docs.forEach((docSnap) => {
        byId.set(docSnap.id, normalizeAppointment({ id: docSnap.id, ...docSnap.data() }));
      });
      emit();
    };
    const handleError = (err) => {
      console.error('Appointments listener error:', err);
      onError?.(err);
    };
    const unsubscribeAll = onSnapshot(collection(db, APPOINTMENTS_COLLECTION), handleSnapshot, handleError);
    const unsubscribeOrdered = onSnapshot(
      query(collection(db, APPOINTMENTS_COLLECTION), orderBy('createdAt', 'desc')),
      handleSnapshot,
      handleError
    );
    return () => {
      unsubscribeAll?.();
      unsubscribeOrdered?.();
    };
  } catch (err) {
    console.error('Failed to subscribe to appointments:', err);
    onError?.(err);
    return () => {};
  }
}

export function subscribeUsers(onData, onError) {
  try {
    return onSnapshot(
      collection(db, USERS_COLLECTION),
      (snapshot) => {
        const docs = snapshot?.docs || [];
        onData(docs.map((docSnap) => normalizeUser({ id: docSnap.id, ...docSnap.data() })));
      },
      (err) => {
        console.error('Users listener error:', err);
        onError?.(err);
      }
    );
  } catch (err) {
    console.error('Failed to subscribe to users:', err);
    onError?.(err);
    return () => {};
  }
}

export async function createUser(data) {
  const name = data.name || data.fullName || data.displayName || 'New User';
  const department = data.department || data.course || data.program || '';
  return addDoc(collection(db, USERS_COLLECTION), {
    name,
    fullName: data.fullName || name,
    displayName: data.displayName || name,
    email: data.email || '',
    role: data.role || 'Student',
    status: data.status || 'Active',
    phone: data.phone || '',
    department,
    course: department,
    program: department,
    yearLevel: data.role === 'Student' ? (data.yearLevel || '1st Year') : '-',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function updateUser(userId, data) {
  const department = data.department || data.course || data.program || '';
  return updateDoc(doc(db, USERS_COLLECTION, userId), {
    name: data.name || data.fullName || data.displayName || 'Unknown User',
    fullName: data.fullName || data.name || data.displayName || 'Unknown User',
    displayName: data.displayName || data.name || data.fullName || 'Unknown User',
    email: data.email || '',
    role: data.role || 'Student',
    status: data.status || 'Active',
    phone: data.phone || '',
    department,
    course: department,
    program: department,
    yearLevel: data.role === 'Student' ? (data.yearLevel || '1st Year') : '-',
    updatedAt: serverTimestamp(),
  });
}

export async function deleteUser(userId) {
  return deleteDoc(doc(db, USERS_COLLECTION, userId));
}

export async function createStudentNotification(studentId, data) {
  if (!studentId || studentId === '-') return null;
  return addDoc(collection(db, 'user_notifications', studentId, 'items'), {
    type: data.type || 'appointment',
    title: data.title || 'Appointment Update',
    message: data.message || '',
    meta: data.meta || {},
    isRead: false,
    createdAt: serverTimestamp(),
  });
}

export async function updateAppointmentStatus(appointmentId, adminStatus, extra = {}) {
  const ref = doc(db, APPOINTMENTS_COLLECTION, appointmentId);
  await updateDoc(ref, {
    status: mapStatusToFirestore(adminStatus),
    ...extra,
    updatedAt: serverTimestamp(),
  });
}

export async function patchAppointment(appointmentId, data) {
  const ref = doc(db, APPOINTMENTS_COLLECTION, appointmentId);
  const payload = { ...data, updatedAt: serverTimestamp() };
  if (data.status) {
    payload.status = mapStatusToFirestore(data.status);
  }
  await updateDoc(ref, payload);
}

export async function createAppointment(data) {
  const duration = Number(data.duration) || 45;
  const start = data.startDateTime || parseDateTime(data.date, data.time);
  const end = data.endDateTime || (start ? addMinutes(start, duration) : null);
  const counselorName = data.counselorName || data.counselor || 'Guidance Office';
  const counselorSpecialty = data.counselorSpecialty || data.specialty || data.counselorRole || 'Guidance Counselor';
  const studentName = data.studentName || data.user || 'Student';
  const studentId = data.studentId || data.userId || '';
  const ref = await addDoc(collection(db, APPOINTMENTS_COLLECTION), {
    studentId,
    userId: data.userId || studentId,
    studentNumber: data.studentNumber || '',
    studentName,
    user: studentName,
    studentEmail: data.studentEmail || data.email || '',
    email: data.studentEmail || data.email || '',
    department: data.department || data.course || '',
    course: data.department || data.course || '',
    appointmentType: data.appointmentType || data.type || 'Counseling',
    type: data.appointmentType || data.type || 'Counseling',
    reason: data.reason || 'Guidance appointment',
    source: data.source || 'manual',
    counselorId: data.counselorId || '',
    counselorName,
    counselor: counselorName,
    counselorEmail: data.counselorEmail || '',
    counselorSpecialty,
    counselorRole: data.counselorRole || counselorSpecialty,
    date: data.date || '',
    time: data.time || '',
    startDateTime: start ? Timestamp.fromDate(start) : null,
    endDateTime: end ? Timestamp.fromDate(end) : null,
    duration,
    status: mapStatusToFirestore(data.status || 'Scheduled'),
    sessionType: 'video',
    meetingProvider: data.meetingProvider || '',
    meetingRoomId: data.meetingRoomId || '',
    meetingLink: data.meetingLink || '',
    createdBy: data.createdBy || 'admin',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await createStudentNotification(studentId, {
    type: 'appointment_created',
    title: 'Appointment Scheduled',
    message: `The guidance office scheduled or recommended a ${data.appointmentType || data.type || 'counseling'} session.`,
    meta: { appointmentId: ref.id },
  }).catch(() => {});
  return ref.id;
}

export async function createAppointmentMeeting(appointmentId) {
  const meetingRoomId = `mindmate-${appointmentId}`;
  const meetingLink = `https://meet.jit.si/${meetingRoomId}`;
  await patchAppointment(appointmentId, {
    status: 'Scheduled',
    sessionType: 'video',
    meetingProvider: 'jitsi',
    meetingRoomId,
    meetingLink,
  });
  return { meetingRoomId, meetingLink };
}
