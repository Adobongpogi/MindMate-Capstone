/**
 * firestoreMaster.js  Shared utilities for the MindMate Wellness System.
 *
 * Provides:
 *   - Risk thresholds and level classification (RISK_THRESHOLDS, getRiskLevel)
 *   - Wellness status mapping (getWellnessStatus)
 *   - Standard color maps (RISK_LEVEL_STYLES, WELLNESS_STATUS_STYLES)
 *   - Shared risk score formula (computeRiskScore)
 *   - Date formatters (fmtDate, fmtDatetime)
 *   - Real-time Firestore subscriptions for students and wellness
 *   - resolveStudents  joins module records to a live student map
 *
 * All student demographic data lives in the Firestore `students` collection.
 * All wellness data lives in the Firestore `student_wellness` collection.
 * studentId is the universal primary relationship key.
 */

import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from './firebase';

//  Standard Risk Thresholds 
//
//   029    Low       (green)
//  3049    Moderate  (amber/yellow)
//  5074    High      (orange)
//  75100   Critical  (red)
//
// Applied identically across ALL wellness modules.

export const RISK_THRESHOLDS = { LOW: 29, MODERATE: 49, HIGH: 74, CRITICAL: 100 };

export function getRiskLevel(score) {
  const s = Number(score) || 0;
  if (s >= 75) return 'Critical';
  if (s >= 50) return 'High';
  if (s >= 30) return 'Moderate';
  return 'Low';
}

export function getWellnessStatus(score) {
  const s = Number(score) || 0;
  if (s >= 80) return 'Intervention Required';
  if (s >= 75) return 'Counseling Required';
  if (s >= 50) return 'Needs Attention';
  if (s >= 30) return 'Monitoring';
  return 'Normal';
}

//  Standard Color Maps 

export const RISK_LEVEL_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200',  dot: 'bg-green-500',  hex: '#16a34a' },
  Moderate: { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200',  dot: 'bg-amber-500',  hex: '#d97706' },
  High:     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', dot: 'bg-orange-500', hex: '#f97316' },
  Critical: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200',    dot: 'bg-red-500',    hex: '#ef4444' },
};

export const WELLNESS_STATUS_STYLES = {
  'Normal':                { text: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200' },
  'Monitoring':            { text: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200'  },
  'Needs Attention':       { text: 'text-amber-700',  bg: 'bg-amber-50',  border: 'border-amber-200' },
  'Counseling Required':   { text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200'},
  'Intervention Required': { text: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-200'   },
};

//  Shared Risk Score Formula 
//
// Component weights (must sum to 1.00):
//   chatbot          0.20
//   journal          0.15
//   mood (risk)      0.10   mood risk = 100  rawMoodScore
//   selfAssessment   0.25
//   teacherReferral  0.15
//   mindSpace        0.15
//
// All component scores are 0100 risk values (higher = worse).

export function computeRiskScore({
  chatbot = 0, journal = 0, mood = 0,
  selfAssessment = 0, teacherReferral = 0, mindSpace = 0,
} = {}) {
  return Math.round(
    chatbot         * 0.20 +
    journal         * 0.15 +
    mood            * 0.10 +
    selfAssessment  * 0.25 +
    teacherReferral * 0.15 +
    mindSpace       * 0.15
  );
}

//  Shared Date Formatters 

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

//  Real-time Firestore Subscriptions 

/**
 * Subscribes to the `students` Firestore collection (real-time).
 * Mobile app writes student records here on registration/update.
 */
export function subscribeMasterStudents(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'students'), orderBy('fullName')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), studentId: d.id }))),
      err => {
        console.warn('students: Firestore unavailable ', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

/**
 * Subscribes to the `student_wellness` Firestore collection (real-time).
 * One wellness record per student, keyed by studentId.
 */
export function subscribeMasterWellness(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, 'student_wellness'), orderBy('lastUpdated', 'desc')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), wellnessId: d.id }))),
      err => {
        console.warn('student_wellness: Firestore unavailable ', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

//  resolveStudents 
//
// Joins an array of module records to student demographic data.
// `studentMap` must be { [studentId]: { fullName, studentNumber, profilePicture, ... } }.
// Falls back gracefully when no match exists for a given studentId.

export function resolveStudents(items, studentMapOrArray, idField = 'studentId') {
  let map = studentMapOrArray;
  if (Array.isArray(studentMapOrArray)) {
    map = Object.fromEntries(
      studentMapOrArray.map(s => [s.studentId || s.id, s])
    );
  }
  return items.map(item => {
    const s = map?.[item[idField]];
    if (!s) return item;
    return {
      ...item,
      studentName:   s.fullName        || item.studentName,
      studentNumber: s.studentNumber   || item.studentNumber,
      profilePhoto:  s.profilePicture  || item.profilePhoto,
      course:        s.course          || item.course,
      courseAbbr:    s.courseAbbr      || item.courseAbbr,
      yearLevel:     s.yearLevel       || item.yearLevel,
      email:         s.email           || item.email,
    };
  });
}

// Legacy lookup helpers  return null when no local student map is provided.
// Callers should subscribe to Firestore students and maintain their own map.
export function getStudent() { return null; }
export function getWellness() { return null; }
