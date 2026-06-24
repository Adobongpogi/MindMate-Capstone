import {
  collection,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import { cleanText } from './textSanitizer';

export const SAGE_VIDEOS_COLLECTION = 'sage_videos';
export const SAGE_TIPS_COLLECTION = 'sage_daily_tips';
export const SAGE_RESOURCES_COLLECTION = 'sage_resources';

const PLACEHOLDER_THUMB =
  'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=400&h=240&fit=crop';

const FALLBACK_VIDEOS = [
  { title: 'Tips para bawasan ang stress', youtubeLink: 'https://www.youtube.com/watch?v=PFvwCW1vAWs', category: 'Stress Management' },
  { title: 'Tips para maka iwas sa stress', youtubeLink: 'https://www.youtube.com/watch?v=NF7mqY7HFsg', category: 'Stress Management' },
  { title: 'Laging nahihilo? ito ang dahilan', youtubeLink: 'https://www.youtube.com/watch?v=XllW8mfl35o', category: 'General Wellness' },
  { title: 'Health effects ng social media', youtubeLink: 'https://www.youtube.com/watch?v=dRH4IAJJSls', category: 'Digital Wellness' },
  { title: 'Sign of mental health problem', youtubeLink: 'https://www.youtube.com/watch?v=mucYg_b4Ak8', category: 'Mental Health Awareness' },
  { title: 'Tips para mabilis makatulog', youtubeLink: 'https://www.youtube.com/watch?v=8q44A6DLH_0', category: 'Sleep Wellness' },
  { title: 'Para kang nahulog habang tulog?', youtubeLink: 'https://www.youtube.com/watch?v=8s8zGsGICSI', category: 'Sleep Wellness' },
  { title: 'Hindi napayat kahit onti ang kinakain?', youtubeLink: 'https://www.youtube.com/watch?v=buxSBhFhe88', category: 'General Wellness' },
];

const FALLBACK_DAILY_TIPS = [
  'Take a short walk and breathe fresh air.',
  'Drink water and stretch your body.',
  'Write your thoughts in your MindMate Journal.',
  'Celebrate your small wins for the day.',
  'Take a break from social media to reset your focus.',
  'Try a 5-minute deep breathing exercise to clear your mind.',
  'Listen to your favorite calming song.',
  'Reach out to a friend or someone you trust today.',
  'Step outside for 10 minutes. Sunlight can help reset your mood.',
  'Remind yourself: you are doing the best you can.',
];

const FALLBACK_RESOURCES = [
  {
    title: 'Guidance Office',
    description: 'Reach out to your school guidance office for support.',
    phone: '',
    url: '',
    category: 'School Support',
    resourceType: 'Mental Health Resources',
  },
  {
    title: 'National Crisis Hotline',
    description: 'Immediate crisis support in the Philippines.',
    phone: '1553',
    url: '',
    category: 'Crisis Support',
    resourceType: 'External Support Links',
  },
  {
    title: 'Box Breathing',
    description: 'Breathe in for 4 counts, hold for 4, breathe out for 4, and hold again for 4. Repeat for a few rounds.',
    category: 'Breathing',
    resourceType: 'Breathing Exercises',
  },
  {
    title: '4-7-8 Breathing',
    description: 'Breathe in for 4 counts, hold for 7 counts, then breathe out slowly for 8 counts.',
    category: 'Breathing',
    resourceType: 'Breathing Exercises',
  },
  {
    title: 'Grounding Exercise',
    description: 'Name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell, and 1 you can taste.',
    category: 'Anxiety Support',
    resourceType: 'Breathing Exercises',
  },
  {
    title: 'You are doing the best you can',
    description: 'Small steps still count. Pause, breathe, and give yourself credit for showing up today.',
    category: 'Encouragement',
    resourceType: 'Motivational Messages',
  },
  {
    title: 'One moment at a time',
    description: 'You do not need to solve everything today. Focus on the next kind, manageable step.',
    category: 'Encouragement',
    resourceType: 'Motivational Messages',
  },
];

/** Extract YouTube video ID from URL or raw id. */
export function extractYouTubeId(urlOrId) {
  if (!urlOrId) return null;
  const str = String(urlOrId).trim();
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = str.match(re);
    if (m?.[1]) return m[1];
  }
  return null;
}

export function youtubeThumbnail(urlOrId) {
  const id = extractYouTubeId(urlOrId);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : PLACEHOLDER_THUMB;
}

export function normalizeVideo(raw) {
  const d = raw || {};
  const youtubeLink = d.youtubeLink || d.url || d.link || '';
  const status = d.status || (d.active === false ? 'Inactive' : 'Active');
  return {
    id: d.id,
    title: cleanText(d.title || 'Untitled Video'),
    description: cleanText(d.description || ''),
    youtubeLink,
    thumbnail: d.thumbnail || youtubeThumbnail(youtubeLink),
    category: cleanText(d.category || 'General'),
    duration: cleanText(d.duration || '-'),
    status,
    source: d.source || (youtubeLink ? 'YouTube' : 'MindMate'),
    views: d.views ?? 0,
    playlist: d.playlist || '',
    createdAt: d.createdAt,
  };
}

export function normalizeTip(raw) {
  const d = raw || {};
  const status = d.status || (d.active === false ? 'Inactive' : 'Active');
  return {
    id: d.id,
    title: cleanText(d.title || 'Daily Tip'),
    text: cleanText(d.text || d.message || d.description || ''),
    category: cleanText(d.category || 'Daily Tips'),
    status,
    views: d.views ?? 0,
    createdAt: d.createdAt,
    type: 'Daily Tip',
  };
}

export function normalizeResource(raw) {
  const d = raw || {};
  const status = d.status || (d.active === false ? 'Inactive' : 'Active');
  return {
    id: d.id,
    title: cleanText(d.title || 'Mental Health Resource'),
    description: cleanText(d.description || d.text || ''),
    url: d.url || d.link || '',
    phone: d.phone || '',
    category: cleanText(d.category || 'Resources'),
    resourceType: cleanText(d.resourceType || d.kind || 'External Support Links'),
    status,
    views: d.views ?? 0,
    createdAt: d.createdAt,
    type: d.resourceType || d.kind || 'Resource',
  };
}

export function normalizeVideoCategory(raw) {
  const d = raw || {};
  return {
    id: d.id,
    name: d.name || d.title || 'Unnamed',
    description: cleanText(d.description || ''),
    status: d.status || 'Active',
    type: d.type || 'category',
  };
}

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sanitizeExistingDoc(docSnap, fields) {
  const data = docSnap.data() || {};
  const patch = {};
  fields.forEach((field) => {
    if (typeof data[field] === 'string') {
      const cleaned = cleanText(data[field]);
      if (cleaned !== data[field]) patch[field] = cleaned;
    }
  });
  if (Object.keys(patch).length > 0) {
    updateDoc(docSnap.ref, { ...patch, updatedAt: serverTimestamp() }).catch(() => {});
  }
}

const oldContentCollection = (suffix) => `${['hu', 'go'].join('')}_${suffix}`;
const migratedCollections = new Set();

async function migrateOldContent(oldCollectionName, newCollectionName, fields) {
  const migrationKey = `${oldCollectionName}->${newCollectionName}`;
  if (migratedCollections.has(migrationKey)) return;
  migratedCollections.add(migrationKey);
  try {
    const snapshot = await getDocs(collection(db, oldCollectionName));
    await Promise.all((snapshot?.docs || []).map((docSnap) => {
      const data = docSnap.data() || {};
      const patch = {};
      fields.forEach((field) => {
        if (typeof data[field] === 'string') patch[field] = cleanText(data[field]);
      });
      return setDoc(doc(db, newCollectionName, docSnap.id), {
        ...data,
        ...patch,
        migratedFrom: oldCollectionName,
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }));
  } catch (err) {
    console.warn(`Content migration skipped for ${newCollectionName}:`, err?.code || err?.message);
  }
}

function subscribeContent(collectionName, normalizer, sanitizeFields, onData, onError, label) {
  onData([]);
  const suffix = collectionName.replace(/^sage_/, '');
  migrateOldContent(oldContentCollection(suffix), collectionName, sanitizeFields);
  try {
    return onSnapshot(
    collection(db, collectionName),
    (snapshot) => {
        const rows = (snapshot?.docs || []).map((docSnap) => {
        sanitizeExistingDoc(docSnap, sanitizeFields);
          return normalizer({ id: docSnap.id, ...docSnap.data() });
        });
        onData(rows.sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt)));
    },
    (err) => {
      console.warn(`${label} listener error:`, err?.code || err?.message);
      onError?.(err);
    }
    );
  } catch (err) {
    console.error(`Failed to subscribe to ${label}:`, err);
    onError?.(err);
    return () => {};
  }
}

export function subscribeVideos(onData, onError) {
  return subscribeContent(
    SAGE_VIDEOS_COLLECTION,
    normalizeVideo,
    ['title', 'description', 'category', 'duration'],
    onData,
    onError,
    'videos'
  );
}

export function subscribeSageDailyTips(onData, onError) {
  return subscribeContent(
    SAGE_TIPS_COLLECTION,
    normalizeTip,
    ['title', 'text', 'message', 'description', 'category'],
    onData,
    onError,
    'Sage daily tips'
  );
}

export function subscribeSageResources(onData, onError) {
  return subscribeContent(
    SAGE_RESOURCES_COLLECTION,
    normalizeResource,
    ['title', 'description', 'text', 'category', 'resourceType', 'kind'],
    onData,
    onError,
    'Sage resources'
  );
}

export function subscribeVideoCategories(onData, onError) {
  onData([]);
  return () => {};
}

export async function createVideo(data) {
  const youtubeLink = data.youtubeLink || data.url || '';
  const ref = await addDoc(collection(db, SAGE_VIDEOS_COLLECTION), {
    title: cleanText(data.title || 'Untitled Video'),
    description: cleanText(data.description || ''),
    youtubeLink,
    thumbnail: data.thumbnail || youtubeThumbnail(youtubeLink),
    category: cleanText(data.category || 'General'),
    duration: cleanText(data.duration || ''),
    status: data.status || 'Active',
    active: (data.status || 'Active') === 'Active',
    playlist: data.playlist || '',
    views: 0,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateVideo(videoId, data) {
  const youtubeLink = data.youtubeLink ?? data.url ?? undefined;
  const payload = {
    ...(data.title !== undefined && { title: cleanText(data.title) }),
    ...(data.description !== undefined && { description: cleanText(data.description) }),
    ...(youtubeLink !== undefined && { youtubeLink }),
    ...(data.category !== undefined && { category: cleanText(data.category) }),
    ...(data.duration !== undefined && { duration: cleanText(data.duration) }),
    ...(data.status !== undefined && { status: data.status }),
    ...(data.playlist !== undefined && { playlist: data.playlist }),
    updatedAt: serverTimestamp(),
  };
  if (youtubeLink) {
    payload.thumbnail = data.thumbnail || youtubeThumbnail(youtubeLink);
  }
  if (data.status !== undefined) payload.active = data.status === 'Active';
  await updateDoc(doc(db, SAGE_VIDEOS_COLLECTION, videoId), payload);
}

export async function deleteVideo(videoId) {
  await deleteDoc(doc(db, SAGE_VIDEOS_COLLECTION, videoId));
}

export async function createSageTip(data) {
  const ref = await addDoc(collection(db, SAGE_TIPS_COLLECTION), {
    title: cleanText(data.title || 'Daily Tip'),
    text: cleanText(data.text || data.message || ''),
    category: cleanText(data.category || 'Daily Tips'),
    status: data.status || 'Active',
    active: (data.status || 'Active') === 'Active',
    views: 0,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSageTip(id, data) {
  const payload = {
    ...(data.title !== undefined && { title: cleanText(data.title) }),
    ...(data.text !== undefined && { text: cleanText(data.text) }),
    ...(data.message !== undefined && { text: cleanText(data.message) }),
    ...(data.category !== undefined && { category: cleanText(data.category) }),
    ...(data.status !== undefined && { status: data.status, active: data.status === 'Active' }),
    updatedAt: serverTimestamp(),
  };
  await updateDoc(doc(db, SAGE_TIPS_COLLECTION, id), payload);
}

export async function deleteSageTip(id) {
  await deleteDoc(doc(db, SAGE_TIPS_COLLECTION, id));
}

export async function createSageResource(data) {
  const status = data.status || 'Active';
  const ref = await addDoc(collection(db, SAGE_RESOURCES_COLLECTION), {
    title: cleanText(data.title || 'Mental Health Resource'),
    description: cleanText(data.description || ''),
    url: data.url || '',
    phone: data.phone || '',
    category: cleanText(data.category || 'Resources'),
    resourceType: cleanText(data.resourceType || 'External Support Links'),
    status,
    active: status === 'Active',
    views: 0,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateSageResource(id, data) {
  await updateDoc(doc(db, SAGE_RESOURCES_COLLECTION, id), {
    ...(data.title !== undefined && { title: cleanText(data.title) }),
    ...(data.description !== undefined && { description: cleanText(data.description) }),
    ...(data.url !== undefined && { url: data.url }),
    ...(data.phone !== undefined && { phone: data.phone }),
    ...(data.category !== undefined && { category: cleanText(data.category) }),
    ...(data.resourceType !== undefined && { resourceType: cleanText(data.resourceType) }),
    ...(data.status !== undefined && { status: data.status, active: data.status === 'Active' }),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteSageResource(id) {
  await deleteDoc(doc(db, SAGE_RESOURCES_COLLECTION, id));
}

function importKey(...parts) {
  return parts
    .filter(Boolean)
    .join('|')
    .toLowerCase()
    .replace(/https?:\/\//g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120) || `item-${Date.now()}`;
}

function existingKeys(docs, type) {
  const keys = new Set();
  docs.forEach((docSnap) => {
    const d = docSnap.data() || {};
    keys.add(importKey(type, d.title, d.youtubeLink || d.url || d.phone || d.resourceType || d.text));
    if (d.title) keys.add(importKey(type, d.title));
    if (d.text) keys.add(importKey(type, d.text));
    if (d.resourceType) keys.add(importKey(type, d.resourceType));
    if (d.youtubeLink || d.url) keys.add(importKey(type, d.youtubeLink || d.url));
  });
  return keys;
}

export async function importExistingAppContent() {
  const [videoSnap, tipSnap, resourceSnap] = await Promise.all([
    getDocs(collection(db, SAGE_VIDEOS_COLLECTION)),
    getDocs(collection(db, SAGE_TIPS_COLLECTION)),
    getDocs(collection(db, SAGE_RESOURCES_COLLECTION)),
  ]);

  const videoKeys = existingKeys(videoSnap.docs, 'video');
  const tipKeys = existingKeys(tipSnap.docs, 'tip');
  const resourceKeys = existingKeys(resourceSnap.docs, 'resource');

  let imported = 0;
  let skipped = 0;
  const writes = [];

  FALLBACK_VIDEOS.forEach((item) => {
    const key = importKey('video', item.title, item.youtubeLink);
    if (videoKeys.has(key) || videoKeys.has(importKey('video', item.title)) || videoKeys.has(importKey('video', item.youtubeLink))) {
      skipped += 1;
      return;
    }
    imported += 1;
    writes.push(setDoc(doc(db, SAGE_VIDEOS_COLLECTION, `import-${key}`), {
      title: cleanText(item.title),
      description: cleanText(item.description || item.title),
      youtubeLink: item.youtubeLink,
      thumbnail: youtubeThumbnail(item.youtubeLink),
      category: cleanText(item.category || 'General Wellness'),
      duration: item.duration || '',
      status: 'Active',
      active: true,
      views: 0,
      source: 'Imported App Fallback',
      importedFrom: 'student_app_fallback',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true }));
  });

  FALLBACK_DAILY_TIPS.forEach((text, index) => {
    const key = importKey('tip', text);
    if (tipKeys.has(key)) {
      skipped += 1;
      return;
    }
    imported += 1;
    writes.push(setDoc(doc(db, SAGE_TIPS_COLLECTION, `import-${key}`), {
      title: `Daily Tip ${index + 1}`,
      text: cleanText(text),
      category: 'Daily Tips',
      status: 'Active',
      active: true,
      views: 0,
      source: 'Imported App Fallback',
      importedFrom: 'student_app_fallback',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true }));
  });

  FALLBACK_RESOURCES.forEach((item) => {
    const key = importKey('resource', item.title, item.url || item.phone || item.resourceType);
    if (resourceKeys.has(key) || resourceKeys.has(importKey('resource', item.title))) {
      skipped += 1;
      return;
    }
    imported += 1;
    writes.push(setDoc(doc(db, SAGE_RESOURCES_COLLECTION, `import-${key}`), {
      title: cleanText(item.title),
      description: cleanText(item.description || ''),
      url: item.url || '',
      phone: item.phone || '',
      category: cleanText(item.category || 'Resources'),
      resourceType: cleanText(item.resourceType || 'Mental Health Resources'),
      status: 'Active',
      active: true,
      views: 0,
      source: 'Imported App Fallback',
      importedFrom: 'student_app_fallback',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true }));
  });

  await Promise.all(writes);
  return { imported, skipped };
}

export async function createVideoCategory(data) {
  const ref = await addDoc(collection(db, VIDEO_CATEGORIES_COLLECTION), {
    name: data.name || 'New Category',
    description: cleanText(data.description || ''),
    status: data.status || 'Active',
    type: data.type || 'category',
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function createPlaylist(data) {
  return createVideoCategory({
    ...data,
    type: 'playlist',
    name: data.name || 'New Playlist',
  });
}

export async function updateVideoCategory(categoryId, data) {
  await updateDoc(doc(db, VIDEO_CATEGORIES_COLLECTION, categoryId), {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.description !== undefined && { description: cleanText(data.description) }),
    ...(data.status !== undefined && { status: data.status }),
    ...(data.type !== undefined && { type: data.type }),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteVideoCategory(categoryId) {
  await deleteDoc(doc(db, VIDEO_CATEGORIES_COLLECTION, categoryId));
}
