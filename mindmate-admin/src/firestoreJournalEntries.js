/**
 * firestoreJournalEntries.js  Journal Entries Management module.
 *
 * Reads live `journal_entries` from the MindMate mobile app.
 * Enforces privacy: full content only when flagged, shared with counselor,
 * or linked to an active student case review.
 */

import {
  collection, onSnapshot, addDoc, updateDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { fmtDate, fmtDatetime, getRiskLevel, RISK_LEVEL_STYLES } from './firestoreMaster';
import {
  mergeMasterStudentData, normalizeWellnessStudent,
  subscribeMasterStudents, subscribeWellnessStudents,
} from './firestoreWellness';

const JOURNALS_COL = 'journal_entries';
const NLP_COL = 'nlp_alerts';
const CASE_PROFILES_COL = 'student_case_profiles';

export const SAFETY_KEYWORDS = [
  'hopeless', 'worthless', 'alone', 'give up', 'tired', 'overwhelmed',
  'anxious', 'depressed', 'burnout', 'self harm', 'self-harm', 'suicide',
  'suicidal', 'kill myself', 'end my life', 'want to die', 'no reason to live',
];

export const MOOD_EMOJI = {
  Great: '', Good: '', Okay: '', Low: '', Sad: '',
  Anxious: '', Stressed: '', Frustrated: '', Overwhelmed: '',
};

export const NLP_STATUS_STYLES = {
  'Pending Scan': { text: 'text-slate-600',  bg: 'bg-slate-100',  border: 'border-slate-200' },
  Clean:          { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  Flagged:        { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
  Reviewed:       { text: 'text-blue-700',   bg: 'bg-blue-100',   border: 'border-blue-200' },
};

export const PRIVACY_STATUS_STYLES = {
  Private:               { text: 'text-slate-600',  bg: 'bg-slate-100',  border: 'border-slate-200', icon: '' },
  'Shared With Counselor': { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', icon: '' },
  'Case Review Access':  { text: 'text-purple-700', bg: 'bg-purple-100', border: 'border-purple-200', icon: '' },
  'Flagged Review':      { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200', icon: '' },
};

export { fmtDate, fmtDatetime, RISK_LEVEL_STYLES };

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sortByNewest(items) {
  return [...items].sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
}

function subscribeCollection(col, onData, onError) {
  try {
    return onSnapshot(
      collection(db, col),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => {
        console.warn(`${col}:`, err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

export function detectFlaggedKeywords(text) {
  const lower = String(text || '').toLowerCase();
  return SAFETY_KEYWORDS.filter(k => lower.includes(k.toLowerCase()));
}

function normalizeMoodTag(mood, tags = []) {
  const moodMap = {
    great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', sad: 'Sad',
    anxious: 'Anxious', stressed: 'Stressed', frustrated: 'Frustrated', overwhelmed: 'Overwhelmed',
  };
  const tagStr = (tags || []).join(' ').toLowerCase();
  if (tagStr.includes('anxiety') || tagStr.includes('#anxiety')) return 'Anxious';
  if (tagStr.includes('stress') || tagStr.includes('#stress')) return 'Stressed';
  if (tagStr.includes('burnout') || tagStr.includes('#burnout')) return 'Overwhelmed';
  if (tagStr.includes('motivation') && ['low', 'sad'].includes(String(mood).toLowerCase())) return 'Frustrated';
  return moodMap[String(mood || '').toLowerCase()] || 'Okay';
}

function computeRiskLevel(flaggedKeywords, moodTag, storedRisk) {
  if (storedRisk && ['Low', 'Moderate', 'High', 'Critical'].includes(storedRisk)) return storedRisk;
  const critical = ['suicide', 'suicidal', 'self harm', 'self-harm', 'kill myself', 'end my life'];
  const high = ['hopeless', 'worthless', 'give up', 'want to die', 'no reason to live'];
  const words = flaggedKeywords.map(w => w.toLowerCase());
  if (words.some(w => critical.some(c => w.includes(c)))) return 'Critical';
  if (words.some(w => high.some(h => w.includes(h))) || words.length >= 3) return 'High';
  if (words.length >= 1) return 'Moderate';
  const lowMoods = ['Low', 'Sad', 'Anxious', 'Stressed', 'Overwhelmed', 'Frustrated'];
  if (lowMoods.includes(moodTag)) return 'Moderate';
  return 'Low';
}

function derivePrivacyStatus({ isPrivate, sharedWithCounselor, isFlagged, caseReviewAccess }) {
  if (isFlagged) return 'Flagged Review';
  if (sharedWithCounselor) return 'Shared With Counselor';
  if (caseReviewAccess) return 'Case Review Access';
  if (isPrivate !== false) return 'Private';
  return 'Private';
}

export function canViewFullJournalEntry(entry) {
  if (!entry) return false;
  return Boolean(
    entry.isFlagged
    || entry.sharedWithCounselor
    || entry.caseReviewAccess
    || entry.nlpStatus === 'Flagged'
    || entry.nlpStatus === 'Reviewed'
    || entry.privacyStatus === 'Shared With Counselor'
    || entry.privacyStatus === 'Case Review Access'
    || entry.privacyStatus === 'Flagged Review'
  );
}

function buildStudentMap(users, masterStudents) {
  const merged = mergeMasterStudentData(users, masterStudents);
  const map = new Map();
  merged.forEach(s => {
    if (s.id) map.set(String(s.id), normalizeWellnessStudent(s));
    if (s.studentId) map.set(String(s.studentId), normalizeWellnessStudent(s));
  });
  return map;
}

export function normalizeJournalEntry(raw, ctx = {}) {
  const d = raw || {};
  const studentId = d.studentId || d.userId || null;
  const student = ctx.studentMap?.get(String(studentId)) || null;
  const content = d.content || d.body || '';
  const tags = Array.isArray(d.tags) ? d.tags : [];
  const scannedKeywords = detectFlaggedKeywords(content);
  const storedKeywords = Array.isArray(d.flaggedKeywords) ? d.flaggedKeywords : [];
  const flaggedKeywords = [...new Set([...storedKeywords, ...scannedKeywords])];
  const isFlagged = Boolean(d.isFlagged || d.flagged || flaggedKeywords.length > 0);
  const moodTag = d.moodTag || normalizeMoodTag(d.mood, tags);
  const sharedWithCounselor = Boolean(d.sharedWithCounselor || d.shareWithCounselor);
  const caseReviewAccess = Boolean(
    d.caseReviewAccess || (ctx.caseStudentIds?.has(String(studentId)) && isFlagged)
  );
  const privacyStatus = d.privacyStatus || derivePrivacyStatus({
    isPrivate: d.isPrivate !== false,
    sharedWithCounselor,
    isFlagged,
    caseReviewAccess,
  });
  const nlpStatus = d.nlpStatus || (isFlagged ? 'Flagged' : (d.nlpScanned ? 'Clean' : 'Pending Scan'));
  const riskLevel = computeRiskLevel(flaggedKeywords, moodTag, d.riskLevel);
  const wordCount = Number(d.wordCount) || content.trim().split(/\s+/).filter(Boolean).length;
  const previewLen = canViewFullJournalEntry({
    isFlagged, sharedWithCounselor, caseReviewAccess, nlpStatus, privacyStatus,
  }) ? 200 : 80;

  return {
    journalId: d.id || d.journalId,
    id: d.id,
    studentId,
    studentName: d.studentName || student?.name || 'Student',
    studentNumber: d.studentNumber || student?.studentId || studentId || '',
    email: d.email || student?.email || '',
    course: d.course || student?.course || '',
    yearLevel: d.yearLevel || student?.yearLevel || '',
    studentPhoto: student?.avatar || null,
    title: d.title || 'Untitled Entry',
    content,
    contentPreview: (d.contentPreview || content).slice(0, previewLen),
    moodTag,
    moodEmoji: MOOD_EMOJI[moodTag] || '',
    tags,
    wordCount,
    privacyStatus,
    nlpStatus,
    riskLevel,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    createdAtLabel: fmtDatetime(d.createdAt),
    sharedWithCounselor,
    isPrivate: d.isPrivate !== false,
    isFlagged,
    flaggedKeywords,
    caseReviewAccess,
    canViewFull: canViewFullJournalEntry({
      isFlagged, sharedWithCounselor, caseReviewAccess, nlpStatus, privacyStatus,
    }),
    isFavorite: Boolean(d.isFavorite),
    reviewedAt: d.reviewedAt || null,
    nlpAlertCreated: Boolean(d.nlpAlertCreated),
    source: 'journal_entries',
  };
}

function pctChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function countInRange(items, daysAgoStart, daysAgoEnd) {
  const now = Date.now();
  const start = now - daysAgoEnd * 86400000;
  const end = now - daysAgoStart * 86400000;
  return items.filter(i => {
    const t = tsMs(i.createdAt);
    return t >= start && t < end;
  }).length;
}

function inDateRange(ts, startDate, endDate) {
  const t = tsMs(ts);
  if (!t) return true;
  if (startDate) {
    const s = new Date(startDate).setHours(0, 0, 0, 0);
    if (t < s) return false;
  }
  if (endDate) {
    const e = new Date(endDate).setHours(23, 59, 59, 999);
    if (t > e) return false;
  }
  return true;
}

export function buildJournalDashboard(data) {
  const studentMap = buildStudentMap(data.users || [], data.masterStudents || []);
  const caseStudentIds = new Set(
    (data.caseProfiles || [])
      .map(p => String(p.studentId || p.id))
      .filter(Boolean)
  );

  const entries = sortByNewest(
    (data.journals || []).map(j => normalizeJournalEntry(j, { studentMap, caseStudentIds }))
  );

  const thisWeek = countInRange(entries, 0, 7);
  const prevWeek = countInRange(entries, 7, 14);
  const flagged = entries.filter(e => e.isFlagged || e.nlpStatus === 'Flagged');
  const shared = entries.filter(e => e.sharedWithCounselor);
  const privateEntries = entries.filter(e => e.privacyStatus === 'Private' && !e.isFlagged);

  const moodCounts = {};
  entries.forEach(e => {
    moodCounts[e.moodTag] = (moodCounts[e.moodTag] || 0) + 1;
  });
  const moodSorted = Object.entries(moodCounts).sort((a, b) => b[1] - a[1]);
  const topMood = moodSorted[0]?.[0] || '';
  const topMoodPct = entries.length
    ? Math.round((moodSorted[0]?.[1] || 0) / entries.length * 100)
    : 0;

  const fourWeeksAgo = Date.now() - 28 * 86400000;
  const recentEntries = entries.filter(e => tsMs(e.createdAt) >= fourWeeksAgo);
  const activeStudents = new Set(recentEntries.map(e => e.studentId).filter(Boolean)).size;
  const avgFrequency = activeStudents
    ? Math.round((recentEntries.length / activeStudents / 4) * 10) / 10
    : 0;

  const tagCounts = {};
  entries.forEach(e => {
    (e.tags || []).forEach(t => {
      const tag = String(t).replace(/^#/, '');
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    });
  });
  const topTags = Object.entries(tagCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }));

  const moodDistribution = Object.entries(moodCounts)
    .map(([name, value]) => ({
      name,
      value,
      pct: entries.length ? Math.round(value / entries.length * 100) : 0,
    }))
    .sort((a, b) => b.value - a.value);

  const dayBuckets = {};
  entries.forEach(e => {
    const key = fmtDate(e.createdAt);
    if (key === '') return;
    dayBuckets[key] = (dayBuckets[key] || 0) + 1;
  });
  const entriesPerDay = Object.entries(dayBuckets)
    .slice(0, 14)
    .reverse()
    .map(([date, count]) => ({ date, count }));

  const lowMoods = new Set(['Low', 'Sad', 'Stressed', 'Anxious', 'Overwhelmed', 'Frustrated']);
  const studentMoodPatterns = {};
  entries.forEach(e => {
    if (!e.studentId || !lowMoods.has(e.moodTag)) return;
    if (!studentMoodPatterns[e.studentId]) {
      studentMoodPatterns[e.studentId] = {
        studentId: e.studentId,
        studentName: e.studentName,
        course: e.course,
        count: 0,
        moods: {},
      };
    }
    studentMoodPatterns[e.studentId].count++;
    studentMoodPatterns[e.studentId].moods[e.moodTag] =
      (studentMoodPatterns[e.studentId].moods[e.moodTag] || 0) + 1;
  });
  const repeatedLowMoodStudents = Object.values(studentMoodPatterns)
    .filter(s => s.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    entries,
    flaggedEntries: flagged,
    sharedEntries: shared,
    privateEntries,
    summary: {
      totalEntries: { value: entries.length, trend: pctChange(thisWeek, prevWeek) },
      entriesThisWeek: { value: thisWeek, trend: pctChange(thisWeek, prevWeek) },
      flaggedEntries: { value: flagged.length, trend: pctChange(countInRange(flagged, 0, 7), countInRange(flagged, 7, 14)) },
      sharedWithCounselor: { value: shared.length, trend: pctChange(countInRange(shared, 0, 7), countInRange(shared, 7, 14)) },
      mostCommonMood: { value: topMood, pct: topMoodPct },
      avgFrequency: { value: avgFrequency },
    },
    analytics: {
      moodDistribution,
      entriesPerDay,
      topTags,
      repeatedLowMoodStudents,
    },
    studentMap,
    isEmpty: entries.length === 0,
  };
}

const EMPTY = buildJournalDashboard({
  journals: [], users: [], masterStudents: [], caseProfiles: [],
});

export function subscribeJournalEntriesManagement(onData, onError) {
  const state = {
    journals: [], users: [], masterStudents: [], caseProfiles: [], nlpAlerts: [],
  };
  const emit = () => onData(buildJournalDashboard(state));
  onData(EMPTY);

  const unsubs = [
    subscribeCollection(JOURNALS_COL, d => { state.journals = d; emit(); }, onError),
    subscribeWellnessStudents(d => { state.users = d; emit(); }, onError),
    subscribeMasterStudents(d => { state.masterStudents = d; emit(); }, onError),
    subscribeCollection(CASE_PROFILES_COL, d => { state.caseProfiles = d; emit(); }, onError),
    subscribeCollection(NLP_COL, d => { state.nlpAlerts = d; emit(); }, onError),
  ];

  return () => unsubs.forEach(u => { try { u(); } catch {} });
}

export function filterJournalEntries(entries, filters = {}) {
  const q = (filters.search || '').toLowerCase();
  return entries.filter(e => {
    const matchSearch = !q
      || (e.studentName || '').toLowerCase().includes(q)
      || (e.studentNumber || '').toLowerCase().includes(q)
      || (e.title || '').toLowerCase().includes(q)
      || (e.tags || []).some(t => String(t).toLowerCase().includes(q));
    const matchMood = !filters.mood || filters.mood === 'All Moods' || e.moodTag === filters.mood;
    const matchPrivacy = !filters.privacy || filters.privacy === 'All Privacy' || e.privacyStatus === filters.privacy;
    const matchNlp = !filters.nlpStatus || filters.nlpStatus === 'All NLP Status' || e.nlpStatus === filters.nlpStatus;
    const matchRisk = !filters.riskLevel || filters.riskLevel === 'All Risk Levels' || e.riskLevel === filters.riskLevel;
    const matchCourse = !filters.course || filters.course === 'All Courses' || e.course === filters.course;
    const matchDate = inDateRange(e.createdAt, filters.startDate, filters.endDate);
    return matchSearch && matchMood && matchPrivacy && matchNlp && matchRisk && matchCourse && matchDate;
  });
}

//  Write Operations 

export async function updateJournalEntryAdmin(journalId, data) {
  await updateDoc(doc(db, JOURNALS_COL, journalId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function markJournalReviewed(entry) {
  await updateJournalEntryAdmin(entry.journalId || entry.id, {
    nlpStatus: 'Reviewed',
    reviewedAt: serverTimestamp(),
  });
}

export async function createJournalNLPAlert(entry, student) {
  const preview = (entry.contentPreview || entry.content || '').slice(0, 160);
  const riskScore = entry.riskLevel === 'Critical' ? 90
    : entry.riskLevel === 'High' ? 75
    : entry.riskLevel === 'Moderate' ? 50 : 25;

  const ref = await addDoc(collection(db, NLP_COL), {
    alertType: 'Journal Entry Alert',
    message: `${student?.name || entry.studentName || 'A student'} journal flagged: "${preview}"`,
    studentName: student?.name || entry.studentName || 'Student',
    studentId: entry.studentId || student?.id || null,
    userId: entry.studentId || null,
    journalId: entry.journalId || entry.id,
    severity: entry.riskLevel === 'Critical' ? 'Critical' : entry.riskLevel === 'High' ? 'High' : 'Moderate',
    riskScore,
    riskLevel: getRiskLevel(riskScore),
    priority: entry.riskLevel === 'Critical' || entry.riskLevel === 'High' ? 'High' : 'Medium',
    source: 'Journal',
    keywords: entry.flaggedKeywords || [],
    triggerKeywords: entry.flaggedKeywords || [],
    status: 'New',
    createdAt: serverTimestamp(),
  });

  await updateJournalEntryAdmin(entry.journalId || entry.id, {
    nlpAlertCreated: true,
    isFlagged: true,
    nlpStatus: 'Flagged',
    flaggedKeywords: entry.flaggedKeywords || [],
    riskLevel: entry.riskLevel,
  });

  return ref.id;
}

export async function notifyCounselorForJournal(entry, student) {
  const { createNotification } = await import('./firestoreService');
  await createNotification({
    title: 'Journal Counselor Review',
    message: `Journal entry from ${student?.name || entry.studentName} requires counselor attention: "${entry.title}"`,
    type: 'Counselor',
    priority: entry.riskLevel === 'Critical' || entry.riskLevel === 'High' ? 'High' : 'Medium',
    studentId: entry.studentId || student?.id || null,
    audience: 'counselor',
  });
}

export async function syncJournalSafetyFlag(entry, student) {
  if (!entry.isFlagged && !(entry.flaggedKeywords || []).length) return null;
  if (entry.nlpAlertCreated) return null;

  await updateJournalEntryAdmin(entry.journalId || entry.id, {
    isFlagged: true,
    nlpStatus: 'Flagged',
    flaggedKeywords: entry.flaggedKeywords,
    riskLevel: entry.riskLevel,
    nlpScanned: true,
  });

  const alertId = await createJournalNLPAlert(entry, student);

  if (entry.riskLevel === 'High' || entry.riskLevel === 'Critical') {
    await notifyCounselorForJournal(entry, student);
  }

  return alertId;
}

const _syncedJournalIds = new Set();

export function queueJournalSafetySync(entries, studentMap) {
  entries.forEach(entry => {
    const id = entry.journalId || entry.id;
    if (!id || _syncedJournalIds.has(id)) return;
    if (!entry.isFlagged || entry.nlpAlertCreated) return;
    _syncedJournalIds.add(id);
    const student = studentMap?.get(String(entry.studentId));
    syncJournalSafetyFlag(entry, student).catch(err => {
      console.warn('journal safety sync:', err?.message);
      _syncedJournalIds.delete(id);
    });
  });
}
