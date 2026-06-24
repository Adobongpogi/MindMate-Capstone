import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { notifyMoodAlert } from './notificationService';
import { logMoodAlert } from './activityLogService';
import { createMoodAlert } from './moodAlertService';
import { analyzeAndStoreStudentRisk } from './nlpRiskService';

const MOOD_LOGS = 'moodLogs';
const MOOD_INSIGHTS = 'moodInsights';

/** Map mobile mood ids to admin dashboard mood types. */
function mapMoodType(moodId) {
  const map = {
    joy: 'Happy',
    motivated: 'Happy',
    calm: 'Neutral',
    anxious: 'Anxious',
    sad: 'Sad',
    frustrated: 'Stressed',
  };
  return map[moodId] || 'Neutral';
}

function mapMoodScore(moodId) {
  const map = {
    joy: 5,
    motivated: 4,
    calm: 4,
    anxious: 2,
    sad: 2,
    frustrated: 2,
  };
  return map[moodId] ?? 3;
}

function mapStressLevel(moodId) {
  if (moodId === 'frustrated') return 'High';
  if (moodId === 'anxious' || moodId === 'sad') return 'Medium';
  return 'Low';
}

function mapAnxietyLevel(moodId) {
  if (moodId === 'anxious') return 'High';
  if (moodId === 'sad' || moodId === 'frustrated') return 'Medium';
  return 'Low';
}

function defaultRecommendation(moodId) {
  if (moodId === 'joy' || moodId === 'motivated' || moodId === 'calm') {
    return 'Keep up the good habits!';
  }
  if (moodId === 'anxious' || moodId === 'sad') {
    return 'Try mindfulness exercises.';
  }
  if (moodId === 'frustrated') {
    return 'Consider speaking with a counselor.';
  }
  return 'Take a moment to breathe and reflect.';
}

/**
 * Save a mood check-in from the mobile app (syncs to admin Mood Insights).
 */
export async function createMoodLog({ moodId, moodLabel, userId, studentName, studentId, anonymous = false, notes = '' }) {
  const moodType = mapMoodType(moodId);
  const payload = {
    moodType,
    moodScore: mapMoodScore(moodId),
    moodLabel: moodLabel || moodType,
    studentName: anonymous ? null : (studentName || null),
    studentId: anonymous ? null : (studentId || userId || null),
    userId: userId || null,
    anonymousUser: !!anonymous,
    timestamp: serverTimestamp(),
    stressLevel: mapStressLevel(moodId),
    anxietyLevel: mapAnxietyLevel(moodId),
    counselorRecommendation: defaultRecommendation(moodId),
    notes,
    status: 'Pending',
    source: 'mood_checkin',
  };

  const logRef = await addDoc(collection(db, MOOD_LOGS), payload);
  analyzeAndStoreStudentRisk({
    studentId: anonymous ? userId : (studentId || userId),
    userId,
    studentName: anonymous ? 'Anonymous Student' : studentName,
    source: 'mood_log',
    text: `${moodLabel || moodType}. ${notes || ''}`,
    score: moodType === 'Sad' || moodType === 'Stressed' || moodType === 'Anxious' ? 60 : 5,
    metadata: { moodLogId: logRef.id, moodType },
  }).catch(() => {});

  if (['Anxious', 'Stressed', 'Sad'].includes(moodType)) {
    notifyMoodAlert({
      userId: userId || null,
      moodType,
      studentName: anonymous ? null : studentName,
    }).catch((err) => console.error('Mood alert notification failed:', err));
    logMoodAlert(moodType, anonymous ? 'Anonymous User' : studentName, userId).catch(() => {});
    createMoodAlert({
      alertType:
        moodType === 'Anxious'
          ? 'Anxiety Alert'
          : moodType === 'Sad'
            ? 'Depression Risk'
            : 'High Stress',
      message: `${anonymous ? 'A student' : studentName || 'Student'} reported ${moodLabel || moodType} mood.`,
      studentName: anonymous ? 'Anonymous Student' : studentName || 'Student',
      userId: userId || null,
      priority: moodType === 'Sad' ? 'High' : 'Medium',
      severity: moodType === 'Sad' ? 'critical' : 'warning',
      source: 'mood_checkin',
    }).catch(() => {});
  }

  try {
    await addDoc(collection(db, MOOD_INSIGHTS), {
      type: 'activity',
      text: anonymous
        ? 'New anonymous mood entry submitted'
        : `New mood entry submitted${studentName ? `: ${studentName}` : ''}`,
      moodType,
      logId: logRef.id,
      createdAt: serverTimestamp(),
      time: 'Just now',
    });
  } catch (err) {
    console.error('moodInsights activity write failed:', err);
  }

  return logRef.id;
}
