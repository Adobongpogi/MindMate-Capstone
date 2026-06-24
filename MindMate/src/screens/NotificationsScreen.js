import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, FlatList,
  Animated, PanResponder, TextInput, StatusBar,
  Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import {
  subscribeUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from '../services/notificationService';
import SageMascot from '../components/SageMascot';

// ─── Config ───────────────────────────────────────────────────────────────────

const NOTIF_CONFIG = {
  session_reminder: { icon: 'clock-outline',        color: '#F59E0B', bg: '#FEF3C7', label: 'Session Reminder' },
  booking_update:   { icon: 'calendar-check',        color: '#16A34A', bg: '#DCFCE7', label: 'Booking Update'   },
  feedback_request: { icon: 'star-outline',          color: '#3B82F6', bg: '#DBEAFE', label: 'Feedback Request' },
  sage_ai:          { icon: 'robot-outline',         color: '#8B5CF6', bg: '#EDE9FE', label: 'Sage AI'          },
  journal_reminder: { icon: 'notebook-outline',      color: '#0EA5E9', bg: '#E0F2FE', label: 'Journal Reminder' },
  mindspace:        { icon: 'account-group-outline', color: '#EC4899', bg: '#FCE7F3', label: 'MindSpace'        },
  achievement:      { icon: 'trophy-outline',        color: '#D97706', bg: '#FEF3C7', label: 'Achievement'      },
};

const FILTERS = [
  { key: 'all',          label: 'All'          },
  { key: 'unread',       label: 'Unread',       unreadOnly: true                                 },
  { key: 'appointments', label: 'Appointments', types: ['session_reminder', 'booking_update']    },
  { key: 'sage',         label: 'Sage AI',      types: ['sage_ai']                               },
  { key: 'journal',      label: 'Journal',      types: ['journal_reminder']                      },
  { key: 'mindspace',    label: 'MindSpace',    types: ['mindspace']                             },
  { key: 'achievements', label: 'Achievements', types: ['achievement']                           },
];

const EMPTY_MESSAGES = {
  all:          { emoji: '🔔', title: 'No Notifications Yet',   sub: "You're all caught up! Check back later."          },
  unread:       { emoji: '✓', title: 'All Caught Up!',         sub: 'No unread notifications right now.'               },
  appointments: { emoji: '📅', title: 'No Appointment Updates', sub: 'Booking confirmations and reminders appear here.' },
  sage:         { emoji: '🌿', title: 'No Sage Messages',       sub: 'AI insights and tips from Sage appear here.'      },
  journal:      { emoji: '📚', title: 'No Journal Reminders',   sub: 'Your reminder notifications appear here.'         },
  mindspace:    { emoji: '💬', title: 'No MindSpace Activity',  sub: 'Community replies and mentions appear here.'      },
  achievements: { emoji: '🎯', title: 'No Achievements Yet',    sub: 'Unlock badges by staying consistent on MindMate!' },
};

const SEED = [
  {
    id: 'seed_1', type: 'session_reminder', isRead: false,
    title: 'Session Starting Soon',
    message: 'Your counseling session with Guidance Office starts in 30 minutes. Prepare a quiet space.',
    meta: { counselorName: 'Guidance Office', sessionTime: 'Today, 2:00 PM' },
    createdAt: new Date(Date.now() - 28 * 60000),
  },
  {
    id: 'seed_2', type: 'booking_update', isRead: false,
    title: 'Booking Confirmed ✓',
    message: 'Your session with Guidance Office on June 20 at 10:00 AM has been successfully confirmed.',
    meta: { bookingId: 'MND-20240620', sessionDate: 'Jun 20, 10:00 AM' },
    createdAt: new Date(Date.now() - 2 * 3600000),
  },
  {
    id: 'seed_4', type: 'sage_ai', isRead: false,
    title: 'Sage Has Insights for You',
    message: 'Based on your recent mood check-ins, Sage noticed a pattern and has personalized tips ready.',
    meta: {},
    createdAt: new Date(Date.now() - 3 * 3600000),
  },
  {
    id: 'seed_6', type: 'journal_reminder', isRead: false,
    title: 'Time to Journal',
    message: "You haven't journaled in 2 days. Take 5 minutes to reflect — it helps more than you think.",
    meta: {},
    createdAt: new Date(Date.now() - 8 * 3600000),
  },
  {
    id: 'seed_7', type: 'mindspace', isRead: false,
    title: 'New Reply in MindSpace',
    message: 'Someone replied to your post "Feeling overwhelmed with school..." — tap to see their response.',
    meta: { postPreview: 'Feeling overwhelmed with school...' },
    createdAt: new Date(Date.now() - 5 * 3600000),
  },
  {
    id: 'seed_3', type: 'feedback_request', isRead: true,
    title: 'How Was Your Session?',
    message: "Share your experience from yesterday's session to help improve your care.",
    meta: { sessionDate: 'Yesterday, 3:00 PM' },
    createdAt: new Date(Date.now() - 20 * 3600000),
  },
  {
    id: 'seed_5', type: 'achievement', isRead: true,
    title: '7-Day Streak Unlocked!',
    message: "You've logged your mood for 7 consecutive days. Keep up the great work!",
    meta: { badge: '7-Day Streak', points: '+50 XP' },
    createdAt: new Date(Date.now() - 2 * 86400000),
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(date) {
  if (!date) return '';
  const d = date?.toDate ? date.toDate() : (date instanceof Date ? date : new Date(date));
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'Just now';
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  if (hrs < 48) return 'Yesterday';
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Action Button ────────────────────────────────────────────────────────────

function ActionButton({ item, navigation, closeSwipe }) {
  const go = useCallback((screen, params) => {
    closeSwipe();
    setTimeout(() => {
      if (screen === 'tab') {
        navigation.navigate('Root', params);
      } else {
        navigation.navigate(screen, params);
      }
    }, 100);
  }, [navigation, closeSwipe]);

  const Btn = ({ bg, border, textColor, label, icon, onPress }) => (
    <TouchableOpacity style={[S.actionBtn, { backgroundColor: bg, borderColor: border }]} onPress={onPress}>
      {icon && (
        <MaterialCommunityIcons name={icon} size={12} color={textColor} style={{ marginRight: 4 }} />
      )}
      <Text style={[S.actionBtnText, { color: textColor }]}>{label}</Text>
    </TouchableOpacity>
  );

  switch (item.type) {
    case 'session_reminder':
      return (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn bg="#DCFCE7" border="#16A34A" textColor="#16A34A" label="Join Session" onPress={() => go('JoinSession')} />
          <Btn bg="#F1F5F9" border="#D1D5DB" textColor="#374151" label="View" onPress={() => go('MyAppointments')} />
        </View>
      );
    case 'booking_update':
      return <Btn bg="#DCFCE7" border="#16A34A" textColor="#16A34A" label="View Details" onPress={() => go('MyAppointments')} />;
    case 'feedback_request':
      return <Btn bg="#DBEAFE" border="#3B82F6" textColor="#3B82F6" label="Give Feedback" onPress={() => go('Feedback')} />;
    case 'sage_ai':
      return <Btn bg="#EDE9FE" border="#8B5CF6" textColor="#8B5CF6" label="Open Sage" onPress={() => go('tab', { screen: 'Chatbot' })} />;
    case 'journal_reminder':
      return <Btn bg="#E0F2FE" border="#0EA5E9" textColor="#0EA5E9" label="Open Journal" onPress={() => go('Journal')} />;
    case 'mindspace':
      return <Btn bg="#FCE7F3" border="#EC4899" textColor="#EC4899" label="View Post" onPress={() => go('tab', { screen: 'MindSpace' })} />;
    case 'achievement':
      return <Btn bg="#FEF3C7" border="#F59E0B" textColor="#D97706" label="View Achievement" onPress={() => go('tab', { screen: 'Dashboard' })} />;
    default:
      return null;
  }
}

// ─── Notification Card ────────────────────────────────────────────────────────

const DELETE_W = 80;

function NotificationCard({ item, navigation, onPress, onDelete, onMarkRead }) {
  const pan = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) =>
        Math.abs(dx) > Math.abs(dy) * 1.5 && Math.abs(dx) > 10,
      onPanResponderMove: (_, { dx }) => {
        pan.setValue(Math.max(-DELETE_W, Math.min(0, dx)));
      },
      onPanResponderRelease: (_, { dx }) => {
        if (dx < -(DELETE_W / 2)) {
          Animated.spring(pan, { toValue: -DELETE_W, useNativeDriver: false }).start();
        } else {
          Animated.spring(pan, { toValue: 0, useNativeDriver: false }).start();
        }
      },
    })
  ).current;

  const closeSwipe = useCallback(
    () => Animated.spring(pan, { toValue: 0, useNativeDriver: false }).start(),
    [pan],
  );

  const confirmDelete = () => {
    Alert.alert(
      'Delete Notification',
      'Remove this notification?',
      [
        { text: 'Cancel', style: 'cancel', onPress: closeSwipe },
        { text: 'Delete', style: 'destructive', onPress: () => onDelete(item.id) },
      ],
    );
  };

  const cfg = NOTIF_CONFIG[item.type] || NOTIF_CONFIG.sage_ai;

  return (
    <View style={S.swipeRow}>
      {/* Red delete zone — revealed as card slides left */}
      <View style={S.deleteZone}>
        <TouchableOpacity style={S.deleteBtn} onPress={confirmDelete}>
          <MaterialCommunityIcons name="trash-can-outline" size={22} color="#fff" />
          <Text style={S.deleteBtnLabel}>Delete</Text>
        </TouchableOpacity>
      </View>

      {/* Sliding card */}
      <Animated.View
        style={[S.cardSlide, { transform: [{ translateX: pan }] }]}
        {...panResponder.panHandlers}
      >
        <TouchableOpacity
          style={[S.card, !item.isRead && S.cardUnread]}
          onPress={() => { closeSwipe(); onPress(item); }}
          activeOpacity={0.85}
        >
          {!item.isRead && <View style={S.unreadStripe} />}

          <View style={S.cardBody}>
            {/* Icon + unread dot */}
            <View style={S.iconCol}>
              <View style={[S.iconCircle, { backgroundColor: cfg.bg }]}>
                {item.type === 'sage_ai' ? (
                  <SageMascot size={34} showParticles={false} />
                ) : (
                  <MaterialCommunityIcons name={cfg.icon} size={22} color={cfg.color} />
                )}
              </View>
              {!item.isRead && <View style={S.unreadDot} />}
            </View>

            {/* Text */}
            <View style={S.textCol}>
              <View style={S.topRow}>
                <Text
                  style={[S.cardTitle, !item.isRead && S.cardTitleUnread]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                <Text style={S.timeLabel}>{timeAgo(item.createdAt)}</Text>
              </View>

              <Text style={S.cardMsg} numberOfLines={2}>{item.message}</Text>

              <View style={S.actionsRow}>
                <ActionButton item={item} navigation={navigation} closeSwipe={closeSwipe} />
                {!item.isRead && (
                  <TouchableOpacity style={S.markReadBtn} onPress={() => onMarkRead(item.id)}>
                    <MaterialCommunityIcons name="check-circle-outline" size={13} color="#16A34A" />
                    <Text style={S.markReadText}>Read</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────

function EmptyState({ filter }) {
  const { emoji, title, sub } = EMPTY_MESSAGES[filter] || EMPTY_MESSAGES.all;
  return (
    <View style={S.emptyState}>
      <Text style={S.emptyEmoji}>{emoji}</Text>
      <Text style={S.emptyTitle}>{title}</Text>
      <Text style={S.emptySub}>{sub}</Text>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function NotificationsScreen({ navigation }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState(SEED);
  const [activeFilter, setActiveFilter]   = useState('all');
  const [showSearch, setShowSearch]       = useState(false);
  const [searchQuery, setSearchQuery]     = useState('');

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeUserNotifications(
      user.uid,
      (items) => { if (items.length > 0) setNotifications(items); },
      (err) => console.warn('Notifications error:', err),
    );
    return unsub;
  }, [user]);

  const unreadCount = useMemo(
    () => notifications.filter(n => !n.isRead).length,
    [notifications],
  );

  const filtered = useMemo(() => {
    const fc = FILTERS.find(f => f.key === activeFilter);
    let list = notifications;
    if (fc?.unreadOnly)  list = list.filter(n => !n.isRead);
    else if (fc?.types)  list = list.filter(n => fc.types.includes(n.type));
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(n =>
        n.title?.toLowerCase().includes(q) || n.message?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [notifications, activeFilter, searchQuery]);

  const handleMarkRead = useCallback(async (id) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
    if (user && !id.startsWith('seed_')) markNotificationRead(user.uid, id).catch(() => {});
  }, [user]);

  const handleMarkAllRead = useCallback(async () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    if (user) markAllNotificationsRead(user.uid).catch(() => {});
  }, [user]);

  const handleDelete = useCallback((id) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
    if (user && !id.startsWith('seed_')) deleteNotification(user.uid, id).catch(() => {});
  }, [user]);

  const handleCardPress = useCallback((item) => {
    if (!item.isRead) handleMarkRead(item.id);
  }, [handleMarkRead]);

  const toggleSearch = () => {
    setShowSearch(v => !v);
    setSearchQuery('');
  };

  return (
    <SafeAreaView style={S.safe} edges={['top', 'left', 'right']}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={S.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={S.headerBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1E293B" />
        </TouchableOpacity>

        <View style={S.headerCenter}>
          <Text style={S.headerTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={S.headerBadge}>
              <Text style={S.headerBadgeText}>{unreadCount}</Text>
            </View>
          )}
        </View>

        <View style={S.headerRight}>
          <TouchableOpacity onPress={toggleSearch} style={S.headerBtn}>
            <MaterialCommunityIcons
              name={showSearch ? 'close' : 'magnify'}
              size={22}
              color="#6B7280"
            />
          </TouchableOpacity>
          {unreadCount > 0 && !showSearch && (
            <TouchableOpacity onPress={handleMarkAllRead} style={S.markAllBtn}>
              <Text style={S.markAllText}>Mark all read</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Search bar */}
      {showSearch && (
        <View style={S.searchBar}>
          <MaterialCommunityIcons name="magnify" size={18} color="#9CA3AF" />
          <TextInput
            style={S.searchInput}
            placeholder="Search notifications..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <MaterialCommunityIcons name="close-circle" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={S.filtersBar}
        contentContainerStyle={S.filtersContent}
        decelerationRate="fast"
        bounces={false}
      >
        {FILTERS.map(f => {
          const active = activeFilter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              style={[S.chip, active && S.chipActive]}
              onPress={() => setActiveFilter(f.key)}
              activeOpacity={0.75}
            >
              <Text style={[S.chipText, active && S.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Notification list */}
      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <NotificationCard
            item={item}
            navigation={navigation}
            onPress={handleCardPress}
            onDelete={handleDelete}
            onMarkRead={handleMarkRead}
          />
        )}
        contentContainerStyle={S.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={<EmptyState filter={activeFilter} />}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const S = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff',
    paddingHorizontal: 4, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  headerBtn: { padding: 8 },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  headerBadge: {
    marginLeft: 8, backgroundColor: '#16A34A',
    borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2,
  },
  headerBadgeText: { fontSize: 11, fontWeight: '800', color: '#fff' },
  headerRight: { flexDirection: 'row', alignItems: 'center', paddingRight: 4 },
  markAllBtn: {
    backgroundColor: '#F0FDF4', borderRadius: 10,
    paddingHorizontal: 10, paddingVertical: 6, marginLeft: 4,
  },
  markAllText: { fontSize: 12, fontWeight: '700', color: '#16A34A' },

  // Search
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#fff', marginHorizontal: 16, marginTop: 10,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1.5, borderColor: '#E2E8F0',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B', padding: 0 },

  // Filter chips
  filtersBar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filtersContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#EAECF0',
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: '#16A34A',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
  },
  chipTextActive: {
    color: '#fff',
    fontWeight: '700',
  },
  chipBadge: {
    marginLeft: 5,
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  chipBadgeText: { fontSize: 10, fontWeight: '800', color: '#16A34A' },

  // List
  listContent: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 48 },

  // Swipe row
  swipeRow: {
    marginBottom: 12, borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 }, elevation: 3,
  },
  deleteZone: {
    position: 'absolute', right: 0, top: 0, bottom: 0,
    width: DELETE_W, backgroundColor: '#EF4444',
    alignItems: 'center', justifyContent: 'center',
  },
  deleteBtn: { alignItems: 'center', justifyContent: 'center' },
  deleteBtnLabel: { color: '#fff', fontSize: 11, fontWeight: '700', marginTop: 4 },

  // Card
  cardSlide: { backgroundColor: '#fff' },
  card: { flexDirection: 'row', backgroundColor: '#fff' },
  cardUnread: { backgroundColor: '#FAFFFE' },
  unreadStripe: { width: 4, backgroundColor: '#16A34A' },
  cardBody: { flex: 1, flexDirection: 'row', padding: 16 },

  // Icon column
  iconCol: { alignItems: 'center', marginRight: 14 },
  iconCircle: {
    width: 50, height: 50, borderRadius: 17,
    alignItems: 'center', justifyContent: 'center',
  },
  unreadDot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#16A34A', marginTop: 6,
  },

  // Text column
  textCol: { flex: 1 },
  topRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', marginBottom: 4,
  },
  cardTitle: { flex: 1, fontSize: 14, fontWeight: '600', color: '#1E293B', marginRight: 8 },
  cardTitleUnread: { fontWeight: '800', color: '#0F172A' },
  timeLabel: { fontSize: 11, color: '#9CA3AF', fontWeight: '500', paddingTop: 1 },
  cardMsg: { fontSize: 13, color: '#64748B', lineHeight: 19, marginBottom: 10 },

  // Actions
  actionsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 10, borderWidth: 1.5,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700' },
  markReadBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 5,
    borderRadius: 8, backgroundColor: '#F0FDF4',
  },
  markReadText: { fontSize: 11, fontWeight: '700', color: '#16A34A' },

  // Empty state
  emptyState: {
    alignItems: 'center', justifyContent: 'center',
    paddingTop: 80, paddingHorizontal: 40,
  },
  emptyEmoji: { fontSize: 56, marginBottom: 16 },
  emptyTitle: {
    fontSize: 20, fontWeight: '800', color: '#1E293B',
    marginBottom: 8, textAlign: 'center',
  },
  emptySub: { fontSize: 14, color: '#9CA3AF', textAlign: 'center', lineHeight: 22 },
});
