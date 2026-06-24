import {
  addDoc,
  collection,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../utils/firebase';

const PROFILE_COLLECTION = 'studentRiskProfile';
const RISK_SCORES_COLLECTION = 'risk_scores';
const NLP_ALERTS_COLLECTION = 'nlp_alerts';
const NOTIFICATIONS_COLLECTION = 'notifications';

const PATTERNS = {
  stress: ['stressed', 'stress', 'pressure', 'overwhelmed', "can't focus", 'cant focus', 'too much work', 'too much'],
  anxiety: ['worried', 'worry', 'nervous', 'panic', 'afraid', 'overthinking', 'anxious', 'anxiety'],
  depression: ['hopeless', 'empty', 'worthless', 'no motivation', 'lonely', 'alone', 'no reason'],
  academicDistress: ['failing', 'dropping subjects', 'cannot study', "can't study", 'low grades', 'failed', 'exam'],
  socialIsolation: ['nobody understands me', 'no friends', 'isolated', 'left out', 'alone'],
  burnout: ['exhausted', 'tired all the time', 'drained', 'no energy', 'burnout', 'burned out'],
  crisis: ['suicide', 'suicidal', 'kill myself', 'self harm', 'self-harm', 'end my life', 'want to disappear', 'no reason to live', 'hurt myself'],
};

const CONCERN_LABELS = {
  stress: 'Stress',
  anxiety: 'Anxiety',
  depression: 'Low Mood Indicators',
  academicDistress: 'Academic Distress',
  socialIsolation: 'Social Isolation',
  burnout: 'Burnout',
  crisis: 'Crisis Language',
};

function countMatches(text, keywords) {
  const lower = String(text || '').toLowerCase();
  return keywords.filter(keyword => lower.includes(keyword)).length;
}

export function analyzeText(text = '') {
  const counts = Object.fromEntries(Object.entries(PATTERNS).map(([key, words]) => [key, countMatches(text, words)]));
  const detectedPatterns = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, label: CONCERN_LABELS[key] || key, count }));
  return { counts, detectedPatterns };
}

function riskLevelFromScore(score) {
  if (score >= 76) return 'Critical';
  if (score >= 51) return 'High';
  if (score >= 26) return 'Moderate';
  return 'Low';
}

function mainConcernFromCounts(counts) {
  const sorted = Object.entries(counts || {})
    .filter(([key, value]) => key !== 'crisis' && value > 0)
    .sort((a, b) => b[1] - a[1]);
  if ((counts?.crisis || 0) > 0) return 'Crisis Language';
  return CONCERN_LABELS[sorted[0]?.[0]] || 'General Wellness';
}

function computeScore(totalCounts, sourceScore = 0) {
  const base =
    (totalCounts.stress || 0) * 6 +
    (totalCounts.anxiety || 0) * 7 +
    (totalCounts.depression || 0) * 10 +
    (totalCounts.academicDistress || 0) * 7 +
    (totalCounts.socialIsolation || 0) * 8 +
    (totalCounts.burnout || 0) * 9 +
    (totalCounts.crisis || 0) * 80 +
    sourceScore;
  return Math.max(0, Math.min(100, Math.round(base)));
}

function interventionFor(level) {
  if (level === 'Critical') {
    return {
      text: "I'm concerned about your wellbeing. I recommend contacting the Guidance Office immediately. If you are in immediate danger, contact emergency services or a trusted person right now.",
      suggestions: [
        { id: 'red1', icon: 'phone-alert', title: 'Contact Guidance', action: 'navigate:BookAppointment' },
        { id: 'red2', icon: 'calendar-alert', title: 'Book Emergency Appointment', action: 'navigate:BookAppointment' },
      ],
    };
  }
  if (level === 'High') {
    return {
      text: "I've noticed signs that you may have been struggling for a while. Would you like me to help schedule a guidance appointment?",
      suggestions: [
        { id: 'orange1', icon: 'calendar-plus', title: 'Book Appointment', action: 'navigate:BookAppointment' },
        { id: 'orange2', icon: 'clipboard-text', title: 'Take Self-Assessment', action: 'navigate:SelfAssessment' },
      ],
    };
  }
  if (level === 'Moderate') {
    return {
      text: "It sounds like you've been under pressure lately. Would you like to talk more about it or take a quick self-assessment?",
      suggestions: [
        { id: 'yellow1', icon: 'chat-heart', title: 'Talk More', action: null },
        { id: 'yellow2', icon: 'clipboard-text', title: 'Self-Assessment', action: 'navigate:SelfAssessment' },
      ],
    };
  }
  return null;
}

function sourcePatch(source, text, score) {
  const nowText = String(text || '').slice(0, 500);
  if (source === 'journal') return { lastJournal: nowText };
  if (source === 'mood_log') return { lastMood: nowText };
  if (source === 'self_assessment') return { lastAssessment: score };
  return { lastChat: nowText };
}

export async function analyzeAndStoreStudentRisk({
  studentId,
  userId,
  studentName,
  studentNumber,
  source = 'chatbot',
  text = '',
  score = 0,
  metadata = {},
}) {
  const id = studentId || userId;
  if (!id) return { riskLevel: 'Low', riskScore: 0, intervention: null };

  const currentRef = doc(db, PROFILE_COLLECTION, id);
  const existingSnap = await getDoc(currentRef).catch(() => null);
  const existing = existingSnap?.exists?.() ? existingSnap.data() : {};
  const existingCounts = existing.patternCounts || {};
  const analysis = analyzeText(text);
  const nextCounts = { ...existingCounts };
  Object.entries(analysis.counts).forEach(([key, value]) => {
    nextCounts[key] = Number(nextCounts[key] || 0) + value;
  });

  const sourceScore = Number(score) || 0;
  const riskScore = computeScore(nextCounts, Math.round(sourceScore / 4));
  const riskLevel = riskLevelFromScore(riskScore);
  const mainConcern = mainConcernFromCounts(nextCounts);
  const detectedPatterns = Object.entries(nextCounts)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, label: CONCERN_LABELS[key] || key, count }));

  const profile = {
    studentId: id,
    userId: userId || id,
    studentName: studentName || existing.studentName || 'Student',
    studentNumber: studentNumber || existing.studentNumber || '',
    riskLevel,
    riskScore,
    mainConcern,
    detectedPatterns,
    patternCounts: nextCounts,
    updatedAt: serverTimestamp(),
    ...sourcePatch(source, text, sourceScore),
  };

  await setDoc(currentRef, profile, { merge: true });
  await setDoc(doc(db, RISK_SCORES_COLLECTION, id), {
    studentId: id,
    userId: userId || id,
    studentName: profile.studentName,
    finalRiskScore: riskScore,
    riskScore,
    riskLevel,
    mainConcern,
    chatbotScore: source === 'chatbot' || source === 'student_chat' ? riskScore : existing.chatbotScore || 0,
    journalScore: source === 'journal' ? riskScore : existing.journalScore || 0,
    moodScore: source === 'mood_log' ? riskScore : existing.moodScore || 0,
    selfAssessmentScore: source === 'self_assessment' ? riskScore : existing.selfAssessmentScore || 0,
    source: 'nlp_pattern_engine',
    status: riskLevel === 'Low' ? 'Monitoring' : 'Active',
    updatedAt: serverTimestamp(),
    createdAt: existing.createdAt || serverTimestamp(),
  }, { merge: true }).catch(() => {});

  if (riskLevel === 'High' || riskLevel === 'Critical') {
    const detectedKeywords = analysis.detectedPatterns.map(p => p.label);
    await addDoc(collection(db, NLP_ALERTS_COLLECTION), {
      alertType: riskLevel === 'Critical' ? 'Critical Risk Detection' : 'High Risk Pattern Detection',
      message: `${profile.studentName} may need guidance follow-up. Main concern: ${mainConcern}.`,
      studentName: profile.studentName,
      studentId: id,
      userId: userId || id,
      studentNumber: profile.studentNumber,
      severity: riskLevel,
      priority: riskLevel === 'Critical' ? 'High' : 'Medium',
      source,
      alertSource: source === 'journal' ? 'Journal' : source === 'mood_log' ? 'Mood Logs' : source === 'self_assessment' ? 'Self-Assessment' : 'Chatbot',
      riskScore,
      riskLevel,
      mainConcern,
      detectedKeywords,
      detectedPatterns,
      recentMessages: text ? [String(text).slice(0, 500)] : [],
      evidence: {
        type: source === 'journal' ? 'journal' : source === 'mood_log' ? 'mood' : source === 'self_assessment' ? 'selfassessment' : 'chatbot',
        messages: text ? [{ text: String(text).slice(0, 500), time: 'Just now' }] : [],
      },
      status: 'New',
      recommendedAction: 'Schedule Guidance Session',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      metadata,
    });
    await addDoc(collection(db, NOTIFICATIONS_COLLECTION), {
      title: riskLevel === 'Critical' ? 'Critical NLP Risk Alert' : 'High NLP Risk Alert',
      message: `${profile.studentName} may need guidance follow-up. Main concern: ${mainConcern}.`,
      type: 'NLP Alert',
      priority: riskLevel === 'Critical' ? 'High' : 'Medium',
      audience: 'admin',
      read: false,
      status: 'Unread',
      userId: userId || id,
      studentId: id,
      createdAt: serverTimestamp(),
      timestamp: Date.now(),
      time: 'Just now',
    }).catch(() => {});
  }

  return {
    riskLevel,
    riskScore,
    mainConcern,
    detectedPatterns,
    intervention: interventionFor(riskLevel),
  };
}
