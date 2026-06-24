import {
  collection, onSnapshot, query, where, limit,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
  arrayUnion, getDocs,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  fmtDate as _fmtDate,
  fmtDatetime as _fmtDatetime,
} from './firestoreMaster';
import { getDepartmentLabel } from './departmentOptions';

const COL       = 'teacher_referrals';
const MSGS_COL  = 'teacher_referral_messages';

//  Helpers 

export const fmtDate     = _fmtDate;
export const fmtDatetime = _fmtDatetime;

export function tsToMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

export function relativeTime(ts) {
  if (!ts) return 'Just now';
  try {
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    const diff = Date.now() - d.getTime();
    if (diff < 60000)    return 'Just now';
    if (diff < 3600000)  return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  } catch { return 'Just now'; }
}

//  Style maps 

export const SEVERITY_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200',  hex: '#16a34a' },
  Moderate: { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200',  hex: '#d97706' },
  High:     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200', hex: '#ea580c' },
  Critical: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200',    hex: '#dc2626' },
};

export const STATUS_STYLES = {
  'Draft':                 { text: 'text-slate-600',   bg: 'bg-slate-100',  border: 'border-slate-200'  },
  'New':                   { text: 'text-blue-700',    bg: 'bg-blue-100',   border: 'border-blue-200'   },
  'Under Review':          { text: 'text-amber-700',   bg: 'bg-amber-100',  border: 'border-amber-200'  },
  'Assessment Required':   { text: 'text-purple-700',  bg: 'bg-purple-100', border: 'border-purple-200' },
  'Appointment Scheduled': { text: 'text-green-700',   bg: 'bg-green-100',  border: 'border-green-200'  },
  'Resolved':              { text: 'text-teal-700',    bg: 'bg-teal-100',   border: 'border-teal-200'   },
  'Closed':                { text: 'text-slate-500',   bg: 'bg-slate-100',  border: 'border-slate-200'  },
  'Archived':              { text: 'text-slate-400',   bg: 'bg-slate-50',   border: 'border-slate-100'  },
};

export const CONCERN_TYPES = [
  'Academic Difficulty',
  'Attendance Concern',
  'Emotional Distress',
  'Social Withdrawal',
  'Behavioral Change',
  'Conflict with Classmates',
  'Burnout / Stress',
  'Other',
];

export const SEVERITY_LEVELS = ['Low', 'Moderate', 'High', 'Critical'];

export const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];

// Status groups for filtering
export const PENDING_STATUSES  = ['New', 'Under Review', 'Assessment Required'];
export const RESOLVED_STATUSES = ['Resolved'];
export const ARCHIVED_STATUSES = ['Archived', 'Closed', 'Resolved'];
export const URGENT_SEVERITIES = ['High', 'Critical'];

//  Normalizer 

export function normalizeReferral(raw) {
  const d = raw || {};
  const department = getDepartmentLabel(d, 'N/A');
  return {
    id:                 d.id                || '',
    referralId:         d.referralId        || d.id || '',
    teacherId:          d.teacherId         || '',
    teacherName:        d.teacherName       || 'N/A',
    teacherEmail:       d.teacherEmail      || 'N/A',
    department,
    studentName:        d.studentName       || 'N/A',
    studentNumber:      d.studentNumber     || 'N/A',
    course:             department,
    program:            d.program           || '',
    specialization:     d.specialization    || '',
    yearLevel:          d.yearLevel         || 'N/A',
    subject:            d.subject           || '',
    concernType:        d.concernType       || 'N/A',
    severity:           d.severity          || 'Low',
    dateObserved:       d.dateObserved      || '',
    observationReport:  d.observationReport || d.description || '',
    observedBehavior:   d.observedBehavior  || '',
    attachments:        Array.isArray(d.attachments) ? d.attachments : [],
    status:             d.status            || 'New',
    assignedCounselor:  d.assignedCounselor || null,
    createdAt:          d.createdAt         || null,
    updatedAt:          d.updatedAt         || null,
  };
}

//  Admin subscription (all referrals) 

export function subscribeTeacherReferrals(onData, onError) {
  try {
    // No orderBy  sort client-side to avoid composite index requirement
    return onSnapshot(
      query(collection(db, COL)),
      snap => {
        const sorted = snap.docs
          .map(d => normalizeReferral({ id: d.id, ...d.data() }))
          .sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt)); // newest first
        onData(sorted);
      },
      err => {
        console.warn('teacher_referrals snapshot error:', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) { onData([]); return () => {}; }
}

//  Teacher subscription (own referrals only) 

export function subscribeMyReferrals(teacherId, onData, onError, teacherEmail) {
  if (!teacherId) { onData([]); return () => {}; }

  let byId    = [];
  let byEmail = [];
  let settled = 0;

  function merge() {
    // Deduplicate by doc id, sort newest first
    const map = {};
    [...byId, ...byEmail].forEach(r => { map[r.id] = r; });
    const sorted = Object.values(map).sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt));
    onData(sorted);
  }

  try {
    // Query 1: by teacherId (current standard)
    const unsub1 = onSnapshot(
      query(collection(db, COL), where('teacherId', '==', teacherId)),
      snap => {
        byId = snap.docs.map(d => normalizeReferral({ id: d.id, ...d.data() }));
        merge();
      },
      err => {
        console.warn('subscribeMyReferrals[id] error:', err?.code || err?.message);
        onError?.(err);
      }
    );

    // Query 2: by teacherEmail fallback (for old referrals missing teacherId)
    const email = teacherEmail || '';
    const unsub2 = email
      ? onSnapshot(
          query(collection(db, COL), where('teacherEmail', '==', email)),
          snap => {
            byEmail = snap.docs.map(d => normalizeReferral({ id: d.id, ...d.data() }));
            merge();
          },
          () => {} // non-fatal
        )
      : () => {};

    return () => { unsub1(); unsub2(); };
  } catch (err) {
    console.warn('subscribeMyReferrals setup error:', err?.message);
    onData([]);
    return () => {};
  }
}

//  Messages 

export function normalizeMessage(raw) {
  const d = raw || {};
  return {
    id:          d.id          || '',
    conversationId: d.conversationId || '',
    referralId:  d.referralId  || '',
    senderId:    d.senderId    || '',
    senderName:  d.senderName  || 'Unknown',
    senderRole:  d.senderRole  || 'teacher',
    message:     d.message     || '',
    createdAt:   d.createdAt   || null,
    readBy:      Array.isArray(d.readBy) ? d.readBy : [],
    attachments: Array.isArray(d.attachments) ? d.attachments : [],
  };
}

/** Real-time subscription to messages for a referral conversation */
export function subscribeMessages(conversationId, onData, onError) {
  if (!conversationId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, MSGS_COL),
        where('conversationId', '==', conversationId),
        orderBy('createdAt', 'asc')
      ),
      snap => onData(snap.docs.map(d => normalizeMessage({ id: d.id, ...d.data() }))),
      err  => {
        console.warn('subscribeMessages error:', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) { onData([]); return () => {}; }
}

/** Send a message in a referral conversation */
export async function sendMessage({ conversationId, referralId, senderId, senderName, senderRole, message, attachments = [] }) {
  const ref = await addDoc(collection(db, MSGS_COL), {
    conversationId,
    referralId,
    senderId,
    senderName,
    senderRole,
    message: message.trim(),
    readBy:  [senderId],
    attachments,
    createdAt: serverTimestamp(),
  });
  // Update referral's updatedAt so conversation list sorts correctly
  await updateDoc(doc(db, COL, referralId), {
    updatedAt: serverTimestamp(),
    lastMessage: message.trim().slice(0, 80),
    lastMessageAt: serverTimestamp(),
  });
  return ref;
}

/** Mark all messages in a conversation as read by uid */
export async function markMessagesRead(conversationId, uid) {
  if (!conversationId || !uid) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, MSGS_COL),
        where('conversationId', '==', conversationId)
      )
    );
    const batch = snap.docs.filter(d => !d.data().readBy?.includes(uid));
    await Promise.all(
      batch.map(d => updateDoc(d.ref, { readBy: arrayUnion(uid) }))
    );
  } catch (err) {
    console.warn('markMessagesRead error:', err?.message);
  }
}

/** Count unread messages in a conversation for a given uid */
export function subscribeUnreadCount(conversationId, uid, onCount) {
  if (!conversationId || !uid) { onCount(0); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, MSGS_COL),
        where('conversationId', '==', conversationId)
      ),
      snap => {
        const unread = snap.docs.filter(d => !d.data().readBy?.includes(uid)).length;
        onCount(unread);
      },
      () => onCount(0)
    );
  } catch { onCount(0); return () => {}; }
}

/** Subscribe to the conversation list for a teacher:
 *  Returns one entry per referral that has messages OR is any referral owned by teacher */
export function subscribeConversationList(teacherId, onData, onError) {
  return subscribeMyReferrals(
    teacherId,
    referrals => onData(referrals.filter(r => r.status !== 'Draft')),
    onError
  );
}

//  Writes 

/** Generate a short referral ID like REF-2024-0012 */
function generateReferralId() {
  const year = new Date().getFullYear();
  const rand = String(Math.floor(Math.random() * 9000) + 1000);
  return `REF-${year}-${rand}`;
}

/** Save as draft  no notifications created */
export async function saveDraft(teacherId, data) {
  const payload = {
    ...data,
    teacherId,
    status:    'Draft',
    referralId: generateReferralId(),
    createdAt:  serverTimestamp(),
    updatedAt:  serverTimestamp(),
  };
  return addDoc(collection(db, COL), payload);
}

/** Submit referral  sets status to New */
export async function submitReferral(teacherId, data) {
  const referralId = generateReferralId();
  const payload = {
    ...data,
    teacherId,
    referralId,
    status:    'New',
    createdAt:  serverTimestamp(),
    updatedAt:  serverTimestamp(),
  };
  return addDoc(collection(db, COL), payload);
}

/** Promote a draft to submitted */
export async function submitDraft(draftId) {
  return updateDoc(doc(db, COL, draftId), {
    status:    'New',
    updatedAt: serverTimestamp(),
  });
}

/** Update referral status */
export async function updateReferralStatus(id, status) {
  return updateDoc(doc(db, COL, id), { status, updatedAt: serverTimestamp() });
}

/** Archive a referral */
export async function archiveReferral(id) {
  return updateReferralStatus(id, 'Archived');
}

/** Delete a draft */
export async function deleteDraft(id) {
  return deleteDoc(doc(db, COL, id));
}

/** Generic create (kept for admin-side compat) */
export async function createReferral(data) {
  return addDoc(collection(db, COL), {
    ...data,
    referralId: generateReferralId(),
    status: data.status || 'New',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}
