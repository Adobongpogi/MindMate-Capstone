import {
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../utils/firebase';

const COLLECTION = 'feedback';

/**
 * Save session feedback to Firestore.
 */
export const saveFeedback = async (data) => {
  const ref = collection(db, COLLECTION);
  await addDoc(ref, {
    userId: data.userId,
    appointmentId: data.appointmentId || null,
    rating: data.rating,
    comment: data.comment || '',
    createdAt: serverTimestamp(),
  });
};
