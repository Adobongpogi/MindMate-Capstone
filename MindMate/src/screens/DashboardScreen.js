import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Image, Alert, StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getUserProfile } from '../services/userService';
import { subscribeUserAppointments } from '../services/appointmentService';
import { createMoodLog } from '../services/moodService';
import { subscribePosts } from '../services/mindSpaceService';
import {
  MOOD_CONFIG,
  subscribeJournalEntries,
  computeStreak,
  getWeeklyMoodData,
} from '../services/journalService';
import { subscribeUserNotifications } from '../services/notificationService';
import SageMascot from '../components/SageMascot';

// ── Constants ──────────────────────────────────────────────────────────────────

const MOOD_TO_LOG = {
  great: 'joy', good: 'motivated', okay: 'calm', low: 'anxious', sad: 'sad',
};

const DAILY_CHALLENGES = [
  { icon: '💧', text: 'Drink 8 glasses of water',      goal: 8,  done: 6, unit: 'glasses' },
  { icon: '🚶', text: 'Take a 10-minute walk outside',  goal: 10, done: 7, unit: 'min' },
  { icon: '📝', text: 'Write a journal entry today',    goal: 1,  done: 0, unit: 'entry' },
  { icon: '😮‍💨', text: '5-minute deep breathing',        goal: 5,  done: 5, unit: 'min' },
  { icon: '🙏', text: 'List 3 things you\'re grateful for', goal: 3, done: 2, unit: 'items' },
  { icon: '📵', text: 'Take a 1-hour social media break', goal: 1, done: 0, unit: 'hour' },
  { icon: '💤', text: 'Sleep by 10:30 PM tonight',     goal: 1,  done: 0, unit: 'night' },
];

const QUOTES = [
  { text: 'Progress is still progress, no matter how small.', author: 'Sage AI' },
  { text: 'Your mental health is worth protecting every single day.', author: 'Sage AI' },
  { text: 'Healing is not linear. Be patient with yourself.', author: 'Sage AI' },
  { text: 'Every small act of self-care adds up to something beautiful.', author: 'Sage AI' },
  { text: 'You showed up today. That already counts for something.', author: 'Sage AI' },
  { text: 'It\'s okay to not be okay. Reaching out is strength.', author: 'Sage AI' },
  { text: 'Growth feels uncomfortable because it is real.', author: 'Sage AI' },
];

const INSIGHTS = [
  (streak) => `You\'re on a ${streak}-day wellness streak. That kind of consistency changes lives!`,
  () => 'You\'ve been showing up for yourself. That\'s a real sign of inner strength.',
  () => 'Small habits compound into big results. Keep building on what you\'ve started.',
  (_, mood) => `You\'ve been feeling ${MOOD_CONFIG[mood]?.label || 'steady'} this week. ${MOOD_CONFIG[mood]?.score >= 4 ? 'Keep feeding that positive energy!' : 'Remember: every storm runs out of rain.'}`,
  () => 'Journaling regularly is one of the most powerful tools for mental clarity.',
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 18) return 'Good Afternoon';
  return 'Good Evening';
}

function fmtShort(ts) {
  if (!ts) return '—';
  const d = ts.toDate?.() || new Date(ts);
  const diff = Math.round((Date.now() - d.getTime()) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ── Mood history chart ─────────────────────────────────────────────────────────
const CHART_H = 60;
const DOT_R   = 6;

function MoodHistoryChart({ weekData }) {
  const [chartW, setChartW] = useState(0);

  const getPos = useCallback((i, score) => ({
    x: chartW > 0 ? (i + 0.5) * (chartW / 7) : 0,
    y: score !== null
      ? CHART_H - DOT_R - ((score - 1) / 4) * (CHART_H - DOT_R * 2.2)
      : CHART_H / 2,
  }), [chartW]);

  const topMoods = weekData.filter(d => d.score !== null);
  const avgScore = topMoods.length
    ? topMoods.reduce((s, d) => s + d.score, 0) / topMoods.length
    : null;
  const avgMoodKey = avgScore
    ? Object.entries(MOOD_CONFIG).reduce((best, [k, v]) =>
        Math.abs(v.score - avgScore) < Math.abs(MOOD_CONFIG[best].score - avgScore) ? k : best,
      'okay')
    : null;

  return (
    <View>
      <View onLayout={e => setChartW(e.nativeEvent.layout.width)} style={{ flex: 1 }}>
        <View style={{ height: CHART_H }}>
          {chartW > 0 && weekData.map((d, i) => {
            if (i === 0) return null;
            const prev = weekData[i - 1];
            if (d.score === null || prev.score === null) return null;
            const p1 = getPos(i - 1, prev.score);
            const p2 = getPos(i, d.score);
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            const angle = Math.atan2(dy, dx) * 180 / Math.PI;
            return (
              <View key={`l${i}`} style={[styles.chartLine, {
                left: (p1.x + p2.x) / 2 - len / 2,
                top:  (p1.y + p2.y) / 2 - 1,
                width: len,
                transform: [{ rotate: `${angle}deg` }],
              }]} />
            );
          })}
          {chartW > 0 && weekData.map((d, i) => {
            const pos = getPos(i, d.score);
            const cfg = MOOD_CONFIG[d.mood];
            return (
              <View key={`d${i}`} style={[styles.chartDot, {
                left: pos.x - DOT_R,
                top:  pos.y - DOT_R,
                backgroundColor: cfg?.color || '#E5E7EB',
                borderColor: cfg ? '#fff' : '#E5E7EB',
              }]}>
                {d.mood && <Text style={{ fontSize: 6 }}>{cfg?.emoji}</Text>}
              </View>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', marginTop: 8 }}>
          {weekData.map((d, i) => (
            <View key={`lb${i}`} style={{ flex: 1, alignItems: 'center' }}>
              <Text style={styles.chartLabel}>{d.label}</Text>
            </View>
          ))}
        </View>
      </View>
      {avgMoodKey && (
        <View style={styles.avgBadge}>
          <Text style={styles.avgText}>Average</Text>
          <Text style={styles.avgMood}>{MOOD_CONFIG[avgMoodKey]?.emoji} {MOOD_CONFIG[avgMoodKey]?.label}</Text>
        </View>
      )}
    </View>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function DashboardScreen({ navigation }) {
  const { user } = useAuth();
  const { bottom: safeBottom, top: safeTop } = useSafeAreaInsets();

  const [profile,      setProfile]      = useState(null);
  const [entries,      setEntries]      = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [trending,     setTrending]     = useState([]);
  const [selectedMood, setMood]         = useState(null);
  const [moodLogged,   setMoodLogged]   = useState(false);
  const [unreadCount,  setUnreadCount]  = useState(0);

  // Unread notification badge
  useEffect(() => {
    if (!user) return;
    const unsub = subscribeUserNotifications(
      user.uid,
      notifs => setUnreadCount(notifs.filter(n => !n.read).length),
      () => {},
    );
    return unsub;
  }, [user]);

  // Subscriptions
  useEffect(() => {
    if (!user) return;
    const unsubJournal = subscribeJournalEntries(user.uid, setEntries, () => {});
    const unsubAppts   = subscribeUserAppointments(user.uid,
      data => setAppointments(data.filter(a => a.isActive).slice(0, 1)),
      () => {},
    );
    const unsubTrends  = subscribePosts(
      posts => setTrending(posts.filter(p => p.status !== 'Hidden').slice(0, 3)),
      () => {},
    );
    return () => { unsubJournal(); unsubAppts(); unsubTrends(); };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const load = () => getUserProfile(user.uid).then(setProfile).catch(() => {});
    load();
    return navigation.addListener('focus', load);
  }, [user, navigation]);

  // Computed
  const name       = profile?.name?.split(' ')[0] || user?.email?.split('@')[0] || 'Student';
  const streak     = computeStreak(entries);
  const lastEntry  = entries[0];
  const nextAppt   = appointments[0];
  const weekData   = getWeeklyMoodData(entries);
  const todayChallenge = DAILY_CHALLENGES[new Date().getDay()];
  const todayQuote     = QUOTES[new Date().getDate() % QUOTES.length];
  const topMood   = weekData.find(d => d.mood)?.mood || 'okay';
  const insightFn = INSIGHTS[new Date().getDate() % INSIGHTS.length];
  const insight   = insightFn(streak, topMood);

  const handleMoodSelect = async (moodKey) => {
    setMood(moodKey);
    setMoodLogged(true);
    const cfg = MOOD_CONFIG[moodKey];
    if (user?.uid) {
      createMoodLog({
        moodId:      MOOD_TO_LOG[moodKey],
        moodLabel:   cfg.label,
        userId:      user.uid,
        studentName: profile?.name || name,
        studentId:   profile?.studentId || null,
        anonymous:   false,
      }).catch(() => {});
    }
  };

  const handleTalkSage = () => navigation.navigate('Chatbot', {
    initialMessage: selectedMood
      ? `I'm feeling ${MOOD_CONFIG[selectedMood]?.label} today. Can we talk?`
      : `Hi Sage! I'd like to check in today.`,
    isUserMessage: true,
    autoReply: selectedMood && (MOOD_CONFIG[selectedMood]?.score || 3) <= 2
      ? `I hear you. It sounds like today has been tough. I'm here for you. Would you like to tell me more about what's going on?`
      : `Great to hear from you! How has your day been so far?`,
  });

  const handleCrisis = () => Alert.alert(
    '🆘 Crisis Support',
    'If you\'re in distress, help is immediately available.\n\nNational Crisis Hotline: 1553\nText: "HELLO" to 741741\n\nSage is also here to listen right now.',
    [
      { text: '📞 Call 1553', onPress: () => {} },
      { text: '💚 Talk with Sage', onPress: handleTalkSage },
      { text: 'Cancel', style: 'cancel' },
    ],
  );

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#F8FAFC" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: 110 + safeBottom }]}
      >
        {/* ── Minimal Header ───────────────────────────────────────── */}
        <View style={[styles.topBar, { paddingTop: Math.max(safeTop, 16) + 8 }]}>
          <View style={styles.brandRow}>
            <Image source={require('../../assets/logo.png')} style={styles.brandLogo} resizeMode="contain" />
            <Text style={styles.brandName}>MindMate</Text>
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.bellBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="bell-outline" size={24} color="#374151" />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* ── 1. Hero Card ─────────────────────────────────────────── */}
        <View style={styles.heroCard}>
          <View style={styles.heroBubble1} />
          <View style={styles.heroBubble2} />

          {/* Top row: greeting text + profile avatar */}
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1, paddingRight: 14 }}>
              <Text style={styles.heroGreeting}>👋 {getGreeting()},</Text>
              <Text style={styles.heroName}>{name}!</Text>
            </View>
            {profile?.profileImage ? (
              <Image source={{ uri: profile.profileImage }} style={styles.heroAvatar} />
            ) : (
              <View style={styles.heroAvatarFallback}>
                <Text style={styles.heroAvatarInitial}>{name[0]?.toUpperCase() || '?'}</Text>
              </View>
            )}
          </View>

          {/* Tagline */}
          <Text style={styles.heroTagline}>You matter. Take care of your mind today.</Text>

          {/* 3 separate mini stat cards */}
          <View style={styles.heroMiniCards}>
            <View style={styles.heroMiniCard}>
              <Text style={styles.heroMiniIcon}>🔥</Text>
              <Text style={styles.heroMiniValue}>{streak}</Text>
              <Text style={styles.heroMiniLabel}>Day Streak</Text>
            </View>
            <View style={styles.heroMiniCard}>
              <Text style={styles.heroMiniIcon}>📝</Text>
              <Text style={styles.heroMiniValue} numberOfLines={1}>{fmtShort(lastEntry?.createdAt)}</Text>
              <Text style={styles.heroMiniLabel}>Last Journal</Text>
            </View>
            <View style={styles.heroMiniCard}>
              <Text style={styles.heroMiniIcon}>📅</Text>
              <Text style={styles.heroMiniValue} numberOfLines={1}>
                {nextAppt
                  ? `${nextAppt.date?.split(' ')[0]} ${nextAppt.date?.split(' ')[1] || ''}`
                  : 'None set'}
              </Text>
              <Text style={styles.heroMiniLabel}>Next Appt.</Text>
            </View>
          </View>

          {/* Talk with Sage — large white CTA */}
          <TouchableOpacity style={styles.hugoCTA} onPress={handleTalkSage} activeOpacity={0.88}>
            <SageMascot size={30} showParticles={false} />
            <Text style={styles.hugoCTAText}>Talk with Sage</Text>
          </TouchableOpacity>
        </View>

        {/* ── 2. Sage's Insight ────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.insightHeader}>
            <View style={styles.insightIconWrap}>
              <SageMascot size={38} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.insightTitle}>Sage's Insight Today</Text>
            </View>
            <View style={styles.insightBulb}>
              <Text style={{ fontSize: 18 }}>💡</Text>
            </View>
          </View>
          <Text style={styles.insightText}>{insight}</Text>
          <TouchableOpacity
            style={styles.insightBtn}
            onPress={handleTalkSage}
            activeOpacity={0.7}
          >
            <Text style={styles.insightBtnText}>View Details</Text>
            <MaterialCommunityIcons name="chevron-right" size={16} color="#16A34A" />
          </TouchableOpacity>
        </View>

        {/* ── 3. Mood Check-In ──────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={styles.sectionRow}>
            <MaterialCommunityIcons name="heart" size={18} color="#16A34A" />
            <Text style={styles.sectionTitle}> How are you feeling today?</Text>
          </View>

          <View style={styles.moodRow}>
            {Object.entries(MOOD_CONFIG).map(([key, cfg]) => {
              const isSelected = selectedMood === key;
              return (
                <TouchableOpacity
                  key={key}
                  style={[styles.moodCard, { backgroundColor: cfg.bg }, isSelected && styles.moodCardSelected, isSelected && { borderColor: cfg.color }]}
                  onPress={() => handleMoodSelect(key)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.moodEmoji}>{cfg.emoji}</Text>
                  <Text style={[styles.moodLabel, isSelected && { color: cfg.color, fontWeight: '800' }]}>{cfg.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {moodLogged && (
            <TouchableOpacity style={styles.moodSagePrompt} onPress={handleTalkSage} activeOpacity={0.8}>
              <SageMascot size={22} showParticles={false} />
              <Text style={styles.moodSageText}>
                Feeling {MOOD_CONFIG[selectedMood]?.label}. Want to talk about it with Sage?
              </Text>
              <MaterialCommunityIcons name="chevron-right" size={14} color="#16A34A" />
            </TouchableOpacity>
          )}
        </View>

        {/* ── 4. Mood History ───────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={[styles.sectionRow, { marginBottom: 16 }]}>
            <Text style={{ fontSize: 16 }}>🏅</Text>
            <Text style={styles.sectionTitle}> Your Mood This Week</Text>
          </View>
          <MoodHistoryChart weekData={weekData} />
        </View>

        {/* ── 5. Upcoming Appointment ───────────────────────────────── */}
        {nextAppt ? (
          <View style={styles.card}>
            <View style={styles.sectionRow}>
              <MaterialCommunityIcons name="calendar-month" size={18} color="#16A34A" />
              <Text style={styles.sectionTitle}> Upcoming Appointment</Text>
            </View>
            <View style={styles.apptBody}>
              <View style={styles.apptIcon}>
                <MaterialCommunityIcons name="calendar-check" size={28} color="#fff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.apptTitle}>{nextAppt.type === 'counseling' ? 'Academic Counseling' : nextAppt.type}</Text>
                <Text style={styles.apptSub}>{nextAppt.counselor || 'Guidance Office'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.apptDate}>{nextAppt.date?.split(' ')[0]} {nextAppt.date?.split(' ')[1]}</Text>
                <Text style={styles.apptTime}>{nextAppt.time}</Text>
              </View>
            </View>
            <View style={styles.apptBtns}>
              <TouchableOpacity
                style={styles.apptBtnOutline}
                onPress={() => navigation.navigate('Session', { appointment: nextAppt })}
                activeOpacity={0.75}
              >
                <Text style={styles.apptBtnOutlineText}>View Details</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.apptBtnFill}
                onPress={() => navigation.navigate('Reschedule', { appointment: nextAppt })}
                activeOpacity={0.75}
              >
                <Text style={styles.apptBtnFillText}>Reschedule</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.card, styles.noApptCard]}
            onPress={() => navigation.navigate('BookAppointment')}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="calendar-plus" size={28} color="#16A34A" />
            <View style={{ marginLeft: 14 }}>
              <Text style={styles.noApptTitle}>Book a Counseling Session</Text>
              <Text style={styles.noApptSub}>No upcoming appointments. Schedule one now.</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color="#16A34A" />
          </TouchableOpacity>
        )}

        {/* ── 6. Quick Actions ──────────────────────────────────────── */}
        <View style={styles.cardNoPad}>
          <View style={[styles.sectionRow, { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14 }]}>
            <MaterialCommunityIcons name="lightning-bolt" size={18} color="#16A34A" />
            <Text style={styles.sectionTitle}> Quick Actions</Text>
          </View>
          <View style={styles.qaGrid}>
            {[
              { icon: 'heart-pulse',        color: '#16A34A', bg: '#F0FDF4', label: 'Self\nAssessment', onPress: () => navigation.navigate('SelfAssessment') },
              { icon: 'calendar-plus',      color: '#3B82F6', bg: '#EFF6FF', label: 'Book\nCounselor',  onPress: () => navigation.navigate('BookAppointment') },
              { icon: 'account-group',      color: '#8B5CF6', bg: '#F5F3FF', label: 'MindSpace\nCommunity', onPress: () => navigation.navigate('MindSpace') },
              { icon: 'notebook-outline',   color: '#F59E0B', bg: '#FFFBEB', label: 'Journal\nEntries',  onPress: () => navigation.navigate('Journal') },
              { icon: 'robot-outline',      color: '#16A34A', bg: '#F0FDF4', label: 'Ask\nSage',        onPress: handleTalkSage, isSage: true },
              { icon: 'shield-plus-outline',color: '#EF4444', bg: '#FEF2F2', label: 'Crisis\nSupport',  onPress: handleCrisis },
            ].map((item, i) => (
              <TouchableOpacity key={i} style={[styles.qaCard, { borderTopColor: item.color }]} onPress={item.onPress} activeOpacity={0.8}>
                <View style={[styles.qaIconBox, { backgroundColor: item.bg }]}>
                  {item.isSage ? (
                    <SageMascot size={34} showParticles={false} />
                  ) : (
                    <MaterialCommunityIcons name={item.icon} size={24} color={item.color} />
                  )}
                </View>
                <Text style={styles.qaLabel}>{item.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── 7. Trending in MindSpace ──────────────────────────────── */}
        <View style={styles.card}>
          <View style={[styles.sectionRow, { marginBottom: 14 }]}>
            <Text style={{ fontSize: 16 }}>🔥</Text>
            <Text style={[styles.sectionTitle, { flex: 1 }]}> Trending in MindSpace</Text>
            <TouchableOpacity onPress={() => navigation.navigate('MindSpace')} activeOpacity={0.7}>
              <Text style={styles.viewAllLink}>View All  ›</Text>
            </TouchableOpacity>
          </View>

          {(trending.length > 0 ? trending : [
            { id: '1', content: 'How do you manage burnout during finals?' },
            { id: '2', content: 'Finals week stress tips that actually work' },
            { id: '3', content: 'Study motivation — share your techniques' },
          ]).map((post, i) => (
            <TouchableOpacity
              key={post.id}
              style={[styles.trendItem, i < 2 && styles.trendItemBorder]}
              onPress={() => trending.length > 0
                ? navigation.navigate('PostDetail', { postId: post.id })
                : navigation.navigate('MindSpace')
              }
              activeOpacity={0.75}
            >
              <View style={styles.trendIconWrap}>
                <Text style={{ fontSize: 14 }}>{['🔥', '📚', '💪'][i]}</Text>
              </View>
              <Text style={styles.trendText} numberOfLines={1}>{post.content || post.title}</Text>
              <MaterialCommunityIcons name="chevron-right" size={16} color="#D1D5DB" />
            </TouchableOpacity>
          ))}

          <View style={styles.trendChatIcons}>
            <MaterialCommunityIcons name="message-outline" size={22} color="#BBF7D0" />
            <MaterialCommunityIcons name="message-outline" size={28} color="#86EFAC" style={{ marginLeft: -8 }} />
            <MaterialCommunityIcons name="message-outline" size={22} color="#BBF7D0" style={{ marginLeft: -8 }} />
          </View>
        </View>

        {/* ── 8. Daily Challenge ────────────────────────────────────── */}
        <View style={styles.card}>
          <View style={[styles.sectionRow, { marginBottom: 16 }]}>
            <Text style={{ fontSize: 16 }}>🎯</Text>
            <Text style={styles.sectionTitle}> Today's Challenge</Text>
          </View>

          <View style={styles.challengeBody}>
            <View style={styles.challengeLeft}>
              <Text style={styles.challengeIcon}>{todayChallenge.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.challengeText}>{todayChallenge.text}</Text>
                <View style={styles.progressBarWrap}>
                  <View style={[styles.progressBarFill, { width: `${Math.min((todayChallenge.done / todayChallenge.goal) * 100, 100)}%` }]} />
                </View>
                <Text style={styles.progressLabel}>{todayChallenge.done} / {todayChallenge.goal} {todayChallenge.unit}</Text>
              </View>
            </View>
            <View style={styles.challengeReward}>
              <Text style={{ fontSize: 28 }}>🎁</Text>
              <Text style={styles.rewardPts}>+10</Text>
              <Text style={styles.rewardLabel}>Wellness{'\n'}Points</Text>
            </View>
          </View>
        </View>

        {/* ── 9. Quote of the Day ───────────────────────────────────── */}
        <View style={styles.quoteCard}>
          <View style={styles.quoteTop}>
            <MaterialCommunityIcons name="heart" size={18} color="#16A34A" />
            <Text style={styles.quoteHeading}> Quote of the Day</Text>
          </View>
          <Text style={styles.quoteText}>"{todayQuote.text}"</Text>
          <Text style={styles.quoteAuthor}>— {todayQuote.author}</Text>
          <View style={styles.quoteHeart}>
            <MaterialCommunityIcons name="heart" size={64} color="#BBF7D0" />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#F8FAFC' },
  scroll: { paddingTop: 0 },

  // Top bar
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  brandRow:  { flexDirection: 'row', alignItems: 'center' },
  brandLogo: { width: 32, height: 32, borderRadius: 10, marginRight: 8 },
  brandName: { fontSize: 22, fontWeight: '900', color: '#16A34A' },
  bellBtn:   { padding: 8, position: 'relative' },
  bellBadge: {
    position: 'absolute', top: 4, right: 4,
    minWidth: 18, height: 18, borderRadius: 9,
    backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 3, borderWidth: 1.5, borderColor: '#F8FAFC',
  },
  bellBadgeText: { fontSize: 10, fontWeight: '800', color: '#fff' },

  // Hero card
  heroCard: {
    backgroundColor: '#16A34A', borderRadius: 28,
    marginHorizontal: 16, marginBottom: 16,
    padding: 24, overflow: 'hidden',
    shadowColor: '#14532D', shadowOpacity: 0.4, shadowRadius: 24, shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  heroBubble1: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.07)', top: -60, right: -40,
  },
  heroBubble2: {
    position: 'absolute', width: 110, height: 110, borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.05)', bottom: -20, left: -20,
  },

  // Top row: greeting + avatar
  heroTopRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between', marginBottom: 14,
  },
  heroGreeting: {
    fontSize: 16, color: 'rgba(255,255,255,0.88)',
    fontWeight: '600', marginBottom: 4,
  },
  heroName: {
    fontSize: 40, fontWeight: '900', color: '#fff', lineHeight: 44,
  },

  // Profile avatar
  heroAvatar: {
    width: 78, height: 78, borderRadius: 39,
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.6)',
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  heroAvatarFallback: {
    width: 78, height: 78, borderRadius: 39,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroAvatarInitial: {
    fontSize: 32, fontWeight: '900', color: '#fff',
  },

  // Tagline
  heroTagline: {
    fontSize: 14, color: 'rgba(255,255,255,0.82)',
    lineHeight: 22, marginBottom: 22,
  },

  // 3 mini stat cards
  heroMiniCards: { flexDirection: 'row', gap: 10, marginBottom: 22 },
  heroMiniCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 18, paddingVertical: 16, paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  heroMiniIcon:  { fontSize: 22, marginBottom: 8 },
  heroMiniValue: {
    fontSize: 15, fontWeight: '900', color: '#fff',
    marginBottom: 4, textAlign: 'center',
  },
  heroMiniLabel: {
    fontSize: 10, color: 'rgba(255,255,255,0.72)',
    fontWeight: '600', textAlign: 'center',
  },

  // Talk with Sage CTA
  hugoCTA: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 10,
    backgroundColor: '#fff', borderRadius: 18,
    paddingVertical: 16,
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  hugoCTAText: { color: '#16A34A', fontWeight: '800', fontSize: 17 },

  // Generic card
  card: {
    backgroundColor: '#fff', borderRadius: 24,
    marginHorizontal: 16, marginBottom: 16, padding: 20,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  cardNoPad: {
    backgroundColor: '#fff', borderRadius: 24,
    marginHorizontal: 16, marginBottom: 16,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
    elevation: 3,
    overflow: 'hidden',
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B' },

  // Sage Insight
  insightHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  insightIconWrap: {
    width: 40, height: 40, borderRadius: 12, backgroundColor: '#F0FDF4',
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  insightTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  insightBulb:  { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFBEB', alignItems: 'center', justifyContent: 'center' },
  insightText:  { fontSize: 14, color: '#374151', lineHeight: 22, marginBottom: 14 },
  insightBtn:   { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end' },
  insightBtnText: { fontSize: 13, color: '#16A34A', fontWeight: '700', marginRight: 2 },

  // Mood check-in
  moodRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  moodCard: {
    flex: 1, alignItems: 'center', paddingVertical: 12,
    borderRadius: 16, borderWidth: 2, borderColor: 'transparent',
  },
  moodCardSelected: { borderWidth: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  moodEmoji: { fontSize: 24, marginBottom: 5 },
  moodLabel: { fontSize: 11, color: '#6B7280', fontWeight: '600' },
  moodSagePrompt: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F0FDF4', borderRadius: 12, padding: 12, marginTop: 12,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  moodSageText: { flex: 1, fontSize: 12, color: '#16A34A', fontWeight: '600' },

  // Mood History chart
  chartLine: {
    position: 'absolute', height: 2,
    backgroundColor: '#16A34A', borderRadius: 2, opacity: 0.6,
  },
  chartDot: {
    position: 'absolute', width: DOT_R * 2, height: DOT_R * 2,
    borderRadius: DOT_R, borderWidth: 2.5,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 3, elevation: 2,
  },
  chartLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '700' },
  avgBadge: { alignItems: 'flex-end', marginTop: 12 },
  avgText:  { fontSize: 11, color: '#9CA3AF', fontWeight: '600' },
  avgMood:  { fontSize: 14, color: '#1E293B', fontWeight: '800', marginTop: 2 },

  // Appointment
  apptBody: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  apptIcon: {
    width: 52, height: 52, borderRadius: 16,
    backgroundColor: '#3B82F6', alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  apptTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B', marginBottom: 3 },
  apptSub:   { fontSize: 13, color: '#6B7280' },
  apptDate:  { fontSize: 14, fontWeight: '800', color: '#1E293B', textAlign: 'right' },
  apptTime:  { fontSize: 12, color: '#6B7280', textAlign: 'right', marginTop: 2 },
  apptBtns:  { flexDirection: 'row', gap: 10 },
  apptBtnOutline: {
    flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center',
    borderWidth: 1.5, borderColor: '#16A34A',
  },
  apptBtnOutlineText: { color: '#16A34A', fontWeight: '700', fontSize: 13 },
  apptBtnFill: {
    flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center',
    backgroundColor: '#F1F5F9',
  },
  apptBtnFillText: { color: '#374151', fontWeight: '700', fontSize: 13 },

  noApptCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: '#BBF7D0', borderStyle: 'dashed' },
  noApptTitle: { fontSize: 14, fontWeight: '800', color: '#16A34A', marginBottom: 3 },
  noApptSub:   { fontSize: 12, color: '#6B7280' },

  // Quick actions
  qaGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 16, gap: 10 },
  qaCard: {
    width: '30.5%', backgroundColor: '#F8FAFC',
    borderRadius: 18, padding: 14, alignItems: 'center',
    borderTopWidth: 3,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  qaIconBox: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  qaLabel: { fontSize: 11, fontWeight: '700', color: '#374151', textAlign: 'center', lineHeight: 15 },

  // Trending
  trendItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  trendItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  trendIconWrap: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  trendText: { flex: 1, fontSize: 13, color: '#374151', fontWeight: '600' },
  trendChatIcons: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10, opacity: 0.7 },
  viewAllLink: { fontSize: 13, color: '#16A34A', fontWeight: '700' },

  // Daily challenge
  challengeBody: { flexDirection: 'row', alignItems: 'center' },
  challengeLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', marginRight: 16 },
  challengeIcon: { fontSize: 28, marginRight: 14 },
  challengeText: { fontSize: 14, fontWeight: '700', color: '#1E293B', marginBottom: 10, lineHeight: 20 },
  progressBarWrap: { height: 8, backgroundColor: '#F1F5F9', borderRadius: 4, overflow: 'hidden', marginBottom: 6 },
  progressBarFill: { height: '100%', backgroundColor: '#16A34A', borderRadius: 4 },
  progressLabel:   { fontSize: 11, color: '#9CA3AF', fontWeight: '600' },
  challengeReward: { alignItems: 'center' },
  rewardPts:  { fontSize: 16, fontWeight: '900', color: '#16A34A', marginTop: 2 },
  rewardLabel:{ fontSize: 10, color: '#6B7280', fontWeight: '600', textAlign: 'center', lineHeight: 14 },

  // Quote of the day
  quoteCard: {
    backgroundColor: '#F0FDF4', borderRadius: 24,
    marginHorizontal: 16, marginBottom: 16, padding: 22,
    borderWidth: 1.5, borderColor: '#BBF7D0',
    overflow: 'hidden', position: 'relative',
    shadowColor: '#16A34A', shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  quoteTop:     { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  quoteHeading: { fontSize: 16, fontWeight: '800', color: '#16A34A' },
  quoteText:    { fontSize: 18, fontWeight: '700', color: '#14532D', lineHeight: 28, fontStyle: 'italic', marginBottom: 10 },
  quoteAuthor:  { fontSize: 13, color: '#16A34A', fontWeight: '600' },
  quoteHeart:   { position: 'absolute', right: -10, bottom: -10, opacity: 0.35 },
});
