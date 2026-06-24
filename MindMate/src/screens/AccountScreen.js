import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert, ActivityIndicator, TextInput } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { getUserProfile, updateUserProfile, deleteUserRecord } from '../services/userService';
import { sendPasswordResetEmail, deleteUser } from 'firebase/auth';
import { auth } from '../utils/firebase';
import Card from '../components/Card';
import Button from '../components/Button';

export default function AccountScreen({ navigation }) {
  const { isDarkMode } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  
  // Edit mode states
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      if (user) {
        const data = await getUserProfile(user.uid);
        setProfile(data);
        setEditName(data?.name || '');
      }
    } catch (e) {
      console.warn('Failed to load profile', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveName = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      await updateUserProfile(user.uid, { name: editName.trim() });
      setProfile(prev => ({ ...prev, name: editName.trim() }));
      setIsEditing(false);
    } catch (e) {
      Alert.alert(t('error'), 'Could not save name.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    try {
      if (user?.email) {
        await sendPasswordResetEmail(auth, user.email);
        Alert.alert(t('success'), 'Password reset email sent. Please check your Gmail inbox or Spam folder.');
      }
    } catch (e) {
      Alert.alert(t('error'), e.message);
    }
  };

  const handleDeleteAccount = () => {
    Alert.prompt(
      t('confirm_delete_title'),
      t('confirm_delete_prompt'),
      [
        { text: t('cancel'), style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async (inputText) => {
            if (inputText !== 'DELETE') {
              Alert.alert(t('error'), 'You must type DELETE to confirm.');
              return;
            }
            try {
              // 1. Scrub Firestore Database
              await deleteUserRecord(user.uid);
              // 2. Delete Auth User (requires recent login usually, but we try)
              await deleteUser(auth.currentUser);
              // AuthContext will automatically redirect to Login/Onboarding
            } catch (e) {
              if (e.code === 'auth/requires-recent-login') {
                Alert.alert(t('error'), 'For security, please log out and log back in before deleting your account.');
              } else {
                Alert.alert(t('error'), e.message || 'Failed to delete account.');
              }
            }
          }
        }
      ],
      'plain-text'
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : COLORS.background }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={isDarkMode ? '#FFF' : COLORS.text} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: isDarkMode ? '#FFF' : COLORS.primary }]}>{t('account_management')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 40 }}/>
        ) : (
          <>
            <Card style={[styles.card, { backgroundColor: isDarkMode ? '#1E1E1E' : '#FFF' }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.sectionHeading, { color: isDarkMode ? '#FFF' : COLORS.text, marginBottom: 0 }]}>
                  {t('account_info')}
                </Text>
                {!isEditing && (
                  <TouchableOpacity onPress={() => setIsEditing(true)}>
                    <Text style={{ color: COLORS.primary, fontWeight: 'bold' }}>{t('edit_profile')}</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={[styles.divider, { backgroundColor: isDarkMode ? '#333' : '#E5E7EB', marginVertical: 12 }]} />
              
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{t('name')}</Text>
                {isEditing ? (
                  <View style={styles.editRow}>
                    <TextInput 
                      value={editName}
                      onChangeText={setEditName}
                      style={[styles.input, { color: isDarkMode ? '#FFF' : '#000', borderColor: isDarkMode ? '#333' : '#DDD' }]}
                      placeholder={t('enter_name')}
                      placeholderTextColor={isDarkMode ? '#666' : '#999'}
                    />
                    <TouchableOpacity onPress={handleSaveName} disabled={saving} style={styles.saveBtn}>
                      {saving ? <ActivityIndicator size="small" color={COLORS.white} /> : <MaterialCommunityIcons name="check" size={20} color={COLORS.white} />}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setIsEditing(false)} style={styles.cancelBtn}>
                      <MaterialCommunityIcons name="close" size={20} color={COLORS.white} />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={[styles.infoValue, { color: isDarkMode ? '#FFF' : COLORS.text }]}>{profile?.name || '-'}</Text>
                )}
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Personal Email Address</Text>
                <Text style={[styles.infoValue, { color: isDarkMode ? '#AAA' : COLORS.gray }]}>{user?.email}</Text>
              </View>
            </Card>

            <View style={{ marginTop: 24 }}>
              <Button 
                title={t('change_password')} 
                type="outline" 
                onPress={handleChangePassword} 
                style={{ marginBottom: 16 }}
              />
              
              <TouchableOpacity style={styles.dangerZone} onPress={handleDeleteAccount}>
                <MaterialCommunityIcons name="delete-forever" size={24} color="#EF4444" style={{ marginRight: 8 }}/>
                <Text style={styles.dangerText}>{t('delete_account')}</Text>
              </TouchableOpacity>
              <Text style={styles.dangerSub}>{t('delete_warning')}</Text>
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerTitle: { fontSize: 20, fontWeight: 'bold' },
  content: { padding: 20 },
  card: { padding: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionHeading: { fontSize: 18, fontWeight: 'bold', marginBottom: 16 },
  divider: { height: 1, marginVertical: 4 },
  infoRow: { marginBottom: 16 },
  infoLabel: { fontSize: 12, color: COLORS.gray, textTransform: 'uppercase', marginBottom: 6, fontWeight: '600' },
  infoValue: { fontSize: 16, fontWeight: '500' },
  editRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, borderBottomWidth: 1, paddingVertical: 4, marginRight: 12, fontSize: 16 },
  saveBtn: { backgroundColor: COLORS.primary, padding: 6, borderRadius: 6, marginRight: 8 },
  cancelBtn: { backgroundColor: COLORS.gray, padding: 6, borderRadius: 6 },
  dangerZone: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#EF4444',
    borderRadius: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
  },
  dangerText: { color: '#EF4444', fontSize: 16, fontWeight: 'bold' },
  dangerSub: { color: COLORS.gray, fontSize: 12, textAlign: 'center', marginTop: 8, paddingHorizontal: 20 }
});
