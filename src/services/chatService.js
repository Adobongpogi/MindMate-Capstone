import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  limit as fbLimit,
  getDocs,
  onSnapshot,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { db } from '../utils/firebase';
import { analyzeAndStoreStudentRisk } from './nlpRiskService';
import { cleanText } from '../utils/textSanitizer';

const COLLECTION = 'chatMessages';
const ADMIN_CHAT_COLLECTION = 'student_admin_chats';
export const conversationClearedAtKey = (uid) => `@sage_conversation_cleared_at_${uid}`;

/**
 * Save a single chat message to Firestore.
 */
export const saveMessage = async (uid, message) => {
  const ref = collection(db, COLLECTION);
  const saved = await addDoc(ref, {
    userId: uid,
    studentId: uid,
    sender: message.sender, // 'user' or 'bot'
    message: cleanText(message.text),
    timestamp: serverTimestamp(),
  });
  return saved.id;
};

/**
 * Load last N messages for a user (one-time fetch).
 */
export const loadChatHistory = async (uid, count = 50) => {
  const q = query(
    collection(db, COLLECTION),
    where('userId', '==', uid),
    orderBy('timestamp', 'desc'),
    fbLimit(count)
  );
  const snap = await getDocs(q);
  const messages = snap.docs.map((d) => ({
    id: d.id,
    text: cleanText(d.data().message),
    sender: d.data().sender === 'bot' ? 'ai' : d.data().sender,
    timestamp: d.data().timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
  }));
  // Reverse so oldest first
  return messages.reverse();
};

/**
 * Real-time listener for chat messages.
 * Returns an unsubscribe function.
 */
export const subscribeChatMessages = (uid, callback) => {
  const q = query(
    collection(db, COLLECTION),
    where('userId', '==', uid),
    orderBy('timestamp', 'asc')
  );
  return onSnapshot(q, (snap) => {
    const messages = snap.docs.map((d) => ({
      id: d.id,
      text: cleanText(d.data().message),
      sender: d.data().sender === 'bot' ? 'ai' : d.data().sender,
      timestamp: d.data().timestamp?.toDate?.()?.toISOString() || new Date().toISOString(),
    }));
    callback(messages);
  });
};

export const subscribeAdminSageMessages = (uid, email, callback, onError) => {
  const latestByKey = new Map();
  const emit = () => {
    callback(Array.from(latestByKey.values()).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)));
  };
  const normalize = (d) => ({
    id: `admin-${d.id}`,
    adminChatId: d.id,
    conversationId: d.conversationId,
    adminId: d.adminId,
    text: cleanText(d.message),
    sender: 'admin',
    senderLabel: d.senderName || d.adminName || 'MindMate Admin',
    type: 'admin',
    timestamp: d.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
  });
  const listen = (key, q) => onSnapshot(q, (snap) => {
    snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((d) => d.senderRole === 'admin')
      .map(normalize)
      .forEach((message) => latestByKey.set(message.adminChatId, message));
    emit();
  }, (err) => onError?.(err));

  const unsubs = [
    listen('uid', query(collection(db, ADMIN_CHAT_COLLECTION), where('studentId', '==', uid))),
  ];
  if (email) {
    unsubs.push(listen('email', query(collection(db, ADMIN_CHAT_COLLECTION), where('studentEmail', '==', email))));
  }
  return () => unsubs.forEach(unsub => unsub?.());
};

export const sendStudentReplyToAdmin = async (uid, text, adminMessages = [], profile = {}) => {
  const latest = [...adminMessages].reverse().find((message) => message.adminId || message.conversationId);
  if (!latest) return null;
  const adminId = latest.adminId || latest.conversationId?.split('_')?.[1] || 'admin';
  const conversationId = latest.conversationId || `${uid}_${adminId}`;
  const studentName = profile.name || profile.fullName || profile.displayName || profile.studentName || 'Student';
  const studentNumber = profile.studentNumber || profile.studentId || '';
  const studentEmail = profile.email || '';
  const ref = await addDoc(collection(db, ADMIN_CHAT_COLLECTION), {
    conversationId,
    studentId: uid,
    studentName,
    studentEmail,
    studentNumber,
    adminId,
    adminName: 'MindMate Admin',
    senderId: uid,
    senderRole: 'student',
    senderName: studentName,
    message: text.trim(),
    createdAt: serverTimestamp(),
    readBy: [uid],
    status: 'sent',
  });
  await addDoc(collection(db, 'notifications'), {
    title: 'Student replied in Sage',
    message: `${studentName} replied to MindMate Admin in Sage.`,
    type: 'Student Chat',
    priority: 'Medium',
    audience: 'admin',
    read: false,
    status: 'Unread',
    userId: uid,
    createdAt: serverTimestamp(),
    timestamp: Date.now(),
    time: 'Just now',
  }).catch(() => {});
  analyzeAndStoreStudentRisk({
    studentId: uid,
    userId: uid,
    studentName,
    studentNumber,
    source: 'student_chat',
    text,
  }).catch(() => {});
  return ref.id;
};

/**
 * Delete all chat history for a given user safely using batched writes.
 */
export const clearConversation = async (uid) => {
  const clearedAt = new Date().toISOString();
  const q = query(collection(db, COLLECTION), where('userId', '==', uid));
  const snap = await getDocs(q);

  if (!snap.empty) {
    const batch = writeBatch(db);
    snap.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  }

  await AsyncStorage.setItem(conversationClearedAtKey(uid), clearedAt);
  return clearedAt;
};
