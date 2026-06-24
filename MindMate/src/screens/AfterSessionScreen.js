import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Image } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Button from '../components/Button';

export default function AfterSessionScreen({ navigation, route }) {
  const appointment = route.params?.appointment;
  const feedbackComplete = route.params?.feedbackComplete || false;

  // Real or Fallback data
  const counselorName = appointment?.counselorName || appointment?.counselor || 'Guidance Office';
  const counselorRole = appointment?.counselorSpecialty || appointment?.counselorRole || 'Guidance Counselor';
  const date = appointment ? appointment.date : 'Jan 15, 2025';
  const time = appointment ? appointment.time : '2:00 PM';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        {/* Success Icon */}
        <View style={styles.successCircle}>
          <MaterialCommunityIcons name="check" size={48} color="#FFFFFF" />
        </View>

        {/* Dynamic Titles */}
        <Text style={styles.title}>
          {feedbackComplete ? 'Thank you for your\nfeedback!' : 'Your Session is Completed!'}
        </Text>
        <Text style={styles.subtitle}>
          {feedbackComplete 
            ? 'Your response has been recorded and will help us improve our support services.' 
            : `Thank you for attending your session with ${counselorName}. We hope it was helpful.`
          }
        </Text>

        {/* Info Card */}
        <View style={styles.infoCard}>
          <View style={styles.counselorRow}>
             <Image source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }} style={styles.avatar} />
             <View>
               <Text style={styles.counselorName}>{counselorName}</Text>
               <Text style={styles.counselorRole}>{counselorRole}</Text>
             </View>
          </View>
          
          <View style={styles.tableBlock}>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Date:</Text>
              <Text style={styles.tableValue}>{date}</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Type:</Text>
              <Text style={styles.tableValue}>Academic Support</Text>
            </View>
            <View style={styles.tableRow}>
              <Text style={styles.tableLabel}>Duration:</Text>
              <Text style={styles.tableValue}>45 minutes</Text>
            </View>
          </View>
        </View>

      </View>

      <View style={styles.footer}>
        {feedbackComplete ? (
          <>
            <TouchableOpacity 
              style={[styles.primaryBtn, { backgroundColor: '#EF4444' }]} 
              onPress={() => {
                navigation.reset({
                  index: 1,
                  routes: [
                    { name: 'Root', params: { screen: 'Appointments' } },
                    { name: 'MyAppointments' },
                  ],
                });
              }}
            >
              <Text style={styles.primaryBtnText}>Back to Appointments</Text>
            </TouchableOpacity>

            <View style={styles.snackbar}>
              <View style={styles.snackbarLeft}>
                <MaterialCommunityIcons name="check-circle" size={16} color="#22C55E" style={{ marginRight: 8 }} />
                <Text style={styles.snackbarText}>Feedback submitted successfully</Text>
              </View>
              <MaterialCommunityIcons name="close" size={16} color="#9CA3AF" />
            </View>
          </>
        ) : (
          <>
            <TouchableOpacity 
              style={[styles.primaryBtn, { backgroundColor: '#0000FF' }]} 
              onPress={() => {
                navigation.reset({
                  index: 1,
                  routes: [
                    { name: 'Root', params: { screen: 'Appointments' } },
                    { name: 'MyAppointments' },
                  ],
                });
              }}
            >
              <Text style={styles.primaryBtnText}>Back to Appointments</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.primaryBtn, { backgroundColor: '#EF4444', flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }]} 
              onPress={() => navigation.navigate('Feedback', { appointment })}
            >
              <MaterialCommunityIcons name="star" size={16} color="#FFF" style={{ marginRight: 6 }} />
              <Text style={styles.primaryBtnText}>Give Feedback</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              onPress={() => {
                navigation.reset({
                  index: 1,
                  routes: [
                    { name: 'Root', params: { screen: 'Appointments' } },
                    { name: 'MyAppointments' },
                  ],
                });
              }} 
              style={styles.skipBtn}
            >
              <Text style={styles.skipText}>Skip for Now</Text>
            </TouchableOpacity>
          </>
        )}
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 60, // Top margin
  },
  successCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#16A34A', // Green Main
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#013237', // Dark slate text color
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 30,
    paddingHorizontal: 10,
  },

  // Info Card
  infoCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    padding: 20,
    width: '100%',
  },
  counselorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
  },
  counselorName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#013237',
  },
  counselorRole: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  tableBlock: {
    gap: 12, // Native spacing
  },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableLabel: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  tableValue: {
    fontSize: 12,
    color: '#013237',
    fontWeight: '600',
  },

  // Footer Actions
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  skipBtn: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  skipText: {
    color: '#6B7280',
    fontSize: 14,
  },

  // Snackbar styling
  snackbar: {
    backgroundColor: '#374151',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 8,
    marginTop: 10,
  },
  snackbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  snackbarText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '500',
  }
});
