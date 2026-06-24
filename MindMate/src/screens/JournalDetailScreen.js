import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  Alert, StatusBar, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  MOOD_CONFIG,
  deleteJournalEntry,
  updateJournalEntry,
} from '../services/journalService';
import SageMascot from '../components/SageMascot';

export default function JournalDetailScreen({ navigation, route }) {
  const { entry: initialEntry } = route.params || {};
  const [entry, setEntry] = useState(initialEntry);
  const [locked, setLocked] = useState(entry?.isPrivate || false);

  if (!entry) {
    return (
      <SafeAreaView style={styles.safe} edges={['top','bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#6B7280' }}>Entry not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const mood     = MOOD_CONFIG[entry.mood];
  const words    = entry.content?.trim().split(/\s+/).filter(Boolean).length || 0;
  const fmtDate  = (ts) => {
    if (!ts) return '';
    const d = ts.toDate?.() || new Date(ts);
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };
  const fmtTime  = (ts) => {
    if (!ts) return '';
    const d = ts.toDate?.() || new Date(ts);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const handleDelete = () => {
    Alert.alert('Delete Entry', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await deleteJournalEntry(entry.id);
          navigation.goBack();
        },
      },
    ]);
  };

  const toggleFavorite = async () => {
    const updated = { ...entry, isFavorite: !entry.isFavorite };
    setEntry(updated);
    await updateJournalEntry(entry.id, { isFavorite: !entry.isFavorite });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${entry.title || 'Journal Entry'}\n\n${entry.content}`,
        title: entry.title || 'My Journal Entry',
      });
    } catch { /* ignore */ }
  };

  const handleAskSage = () => {
    navigation.navigate('Root', {
      screen: 'Chatbot',
      params: {
        initialMessage: `I want to reflect on my journal entry titled "${entry.title || 'Untitled'}" — here's what I wrote: ${entry.content?.slice(0, 400)}. Can you help me understand my feelings better?`,
        isUserMessage: true,
      },
    });
  };

  // ── Private lock overlay ──────────────────────────────────────────────────
  if (locked) {
    return (
      <SafeAreaView style={styles.safe} edges={['top','bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#1E293B" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Private Entry</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.lockScreen}>
          <View style={styles.lockIcon}>
            <MaterialCommunityIcons name="lock" size={48} color="#16A34A" />
          </View>
          <Text style={styles.lockTitle}>This entry is private</Text>
          <Text style={styles.lockSub}>This entry is protected. Unlock to read its contents.</Text>
          <TouchableOpacity style={styles.unlockBtn} onPress={() => setLocked(false)} activeOpacity={0.85}>
            <MaterialCommunityIcons name="lock-open-outline" size={18} color="#fff" />
            <Text style={styles.unlockBtnText}>Unlock Entry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Full entry view ───────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top','bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn} activeOpacity={0.7}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1E293B" />
        </TouchableOpacity>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={toggleFavorite} style={styles.headerBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons
              name={entry.isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={entry.isFavorite ? '#F59E0B' : '#6B7280'}
            />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleShare} style={styles.headerBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="share-outline" size={22} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.navigate('JournalEntry', { mode: 'entry', entry })}
            style={styles.headerBtn}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons name="pencil-outline" size={22} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDelete} style={styles.headerBtn} activeOpacity={0.7}>
            <MaterialCommunityIcons name="trash-can-outline" size={22} color="#EF4444" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>

        {/* Meta row */}
        <View style={styles.metaRow}>
          <View>
            <Text style={styles.metaDate}>{fmtDate(entry.createdAt)}</Text>
            <Text style={styles.metaTime}>{fmtTime(entry.createdAt)}</Text>
          </View>
          <View style={styles.metaBadges}>
            {entry.isPrivate && (
              <View style={styles.privateBadge}>
                <MaterialCommunityIcons name="lock" size={11} color="#6B7280" />
                <Text style={styles.privateBadgeText}>Private</Text>
              </View>
            )}
            {mood && (
              <View style={[styles.moodBadge, { backgroundColor: mood.bg }]}>
                <Text style={{ fontSize: 14 }}>{mood.emoji}</Text>
                <Text style={[styles.moodBadgeText, { color: mood.color }]}>{mood.label}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Title */}
        <Text style={styles.entryTitle}>{entry.title || 'Untitled Entry'}</Text>

        {/* Divider */}
        <View style={styles.divider} />

        {/* Content */}
        <Text style={styles.entryContent}>{entry.content}</Text>

        {/* Tags */}
        {entry.tags?.length > 0 && (
          <View style={styles.tagsRow}>
            {entry.tags.map(tag => (
              <View key={tag} style={styles.tagPill}>
                <Text style={styles.tagPillText}>{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Word count */}
        <Text style={styles.wordCountText}>{words} words</Text>

        {/* Mood insight */}
        {mood && (
          <View style={[styles.moodInsight, { backgroundColor: mood.bg }]}>
            <Text style={{ fontSize: 28, marginBottom: 6 }}>{mood.emoji}</Text>
            <Text style={[styles.moodInsightTitle, { color: mood.color }]}>
              You felt {mood.label} when writing this
            </Text>
            <Text style={styles.moodInsightSub}>
              {entry.mood === 'great' && 'What a wonderful day! You were on top of the world.'}
              {entry.mood === 'good'  && 'You were in a positive headspace. Great energy!'}
              {entry.mood === 'okay'  && 'A balanced day — neither high nor low. That\'s okay!'}
              {entry.mood === 'low'   && 'You were going through a tough time. Be kind to yourself.'}
              {entry.mood === 'sad'   && 'It was a hard day. Remember, every dark night ends in dawn.'}
            </Text>
          </View>
        )}

        {/* Ask Sage — prominent CTA */}
        <TouchableOpacity style={styles.askSageCard} onPress={handleAskSage} activeOpacity={0.85}>
          <View style={styles.askSageLeft}>
            <View style={styles.askSageIcon}>
              <SageMascot size={38} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.askSageTitle}>Ask Sage About This Entry</Text>
              <Text style={styles.askSageSub}>Get AI-powered insights and reflection support</Text>
            </View>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={22} color="#16A34A" />
        </TouchableOpacity>

        {/* Suggested prompts */}
        <Text style={styles.promptsLabel}>Ask Sage about…</Text>
        {[
          `Why did I feel ${mood?.label || 'this way'}?`,
          'What patterns do you see in my writing?',
          'How can I improve my mood tomorrow?',
        ].map(prompt => (
          <TouchableOpacity
            key={prompt}
            style={styles.promptChip}
            onPress={() => navigation.navigate('Root', {
              screen: 'Chatbot',
              params: {
                initialMessage: `${prompt} (Context: "${entry.title || 'Untitled'}" — ${entry.content?.slice(0, 200)})`,
                isUserMessage: true,
              },
            })}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name="message-question-outline" size={14} color="#16A34A" style={{ marginRight: 8 }} />
            <Text style={styles.promptText}>{prompt}</Text>
            <MaterialCommunityIcons name="arrow-right" size={14} color="#9CA3AF" />
          </TouchableOpacity>
        ))}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  headerBtn: { padding: 8 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B' },
  headerActions: { flexDirection: 'row', alignItems: 'center' },

  // Content
  content: { padding: 24, paddingTop: 20 },

  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  metaDate: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  metaTime: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  metaBadges: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  privateBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 8, paddingVertical: 4, backgroundColor: '#F3F4F6', borderRadius: 10,
  },
  privateBadgeText: { fontSize: 11, color: '#6B7280', fontWeight: '600' },
  moodBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 },
  moodBadgeText: { fontSize: 13, fontWeight: '700', marginLeft: 5 },

  entryTitle: { fontSize: 26, fontWeight: '900', color: '#0F172A', lineHeight: 34, marginBottom: 16 },
  divider: { height: 1.5, backgroundColor: '#F1F5F9', marginBottom: 20 },
  entryContent: { fontSize: 16, color: '#374151', lineHeight: 28, marginBottom: 24 },

  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tagPill: { backgroundColor: '#F1F5F9', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 5 },
  tagPillText: { fontSize: 12, color: '#64748B', fontWeight: '600' },

  wordCountText: { fontSize: 12, color: '#9CA3AF', fontWeight: '600', marginBottom: 24 },

  // Mood insight
  moodInsight: {
    borderRadius: 18, padding: 20, alignItems: 'center',
    marginBottom: 20, borderWidth: 0,
  },
  moodInsightTitle: { fontSize: 15, fontWeight: '800', textAlign: 'center', marginBottom: 6 },
  moodInsightSub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 20 },

  // Ask Sage card
  askSageCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F0FDF4', borderRadius: 18, padding: 18, marginBottom: 20,
    borderWidth: 1.5, borderColor: '#BBF7D0',
    shadowColor: '#16A34A', shadowOpacity: 0.1, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  askSageLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  askSageIcon: {
    width: 46, height: 46, borderRadius: 14,
    backgroundColor: '#DCFCE7', alignItems: 'center', justifyContent: 'center', marginRight: 14,
  },
  askSageTitle: { fontSize: 15, fontWeight: '800', color: '#14532D', marginBottom: 3 },
  askSageSub: { fontSize: 12, color: '#16A34A' },

  // Prompt chips
  promptsLabel: { fontSize: 13, fontWeight: '700', color: '#9CA3AF', marginBottom: 10 },
  promptChip: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 14, marginBottom: 8,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  promptText: { flex: 1, fontSize: 14, color: '#374151', fontWeight: '600' },

  // Lock screen
  lockScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  lockIcon: {
    width: 90, height: 90, borderRadius: 28,
    backgroundColor: '#F0FDF4', borderWidth: 2, borderColor: '#BBF7D0',
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  lockTitle: { fontSize: 22, fontWeight: '800', color: '#1E293B', marginBottom: 10 },
  lockSub: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 22, marginBottom: 32 },
  unlockBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#16A34A', borderRadius: 16,
    paddingHorizontal: 28, paddingVertical: 14,
    shadowColor: '#16A34A', shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  unlockBtnText: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
