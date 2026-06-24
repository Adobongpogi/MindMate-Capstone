/**
 * firestoreMindSpaceManagement.js  MindSpace Management module.
 *
 * Reads live data from mindspace_posts, mindspace_comments,
 * mindspace_reports, and nlp_alerts. Resolves student identities
 * for admin safety review while respecting anonymous display rules.
 */

import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  fmtDate, fmtDatetime, getRiskLevel, RISK_LEVEL_STYLES,
} from './firestoreMaster';
import {
  mergeMasterStudentData, normalizeWellnessStudent, subscribeMasterStudents,
  subscribeWellnessStudents,
} from './firestoreWellness';
import { SEVERITY_STYLES } from './firestoreNLPAlerts';

const POSTS_COL = 'mindspace_posts';
const COMMENTS_COL = 'mindspace_comments';
const REPORTS_COL = 'mindspace_reports';
const NLP_COL = 'nlp_alerts';

export const CRISIS_KEYWORDS = [
  'overwhelmed', 'give up', 'falling apart', "can't take", 'hopeless',
  'suicidal', 'suicide', 'kill myself', 'end my life', 'want to die',
  'self harm', 'self-harm', 'hurt myself', 'not worth living',
];

export const MOOD_EMOJI = {
  Great: '', Good: '', Okay: '', Low: '', Sad: '',
  Stressed: '', Anxious: '', Tired: '',
};

export const POST_STATUS_STYLES = {
  Active:             { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  Flagged:            { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
  'Under Review':     { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200' },
  Reported:           { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
  Hidden:             { text: 'text-slate-600',  bg: 'bg-slate-100',  border: 'border-slate-200' },
  'Counselor Notified': { text: 'text-purple-700', bg: 'bg-purple-100', border: 'border-purple-200' },
};

export const PRIORITY_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  Medium:   { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200' },
  High:     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200' },
  Critical: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
};

export { fmtDate, fmtDatetime, SEVERITY_STYLES, RISK_LEVEL_STYLES };

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sortByNewest(items, tsKey = 'createdAt') {
  return [...items].sort((a, b) => tsMs(b[tsKey]) - tsMs(a[tsKey]));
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

export function detectCrisisKeywords(text) {
  const lower = String(text || '').toLowerCase();
  return CRISIS_KEYWORDS.filter(k => lower.includes(k.toLowerCase()));
}

export function computePostSeverity(post, linkedAlerts = []) {
  const alert = linkedAlerts[0];
  if (alert?.severity) return alert.severity;
  const keywords = detectCrisisKeywords(post?.content);
  if (keywords.some(k => ['suicidal', 'suicide', 'kill myself', 'self harm', 'self-harm'].includes(k))) return 'Critical';
  if (keywords.length >= 2) return 'High';
  if (keywords.length === 1) return 'Moderate';
  if (post?.crisisDetected || post?.flagged || post?.isFlagged) return 'High';
  return 'Low';
}

function buildStudentMap(users, masterStudents) {
  const merged = mergeMasterStudentData(users, masterStudents);
  const map = new Map();
  merged.forEach(s => {
    if (s.id) map.set(String(s.id), s);
    if (s.studentId) map.set(String(s.studentId), s);
  });
  return map;
}

function resolveStudent(studentMap, userId) {
  if (!userId) return null;
  return studentMap.get(String(userId)) || null;
}

function reactionTotal(reactions = {}) {
  if (typeof reactions === 'number') return reactions;
  return Object.values(reactions).reduce((s, n) => s + (Number(n) || 0), 0);
}

function derivePostStatus(raw, linkedAlerts = [], linkedReports = []) {
  const status = raw.status || 'Active';
  if (status === 'Hidden' || status === 'Under Review' || status === 'Counselor Notified') return status;
  if (linkedReports.some(r => (r.status || 'Open') !== 'Resolved')) return 'Reported';
  if (raw.flagged || raw.isFlagged || raw.crisisDetected) return 'Flagged';
  if (linkedAlerts.length) return 'Flagged';
  if (detectCrisisKeywords(raw.content).length) return 'Flagged';
  return status;
}

export function normalizeMindSpacePost(raw, ctx = {}) {
  const d = raw || {};
  const student = resolveStudent(ctx.studentMap, d.userId);
  const linkedAlerts = (ctx.nlpAlerts || []).filter(a =>
    a.postId === d.id
    || (String(a.source || '').toLowerCase().includes('mindspace post') && a.studentId === d.userId
      && String(a.message || '').includes(d.id))
  );
  const linkedReports = (ctx.reports || []).filter(r =>
    r.postId === d.id && (r.contentType === 'post' || !r.contentType)
  );
  const status = derivePostStatus(d, linkedAlerts, linkedReports);
  const severity = computePostSeverity(d, linkedAlerts);
  const reactions = d.reactions || {};
  const crisisKeywords = detectCrisisKeywords(d.content);

  return {
    id: d.id,
    userId: d.userId || null,
    studentName: student?.name || d.displayName || d.userName || 'Student',
    studentNumber: student?.studentId || d.userId || '',
    studentPhoto: student?.avatar || d.photoURL || null,
    isAnonymous: Boolean(d.isAnonymous),
    displayName: d.isAnonymous ? 'Anonymous' : (d.displayName || d.userName || student?.name || 'Student'),
    category: d.category || 'General',
    mood: d.mood || '',
    moodEmoji: MOOD_EMOJI[d.mood] || '',
    content: d.content || '',
    contentPreview: (d.content || '').slice(0, 120),
    crisisKeywords,
    status,
    severity,
    reactions,
    reactionCount: d.totalReactions ?? reactionTotal(reactions),
    commentCount: Number(d.commentCount) || 0,
    askSage: Boolean(d.askSage),
    hugoResponse: d.hugoResponse || null,
    createdAt: d.createdAt,
    createdAtLabel: fmtDatetime(d.createdAt),
    flagged: status === 'Flagged' || status === 'Reported',
    linkedAlertIds: linkedAlerts.map(a => a.id),
    linkedReportIds: linkedReports.map(r => r.id),
    reviewedAt: d.reviewedAt || null,
    source: 'mindspace_posts',
  };
}

export function normalizeMindSpaceComment(raw, ctx = {}) {
  const d = raw || {};
  const post = ctx.postMap?.get(d.postId);
  const student = resolveStudent(ctx.studentMap, d.userId);
  const reactions = d.reactions || {};

  return {
    id: d.id,
    postId: d.postId,
    userId: d.userId || null,
    studentName: student?.name || d.displayName || d.userName || 'Student',
    studentNumber: student?.studentId || d.userId || '',
    studentPhoto: student?.avatar || d.photoURL || null,
    isAnonymous: Boolean(d.isAnonymous),
    displayName: d.isAnonymous ? 'Anonymous' : (d.displayName || d.userName || student?.name || 'Student'),
    postPreview: post?.contentPreview || post?.content?.slice(0, 80) || '',
    content: d.content || d.text || '',
    contentPreview: (d.content || d.text || '').slice(0, 120),
    reactions,
    reactionCount: reactionTotal(reactions),
    status: d.status || 'Active',
    createdAt: d.createdAt,
    createdAtLabel: fmtDatetime(d.createdAt),
    crisisKeywords: detectCrisisKeywords(d.content || d.text),
    source: 'mindspace_comments',
  };
}

export function normalizeMindSpaceReport(raw, ctx = {}) {
  const d = raw || {};
  const post = ctx.postMap?.get(d.postId);
  const comment = ctx.commentMap?.get(d.commentId);
  const reporter = resolveStudent(ctx.studentMap, d.reportedBy || d.userId || d.reporterId);
  const contentPreview = d.contentPreview
    || post?.contentPreview
    || comment?.contentPreview
    || '';
  const reason = d.reason || d.reportReason || d.type || 'Unspecified';
  const priority = d.priority || (
    /self.?harm|suicide|abuse|harassment/i.test(reason) ? 'High'
      : /spam|offensive/i.test(reason) ? 'Low' : 'Medium'
  );

  return {
    id: d.id,
    postId: d.postId || null,
    commentId: d.commentId || null,
    contentType: d.contentType || (d.commentId ? 'comment' : 'post'),
    reportedContent: contentPreview,
    reason,
    reportedBy: reporter?.name || d.reportedByName || d.reporterName || 'Anonymous Reporter',
    reportedById: d.reportedBy || d.userId || d.reporterId || null,
    status: d.status || 'Open',
    priority,
    createdAt: d.createdAt || d.reportedAt,
    createdAtLabel: fmtDatetime(d.createdAt || d.reportedAt),
    source: 'mindspace_reports',
  };
}

function pctChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function countInRange(items, daysAgoStart, daysAgoEnd, tsKey = 'createdAt') {
  const now = Date.now();
  const start = now - daysAgoEnd * 86400000;
  const end = now - daysAgoStart * 86400000;
  return items.filter(i => {
    const t = tsMs(i[tsKey]);
    return t >= start && t < end;
  }).length;
}

function uniqueStudentIds(items, days = null) {
  const cutoff = days ? Date.now() - days * 86400000 : 0;
  const ids = new Set();
  items.forEach(i => {
    if (!i.userId) return;
    if (days && tsMs(i.createdAt) < cutoff) return;
    ids.add(String(i.userId));
  });
  return ids.size;
}

export function buildMindSpaceDashboard(data) {
  const studentMap = buildStudentMap(data.users || [], data.masterStudents || []);
  const rawPosts = sortByNewest(data.posts || []);
  const rawComments = sortByNewest(data.comments || []);
  const rawReports = sortByNewest(data.reports || []);
  const nlpAlerts = data.nlpAlerts || [];

  const ctx = { studentMap, nlpAlerts, reports: rawReports };
  const posts = rawPosts.map(p => normalizeMindSpacePost(p, ctx));
  const postMap = new Map(posts.map(p => [p.id, p]));
  const commentMap = new Map();

  const comments = rawComments.map(c => {
    const norm = normalizeMindSpaceComment(c, { studentMap, postMap });
    commentMap.set(norm.id, norm);
    return norm;
  });

  const reports = rawReports.map(r =>
    normalizeMindSpaceReport(r, { studentMap, postMap, commentMap })
  );

  const flaggedPosts = posts.filter(p => p.flagged || p.status === 'Flagged' || p.status === 'Reported');
  const anonymousPosts = posts.filter(p => p.isAnonymous);

  const postsLast7 = countInRange(posts, 0, 7);
  const postsPrev7 = countInRange(posts, 7, 14);
  const commentsLast7 = countInRange(comments, 0, 7);
  const commentsPrev7 = countInRange(comments, 7, 14);
  const flaggedLast7 = countInRange(flaggedPosts, 0, 7);
  const flaggedPrev7 = countInRange(flaggedPosts, 7, 14);
  const reportsLast7 = countInRange(reports, 0, 7);
  const reportsPrev7 = countInRange(reports, 7, 14);
  const anonLast7 = countInRange(anonymousPosts, 0, 7);
  const anonPrev7 = countInRange(anonymousPosts, 7, 14);
  const activeLast7 = uniqueStudentIds([...posts, ...comments], 7);
  const activePrev7 = uniqueStudentIds(
    [...posts, ...comments].filter(i => {
      const t = tsMs(i.createdAt);
      const now = Date.now();
      return t >= now - 14 * 86400000 && t < now - 7 * 86400000;
    })
  );

  const categoryCounts = {};
  posts.forEach(p => {
    const c = p.category || 'General';
    categoryCounts[c] = (categoryCounts[c] || 0) + 1;
  });
  const mostActiveCategory = Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

  const reasonCounts = {};
  reports.forEach(r => {
    reasonCounts[r.reason] = (reasonCounts[r.reason] || 0) + 1;
  });
  const mostReportedReason = Object.entries(reasonCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

  const moodCounts = {};
  posts.forEach(p => {
    if (!p.mood || p.mood === '') return;
    moodCounts[p.mood] = (moodCounts[p.mood] || 0) + 1;
  });
  const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

  const mindspaceAlerts = nlpAlerts.filter(a =>
    String(a.source || '').toLowerCase().includes('mindspace')
  );

  return {
    summary: {
      totalPosts: { value: posts.length, trend: pctChange(postsLast7, postsPrev7) },
      totalComments: { value: comments.length, trend: pctChange(commentsLast7, commentsPrev7) },
      flaggedPosts: { value: flaggedPosts.length, trend: pctChange(flaggedLast7, flaggedPrev7) },
      reportedContent: { value: reports.length, trend: pctChange(reportsLast7, reportsPrev7) },
      anonymousPosts: { value: anonymousPosts.length, trend: pctChange(anonLast7, anonPrev7) },
      activeStudents: { value: activeLast7, trend: pctChange(activeLast7, activePrev7) },
    },
    posts,
    comments,
    reports,
    flaggedPosts,
    insights: {
      mostActiveCategory,
      mostReportedReason,
      topMood,
      flaggedIncrease: pctChange(flaggedLast7, flaggedPrev7),
      mindspaceAlertCount: mindspaceAlerts.length,
    },
    studentMap,
    isEmpty: posts.length === 0 && comments.length === 0 && reports.length === 0,
  };
}

const EMPTY_DASHBOARD = buildMindSpaceDashboard({
  posts: [], comments: [], reports: [], nlpAlerts: [], users: [], masterStudents: [],
});

export function subscribeMindSpaceManagement(onData, onError) {
  const state = {
    posts: [], comments: [], reports: [], nlpAlerts: [],
    users: [], masterStudents: [],
  };
  const emit = () => onData(buildMindSpaceDashboard(state));
  onData(EMPTY_DASHBOARD);

  const unsubs = [
    subscribeCollection(POSTS_COL, d => { state.posts = d; emit(); }, onError),
    subscribeCollection(COMMENTS_COL, d => { state.comments = d; emit(); }, onError),
    subscribeCollection(REPORTS_COL, d => { state.reports = d; emit(); }, onError),
    subscribeCollection(NLP_COL, d => { state.nlpAlerts = d; emit(); }, onError),
    subscribeWellnessStudents(d => { state.users = d; emit(); }, onError),
    subscribeMasterStudents(d => { state.masterStudents = d; emit(); }, onError),
  ];

  return () => unsubs.forEach(u => { try { u(); } catch {} });
}

//  Write Operations 

export async function updateMindSpacePost(postId, data) {
  await updateDoc(doc(db, POSTS_COL, postId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function hideMindSpacePost(postId) {
  await updateMindSpacePost(postId, { status: 'Hidden' });
}

export async function restoreMindSpacePost(postId) {
  await updateMindSpacePost(postId, { status: 'Active', flagged: false, isFlagged: false });
}

export async function deleteMindSpacePost(postId) {
  await deleteDoc(doc(db, POSTS_COL, postId));
}

export async function markPostReviewed(postId) {
  await updateMindSpacePost(postId, {
    status: 'Under Review',
    reviewedAt: serverTimestamp(),
  });
}

export async function updateMindSpaceComment(commentId, data) {
  await updateDoc(doc(db, COMMENTS_COL, commentId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function hideMindSpaceComment(commentId) {
  await updateMindSpaceComment(commentId, { status: 'Hidden' });
}

export async function deleteMindSpaceComment(commentId) {
  await deleteDoc(doc(db, COMMENTS_COL, commentId));
}

export async function updateMindSpaceReport(reportId, data) {
  await updateDoc(doc(db, REPORTS_COL, reportId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function markReportReviewed(reportId) {
  await updateMindSpaceReport(reportId, { status: 'Reviewed', reviewedAt: serverTimestamp() });
}

export async function createMindSpaceNLPAlert({ post, comment, student, severity, message }) {
  const target = post || comment;
  const preview = (target?.content || '').slice(0, 160);
  const keywords = detectCrisisKeywords(target?.content);
  const sev = severity || computePostSeverity(post || { content: comment?.content }, []);
  const riskScore = sev === 'Critical' ? 90 : sev === 'High' ? 75 : sev === 'Moderate' ? 50 : 25;

  const ref = await addDoc(collection(db, NLP_COL), {
    alertType: post ? 'MindSpace Post Alert' : 'MindSpace Comment Alert',
    message: message || `Admin created NLP alert for MindSpace ${post ? 'post' : 'comment'}: "${preview}"`,
    studentName: student?.name || target?.studentName || 'Student',
    studentId: target?.userId || student?.id || null,
    userId: target?.userId || null,
    postId: post?.id || comment?.postId || null,
    commentId: comment?.id || null,
    severity: sev,
    riskScore,
    riskLevel: getRiskLevel(riskScore),
    priority: sev === 'Critical' || sev === 'High' ? 'High' : 'Medium',
    source: post ? 'MindSpace Post' : 'MindSpace Comment',
    keywords,
    triggerKeywords: keywords,
    status: 'New',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function notifyCounselorForPost(post, student) {
  const { createNotification } = await import('./firestoreService');
  await createNotification({
    title: 'MindSpace Counselor Review',
    message: `A MindSpace post from ${post.isAnonymous ? 'an anonymous student' : (student?.name || 'a student')} requires counselor attention: "${post.contentPreview}"`,
    type: 'Counselor',
    priority: post.severity === 'Critical' ? 'High' : 'Medium',
    studentId: post.userId || student?.id || null,
    audience: 'counselor',
  });
  await updateMindSpacePost(post.id, { status: 'Counselor Notified', counselorNotifiedAt: serverTimestamp() });
}
