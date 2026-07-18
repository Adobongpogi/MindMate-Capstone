import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Switch, Alert, Image } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Card from '../components/Card';
import Button from '../components/Button';
import { signOut } from 'firebase/auth';
import { auth } from '../utils/firebase';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { getUserProfile } from '../services/userService';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SettingsScreen({ navigation }) {
  const { user } = useAuth();
  const { isDarkMode } = useTheme();
  const { t } = useLanguage();

  const [userName, setUserName] = useState('');
  const [profileImage, setProfileImage] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Settings states
  const [pushEnabled, setPushEnabled] = useState(false);

  useEffect(() => {
    loadSettings();
    if (user) {
      // Listener pattern to reload settings if they changed on another screen (like name)
      const unsubscribe = navigation.addListener('focus', () => {
        fetchData();
      });
      fetchData();
      return unsubscribe;
    }
  }, [user, navigation]);

  const fetchData = () => {
    getUserProfile(user.uid).then((p) => {
      setUserName(p?.name || user.email?.split('@')[0] || 'Student');
      setProfileImage(p?.profileImage || null);
      setLoadingProfile(false);
    }).catch(() => setLoadingProfile(false));
  };

  const loadSettings = async () => {
    try {
      const storedVal = await AsyncStorage.getItem('@push_notifications');
      if (storedVal !== null) {
        setPushEnabled(storedVal === 'true');
      }
    } catch(e) {}
  };

  const handlePushToggle = async (val) => {
    setPushEnabled(val);
    try {
      await AsyncStorage.setItem('@push_notifications', val.toString());
    } catch(e) {}
  };

  const handleLogout = async () => {
    Alert.alert(t('sign_out'), t('sign_out_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      { 
        text: t('sign_out'), 
        style: 'destructive', 
        onPress: async () => {
          try {
            await signOut(auth);
          } catch (e) {
            console.warn('Sign out error:', e);
          }
        } 
      }
    ]);
  };

  const SettingRow = ({ title, icon, value, onValueChange, type = 'switch', onPress, danger = false }) => (
    <View style={styles.settingRow}>
      <View style={styles.settingLeft}>
        <MaterialCommunityIcons 
          name={icon} 
          size={24} 
          color={danger ? '#EF4444' : (isDarkMode ? '#818CF8' : COLORS.primary)} 
          style={styles.settingIcon} 
        />
        <Text style={[styles.settingText, danger && { color: '#EF4444' }, !danger && { color: isDarkMode ? '#FFF' : COLORS.text }]}>
          {title}
        </Text>
      </View>
      {type === 'switch' ? (
        <Switch 
          value={value} 
          onValueChange={onValueChange} 
          trackColor={{ false: '#d1d5db', true: COLORS.secondary }}
          thumbColor={value ? COLORS.primary : '#f3f4f6'}
        />
      ) : (
        <TouchableOpacity onPress={onPress}>
          <MaterialCommunityIcons name="chevron-right" size={24} color={isDarkMode ? '#666' : COLORS.gray} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : COLORS.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={isDarkMode ? '#FFF' : COLORS.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: isDarkMode ? '#FFF' : COLORS.primary }]}>{t('settings')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        
        {/* User Info Preview */}
        <Card style={[styles.userInfoCard, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
          {profileImage ? (
            <Image 
              source={{ uri: profileImage }} 
              style={[styles.avatarContainer, { backgroundColor: 'transparent' }]} 
            />
          ) : (
            <View style={styles.avatarContainer}>
               <MaterialCommunityIcons name="account" size={40} color={COLORS.white} />
            </View>
          )}
          <View style={styles.userInfoText}>
            <Text style={[styles.profileName, { color: isDarkMode ? '#FFF' : COLORS.text }]}>
              {loadingProfile ? t('loading') : userName}
            </Text>
            <Text style={styles.profileEmail}>{user?.email}</Text>
          </View>
        </Card>

        {/* General Options */}
        <Text style={[styles.sectionTitle, { color: isDarkMode ? '#9CA3AF' : COLORS.gray }]}>{t('general')}</Text>
        <Card style={[styles.card, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
          <SettingRow title={t('appearance')} icon="palette-outline" type="link" onPress={() => navigation.navigate('Appearance')} />
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB' }]} />
          <SettingRow title={t('language')} icon="translate" type="link" onPress={() => navigation.navigate('Language')} />
        </Card>

        {/* Account and Preferences */}
        <Text style={[styles.sectionTitle, { color: isDarkMode ? '#9CA3AF' : COLORS.gray }]}>{t('preferences')}</Text>
        <Card style={[styles.card, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
          <SettingRow title={t('notifications')} icon="bell-ring-outline" value={pushEnabled} onValueChange={handlePushToggle} />
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB' }]} />
          <SettingRow title={t('privacy_options')} icon="shield-account-outline" type="link" onPress={() => navigation.navigate('Privacy')} />
          <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB' }]} />
          <SettingRow title={t('account_management')} icon="account-cog-outline" type="link" onPress={() => navigation.navigate('Account')} />
        </Card>

        {/* Sign Out */}
        <View style={styles.footer}>
          <Button title={t('sign_out')} type="outline" onPress={handleLogout} />
          <Text style={styles.version}>MindMate Version 1.0.0</Text>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  scroll: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 10,
  },
  card: {
    padding: 16,
    marginBottom: 20,
  },
  userInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    marginBottom: 24,
  },
  avatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  userInfoText: {
    flex: 1,
  },
  profileName: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  profileEmail: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  settingIcon: {
    marginRight: 16,
  },
  settingText: {
    fontSize: 16,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  },
  footer: {
    marginTop: 20,
    paddingBottom: 40,
  },
  version: {
    textAlign: 'center',
    color: '#9CA3AF',
    marginTop: 16,
    fontSize: 12,
  }
});
