import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Switch, Alert, Image } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearConversation } from '../services/chatService';
import { useAuth } from '../context/AuthContext';

export default function ConversationInfoScreen({ navigation }) {
  const { user } = useAuth();
  const [pushEnabled, setPushEnabled] = useState(true);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const storedVal = await AsyncStorage.getItem('@bot_notifications');
      if (storedVal !== null) {
        setPushEnabled(storedVal === 'true');
      }
    } catch(e) {}
  };

  const handlePushToggle = async (val) => {
    setPushEnabled(val);
    try {
      await AsyncStorage.setItem('@bot_notifications', val.toString());
    } catch(e) {}
  };

  const handleClearAlert = () => {
    Alert.alert(
      "Clear Conversation",
      "Are you sure you want to delete all chat history? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          style: "destructive",
          onPress: async () => {
            try {
              await clearConversation(user.uid);
              Alert.alert("Cleared", "Your conversation history has been deleted.", [
                { text: "OK", onPress: () => navigation.goBack() }
              ]);
            } catch (err) {
              Alert.alert("Error", "Failed to clear conversation. Please try again.");
            }
          }
        }
      ]
    );
  };

  const SettingRow = ({ title, subtitle, icon, type = 'link', value, onValueChange, onPress, color = COLORS.primary }) => (
    <TouchableOpacity 
      style={styles.settingRow} 
      onPress={onPress} 
      activeOpacity={type === 'link' ? 0.7 : 1}
      disabled={type === 'switch'}
    >
      <View style={[styles.iconBox, { backgroundColor: color + '15' }]}>
         <MaterialCommunityIcons name={icon} size={22} color={color} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.settingTitle}>{title}</Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>
      {type === 'switch' ? (
        <Switch 
          value={value} 
          onValueChange={onValueChange} 
          trackColor={{ false: '#d1d5db', true: '#2563EB' }} // Blue toggle as per mockup
          thumbColor={value ? '#FFFFFF' : '#f3f4f6'}
        />
      ) : (
        <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.gray} />
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.headerBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#1F2937" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Conversation Info</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        
        {/* AVATAR SECTION */}
        <View style={styles.profileSection}>
          <View style={styles.avatarWrapper}>
            <View style={styles.avatarCircle}>
              <Image source={require('../../assets/logo.png')} style={{width: 60, height: 60, borderRadius: 30}} resizeMode="contain" />
              <MaterialCommunityIcons name="check" size={16} color={COLORS.primary} style={styles.checkBadge} />
            </View>
            <View style={styles.statusDotWrapper}>
              <View style={styles.statusDotBadge} />
            </View>
          </View>
          <Text style={styles.botName}>MindMate</Text>
          <Text style={styles.botDesc}>Your Wellness Companion - always here to help</Text>
          <View style={styles.onlineTag}>
            <View style={styles.tinyDot} />
            <Text style={styles.onlineText}>Online</Text>
          </View>
        </View>

        {/* SETTINGS LIST */}
        <View style={styles.listContainer}>
          <SettingRow 
            title="View Chat History" 
            subtitle="See past conversations with timestamps" 
            icon="history" 
            color="#3B82F6" 
            onPress={() => navigation.navigate('ChatHistoryView')} 
          />
          <SettingRow 
            title="Saved Wellness Tips" 
            subtitle="Your bookmarked self-help resources" 
            icon="bookmark" 
            color="#3B82F6" 
            onPress={() => {}} 
          />
          <SettingRow 
            title="Media & Files Shared" 
            subtitle="PDFs, images, and links from your chats" 
            icon="image-outline" 
            color="#3B82F6" 
            onPress={() => {}} 
          />
          <SettingRow 
            title="Notifications" 
            subtitle="Manage chatbot notifications" 
            icon="bell" 
            color="#3B82F6" 
            type="switch"
            value={pushEnabled}
            onValueChange={handlePushToggle}
          />
          <SettingRow 
            title="Clear Conversation" 
            subtitle="Delete all chat history" 
            icon="trash-can-outline" 
            color="#EF4444" 
            onPress={handleClearAlert} 
          />
          <SettingRow 
            title="Report a Problem" 
            subtitle="Submit issues with chatbot replies" 
            icon="flag-outline" 
            color="#3B82F6" 
            onPress={() => {}} 
          />
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  scroll: { paddingBottom: 40 },
  profileSection: {
    alignItems: 'center',
    paddingTop: 30,
    paddingBottom: 25,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  avatarWrapper: { position: 'relative', marginBottom: 12 },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    flexDirection: 'row',
  },
  checkBadge: { position: 'absolute', bottom: 15, right: 15 },
  statusDotWrapper: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: '#FFF',
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusDotBadge: { width: 14, height: 14, borderRadius: 7, backgroundColor: COLORS.primary },
  botName: { fontSize: 20, fontWeight: '700', color: '#1F2937', marginBottom: 6 },
  botDesc: { fontSize: 13, color: '#6B7280', marginBottom: 8 },
  onlineTag: { flexDirection: 'row', alignItems: 'center' },
  tinyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary, marginRight: 6 },
  onlineText: { fontSize: 13, color: COLORS.primary, fontWeight: '600' },
  listContainer: { paddingTop: 10, paddingHorizontal: 20 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F9FAFB',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  textContainer: { flex: 1, paddingRight: 10 },
  settingTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937', marginBottom: 2 },
  settingSubtitle: { fontSize: 13, color: '#9CA3AF' },
});
