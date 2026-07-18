import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  updateDoc,
  onSnapshot,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../utils/firebase';
import { createAdminNotification, createUserNotification, notifyAppointmentBooked } from './notificationService';
import {
  logAppointmentBooked,
  logAppointmentCancelled,
  logAppointmentRescheduled,
} from './activityLogService';

const COLLECTION = 'appointments';

const ACTIVE_STATUSES = ['Pending', 'Approved', 'Scheduled', 'Ongoing', 'Rescheduled', 'Reschedule Requested'];
const COMPLETE_STATUSES = ['Completed', 'Cancelled'];

const normalizeStatus = (status) => {
  const value = String(status || '').trim();
  const lower = value.toLowerCase();
  if (!value || lower === 'upcoming' || lower === 'pending') return 'Pending';
  if (lower === 'approved') return 'Approved';
  if (lower === 'scheduled') return 'Scheduled';
  if (lower === 'ongoing') return 'Ongoing';
  if (lower === 'completed') return 'Completed';
  if (lower === 'cancelled' || lower === 'canceled') return 'Cancelled';
  if (lower === 'rescheduled') return 'Rescheduled';
  if (lower === 'reschedule requested' || lower === 'reschedule_requested') return 'Reschedule Requested';
  return value;
};

const parseDateTime = (date, time) => {
  if (!date || !time) return null;
  const parsed = new Date(`${date} ${time}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000);
const extractTimeParts = (value) => {
  const matches = String(value || '').match(/\d{1,2}:\d{2}\s?[AP]M/gi) || [];
  const normalized = matches.map((item) => item.replace(/\s+/g, ' ').toUpperCase());
  return { startTime: normalized[0] || '', endTime: normalized[1] || '' };
};

const timestampFromDateAndTime = (date, time) => {
  if (!date || !time) return null;
  const parsed = parseDateTime(date, time);
  return parsed ? Timestamp.fromDate(parsed) : null;
};

export const normalizeAppointment = (raw) => {
  const d = raw || {};
  const status = normalizeStatus(d.status);
  const studentId = d.studentId || d.userId || '';
  const appointmentType = d.appointmentType || d.type || 'Counseling';
  const counselorName = d.counselorName || d.counselor || 'Guidance Office';
  const counselorSpecialty = d.counselorSpecialty || d.specialty || d.counselorRole || 'Guidance Counselor';
  return {
    ...d,
    studentId,
    userId: d.userId || studentId,
    studentName: d.studentName || d.user || d.name || 'Student',
    studentEmail: d.studentEmail || d.email || '',
    appointmentType,
    type: appointmentType,
    counselorName,
    counselor: counselorName,
    counselorId: d.counselorId || '',
    counselorEmail: d.counselorEmail || '',
    counselorSpecialty,
    counselorRole: d.counselorRole || counselorSpecialty,
    sessionType: d.sessionType || 'video',
    meetingProvider: d.meetingProvider || null,
    meetingRoomId: d.meetingRoomId || null,
    meetingLink: d.meetingLink || null,
    duration: Number(d.duration) || 45,
    status,
    isJoinable: ['Approved', 'Scheduled'].includes(status),
    isActive: ACTIVE_STATUSES.includes(status),
    isClosed: COMPLETE_STATUSES.includes(status),
  };
};

/**
 * Create a new appointment.
 */
export const createAppointment = async (data) => {
  const ref = collection(db, COLLECTION);
  const studentId = data.studentId || data.userId || 'guest';
  const appointmentType = data.appointmentType || data.type || 'Counseling';
  const duration = Number(data.duration) || 45;
  const start = data.startDateTime || parseDateTime(data.date, data.time);
  const end = data.endDateTime || (start ? addMinutes(start, duration) : null);
  const docRef = await addDoc(ref, {
    studentId,
    userId: studentId,
    studentName: data.studentName || 'Student',
    studentEmail: data.studentEmail || data.email || '',
    appointmentType,
    reason: data.reason || `${appointmentType} appointment request`,
    source: data.source || 'manual',
    counselorId: data.counselorId || '',
    counselorName: data.counselorName || data.counselor || 'Guidance Office',
    counselor: data.counselorName || data.counselor || 'Guidance Office',
    counselorEmail: data.counselorEmail || '',
    counselorSpecialty: data.counselorSpecialty || data.specialty || data.counselorRole || 'Guidance Counselor',
    counselorRole: data.counselorRole || data.counselorSpecialty || 'Guidance Counselor',
    sessionType: data.sessionType || 'video',
    meetingProvider: data.meetingProvider || null,
    meetingRoomId: data.meetingRoomId || null,
    meetingLink: data.meetingLink || null,
    type: appointmentType,
    date: data.date,
    time: data.time,
    startDateTime: start ? Timestamp.fromDate(start) : null,
    endDateTime: end ? Timestamp.fromDate(end) : null,
    duration,
    status: normalizeStatus(data.status || 'Pending'),
    createdBy: data.createdBy || 'student',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  notifyAppointmentBooked({
    userId: data.userId,
    studentName: data.studentName,
    date: data.date,
    time: data.time,
  }).catch((err) => console.error('Admin notification failed:', err));

  logAppointmentBooked(data.studentName, data.date, data.time, data.userId).catch(() => {});

  return docRef.id;
};

/**
 * Get all appointments for a user (one-time fetch).
 */
export const getUserAppointments = async (uid) => {
  const snaps = await Promise.all([
    getDocs(query(collection(db, COLLECTION), where('userId', '==', uid))),
    getDocs(query(collection(db, COLLECTION), where('studentId', '==', uid))),
  ]);
  const byId = new Map();
  snaps.forEach((snap) => {
    snap.docs.forEach((d) => byId.set(d.id, normalizeAppointment({ id: d.id, ...d.data() })));
  });
  const data = Array.from(byId.values());
  
  // Sort locally locally to prevent requiring a Firebase Composite Index
  return data.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
};

/**
 * Real-time listener for a user's appointments.
 * Returns an unsubscribe function.
 */
export const subscribeUserAppointments = (uid, callback, onError) => {
  const byId = new Map();
  const emit = () => {
    const appointments = Array.from(byId.values());
    appointments.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
    callback(appointments);
  };
  const unsubUser = onSnapshot(query(collection(db, COLLECTION), where('userId', '==', uid)), (snap) => {
    snap.docs.forEach((d) => byId.set(d.id, normalizeAppointment({ id: d.id, ...d.data() })));
    emit();
  }, onError);
  const unsubStudent = onSnapshot(query(collection(db, COLLECTION), where('studentId', '==', uid)), (snap) => {
    snap.docs.forEach((d) => byId.set(d.id, normalizeAppointment({ id: d.id, ...d.data() })));
    emit();
  }, onError);
  return () => {
    unsubUser?.();
    unsubStudent?.();
  };
};

/**
 * Update an appointment (e.g., reschedule, mark completed, cancel).
 */
export const updateAppointment = async (appointmentId, data) => {
  const ref = doc(db, COLLECTION, appointmentId);
  const payload = { ...data };
  if (payload.status) payload.status = normalizeStatus(payload.status);
  await updateDoc(ref, {
    ...payload,
    updatedAt: serverTimestamp(),
  });

  const name = data.studentName || 'Student';
  if (normalizeStatus(data.status) === 'Cancelled') {
    logAppointmentCancelled(name, data.userId).catch(() => {});
  } else if (data.date && data.time) {
    logAppointmentRescheduled(name, data.date, data.time, data.userId).catch(() => {});
  }
};

export const startAppointmentSession = async (appointment) => {
  await updateAppointment(appointment.id, { status: 'Ongoing' });
};

export const cancelAppointment = async (appointment, { reason, notes, cancelledBy }) => {
  await updateAppointment(appointment.id, {
    status: 'Cancelled',
    cancellationReason: reason,
    cancellationNotes: notes || '',
    cancelledAt: serverTimestamp(),
    cancelledBy: cancelledBy || appointment.studentId || appointment.userId || 'student',
    studentName: appointment.studentName,
    userId: appointment.userId || appointment.studentId,
  });
};

export const rescheduleAppointment = async (appointment, data) => {
  const { startTime, endTime } = extractTimeParts(data.newTime);
  const requestedNewDate = timestampFromDateAndTime(data.newDate, startTime);
  const requestedBy = data.rescheduledBy || appointment.studentId || appointment.userId || 'student';
  const counselorName = data.counselorName || appointment.counselorName || appointment.counselor || 'Guidance Office';
  const originalTimeParts = extractTimeParts(appointment.time || '');

  await updateAppointment(appointment.id, {
    status: 'Reschedule Requested',
    rescheduleReason: data.reason,
    rescheduleNotes: data.notes || '',
    oldDate: appointment.date || '',
    oldTime: appointment.time || '',
    originalDate: appointment.appointmentDate || appointment.startDateTime || appointment.date || '',
    originalStartTime: appointment.startTime || originalTimeParts.startTime || '',
    originalEndTime: appointment.endTime || originalTimeParts.endTime || '',
    newDate: data.newDate,
    newTime: data.newTime,
    requestedNewDate,
    requestedNewStartTime: startTime,
    requestedNewEndTime: endTime,
    requestedCounselorId: data.counselorId || appointment.counselorId || '',
    requestedCounselorName: counselorName,
    counselorId: data.counselorId || appointment.counselorId || '',
    counselorName,
    counselor: counselorName,
    counselorEmail: data.counselorEmail || appointment.counselorEmail || '',
    counselorSpecialty: data.counselorSpecialty || appointment.counselorSpecialty || appointment.counselorRole || 'Guidance Counselor',
    counselorRole: data.counselorRole || data.counselorSpecialty || appointment.counselorRole || 'Guidance Counselor',
    rescheduleRequestedAt: serverTimestamp(),
    rescheduleRequestedBy: requestedBy,
    studentName: appointment.studentName,
    userId: appointment.userId || appointment.studentId,
  });

  await addDoc(collection(db, 'appointmentRescheduleHistory'), {
    appointmentId: appointment.id,
    studentId: appointment.studentId || appointment.userId || '',
    studentName: appointment.studentName || 'Student',
    counselorId: data.counselorId || appointment.counselorId || '',
    counselorName,
    oldDate: appointment.date || '',
    oldStartTime: appointment.startTime || originalTimeParts.startTime || '',
    oldEndTime: appointment.endTime || originalTimeParts.endTime || '',
    newDate: data.newDate,
    newStartTime: startTime,
    newEndTime: endTime,
    reason: data.reason,
    notes: data.notes || '',
    requestedBy,
    status: 'requested',
    createdAt: serverTimestamp(),
  });

  createAdminNotification({
    title: 'New appointment reschedule request',
    message: `${appointment.studentName || 'A student'} requested ${data.newDate} at ${data.newTime}.`,
    type: 'Appointment',
    priority: 'Medium',
    userId: appointment.userId || appointment.studentId,
    appointmentId: appointment.id,
  }).catch((err) => console.error('Admin reschedule notification failed:', err));
};
export const completeAppointmentSession = async (appointment) => {
  await updateAppointment(appointment.id, { status: 'Completed' });
  const userId = appointment.studentId || appointment.userId;
  if (userId) {
    createUserNotification(userId, {
      type: 'appointment_completed',
      title: 'Session Completed',
      message: 'Your video session has been marked completed. You can now share feedback.',
      meta: { appointmentId: appointment.id },
    }).catch(() => {});
  }
};

