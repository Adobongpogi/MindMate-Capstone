import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';

const APP_CONFIG_DOC = 'main';

const DEFAULT_APP_CONFIG = {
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
    dailyTips: true,
    emergencyResponse: true,
  },
  general: {
    appName: 'MindMate',
    maintenanceMode: false,
  },
};

let cachedConfig = { ...DEFAULT_APP_CONFIG };

export function getAppConfig() {
  return cachedConfig;
}

/**
 * Real-time app configuration for the mobile app (from admin Settings).
 */
export function subscribeAppSettings(callback, onError) {
  let system = {};
  let app = {};

  const emit = () => {
    const merged = {
      ...DEFAULT_APP_CONFIG,
      general: { ...DEFAULT_APP_CONFIG.general, ...system.general },
      appointments: { ...DEFAULT_APP_CONFIG.appointments, ...app.appointments },
      notifications: { ...DEFAULT_APP_CONFIG.notifications, ...app.notifications },
      chatbot: { ...DEFAULT_APP_CONFIG.chatbot, ...app.chatbot },
      maintenanceMode: system.general?.maintenanceMode ?? false,
      appName: system.general?.appName || 'MindMate',
    };
    cachedConfig = merged;
    callback(merged);
  };

  const handleError = (label, err) => {
    if (err?.code === 'permission-denied') {
      // Expected before user is authenticated — fall back to defaults silently
      emit();
      return;
    }
    console.error(`${label} error:`, err);
    onError?.(err);
  };

  const unsubs = [
    onSnapshot(
      doc(db, 'systemSettings', APP_CONFIG_DOC),
      (snap) => {
        system = snap.exists() ? snap.data() : {};
        emit();
      },
      (err) => handleError('systemSettings (mobile)', err)
    ),
    onSnapshot(
      doc(db, 'appConfigurations', APP_CONFIG_DOC),
      (snap) => {
        app = snap.exists() ? snap.data() : {};
        emit();
      },
      (err) => handleError('appConfigurations (mobile)', err)
    ),
  ];

  return () => unsubs.forEach((u) => u());
}
