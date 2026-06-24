/**
 * firestoreTeacherNotifications.js
 * 
 * Real-time notification system for the Teacher Portal.
 * Collection: `teacher_notifications`
 * 
 * Notification types:
 *   referral_submitted     teacher submitted a referral
 *   referral_under_review  admin moved status to Under Review
 *   counselor_replied      admin/counselor sent a message
 *   appointment_scheduled  appointment has been scheduled
 *   referral_resolved      referral marked as Resolved
 *   referral_archived      referral archived/closed
 *   urgent_update          high priority status change
 */

import {
  collection, onSnapshot, query, where,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp, writeBatch,
  getDocs,
} from 'firebase/firestore';
import { db } from './firebase';

const COL = 'teacher_notifications';

//  Type  display config 

export const NOTIF_CONFIG = {
  referral_submitted:    { label: 'Referral Submitted',     color: '#22c55e', bg: '#dcfce7', route: '/teacher/my-referrals' },
  referral_under_review: { label: 'Under Review',           color: '#f59e0b', bg: '#fef3c7', route: '/teacher/my-referrals' },
  counselor_replied:     { label: 'New Message',            color: '#3b82f6', bg: '#dbeafe', route: '/teacher/messages'     },
  appointment_scheduled: { label: 'Appointment Scheduled',  color: '#8b5cf6', bg: '#ede9fe', route: '/teacher/my-referrals' },
  referral_resolved:     { label: 'Referral Resolved',      color: '#14b8a6', bg: '#ccfbf1', route: '/teacher/archived'     },
  referral_archived:     { label: 'Referral Archived',      color: '#64748b', bg: '#f1f5f9', route: '/teacher/archived'     },
  urgent_update:         { label: 'Urgent Update',          color: '#ef4444', bg: '#fee2e2', route: '/teacher/my-referrals' },
};

//  Normalizer 

export function normalizeTeacherNotification(raw) {
  const d   = raw || {};
  const cfg = NOTIF_CONFIG[d.type] || NOTIF_CONFIG.urgent_update;
  const ts  = d.createdAt;
  const ms  = ts
    ? (typeof ts?.toMillis === 'function' ? ts.toMillis() : new Date(ts).getTime())
    : Date.now();
  return {
    id:         d.id         || '',
    teacherId:  d.teacherId  || '',
    type:       d.type       || 'urgent_update',
    title:      d.title      || cfg.label,
    message:    d.message    || '',
    referralId: d.referralId || null,
    read:       d.read       === true,
    createdAt:  ts,
    ms,
    color:      cfg.color,
    bg:         cfg.bg,
    route:      d.route      || cfg.route,
    label:      cfg.label,
  };
}

//  Subscriptions 

/**
 * Real-time teacher notifications.
 * Returns newest-first, automatically excludes other teachers' notifications.
 */
export function subscribeTeacherNotifications(teacherId, onData, onError) {
  if (!teacherId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, COL),
        where('teacherId', '==', teacherId)
        // No orderBy  sorted client-side to avoid composite index requirement
      ),
      snap => {
        const sorted = snap.docs
          .map(d => normalizeTeacherNotification({ id: d.id, ...d.data() }))
          .sort((a, b) => b.ms - a.ms); // newest first
        onData(sorted);
      },
      err => {
        console.warn('subscribeTeacherNotifications error:', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Writes 

/**
 * Create a notification for a teacher.
 * Called by: teacher on submit, admin on status change or reply.
 */
export async function createTeacherNotification({
  teacherId,
  type,
  title,
  message,
  referralId = null,
  route = null,
}) {
  if (!teacherId) return;
  const cfg = NOTIF_CONFIG[type] || {};
  return addDoc(collection(db, COL), {
    teacherId,
    type,
    title:      title   || cfg.label   || 'Notification',
    message:    message || '',
    referralId,
    route:      route   || cfg.route   || '/teacher/my-referrals',
    read:       false,
    createdAt:  serverTimestamp(),
  });
}

/** Mark a single notification as read */
export async function markTeacherNotificationRead(id) {
  return updateDoc(doc(db, COL, id), { read: true });
}

/** Mark all of a teacher's unread notifications as read */
export async function markAllTeacherNotificationsRead(teacherId) {
  if (!teacherId) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, COL),
        where('teacherId', '==', teacherId),
        where('read', '==', false)
      )
    );
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.update(d.ref, { read: true }));
    return batch.commit();
  } catch (err) {
    console.warn('markAllTeacherNotificationsRead error:', err?.message);
  }
}

/** Delete a single notification */
export async function deleteTeacherNotification(id) {
  return deleteDoc(doc(db, COL, id));
}
