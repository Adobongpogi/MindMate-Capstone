import React, { useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TextInput, TouchableOpacity, Switch, Alert, ActivityIndicator, StatusBar,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useAuth } from '../context/AuthContext';
import { createPost, containsBadWords, detectCrisis } from '../services/mindSpaceService';
import { getUserProfile } from '../services/userService';
import SageMascot from '../components/SageMascot';

// ── Data ──────────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { id: 'Academic Stress', icon: 'book-open-variant' },
  { id: 'Anxiety',         icon: 'emoticon-sad-outline' },
  { id: 'Motivation',      icon: 'rocket-launch-outline' },
  { id: 'Study Tips',      icon: 'lightbulb-outline' },
  { id: 'Relationship',    icon: 'heart-outline' },
  { id: 'Family',          icon: 'home-heart' },
  { id: 'Vent',            icon: 'emoticon-angry-outline' },
  { id: 'Success Story',   icon: 'star-outline' },
  { id: 'Advice Needed',   icon: 'help-circle-outline' },
  { id: 'Mental Wellness', icon: 'brain' },
];

const CATEGORY_STYLE = {
  'Academic Stress': { bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' },
  'Anxiety':         { bg: '#FCE7F3', text: '#9D174D', border: '#FBCFE8' },
  'Motivation':      { bg: '#D1FAE5', text: '#065F46', border: '#6EE7B7' },
  'Study Tips':      { bg: '#DBEAFE', text: '#1E40AF', border: '#BFDBFE' },
  'Relationship':    { bg: '#FEE2E2', text: '#991B1B', border: '#FECACA' },
  'Family':          { bg: '#EDE9FE', text: '#4C1D95', border: '#DDD6FE' },
  'Vent':            { bg: '#FEF9C3', text: '#713F12', border: '#FDE68A' },
  'Success Story':   { bg: '#DCFCE7', text: '#14532D', border: '#BBF7D0' },
  'Advice Needed':   { bg: '#E0F2FE', text: '#0369A1', border: '#BAE6FD' },
  'Mental Wellness': { bg: '#F3E8FF', text: '#6B21A8', border: '#E9D5FF' },
};

const MOODS = [
  { id: 'Great', emoji: '😊' },
  { id: 'Good',  emoji: '🙂' },
  { id: 'Okay',  emoji: '😐' },
  { id: 'Low',   emoji: '😔' },
  { id: 'Sad',   emoji: '😢' },
];

// ── Screen ────────────────────────────────────────────────────────────────────
export default function CreatePostScreen({ route, navigation }) {
  const { user } = useAuth();
  const [isAnonymous, setIsAnonymous] = useState(route.params?.isAnonymous ? true : false);
  const [category, setCategory]       = useState(null);
  const [mood, setMood]               = useState(null);
  const [content, setContent]         = useState('');
  const [askSage, setAskSage]         = useState(false);
  const [submitting, setSubmitting]   = useState(false);

  const canPost = content.trim().length >= 10 && !!category;

  const handleSubmit = async () => {
    if (!canPost) return;

    if (containsBadWords(content)) {
      Alert.alert(
        'Inappropriate Content',
        'Your post contains language that violates our community guidelines. Please revise and try again.',
        [{ text: 'OK' }]
      );
      return;
    }

    if (detectCrisis(content)) {
      Alert.alert(
        "🚨 We're Here for You",
        'It sounds like you may be going through something very serious.\n\n' +
        '📞 Crisis Hotline: 1553\n📞 Guidance Office: ext. 101\n\n' +
        'Would you like to talk with Sage privately instead?',
        [
          {
            text: 'Talk to Sage',
            onPress: () => navigation.navigate('Root', {
              screen: 'Chatbot',
              params: { initialMessage: content, isUserMessage: true },
            }),
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
      return;
    }

    setSubmitting(true);
    try {
      let userName = null;
      let photoURL = null;
      if (!isAnonymous) {
        try {
          const profile = await getUserProfile(user.uid);
          userName = profile?.name || user?.email?.split('@')[0] || 'Student';
          photoURL = profile?.profileImage || null;
        } catch {
          userName = user?.email?.split('@')[0] || 'Student';
        }
      }

      await createPost({
        userId: user.uid,
        userName: isAnonymous ? null : userName,
        photoURL: isAnonymous ? null : photoURL,
        isAnonymous,
        category,
        mood,
        content: content.trim(),
        askSage,
      });

      navigation.goBack();
    } catch (e) {
      console.error('Create post error:', e);
      Alert.alert('Error', 'Failed to create post. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.closeBtn}>
          <MaterialCommunityIcons name="close" size={22} color="#374151" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Post</Text>
        <TouchableOpacity
          style={[styles.postBtn, !canPost && styles.postBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting || !canPost}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={[styles.postBtnText, !canPost && styles.postBtnTextDisabled]}>
              Post
            </Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Post As ─────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Post as</Text>
          <View style={styles.postAsRow}>
            <TouchableOpacity
              style={[styles.postAsOption, isAnonymous && styles.postAsActive]}
              onPress={() => setIsAnonymous(true)}
            >
              <MaterialCommunityIcons
                name="incognito"
                size={20}
                color={isAnonymous ? COLORS.primary : '#9CA3AF'}
              />
              <Text style={[styles.postAsText, isAnonymous && styles.postAsTextActive]}>
                Anonymous
              </Text>
              {isAnonymous && (
                <MaterialCommunityIcons name="check-circle" size={16} color={COLORS.primary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.postAsOption, !isAnonymous && styles.postAsActive]}
              onPress={() => setIsAnonymous(false)}
            >
              <MaterialCommunityIcons
                name="account-circle-outline"
                size={20}
                color={!isAnonymous ? COLORS.primary : '#9CA3AF'}
              />
              <Text style={[styles.postAsText, !isAnonymous && styles.postAsTextActive]}>
                With Name
              </Text>
              {!isAnonymous && (
                <MaterialCommunityIcons name="check-circle" size={16} color={COLORS.primary} />
              )}
            </TouchableOpacity>
          </View>
          {isAnonymous && (
            <View style={styles.anonNotice}>
              <MaterialCommunityIcons name="shield-lock" size={13} color={COLORS.primary} />
              <Text style={styles.anonNoticeText}>
                Your identity will be completely hidden from other students.
              </Text>
            </View>
          )}
        </View>

        {/* ── Category ────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Category <Text style={styles.required}>*</Text></Text>
          <Text style={styles.sectionSub}>Choose the topic that best fits your post</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map(cat => {
              const cs = CATEGORY_STYLE[cat.id] || { bg: '#F3F4F6', text: '#6B7280', border: '#E5E7EB' };
              const selected = category === cat.id;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.categoryChip,
                    { backgroundColor: cs.bg, borderColor: selected ? cs.text : cs.border },
                    selected && styles.categoryChipSelected,
                  ]}
                  onPress={() => setCategory(prev => prev === cat.id ? null : cat.id)}
                >
                  <MaterialCommunityIcons name={cat.icon} size={14} color={cs.text} />
                  <Text style={[styles.categoryChipText, { color: cs.text }]}>{cat.id}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ── Mood ────────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>How are you feeling? <Text style={styles.optional}>(optional)</Text></Text>
          <View style={styles.moodRow}>
            {MOODS.map(m => (
              <TouchableOpacity
                key={m.id}
                style={[styles.moodOption, mood === m.id && styles.moodOptionActive]}
                onPress={() => setMood(prev => prev === m.id ? null : m.id)}
              >
                <Text style={styles.moodEmoji}>{m.emoji}</Text>
                <Text style={[styles.moodLabel, mood === m.id && styles.moodLabelActive]}>
                  {m.id}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Content ─────────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>What's on your mind? <Text style={styles.required}>*</Text></Text>
          <TextInput
            style={styles.contentInput}
            placeholder="Share your thoughts, struggles, questions, or victories here. This is a safe space..."
            placeholderTextColor="#9CA3AF"
            value={content}
            onChangeText={text => setContent(text.slice(0, 1000))}
            multiline
            textAlignVertical="top"
          />
          <Text style={[styles.charCount, content.length > 900 && styles.charCountWarn]}>
            {content.length} / 1000
          </Text>
          {content.trim().length > 0 && content.trim().length < 10 && (
            <Text style={styles.minLengthHint}>Please write at least 10 characters.</Text>
          )}
        </View>

        {/* ── Ask Sage ────────────────────────────────────────────────────── */}
        <View style={styles.hugoSection}>
          <View style={styles.hugoLeft}>
            <View style={styles.hugoIconWrap}>
              <SageMascot size={34} showParticles={false} />
            </View>
            <View>
              <Text style={styles.hugoTitle}>Ask Sage to help</Text>
              <Text style={styles.hugoSub}>Sage will add coping tips to your post</Text>
            </View>
          </View>
          <Switch
            value={askSage}
            onValueChange={setAskSage}
            trackColor={{ false: '#D1D5DB', true: COLORS.primary }}
            thumbColor="#fff"
          />
        </View>

        {/* ── Community Rules ──────────────────────────────────────────────── */}
        <View style={styles.rulesBox}>
          <MaterialCommunityIcons name="shield-check-outline" size={16} color={COLORS.primary} />
          <Text style={styles.rulesText}>
            Community Rules: Be respectful · No hate or bullying · Support each other · Keep it safe.
            Violations will be removed.
          </Text>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
    backgroundColor: '#fff',
  },
  closeBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B' },
  postBtn: {
    backgroundColor: COLORS.primary, paddingHorizontal: 20,
    paddingVertical: 8, borderRadius: 20, minWidth: 60, alignItems: 'center',
  },
  postBtnDisabled: { backgroundColor: '#D1D5DB' },
  postBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  postBtnTextDisabled: { color: '#9CA3AF' },

  scroll: { flex: 1 },
  scrollContent: { padding: 20 },

  section: { marginBottom: 24 },
  sectionLabel: { fontSize: 15, fontWeight: '700', color: '#1E293B', marginBottom: 8 },
  sectionSub: { fontSize: 12, color: '#9CA3AF', marginBottom: 12, marginTop: -4 },
  required: { color: COLORS.primary },
  optional: { color: '#9CA3AF', fontWeight: '400', fontSize: 12 },

  // Post As
  postAsRow: { flexDirection: 'row', gap: 10 },
  postAsOption: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
  },
  postAsActive: {
    borderColor: COLORS.primary, backgroundColor: '#F0FDF4',
  },
  postAsText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },
  postAsTextActive: { color: COLORS.primary },
  anonNotice: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    marginTop: 10, backgroundColor: '#F0FDF4', borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: '#BBF7D0',
  },
  anonNoticeText: { fontSize: 12, color: '#065F46', flex: 1 },

  // Category
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1.5,
  },
  categoryChipSelected: { borderWidth: 2, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  categoryChipText: { fontSize: 12, fontWeight: '700' },

  // Mood
  moodRow: { flexDirection: 'row', justifyContent: 'space-between' },
  moodOption: {
    flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 12,
    borderWidth: 1.5, borderColor: '#E5E7EB', backgroundColor: '#F9FAFB',
    marginHorizontal: 3,
  },
  moodOptionActive: { borderColor: COLORS.primary, backgroundColor: '#F0FDF4' },
  moodEmoji: { fontSize: 24, marginBottom: 4 },
  moodLabel: { fontSize: 10, color: '#6B7280', fontWeight: '600' },
  moodLabelActive: { color: COLORS.primary },

  // Content
  contentInput: {
    backgroundColor: '#F9FAFB', borderRadius: 14, borderWidth: 1.5,
    borderColor: '#E5E7EB', padding: 14, fontSize: 15, color: '#1E293B',
    minHeight: 130, lineHeight: 22,
  },
  charCount: { fontSize: 11, color: '#9CA3AF', textAlign: 'right', marginTop: 6 },
  charCountWarn: { color: '#EF4444' },
  minLengthHint: { fontSize: 11, color: '#F59E0B', marginTop: 4 },

  // Sage
  hugoSection: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#F0FDF4', borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: '#BBF7D0', marginBottom: 20,
  },
  hugoLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  hugoIconWrap: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#BBF7D0',
    alignItems: 'center', justifyContent: 'center',
  },
  hugoTitle: { fontSize: 14, fontWeight: '700', color: '#065F46' },
  hugoSub: { fontSize: 12, color: '#6B7280', marginTop: 2 },

  // Rules
  rulesBox: {
    flexDirection: 'row', gap: 8, alignItems: 'flex-start',
    backgroundColor: '#F0FDF4', borderRadius: 12, padding: 12,
    borderWidth: 1, borderColor: '#BBF7D0',
  },
  rulesText: { fontSize: 12, color: '#374151', lineHeight: 18, flex: 1 },
});
