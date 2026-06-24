import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TextInput, TouchableOpacity, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { saveFeedback } from '../services/feedbackService';
import { updateAppointment } from '../services/appointmentService';

export default function FeedbackScreen({ navigation, route }) {
  const { user } = useAuth();
  const appointment = route.params?.appointment;
  
  // Real or Fallback Data
  const counselorName = appointment?.counselorName || appointment?.counselor || 'Guidance Office';
  
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);

  const starLabels = ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Error', 'Please select a star rating.');
      return;
    }
    setLoading(true);
    try {
      await saveFeedback({
        userId: user?.uid || 'guest',
        appointmentId: appointment?.id || null,
        rating,
        comment,
      });
      // Mark appointment as completed
      if (appointment?.id) {
        await updateAppointment(appointment.id, { status: 'Completed' });
      }
      // Pass feedback state to AfterSession implicitly to trigger success Toast/State
      navigation.navigate('AfterSession', { appointment, feedbackComplete: true });
    } catch (error) {
      Alert.alert('Error', 'Failed to submit feedback. Please try again.');
    }
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#013237" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Session Feedback</Text>
        <View style={{ width: 24 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex1}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          
          <View style={styles.content}>
            {/* Top Icon Block */}
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="comment-processing" size={32} color="#2563EB" />
            </View>

            <Text style={styles.title}>How was your session with{'\n'}{counselorName}?</Text>
            <Text style={styles.subtitle}>
              Your feedback helps us improve our services and provide better support.
            </Text>

            {/* Stars UI */}
            <View style={styles.starsWrapper}>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <TouchableOpacity key={starIdx} onPress={() => setRating(starIdx)}>
                     <MaterialCommunityIcons 
                       name="star" 
                       size={40} 
                       color={starIdx <= rating ? "#FBBF24" : "#E5E7EB"}
                     />
                  </TouchableOpacity>
                ))}
              </View>
              {/* Star Labels */}
              <View style={styles.starLabelsRow}>
                 {starLabels.map((lbl, i) => (
                   <Text key={i} style={styles.starLabelText}>{lbl}</Text>
                 ))}
              </View>
            </View>

            {/* Comments Field */}
            <View style={styles.commentContainer}>
               <Text style={styles.labelTitle}>Additional Comments{'\n'}(optional)</Text>
               <TextInput 
                 style={styles.inputArea}
                 placeholder="Share your thoughts or suggestions here..."
                 placeholderTextColor="#9CA3AF"
                 multiline
                 numberOfLines={6}
                 value={comment}
                 onChangeText={setComment}
               />
            </View>
          </View>
          
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Footer Submit */}
      <View style={styles.footer}>
        <TouchableOpacity 
          style={styles.submitBtn} 
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <Text style={styles.submitBtnText}>Submitting...</Text>
          ) : (
            <Text style={styles.submitBtnText}>Submit Feedback</Text>
          )}
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#013237',
  },
  backButton: { padding: 4 },
  flex1: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 30,
    paddingTop: 10,
  },
  content: {
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#EFF6FF', // Light blue tint
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#013237',
    textAlign: 'center',
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 12,
    marginBottom: 32,
    paddingHorizontal: 10,
  },
  
  /* Stars Block */
  starsWrapper: {
    width: '100%',
    marginBottom: 40,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
    paddingHorizontal: 10,
  },
  starLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  starLabelText: {
    fontSize: 10,
    color: '#9CA3AF',
    width: 50,
    textAlign: 'center',
  },

  /* Comments Area */
  commentContainer: {
    width: '100%',
    marginBottom: 20,
  },
  labelTitle: {
    fontSize: 12,
    fontWeight: '500',
    color: '#013237',
    marginBottom: 12,
  },
  inputArea: {
    backgroundColor: '#F9FAFB', // Light grey
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: '#013237',
    minHeight: 140,
    textAlignVertical: 'top',
  },

  /* Footer Action */
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 30,
    paddingTop: 10,
    backgroundColor: '#FFFFFF',
  },
  submitBtn: {
    width: '100%',
    backgroundColor: '#EF4444', // Red button requested via screenshot
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  }
});
