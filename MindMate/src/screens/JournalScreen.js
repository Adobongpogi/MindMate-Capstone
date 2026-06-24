import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, ScrollView, Image, Alert, StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import {
  MOOD_CONFIG,
  subscribeJournalEntries,
  deleteJournalEntry,
  computeStreak,
  getWeeklyMoodData,
  computeAchievements,
  generateWeeklyReflection,
} from '../services/journalService';
import SageMascot from '../components/SageMascot';

const SAGE_TIPS = [
  '💚  Write freely, no judgment.',
  '💙  It\'s okay to have bad days.',
  '🌱  Small steps, big progress.',
  '🫂  You\'re not alone in this.',
  '🧠  Reflection builds resilience.',
  '✨  Every feeling is valid.',
  '📝  Consistency beats perfection.',
];

// ── Mood Timeline Chart ────────────────────────────────────────────────────────
const CHART_H = 68;
const DOT_R   = 7;

function MoodTimelineChart({ weekData }) {
  const [chartW, setChartW] = useState(0);

  const getDotPos = useCallback((i, score) => ({
    x: chartW > 0 ? (i + 0.5) * (chartW / 7) : 0,
    y: score !== null
      ? CHART_H - DOT_R - ((score - 1) / 4) * (CHART_H - DOT_R * 2.4)
      : CHART_H / 2,
  }), [chartW]);

  return (
    <View onLayout={e => setChartW(e.nativeEvent.layout.width)}>
      <View style={{ height: CHART_H }}>
        {chartW > 0 && weekData.map((d, i) => {
          if (i === 0) return null;
          const prev = weekData[i - 1];
          if (d.score === null || prev.score === null) return null;
          const p1 = getDotPos(i - 1, prev.score);
          const p2 = getDotPos(i, d.score);
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.sqrt(dx * dx + dy * dy);
          const angle = Math.atan2(dy, dx) * 180 / Math.PI;
          return (
            <View key={`ln-${i}`} style={[styles.chartLine, {
              left: (p1.x + p2.x) / 2 - len / 2,
              top:  (p1.y + p2.y) / 2 - 1,
              width: len,
              transform: [{ rotate: `${angle}deg` }],
            }]} />
          );
        })}
        {chartW > 0 && weekData.map((d, i) => {
          const pos = getDotPos(i, d.score);
          const cfg = MOOD_CONFIG[d.mood];
          return (
            <View key={`dot-${i}`} style={[styles.chartDot, {
              left: pos.x - DOT_R,
              top:  pos.y - DOT_R,
              backgroundColor: cfg?.color || '#D1D5DB',
              borderColor: cfg ? '#fff' : '#E5E7EB',
            }]}>
              {d.mood ? <Text style={styles.chartEmoji}>{cfg?.emoji}</Text> : null}
            </View>
          );
        })}
      </View>
      <View style={styles.chartLabels}>
        {weekData.map((d, i) => (
          <View key={`lbl-${i}`} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.chartDay}>{d.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Entry Card ─────────────────────────────────────────────────────────────────
function EntryCard({ item, navigation, onDelete }) {
  const mood = MOOD_CONFIG[item.mood];
  const preview = item.content?.length > 130 ? item.content.slice(0, 130) + '…' : item.content;
  const words = item.content?.trim().split(/\s+/).filter(Boolean).length || 0;

  const fmtDate = (ts) => {
    if (!ts) return '';
    const d = ts.toDate?.() || new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  const fmtTime = (ts) => {
    if (!ts) return '';
    const d = ts.toDate?.() || new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  return (
    <TouchableOpacity
      style={[styles.entryCard, { borderLeftColor: mood?.color || '#E5E7EB' }]}
      onPress={() => navigation.navigate('JournalDetail', { entry: item })}
      onLongPress={() => onDelete(item.id)}
      activeOpacity={0.88}
    >
      <View style={styles.entryHeader}>
        <Text style={styles.entryDateTime}>{fmtDate(item.createdAt)} · {fmtTime(item.createdAt)}</Text>
        {mood && (
          <View style={[styles.moodBadge, { backgroundColor: mood.bg }]}>
            <Text style={{ fontSize: 11 }}>{mood.emoji}</Text>
            <Text style={[styles.moodBadgeLabel, { color: mood.color }]}>{mood.label}</Text>
          </View>
        )}
      </View>

      <Text style={styles.entryTitle} numberOfLines={1}>{item.title || 'Untitled Entry'}</Text>
      {!!preview && <Text style={styles.entryPreview} numberOfLines={2}>{preview}</Text>}

      {item.tags?.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          {item.tags.map(tag => (
            <View key={tag} style={styles.tagPill}><Text style={styles.tagPillText}>{tag}</Text></View>
          ))}
        </ScrollView>
      )}

      <View style={styles.entryFooter}>
        <Text style={styles.wordCount}>{words} words</Text>
        <View style={styles.entryActions}>
          {item.isPrivate && (
            <View style={styles.privacyChip}>
              <MaterialCommunityIcons name="lock" size={11} color="#6B7280" />
              <Text style={styles.privacyChipText}>Private</Text>
            </View>
          )}
          {item.isFavorite && (
            <MaterialCommunityIcons name="star" size={16} color="#F59E0B" style={{ marginRight: 6 }} />
          )}
          <TouchableOpacity
            style={styles.askSageBtn}
            onPress={() => navigation.navigate('Root', {
              screen: 'Chatbot',
              params: {
                initialMessage: `I want to reflect on my journal entry titled "${item.title || 'Untitled'}": ${item.content?.slice(0, 300)}`,
                isUserMessage: true,
              },
            })}
          >
            <SageMascot size={22} showParticles={false} />
            <Text style={styles.askSageText}>Ask Sage</Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ── Main Screen ────────────────────────────────────────────────────────────────
export default function JournalScreen({ navigation }) {
  const { user } = useAuth();
  const [entries, setEntries]       = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [moodFilter, setMoodFilter] = useState(null);
  const [tipIdx, setTipIdx]         = useState(0);
  const [chartWidth, setChartWidth] = useState(0);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeJournalEntries(
      user.uid,
      data => { setEntries(data); setLoading(false); },
      ()   => setLoading(false),
    );
    return unsub;
  }, [user]);

  useEffect(() => {
    const t = setInterval(() => setTipIdx(i => (i + 1) % SAGE_TIPS.length), 4500);
    return () => clearInterval(t);
  }, []);

  const streak       = computeStreak(entries);
  const thisMonth    = entries.filter(e => {
    const d   = e.createdAt?.toDate?.() || new Date(0);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;
  const achievements = computeAchievements(entries, streak);
  const weekData     = getWeeklyMoodData(entries);
  const reflection   = generateWeeklyReflection(entries);

  const filtered = entries.filter(e => {
    if (moodFilter && e.mood !== moodFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return e.title?.toLowerCase().includes(q) || e.content?.toLowerCase().includes(q);
    }
    return true;
  });

  const handleDelete = (id) => {
    Alert.alert('Delete Entry', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteJournalEntry(id) },
    ]);
  };

  const showAchievements = () => {
    if (!achievements.length) {
      Alert.alert('Achievements', 'Write your first entry to earn your first badge!');
      return;
    }
    Alert.alert(
      '🏆 Your Achievements',
      achievements.map(a => `${a.icon} ${a.title}\n   ${a.desc}`).join('\n\n'),
    );
  };

  // ── List Header ──────────────────────────────────────────────────────────────
  const renderHeader = () => (
    <View>
      {/* Hero Header */}
      <View style={styles.greenHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Journal</Text>
          <Text style={styles.headerSub}>Your private space to reflect</Text>
        </View>
        <Image source={require('../../assets/logo.png')} style={styles.headerLogo} resizeMode="contain" />
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <MaterialCommunityIcons name="magnify" size={20} color="#9CA3AF" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search your entries..."
          placeholderTextColor="#9CA3AF"
          value={search}
          onChangeText={setSearch}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <MaterialCommunityIcons name="close-circle" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Mood Filters */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        <TouchableOpacity
          style={[styles.filterChip, !moodFilter && styles.filterChipActive]}
          onPress={() => setMoodFilter(null)}
        >
          <Text style={[styles.filterChipText, !moodFilter && styles.filterActiveText]}>All</Text>
        </TouchableOpacity>
        {Object.entries(MOOD_CONFIG).map(([key, cfg]) => (
          <TouchableOpacity
            key={key}
            style={[styles.filterChip, moodFilter === key && { backgroundColor: cfg.bg, borderColor: cfg.color, borderWidth: 1.5 }]}
            onPress={() => setMoodFilter(moodFilter === key ? null : key)}
          >
            <Text style={{ fontSize: 14, marginRight: 4 }}>{cfg.emoji}</Text>
            <Text style={[styles.filterChipText, moodFilter === key && { color: cfg.color, fontWeight: '700' }]}>
              {cfg.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Stats Card */}
      <View style={styles.statsCard}>
        <View style={styles.statItem}>
          <Text style={styles.statEmoji}>🔥</Text>
          <Text style={styles.statNum}>{streak}</Text>
          <Text style={styles.statLabel}>Day Streak</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statEmoji}>📝</Text>
          <Text style={styles.statNum}>{thisMonth}</Text>
          <Text style={styles.statLabel}>This Month</Text>
        </View>
        <View style={styles.statDivider} />
        <TouchableOpacity style={styles.statItem} onPress={showAchievements} activeOpacity={0.7}>
          <Text style={styles.statEmoji}>🏆</Text>
          <Text style={styles.statNum}>{achievements.length}</Text>
          <Text style={styles.statLabel}>Achievements</Text>
        </TouchableOpacity>
      </View>

      {/* Mood Timeline */}
      <View style={styles.card}>
        <View style={styles.cardTopRow}>
          <View>
            <Text style={styles.cardTitle}>This Week's Mood</Text>
            <Text style={styles.cardCaption}>Your emotional journey</Text>
          </View>
          <TouchableOpacity activeOpacity={0.7}>
            <Text style={styles.viewLink}>View Insights</Text>
          </TouchableOpacity>
        </View>
        <MoodTimelineChart weekData={weekData} />
      </View>

      {/* Weekly Reflection */}
      {!!reflection && (
        <View style={styles.reflectionCard}>
          <View style={styles.reflectionTop}>
            <View style={styles.reflectionIconWrap}>
              <SageMascot size={36} />
            </View>
            <Text style={styles.reflectionHeading}>Weekly Reflection</Text>
          </View>
          <Text style={styles.reflectionSub}>You wrote {reflection.count} entries this week</Text>
          <View style={styles.reflectionStats}>
            <View style={styles.reflectionStat}>
              <Text style={styles.reflectionStatLabel}>Top Mood</Text>
              <Text style={styles.reflectionStatValue}>
                {MOOD_CONFIG[reflection.topMood]?.emoji} {MOOD_CONFIG[reflection.topMood]?.label}
              </Text>
              <Text style={styles.reflectionStatNote}>{reflection.percent}% of entries</Text>
            </View>
            <View style={styles.reflectionStatDivider} />
            <View style={styles.reflectionStat}>
              <Text style={styles.reflectionStatLabel}>Top Topic</Text>
              <Text style={styles.reflectionStatValue}>{reflection.topTag}</Text>
            </View>
            <View style={styles.reflectionStatDivider} />
            <View style={styles.reflectionStat}>
              <Text style={styles.reflectionStatLabel}>Best Day</Text>
              <Text style={styles.reflectionStatValue}>😊 {reflection.bestDay}</Text>
            </View>
          </View>
        </View>
      )}

      {/* Gratitude CTA */}
      <TouchableOpacity
        style={styles.gratitudeCard}
        onPress={() => navigation.navigate('JournalEntry', { mode: 'gratitude' })}
        activeOpacity={0.85}
      >
        <View style={styles.gratitudeIconWrap}>
          <Text style={{ fontSize: 22 }}>✨</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.gratitudeTitle}>Daily Gratitude</Text>
          <Text style={styles.gratitudeSub}>What are 3 things you're thankful for today?</Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color="#16A34A" />
      </TouchableOpacity>

      {/* Section label */}
      <View style={styles.sectionRow}>
        <Text style={styles.sectionTitle}>My Journal Entries</Text>
        <Text style={styles.sectionCount}>{filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}</Text>
      </View>
    </View>
  );

  const renderEmpty = () => !loading ? (
    <View style={styles.emptyState}>
      <Text style={{ fontSize: 52, marginBottom: 12 }}>📖</Text>
      <Text style={styles.emptyTitle}>Start Your Journey</Text>
      <Text style={styles.emptySub}>Tap the + button below to write your first entry</Text>
    </View>
  ) : null;

  const renderFooter = () => filtered.length > 0 ? (
    <View style={styles.hugoTipsBar}>
      <SageMascot size={22} showParticles={false} />
      <Text style={styles.hugoTipText} numberOfLines={1}>{SAGE_TIPS[tipIdx]}</Text>
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" backgroundColor="#16A34A" />

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={({ item }) => (
          <EntryCard item={item} navigation={navigation} onDelete={handleDelete} />
        )}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      />

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('JournalEntry', { mode: 'entry' })}
        activeOpacity={0.85}
      >
        <MaterialCommunityIcons name="plus" size={28} color="#fff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F3F4F6' },
  listContent: { paddingBottom: 100 },

  // Header
  greenHeader: {
    backgroundColor: '#16A34A',
    paddingTop: 8, paddingBottom: 20,
    paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center',
  },
  backBtn: { padding: 4 },
  headerTitle: { color: '#fff', fontSize: 22, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 2 },
  headerLogo: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)' },

  // Search
  searchWrap: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 14,
    marginHorizontal: 16, marginTop: 16, marginBottom: 4,
    paddingHorizontal: 14, paddingVertical: 10,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  searchInput: { flex: 1, fontSize: 14, color: '#1E293B', marginLeft: 8, paddingVertical: 0 },

  // Filters
  filterRow: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  filterChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 14, paddingVertical: 7,
    backgroundColor: '#fff', borderRadius: 20,
    borderWidth: 1.5, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4, shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  filterChipActive: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  filterChipText: { fontSize: 13, color: '#64748B', fontWeight: '600' },
  filterActiveText: { color: '#fff', fontWeight: '700' },

  // Stats card
  statsCard: {
    flexDirection: 'row', backgroundColor: '#fff', borderRadius: 20,
    marginHorizontal: 16, marginBottom: 16, paddingVertical: 18, paddingHorizontal: 12,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 4 },
  statEmoji: { fontSize: 22 },
  statNum: { fontSize: 22, fontWeight: '800', color: '#1E293B' },
  statLabel: { fontSize: 11, color: '#6B7280', fontWeight: '600' },
  statDivider: { width: 1, backgroundColor: '#F1F5F9', marginVertical: 4 },

  // Generic card
  card: {
    backgroundColor: '#fff', borderRadius: 20,
    marginHorizontal: 16, marginBottom: 16, padding: 18,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B' },
  cardCaption: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  viewLink: { fontSize: 13, color: '#16A34A', fontWeight: '700' },

  // Mood timeline chart
  chartLine: {
    position: 'absolute', height: 2.5,
    backgroundColor: '#16A34A', borderRadius: 2, opacity: 0.55,
  },
  chartDot: {
    position: 'absolute', width: DOT_R * 2, height: DOT_R * 2,
    borderRadius: DOT_R, borderWidth: 2.5, borderColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 4, shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  chartEmoji: { fontSize: 7 },
  chartLabels: { flexDirection: 'row', marginTop: 8 },
  chartDay: { fontSize: 10, color: '#9CA3AF', fontWeight: '600' },

  // Weekly reflection card
  reflectionCard: {
    backgroundColor: '#F0FDF4', borderRadius: 20,
    borderLeftWidth: 4, borderLeftColor: '#16A34A',
    marginHorizontal: 16, marginBottom: 16, padding: 18,
    shadowColor: '#16A34A', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  reflectionTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  reflectionIconWrap: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 8,
  },
  reflectionHeading: { fontSize: 16, fontWeight: '700', color: '#14532D' },
  reflectionSub: { fontSize: 13, color: '#16A34A', marginBottom: 14, fontWeight: '500' },
  reflectionStats: { flexDirection: 'row' },
  reflectionStat: { flex: 1, alignItems: 'center' },
  reflectionStatLabel: { fontSize: 10, color: '#6B7280', fontWeight: '600', marginBottom: 4 },
  reflectionStatValue: { fontSize: 13, color: '#1E293B', fontWeight: '700', textAlign: 'center' },
  reflectionStatNote: { fontSize: 10, color: '#9CA3AF', marginTop: 2 },
  reflectionStatDivider: { width: 1, backgroundColor: '#BBF7D0', marginVertical: 2 },

  // Gratitude CTA
  gratitudeCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#fff', borderRadius: 20,
    marginHorizontal: 16, marginBottom: 16, padding: 18,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2, borderWidth: 1.5, borderColor: '#BBF7D0',
  },
  gratitudeIconWrap: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: '#ECFDF5', alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  gratitudeTitle: { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 3 },
  gratitudeSub: { fontSize: 12, color: '#6B7280' },

  // Section row
  sectionRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B' },
  sectionCount: { fontSize: 13, color: '#9CA3AF', fontWeight: '600' },

  // Entry card
  entryCard: {
    backgroundColor: '#fff', borderRadius: 18,
    marginHorizontal: 16, marginBottom: 14, padding: 16,
    borderLeftWidth: 4,
    shadowColor: '#000', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  entryDateTime: { fontSize: 11, color: '#9CA3AF', fontWeight: '600' },
  moodBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  moodBadgeLabel: { fontSize: 11, fontWeight: '700', marginLeft: 4 },
  entryTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B', marginBottom: 6 },
  entryPreview: { fontSize: 13, color: '#64748B', lineHeight: 20 },

  tagPill: { backgroundColor: '#F1F5F9', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, marginRight: 6 },
  tagPillText: { fontSize: 11, color: '#64748B', fontWeight: '600' },

  entryFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  wordCount: { fontSize: 11, color: '#9CA3AF', fontWeight: '600' },
  entryActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  privacyChip: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#F3F4F6', borderRadius: 8 },
  privacyChipText: { fontSize: 11, color: '#6B7280', fontWeight: '600' },
  askSageBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5,
    backgroundColor: '#F0FDF4', borderRadius: 10, borderWidth: 1, borderColor: '#BBF7D0',
  },
  askSageText: { fontSize: 11, color: '#16A34A', fontWeight: '700' },

  // Empty
  emptyState: { alignItems: 'center', paddingVertical: 40, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: '#1E293B', marginBottom: 8 },
  emptySub: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 22 },

  // Sage tips banner
  hugoTipsBar: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F0FDF4', borderRadius: 14,
    marginHorizontal: 16, marginTop: 8, marginBottom: 8,
    paddingHorizontal: 16, paddingVertical: 12,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  hugoTipText: { flex: 1, fontSize: 13, color: '#16A34A', fontWeight: '600' },

  // FAB
  fab: {
    position: 'absolute', bottom: 30, right: 24,
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: '#16A34A',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#14532D', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
});
