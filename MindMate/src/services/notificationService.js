import {
  collection, addDoc, serverTimestamp,
  doc, updateDoc, deleteDoc, onSnapshot,
  query, where, writeBatch, getDocs,
} from 'firebase/firestore';
import { db } from '../utils/firebase';
import { createActivityLog } from './activityLogService';

const COLLECTION = 'notifications';

/**
 * Create an admin-facing notification (MindMate Admin Dashboard).
 */
export async function createAdminNotification({
  title,
  message,
  type = 'System',
  priority = 'Medium',
  userId = null,
}) {
  try {
    const ref = await addDoc(collection(db, COLLECTION), {
      title,
      message,
      type,
      priority,
      read: false,
      status: 'Unread',
      userId,
      audience: 'admin',
      createdAt: serverTimestamp(),
      timestamp: Date.now(),
      time: 'Just now',
    });
    createActivityLog({
      activity: title,
      type: 'Notification',
      description: message,
      user: 'System',
      userId,
      device: 'System',
    }).catch(() => {});

    return ref.id;
  } catch (err) {
    console.error('createAdminNotification failed:', err);
    throw err;
  }
}

/**
 * Notify admin when a student books an appointment.
 */
export async function notifyAppointmentBooked({ userId, studentName, date, time }) {
  return createAdminNotification({
    title: 'New Appointment Booked',
    message: `${studentName || 'A student'} has booked an appointment on ${date} at ${time}.`,
    type: 'Appointment',
    priority: 'High',
    userId,
  });
}

/**
 * Notify admin when a new student registers.
 */
export async function notifyStudentRegistered({ userId, name, studentId }) {
  return createAdminNotification({
    title: 'New Student Registered',
    message: `${name || 'A student'}${studentId ? ` (${studentId})` : ''} joined MindMate.`,
    type: 'User',
    priority: 'Medium',
    userId,
  });
}

/**
 * Notify admin for high-risk mood check-ins.
 */
export async function notifyMoodAlert({ userId, moodType, studentName }) {
  return createAdminNotification({
    title: 'Mood Alert Detected',
    message: `${studentName || 'A student'} submitted a ${moodType} mood check-in requiring attention.`,
    type: 'Mood Alert',
    priority: 'High',
    userId,
  });
}

// ─── User-facing notifications  user_notifications/{userId}/items ─────────────

const userNotifCol = (userId) => collection(db, 'user_notifications', userId, 'items');

export function subscribeUserNotifications(userId, callback, onError) {
  const q = query(userNotifCol(userId));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      items.sort((a, b) => {
        const aMs = a.createdAt?.toMillis?.() || (a.createdAt instanceof Date ? a.createdAt.getTime() : 0);
        const bMs = b.createdAt?.toMillis?.() || (b.createdAt instanceof Date ? b.createdAt.getTime() : 0);
        return bMs - aMs;
      });
      callback(items);
    },
    (err) => onError?.(err),
  );
}

export async function markNotificationRead(userId, notifId) {
  await updateDoc(doc(db, 'user_notifications', userId, 'items', notifId), { isRead: true });
}

export async function markAllNotificationsRead(userId) {
  const snap = await getDocs(query(userNotifCol(userId), where('isRead', '==', false)));
  const batch = writeBatch(db);
  snap.docs.forEach(d => batch.update(d.ref, { isRead: true }));
  await batch.commit();
}

export async function deleteNotification(userId, notifId) {
  await deleteDoc(doc(db, 'user_notifications', userId, 'items', notifId));
}

export async function createUserNotification(userId, { type, title, message, meta = {} }) {
  return addDoc(userNotifCol(userId), {
    type, title, message, meta,
    isRead: false,
    createdAt: serverTimestamp(),
  });
}
