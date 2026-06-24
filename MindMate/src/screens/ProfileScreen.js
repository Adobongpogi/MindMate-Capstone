import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { COLORS } from '../utils/colors';
import Card from '../components/Card';
import Button from '../components/Button';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../context/AuthContext';
import { getUserProfile, updateUserProfile } from '../services/userService';

export default function ProfileScreen({ navigation }) {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  
  const [profileImage, setProfileImage] = useState(null);
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [studentId, setStudentId] = useState('');
  const [yearLevel, setYearLevel] = useState('');
  const [course, setCourse] = useState('');

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then((profile) => {
      if (profile) {
        setName(profile.name || '');
        setEmail(profile.email || user.email || '');
        setPhone(profile.phone || '');
        setStudentId(profile.studentId || '');
        setYearLevel(profile.yearLevel || '');
        setCourse(profile.course || '');
        setProfileImage(profile.profileImage || null);
      } else {
        setEmail(user.email || '');
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateUserProfile(user.uid, {
        name,
        email,
        phone,
        studentId,
        yearLevel,
        course,
      });
      setIsEditing(false);
      Alert.alert('Success', 'Profile updated successfully.');
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    }
    setSaving(false);
  };

  const handlePickImage = async () => {
    try {
      // Request permissions
      const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permissionResult.granted) {
        Alert.alert('Permission Denied', 'You need to allow media gallery access to upload a picture.');
        return;
      }

      // Launch Picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.2, // Heavy compression to keep it lightweight for the database
        base64: true, // Fetch raw image string code
      });

      if (!result.canceled) {
        setUploadingImage(true);
        const base64String = `data:image/jpeg;base64,${result.assets[0].base64}`;
        
        // Optimistic UI Update
        setProfileImage(base64String);

        // Persist directly to user record in Firestore
        await updateUserProfile(user.uid, { profileImage: base64String });
        Alert.alert('Success', 'Profile picture updated successfully!');
      }
    } catch (error) {
      console.error('Image upload failed:', error);
      Alert.alert('Error', 'Failed to update profile picture. Please try again later.');
    } finally {
      setUploadingImage(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Profile</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
          <MaterialCommunityIcons name="cog" size={28} color={COLORS.primary} />
        </TouchableOpacity>
      </View>
      
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.avatarSection}>
          <TouchableOpacity activeOpacity={0.8} onPress={handlePickImage}>
            <View style={styles.avatarContainer}>
              {uploadingImage ? (
                <ActivityIndicator size="large" color={COLORS.white} />
              ) : profileImage ? (
                <View style={{ width: 100, height: 100, borderRadius: 50, overflow: 'hidden' }}>
                  {/* Native image fallback support via explicitly scoped URI mapping */}
                  {React.createElement(require('react-native').Image, {
                    source: { uri: profileImage },
                    style: { width: '100%', height: '100%', resizeMode: 'cover' }
                  })}
                </View>
              ) : (
                <MaterialCommunityIcons name="account" size={60} color={COLORS.white} />
              )}
              
              {/* Optional UI Improvement Overlay */}
              <View style={styles.cameraOverlay}>
                <MaterialCommunityIcons name="camera" size={16} color={COLORS.white} />
              </View>
            </View>
          </TouchableOpacity>
          {!isEditing && <Text style={styles.userName}>{name || 'Student'}</Text>}
          {!isEditing && <Text style={styles.userEmail}>{email}</Text>}
        </View>

        <Card style={styles.infoCard}>
          <View style={styles.infoHeader}>
            <Text style={styles.cardTitle}>Personal Information</Text>
            {!isEditing ? (
              <TouchableOpacity onPress={() => setIsEditing(true)}>
                <MaterialCommunityIcons name="pencil" size={20} color={COLORS.primary} />
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Full Name</Text>
            {isEditing ? (
              <TextInput style={styles.input} value={name} onChangeText={setName} />
            ) : (
              <Text style={styles.value}>{name || '—'}</Text>
            )}
          </View>
          
          <View style={styles.infoRow}>
            <Text style={styles.label}>Personal Email Address</Text>
            <Text style={styles.value}>{email}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Phone Number</Text>
            {isEditing ? (
              <TextInput style={styles.input} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            ) : (
              <Text style={styles.value}>{phone || '—'}</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Student Number</Text>
            {isEditing ? (
              <TextInput style={styles.input} value={studentId} onChangeText={setStudentId} />
            ) : (
              <Text style={styles.value}>{studentId || '—'}</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Year Level</Text>
            {isEditing ? (
              <TextInput style={styles.input} value={yearLevel} onChangeText={setYearLevel} />
            ) : (
              <Text style={styles.value}>{yearLevel || '—'}</Text>
            )}
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.label}>Course</Text>
            {isEditing ? (
              <TextInput style={styles.input} value={course} onChangeText={setCourse} />
            ) : (
              <Text style={styles.value}>{course || '—'}</Text>
            )}
          </View>

          {isEditing && (
            <View style={styles.editActions}>
              <Button title="Cancel" type="outline" onPress={() => setIsEditing(false)} style={styles.actionBtn} />
              <Button title="Save Changes" onPress={handleSave} loading={saving} style={styles.actionBtn} />
            </View>
          )}
        </Card>

        {!isEditing && (
          <Card style={styles.infoCard}>
            <View style={styles.infoHeader}>
              <Text style={styles.cardTitle}>Security</Text>
            </View>
            <TouchableOpacity style={styles.securityOption} onPress={() => navigation.navigate('ForgotPassword')}>
              <Text style={styles.securityText}>Change Password</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.gray} />
            </TouchableOpacity>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  scroll: {
    padding: 20,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatarContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  cameraOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E6F4EA', // Match avatar section background visually or global tint
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  userEmail: {
    fontSize: 14,
    color: COLORS.gray,
    marginTop: 4,
  },
  infoCard: {
    padding: 20,
    marginBottom: 20,
  },
  infoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  infoRow: {
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    color: COLORS.gray,
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  input: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.primary,
    fontSize: 16,
    paddingVertical: 4,
    color: COLORS.text,
  },
  editActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
  },
  actionBtn: {
    width: '48%',
  },
  securityOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  securityText: {
    fontSize: 16,
    color: COLORS.text,
  }
});
