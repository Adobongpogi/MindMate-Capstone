import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, Alert, StatusBar, Switch, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import {
  MOOD_CONFIG,
  createJournalEntry,
  updateJournalEntry,
  saveGratitude,
  suggestTags,
} from '../services/journalService';
import SageMascot from '../components/SageMascot';

const ALL_TAGS = [
  '#school', '#stress', '#anxiety', '#friends', '#family',
  '#sleep', '#motivation', '#burnout', '#achievement', '#health',
];

export default function JournalEntryScreen({ navigation, route }) {
  const { mode = 'entry', entry = null } = route.params || {};
  const isEdit      = !!entry;
  const isGratitude = mode === 'gratitude';
  const { user }    = useAuth();

  // Common
  const [saving, setSaving]       = useState(false);

  // Entry fields
  const [mood, setMood]             = useState(entry?.mood || 'okay');
  const [title, setTitle]           = useState(entry?.title || '');
  const [content, setContent]       = useState(entry?.content || '');
  const [selectedTags, setTags]     = useState(entry?.tags || []);
  const [suggestedTags, setSuggested] = useState([]);
  const [isPrivate, setPrivate]     = useState(entry?.isPrivate || false);
  const [isFavorite, setFavorite]   = useState(entry?.isFavorite || false);
  const [tagInput, setTagInput]     = useState('');

  // Gratitude fields
  const [g1, setG1] = useState('');
  const [g2, setG2] = useState('');
  const [g3, setG3] = useState('');

  const contentRef = useRef(null);

  useEffect(() => {
    if (!isGratitude && content.length >= 20) {
      setSuggested(suggestTags(content));
    }
  }, [content]);

  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

  const toggleTag = (tag) => {
    setTags(prev => prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]);
  };

  const addCustomTag = () => {
    const t = tagInput.trim().toLowerCase();
    if (!t) return;
    const formatted = t.startsWith('#') ? t : `#${t}`;
    if (!selectedTags.includes(formatted)) setTags(prev => [...prev, formatted]);
    setTagInput('');
  };

  const handleSave = async () => {
    if (isGratitude) {
      if (!g1.trim() && !g2.trim() && !g3.trim()) {
        Alert.alert('Empty', 'Please fill in at least one gratitude item.');
        return;
      }
      setSaving(true);
      try {
        await saveGratitude(user.uid, [g1.trim(), g2.trim(), g3.trim()].filter(Boolean));
        navigation.goBack();
      } catch {
        Alert.alert('Error', 'Could not save. Please try again.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!content.trim()) {
      Alert.alert('Empty', 'Please write something before saving.');
      return;
    }

    setSaving(true);
    try {
      const data = {
        mood,
        title: title.trim() || 'Untitled Entry',
        content: content.trim(),
        tags: selectedTags,
        isPrivate,
        isFavorite,
      };
      if (isEdit) {
        await updateJournalEntry(entry.id, data);
      } else {
        await createJournalEntry(user.uid, data);
      }
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ── Gratitude Mode ─────────────────────────────────────────────────────────
  if (isGratitude) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack} activeOpacity={0.7}>
              <MaterialCommunityIcons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Daily Gratitude ✨</Text>
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={handleSave} disabled={saving} activeOpacity={0.8}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}>
            <View style={styles.gratitudeHero}>
              <Text style={{ fontSize: 48 }}>✨</Text>
              <Text style={styles.gratitudePrompt}>What are 3 things you're thankful for today?</Text>
              <Text style={styles.gratitudeNote}>Gratitude shifts your focus to the positive.</Text>
            </View>

            {[{ label: '1.', val: g1, set: setG1 }, { label: '2.', val: g2, set: setG2 }, { label: '3.', val: g3, set: setG3 }].map(
              ({ label, val, set }) => (
                <View key={label} style={styles.gratitudeInput}>
                  <Text style={styles.gratitudeNum}>{label}</Text>
                  <TextInput
                    style={styles.gratitudeTextInput}
                    value={val}
                    onChangeText={set}
                    placeholder="I'm grateful for…"
                    placeholderTextColor="#9CA3AF"
                    returnKeyType="next"
                    multiline
                  />
                </View>
              )
            )}

            <View style={styles.hugoTip}>
              <SageMascot size={24} showParticles={false} />
              <Text style={styles.hugoTipText}>
                Sage says: Research shows that daily gratitude journaling improves mood by up to 25%.
              </Text>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ── Entry Mode ────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBack} activeOpacity={0.7}>
            <MaterialCommunityIcons name="close" size={22} color="#64748B" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{isEdit ? 'Edit Entry' : 'New Entry'}</Text>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave} disabled={saving} activeOpacity={0.8}
          >
            <Text style={styles.saveBtnText}>{saving ? 'Saving…' : 'Save'}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scrollPad} showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">

          {/* Date */}
          <Text style={styles.dateLabel}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </Text>

          {/* Mood Selector */}
          <Text style={styles.sectionLabel}>How are you feeling?</Text>
          <View style={styles.moodRow}>
            {Object.entries(MOOD_CONFIG).map(([key, cfg]) => (
              <TouchableOpacity
                key={key}
                style={[styles.moodBtn, mood === key && { backgroundColor: cfg.bg, borderColor: cfg.color, borderWidth: 2 }]}
                onPress={() => setMood(key)}
                activeOpacity={0.75}
              >
                <Text style={styles.moodBtnEmoji}>{cfg.emoji}</Text>
                <Text style={[styles.moodBtnLabel, mood === key && { color: cfg.color, fontWeight: '700' }]}>
                  {cfg.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Title */}
          <TextInput
            style={styles.titleInput}
            value={title}
            onChangeText={setTitle}
            placeholder="Give your entry a title…"
            placeholderTextColor="#9CA3AF"
            returnKeyType="next"
            onSubmitEditing={() => contentRef.current?.focus()}
            blurOnSubmit={false}
          />

          {/* Content */}
          <TextInput
            ref={contentRef}
            style={styles.contentInput}
            value={content}
            onChangeText={setContent}
            placeholder="Write freely, no judgment…"
            placeholderTextColor="#9CA3AF"
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.wordCountText}>{wordCount} words</Text>

          {/* Tags */}
          <Text style={styles.sectionLabel}>Tags</Text>
          <View style={styles.tagsWrap}>
            {ALL_TAGS.map(tag => {
              const isSuggested = suggestedTags.includes(tag);
              const isSelected  = selectedTags.includes(tag);
              return (
                <TouchableOpacity
                  key={tag}
                  style={[
                    styles.tagChip,
                    isSelected  && styles.tagChipSelected,
                    isSuggested && !isSelected && styles.tagChipSuggested,
                  ]}
                  onPress={() => toggleTag(tag)}
                  activeOpacity={0.7}
                >
                  {isSuggested && !isSelected && (
                    <SageMascot size={16} showParticles={false} style={{ marginRight: 3 }} />
                  )}
                  <Text style={[
                    styles.tagChipText,
                    isSelected  && styles.tagChipTextSelected,
                    isSuggested && !isSelected && { color: '#16A34A' },
                  ]}>
                    {tag}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Custom tag input */}
          <View style={styles.tagInputRow}>
            <TextInput
              style={styles.tagTextInput}
              value={tagInput}
              onChangeText={setTagInput}
              placeholder="Add custom tag…"
              placeholderTextColor="#9CA3AF"
              returnKeyType="done"
              onSubmitEditing={addCustomTag}
            />
            <TouchableOpacity style={styles.tagAddBtn} onPress={addCustomTag} activeOpacity={0.7}>
              <MaterialCommunityIcons name="plus" size={18} color="#16A34A" />
            </TouchableOpacity>
          </View>

          {suggestedTags.length > 0 && (
            <View style={styles.aiHint}>
              <SageMascot size={20} showParticles={false} />
              <Text style={styles.aiHintText}>Sage suggested tags based on your entry</Text>
            </View>
          )}

          {/* Options */}
          <Text style={styles.sectionLabel}>Options</Text>
          <View style={styles.optionRow}>
            <View style={styles.optionLeft}>
              <MaterialCommunityIcons name="lock-outline" size={20} color="#6B7280" />
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.optionTitle}>Private Entry</Text>
                <Text style={styles.optionSub}>Only you can see this</Text>
              </View>
            </View>
            <Switch
              value={isPrivate} onValueChange={setPrivate}
              trackColor={{ false: '#E5E7EB', true: '#BBF7D0' }}
              thumbColor={isPrivate ? '#16A34A' : '#f4f3f4'}
            />
          </View>
          <View style={[styles.optionRow, { borderBottomWidth: 0 }]}>
            <View style={styles.optionLeft}>
              <MaterialCommunityIcons name="star-outline" size={20} color="#F59E0B" />
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.optionTitle}>Add to Favorites</Text>
                <Text style={styles.optionSub}>Save to your favorites collection</Text>
              </View>
            </View>
            <Switch
              value={isFavorite} onValueChange={setFavorite}
              trackColor={{ false: '#E5E7EB', true: '#FDE68A' }}
              thumbColor={isFavorite ? '#F59E0B' : '#f4f3f4'}
            />
          </View>

          {/* Community guidelines reminder */}
          <View style={styles.rulesNote}>
            <MaterialCommunityIcons name="shield-check-outline" size={16} color="#6B7280" />
            <Text style={styles.rulesText}>Your journal is private. Write authentically.</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  scrollPad: { padding: 20, paddingBottom: 60 },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
    backgroundColor: '#fff',
  },
  headerBack: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#1E293B' },
  saveBtn: {
    backgroundColor: '#16A34A', borderRadius: 20,
    paddingHorizontal: 20, paddingVertical: 8,
  },
  saveBtnDisabled: { backgroundColor: '#9CA3AF' },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  dateLabel: { fontSize: 13, color: '#9CA3AF', fontWeight: '600', marginBottom: 20 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: '#64748B', marginBottom: 10, marginTop: 4 },

  // Mood row
  moodRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  moodBtn: {
    flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 2,
    backgroundColor: '#F8FAFC', borderRadius: 14,
    borderWidth: 1.5, borderColor: '#E5E7EB',
  },
  moodBtnEmoji: { fontSize: 22, marginBottom: 4 },
  moodBtnLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '600' },

  // Inputs
  titleInput: {
    fontSize: 22, fontWeight: '800', color: '#1E293B',
    borderBottomWidth: 1.5, borderBottomColor: '#F1F5F9',
    paddingBottom: 12, marginBottom: 16,
  },
  contentInput: {
    fontSize: 15, color: '#374151', lineHeight: 24,
    minHeight: 160, textAlignVertical: 'top',
    backgroundColor: '#F8FAFC', borderRadius: 16,
    padding: 16, marginBottom: 8,
  },
  wordCountText: { fontSize: 11, color: '#9CA3AF', textAlign: 'right', marginBottom: 20 },

  // Tags
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  tagChip: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 6,
    backgroundColor: '#F1F5F9', borderRadius: 20,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  tagChipSelected: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  tagChipSuggested: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0', borderWidth: 1.5 },
  tagChipText: { fontSize: 12, color: '#64748B', fontWeight: '600' },
  tagChipTextSelected: { color: '#fff' },

  tagInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  tagTextInput: {
    flex: 1, backgroundColor: '#F8FAFC', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 9, fontSize: 13, color: '#1E293B',
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  tagAddBtn: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0',
    alignItems: 'center', justifyContent: 'center',
  },
  aiHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 20 },
  aiHintText: { fontSize: 11, color: '#16A34A', fontWeight: '600' },

  // Options
  optionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9',
  },
  optionLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  optionTitle: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  optionSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },

  rulesNote: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#F8FAFC', borderRadius: 12, padding: 14, marginTop: 20,
  },
  rulesText: { fontSize: 12, color: '#6B7280', flex: 1 },

  // Gratitude mode
  gratitudeHero: { alignItems: 'center', paddingVertical: 24, marginBottom: 8 },
  gratitudePrompt: { fontSize: 18, fontWeight: '800', color: '#1E293B', textAlign: 'center', marginTop: 12, marginBottom: 6 },
  gratitudeNote: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  gratitudeInput: {
    flexDirection: 'row', alignItems: 'flex-start',
    backgroundColor: '#F8FAFC', borderRadius: 16, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  gratitudeNum: { fontSize: 16, fontWeight: '800', color: '#16A34A', marginRight: 12, marginTop: 2 },
  gratitudeTextInput: { flex: 1, fontSize: 15, color: '#1E293B', lineHeight: 22 },
  hugoTip: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    backgroundColor: '#F0FDF4', borderRadius: 14, padding: 14, marginTop: 12,
  },
  hugoTipText: { flex: 1, fontSize: 13, color: '#16A34A', lineHeight: 20 },
});
