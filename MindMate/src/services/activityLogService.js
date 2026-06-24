import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';

const COLLECTION = 'activityLogs';

/**
 * Write a real-time activity log visible in the admin Activity Logs page.
 */
export async function createActivityLog({
  activity,
  title,
  type = 'System',
  description = '',
  user = 'System',
  userId = null,
  status = 'Success',
  device = 'Android',
  severity = 'normal',
}) {
  try {
    const ref = await addDoc(collection(db, COLLECTION), {
      activity: activity || title,
      title: title || activity,
      type,
      description,
      user,
      userId,
      status,
      device,
      severity,
      createdAt: serverTimestamp(),
      timestamp: Date.now(),
    });
    return ref.id;
  } catch (err) {
    console.error('createActivityLog failed:', err);
    return null;
  }
}

export const logUserRegistered = (name, userId) =>
  createActivityLog({
    activity: 'User Registered',
    type: 'User',
    description: `${name || 'A student'} joined MindMate.`,
    user: name || 'Student',
    userId,
    device: 'Android',
  });

export const logAppointmentBooked = (name, date, time, userId) =>
  createActivityLog({
    activity: 'Appointment Booked',
    type: 'Appointment',
    description: `${name || 'Student'} booked for ${date} at ${time}.`,
    user: name || 'Student',
    userId,
    device: 'Android',
  });

export const logMoodAlert = (moodType, name, userId) =>
  createActivityLog({
    activity: 'Mood Alert Triggered',
    type: 'Mood',
    description: `${name || 'Student'} reported ${moodType} mood.`,
    user: name || 'Student',
    userId,
    status: 'Warning',
    severity: 'critical',
    device: 'Android',
  });

export const logAppointmentCancelled = (name, userId) =>
  createActivityLog({
    activity: 'Appointment Cancelled',
    type: 'Appointment',
    description: `${name || 'Student'} cancelled an appointment.`,
    user: name || 'Student',
    userId,
    device: 'Android',
  });

export const logAppointmentRescheduled = (name, date, time, userId) =>
  createActivityLog({
    activity: 'Appointment Rescheduled',
    type: 'Appointment',
    description: `${name || 'Student'} rescheduled to ${date} at ${time}.`,
    user: name || 'Student',
    userId,
    device: 'Android',
  });
