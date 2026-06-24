/**
 * firestoreNLPAlerts.js  NLP Alerts module.
 *
 * Reads NLP alert records from the Firestore `nlp_alerts` collection.
 * Each alert is linked to a student via studentId.
 * Student demographics are resolved at display time from the `students` collection.
 */

import {
  collection, onSnapshot, query, orderBy,
  updateDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  RISK_LEVEL_STYLES,
  getRiskLevel,
  fmtDate as _fmtDate,
  fmtDatetime as _fmtDatetime,
  resolveStudents,
} from './firestoreMaster';

const COL = 'nlp_alerts';

//  Style Maps 

export const SEVERITY_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200',  dot: '#16a34a' },
  Moderate: { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200',  dot: '#d97706' },
  High:     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', dot: '#ea580c' },
  Critical: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200',    dot: '#dc2626' },
};

export const STATUS_STYLES = {
  'New':                   { text: 'text-blue-700',   bg: 'bg-blue-100',   border: 'border-blue-200'   },
  'Under Review':          { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200'  },
  'Counselor Notified':    { text: 'text-purple-700', bg: 'bg-purple-100', border: 'border-purple-200' },
  'Appointment Scheduled': { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200'  },
  'Resolved':              { text: 'text-slate-500',  bg: 'bg-slate-100',  border: 'border-slate-200'  },
};

export const SOURCE_STYLES = {
  'Chatbot':           { text: 'text-green-700',  bg: 'bg-green-50',  icon: '' },
  'Journal':           { text: 'text-purple-700', bg: 'bg-purple-50', icon: '' },
  'Mood Logs':         { text: 'text-amber-700',  bg: 'bg-amber-50',  icon: '' },
  'Self-Assessment':   { text: 'text-blue-700',   bg: 'bg-blue-50',   icon: '' },
  'Teacher Referral':  { text: 'text-indigo-700', bg: 'bg-indigo-50', icon: '' },
  'MindSpace Post':    { text: 'text-teal-700',   bg: 'bg-teal-50',   icon: '' },
  'MindSpace Comment': { text: 'text-pink-700',   bg: 'bg-pink-50',   icon: '' },
};

//  Helpers 

export { RISK_LEVEL_STYLES, resolveStudents };
export const fmtDate         = _fmtDate;
export const fmtDatetime     = _fmtDatetime;
export const scoreToSeverity = getRiskLevel;

export function computeCompositeRiskScore({
  chatbotScore = 0, journalScore = 0, moodScore = 0,
  selfAssessmentScore = 0, teacherReferralScore = 0, mindspaceScore = 0,
} = {}) {
  return Math.round(
    chatbotScore * 0.20 + journalScore * 0.15 + moodScore * 0.10 +
    selfAssessmentScore * 0.25 + teacherReferralScore * 0.15 + mindspaceScore * 0.15
  );
}

//  Firebase Subscription 

export function subscribeNLPAlerts(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, COL), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
      err => {
        console.warn('nlp_alerts: Firestore unavailable ', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

//  Write Operations 

export async function updateAlertStatus(id, status) {
  await updateDoc(doc(db, COL, id), { status, updatedAt: serverTimestamp() });
}
