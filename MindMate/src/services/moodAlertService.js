import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { notifyMoodAlert } from './notificationService';
import { logMoodAlert } from './activityLogService';

const COLLECTION = 'moodAlerts';

const CRISIS_KEYWORDS = [
  'suicide',
  'kill myself',
  'hurt myself',
  'want to die',
  'end it all',
  'self harm',
];

const DEPRESSION_KEYWORDS = ['depress', 'hopeless', 'worthless', 'give up', 'crying', 'miserable'];
const ANXIETY_KEYWORDS = ['anxious', 'panic', 'overthinking', 'nervous', 'worried', 'scared'];
const EMERGENCY_KEYWORDS = ['emergency', 'crisis', 'help me now', 'breakdown'];

export function detectAlertFromMessage(message = '') {
  const msg = String(message).toLowerCase();
  const includes = (words) => words.some((w) => msg.includes(w));

  if (includes(CRISIS_KEYWORDS)) {
    return {
      alertType: 'Suicidal Thoughts',
      priority: 'High',
      severity: 'critical',
      recommendAppointment: true,
    };
  }
  if (includes(EMERGENCY_KEYWORDS)) {
    return {
      alertType: 'Emergency',
      priority: 'High',
      severity: 'critical',
      recommendAppointment: true,
    };
  }
  if (includes(DEPRESSION_KEYWORDS)) {
    return {
      alertType: 'Depression Keywords',
      priority: 'High',
      severity: 'critical',
      recommendAppointment: true,
    };
  }
  if (includes(ANXIETY_KEYWORDS)) {
    return {
      alertType: 'Anxiety Attack',
      priority: 'Medium',
      severity: 'warning',
      recommendAppointment: true,
    };
  }
  return null;
}

/**
 * Create a counselor-facing mood alert (admin Admins & Counselors panel).
 */
export async function createMoodAlert({
  alertType = 'Mood Alert',
  message = '',
  studentName = 'Student',
  userId = null,
  priority = 'Medium',
  severity = 'normal',
  source = 'system',
  recommendAppointment = true,
}) {
  try {
    const ref = await addDoc(collection(db, COLLECTION), {
      alertType,
      type: alertType,
      message,
      description: message,
      studentName,
      userId,
      priority,
      severity,
      status: 'Open',
      source,
      recommendAppointment,
      createdAt: serverTimestamp(),
      timestamp: Date.now(),
      timeLabel: 'Just now',
    });

    notifyMoodAlert({
      userId,
      moodType: alertType,
      studentName,
    }).catch(() => {});

    logMoodAlert(alertType, studentName, userId).catch(() => {});

    return ref.id;
  } catch (err) {
    console.error('createMoodAlert failed:', err);
    return null;
  }
}

export async function createMoodAlertFromChat(message, studentName, userId) {
  const detected = detectAlertFromMessage(message);
  if (!detected) return null;
  return createMoodAlert({
    alertType: detected.alertType,
    message: `Chatbot detected: ${detected.alertType}. "${String(message).slice(0, 120)}"`,
    studentName: studentName || 'Student',
    userId,
    priority: detected.priority,
    severity: detected.severity,
    source: 'chatbot',
    recommendAppointment: detected.recommendAppointment,
  });
}
