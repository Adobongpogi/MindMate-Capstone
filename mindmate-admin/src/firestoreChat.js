/**
 * firestoreChat.js
 *
 * Messenger-style real-time chat between Teacher and Admin/Counselor.
 * Collection: `teacher_referral_messages`
 *
 * NOTE: Queries intentionally avoid orderBy() on compound queries so that
 * no composite Firestore index is required. Results are sorted client-side.
 *
 * Document schema:
 *   referralId   links to teacher_referrals
 *   senderId     UID of sender
 *   senderName   display name
 *   senderRole   'teacher' | 'counselor' | 'admin'
 *   receiverId   UID of receiver
 *   message      text
 *   createdAt    serverTimestamp()
 *   read         boolean
 */

import {
  collection, onSnapshot, query, where,
  addDoc, updateDoc, getDocs, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

const COL = 'teacher_referral_messages';

//  Helpers 

export function relativeTime(ts) {
  if (!ts) return '';
  try {
    const d    = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    const diff = Date.now() - d.getTime();
    if (diff < 60000)    return 'Just now';
    if (diff < 3600000)  return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch { return ''; }
}

function tsToMs(ts) {
  if (!ts) return 0;
  if (typeof ts?.toMillis === 'function') return ts.toMillis();
  if (typeof ts?.toDate  === 'function') return ts.toDate().getTime();
  return new Date(ts).getTime() || 0;
}

export function normalizeMsg(raw) {
  const d = raw || {};
  return {
    id:         d.id         || '',
    referralId: d.referralId || '',
    senderId:   d.senderId   || '',
    senderName: d.senderName || 'Unknown',
    senderRole: d.senderRole || 'teacher',
    receiverId: d.receiverId || '',
    message:    d.message    || '',
    createdAt:  d.createdAt  || null,
    read:       d.read       === true,
  };
}

// Sort helper  oldest first
function sortAsc(msgs) {
  return [...msgs].sort((a, b) => tsToMs(a.createdAt) - tsToMs(b.createdAt));
}

// Sort helper  newest first
function sortDesc(msgs) {
  return [...msgs].sort((a, b) => tsToMs(b.createdAt) - tsToMs(a.createdAt));
}

//  Real-time subscription for a single referral conversation 
// Uses only where()  no orderBy()  to avoid composite index requirement.
// Client sorts ascending by createdAt.

export function subscribeConversation(referralId, onData, onError) {
  if (!referralId) { onData([]); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, COL),
        where('referralId', '==', referralId)
        // NO orderBy  sorted client-side below
      ),
      snap => {
        const msgs = sortAsc(
          snap.docs.map(d => normalizeMsg({ id: d.id, ...d.data() }))
        );
        console.log(`[Chat] ${msgs.length} messages for referral ${referralId}`);
        onData(msgs);
      },
      err => {
        console.error('[Chat] subscribeConversation error:', err.code, err.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    console.error('[Chat] setup error:', err);
    onData([]);
    return () => {};
  }
}

//  Send a message 

export async function sendChatMessage({
  referralId, senderId, senderName, senderRole, receiverId, message,
}) {
  console.log('[Chat] Sending message:', { referralId, senderId, senderRole, message });

  if (!referralId) throw new Error('sendChatMessage: referralId is required');
  if (!senderId)   throw new Error('sendChatMessage: senderId is required');
  if (!message?.trim()) throw new Error('sendChatMessage: message is empty');

  const ref = await addDoc(collection(db, COL), {
    referralId,
    senderId,
    senderName:  senderName  || 'User',
    senderRole:  senderRole  || 'teacher',
    receiverId:  receiverId  || '',
    message:     message.trim(),
    read:        false,
    createdAt:   serverTimestamp(),
  });
  console.log('[Chat] Message saved with ID:', ref.id);
  return ref;
}

//  Mark messages read 

export async function markChatRead(referralId, receiverUid) {
  if (!referralId || !receiverUid) return;
  try {
    const snap = await getDocs(
      query(
        collection(db, COL),
        where('referralId', '==', referralId),
        where('receiverId', '==', receiverUid),
        where('read', '==', false)
      )
    );
    await Promise.all(snap.docs.map(d => updateDoc(d.ref, { read: true })));
  } catch (err) {
    console.warn('[Chat] markChatRead error:', err?.message);
  }
}

//  Per-conversation unread count 

export function subscribeConvUnread(referralId, receiverUid, onCount) {
  if (!referralId || !receiverUid) { onCount(0); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, COL),
        where('referralId',  '==', referralId),
        where('receiverId',  '==', receiverUid),
        where('read',        '==', false)
      ),
      snap => onCount(snap.size),
      ()   => onCount(0)
    );
  } catch { onCount(0); return () => {}; }
}

//  Total unread for a user across all conversations 

export function subscribeTotalUnread(receiverUid, onCount) {
  if (!receiverUid) { onCount(0); return () => {}; }
  try {
    return onSnapshot(
      query(
        collection(db, COL),
        where('receiverId', '==', receiverUid),
        where('read',       '==', false)
      ),
      snap => onCount(snap.size),
      ()   => onCount(0)
    );
  } catch { onCount(0); return () => {}; }
}

//  Last message per referral (conversation list preview) 
// No orderBy()  sorts client-side, picks first (newest).

export function subscribeLastMessages(referralIds, onData) {
  if (!referralIds?.length) { onData({}); return () => {}; }

  const unsubs = [];
  const map    = {};

  referralIds.forEach(rid => {
    const unsub = onSnapshot(
      query(
        collection(db, COL),
        where('referralId', '==', rid)
        // NO orderBy
      ),
      snap => {
        const sorted = sortDesc(
          snap.docs.map(d => normalizeMsg({ id: d.id, ...d.data() }))
        );
        map[rid] = sorted[0] || null;
        onData({ ...map });
      },
      err => console.warn(`[Chat] lastMessages[${rid}]:`, err?.code)
    );
    unsubs.push(unsub);
  });

  return () => unsubs.forEach(u => u());
}
