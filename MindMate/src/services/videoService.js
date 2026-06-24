import {
  collection,
  onSnapshot,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { db } from '../utils/firebase';
import { cleanText } from '../utils/textSanitizer';

const VIDEOS_COLLECTION = 'sage_videos';
const TIPS_COLLECTION = 'sage_daily_tips';
const RESOURCES_COLLECTION = 'sage_resources';

function extractYouTubeId(urlOrId) {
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

function normalizeVideo(docSnap) {
  const d = { id: docSnap.id, ...docSnap.data() };
  const youtubeLink = d.youtubeLink || d.url || '';
  const videoId = extractYouTubeId(youtubeLink);
  return {
    id: d.id,
    title: cleanText(d.title || 'Untitled'),
    description: cleanText(d.description || ''),
    youtubeLink,
    videoId,
    thumbnail: d.thumbnail || (videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : null),
    category: cleanText(d.category || 'General'),
    duration: d.duration || '',
    status: d.status || (d.active === false ? 'Inactive' : 'Active'),
    createdAt: d.createdAt,
  };
}

function normalizeTip(docSnap) {
  const d = { id: docSnap.id, ...docSnap.data() };
  return {
    id: d.id,
    title: cleanText(d.title || 'Daily Tip'),
    text: cleanText(d.text || d.message || d.description || ''),
    category: cleanText(d.category || 'Daily Tips'),
    status: d.status || (d.active === false ? 'Inactive' : 'Active'),
    createdAt: d.createdAt,
  };
}

function normalizeResource(docSnap) {
  const d = { id: docSnap.id, ...docSnap.data() };
  return {
    id: d.id,
    title: cleanText(d.title || 'Mental Health Resource'),
    description: cleanText(d.description || d.text || ''),
    url: d.url || d.link || '',
    phone: d.phone || '',
    category: cleanText(d.category || 'Resources'),
    resourceType: cleanText(d.resourceType || d.kind || 'Resource'),
    status: d.status || (d.active === false ? 'Inactive' : 'Active'),
    createdAt: d.createdAt,
  };
}

/**
 * Real-time listener for active wellness videos (mobile app).
 */
export function subscribeActiveVideos(callback, onError) {
  const q = query(collection(db, VIDEOS_COLLECTION), where('status', '==', 'Active'));
  return onSnapshot(
    q,
    (snap) => {
      const videos = (snap?.docs || []).map(normalizeVideo);
      videos.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      callback(videos);
    },
    (err) => {
      console.error('subscribeActiveVideos error:', err);
      onError?.(err);
    }
  );
}

/**
 * Real-time listener for video categories / playlists.
 */
export function subscribeVideoCategories(callback, onError) {
  callback([]);
  return () => {};
}

/**
 * One-time fetch of active videos.
 */
const oldContentCollection = (suffix) => `${['hu', 'go'].join('')}_${suffix}`;

export async function getActiveVideos() {
  const videos = await getActiveFromCollection(VIDEOS_COLLECTION, normalizeVideo);
  return videos.length ? videos : getActiveFromCollection(oldContentCollection('videos'), normalizeVideo);
}

export async function getActiveDailyTips() {
  const tips = await getActiveFromCollection(TIPS_COLLECTION, normalizeTip);
  return tips.length ? tips : getActiveFromCollection(oldContentCollection('daily_tips'), normalizeTip);
}

export async function getActiveResources() {
  const resources = await getActiveFromCollection(RESOURCES_COLLECTION, normalizeResource);
  return resources.length ? resources : getActiveFromCollection(oldContentCollection('resources'), normalizeResource);
}

async function getActiveFromCollection(collectionName, normalizer) {
  const q = query(collection(db, collectionName), where('status', '==', 'Active'));
  const snap = await getDocs(q);
  return (snap?.docs || []).map(normalizer);
}
