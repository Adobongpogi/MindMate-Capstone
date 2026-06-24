import {
  collection, onSnapshot, query, orderBy,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  fmtDate as _fmtDate,
  fmtDatetime as _fmtDatetime,
} from './firestoreMaster';

const COL = 'counselor_notes';

//  Style Maps 

export const NOTE_TYPE_STYLES = {
  'Initial Assessment':          { text: 'text-blue-700',   bg: 'bg-blue-100',   border: 'border-blue-200',   color: '#2563eb', desc: 'First evaluation and initial observation' },
  'Follow-up Note':              { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200',  color: '#d97706', desc: 'Follow-up evaluation and progress update' },
  'Counseling Session Note':     { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200',  color: '#16a34a', desc: 'Session details and discussion notes' },
  'Intervention Plan Note':      { text: 'text-purple-700', bg: 'bg-purple-100', border: 'border-purple-200', color: '#7c3aed', desc: 'Intervention strategies and action plans' },
  'Parent/Teacher Communication':{ text: 'text-teal-700',   bg: 'bg-teal-100',   border: 'border-teal-200',   color: '#0d9488', desc: 'Communication with parents or teachers' },
  'Case Closure Note':           { text: 'text-slate-600',  bg: 'bg-slate-100',  border: 'border-slate-200',  color: '#64748b', desc: 'Case closure and final summary' },
};

export const PRIORITY_STYLES = {
  Low:    { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  Medium: { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200' },
  High:   { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200' },
  Urgent: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
};

export const STATUS_STYLES = {
  'Draft':              { text: 'text-slate-600',  bg: 'bg-slate-100',  border: 'border-slate-200' },
  'Finalized':          { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  'Follow-up Required': { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200' },
  'Archived':           { text: 'text-slate-400',  bg: 'bg-slate-50',   border: 'border-slate-200' },
};

//  Helpers 

export const fmtDate     = _fmtDate;
export const fmtDatetime = _fmtDatetime;

//  Analytics Aggregation 

const NOTE_TYPE_COLORS = {
  'Initial Assessment':           '#2563eb',
  'Follow-up Note':               '#d97706',
  'Counseling Session Note':      '#16a34a',
  'Intervention Plan Note':       '#7c3aed',
  'Parent/Teacher Communication': '#0d9488',
  'Case Closure Note':            '#64748b',
};

export function aggregateCounselorNotes(records) {
  const total = records.length;
  const now   = new Date();

  const thisMonth = records.filter(r => {
    try {
      const d = typeof r.createdAt?.toDate === 'function' ? r.createdAt.toDate() : new Date(r.createdAt);
      return !isNaN(d.getTime()) && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    } catch { return false; }
  }).length;

  const typeCounts = {};
  records.forEach(r => {
    const t = r.noteType || 'Other';
    typeCounts[t] = (typeCounts[t] || 0) + 1;
  });

  const donutData = Object.entries(typeCounts).map(([name, value]) => ({
    name,
    value,
    pct: total > 0 ? Math.round(value / total * 100) : 0,
    color: NOTE_TYPE_COLORS[name] || '#94a3b8',
  }));

  return {
    totalNotes:     total,
    followUpNotes:  records.filter(r => r.status === 'Follow-up Required').length,
    highPrioNotes:  records.filter(r => ['High', 'Urgent'].includes(r.priority)).length,
    notesThisMonth: thisMonth,
    month: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    donutData,
  };
}

//  Firebase Integration 

export function subscribeCounselorNotes(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, COL), orderBy('createdAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
      err => {
        console.warn('counselor_notes: Firestore unavailable ', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

export async function addCounselorNote(data) {
  return addDoc(collection(db, COL), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function updateCounselorNote(id, data) {
  return updateDoc(doc(db, COL, id), { ...data, updatedAt: serverTimestamp() });
}

export async function deleteCounselorNote(id) {
  return deleteDoc(doc(db, COL, id));
}
