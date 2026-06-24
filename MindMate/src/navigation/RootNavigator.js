import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../utils/colors';
import { auth } from '../utils/firebase';

// Navigators
import BottomTabNavigator from './BottomTabNavigator';

// Auth Screens
import OnboardingScreen from '../screens/OnboardingScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import EmailVerificationScreen from '../screens/EmailVerificationScreen';

// Feature Screens
import SettingsScreen from '../screens/SettingsScreen';
import BookAppointmentScreen from '../screens/BookAppointmentScreen';
import ConversationInfoScreen from '../screens/ConversationInfoScreen';
import ChatHistoryScreen from '../screens/ChatHistoryScreen';
import AppointmentSuccessScreen from '../screens/AppointmentSuccessScreen';
import MyAppointmentsScreen from '../screens/MyAppointmentsScreen';
import JoinSessionScreen from '../screens/JoinSessionScreen';
import SessionScreen from '../screens/SessionScreen';
import AfterSessionScreen from '../screens/AfterSessionScreen';
import FeedbackScreen from '../screens/FeedbackScreen';
import RescheduleScreen from '../screens/RescheduleScreen';
import NotificationsScreen from '../screens/NotificationsScreen';

// Self-Assessment Screens
import SelfAssessmentScreen from '../screens/SelfAssessmentScreen';
import AssessmentQuestionScreen from '../screens/AssessmentQuestionScreen';
import AssessmentResultScreen from '../screens/AssessmentResultScreen';

// Journal module
import JournalScreen from '../screens/JournalScreen';
import JournalEntryScreen from '../screens/JournalEntryScreen';
import JournalDetailScreen from '../screens/JournalDetailScreen';

// MindSpace community screens
import CreatePostScreen from '../screens/CreatePostScreen';
import PostDetailScreen from '../screens/PostDetailScreen';

// Settings Sub-Screens
import AppearanceScreen from '../screens/AppearanceScreen';
import LanguageScreen from '../screens/LanguageScreen';
import PrivacyScreen from '../screens/PrivacyScreen';
import AccountScreen from '../screens/AccountScreen';

const Stack = createNativeStackNavigator();

function LoadingScreen() {
  return (
    <View style={loadingStyles.container}>
      <ActivityIndicator size="large" color={COLORS.primary} />
    </View>
  );
}

const loadingStyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
});

export default function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return <LoadingScreen />;
  }

  console.log('[RootNavigator] user.email:', user?.email);
  console.log('[RootNavigator] user.emailVerified:', user?.emailVerified);
  console.log('[RootNavigator] auth.currentUser.emailVerified:', auth.currentUser?.emailVerified);

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {user?.emailVerified ? (
        // Authenticated — show main app
        <>
          <Stack.Screen name="Root" component={BottomTabNavigator} />
          <Stack.Screen name="Settings" component={SettingsScreen} />
          <Stack.Screen name="ConversationInfo" component={ConversationInfoScreen} />
          <Stack.Screen name="ChatHistoryView" component={ChatHistoryScreen} />
          <Stack.Screen name="Appearance" component={AppearanceScreen} />
          <Stack.Screen name="Language" component={LanguageScreen} />
          <Stack.Screen name="Privacy" component={PrivacyScreen} />
          <Stack.Screen name="Account" component={AccountScreen} />
          <Stack.Screen name="BookAppointment" component={BookAppointmentScreen} />
          <Stack.Screen name="MyAppointments" component={MyAppointmentsScreen} />
          <Stack.Screen name="AppointmentSuccess" component={AppointmentSuccessScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="JoinSession" component={JoinSessionScreen} />
          <Stack.Screen name="Session" component={SessionScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="AfterSession" component={AfterSessionScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Feedback" component={FeedbackScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Reschedule" component={RescheduleScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="SelfAssessment" component={SelfAssessmentScreen} />
          <Stack.Screen name="AssessmentQuestion" component={AssessmentQuestionScreen} />
          <Stack.Screen name="AssessmentResult" component={AssessmentResultScreen} options={{ gestureEnabled: false }} />
          <Stack.Screen name="Journal" component={JournalScreen} />
          <Stack.Screen name="JournalEntry" component={JournalEntryScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="JournalDetail" component={JournalDetailScreen} />
          <Stack.Screen name="CreatePost" component={CreatePostScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="PostDetail" component={PostDetailScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} options={{ gestureEnabled: false }} />
        </>
      ) : user ? (
        <>
          <Stack.Screen
            name="EmailVerification"
            component={EmailVerificationScreen}
            initialParams={{ email: user.email }}
            options={{ gestureEnabled: false }}
          />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </>
      ) : (
        // Not authenticated — show auth screens
        <>
          <Stack.Screen name="Onboarding" component={OnboardingScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
