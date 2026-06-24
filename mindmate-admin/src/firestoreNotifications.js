/**
 * firestoreNotifications.js  Notifications module.
 *
 * All notification logic is centralized in firestoreService.js.
 * This file re-exports from the central service for backward compatibility
 * with existing page imports (NotificationsPage, etc.).
 */

export {
  subscribeAdminNotifications as subscribeNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  deleteNotifications,
} from './firestoreService';
