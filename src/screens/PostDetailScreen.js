import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TextInput, TouchableOpacity, ActivityIndicator,
  Alert, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useAuth } from '../context/AuthContext';
import {
  subscribePost, subscribeComments, createComment,
  markBestAnswer, toggleReaction, containsBadWords,
} from '../services/mindSpaceService';
import { getUserProfile } from '../services/userService';
import { sendMessageToAI } from '../services/aiService';
import UserAvatar from '../components/UserAvatar';
import SageMascot from '../components/SageMascot';

// ── Shared constants ──────────────────────────────────────────────────────────
const CATEGORY_STYLE = {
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

const MOOD_EMOJI = { Great: '😊', Good: '🙂', Okay: '😐', Low: '😔', Sad: '😢' };

const POST_REACTIONS = [
  { id: 'support', emoji: '❤️', label: 'Support' },
  { id: 'relate',  emoji: '🤝', label: 'I Relate' },
  { id: 'helpful', emoji: '💡', label: 'Helpful' },
  { id: 'strong',  emoji: '💪', label: 'Stay Strong' },
  { id: 'hugs',    emoji: '🫂', label: 'Sending Hugs' },
];

const COMMENT_REACTIONS = [
  { id: 'support', emoji: '❤️' },
  { id: 'relate',  emoji: '🤝' },
  { id: 'helpful', emoji: '💡' },
  { id: 'strong',  emoji: '💪' },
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

// ── Author Row ────────────────────────────────────────────────────────────────
function AuthorRow({ isAnonymous, userName, photoURL, time }) {
  return (
    <View style={styles.authorRow}>
      <UserAvatar
        photoURL={isAnonymous ? null : photoURL}
        name={isAnonymous ? null : userName}
        size={40}
        isAnonymous={isAnonymous}
      />
      <View>
        <Text style={styles.authorName}>
          {isAnonymous ? 'Anonymous' : (userName || 'Student')}
        </Text>
        <Text style={styles.authorTime}>{time}</Text>
      </View>
    </View>
  );
}

// ── Comment Card ──────────────────────────────────────────────────────────────
function CommentCard({ comment, isBest, isOwner, onMarkBest }) {
  return (
    <View style={[styles.commentCard, isBest && styles.commentCardBest]}>
      <View style={styles.commentHeader}>
        <UserAvatar
          photoURL={comment.isAnonymous ? null : comment.photoURL}
          name={comment.isAnonymous ? null : (comment.displayName || comment.userName)}
          size={30}
          isAnonymous={comment.isAnonymous}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.commentAuthor}>
            {comment.isAnonymous ? 'Anonymous' : (comment.displayName || comment.userName || 'Student')}
            {comment.userRole === 'counselor' && (
              <Text style={styles.verifiedBadge}> ✔ Verified</Text>
            )}
          </Text>
          <Text style={styles.commentTime}>{timeAgo(comment.createdAt)}</Text>
        </View>
        {isOwner && !isBest && (
          <TouchableOpacity style={styles.markBestBtn} onPress={onMarkBest}>
            <MaterialCommunityIcons name="star-outline" size={18} color="#F59E0B" />
          </TouchableOpacity>
        )}
        {isBest && (
          <View style={styles.bestBadge}>
            <MaterialCommunityIcons name="star" size={12} color="#F59E0B" />
            <Text style={styles.bestBadgeText}>Best Advice</Text>
          </View>
        )}
      </View>
      <Text style={styles.commentContent}>{comment.content}</Text>
      <View style={styles.commentReactions}>
        {COMMENT_REACTIONS.map(r => (
          <View key={r.id} style={styles.commentReactionChip}>
            <Text style={{ fontSize: 12 }}>{r.emoji}</Text>
            <Text style={styles.commentReactionCount}>{comment.reactions?.[r.id] || 0}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function PostDetailScreen({ route, navigation }) {
  const { postId, openSage } = route.params;
  const { user } = useAuth();

  const [post, setPost]               = useState(null);
  const [comments, setComments]       = useState([]);
  const [commentsError, setCommentsError] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting]   = useState(false);
  const [hugoResponse, setSageResponse] = useState(null);
  const [loadingSage, setLoadingSage] = useState(false);
  const [isAnonComment, setIsAnonComment] = useState(true);
  const [myProfile, setMyProfile]     = useState(null);
  const scrollRef = useRef(null);

  // Load current user's Firestore profile once (for comment attribution)
  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then(setMyProfile).catch(() => {});
  }, [user]);

  // Subscribe to post
  useEffect(() => {
    const unsub = subscribePost(postId, setPost);
    return unsub;
  }, [postId]);

  // Subscribe to comments — error sets a flag instead of crashing
  useEffect(() => {
    const unsub = subscribeComments(
      postId,
      (data) => { setComments(data); setCommentsError(false); }
    );
    return unsub;
  }, [postId]);

  // Auto-open Sage if routed with openSage flag
  useEffect(() => {
    if (openSage && post && !hugoResponse && !loadingSage) {
      handleAskSage();
    }
  }, [openSage, post]);

  const handleAskSage = async () => {
    if (!post || loadingSage) return;
    setLoadingSage(true);
    try {
      const prompt =
        `A student posted this in a mental wellness community — Category: "${post.category}", ` +
        `Mood: "${post.mood || 'unspecified'}". ` +
        `Post: "${post.content}". ` +
        `Respond as Sage, a warm and empathetic AI mental wellness companion. ` +
        `Validate their feelings, offer 2-3 practical coping strategies specific to their situation, ` +
        `and end with encouragement. Keep it under 120 words. Be student-friendly and conversational.`;
      const response = await sendMessageToAI([{ role: 'user', content: prompt }]);
      setSageResponse(response.text);
    } catch {
      setSageResponse(
        "I'm here with you. Whatever you're going through, you don't have to face it alone. " +
        "Consider reaching out to Sage directly in the chat for personalized support, or speak " +
        "with one of our guidance counselors."
      );
    } finally {
      setLoadingSage(false);
    }
  };

  const handleReact = async (reactionType) => {
    if (!user || !post) return;
    try {
      await toggleReaction(post.id, reactionType, user.uid);
    } catch (e) {
      console.error('Reaction error:', e);
    }
  };

  const handleComment = async () => {
    const trimmed = commentText.trim();
    if (!trimmed || submitting) return;

    if (containsBadWords(trimmed)) {
      Alert.alert(
        'Keep it Supportive',
        'Your comment contains inappropriate language. Please keep the community safe and supportive.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await createComment(postId, {
        userId: user.uid,
        userName: isAnonComment ? null : (myProfile?.name || user?.email?.split('@')[0] || 'Student'),
        photoURL: isAnonComment ? null : (myProfile?.profileImage || null),
        isAnonymous: isAnonComment,
        content: trimmed,
        parentId: null,
      });
      setCommentText('');
    } catch {
      Alert.alert('Error', 'Could not post comment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!post) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingView}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const catStyle = CATEGORY_STYLE[post.category] || { bg: '#F3F4F6', text: '#6B7280' };
  const isOwner = post.userId === user?.uid;
  const bestAnswer = post.bestAnswerId ? comments.find(c => c.id === post.bestAnswerId) : null;
  const regularComments = comments.filter(c => c.id !== post.bestAnswerId);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1E293B" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Post</Text>
        <TouchableOpacity style={styles.menuBtn}>
          <MaterialCommunityIcons name="dots-horizontal" size={24} color="#6B7280" />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* ── Post Body ─────────────────────────────────────────────────── */}
          <View style={styles.postSection}>
            <View style={styles.postTopRow}>
              <AuthorRow
                isAnonymous={post.isAnonymous}
                userName={post.displayName || post.userName}
                photoURL={post.photoURL}
                time={timeAgo(post.createdAt)}
              />
              <View style={styles.postBadges}>
                {post.category && (
                  <View style={[styles.catBadge, { backgroundColor: catStyle.bg }]}>
                    <Text style={[styles.catBadgeText, { color: catStyle.text }]}>
                      {post.category}
                    </Text>
                  </View>
                )}
                {post.mood && (
                  <View style={styles.moodBadge}>
                    <Text style={styles.moodBadgeText}>
                      {MOOD_EMOJI[post.mood]} {post.mood}
                    </Text>
                  </View>
                )}
              </View>
            </View>

            <Text style={styles.postContent}>{post.content}</Text>

            {/* Reactions */}
            <View style={styles.reactionsWrap}>
              {POST_REACTIONS.map(r => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.reactionBtn}
                  onPress={() => handleReact(r.id)}
                >
                  <Text style={styles.reactionEmoji}>{r.emoji}</Text>
                  <Text style={styles.reactionLabel}>{r.label}</Text>
                  <Text style={styles.reactionCount}>{post.reactions?.[r.id] || 0}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Post actions */}
            <View style={styles.postActions}>
              <View style={styles.commentCountRow}>
                <MaterialCommunityIcons name="comment-outline" size={16} color="#6B7280" />
                <Text style={styles.commentCountText}>{post.commentCount || 0} comments</Text>
              </View>
              <TouchableOpacity
                style={styles.askSageBtn}
                onPress={handleAskSage}
                disabled={loadingSage}
              >
                <SageMascot size={24} showParticles={false} />
                <Text style={styles.askSageBtnText}>
                  {loadingSage ? 'Sage is thinking…' : 'Ask Sage'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* ── Sage AI Response ──────────────────────────────────────────── */}
          {(hugoResponse || loadingSage) && (
            <View style={styles.hugoSection}>
              <View style={styles.hugoHeader}>
                <SageMascot size={42} />
                <View>
                  <Text style={styles.hugoName}>Sage AI</Text>
                  <Text style={styles.hugoRole}>MindMate Companion</Text>
                </View>
              </View>
              {loadingSage ? (
                <View style={styles.hugoLoading}>
                  <SageMascot size={30} showParticles={false} />
                  <ActivityIndicator size="small" color={COLORS.primary} />
                  <Text style={styles.hugoLoadingText}>Sage is preparing a response…</Text>
                </View>
              ) : (
                <Text style={styles.hugoText}>{hugoResponse}</Text>
              )}
              <View style={styles.hugoActions}>
                <TouchableOpacity
                  style={styles.hugoChatBtn}
                  onPress={() => navigation.navigate('Root', {
                    screen: 'Chatbot',
                    params: {
                      initialMessage: `Can you help me with this: "${post.content}"`,
                      isUserMessage: true,
                    },
                  })}
                >
                  <MaterialCommunityIcons name="chat" size={14} color={COLORS.primary} />
                  <Text style={styles.hugoChatBtnText}>Continue with Sage</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ── Best Answer ───────────────────────────────────────────────── */}
          {bestAnswer && (
            <View style={styles.bestAnswerSection}>
              <View style={styles.bestAnswerHeader}>
                <MaterialCommunityIcons name="star" size={16} color="#F59E0B" />
                <Text style={styles.bestAnswerTitle}>Best Advice</Text>
              </View>
              <CommentCard
                comment={bestAnswer}
                isBest={true}
                isOwner={false}
                onMarkBest={() => {}}
              />
            </View>
          )}

          {/* ── All Comments ──────────────────────────────────────────────── */}
          <View style={styles.commentsSection}>
            <View style={styles.commentsSectionHeader}>
              <Text style={styles.commentsSectionTitle}>All Comments</Text>
              <Text style={styles.commentsSectionCount}>{regularComments.length}</Text>
            </View>

            {commentsError ? (
              <View style={styles.noComments}>
                <MaterialCommunityIcons name="cloud-off-outline" size={32} color="#D1D5DB" />
                <Text style={styles.noCommentsTitle}>Unable to load comments</Text>
                <Text style={styles.noCommentsText}>Please check your connection and try again.</Text>
              </View>
            ) : regularComments.length === 0 ? (
              <View style={styles.noComments}>
                <MaterialCommunityIcons name="comment-outline" size={32} color="#D1D5DB" />
                <Text style={styles.noCommentsTitle}>No comments yet</Text>
                <Text style={styles.noCommentsText}>
                  Be the first to support this student!
                </Text>
              </View>
            ) : (
              regularComments.map(c => (
                <CommentCard
                  key={c.id}
                  comment={c}
                  isBest={false}
                  isOwner={isOwner}
                  onMarkBest={() => markBestAnswer(post.id, c.id)}
                />
              ))
            )}
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>

        {/* ── Comment Input ──────────────────────────────────────────────── */}
        <View style={styles.commentBar}>
          <TouchableOpacity
            style={styles.anonToggle}
            onPress={() => setIsAnonComment(p => !p)}
          >
            <MaterialCommunityIcons
              name={isAnonComment ? 'incognito' : 'account-circle-outline'}
              size={22}
              color={isAnonComment ? COLORS.primary : '#6B7280'}
            />
          </TouchableOpacity>
          <TextInput
            style={styles.commentInput}
            placeholder="Write a supportive comment…"
            placeholderTextColor="#9CA3AF"
            value={commentText}
            onChangeText={setCommentText}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, !commentText.trim() && styles.sendBtnDisabled]}
            onPress={handleComment}
            disabled={!commentText.trim() || submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <MaterialCommunityIcons
                name="send"
                size={20}
                color={commentText.trim() ? COLORS.primary : '#D1D5DB'}
              />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  loadingView: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14, backgroundColor: '#fff',
    borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#1E293B' },
  menuBtn: { padding: 4 },

  scrollContent: { paddingBottom: 20 },

  // Post section
  postSection: {
    backgroundColor: '#fff', marginBottom: 10,
    paddingHorizontal: 16, paddingVertical: 18,
  },
  postTopRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'flex-start', marginBottom: 14,
  },
  postBadges: { gap: 6, alignItems: 'flex-end' },
  catBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  catBadgeText: { fontSize: 11, fontWeight: '700' },
  moodBadge: {
    backgroundColor: '#FFF8F0', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10,
  },
  moodBadgeText: { fontSize: 11, fontWeight: '600', color: '#92400E' },
  postContent: { fontSize: 16, lineHeight: 26, color: '#1E293B', marginBottom: 18 },

  // Author
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorName: { fontSize: 14, fontWeight: '700', color: '#1E293B' },
  authorTime: { fontSize: 12, color: '#9CA3AF', marginTop: 1 },

  // Reactions
  reactionsWrap: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  reactionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F9FAFB', paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB',
  },
  reactionEmoji: { fontSize: 14 },
  reactionLabel: { fontSize: 12, color: '#374151', fontWeight: '500' },
  reactionCount: { fontSize: 12, color: COLORS.primary, fontWeight: '700' },

  // Post actions
  postActions: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingTop: 12,
  },
  commentCountRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  commentCountText: { fontSize: 13, color: '#6B7280', fontWeight: '500' },
  askSageBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F0FDF4', paddingHorizontal: 14, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: '#BBF7D0',
  },
  askSageBtnText: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },

  // Sage section
  hugoSection: {
    backgroundColor: '#fff', marginBottom: 10,
    paddingHorizontal: 16, paddingVertical: 16,
    borderLeftWidth: 3, borderLeftColor: COLORS.primary,
  },
  hugoHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  hugoAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center',
  },
  hugoName: { fontSize: 14, fontWeight: '800', color: '#1E293B' },
  hugoRole: { fontSize: 11, color: '#6B7280', marginTop: 1 },
  hugoLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  hugoLoadingText: { fontSize: 13, color: '#6B7280', fontStyle: 'italic' },
  hugoText: {
    fontSize: 14, lineHeight: 22, color: '#374151',
    backgroundColor: '#F0FDF4', borderRadius: 12, padding: 14,
  },
  hugoActions: { marginTop: 12 },
  hugoChatBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 16, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: '#fff',
  },
  hugoChatBtnText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },

  // Best answer section
  bestAnswerSection: {
    backgroundColor: '#fff', marginBottom: 10, padding: 16,
  },
  bestAnswerHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10,
  },
  bestAnswerTitle: { fontSize: 14, fontWeight: '800', color: '#92400E' },

  // Comments section
  commentsSection: {
    backgroundColor: '#fff', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8,
  },
  commentsSectionHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14,
  },
  commentsSectionTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  commentsSectionCount: {
    backgroundColor: COLORS.primary, color: '#fff', fontSize: 11,
    fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: 10, overflow: 'hidden',
  },
  noComments: { alignItems: 'center', paddingVertical: 32, gap: 8 },
  noCommentsTitle: { fontSize: 15, fontWeight: '700', color: '#374151' },
  noCommentsText: { fontSize: 13, color: '#9CA3AF', textAlign: 'center' },

  // Comment card
  commentCard: {
    backgroundColor: '#F9FAFB', borderRadius: 14, padding: 14,
    marginBottom: 10, borderWidth: 1, borderColor: '#F3F4F6',
  },
  commentCardBest: {
    backgroundColor: '#FFFBEB', borderColor: '#FDE68A', borderWidth: 1.5,
  },
  commentHeader: {
    flexDirection: 'row', alignItems: 'flex-start',
    gap: 8, marginBottom: 8,
  },
  commentAuthor: { fontSize: 13, fontWeight: '700', color: '#1E293B' },
  verifiedBadge: { fontSize: 11, color: '#0369A1', fontWeight: '600' },
  commentTime: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  markBestBtn: { marginLeft: 'auto', padding: 4 },
  bestBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8, marginLeft: 'auto',
  },
  bestBadgeText: { fontSize: 10, color: '#92400E', fontWeight: '700' },
  commentContent: { fontSize: 14, lineHeight: 20, color: '#374151' },
  commentReactions: {
    flexDirection: 'row', gap: 6, marginTop: 8,
  },
  commentReactionChip: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: '#fff', paddingHorizontal: 7, paddingVertical: 3,
    borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB',
  },
  commentReactionCount: { fontSize: 11, color: '#6B7280' },

  // Comment input bar
  commentBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    backgroundColor: '#fff', paddingHorizontal: 12, paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 }, elevation: 4,
  },
  anonToggle: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: '#F3F4F6', alignItems: 'center', justifyContent: 'center',
    marginRight: 8,
  },
  commentInput: {
    flex: 1, backgroundColor: '#F9FAFB', borderRadius: 20,
    paddingHorizontal: 14, paddingTop: 10, paddingBottom: 10,
    fontSize: 14, color: '#1E293B', maxHeight: 100,
    borderWidth: 1, borderColor: '#E5E7EB',
  },
  sendBtn: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center', marginLeft: 8,
  },
  sendBtnDisabled: { opacity: 0.5 },
});
