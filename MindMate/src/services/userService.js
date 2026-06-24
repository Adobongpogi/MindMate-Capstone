import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  serverTimestamp,
  deleteDoc,
} from 'firebase/firestore';
import { db } from '../utils/firebase';

/**
 * Create a user profile document in Firestore.
 * Called after successful Firebase Auth registration.
 */
export const createUserProfile = async (uid, data) => {
  const userRef = doc(db, 'users', uid);
  await setDoc(userRef, {
    name: data.name || '',
    email: data.email || '',
    studentId: data.studentId || '',
    yearLevel: data.yearLevel || '',
    course: data.course || '',
    phone: data.phone || '',
    createdAt: serverTimestamp(),
  });
};

/**
 * Get user profile from Firestore.
 */
export const getUserProfile = async (uid) => {
  const userRef = doc(db, 'users', uid);
  const snap = await getDoc(userRef);
  if (snap.exists()) {
    return { id: snap.id, ...snap.data() };
  }
  return null;
};

/**
 * Update user profile fields.
 */
export const updateUserProfile = async (uid, data) => {
  const userRef = doc(db, 'users', uid);
  await updateDoc(userRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
};

/**
 * Delete a user profile from Firestore.
 */
export const deleteUserRecord = async (uid) => {
  const userRef = doc(db, 'users', uid);
  await deleteDoc(userRef);
};
