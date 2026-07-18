import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TextInput, TouchableOpacity, FlatList, ScrollView, KeyboardAvoidingView, Platform, Keyboard, ActivityIndicator, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { sendMessageToAI } from '../services/aiService';
import {
  saveMessage,
  loadChatHistory,
  subscribeAdminSageMessages,
  sendStudentReplyToAdmin,
  conversationClearedAtKey,
} from '../services/chatService';
import { createAppointment } from '../services/appointmentService';
import { getDefaultCounselor } from '../services/counselorService';
import { createAdminNotification } from '../services/notificationService';
import { getUserProfile } from '../services/userService';
import { analyzeAndStoreStudentRisk } from '../services/nlpRiskService';
import { cleanText } from '../utils/textSanitizer';
import SageMascot, { SageStatusDot } from '../components/SageMascot';

const BOOKING_RE = /\b(book|schedule|appointment|counselor|guidance|session)\b/i;
const SUPPORT_RE = /\b(stress|stressed|sad|sadness|depress|depression|anxiety|anxious|overwhelmed|burnout|panic|hopeless)\b/i;
const HIGH_RISK_RE = /\b(crisis|suicide|suicidal|self[- ]?harm|hurt myself|end my life|kill myself|unsafe)\b/i;

export default function ChatbotScreen({ route, navigation }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [sageMessages, setSageMessages] = useState([]);
  const [adminMessages, setAdminMessages] = useState([]);
  const [studentProfile, setStudentProfile] = useState(null);
  const [clearedAt, setClearedAt] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sageNudgeKey, setSageNudgeKey] = useState(0);
  const flatListRef = useRef(null);
  const lastMessageCountRef = useRef(0);

  // Load chat history on mount and handle reload when returning from settings
  useEffect(() => {
    if (!user) return;
    
    const fetchHistory = () => {
      AsyncStorage.getItem(conversationClearedAtKey(user.uid))
        .then(setClearedAt)
        .catch(() => {});
      loadChatHistory(user.uid, 50).then((history) => {
        if (history.length > 0) {
          setSageMessages(history);
        } else {
          // First-time welcome message
          const welcome = {
            id: 'welcome-1',
            text: `Hi there! I'm Sage, your MindMate wellness companion. ❤️\n\nI'm here to listen, support, and guide you — whether you're feeling stressed, overwhelmed, or just need someone to talk to.\n\nHow are you feeling today?`,
            sender: 'ai',
            type: 'text',
            timestamp: new Date().toISOString(),
          };
          setSageMessages([welcome]);
          saveMessage(user.uid, { text: cleanText(welcome.text), sender: 'bot', type: 'text' }).catch(() => {});
        }
        setLoadingHistory(false);
      }).catch(() => {
        setSageMessages([{
          id: 'welcome-1',
          text: `Hi there! I'm Sage, your MindMate wellness companion. How are you feeling today?`,
          sender: 'ai',
          timestamp: new Date().toISOString(),
        }]);
        setLoadingHistory(false);
      });
    };

    fetchHistory();
    const unsubscribe = navigation.addListener('focus', fetchHistory);

    return unsubscribe;
  }, [user, navigation]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    getUserProfile(user.uid).then(setStudentProfile).catch(() => {});
    return subscribeAdminSageMessages(
      user.uid,
      user.email,
      setAdminMessages,
      err => console.warn('admin Sage messages:', err?.message),
    );
  }, [user?.uid, user?.email]);

  useEffect(() => {
    const clearedAtMs = clearedAt ? new Date(clearedAt).getTime() : 0;
    const visibleSageMessages = clearedAtMs
      ? sageMessages.filter((message) => new Date(message.timestamp || 0).getTime() > clearedAtMs)
      : sageMessages;
    const visibleAdminMessages = clearedAtMs
      ? adminMessages.filter((message) => new Date(message.timestamp || 0).getTime() > clearedAtMs)
      : adminMessages;
    const merged = [...visibleSageMessages, ...visibleAdminMessages].sort((a, b) => {
      const aTime = new Date(a.timestamp || 0).getTime();
      const bTime = new Date(b.timestamp || 0).getTime();
      return aTime - bTime;
    });
    setMessages(merged);
  }, [sageMessages, adminMessages, clearedAt]);

  useEffect(() => {
    if (messages.length > lastMessageCountRef.current) {
      const latest = messages[messages.length - 1];
      if (latest && latest.sender !== 'user') {
        setSageNudgeKey((value) => value + 1);
      }
    }
    lastMessageCountRef.current = messages.length;
  }, [messages]);

  // Handle initial message from route params (e.g., from Dashboard mood selection or Crisis center)
  useEffect(() => {
    if (route.params?.initialMessage && !loadingHistory) {
      if (route.params.initialMessage === 'I need crisis support') {
        const userMsg = {
          id: Date.now().toString() + '-c',
          text: route.params.initialMessage,
          sender: 'user',
          timestamp: new Date().toISOString()
        };
        const crisisResponse = {
          id: (Date.now() + 1).toString() + '-a',
          text: "I hear you, and I'm so glad you reached out. ❤️\n\nYou are not alone in this — what you're feeling matters deeply, and support is available.\n\nPlease consider reaching out to a counselor or someone you trust. If you are in immediate danger, contact emergency services or call a crisis hotline (1553).\n\nI'm staying right here with you. ❤️",
          sender: 'ai',
          timestamp: new Date().toISOString()
        };
        setSageMessages(prev => [...prev, userMsg, crisisResponse]);
        saveMessage(user.uid, { text: cleanText(userMsg.text), sender: 'user' }).catch(() => {});
        saveMessage(user.uid, { text: cleanText(crisisResponse.text), sender: 'bot' }).catch(() => {});
        
        // Dynamic Quick Options
        setSuggestions([
          { id: 'c1', icon: 'calendar-plus', title: 'Talk to Counselor', action: 'navigate:BookAppointment' },
          { id: 'c2', icon: 'phone', title: 'Call Hotline', action: 'daily_tips' },
          { id: 'c3', icon: 'heart', title: 'Self-Help', action: 'videos' },
        ]);
        
      } else {
        const isUserMsg = route.params?.isUserMessage === true;
        const msg = {
          id: Date.now().toString(),
          text: route.params.initialMessage,
          sender: isUserMsg ? 'user' : 'ai',
          type: 'text',
          timestamp: new Date().toISOString(),
        };
        
        const newMessages = [msg];
        saveMessage(user.uid, { text: cleanText(msg.text), sender: isUserMsg ? 'user' : 'bot', type: 'text' }).catch(() => {});

        // Handle pre-defined AI autoReply (like from Dashboard Mood Selection)
        if (isUserMsg && route.params?.autoReply) {
          const autoReplyMsg = {
             id: (Date.now() + 1).toString() + '-auto',
             text: route.params.autoReply,
             sender: 'ai',
             type: 'text',
             timestamp: new Date().toISOString(),
          };
          newMessages.push(autoReplyMsg);
          saveMessage(user.uid, { text: cleanText(autoReplyMsg.text), sender: 'bot', type: 'text' }).catch(() => {});
        }

        // Specific trigger for Reschedule template
        if (isUserMsg && route.params.initialMessage.includes('rescheduled my session')) {
          const autoReply = {
             id: (Date.now() + 1).toString(),
             text: "Noted! Please just wait for your counselor to approve your rescheduled appointment. Is there anything else I can help you with in the meantime?",
             sender: 'ai',
             timestamp: new Date().toISOString(),
          };
          newMessages.push(autoReply);
          saveMessage(user.uid, { text: cleanText(autoReply.text), sender: 'bot' }).catch(() => {});
        }

        setSageMessages(prev => [...prev, ...newMessages]);
      }
    }
  }, [route.params?.initialMessage, loadingHistory]);

  const [suggestions, setSuggestions] = useState([
    { id: 's1', icon: 'lightbulb-on', title: 'Daily Tips', action: 'daily_tips' },
    { id: 's2', icon: 'youtube', title: 'Self-Help Videos', action: 'videos' },
    { id: 's3', icon: 'link-variant', title: 'Resources', action: 'resources' },
    { id: 's4', icon: 'calendar-plus', title: 'Talk to Counselor', action: 'navigate:BookAppointment' }
  ]);

  const handleSend = async (text, specificAction = null) => {
    if (!text.trim()) return;
    
    const userMessage = { id: Date.now().toString(), text, sender: 'user', type: 'text', timestamp: new Date().toISOString() };
    setSageMessages(prev => [...prev, userMessage]);
    setIsTyping(true);
    Keyboard.dismiss();

    // Save user message to Firestore
    try {
      await saveMessage(user.uid, { text, sender: 'user', type: 'text' });
      setInputText('');
    } catch (err) {
      setSageMessages(prev => prev.filter(message => message.id !== userMessage.id));
      setIsTyping(false);
      Alert.alert('Message not sent', 'Unable to save your message. Please try again.');
      return;
    }
    let nlpResult = null;
    try {
      nlpResult = await analyzeAndStoreStudentRisk({
        studentId: user?.uid,
        userId: user?.uid,
        studentName: studentProfile?.name || user?.displayName || user?.email?.split('@')[0] || 'Student',
        studentNumber: studentProfile?.studentId || studentProfile?.studentNumber || '',
        source: 'chatbot',
        text,
      });
    } catch (err) {
      console.warn('Sage NLP analysis failed:', err?.message);
    }
    if (adminMessages.length > 0) {
      sendStudentReplyToAdmin(user.uid, text, adminMessages, {
        ...(studentProfile || {}),
        email: studentProfile?.email || user?.email || '',
        name: studentProfile?.name || user?.displayName || user?.email?.split('@')[0] || 'Student',
      }).catch(err => console.warn('admin reply failed:', err?.message));
    }

    const wantsBooking = BOOKING_RE.test(text);
    const needsSupport = SUPPORT_RE.test(text) || HIGH_RISK_RE.test(text);

    if (wantsBooking) {
      try {
        const counselor = await getDefaultCounselor().catch(() => null);
        await createAppointment({
          studentId: user?.uid || 'guest',
          userId: user?.uid || 'guest',
          studentName: user?.displayName || user?.email?.split('@')[0] || 'Student',
          studentEmail: user?.email || '',
          appointmentType: 'Counseling',
          reason: text,
          source: 'chatbot',
          counselorId: counselor?.id || '',
          counselorName: counselor?.name || 'Guidance Office',
          counselorEmail: counselor?.email || '',
          counselorSpecialty: counselor?.specialty || '',
          counselorRole: counselor?.specialty || 'Guidance Counselor',
          sessionType: 'video',
          status: 'Pending',
          createdBy: 'sage',
        });
        const bookingReply = {
          id: (Date.now() + 1).toString(),
          text: 'I created a pending appointment request for you. The guidance office will review it and send the video session details once it is approved or scheduled.',
          sender: 'ai',
          type: 'text',
          timestamp: new Date().toISOString(),
        };
        setSageMessages(prev => [...prev, bookingReply]);
        setIsTyping(false);
        saveMessage(user.uid, { text: cleanText(bookingReply.text), sender: 'bot', type: 'text' }).catch(() => {});
        setSuggestions([
          { id: 'h1', icon: 'calendar-check', title: 'My Appointments', action: 'navigate:MyAppointments' },
          { id: 'h2', icon: 'clipboard-text', title: 'Self-Assessment', action: 'navigate:SelfAssessment' },
        ]);
        return;
      } catch (error) {
        console.error('Sage appointment creation failed:', error);
      }
    }

    if (needsSupport) {
      const highRisk = HIGH_RISK_RE.test(text);
      if (highRisk) {
        const counselor = await getDefaultCounselor().catch(() => null);
        createAppointment({
          studentId: user?.uid || 'guest',
          userId: user?.uid || 'guest',
          studentName: user?.displayName || user?.email?.split('@')[0] || 'Student',
          studentEmail: user?.email || '',
          appointmentType: 'Counseling',
          reason: `High-risk Sage recommendation: ${text}`,
          source: 'chatbot',
          counselorId: counselor?.id || '',
          counselorName: counselor?.name || 'Guidance Office',
          counselorEmail: counselor?.email || '',
          counselorSpecialty: counselor?.specialty || '',
          counselorRole: counselor?.specialty || 'Guidance Counselor',
          sessionType: 'video',
          status: 'Pending',
          createdBy: 'sage',
        }).catch(() => {});
        createAdminNotification({
          title: 'High-Risk Sage Appointment Recommendation',
          message: `${user?.displayName || user?.email || 'A student'} may need urgent support. Sage created an appointment recommendation.`,
          type: 'Appointment',
          priority: 'High',
          userId: user?.uid || null,
        }).catch(() => {});
      }
      const supportReply = {
        id: (Date.now() + 1).toString(),
        text: highRisk
          ? 'I am really glad you told me. Please take the self-assessment now if you can, and I also created a guidance appointment recommendation so the admin team can review it quickly. If you are in immediate danger, contact emergency services or a trusted person right now.'
          : 'It sounds like you may be carrying a lot. I recommend taking a quick self-assessment first so the guidance office has better context, and I can help you book an appointment after that.',
        sender: 'ai',
        type: 'text',
        timestamp: new Date().toISOString(),
      };
      setSageMessages(prev => [...prev, supportReply]);
      setIsTyping(false);
      saveMessage(user.uid, { text: cleanText(supportReply.text), sender: 'bot', type: 'text' }).catch(() => {});
      setSuggestions([
        { id: 'r1', icon: 'clipboard-text', title: 'Self-Assessment', action: 'navigate:SelfAssessment' },
        { id: 'r2', icon: 'calendar-plus', title: 'Book Appointment', action: 'navigate:BookAppointment' },
      ]);
      return;
    }

    if (nlpResult?.intervention) {
      const interventionReply = {
        id: (Date.now() + 2).toString(),
        text: cleanText(nlpResult.intervention.text),
        sender: 'ai',
        type: 'text',
        timestamp: new Date().toISOString(),
      };
      setSageMessages(prev => [...prev, interventionReply]);
      setIsTyping(false);
      saveMessage(user.uid, { text: cleanText(interventionReply.text), sender: 'bot', type: 'text' }).catch(() => {});
      if (nlpResult.intervention.suggestions) setSuggestions(nlpResult.intervention.suggestions);
      return;
    }

    // Build conversation history for context
    const allMessages = [...messages, userMessage].filter(m => m.sender !== 'admin');
    const conversationHistory = allMessages.slice(-10).map(m => ({
      role: m.sender === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    // Call AI service
    const response = await sendMessageToAI(conversationHistory, specificAction);
    
    const aiMessage = {
      id: (Date.now() + 1).toString(),
      text: cleanText(response.text),
      sender: 'ai',
      type: response.type,
      data: response.data,
      timestamp: new Date().toISOString(),
    };
    
    setSageMessages(prev => [...prev, aiMessage]);
    setIsTyping(false);

    // Save AI response to Firestore
    saveMessage(user.uid, { text: cleanText(response.text), sender: 'bot', type: response.type, data: response.data }).catch(() => {});

    // Handle smart suggestions
    if (response.suggestions) {
      setSuggestions(response.suggestions);
    }

    // Handle intent-specific popups if needed
    if (response.intent === 'booking') {
      setTimeout(() => {
        Alert.alert(
          'Book a Session?',
          'Would you like me to take you to the booking page?',
          [
            { text: 'Not Now', style: 'cancel' },
            { text: 'Yes, Book Now', onPress: () => navigation.navigate('BookAppointment') },
          ]
        );
      }, 500);
    }
  };

  const handleSuggestionPress = (suggestion) => {
    if (typeof suggestion.action === 'function') {
      suggestion.action();
    } else if (typeof suggestion.action === 'string' && suggestion.action.startsWith('navigate:')) {
      const screen = suggestion.action.split(':')[1];
      navigation.navigate(screen);
    } else if (suggestion.action === 'daily_tips' || suggestion.action === 'videos' || suggestion.action === 'resources') {
      handleSend(suggestion.title, suggestion.action);
    } else {
      handleSend(suggestion.text || suggestion.title);
    }
  };

  const [selectedVideo, setSelectedVideo] = useState(null);

  const renderMessage = ({ item }) => {
    const isUser = item.sender === 'user';
    const isAdmin = item.sender === 'admin';
    const isSystem = ['system', 'tips', 'daily_tips'].includes(String(item.type || '').toLowerCase());
    return (
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.aiBubble]}>
        {!isUser && (
          <View style={[styles.aiAvatar, isAdmin ? styles.adminAvatar : { backgroundColor: 'transparent' }]}>
            {isAdmin ? (
              <MaterialCommunityIcons name="account-tie" size={18} color="#16A34A" />
            ) : (
              <SageMascot size={30} nudgeKey={sageNudgeKey} showParticles={false} />
            )}
          </View>
        )}
        <View style={[
          styles.messageContent,
          isUser ? styles.userContent : isAdmin ? styles.adminContent : isSystem ? styles.systemContent : styles.aiContent,
          item.type === 'videos' && !isUser && styles.wideContent
        ]}>
          {isAdmin && <Text style={styles.adminLabel}>MindMate Admin</Text>}
          <Text style={[styles.messageText, isUser ? styles.userText : styles.aiText]}>{item.text}</Text>
          
          {item.type === 'videos' && item.data && (
            <View style={styles.videoListContainer}>
              {item.data.map((vid, idx) => (
                <View key={idx}>
                  <TouchableOpacity 
                    onPress={() => setSelectedVideo(selectedVideo === vid.id ? null : vid.id)} 
                    style={styles.videoCard}
                  >
                    <MaterialCommunityIcons name="youtube" size={24} color="#EF4444" style={styles.vidIcon} />
                    <Text style={styles.videoTitle}>{vid.title}</Text>
                    <View style={styles.watchRow}>
                      <Text style={styles.watchText}>{selectedVideo === vid.id ? "Close" : "Watch"}</Text>
                      <MaterialCommunityIcons name={selectedVideo === vid.id ? "chevron-up" : "chevron-right"} size={16} color="#16A34A" />
                    </View>
                  </TouchableOpacity>
                  
                  {selectedVideo === vid.id && (
                     <View style={styles.webviewContainer}>
                       <WebView
                         source={{ uri: `https://www.youtube.com/shorts/${selectedVideo}` }}
                         style={styles.webviewPlayer}
                         allowsFullscreenVideo={true}
                         allowsInlineMediaPlayback={true}
                         javaScriptEnabled={true}
                         domStorageEnabled={true}
                       />
                     </View>
                  )}
                </View>
              ))}
            </View>
          )}

        </View>
      </View>
    );
  };

  const SageHeader = ({ subtitle = 'Online • Always Here For You' }) => (
    <View style={styles.header}>
      {/* Back button */}
      <TouchableOpacity onPress={() => navigation.goBack()} activeOpacity={0.7} style={styles.backBtn}>
        <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
      </TouchableOpacity>

      <SageMascot size={48} nudgeKey={sageNudgeKey} style={styles.headerMascot} />

      {/* Title / subtitle */}
      <View style={styles.headerInfo}>
        <Text style={styles.headerTitle}>Sage AI</Text>
        <View style={styles.statusRow}>
          <SageStatusDot size={7} />
          <Text style={styles.headerSubtitle}>{subtitle}</Text>
        </View>
      </View>

      {/* Three-dot menu */}
      <TouchableOpacity
        onPress={() => navigation.navigate('ConversationInfo')}
        activeOpacity={0.7}
        style={styles.headerAction}
      >
        <MaterialCommunityIcons name="dots-vertical" size={24} color="rgba(255,255,255,0.9)" />
      </TouchableOpacity>
    </View>
  );

  if (loadingHistory) {
    return (
      <SafeAreaView style={styles.container}>
        <SageHeader subtitle="Loading…" />
        <View style={styles.loadingState}>
          <SageMascot size={88} nudgeKey={sageNudgeKey} />
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={{ color: COLORS.gray, marginTop: 12 }}>Loading chat history…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <SageHeader />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.chatArea}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.messageList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
        />
        
        {isTyping && (
          <View style={styles.typingIndicator}>
            <SageMascot size={28} nudgeKey={sageNudgeKey} showParticles={false} style={{ marginRight: 6 }} />
            <View style={styles.typingDots}>
              <View style={[styles.dot, styles.dot1]} />
              <View style={[styles.dot, styles.dot2]} />
              <View style={[styles.dot, styles.dot3]} />
            </View>
            <Text style={styles.typingText}>Sage is typing…</Text>
          </View>
        )}

        <View style={styles.suggestionsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
            {suggestions.map((s) => (
              <TouchableOpacity key={s.id} style={styles.suggestionChip} onPress={() => handleSuggestionPress(s)}>
                <MaterialCommunityIcons name={s.icon} size={16} color={COLORS.primary} />
                <Text style={styles.suggestionText}>{s.title}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type your message..."
            placeholderTextColor={COLORS.gray}
            value={inputText}
            onChangeText={setInputText}
            multiline
          />
          <TouchableOpacity 
            style={[styles.sendButton, !inputText.trim() && { backgroundColor: COLORS.lightGray }]}
            onPress={() => handleSend(inputText)}
            disabled={!inputText.trim() || isTyping}
          >
            <MaterialCommunityIcons name="send" size={20} color={inputText.trim() ? COLORS.white : COLORS.gray} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },

  // ── Header ──────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 14,
    elevation: 4,
    shadowColor: '#14532D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  backBtn: { padding: 8, marginRight: 2 },
  headerMascot: { marginRight: 8 },
  headerInfo: { flex: 1 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#fff' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusPulse: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#4ADE80' },
  headerSubtitle: { fontSize: 12, color: 'rgba(255,255,255,0.82)', fontWeight: '500' },
  headerAction: { padding: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center' },
  botIcon: { marginRight: 12 },
  chatArea: { flex: 1 },
  loadingState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 },
  messageList: { padding: 16, paddingBottom: 24 },
  messageBubble: { flexDirection: 'row', marginBottom: 14, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end' },
  aiBubble: { alignSelf: 'flex-start' },
  aiAvatar: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
    marginRight: 8, marginTop: 2,
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 }, elevation: 2,
  },
  adminAvatar: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  messageContent: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  userContent: { backgroundColor: COLORS.primary, borderBottomRightRadius: 4 },
  adminContent: {
    backgroundColor: '#DBEAFE',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  systemContent: {
    backgroundColor: '#ECFDF5',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  aiContent: {
    backgroundColor: '#fff', borderBottomLeftRadius: 4,
    borderWidth: 1, borderColor: '#E5E7EB',
    shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 }, elevation: 1,
  },
  messageText: { fontSize: 15, lineHeight: 22 },
  userText: { color: COLORS.white },
  aiText: { color: '#1E293B' },
  adminLabel: {
    color: '#1D4ED8',
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 4,
  },
  typingIndicator: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 8 },
  typingDots: { flexDirection: 'row', marginRight: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.gray, marginHorizontal: 2 },
  dot1: { opacity: 0.4 },
  dot2: { opacity: 0.6 },
  dot3: { opacity: 0.8 },
  typingText: { fontSize: 12, color: COLORS.gray, fontStyle: 'italic' },
  suggestionsContainer: { paddingVertical: 10, backgroundColor: COLORS.lightBackground },
  suggestionsScroll: { paddingHorizontal: 16 },
  suggestionChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 12, borderWidth: 1, borderColor: COLORS.secondary },
  suggestionText: { marginLeft: 6, color: COLORS.primary, fontWeight: '500', fontSize: 14 },
  inputContainer: {
    flexDirection: 'row', alignItems: 'flex-end',
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1, borderTopColor: '#E5E7EB',
    shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 8,
    shadowOffset: { width: 0, height: -2 }, elevation: 4,
  },
  input: {
    flex: 1, backgroundColor: '#F3F4F6', borderRadius: 22,
    paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10,
    marginRight: 8, fontSize: 15, maxHeight: 110, color: '#1E293B',
  },
  sendButton: {
    width: 42, height: 42, borderRadius: 21,
    backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
    shadowColor: COLORS.primary, shadowOpacity: 0.35, shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 }, elevation: 4,
  },
  wideContent: { paddingHorizontal: 14, minWidth: '95%' },
  videoListContainer: { marginTop: 12 },
  videoCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F9FAFB', padding: 12, borderRadius: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E5E7EB' },
  videoTitle: { flex: 1, fontSize: 13, fontWeight: '600', color: '#374151' },
  vidIcon: { marginRight: 8 },
  watchRow: { flexDirection: 'row', alignItems: 'center' },
  watchText: { color: COLORS.primary, fontSize: 13, fontWeight: '700', marginRight: 2 },
  webviewContainer: { height: 450, width: '100%', borderRadius: 12, overflow: 'hidden', marginBottom: 12, backgroundColor: '#000' },
  webviewPlayer: { flex: 1 },
});
