import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from './firebase';
import { createNotification } from './firestoreService';

const CHAT_COLLECTION = 'student_admin_chats';
const USERS_COLLECTION = 'users';
const ASSESSMENTS_COLLECTION = 'self_assessments';
const RISK_PROFILE_COLLECTION = 'studentRiskProfile';

function tsMs(value) {
  if (!value) return 0;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  if (typeof value?.toDate === 'function') return value.toDate().getTime();
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

function normalizeStudent(raw) {
  const d = raw || {};
  const name = d.name || d.fullName || d.displayName || d.studentName || 'Unknown Student';
  return {
    id: d.id,
    uid: d.id,
    name,
    studentName: name,
    studentNumber: d.studentNumber || d.studentId || d.studentNo || '',
    studentId: d.studentId || d.studentNumber || d.id,
    email: d.email || d.studentEmail || '',
    department: d.department || d.course || d.program || 'Not set',
    role: String(d.role || '').toLowerCase(),
    avatar: d.avatar || d.profileImage || '',
  };
}

function normalizeMessage(raw) {
  const d = raw || {};
  const senderRole = d.senderRole
    || (['bot', 'ai', 'sage'].includes(String(d.sender || '').toLowerCase()) ? 'sage' : null)
    || (['user', 'student'].includes(String(d.sender || '').toLowerCase()) ? 'student' : null)
    || 'admin';
  const createdAt = d.createdAt || d.timestamp || d.sentAt || d.updatedAt;
  return {
    id: d.id,
    source: d.source || 'student_admin_chats',
    conversationId: d.conversationId || '',
    studentId: d.studentId || d.userId || d.uid || d.studentUID || '',
    studentName: d.studentName || 'Student',
    studentEmail: d.studentEmail || '',
    studentNumber: d.studentNumber || '',
    adminId: d.adminId || '',
    adminName: d.adminName || 'MindMate Admin',
    senderId: d.senderId || '',
    senderRole,
    message: d.message || d.text || d.content || d.prompt || '',
    createdAt,
    createdAtMs: tsMs(createdAt),
    readBy: Array.isArray(d.readBy) ? d.readBy : [],
    status: d.status || 'sent',
  };
}

function conversationIdFor(studentId, adminId) {
  return `${studentId}_${adminId}`;
}

export function subscribeStudentChatStudents(onData, onError) {
  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snap) => {
      const students = snap.docs
        .map(d => normalizeStudent({ id: d.id, ...d.data() }))
        .filter(s => s.role === 'student' || s.role === 'students' || !s.role)
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(students);
    },
    (err) => onError?.(err),
  );
}

export function subscribeStudentAdminMessages(onData, onError) {
  const latestBySource = new Map();
  const emit = () => {
    const deduped = new Map();
    Array.from(latestBySource.values()).flat().forEach((message) => {
      const key = `${message.studentId}:${message.senderRole}:${message.message}:${message.createdAtMs || message.id}`;
      if (message.studentId && message.message) deduped.set(key, message);
    });
    onData(Array.from(deduped.values()).sort((a, b) => a.createdAtMs - b.createdAtMs));
  };

  const listen = (key, ref, source, mapper = data => data) => onSnapshot(
    ref,
    (snap) => {
      latestBySource.set(key, snap.docs.map(d => normalizeMessage(mapper({ id: d.id, source, ...d.data() }, d))));
      emit();
    },
    err => onError?.(err),
  );

  const unsubs = [
    listen('admin', query(collection(db, CHAT_COLLECTION), orderBy('createdAt', 'asc')), 'student_admin_chats'),
    listen('chatMessages', collection(db, 'chatMessages'), 'chatMessages'),
    listen('sage_chats', collection(db, 'sage_chats'), 'sage_chats'),
    listen('chatbot_messages', collection(db, 'chatbot_messages'), 'chatbot_messages'),
    listen('userChatMessages', collectionGroup(db, 'chatMessages'), 'users_chatMessages', (data, docSnap) => ({
      ...data,
      studentId: data.studentId || data.userId || docSnap.ref.parent.parent?.id || '',
    })),
  ];
  return () => unsubs.forEach(unsub => unsub?.());
}

export function subscribeStudentAssessmentSummary(studentId, onData, onError) {
  if (!studentId) return () => {};
  const q = query(collection(db, ASSESSMENTS_COLLECTION), where('studentId', '==', studentId));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data(), createdAtMs: tsMs(d.data().createdAt) }))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(items.slice(0, 5));
    },
    err => onError?.(err),
  );
}

export function subscribeStudentRiskProfile(studentId, onData, onError) {
  if (!studentId) return () => {};
  return onSnapshot(
    doc(db, RISK_PROFILE_COLLECTION, studentId),
    snap => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    err => onError?.(err),
  );
}

export async function sendAdminStudentMessage(student, message) {
  const admin = auth.currentUser;
  const adminId = admin?.uid || 'admin';
  const adminName = admin?.displayName || admin?.email || 'MindMate Admin';
  const conversationId = conversationIdFor(student.id, adminId);
  const payload = {
    conversationId,
    studentId: student.id,
    studentName: student.name || student.studentName || 'Student',
    studentEmail: student.email || '',
    studentNumber: student.studentNumber || student.studentId || '',
    adminId,
    adminName,
    senderId: adminId,
    senderRole: 'admin',
    senderName: 'MindMate Admin',
    message: message.trim(),
    createdAt: serverTimestamp(),
    readBy: [adminId],
    status: 'sent',
  };
  const ref = await addDoc(collection(db, CHAT_COLLECTION), payload);
  await setDoc(doc(db, 'user_notifications', student.id, 'items', ref.id), {
    type: 'sage_admin_message',
    title: 'New message from MindMate Admin',
    message: 'MindMate Admin sent you a message in Sage.',
    meta: { conversationId, chatMessageId: ref.id },
    isRead: false,
    createdAt: serverTimestamp(),
  }).catch(() => {});
  return ref.id;
}

export async function createAdminReplyNotification(student, message) {
  await createNotification({
    title: 'Student replied in Sage',
    message: `${student?.name || 'A student'} replied: ${message.slice(0, 90)}`,
    type: 'Student Chat',
    priority: 'Medium',
    audience: 'admin',
    studentId: student?.id || null,
  });
}
