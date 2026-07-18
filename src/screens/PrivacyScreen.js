import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Switch, Alert, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getUserProfile, updateUserProfile } from '../services/userService';
import Card from '../components/Card';

export default function PrivacyScreen({ navigation }) {
  const { isDarkMode } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [dataSharing, setDataSharing] = useState(false);
  const [publicProfile, setPublicProfile] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile) {
          setDataSharing(profile.dataSharing || false);
          setPublicProfile(profile.publicProfile || false);
        }
      }
    } catch (e) {
      console.warn('Failed to load privacy settings', e);
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (field, value, stateSetter) => {
    // Optimistic UI update
    stateSetter(value);
    
    try {
      if (user) {
        await updateUserProfile(user.uid, { [field]: value });
      }
    } catch (e) {
      // Revert if failed
      stateSetter(!value);
      Alert.alert(t('error'), 'Failed to save setting securely. You may be offline.');
    }
  };

  const SettingSwitch = ({ title, description, value, onValueChange }) => (
    <View style={styles.settingRow}>
      <View style={styles.settingInfo}>
        <Text style={[styles.settingTitle, { color: isDarkMode ? '#FFF' : COLORS.text }]}>{title}</Text>
        <Text style={[styles.settingDesc, { color: isDarkMode ? '#9CA3AF' : COLORS.gray }]}>{description}</Text>
      </View>
      <Switch 
        value={value} 
        onValueChange={onValueChange} 
        trackColor={{ false: '#d1d5db', true: COLORS.secondary }}
        thumbColor={value ? COLORS.primary : '#f3f4f6'}
      />
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : COLORS.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={isDarkMode ? '#FFF' : COLORS.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: isDarkMode ? '#FFF' : COLORS.primary }]}>{t('privacy_options')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }}/>
        ) : (
          <Card style={[styles.card, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
            <Text style={[styles.sectionHeading, { color: isDarkMode ? '#FFF' : COLORS.text }]}>{t('privacy_settings')}</Text>
            
            <SettingSwitch 
              title={t('data_sharing')} 
              description={t('data_sharing_desc')}
              value={dataSharing}
              onValueChange={(val) => handleToggle('dataSharing', val, setDataSharing)}
            />
            
            <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB' }]} />
            
            <SettingSwitch 
              title={t('public_profile')} 
              description={t('public_profile_desc')}
              value={publicProfile}
              onValueChange={(val) => handleToggle('publicProfile', val, setPublicProfile)}
            />
          </Card>
        )}
      </View>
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
  content: {
    padding: 20,
  },
  card: {
    padding: 16,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  settingInfo: {
    flex: 1,
    paddingRight: 16,
  },
  settingTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  settingDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  divider: {
    height: 1,
    marginVertical: 4,
  }
});
