/**
 * firestoreWellness.js  Student Wellness Monitoring module.
 *
 * Provides Firestore subscriptions for student wellness, mood logs,
 * referrals, appointments, counselor notes, and journals.
 * All data is linked via studentId  no locally hardcoded student records.
 */

import {
  collection, onSnapshot, query, where,
  addDoc, updateDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { subscribeMasterStudents, resolveStudents } from './firestoreMaster';
import { computeFinalRiskScore } from './firestoreRiskScoring';
import { normalizeReferral } from './firestoreTeacherReferrals';
import { getDepartmentLabel } from './departmentOptions';

// Shared utilities from firestoreMaster  single implementation, consistent thresholds.
export {
  getRiskLevel as getRiskLevelStandard,
  RISK_LEVEL_STYLES,
  computeRiskScore as computeRiskScoreStandard,
  fmtDate as fmtDateMaster,
  fmtDatetime as fmtDatetimeMaster,
  resolveStudents,
  subscribeMasterStudents,
} from './firestoreMaster';

export { subscribeRiskScores } from './firestoreRiskScoring';
export { subscribeNLPAlerts } from './firestoreNLPAlerts';

//  Timestamp helpers 

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sortByNewest(items, tsKey = 'createdAt') {
  return [...items].sort((a, b) => {
    const ta = tsMs(a[tsKey] || a.timestamp || a.updatedAt);
    const tb = tsMs(b[tsKey] || b.timestamp || b.updatedAt);
    return tb - ta;
  });
}

//  Student matching & normalization 

export function normalizeWellnessStudent(raw) {
  const d = raw || {};
  const name = d.name || d.fullName || d.studentName || 'Unknown';
  return {
    id: d.id,
    studentId: d.studentId || d.studentNumber || d.id,
    name,
    email: d.email || '',
    department: getDepartmentLabel(d, ''),
    course: getDepartmentLabel(d, ''),
    yearLevel: d.yearLevel || '',
    avatar: d.avatar || d.profileImage || d.profilePicture
      || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=16A34A&color=fff&size=60`,
    phone: d.phone || '',
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

export function matchesStudent(student, record) {
  if (!student || !record) return false;
  const sid = student.id;
  const sNum = student.studentId || sid;
  const ids = [
    record.userId, record.studentId, record.studentNumber, record.id,
  ].filter(Boolean).map(String);
  return ids.includes(String(sid)) || ids.includes(String(sNum));
}

export function mergeMasterStudentData(users, masterStudents) {
  const masterMap = Object.fromEntries(
    (masterStudents || []).map(s => [String(s.studentId || s.id), s])
  );
  return users.map(user => {
    const m = masterMap[String(user.studentId)] || masterMap[String(user.id)];
    if (!m) return user;
    return normalizeWellnessStudent({
      ...user,
      name: m.fullName || user.name,
      studentId: m.studentNumber || user.studentId,
      department: getDepartmentLabel(m, getDepartmentLabel(user, '')),
      course: getDepartmentLabel(m, getDepartmentLabel(user, '')),
      yearLevel: m.yearLevel || user.yearLevel,
      avatar: m.profilePicture || user.avatar,
      email: m.email || user.email,
    });
  });
}

export function findRiskRecord(riskScores, student) {
  return (riskScores || []).find(r => matchesStudent(student, r)) || null;
}

export function filterStudentReferrals(referrals, student) {
  return (referrals || []).filter(r => {
    const sid = String(student.id || '');
    const sNum = String(student.studentId || student.id || '');
    return (
      String(r.studentId || '') === sid ||
      String(r.userId || '') === sid ||
      String(r.studentNumber || '') === sNum ||
      String(r.studentNumber || '') === sid
    );
  });
}

export function filterStudentMoodLogs(moodLogs, student) {
  return sortByNewest(
    (moodLogs || []).filter(l => matchesStudent(student, l)),
    'timestamp'
  );
}

export function filterStudentNlpAlerts(nlpAlerts, student) {
  return sortByNewest(
    (nlpAlerts || []).filter(a => matchesStudent(student, a)),
    'createdAt'
  );
}

//  Scoring helpers 

export function severityToScore(severity) {
  const s = String(severity || '').toLowerCase();
  if (s === 'critical') return 90;
  if (s === 'high') return 70;
  if (s === 'medium' || s === 'moderate') return 50;
  return 20;
}

export function computeNlpScore(student, nlpAlerts, riskRecord) {
  if (riskRecord) {
    const chatbot = Number(riskRecord.chatbotScore) || 0;
    const journal = Number(riskRecord.journalScore) || 0;
    const selfAsmt = Number(riskRecord.selfAssessmentScore) || 0;
    const parts = [chatbot, journal, selfAsmt].filter(n => n > 0);
    if (parts.length) return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);

    if (riskRecord.finalRiskScore == null && riskRecord.riskScore != null) {
      return Math.min(100, Number(riskRecord.riskScore) * 11);
    }
  }

  const alerts = filterStudentNlpAlerts(nlpAlerts, student);
  if (!alerts.length) return 0;
  const scores = alerts.map(a =>
    Number(a.riskScore) || severityToScore(a.severity) || severityToScore(a.priority)
  );
  return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
}

export function computeStudentRiskScore(moodScore, nlpScore, referralCount, riskRecord) {
  if (riskRecord?.finalRiskScore != null) return Number(riskRecord.finalRiskScore);
  if (
    riskRecord?.chatbotScore != null ||
    riskRecord?.journalScore != null ||
    riskRecord?.selfAssessmentScore != null
  ) {
    return computeFinalRiskScore(riskRecord);
  }
  return computeRiskScore(moodScore, nlpScore, referralCount);
}

//  Legacy Risk API 
// Kept for backward compatibility with StudentWellnessMonitoringPage.
// Format: "Low Risk" / "Moderate Risk" / "High Risk" / "Critical Risk"
// Thresholds match the system standard (029 / 3049 / 5074 / 75100).

export function computeRiskScore(moodScore, nlpScore, referralCount) {
  const mood = Math.max(1, Math.min(5, moodScore ?? 3));
  const nlp  = Math.max(0, Math.min(100, nlpScore ?? 0));
  const refs = Math.max(0, referralCount ?? 0);
  const moodRisk = (1 - mood / 5) * 100;
  const refRisk  = Math.min(refs * 25, 100);
  return Math.round(0.4 * moodRisk + 0.4 * nlp + 0.2 * refRisk);
}

export function getRiskLevel(score) {
  if (score >= 75) return 'Critical Risk';
  if (score >= 50) return 'High Risk';
  if (score >= 30) return 'Moderate Risk';
  return 'Low Risk';
}

export const RISK_STYLES = {
  'Low Risk':      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200',  dot: '#16a34a', hex: '#16a34a' },
  'Moderate Risk': { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200',  dot: '#d97706', hex: '#d97706' },
  'High Risk':     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', dot: '#ea580c', hex: '#ea580c' },
  'Critical Risk': { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200',    dot: '#dc2626', hex: '#dc2626' },
};

export function fmtDate(ts) {
  if (!ts) return '';
  try {
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  } catch { return ''; }
}

export function fmtDatetime(ts) {
  if (!ts) return '';
  try {
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  } catch { return ''; }
}

//  Main-page subscriptions 

/** Mobile app students live in `users` (no role field required). */
export function subscribeWellnessStudents(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'users'),
      snap => onData(
        sortByNewest(
          snap.docs.map(d => normalizeWellnessStudent({ id: d.id, ...d.data() })),
          'createdAt'
        )
      ),
      err => { console.error('wellnessStudents:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeAllMoodLogs(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'moodLogs'),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'timestamp')
      ),
      err => { console.error('allMoodLogs:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

/** Teacher portal writes to `teacher_referrals`. */
export function subscribeAllReferrals(onData, onError) {
  try {
    return onSnapshot(
      collection(db, 'teacher_referrals'),
      snap => onData(
        sortByNewest(
          snap.docs.map(d => normalizeReferral({ id: d.id, ...d.data() })),
          'createdAt'
        )
      ),
      err => { console.error('allReferrals:', err); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Profile-panel subscriptions 

export function subscribeStudentMoodLogs(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(collection(db, 'moodLogs'), where('userId', '==', studentId)),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'timestamp').slice(0, 30)
      ),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentReferrals(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      collection(db, 'teacher_referrals'),
      snap => {
        const refs = sortByNewest(
          snap.docs
            .map(d => normalizeReferral({ id: d.id, ...d.data() }))
            .filter(r =>
              String(r.studentId || '') === String(studentId) ||
              String(r.studentNumber || '') === String(studentId)
            ),
          'createdAt'
        );
        onData(refs);
      },
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentNlpAlerts(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(collection(db, 'nlp_alerts'), where('studentId', '==', studentId)),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'createdAt').slice(0, 30)
      ),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentAppointments(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(collection(db, 'appointments'), where('userId', '==', studentId)),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'createdAt').slice(0, 20)
      ),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

export function subscribeStudentNotes(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(collection(db, 'counselorNotes'), where('studentId', '==', studentId)),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'createdAt')
      ),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

/** Mobile app writes journals to `journal_entries`. */
export function subscribeStudentJournals(studentId, onData, onError) {
  if (!studentId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(collection(db, 'journal_entries'), where('userId', '==', studentId)),
      snap => onData(
        sortByNewest(snap.docs.map(d => ({ id: d.id, ...d.data() })), 'createdAt').slice(0, 10)
      ),
      err => { onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); onError?.(err); return () => {}; }
}

//  Write Operations 

export async function addCounselorNote(studentId, noteText, authorName) {
  return addDoc(collection(db, 'counselorNotes'), {
    studentId,
    note: noteText,
    authorName: authorName ?? 'Counselor Admin',
    createdAt: serverTimestamp(),
  });
}

export async function updateCounselorNote(noteId, noteText) {
  return updateDoc(doc(db, 'counselorNotes', noteId), {
    note: noteText,
    updatedAt: serverTimestamp(),
  });
}
