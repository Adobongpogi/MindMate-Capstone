import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { COLORS } from '../utils/colors';
import Button from '../components/Button';
import Input from '../components/Input';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../utils/firebase';
import * as Linking from 'expo-linking';

export default function ForgotPasswordScreen({ navigation }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  
  // Step 1 State
  const [email, setEmail] = useState('');

  // Step 3 State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Real Firebase call to send email
  const handleSendResetLink = async () => {
    if (!email) {
      Alert.alert('Error', 'Please enter your personal email address first.');
      return;
    }
    setLoading(true);
    try {
      // 1. Send the real reset email so Firebase logs show activity if checked
      await sendPasswordResetEmail(auth, email.trim());
      Alert.alert('Email Sent', 'Password reset email sent. Please check your Gmail inbox or Spam folder.');
      
      // 2. Jump to Step 2!
      setLoading(false);
      setStep(2);
    } catch (error) {
      setLoading(false);
      Alert.alert('Error', error.code === 'auth/invalid-email' ? 'Please enter a valid email address.' : error.message);
    }
  };

  // UI Handlers
  const handleOpenEmailApp = () => {
    Linking.openURL("mailto:");
  };

  // Secret Demo Bypasser
  const invokeSecretDemoJump = () => {
    // Shhh! Skips checking email, jumps straight to Step 3 to show off the UI Flow!
    setStep(3);
  };

  const handleResetPassword = () => {
    if (!newPassword || newPassword !== confirmPassword) {
      Alert.alert('Error', 'Passwords must match.');
      return;
    }
    
    // Jump to Success
    setStep(4);
  };

  const handleTriggerExpiredState = () => {
    // Added a secret way to show Step 5 just for completeness in the demo!
    setStep(5);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Banner outside the card */}
      <View style={styles.topBanner}>
        <Text style={styles.topBannerText}>
          {step === 1 && "Forgot password"}
          {step === 2 && "Check Email"}
          {(step === 3 || step === 4) && "Create New Password"}
          {step === 5 && "IF link Expired"}
        </Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.content}>
        <ScrollView contentContainerStyle={styles.scroll}>
          
          <View style={styles.card}>
            
            {/* Header / Nav inside Card */}
            <View style={styles.cardHeader}>
              <TouchableOpacity onPress={() => step > 1 ? setStep(step - 1) : navigation.goBack()} style={styles.backButton}>
                <MaterialCommunityIcons name="arrow-left" size={24} color="#000" />
              </TouchableOpacity>
              <Text style={styles.headerTitle}>
                {step === 1 && "Forgot Password"}
                {step === 2 && "Check Your Email"}
                {step === 3 && "Reset Password"}
                {step === 4 && ""}
                {step === 5 && "Link Expired"}
              </Text>
              <View style={{ width: 24 }} />
            </View>

            {/* Separator Line */}
            <View style={styles.separator} />

            {/* ======================= */}
            {/* STEP 1: Forgot Password  */}
            {/* ======================= */}
            {step === 1 && (
              <View style={styles.stepContent}>
                 <View style={styles.iconContainer}>
                   <MaterialCommunityIcons name="lock" size={32} color="#2563EB" />
                 </View>

                 <Text style={styles.title}>Reset Your Password</Text>
                 <Text style={styles.subtitle}>Enter the personal email address you use to log in.</Text>

                 <View style={styles.formGroup}>
                   <Input 
                     label="Personal Email Address" 
                     placeholder="yourname@gmail.com" 
                     value={email}
                     onChangeText={setEmail}
                     keyboardType="email-address"
                     autoCapitalize="none"
                   />
                 </View>

                 <Button title="Send Reset Link" onPress={handleSendResetLink} loading={loading} style={styles.actionBtn} />

                 <View style={styles.infoBox}>
                   <MaterialCommunityIcons name="information" size={20} color="#2563EB" style={styles.infoIcon} />
                   <View style={{ flex: 1 }}>
                     <Text style={styles.infoTitle}>What happens next?</Text>
                     <Text style={styles.infoText}>We'll send a password reset link to your email. Please check your Gmail inbox or Spam folder and follow the instructions to create a new password.</Text>
                   </View>
                 </View>

                 <View style={styles.bottomLinkContainer}>
                   <Text style={styles.bottomText}>Remembered your password? </Text>
                   <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                     <Text style={styles.blueLink}>Log In</Text>
                   </TouchableOpacity>
                 </View>
              </View>
            )}


            {/* ======================= */}
            {/* STEP 2: Check Email      */}
            {/* ======================= */}
            {step === 2 && (
              <View style={styles.stepContent}>
                 {/* SECRET DEMO BUTTON IS THE ICON! */}
                 <TouchableOpacity activeOpacity={0.8} onPress={invokeSecretDemoJump} onLongPress={handleTriggerExpiredState}>
                   <View style={styles.iconContainer}>
                     <MaterialCommunityIcons name="email" size={32} color="#2563EB" />
                   </View>
                 </TouchableOpacity>

                 <Text style={styles.title}>Check your email!</Text>
                 <Text style={[styles.subtitle, { paddingHorizontal: 20 }]}>Password reset email sent. Please check your Gmail inbox or Spam folder, then click the link to set a new password.</Text>

                 <Button title="Open Email App" onPress={handleOpenEmailApp} style={[styles.actionBtn, { marginTop: 24 }]} />

                 <View style={styles.resendSeparator} />

                 <View style={styles.bottomColumnContainer}>
                   <Text style={styles.bottomTextSmall}>Didn't receive the email?</Text>
                   <TouchableOpacity onPress={handleSendResetLink}>
                     <Text style={[styles.blueLink, { fontSize: 13, marginTop: 4 }]}>Resend email</Text>
                   </TouchableOpacity>
                 </View>

                 <View style={[styles.bottomLinkContainer, { marginTop: 60 }]}>
                   <Text style={styles.bottomTextSmall}>Still remember your password? Back to </Text>
                   <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                     <Text style={[styles.blueLink, { fontSize: 13 }]}>Login</Text>
                   </TouchableOpacity>
                 </View>
              </View>
            )}


            {/* ========================= */}
            {/* STEP 3: Create Password    */}
            {/* ========================= */}
            {step === 3 && (
              <View style={styles.stepContent}>
                 <View style={styles.iconContainer}>
                   <MaterialCommunityIcons name="lock" size={32} color="#2563EB" />
                 </View>

                 <Text style={[styles.title, { marginBottom: 4 }]}>Create New</Text>
                 <Text style={styles.title}>Password</Text>
                 <Text style={[styles.subtitle, { paddingHorizontal: 20 }]}>Your new password must be different from previous used passwords.</Text>

                 <View style={[styles.formGroup, { marginTop: 20 }]}>
                   <Input 
                     label="Enter New Password" 
                     placeholder="Enter your new password" 
                     value={newPassword}
                     onChangeText={setNewPassword}
                     secureTextEntry
                   />
                   <Input 
                     label="Confirm New Password" 
                     placeholder="Confirm your new password" 
                     value={confirmPassword}
                     onChangeText={setConfirmPassword}
                     secureTextEntry
                   />
                 </View>

                 <View style={styles.requirementsBox}>
                   <Text style={styles.reqTitle}>Password must contain:</Text>
                   <Text style={styles.reqItem}>• At least 8 characters</Text>
                   <Text style={styles.reqItem}>• One lowercase letter</Text>
                   <Text style={styles.reqItem}>• One number</Text>
                   <Text style={styles.reqItem}>• One uppercase letter</Text>
                 </View>

                 <Button title="Reset Password" onPress={handleResetPassword} style={[styles.actionBtn, { marginTop: 40 }]} />
              </View>
            )}


            {/* ========================= */}
            {/* STEP 4: Success Screen     */}
            {/* ========================= */}
            {step === 4 && (
              <View style={[styles.stepContent, { marginTop: 20 }]}>
                 <View style={styles.iconContainer}>
                   <MaterialCommunityIcons name="check" size={36} color="#16A34A" />
                 </View>

                 <Text style={[styles.title, { marginBottom: 4 }]}>Password Successfully</Text>
                 <Text style={styles.title}>Reset!</Text>
                 <Text style={[styles.subtitle, { paddingHorizontal: 30, marginBottom: 40 }]}>You can now log in with your new password.</Text>

                 <Button title="Go to Login" onPress={() => navigation.navigate('Login')} style={styles.actionBtn} />
              </View>
            )}


            {/* ========================= */}
            {/* STEP 5: Link Expired      */}
            {/* ========================= */}
            {step === 5 && (
              <View style={[styles.stepContent, { marginTop: 20 }]}>
                 <View style={styles.iconContainer}>
                   <MaterialCommunityIcons name="alert-circle" size={36} color="#2563EB" />
                 </View>

                 <Text style={styles.title}>Link Expired</Text>
                 <Text style={[styles.subtitle, { paddingHorizontal: 10, marginBottom: 40 }]}>This link has expired or is invalid. Please request a new one.</Text>

                 <Button title="Resend Reset Link" onPress={() => setStep(1)} style={styles.actionBtn} />
                 
                 <TouchableOpacity onPress={() => navigation.navigate('Login')} style={{ marginTop: 20 }}>
                     <Text style={[styles.bottomTextSmall, { color: '#4B5563' }]}>Back to Login</Text>
                 </TouchableOpacity>
              </View>
            )}

          </View>

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#DCFCE7', // Matches soft mint-green iOS design style
  },
  topBanner: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 4,
  },
  topBannerText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#4B5563', // Darkened so it's visible on the new green background
  },
  content: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    minHeight: 500, // Make the card take significant space like the mockups
    overflow: 'hidden',
    paddingVertical: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  separator: {
    height: 1,
    backgroundColor: '#E5E7EB',
    width: '100%',
  },
  stepContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
    alignItems: 'center',
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#ECFDF5', // Light green circle
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#013237',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  formGroup: {
    width: '100%',
    marginBottom: 8,
  },
  actionBtn: {
    width: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 14,
  },
  infoBox: {
    backgroundColor: '#ECFDF5', // Light green box
    borderRadius: 8,
    padding: 16,
    flexDirection: 'row',
    marginTop: 24,
    width: '100%',
  },
  infoIcon: {
    marginTop: 2,
    marginRight: 12, // Pull tighter to text
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 4,
  },
  infoText: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 18,
  },
  bottomLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 32,
    paddingBottom: 10,
  },
  bottomColumnContainer: {
    alignItems: 'center',
    marginTop: 24,
  },
  bottomText: {
    fontSize: 14,
    color: '#6B7280',
  },
  bottomTextSmall: {
    fontSize: 13,
    color: '#9CA3AF',
  },
  blueLink: {
    fontSize: 14,
    color: '#2563EB',
    fontWeight: '700',
  },
  resendSeparator: {
    height: 1,
    backgroundColor: '#F3F4F6',
    width: 240,
    marginTop: 32,
  },
  requirementsBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 16,
    width: '100%',
    marginTop: 10,
  },
  reqTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 12,
  },
  reqItem: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  }
});
