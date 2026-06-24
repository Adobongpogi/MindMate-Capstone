import {
  collection,
  doc,
  onSnapshot,
  updateDoc,
  setDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import {
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updateProfile as updateAuthProfile,
} from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, auth, storage } from './firebase';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face';

export const DEFAULT_PROFILE_PREFERENCES = {
  twoFactor: true,
  theme: 'Light',
  notifications: true,
  emailNotifications: true,
};

function safeAvatarUrl(url) {
  const u = url || '';
  return typeof u === 'string' && (u.startsWith('http://') || u.startsWith('https://'))
    ? u
    : DEFAULT_AVATAR;
}

export function normalizeAdminProfile(raw, authUser, collectionName, docId) {
  const d = raw || {};
  const role =
    d.role ||
    (collectionName === 'counselors' ? 'Counselor' : 'Super Admin');
  const prefs = { ...DEFAULT_PROFILE_PREFERENCES, ...(d.preferences || {}) };
  const avatar = safeAvatarUrl(
    d.avatar || d.avatarUrl || d.profileImage || authUser?.photoURL
  );
  const name = d.name || d.fullname || authUser?.displayName || 'Admin User';

  return {
    id: docId,
    collection: collectionName,
    uid: d.uid || authUser?.uid || null,
    name,
    fullname: name,
    email: d.email || authUser?.email || 'admin@mindmate.org',
    phone: d.phone || '',
    position: d.position || role,
    role,
    roleLabel: role === 'Counselor' ? 'Counselor Admin' : role,
    bio: d.bio || '',
    avatar,
    profileImage: avatar,
    online: d.status !== 'Inactive',
    status: d.status || 'Active',
    lastLoginAt: d.lastLoginAt || d.lastActive || null,
    lastLoginLabel: d.lastLoginLabel || formatTime(d.lastLoginAt),
    sessions: Array.isArray(d.sessions) ? d.sessions : [],
    preferences: prefs,
    activityLog: Array.isArray(d.activityLog) ? d.activityLog : [],
  };
}

function formatTime(ts) {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch (_) {
    return 'Recently';
  }
}

async function findProfileRef(uid) {
  if (!uid) return null;
  const adminSnap = await getDocs(query(collection(db, 'admins'), where('uid', '==', uid)));
  if (!adminSnap.empty) {
    const d = adminSnap.docs[0];
    return { ref: doc(db, 'admins', d.id), collection: 'admins', id: d.id };
  }
  const cSnap = await getDocs(query(collection(db, 'counselors'), where('uid', '==', uid)));
  if (!cSnap.empty) {
    const d = cSnap.docs[0];
    return { ref: doc(db, 'counselors', d.id), collection: 'counselors', id: d.id };
  }
  const cSnap2 = await getDocs(
    query(collection(db, 'counselors'), where('authUid', '==', uid))
  );
  if (!cSnap2.empty) {
    const d = cSnap2.docs[0];
    return { ref: doc(db, 'counselors', d.id), collection: 'counselors', id: d.id };
  }
  return null;
}

/**
 * Real-time profile listener for signed-in admin/counselor.
 */
export function subscribeAdminProfile(authUser, onData, onError) {
  let unsubDoc = () => {};
  let cancelled = false;

  const setup = async () => {
    try {
      if (!authUser?.uid) {
        onData(
          normalizeAdminProfile({}, null, 'admins', null)
        );
        return;
      }

      const found = await findProfileRef(authUser.uid);
      if (cancelled) return;

      if (!found) {
        onData(
          normalizeAdminProfile(
            {
              email: authUser.email,
              name: authUser.displayName || 'Admin User',
              role: 'Super Admin',
            },
            authUser,
            'admins',
            null
          )
        );
        return;
      }

      unsubDoc = onSnapshot(
        found.ref,
        (snap) => {
          const data = snap.exists() ? snap.data() : {};
          onData(
            normalizeAdminProfile(data, authUser, found.collection, found.id)
          );
        },
        (err) => {
          console.error('profile snapshot error:', err);
          onError?.(err);
        }
      );
    } catch (err) {
      console.error('subscribeAdminProfile failed:', err);
      onError?.(err);
    }
  };

  setup();

  return () => {
    cancelled = true;
    unsubDoc?.();
  };
}

export async function ensureProfileDocument(authUser, role = 'Super Admin') {
  const found = await findProfileRef(authUser.uid);
  if (found) return found;

  const col = role === 'Counselor' ? 'counselors' : 'admins';
  const newRef = doc(collection(db, col));
  await setDoc(newRef, {
    uid: authUser.uid,
    name: authUser.displayName || 'Admin User',
    email: authUser.email,
    role,
    status: 'Active',
    avatar: DEFAULT_AVATAR,
    preferences: DEFAULT_PROFILE_PREFERENCES,
    sessions: [],
    createdAt: serverTimestamp(),
    lastActive: serverTimestamp(),
  });
  return findProfileRef(authUser.uid);
}

export async function saveAdminProfile(profile, updates) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');

  let found = await findProfileRef(user.uid);
  if (!found) {
    const col = updates.role === 'Counselor' ? 'counselors' : 'admins';
    const newRef = doc(collection(db, col));
    await setDoc(newRef, {
      uid: user.uid,
      name: updates.name || 'Admin User',
      email: updates.email || user.email,
      role: updates.role || 'Super Admin',
      phone: updates.phone || '',
      bio: updates.bio || '',
      position: updates.position || updates.role || 'Super Admin',
      status: 'Active',
      avatar: updates.avatar || DEFAULT_AVATAR,
      preferences: profile?.preferences || DEFAULT_PROFILE_PREFERENCES,
      sessions: profile?.sessions || [],
      createdAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    });
    found = { ref: newRef, collection: col, id: newRef.id };
  } else {
    await updateDoc(found.ref, {
      name: updates.name,
      email: updates.email,
      phone: updates.phone || '',
      bio: updates.bio || '',
      position: updates.position || updates.role,
      role: updates.role,
      updatedAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    });
  }

  if (updates.name && user) {
    try {
      await updateAuthProfile(user, { displayName: updates.name });
    } catch (authErr) {
      console.warn('Auth displayName update skipped:', authErr);
    }
  }

  return found;
}

export async function saveProfilePreferences(profile, preferences) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const found = await findProfileRef(user.uid);
  const merged = { ...(profile?.preferences || {}), ...preferences };
  if (found) {
    await updateDoc(found.ref, {
      preferences: merged,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(doc(db, 'adminPreferences', user.uid), {
      uid: user.uid,
      preferences: merged,
      updatedAt: serverTimestamp(),
    });
  }
  return merged;
}

export async function uploadAdminAvatar(file, uid) {
  if (!file || !uid) throw new Error('Invalid file');
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Use JPG, PNG, or WEBP images only.');
  }
  const path = `admin-avatars/${uid}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, file);
  const url = await getDownloadURL(storageRef);
  return url;
}

export async function updateAdminAvatarUrl(avatarUrl) {
  const user = auth.currentUser;
  if (!user) throw new Error('Not signed in');
  const url = safeAvatarUrl(avatarUrl);
  if (url === DEFAULT_AVATAR && avatarUrl) {
    throw new Error('Invalid image URL from storage.');
  }
  const found = await findProfileRef(user.uid);
  if (found) {
    await updateDoc(found.ref, {
      avatar: url,
      avatarUrl: url,
      profileImage: url,
      updatedAt: serverTimestamp(),
      lastActive: serverTimestamp(),
    });
  }
  try {
    if (avatarUrl && String(avatarUrl).startsWith('http')) {
      await updateAuthProfile(user, { photoURL: url });
    }
  } catch (authErr) {
    console.warn('Auth photoURL update skipped (session preserved):', authErr);
  }
  return url;
}

export async function changeAdminPassword(currentPassword, newPassword) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Not signed in');
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

export async function recordLoginSession(deviceLabel = 'Web Browser') {
  const user = auth.currentUser;
  if (!user) return;
  const found = await findProfileRef(user.uid);
  const session = {
    id: `sess_${Date.now()}`,
    device: deviceLabel,
    browser: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 80) : 'Unknown',
    lastLogin: new Date().toISOString(),
    current: true,
  };
  if (found) {
    const snap = await getDocs(query(collection(db, found.collection), where('uid', '==', user.uid)));
    const existing = snap.empty ? [] : snap.docs[0].data().sessions || [];
    const sessions = [session, ...existing.filter((s) => s.id !== session.id)].slice(0, 8);
    await updateDoc(found.ref, {
      sessions,
      lastLoginAt: serverTimestamp(),
      lastLoginLabel: 'Just now',
      lastActive: serverTimestamp(),
    });
  }
}

export async function clearAllSessions() {
  const user = auth.currentUser;
  if (!user) return;
  const found = await findProfileRef(user.uid);
  if (found) {
    await updateDoc(found.ref, {
      sessions: [],
      updatedAt: serverTimestamp(),
    });
  }
}

export async function appendActivity(profile, text) {
  const user = auth.currentUser;
  if (!user) return;
  const found = await findProfileRef(user.uid);
  const entry = { text, time: 'Just now', at: Date.now() };
  if (found) {
    const snap = await getDocs(query(collection(db, found.collection), where('uid', '==', user.uid)));
    const log = snap.empty ? [] : snap.docs[0].data().activityLog || [];
    await updateDoc(found.ref, {
      activityLog: [entry, ...log].slice(0, 10),
    });
  }
}
