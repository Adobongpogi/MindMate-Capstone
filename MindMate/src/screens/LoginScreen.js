import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Image,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { COLORS } from '../utils/colors';
import Button from '../components/Button';
import Input from '../components/Input';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  reload,
} from 'firebase/auth';
import { auth } from '../utils/firebase';

const RESEND_COOLDOWN = 60;

export default function LoginScreen({ navigation, route }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Unverified email modal state
  const [unverifiedModalVisible, setUnverifiedModalVisible] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [resendCountdown, setResendCountdown] = useState(0);
  const [canResend, setCanResend] = useState(true);
  const [resending, setResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  // Success toast when coming back from EmailVerificationScreen
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  useEffect(() => {
    if (route?.params?.verifiedSuccess) {
      setShowSuccessToast(true);
      const t = setTimeout(() => setShowSuccessToast(false), 4000);
      return () => clearTimeout(t);
    }
  }, [route?.params?.verifiedSuccess]);

  // Countdown timer for resend button
  useEffect(() => {
    if (resendCountdown <= 0) {
      setCanResend(true);
      return;
    }
    const timer = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCountdown]);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields.');
      return;
    }

    const finalEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(finalEmail)) {
      Alert.alert('Error', 'Please enter a valid personal email address.');
      return;
    }

    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, finalEmail, password);
      await reload(userCredential.user);
      const refreshedUser = auth.currentUser || userCredential.user;

      console.log('[Login] user.email:', refreshedUser?.email);
      console.log('[Login] user.emailVerified:', userCredential.user?.emailVerified);
      console.log('[Login] auth.currentUser.emailVerified:', auth.currentUser?.emailVerified);

      if (!refreshedUser?.emailVerified) {
        await signOut(auth);
        setLoading(false);
        // Show friendly resend modal instead of plain Alert
        setUnverifiedEmail(finalEmail);
        setResendSuccess(false);
        setCanResend(true);
        setResendCountdown(0);
        setUnverifiedModalVisible(true);
        return;
      }

      // Navigation is handled automatically by AuthContext in RootNavigator
    } catch (error) {
      setLoading(false);
      let msg = 'An unexpected error occurred.';
      if (
        error.code === 'auth/user-not-found' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        msg = 'Invalid credentials. Please check your personal email and password.';
      } else if (error.code === 'auth/invalid-email') {
        msg = 'Please enter a valid personal email address.';
      } else if (error.code === 'auth/too-many-requests') {
        msg = 'Too many failed attempts. Please try again later or reset your password.';
      } else if (error.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your internet connection.';
      } else if (error.code === 'auth/user-disabled') {
        msg = 'This account has been disabled. Please contact support.';
      } else {
        msg += `\n\nCode: ${error.code}`;
      }
      Alert.alert('Login Failed', msg);
    }
  };

  const handleResendVerification = useCallback(async () => {
    setResending(true);
    setResendSuccess(false);
    try {
      // Sign in temporarily to get a user object, then send verification, then sign out
      const tempCredential = await signInWithEmailAndPassword(auth, unverifiedEmail, password);
      await sendEmailVerification(tempCredential.user);
      await signOut(auth);
      setResendSuccess(true);
      setCanResend(false);
      setResendCountdown(RESEND_COOLDOWN);
    } catch (error) {
      let msg = 'Failed to resend verification email.';
      if (error.code === 'auth/too-many-requests') {
        msg = 'Too many requests. Please wait a few minutes before trying again.';
      } else if (
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/invalid-credential'
      ) {
        msg = 'Could not resend. Please close this and log in again.';
      } else if (error.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your internet connection.';
      }
      Alert.alert('Resend Failed', msg);
    } finally {
      setResending(false);
    }
  }, [unverifiedEmail, password]);

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.content}
      >
        {/* Success toast after email verified */}
        {showSuccessToast && (
          <View style={styles.successToast}>
            <MaterialCommunityIcons name="check-circle" size={18} color="#16A34A" />
            <Text style={styles.successToastText}>Email verified successfully. You can now log in.</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.header}>
            <Image
              source={require('../../assets/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.title}>Welcome Student</Text>
            <Text style={styles.subtitle}>Login to start your journey</Text>
          </View>

          <View style={styles.formContainer}>
            <Input
              label="Personal Email Address"
              placeholder="yourname@gmail.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <Input
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
          </View>

          <View style={styles.footer}>
            <Button
              title="Login"
              onPress={handleLogin}
              loading={loading}
              style={styles.loginBtn}
            />

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              style={styles.forgotPassword}
            >
              <Text style={styles.forgotText}>Forgot Password?</Text>
            </TouchableOpacity>

            <View style={styles.registerContainer}>
              <Text style={styles.registerText}>Don't have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <Text style={styles.registerLink}>Sign Up</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* ── Email Not Verified Modal ── */}
      <Modal
        visible={unverifiedModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setUnverifiedModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>

            <View style={styles.modalIconContainer}>
              <MaterialCommunityIcons name="email-lock" size={44} color="#F59E0B" />
            </View>

            <Text style={styles.modalTitle}>Email Not Verified</Text>
            <Text style={styles.modalSubtitle}>
              Your account exists but your email hasn't been verified yet.
            </Text>

            <View style={styles.modalEmailBadge}>
              <MaterialCommunityIcons name="email-outline" size={14} color="#374151" />
              <Text style={styles.modalEmailText} numberOfLines={1}>{unverifiedEmail}</Text>
            </View>

            <Text style={styles.modalHint}>
              Check your Gmail inbox or Spam folder for the verification link from MindMate. Click it, then log in again.
            </Text>

            {resendSuccess && (
              <View style={styles.resendSuccessBanner}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#16A34A" />
                <Text style={styles.resendSuccessText}>
                  Verification email sent. Please check your Gmail inbox or Spam folder.
                </Text>
              </View>
            )}

            {/* Resend button with countdown */}
            <TouchableOpacity
              style={[
                styles.resendBtn,
                (!canResend || resending) && styles.resendBtnDisabled,
              ]}
              onPress={handleResendVerification}
              disabled={!canResend || resending}
            >
              {resending ? (
                <ActivityIndicator color="#16A34A" size="small" />
              ) : (
                <Text
                  style={[
                    styles.resendBtnText,
                    !canResend && styles.resendBtnTextDisabled,
                  ]}
                >
                  {canResend
                    ? 'Resend Verification Email'
                    : `Resend in ${resendCountdown}s`}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setUnverifiedModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Close</Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#DCFCE7',
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
  },
  successToast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 4,
  },
  successToastText: {
    color: '#15803D',
    fontWeight: '600',
    fontSize: 14,
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logo: {
    width: 140,
    height: 140,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#000000',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#9CA3AF',
  },
  formContainer: {
    width: '100%',
    marginBottom: 8,
  },
  footer: {
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
  },
  loginBtn: {
    width: '100%',
    backgroundColor: '#16A34A',
    borderRadius: 8,
    marginBottom: 16,
  },
  forgotPassword: {
    marginBottom: 24,
  },
  forgotText: {
    color: '#2563EB',
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  registerContainer: {
    flexDirection: 'row',
  },
  registerText: {
    color: '#9CA3AF',
  },
  registerLink: {
    color: '#2563EB',
    fontWeight: '700',
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 28,
    alignItems: 'center',
  },
  modalIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#013237',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 20,
  },
  modalEmailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 12,
    gap: 6,
    maxWidth: '100%',
  },
  modalEmailText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    flexShrink: 1,
  },
  modalHint: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  resendSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 10,
    padding: 10,
    width: '100%',
    marginBottom: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  resendSuccessText: {
    color: '#15803D',
    fontWeight: '600',
    fontSize: 13,
    flex: 1,
  },
  resendBtn: {
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 20,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  resendBtnDisabled: {
    borderColor: '#D1D5DB',
    backgroundColor: '#F9FAFB',
  },
  resendBtnText: {
    color: '#16A34A',
    fontWeight: '700',
    fontSize: 15,
  },
  resendBtnTextDisabled: {
    color: '#9CA3AF',
  },
  modalCloseBtn: {
    paddingVertical: 10,
    width: '100%',
    alignItems: 'center',
  },
  modalCloseBtnText: {
    color: '#6B7280',
    fontWeight: '600',
    fontSize: 14,
  },
});
