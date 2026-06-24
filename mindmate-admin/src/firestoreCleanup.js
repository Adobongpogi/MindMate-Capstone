import {
  collection, getDocs, query, limit, writeBatch, getCountFromServer,
} from 'firebase/firestore';
import { db } from './firebase';

const BATCH_SIZE = 400;

// Returns document count for a collection (0 on error)
export async function getCollectionCount(colName) {
  try {
    const snap = await getCountFromServer(collection(db, colName));
    return snap.data().count;
  } catch {
    try {
      const snap = await getDocs(query(collection(db, colName), limit(1)));
      if (snap.empty) return 0;
      // getCountFromServer unavailable  fall back to full scan
      const full = await getDocs(collection(db, colName));
      return full.size;
    } catch {
      return 0;
    }
  }
}

// Deletes ALL documents from a Firestore collection in batches.
// Returns total number of deleted documents.
export async function clearCollection(colName, onProgress) {
  let deleted = 0;
  while (true) {
    const snap = await getDocs(query(collection(db, colName), limit(BATCH_SIZE)));
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    deleted += snap.size;
    onProgress?.(deleted);
  }
  return deleted;
}

// Collections that contain test/seeded data to be cleared
export const CLEANUP_COLLECTIONS = [
  { key: 'nlp_alerts',              label: 'NLP Alerts',              description: 'AI-detected mental health alerts' },
  { key: 'teacher_referrals',       label: 'Teacher Referrals',       description: 'Teacher-submitted student concerns' },
  { key: 'student_case_profiles',   label: 'Student Case Profiles',   description: 'Counselor-managed case records' },
  { key: 'counselor_notes',         label: 'Counselor Notes',         description: 'Session and follow-up notes' },
  { key: 'risk_scores',             label: 'Risk Scores',             description: 'Automatic risk scoring records' },
  { key: 'mental_health_analytics', label: 'Mental Health Analytics', description: 'Aggregated analytics documents' },
  { key: 'notifications',           label: 'Admin Notifications',     description: 'System notification log' },
  { key: 'appointments',            label: 'Appointments',            description: 'Counseling session bookings' },
  { key: 'mood_logs',               label: 'Mood Logs',               description: 'Student mood check-in records' },
  { key: 'users',                   label: 'Users / Students',        description: 'Registered student profiles' },
  { key: 'self_assessments',        label: 'Self Assessments',        description: 'Student self-assessment submissions' },
  { key: 'journal_entries',         label: 'Journal Entries',         description: 'Student journal records' },
  { key: 'mindspace_posts',         label: 'MindSpace Posts',         description: 'Community posts' },
  { key: 'chatbot_conversations',   label: 'Chatbot Conversations',   description: 'AI chatbot session logs' },
];
