import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, FlatList, ActivityIndicator, Image } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { subscribeUserAppointments } from '../services/appointmentService';
import { subscribeCounselors } from '../services/counselorService';

export default function AppointmentsScreen({ navigation }) {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counselors, setCounselors] = useState([]);
  const [counselorsLoading, setCounselorsLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const unsubscribe = subscribeUserAppointments(user.uid, (data) => {
      setAppointments(data);
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  useEffect(() => {
    return subscribeCounselors((data) => {
      setCounselors(data);
      setCounselorsLoading(false);
    }, () => setCounselorsLoading(false));
  }, []);

  // Use top 2 appointments for "Recent Sessions"
  const recentSessions = appointments.slice(0, 2);

  const getStatusColor = (status) => {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'completed') return { text: '#22C55E', bg: '#DCFCE7' };
    if (['pending', 'approved', 'scheduled', 'ongoing', 'rescheduled', 'upcoming'].includes(normalized)) return { text: '#3B82F6', bg: '#DBEAFE' };
    if (normalized === 'cancelled' || normalized === 'canceled') return { text: '#EF4444', bg: '#FEE2E2' };
    return { text: '#6B7280', bg: '#F3F4F6' };
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        
        {/* Top Header Hero */}
        <View style={styles.heroSection}>
          <View style={styles.headerRow}>
            <View style={styles.logoRow}>
              <Image 
                source={require('../../assets/logo.png')} 
                style={{ width: 44, height: 44, marginRight: 12, borderRadius: 22, backgroundColor: '#FFF' }} 
                resizeMode="cover" 
              />
              <Text style={styles.logoText}>MindMate</Text>
            </View>
            <TouchableOpacity style={styles.notificationBtn} onPress={() => navigation.navigate('Notifications')} activeOpacity={0.7}>
              <MaterialCommunityIcons name="bell" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.heroContent}>
            <Text style={styles.heroTitle}>Welcome Back!</Text>
            <Text style={styles.heroSubtitle}>Book your guidance appointment easily</Text>
          </View>
        </View>

        <View style={styles.contentPadding}>
          {/* Quick Actions */}
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsRow}>
            <TouchableOpacity 
              style={styles.quickActionCard} 
              onPress={() => navigation.navigate('BookAppointment')}
            >
              <View style={[styles.iconBox, { backgroundColor: '#4CA771' }]}>
                <MaterialCommunityIcons name="calendar-month" size={20} color="#FFF" />
              </View>
              <Text style={styles.quickActionTitle}>Book{'\n'}Appointment</Text>
              <Text style={styles.quickActionSub}>Schedule a new session</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.quickActionCard} 
              onPress={() => navigation.navigate('MyAppointments')}
            >
              <View style={[styles.iconBox, { backgroundColor: '#013237' }]}>
                <MaterialCommunityIcons name="clock-time-four" size={20} color="#FFF" />
              </View>
              <Text style={styles.quickActionTitle}>My{'\n'}Appointments</Text>
              <Text style={styles.quickActionSub}>View scheduled sessions</Text>
            </TouchableOpacity>
          </View>

          {/* Guidance Counselors */}
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Guidance Counselors</Text>
            <TouchableOpacity onPress={() => navigation.navigate('MyAppointments')} activeOpacity={0.7}>
              <Text style={styles.viewAllText}>View All</Text>
            </TouchableOpacity>
          </View>

          {counselorsLoading ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 20 }} />
          ) : counselors.length === 0 ? (
            <View style={styles.emptySessions}>
              <Text style={{ color: COLORS.gray }}>No counselors available yet.</Text>
            </View>
          ) : counselors.map((counselor) => (
            <View key={counselor.id} style={styles.counselorCard}>
              <View style={styles.counselorRow}>
                <Image source={{ uri: counselor.avatar }} style={styles.counselorImage} />
                <View style={styles.counselorInfo}>
                  <Text style={styles.counselorName}>{counselor.name}</Text>
                  <Text style={styles.counselorTitle}>{counselor.specialty}</Text>
                </View>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, { backgroundColor: counselor.availability === 'Available' ? '#22C55E' : '#F59E0B' }]} />
                  <Text style={[styles.counselorStatus, { color: counselor.availability === 'Available' ? '#22C55E' : '#F59E0B' }]}>{counselor.availability}</Text>
                </View>
              </View>

              <View style={styles.counselorFooter}>
                <View style={styles.footerLeft}>
                  <MaterialCommunityIcons name="star" size={16} color="#F59E0B" />
                  <Text style={styles.ratingText}>{counselor.rating || 'New'}</Text>
                  <MaterialCommunityIcons name="calendar-blank" size={16} color={COLORS.gray} style={{ marginLeft: 12 }} />
                  <Text style={styles.nextText}>{counselor.nextAvailable}</Text>
                </View>
                <TouchableOpacity 
                  style={[styles.bookBtn, { backgroundColor: counselor.availability === 'Available' ? '#16A34A' : '#E5E7EB' }]}
                  onPress={() => navigation.navigate('BookAppointment', { counselorId: counselor.id })}
                >
                  <Text style={[styles.bookBtnText, { color: counselor.availability === 'Available' ? '#FFF' : COLORS.gray }]}>
                    {counselor.availability === 'Available' ? 'Book Now' : 'Schedule'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}

          {/* Recent Sessions */}
          <Text style={[styles.sectionTitle, { marginTop: 20 }]}>Recent Sessions</Text>
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.primary} style={{ marginTop: 20 }} />
          ) : recentSessions.length === 0 ? (
            <View style={styles.emptySessions}>
              <Text style={{ color: COLORS.gray }}>No recent sessions found.</Text>
            </View>
          ) : (
            recentSessions.map((session) => {
              const colors = getStatusColor(session.status);
              return (
                <TouchableOpacity 
                  key={session.id} 
                  style={styles.sessionCard}
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('MyAppointments', { initialTab: 'completed' })}
                >
                  <View style={styles.sessionHeaderRow}>
                    <Text style={styles.sessionTitle}>
                      {session.sessionType === 'video' ? 'Video Therapy' : session.sessionType === 'audio' ? 'Voice Call' : session.sessionType}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: colors.bg }]}>
                      <Text style={[styles.badgeText, { color: colors.text }]}>
                        {session.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.sessionDr}>with {session.counselorName || session.counselor}</Text>
                  <Text style={styles.sessionDate}>{session.date} • {session.time}</Text>
                </TouchableOpacity>
              );
            })
          )}
          
          <View style={{ height: 40 }} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  heroSection: {
    backgroundColor: COLORS.primary, // #16A34A
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingTop: 10,
    paddingBottom: 30,
    // Add green stroke border as per some screen mocks? No, just solid block
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginTop: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoCircle: {
    backgroundColor: '#FFF',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  logoText: {
    color: '#FFF',
    fontWeight: '800',
    fontSize: 24,
  },
  notificationBtn: {
    backgroundColor: '#FFF',
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroContent: {
    alignItems: 'center',
    marginTop: 30,
  },
  heroTitle: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  heroSubtitle: {
    color: '#E0F2FE', // Very light tint
    fontSize: 12,
  },
  contentPadding: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#013237',
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 24,
  },
  viewAllText: {
    color: '#0000FF',
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  
  /* Quick Actions */
  quickActionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickActionCard: {
    width: '48%',
    backgroundColor: '#DCFCE7',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  quickActionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#013237',
    marginBottom: 4,
    lineHeight: 18,
  },
  quickActionSub: {
    fontSize: 10,
    color: '#6B7280',
  },

  /* Counselors */
  counselorCard: {
    backgroundColor: '#FFF',
    borderWidth: 1,
    borderColor: '#F3F4F6',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  counselorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  counselorImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  counselorInfo: {
    flex: 1,
  },
  counselorName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#013237',
  },
  counselorTitle: {
    fontSize: 12,
    color: '#6B7280',
    marginTop: 2,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  counselorStatus: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  counselorFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 4,
  },
  nextText: {
    fontSize: 10,
    color: '#6B7280',
    marginLeft: 4,
  },
  bookBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  bookBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
  },

  /* Recent Sessions */
  sessionCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  sessionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  sessionTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#013237',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  sessionDr: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  sessionDate: {
    fontSize: 10,
    color: '#9CA3AF',
  },
  emptySessions: {
    padding: 20,
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
  }
});
