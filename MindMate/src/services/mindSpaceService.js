import { db } from '../utils/firebase';
import {
  collection, addDoc, getDocs, query, orderBy, limit,
  where, updateDoc, doc, increment, onSnapshot, setDoc,
  deleteDoc, serverTimestamp, getDoc,
} from 'firebase/firestore';

// ── Content Safety ────────────────────────────────────────────────────────────
const BAD_WORDS = [
  'fuck', 'shit', 'bitch', 'asshole', 'bastard', 'crap',
  'puta', 'gago', 'putang', 'bobo', 'tanga', 'ulol', 'kupal',
];

const CRISIS_PHRASES = [
  'suicidal', 'suicide', 'kill myself', 'end my life', 'want to die',
  'no reason to live', 'self harm', 'self-harm', 'cutting myself',
  'hurt myself', 'not worth living', 'rather be dead', 'end it all',
];

export function containsBadWords(text) {
  const lower = text.toLowerCase();
  return BAD_WORDS.some(w => lower.includes(w));
}

export function detectCrisis(text) {
  const lower = text.toLowerCase();
  return CRISIS_PHRASES.some(p => lower.includes(p));
}

// ── Posts ─────────────────────────────────────────────────────────────────────
export async function createPost(data) {
  const { userName, ...rest } = data;
  return await addDoc(collection(db, 'mindspace_posts'), {
    ...rest,
    displayName: userName || null,
    status: 'Active',
    reactions: { support: 0, relate: 0, helpful: 0, strong: 0, hugs: 0 },
    totalReactions: 0,
    commentCount: 0,
    bestAnswerId: null,
    hugoResponse: null,
    createdAt: serverTimestamp(),
  });
}

export function subscribePosts(callback, onError) {
  // Single-field orderBy on createdAt — no composite index needed
  const q = query(
    collection(db, 'mindspace_posts'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  return onSnapshot(
    q,
    snap => { callback(snap.docs.map(d => ({ id: d.id, ...d.data() }))); },
    err => {
      console.warn('subscribePosts error:', err.message);
      if (onError) onError(err);
      else callback([]);
    }
  );
}

export function subscribePost(postId, callback) {
  return onSnapshot(
    doc(db, 'mindspace_posts', postId),
    snap => { if (snap.exists()) callback({ id: snap.id, ...snap.data() }); },
    err => { console.warn('subscribePost error:', err.message); }
  );
}

export async function updateSageResponse(postId, response) {
  await updateDoc(doc(db, 'mindspace_posts', postId), { hugoResponse: response });
}

// ── Reactions ─────────────────────────────────────────────────────────────────
export async function toggleReaction(postId, reactionType, userId) {
  const reactionId = `${postId}_${userId}_${reactionType}`;
  const reactionRef = doc(db, 'mindspace_reactions', reactionId);
  const existing = await getDoc(reactionRef);

  if (existing.exists()) {
    await deleteDoc(reactionRef);
    await updateDoc(doc(db, 'mindspace_posts', postId), {
      [`reactions.${reactionType}`]: increment(-1),
      totalReactions: increment(-1),
    });
    return false;
  }
  await setDoc(reactionRef, { postId, userId, reactionType, createdAt: serverTimestamp() });
  await updateDoc(doc(db, 'mindspace_posts', postId), {
    [`reactions.${reactionType}`]: increment(1),
    totalReactions: increment(1),
  });
  return true;
}

// Uses deterministic doc IDs — no query, no composite index needed
export async function getUserReactions(postId, userId) {
  const types = ['support', 'relate', 'helpful', 'strong', 'hugs'];
  const results = await Promise.all(
    types.map(t => getDoc(doc(db, 'mindspace_reactions', `${postId}_${userId}_${t}`)))
  );
  return types.filter((_, i) => results[i].exists());
}

// ── Save Posts ────────────────────────────────────────────────────────────────
export async function toggleSave(postId, userId) {
  const saveRef = doc(db, 'mindspace_saved', `${postId}_${userId}`);
  const existing = await getDoc(saveRef);
  if (existing.exists()) {
    await deleteDoc(saveRef);
    return false;
  }
  await setDoc(saveRef, { postId, userId, createdAt: serverTimestamp() });
  return true;
}

export async function getUserSavedIds(userId) {
  const q = query(collection(db, 'mindspace_saved'), where('userId', '==', userId));
  const snap = await getDocs(q);
  return snap.docs.map(d => d.data().postId);
}

// ── Comments ──────────────────────────────────────────────────────────────────
export async function createComment(postId, data) {
  const { userName, ...rest } = data;
  const ref = await addDoc(collection(db, 'mindspace_comments'), {
    ...rest,
    displayName: userName || null,
    postId,
    status: 'Active',
    reactions: { support: 0, relate: 0, helpful: 0, strong: 0 },
    createdAt: serverTimestamp(),
  });
  await updateDoc(doc(db, 'mindspace_posts', postId), {
    commentCount: increment(1),
  });
  return ref;
}

// Single-field where() only — no orderBy to avoid composite index requirement.
// Sort by createdAt client-side instead.
export function subscribeComments(postId, callback) {
  const q = query(
    collection(db, 'mindspace_comments'),
    where('postId', '==', postId)
  );
  return onSnapshot(
    q,
    snap => {
      const sorted = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
      callback(sorted);
    },
    err => {
      console.warn('subscribeComments error:', err.message);
      callback([]);
    }
  );
}

export async function toggleCommentReaction(commentId, reactionType, userId) {
  const reactionId = `${commentId}_${userId}_${reactionType}`;
  const reactionRef = doc(db, 'mindspace_comment_reactions', reactionId);
  const existing = await getDoc(reactionRef);

  if (existing.exists()) {
    await deleteDoc(reactionRef);
    await updateDoc(doc(db, 'mindspace_comments', commentId), {
      [`reactions.${reactionType}`]: increment(-1),
    });
    return false;
  }
  await setDoc(reactionRef, { commentId, userId, reactionType, createdAt: serverTimestamp() });
  await updateDoc(doc(db, 'mindspace_comments', commentId), {
    [`reactions.${reactionType}`]: increment(1),
  });
  return true;
}

export async function markBestAnswer(postId, commentId) {
  await updateDoc(doc(db, 'mindspace_posts', postId), { bestAnswerId: commentId });
}
