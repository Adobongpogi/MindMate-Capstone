import { db } from '../utils/firebase';
import {
  collection, addDoc, updateDoc, deleteDoc, doc,
  onSnapshot, query, where, serverTimestamp,
} from 'firebase/firestore';
import { analyzeAndStoreStudentRisk } from './nlpRiskService';

export const MOOD_CONFIG = {
  great: { emoji: '😊', label: 'Great', color: '#16A34A', bg: '#F0FDF4', score: 5 },
  good:  { emoji: '🙂', label: 'Good',  color: '#3B82F6', bg: '#EFF6FF', score: 4 },
  okay:  { emoji: '😐', label: 'Okay',  color: '#CA8A04', bg: '#FEFCE8', score: 3 },
  low:   { emoji: '😔', label: 'Low',   color: '#EA580C', bg: '#FFF7ED', score: 2 },
  sad:   { emoji: '😭', label: 'Sad',   color: '#7C3AED', bg: '#F5F3FF', score: 1 },
};

const TAG_KEYWORDS = {
  '#school':      ['school', 'class', 'exam', 'grade', 'homework', 'study', 'assignment', 'teacher', 'subject'],
  '#stress':      ['stress', 'stressed', 'overwhelm', 'pressure', 'panic', 'deadline'],
  '#anxiety':     ['anxious', 'anxiety', 'nervous', 'worried', 'scared', 'overthink'],
  '#friends':     ['friend', 'buddy', 'classmate', 'bff', 'hangout', 'together'],
  '#family':      ['family', 'mom', 'dad', 'parent', 'sister', 'brother', 'sibling'],
  '#sleep':       ['sleep', 'tired', 'exhausted', 'insomnia', 'sleepy', 'rest', 'nap'],
  '#motivation':  ['motivated', 'motivation', 'inspired', 'goal', 'achieve', 'dream', 'aspire'],
  '#burnout':     ['burnout', 'burn out', 'drained', 'no energy', 'zapped', 'depleted'],
  '#achievement': ['proud', 'accomplished', 'success', 'passed', 'won', 'finished', 'completed', 'achieved'],
  '#health':      ['exercise', 'workout', 'gym', 'diet', 'sick', 'health', 'wellness', 'walk'],
};

export function suggestTags(content) {
  const lower = content.toLowerCase();
  return Object.entries(TAG_KEYWORDS)
    .filter(([, kws]) => kws.some(k => lower.includes(k)))
    .map(([tag]) => tag)
    .slice(0, 5);
}

function normalizeJournalPrivacy(data = {}) {
  if (data.privacyStatus) return data.privacyStatus;
  if (data.sharedWithCounselor) return 'shared_with_counselor';
  if (data.helpRequested || data.requestCounselorSupport) return 'help_requested';
  if (data.activeCaseId || data.caseReviewAccess) return 'case_review_access';
  return 'private';
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function createJournalEntry(userId, data) {
  const privacyStatus = normalizeJournalPrivacy(data);
  const sharedWithCounselor = privacyStatus === 'shared_with_counselor'
    || privacyStatus === 'help_requested'
    || Boolean(data.sharedWithCounselor);
  const ref = await addDoc(collection(db, 'journal_entries'), {
    userId,
    studentId: data.studentId || userId,
    ...data,
    privacyStatus,
    isPrivate: privacyStatus === 'private',
    sharedWithCounselor,
    helpRequested: privacyStatus === 'help_requested' || Boolean(data.helpRequested),
    activeCaseId: data.activeCaseId || null,
    sharedCounselorIds: Array.isArray(data.sharedCounselorIds) ? data.sharedCounselorIds : [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  analyzeAndStoreStudentRisk({
    studentId: userId,
    userId,
    studentName: data.studentName || data.name,
    source: 'journal',
    text: [data.title, data.content, data.text, data.entry].filter(Boolean).join('\n'),
    metadata: { journalId: ref.id },
  }).catch(() => {});
  return ref;
}

export async function updateJournalEntry(entryId, data) {
  const privacyPatch = data.privacyStatus ? {
    privacyStatus: data.privacyStatus,
    isPrivate: data.privacyStatus === 'private',
    sharedWithCounselor: data.privacyStatus === 'shared_with_counselor'
      || data.privacyStatus === 'help_requested'
      || Boolean(data.sharedWithCounselor),
    helpRequested: data.privacyStatus === 'help_requested' || Boolean(data.helpRequested),
  } : {};
  return updateDoc(doc(db, 'journal_entries', entryId), {
    ...data,
    ...privacyPatch,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteJournalEntry(entryId) {
  return deleteDoc(doc(db, 'journal_entries', entryId));
}

export async function shareJournalEntryWithCounselor(entryId, counselorIds = []) {
  return updateJournalEntry(entryId, {
    privacyStatus: 'shared_with_counselor',
    sharedWithCounselor: true,
    sharedCounselorIds: Array.isArray(counselorIds) ? counselorIds : [],
    sharedAt: serverTimestamp(),
  });
}

export async function stopSharingJournalEntry(entryId) {
  return updateJournalEntry(entryId, {
    privacyStatus: 'private',
    sharedWithCounselor: false,
    helpRequested: false,
    sharedCounselorIds: [],
  });
}

export async function requestJournalGuidanceSupport(entryId) {
  return updateJournalEntry(entryId, {
    privacyStatus: 'help_requested',
    sharedWithCounselor: true,
    helpRequested: true,
    helpRequestedAt: serverTimestamp(),
  });
}

export function subscribeJournalEntries(userId, callback, onError) {
  const q = query(collection(db, 'journal_entries'), where('userId', '==', userId));
  return onSnapshot(q,
    snap => callback(
      snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)),
    ),
    err => { onError?.(err); callback([]); },
  );
}

// ── Gratitude ─────────────────────────────────────────────────────────────────

export async function saveGratitude(userId, items) {
  return addDoc(collection(db, 'journal_gratitude'), {
    userId, items, createdAt: serverTimestamp(),
  });
}

export function subscribeGratitude(userId, callback) {
  return onSnapshot(
    query(collection(db, 'journal_gratitude'), where('userId', '==', userId)),
    snap => callback(
      snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)),
    ),
    () => callback([]),
  );
}

// ── Analytics helpers ─────────────────────────────────────────────────────────

export function computeStreak(entries) {
  if (!entries.length) return 0;
  const dates = new Set(entries.map(e =>
    (e.createdAt?.toDate?.() || new Date()).toDateString()
  ));
  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    if (dates.has(d.toDateString())) streak++;
    else if (i > 0) break;
  }
  return streak;
}

export function getWeeklyMoodData(entries) {
  const today = new Date();
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today); d.setDate(d.getDate() - (6 - i));
    const match = entries.find(e =>
      (e.createdAt?.toDate?.() || new Date(0)).toDateString() === d.toDateString()
    );
    return {
      label: i === 6 ? 'Today' : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()],
      mood: match?.mood || null,
      score: match ? (MOOD_CONFIG[match.mood]?.score ?? null) : null,
    };
  });
}

export function computeAchievements(entries, streak) {
  const a = [];
  if (entries.length >= 1)  a.push({ icon: '📝', title: 'First Entry',   desc: 'Started your journey' });
  if (streak >= 7)          a.push({ icon: '🔥', title: '7 Day Streak',  desc: 'Journaling every day' });
  if (streak >= 30)         a.push({ icon: '🏆', title: '30 Day Streak', desc: 'Incredible habit!' });
  if (entries.length >= 10) a.push({ icon: '🧠', title: 'Reflector',     desc: '10 entries written' });
  if (entries.length >= 20) a.push({ icon: '⭐', title: 'Deep Thinker',  desc: '20 entries written' });
  return a;
}

export function generateWeeklyReflection(entries) {
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
  const week = entries.filter(e => (e.createdAt?.toDate?.() || new Date(0)) >= cutoff);
  if (week.length < 2) return null;

  const moodCounts = {};
  week.forEach(e => { if (e.mood) moodCounts[e.mood] = (moodCounts[e.mood] || 0) + 1; });
  const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'okay';

  const tagCounts = {};
  week.flatMap(e => e.tags || []).forEach(t => { tagCounts[t] = (tagCounts[t] || 0) + 1; });
  const topTag = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '#journal';

  const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const best = [...week].sort((a, b) =>
    (MOOD_CONFIG[b.mood]?.score || 3) - (MOOD_CONFIG[a.mood]?.score || 3)
  )[0];
  const bestDay = DAYS[(best?.createdAt?.toDate?.() || new Date()).getDay()];

  return {
    count: week.length,
    topMood,
    topTag,
    bestDay,
    percent: Math.round(((moodCounts[topMood] || 1) / week.length) * 100),
  };
}
