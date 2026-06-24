import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';

export const SETTINGS_DOC_ID = 'main';

export const DEFAULT_SETTINGS = {
  general: {
    appName: 'MindMate',
    systemStatus: 'Online',
    maintenanceMode: false,
    timeZone: 'Asia/Manila',
  },
  appointments: {
    duration: '50 Minutes',
    autoConfirmation: true,
    rescheduleLimit: '3 Times',
    bookingAvailability: 'Everyday (6:00 AM - 9:00 PM)',
  },
  notifications: {
    email: true,
    push: true,
    appointmentAlerts: true,
    moodAlerts: true,
  },
  chatbot: {
    aiChatEnabled: true,
    videoSuggestions: true,
    emergencyResponse: true,
  },
  security: {
    adminAccess: 'Super Admin Only',
    sessionTimeout: '30 Minutes',
    passwordRules: 'Standard',
  },
  theme: {
    dashboardTheme: 'Light',
    accentColor: '#16a34a',
    fontSize: 'Medium',
    compactMode: false,
  },
  overview: {
    appVersion: '1.0.0',
    database: 'Connected',
    environment: 'Production',
    lastSynced: 'Just now',
  },
  recentActivity: [
    { text: 'Settings loaded', detail: 'From Firebase', time: 'Just now' },
  ],
};

export function mergeSettings(system = {}, app = {}, admin = {}) {
  const s = system || {};
  const a = app || {};
  const p = admin || {};
  return {
    general: { ...DEFAULT_SETTINGS.general, ...s.general, ...a.general },
    appointments: { ...DEFAULT_SETTINGS.appointments, ...a.appointments },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...a.notifications },
    chatbot: { ...DEFAULT_SETTINGS.chatbot, ...a.chatbot },
    security: { ...DEFAULT_SETTINGS.security, ...s.security },
    theme: { ...DEFAULT_SETTINGS.theme, ...p.theme },
    overview: {
      ...DEFAULT_SETTINGS.overview,
      ...s.overview,
      lastSynced: s.lastSavedLabel || s.overview?.lastSynced || 'Just now',
    },
    recentActivity: Array.isArray(p.recentActivity) && p.recentActivity.length
      ? p.recentActivity
      : DEFAULT_SETTINGS.recentActivity,
    lastSaved: s.lastSaved || null,
    lastSavedLabel: s.lastSavedLabel || null,
  };
}

export function splitSettingsForFirestore(merged) {
  const m = merged || DEFAULT_SETTINGS;
  return {
    system: {
      general: m.general,
      security: m.security,
      overview: m.overview,
      lastSaved: serverTimestamp(),
      lastSavedLabel: new Date().toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    },
    app: {
      appointments: m.appointments,
      notifications: m.notifications,
      chatbot: m.chatbot,
      updatedAt: serverTimestamp(),
    },
    admin: {
      theme: m.theme,
      recentActivity: m.recentActivity || [],
      updatedAt: serverTimestamp(),
    },
  };
}

export function subscribeSettings(onData, onError) {
  let system = {};
  let app = {};
  let admin = {};
  const emit = () => {
    try {
      onData(mergeSettings(system, app, admin));
    } catch (err) {
      console.error('mergeSettings error:', err);
      onError?.(err);
    }
  };

  const unsubs = [];
  try {
    unsubs.push(
      onSnapshot(
        doc(db, 'systemSettings', SETTINGS_DOC_ID),
        (snap) => {
          system = snap.exists() ? snap.data() : {};
          emit();
        },
        (err) => {
          console.error('systemSettings listener:', err);
          onError?.(err);
        }
      )
    );
    unsubs.push(
      onSnapshot(
        doc(db, 'appConfigurations', SETTINGS_DOC_ID),
        (snap) => {
          app = snap.exists() ? snap.data() : {};
          emit();
        },
        (err) => {
          console.error('appConfigurations listener:', err);
          onError?.(err);
        }
      )
    );
    unsubs.push(
      onSnapshot(
        doc(db, 'adminPreferences', SETTINGS_DOC_ID),
        (snap) => {
          admin = snap.exists() ? snap.data() : {};
          emit();
        },
        (err) => {
          console.error('adminPreferences listener:', err);
          onError?.(err);
        }
      )
    );
  } catch (err) {
    console.error('subscribeSettings failed:', err);
    onError?.(err);
    return () => {};
  }

  return () => unsubs.forEach((fn) => {
    try {
      fn?.();
    } catch (_) {
      /* ignore */
    }
  });
}

export async function saveSettings(merged, activityEntry) {
  const { system, app, admin } = splitSettingsForFirestore(merged);
  if (activityEntry) {
    admin.recentActivity = [
      activityEntry,
      ...(admin.recentActivity || []).slice(0, 9),
    ];
  }
  await Promise.all([
    setDoc(doc(db, 'systemSettings', SETTINGS_DOC_ID), system, { merge: true }),
    setDoc(doc(db, 'appConfigurations', SETTINGS_DOC_ID), app, { merge: true }),
    setDoc(doc(db, 'adminPreferences', SETTINGS_DOC_ID), admin, { merge: true }),
  ]);
}

export async function resetSettingsToDefaults() {
  await saveSettings(DEFAULT_SETTINGS, {
    text: 'Settings reset to defaults',
    detail: 'All sections restored',
    time: 'Just now',
  });
}

export function exportSettingsJson(merged) {
  return JSON.stringify(merged || DEFAULT_SETTINGS, null, 2);
}
