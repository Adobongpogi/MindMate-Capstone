import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Image, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { normalizeAppointment, startAppointmentSession } from '../services/appointmentService';

export default function JoinSessionScreen({ navigation, route }) {
  const initialAppointment = route.params?.appointment;
  const [appointment, setAppointment] = useState(
    initialAppointment ? normalizeAppointment(initialAppointment) : null
  );
  const [minutes, setMinutes] = useState(5);
  const [seconds, setSeconds] = useState(25);

  const counselorName = appointment?.counselorName || appointment?.counselor || 'Guidance Office';
  const counselorRole = appointment?.counselorSpecialty || appointment?.counselorRole || 'Guidance Counselor';
  const dateTime = appointment ? `${appointment.date} - ${appointment.time}` : 'Jan 15, 2025 - 2:00 PM';
  const sessionType = appointment ? `${appointment.sessionType || 'video'} Session` : 'Video Call Session';
  const canJoin = appointment?.isJoinable;

  useEffect(() => {
    if (!initialAppointment?.id) return undefined;
    return onSnapshot(doc(db, 'appointments', initialAppointment.id), (snap) => {
      if (snap.exists()) {
        setAppointment(normalizeAppointment({ id: snap.id, ...snap.data() }));
      }
    });
  }, [initialAppointment?.id]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => {
        if (prev === 0) {
          if (minutes === 0) {
            clearInterval(timer);
            return 0;
          }
          setMinutes((m) => m - 1);
          return 59;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [minutes]);

  const handleJoin = async () => {
    if (!appointment?.id) return;
    if (!canJoin) {
      Alert.alert('Session Not Ready', 'Your appointment needs to be approved or scheduled before joining.');
      return;
    }
    try {
      await startAppointmentSession(appointment);
      navigation.navigate('Session', { appointment: { ...appointment, status: 'Ongoing' } });
    } catch (error) {
      Alert.alert('Unable to Join', 'Please check your connection and try again.');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#013237" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Join Session</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.infoCard}>
          <View style={styles.counselorRow}>
             <Image source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }} style={styles.avatar} />
             <View>
               <Text style={styles.counselorName}>{counselorName}</Text>
               <Text style={styles.counselorRole}>{counselorRole}</Text>
             </View>
          </View>

          <View style={styles.detailRow}>
            <MaterialCommunityIcons name="calendar-blank" size={16} color="#6B7280" style={styles.detailIcon}/>
            <Text style={styles.detailText}>{dateTime}</Text>
          </View>

          <View style={styles.detailRow}>
             <MaterialCommunityIcons name="video" size={16} color="#6B7280" style={styles.detailIcon}/>
             <Text style={styles.detailText}>{sessionType}</Text>
          </View>
        </View>

        <View style={styles.countdownWrapper}>
          <View style={styles.countdownCircle}>
            <Text style={styles.countdownTime}>
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </Text>
            <Text style={styles.countdownLabelText}>minutes</Text>
          </View>
          <Text style={styles.sessionStartsText}>Session starts in</Text>
        </View>
      </View>

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: canJoin ? '#0000FF' : '#9CA3AF' }]}
          onPress={handleJoin}
          disabled={!canJoin}
        >
          <Text style={styles.buttonText}>{canJoin ? 'Join Now' : 'Waiting for Schedule'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: '#EF4444' }]}
          onPress={() => navigation.navigate('Reschedule', { appointment })}
        >
          <Text style={styles.buttonText}>Reschedule Session</Text>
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
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#013237',
  },
  backButton: { padding: 4 },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  infoCard: {
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    padding: 20,
    marginBottom: 40,
  },
  counselorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  counselorName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#013237',
  },
  counselorRole: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailIcon: {
    marginRight: 10,
  },
  detailText: {
    fontSize: 12,
    color: '#374151',
  },
  countdownWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  countdownCircle: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 4,
    borderColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  countdownTime: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#EF4444',
  },
  countdownLabelText: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 4,
  },
  sessionStartsText: {
    fontSize: 14,
    color: '#013237',
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  primaryButton: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  }
});
