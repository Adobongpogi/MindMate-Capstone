import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, FlatList, ActivityIndicator, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useAuth } from '../context/AuthContext';
import { loadChatHistory } from '../services/chatService';

export default function ChatHistoryScreen({ navigation }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const flatListRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    // Load a deep buffer to show history (e.g. 1000 messages)
    loadChatHistory(user.uid, 500)
      .then((history) => {
        setMessages(history);
        setLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load deep history:', err);
        setLoading(false);
      });
  }, [user]);

  const renderMessage = ({ item }) => {
    const isUser = item.sender === 'user';
    const dateObj = new Date(item.timestamp);
    const timeString = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    return (
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.aiBubble]}>
        {!isUser && (
          <View style={[styles.aiAvatar, { backgroundColor: 'transparent' }]}>
            <Image source={require('../../assets/logo.png')} style={{width: 28, height: 28, borderRadius: 14}} resizeMode="contain" />
          </View>
        )}
        <View style={styles.bubbleCol}>
          <View style={[styles.messageContent, isUser ? styles.userContent : styles.aiContent]}>
            <Text style={[styles.messageText, isUser ? styles.userText : styles.aiText]}>{item.text}</Text>
          </View>
          <Text style={[styles.timestamp, isUser ? styles.userTimestamp : styles.aiTimestamp]}>{timeString}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>History Chat</Text>
        <View style={styles.headerBtn} />
      </View>

      {/* CHAT LIST */}
      <View style={styles.chatArea}>
        {loading ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Fetching old conversations...</Text>
          </View>
        ) : messages.length === 0 ? (
          <View style={styles.centerContainer}>
            <MaterialCommunityIcons name="history" size={48} color={COLORS.gray} />
            <Text style={styles.emptyText}>No chat history found.</Text>
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    elevation: 2,
  },
  headerBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  chatArea: { flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { color: COLORS.gray, marginTop: 12, fontSize: 14 },
  emptyText: { color: COLORS.gray, marginTop: 12, fontSize: 15, fontWeight: '500' },
  messageList: { padding: 16, paddingBottom: 40 },
  messageBubble: { flexDirection: 'row', marginBottom: 18, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end' },
  aiBubble: { alignSelf: 'flex-start' },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 4,
  },
  bubbleCol: { flexShrink: 1 }, // Prevent text wrapping overflow
  messageContent: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  userContent: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  aiContent: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#E5E7EB' },
  messageText: { fontSize: 15, lineHeight: 22 },
  userText: { color: '#FFFFFF' },
  aiText: { color: '#1F2937' },
  timestamp: { fontSize: 10, color: '#9CA3AF', marginTop: 4, paddingHorizontal: 6 },
  userTimestamp: { alignSelf: 'flex-end' },
  aiTimestamp: { alignSelf: 'flex-start' },
});
