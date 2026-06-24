import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { sendEmailVerification, reload, signOut } from 'firebase/auth';
import { auth } from '../utils/firebase';

const RESEND_COOLDOWN = 60; // seconds

export default function EmailVerificationScreen({ navigation, route }) {
  const email = route?.params?.email || auth.currentUser?.email || '';

  const [resendCountdown, setResendCountdown] = useState(RESEND_COOLDOWN);
  const [canResend, setCanResend] = useState(false);
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);

  // Countdown timer
  useEffect(() => {
    if (resendCountdown <= 0) {
      setCanResend(true);
      return;
    }
    const timer = setTimeout(() => setResendCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCountdown]);

  const goToLogin = useCallback(async (params) => {
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch (_) {
      // RootNavigator will still render the auth stack when Firebase clears auth.
    }

    const routeNames = navigation.getState?.()?.routeNames || [];
    if (routeNames.includes('Login')) {
      navigation.navigate('Login', params);
    }
  }, [navigation]);

  const handleResend = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert(
        'Verification Session Expired',
        'Your verification session expired. Please go back to Login and sign in again.',
        [{ text: 'Go to Login', onPress: () => goToLogin() }]
      );
      return;
    }

    setResending(true);
    setResendSuccess(false);
    try {
      await sendEmailVerification(user);
      setResendSuccess(true);
      Alert.alert('Email Sent', 'Verification email sent successfully. Please check your Gmail inbox or Spam folder.');
      setCanResend(false);
      setResendCountdown(RESEND_COOLDOWN);
    } catch (error) {
      let msg = 'Failed to resend verification email.';
      if (error.code === 'auth/too-many-requests') {
        msg = 'Too many requests. Please wait a few minutes before trying again.';
      } else if (error.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your internet connection and try again.';
      }
      Alert.alert('Resend Failed', msg);
    } finally {
      setResending(false);
    }
  }, [goToLogin]);

  const handleCheckVerified = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) {
      Alert.alert(
        'Session Expired',
        'Your verification session expired. Please go back to Login and sign in again.',
        [{ text: 'Go to Login', onPress: () => goToLogin() }]
      );
      return;
    }

    setChecking(true);
    try {
      // Reload the user from Firebase to get fresh emailVerified status
      await reload(user);
      const refreshed = auth.currentUser;
      console.log('[EmailVerification] user.email:', user?.email);
      console.log('[EmailVerification] user.emailVerified:', user?.emailVerified);
      console.log('[EmailVerification] auth.currentUser.emailVerified:', auth.currentUser?.emailVerified);

      if (refreshed?.emailVerified) {
        Alert.alert(
          'Email Verified',
          'Email verified successfully. You can now log in.',
          [{ text: 'Go to Login', onPress: () => goToLogin({ verifiedSuccess: true }) }]
        );
      } else {
        Alert.alert(
          'Email Not Verified Yet',
          'Email not verified yet. Please check your Gmail inbox or Spam folder.',
          [{ text: 'OK' }]
        );
      }
    } catch (error) {
      let msg = 'Could not check verification status.';
      if (error.code === 'auth/network-request-failed') {
        msg = 'Network error. Please check your internet connection.';
      }
      Alert.alert('Error', msg);
    } finally {
      setChecking(false);
    }
  }, [goToLogin]);

  const handleBackToLogin = useCallback(async () => {
    await goToLogin();
  }, [goToLogin]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Icon */}
        <View style={styles.iconContainer}>
          <MaterialCommunityIcons name="email-check-outline" size={72} color="#16A34A" />
        </View>

        {/* Heading */}
        <Text style={styles.title}>Verify Your Email</Text>
        <Text style={styles.subtitle}>
          We've sent a verification link to:
        </Text>
        <View style={styles.emailBadge}>
          <MaterialCommunityIcons name="email" size={16} color="#16A34A" />
          <Text style={styles.emailText}>{email}</Text>
        </View>

        {/* Instructions */}
        <View style={styles.instructionCard}>
          <InstructionRow number="1" text="Open your personal email app" />
          <InstructionRow number="2" text="Find the email from MindMate (check Spam too)" />
          <InstructionRow number="3" text="Tap the verification link inside" />
          <InstructionRow number="4" text={`Come back here and tap "I've Verified"`} />
        </View>

        {/* Resend success banner */}
        {resendSuccess && (
          <View style={styles.successBanner}>
            <MaterialCommunityIcons name="check-circle" size={18} color="#16A34A" />
            <Text style={styles.successBannerText}>Verification email sent successfully. Please check your Gmail inbox or Spam folder.</Text>
          </View>
        )}

        {/* I've Verified Button */}
        <TouchableOpacity
          style={[styles.primaryBtn, checking && styles.btnDisabled]}
          onPress={handleCheckVerified}
          disabled={checking}
          activeOpacity={0.85}
        >
          {checking ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialCommunityIcons name="check-bold" size={20} color="#fff" style={styles.btnIcon} />
              <Text style={styles.primaryBtnText}>I've Verified - Continue to Login</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Resend Button */}
        <TouchableOpacity
          style={[styles.secondaryBtn, (!canResend || resending) && styles.btnDisabled]}
          onPress={handleResend}
          disabled={!canResend || resending}
          activeOpacity={0.85}
        >
          {resending ? (
            <ActivityIndicator color="#16A34A" />
          ) : (
            <Text style={[styles.secondaryBtnText, !canResend && styles.secondaryBtnTextDisabled]}>
              {canResend
                ? 'Resend Verification Email'
                : `Resend in ${resendCountdown}s`}
            </Text>
          )}
        </TouchableOpacity>

        {/* Spam notice */}
        <View style={styles.spamNotice}>
          <MaterialCommunityIcons name="information-outline" size={16} color="#6B7280" />
          <Text style={styles.spamText}>
            Didn't receive it? Check your Spam or Junk folder. Gmail sometimes filters automated emails.
          </Text>
        </View>

        {/* Back to Login */}
        <TouchableOpacity onPress={handleBackToLogin} style={styles.backLink}>
          <Text style={styles.backLinkText}>Back to Login</Text>
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

function InstructionRow({ number, text }) {
  return (
    <View style={styles.instructionRow}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepNumber}>{number}</Text>
      </View>
      <Text style={styles.instructionText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#DCFCE7',
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 40,
    alignItems: 'center',
  },
  iconContainer: {
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#013237',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    color: '#4B5563',
    textAlign: 'center',
    marginBottom: 10,
  },
  emailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginBottom: 28,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 3,
  },
  emailText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#013237',
  },
  instructionCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    gap: 14,
  },
  instructionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  stepBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: '#16A34A',
  },
  instructionText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    padding: 12,
    width: '100%',
    marginBottom: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: '#86EFAC',
  },
  successBannerText: {
    color: '#15803D',
    fontWeight: '600',
    fontSize: 14,
    flex: 1,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    width: '100%',
    marginBottom: 14,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
    gap: 8,
  },
  primaryBtnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
  btnIcon: {
    marginRight: 4,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  secondaryBtn: {
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    width: '100%',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: '#fff',
  },
  secondaryBtnText: {
    color: '#16A34A',
    fontWeight: '700',
    fontSize: 15,
  },
  secondaryBtnTextDisabled: {
    color: '#9CA3AF',
  },
  spamNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  spamText: {
    flex: 1,
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 19,
  },
  backLink: {
    paddingVertical: 8,
  },
  backLinkText: {
    color: '#2563EB',
    fontWeight: '600',
    fontSize: 14,
  },
});
