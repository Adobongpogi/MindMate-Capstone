import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, FlatList,
  TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useAuth } from '../context/AuthContext';
import {
  subscribePosts, toggleReaction, toggleSave, getUserSavedIds,
} from '../services/mindSpaceService';
import { getUserProfile } from '../services/userService';
import UserAvatar from '../components/UserAvatar';
import SageMascot from '../components/SageMascot';

// ── Constants ─────────────────────────────────────────────────────────────────
const TRENDING = [
  '#Midterms', '#Burnout', '#MentalHealth',
  '#Enrollment', '#Thesis', '#Relationships', '#StudyTips',
];

export const CATEGORY_STYLE = {
  'Academic Stress': { bg: '#FEF3C7', text: '#92400E' },
  'Anxiety':         { bg: '#FCE7F3', text: '#9D174D' },
  'Motivation':      { bg: '#D1FAE5', text: '#065F46' },
  'Study Tips':      { bg: '#DBEAFE', text: '#1E40AF' },
  'Relationship':    { bg: '#FEE2E2', text: '#991B1B' },
  'Family':          { bg: '#EDE9FE', text: '#4C1D95' },
  'Vent':            { bg: '#FEF9C3', text: '#713F12' },
  'Success Story':   { bg: '#DCFCE7', text: '#14532D' },
  'Advice Needed':   { bg: '#E0F2FE', text: '#0369A1' },
  'Mental Wellness': { bg: '#F3E8FF', text: '#6B21A8' },
};

export const MOOD_EMOJI = { Great: '😊', Good: '🙂', Okay: '😐', Low: '😔', Sad: '😢' };

const REACTIONS = [
  { id: 'support', emoji: '❤️', label: 'Support' },
  { id: 'relate',  emoji: '🤝', label: 'I Relate' },
  { id: 'helpful', emoji: '💡', label: 'Helpful' },
  { id: 'strong',  emoji: '💪', label: 'Stay Strong' },
  { id: 'hugs',    emoji: '🫂', label: 'Hugs' },
];

const FILTERS = [
  { id: 'hot', label: '🔥 Hot' },
  { id: 'new', label: '🆕 New' },
  { id: 'top', label: '⭐ Top' },
];

function timeAgo(timestamp) {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function applyFilter(posts, filter) {
  if (filter === 'new') return [...posts].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() || 0;
    const tb = b.createdAt?.toMillis?.() || 0;
    return tb - ta;
  });
  if (filter === 'top') return [...posts].sort((a, b) => (b.totalReactions || 0) - (a.totalReactions || 0));
  // hot = last 48h by reactions
  const cutoff = Date.now() - 48 * 60 * 60 * 1000;
  return [...posts]
    .filter(p => (p.createdAt?.toMillis?.() || 0) > cutoff || posts.indexOf(p) < 10)
    .sort((a, b) => (b.totalReactions || 0) - (a.totalReactions || 0));
}

// ── Post Card ─────────────────────────────────────────────────────────────────
function PostCard({ post, navigation, onReact, isSaved, onSave, myReactions }) {
  const catStyle = CATEGORY_STYLE[post.category] || { bg: '#F3F4F6', text: '#6B7280' };

  return (
    <TouchableOpacity
      style={styles.postCard}
      onPress={() => navigation.navigate('PostDetail', { postId: post.id })}
      activeOpacity={0.92}
    >
      {/* Post header */}
      <View style={styles.postHeader}>
        <UserAvatar
          photoURL={post.isAnonymous ? null : post.photoURL}
          name={post.isAnonymous ? null : (post.displayName || post.userName)}
          size={38}
          isAnonymous={post.isAnonymous}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.postAuthor}>
            {post.isAnonymous ? 'Anonymous' : (post.displayName || post.userName || 'Student')}
          </Text>
          <Text style={styles.postTime}>{timeAgo(post.createdAt)}</Text>
        </View>
        <View style={styles.badgesWrap}>
          {post.category && (
            <View style={[styles.catBadge, { backgroundColor: catStyle.bg }]}>
              <Text style={[styles.catBadgeText, { color: catStyle.text }]}>{post.category}</Text>
            </View>
          )}
          {post.mood && (
            <View style={styles.moodBadge}>
              <Text style={styles.moodBadgeText}>{MOOD_EMOJI[post.mood]} {post.mood}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Content */}
      <Text style={styles.postContent} numberOfLines={4}>{post.content}</Text>

      {/* Reactions */}
      <View style={styles.reactionsRow}>
        {REACTIONS.slice(0, 3).map(r => (
          <TouchableOpacity
            key={r.id}
            style={[styles.reactionBtn, myReactions?.includes(r.id) && styles.reactionBtnActive]}
            onPress={() => onReact(post.id, r.id)}
          >
            <Text style={styles.reactionEmoji}>{r.emoji}</Text>
            <Text style={styles.reactionCount}>{post.reactions?.[r.id] || 0}</Text>
          </TouchableOpacity>
        ))}
        <View style={styles.moreReactions}>
          {REACTIONS.slice(3).map(r => (
            <TouchableOpacity key={r.id} onPress={() => onReact(post.id, r.id)} style={styles.moreReactionBtn}>
              <Text style={styles.reactionEmoji}>{r.emoji}</Text>
              <Text style={styles.reactionCount}>{post.reactions?.[r.id] || 0}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Actions */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => navigation.navigate('PostDetail', { postId: post.id })}
        >
          <MaterialCommunityIcons name="comment-outline" size={15} color="#6B7280" />
          <Text style={styles.actionText}>{post.commentCount || 0} Comments</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionBtn} onPress={() => onSave(post.id)}>
          <MaterialCommunityIcons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={15}
            color={isSaved ? COLORS.primary : '#6B7280'}
          />
          <Text style={[styles.actionText, isSaved && { color: COLORS.primary }]}>
            {isSaved ? 'Saved' : 'Save'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionBtn, styles.hugoActionBtn]}
          onPress={() => navigation.navigate('PostDetail', { postId: post.id, openSage: true })}
        >
          <SageMascot size={22} showParticles={false} />
          <Text style={[styles.actionText, { color: COLORS.primary, fontWeight: '700' }]}>Ask Sage</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function MindSpaceScreen({ navigation }) {
  const { user } = useAuth();
  const [filter, setFilter] = useState('hot');
  const [allPosts, setAllPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savedIds, setSavedIds] = useState([]);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [myReactionsMap, setMyReactionsMap] = useState({});
  const [userProfile, setUserProfile] = useState(null);

  // Load current user's Firestore profile for header avatar + future posts
  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then(setUserProfile).catch(() => {});
  }, [user]);

  // Subscribe to posts
  useEffect(() => {
    if (!user) return;
    const unsub = subscribePosts(
      (posts) => { setAllPosts(posts); setLoading(false); setRefreshing(false); },
      () => setLoading(false)
    );
    return unsub;
  }, [user]);

  // Load saved IDs
  useEffect(() => {
    if (!user) return;
    getUserSavedIds(user.uid).then(setSavedIds).catch(() => {});
  }, [user]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 1200);
  }, []);

  const handleReact = async (postId, reactionType) => {
    if (!user) return;
    try {
      const added = await toggleReaction(postId, reactionType, user.uid);
      setMyReactionsMap(prev => {
        const current = prev[postId] || [];
        return {
          ...prev,
          [postId]: added
            ? [...current, reactionType]
            : current.filter(r => r !== reactionType),
        };
      });
    } catch (e) {
      console.error('Reaction error:', e);
    }
  };

  const handleSave = async (postId) => {
    if (!user) return;
    try {
      const saved = await toggleSave(postId, user.uid);
      setSavedIds(prev => saved ? [...prev, postId] : prev.filter(id => id !== postId));
    } catch (e) {
      console.error('Save error:', e);
    }
  };

  // Filter + sort posts — exclude posts hidden by admin
  let displayPosts = applyFilter(allPosts.filter(p => p.status !== 'Hidden'), filter);
  if (selectedTopic) {
    const kw = selectedTopic.replace('#', '').toLowerCase();
    displayPosts = displayPosts.filter(p =>
      p.content?.toLowerCase().includes(kw) ||
      p.category?.toLowerCase().includes(kw)
    );
  }

  const ListHeader = (
    <View>
      {/* Filters */}
      <View style={styles.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.id}
            style={[styles.filterTab, filter === f.id && styles.filterTabActive]}
            onPress={() => setFilter(f.id)}
          >
            <Text style={[styles.filterTabText, filter === f.id && styles.filterTabTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Trending */}
      <View style={styles.trendingHeader}>
        <Text style={styles.trendingTitle}>Trending Topics</Text>
        <TouchableOpacity onPress={() => setSelectedTopic(null)}>
          <Text style={styles.viewAll}>{selectedTopic ? 'Clear' : 'View All'}</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.trendingScroll}
      >
        {TRENDING.map(topic => (
          <TouchableOpacity
            key={topic}
            style={[styles.trendingChip, selectedTopic === topic && styles.trendingChipActive]}
            onPress={() => setSelectedTopic(prev => prev === topic ? null : topic)}
          >
            <Text style={[styles.trendingChipText, selectedTopic === topic && styles.trendingChipTextActive]}>
              {topic}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Create post prompt */}
      <View style={styles.createCard}>
        <View style={styles.createTop}>
          <View style={styles.createAvatar}>
            <MaterialCommunityIcons name="incognito" size={20} color={COLORS.primary} />
          </View>
          <TouchableOpacity
            style={styles.createInput}
            onPress={() => navigation.navigate('CreatePost')}
            activeOpacity={0.7}
          >
            <Text style={styles.createPlaceholder}>What's on your mind today?</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.createEditBtn}
            onPress={() => navigation.navigate('CreatePost')}
          >
            <MaterialCommunityIcons name="pencil-circle" size={32} color={COLORS.primary} />
          </TouchableOpacity>
        </View>
        <View style={styles.createBottom}>
          <TouchableOpacity
            style={styles.createAnonBtn}
            onPress={() => navigation.navigate('CreatePost', { isAnonymous: true })}
          >
            <MaterialCommunityIcons name="shield-check" size={14} color={COLORS.primary} />
            <Text style={styles.createAnonText}>Post Anonymously</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.createNameBtn}
            onPress={() => navigation.navigate('CreatePost', { isAnonymous: false })}
          >
            <MaterialCommunityIcons name="account-check" size={14} color="#6B7280" />
            <Text style={styles.createNameText}>Post With Name</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <MaterialCommunityIcons name="account-group" size={24} color="#fff" />
          <View style={styles.headerTitleBlock}>
            <Text style={styles.headerTitle}>MindSpace</Text>
            <Text style={styles.headerSub}>Student Community</Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="magnify" size={22} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIconBtn}>
            <MaterialCommunityIcons name="bell-outline" size={22} color="#fff" />
          </TouchableOpacity>
          <UserAvatar
            photoURL={userProfile?.profileImage}
            name={userProfile?.name || user?.email?.split('@')[0]}
            size={36}
            style={styles.headerAvatar}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingView}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading community posts…</Text>
        </View>
      ) : (
        <FlatList
          data={displayPosts}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <PostCard
              post={item}
              navigation={navigation}
              onReact={handleReact}
              isSaved={savedIds.includes(item.id)}
              onSave={handleSave}
              myReactions={myReactionsMap[item.id] || []}
            />
          )}
          ListHeaderComponent={ListHeader}
          contentContainerStyle={styles.feedContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.primary]}
              tintColor={COLORS.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyView}>
              <MaterialCommunityIcons name="chat-plus-outline" size={52} color="#D1D5DB" />
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptyText}>
                Be the first to share something with the MindMate community!
              </Text>
              <TouchableOpacity
                style={styles.emptyBtn}
                onPress={() => navigation.navigate('CreatePost')}
              >
                <Text style={styles.emptyBtnText}>Create First Post</Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },

  // Header
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 4,
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  headerTitleBlock: { marginLeft: 2 },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#fff' },
  headerSub: { fontSize: 11, color: 'rgba(255,255,255,0.75)', marginTop: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  headerAvatar: {
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.5)',
  },

  // Feed
  feedContent: { paddingBottom: 100 },
  loadingView: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: '#6B7280', fontSize: 14 },

  // Filters
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  filterTab: {
    paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  filterTabActive: { backgroundColor: COLORS.primary },
  filterTabText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  filterTabTextActive: { color: '#fff' },

  // Trending
  trendingHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10,
  },
  trendingTitle: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  viewAll: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  trendingScroll: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  trendingChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB',
  },
  trendingChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  trendingChipText: { fontSize: 13, color: '#374151', fontWeight: '500' },
  trendingChipTextActive: { color: '#fff', fontWeight: '600' },

  // Create post
  createCard: {
    backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 12,
    borderRadius: 16, padding: 14,
    shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  createTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  createAvatar: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#BBF7D0',
    alignItems: 'center', justifyContent: 'center',
  },
  createInput: {
    flex: 1, backgroundColor: '#F9FAFB', borderRadius: 20,
    paddingHorizontal: 14, paddingVertical: 10,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  createPlaceholder: { color: '#9CA3AF', fontSize: 14 },
  createEditBtn: { padding: 2 },
  createBottom: { flexDirection: 'row', gap: 10 },
  createAnonBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, backgroundColor: '#F0FDF4', borderRadius: 10,
    paddingVertical: 8, borderWidth: 1, borderColor: '#BBF7D0',
  },
  createAnonText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  createNameBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, backgroundColor: '#F9FAFB', borderRadius: 10,
    paddingVertical: 8, borderWidth: 1, borderColor: '#E5E7EB',
  },
  createNameText: { fontSize: 13, color: '#6B7280', fontWeight: '600' },

  // Post Card
  postCard: {
    backgroundColor: '#fff', marginHorizontal: 16, marginBottom: 12,
    borderRadius: 16, padding: 16,
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  postHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12, gap: 10 },
  postAuthor: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  postTime: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  badgesWrap: { gap: 4, alignItems: 'flex-end', flexShrink: 0 },
  catBadge: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
  },
  catBadgeText: { fontSize: 10, fontWeight: '700' },
  moodBadge: {
    backgroundColor: '#FFF8F0', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
  },
  moodBadgeText: { fontSize: 10, fontWeight: '600', color: '#92400E' },
  postContent: { fontSize: 14, lineHeight: 22, color: '#374151', marginBottom: 14 },

  // Reactions
  reactionsRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
    gap: 6,
  },
  reactionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F9FAFB', paddingHorizontal: 8, paddingVertical: 5,
    borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB',
  },
  reactionBtnActive: {
    backgroundColor: '#F0FDF4', borderColor: COLORS.primary,
  },
  reactionEmoji: { fontSize: 14 },
  reactionCount: { fontSize: 12, fontWeight: '600', color: '#374151' },
  moreReactions: { flexDirection: 'row', gap: 4, marginLeft: 2 },
  moreReactionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 2,
    paddingHorizontal: 6, paddingVertical: 5,
  },

  // Actions
  actionsRow: {
    flexDirection: 'row', alignItems: 'center', paddingTop: 10, gap: 4,
  },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8,
  },
  actionText: { fontSize: 12, color: '#6B7280', fontWeight: '500' },
  hugoActionBtn: {
    marginLeft: 'auto', backgroundColor: '#F0FDF4',
    borderWidth: 1, borderColor: '#BBF7D0',
  },

  // Empty state
  emptyView: {
    alignItems: 'center', justifyContent: 'center',
    paddingVertical: 60, paddingHorizontal: 32,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800', color: '#374151', marginTop: 16, marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#6B7280', textAlign: 'center', lineHeight: 20 },
  emptyBtn: {
    marginTop: 20, backgroundColor: COLORS.primary,
    paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12,
  },
  emptyBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
