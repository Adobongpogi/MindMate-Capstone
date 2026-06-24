import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, FlatList, ActivityIndicator, Image, Modal, TextInput, Alert } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { cancelAppointment, subscribeUserAppointments } from '../services/appointmentService';

const CANCEL_REASONS = [
  'Conflict with class schedule',
  'Personal emergency',
  'Not feeling well',
  'Family matter',
  'Internet/technical issues',
  'Appointment no longer needed',
  'Other',
];

export default function MyAppointmentsScreen({ navigation, route }) {
  const { user } = useAuth();
  
  // Conditionally receive 'initialTab' which defaults to 'upcoming'
  const initialMode = route?.params?.initialTab || 'upcoming';
  const [viewMode, setViewMode] = useState(initialMode);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date());
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelNotes, setCancelNotes] = useState('');
  const [cancelLoading, setCancelLoading] = useState(false);

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  // If stack navigation param changes dynamically, ensure we update the tab view
  useEffect(() => {
    if (route?.params?.initialTab) {
      setViewMode(route.params.initialTab);
    }
  }, [route?.params?.initialTab]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    const unsubscribe = subscribeUserAppointments(user.uid, (data) => {
      setAppointments(data);
      setLoading(false);
    });
    return unsubscribe;
  }, [user]);

  const upcomingAppointments = appointments.filter((a) => a.isActive);
  const completedAppointments = appointments.filter((a) => a.isClosed);

  const getDayStatus = (dateStringLocal) => {
    const matching = appointments.filter(a => a.date === dateStringLocal);
    if (matching.length === 0) return null;
    if (matching.some(a => a.isActive)) return 'upcoming';
    if (matching.some(a => a.status === 'Completed')) return 'completed';
    if (matching.some(a => a.status === 'Cancelled')) return 'cancelled';
    return null;
  };

  const generateMonthGrid = () => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const numDaysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    
    let grid = [];
    
    // Padding start (shows prev month dates muted)
    for (let i = 0; i < firstDayIndex; i++) {
       grid.unshift({ day: prevMonthDays - i, type: 'empty', id: `pad_start_${i}` });
    }
    
    for (let i = 1; i <= numDaysInMonth; i++) {
       const dateStringLocal = `${monthNames[month].substring(0,3)} ${i}, ${year}`;
       grid.push({ 
         day: i, 
         type: 'day', 
         id: `day_${i}`,
         dateString: dateStringLocal,
         status: getDayStatus(dateStringLocal)
       });
    }
    
    let padEnd = 1;
    while(grid.length % 7 !== 0) {
       grid.push({ day: padEnd++, type: 'empty', id: `pad_end_${padEnd}` });
    }
    
    return grid;
  };

  const renderCalendar = () => {
    const grid = generateMonthGrid();

    return (
      <View style={styles.calendarCard}>
        <View style={styles.calHeader}>
          <Text style={styles.calMonth}>{monthNames[currentMonthDate.getMonth()]} {currentMonthDate.getFullYear()}</Text>
          <View style={styles.calArrows}>
            <TouchableOpacity onPress={() => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1))}>
              <MaterialCommunityIcons name="chevron-left" size={24} color="#6B7280" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1))}>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.calDaysRow}>
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map((d, i) => (
            <Text key={i} style={styles.calDayName}>{d}</Text>
          ))}
        </View>

        <View style={styles.calGrid}>
          {grid.map(cell => {
            if (cell.type === 'empty') {
               return (
                 <View key={cell.id} style={styles.calCell}>
                   <Text style={styles.calDayMuted}>{cell.day}</Text>
                 </View>
               );
            }

            let cellStyle = [styles.calCell];
            let textStyle = [styles.calDay];
            
            if (cell.status === 'upcoming') {
              cellStyle.push({ backgroundColor: '#2563EB' });
              textStyle.push({ color: '#FFF' });
            } else if (cell.status === 'completed') {
              cellStyle.push({ backgroundColor: '#16A34A' });
              textStyle.push({ color: '#FFF' });
            } else if (cell.status === 'cancelled') {
              cellStyle.push({ backgroundColor: '#DC2626' });
              textStyle.push({ color: '#FFF' });
            }

            return (
              <View key={cell.id} style={cellStyle}>
                <Text style={textStyle}>{cell.day}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.calLegend}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#2563EB' }]} />
            <Text style={styles.legendText}>Upcoming</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
            <Text style={styles.legendText}>Completed</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#DC2626' }]} />
            <Text style={styles.legendText}>Cancelled</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderTabs = () => (
    <View style={styles.toggleContainer}>
      <TouchableOpacity 
        style={[styles.toggleBtn, viewMode === 'upcoming' && styles.toggleActive]}
        onPress={() => setViewMode('upcoming')}
      >
        <Text style={[styles.toggleText, viewMode === 'upcoming' && styles.toggleTextActive]}>Upcoming</Text>
      </TouchableOpacity>
      <TouchableOpacity 
        style={[styles.toggleBtn, viewMode === 'completed' && styles.toggleActive]}
        onPress={() => setViewMode('completed')}
      >
        <Text style={[styles.toggleText, viewMode === 'completed' && styles.toggleTextActive]}>Completed</Text>
      </TouchableOpacity>
    </View>
  );

  const renderEmergencyCard = () => (
    <View style={styles.emergencyCard}>
      <Text style={styles.emergencyTitle}>Need immediate support?</Text>
      <Text style={styles.emergencySub}>Book an emergency session or access crisis resources</Text>
      <View style={styles.emergencyActions}>
        <TouchableOpacity 
          style={styles.emSessionBtn}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('BookAppointment', { prefilledType: 'Counseling' })}
        >
          <Text style={styles.emSessionText}>Emergency Session</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.emCrisisBtn}
          activeOpacity={0.7}
          onPress={() => navigation.navigate('Root', { 
            screen: 'Chatbot', 
            params: { initialMessage: 'I need crisis support' } 
          })}
        >
          <Text style={styles.emCrisisText}>Crisis Support</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const openCancelModal = (appointment) => {
    setCancelTarget(appointment);
    setCancelReason('');
    setCancelNotes('');
  };

  const closeCancelModal = () => {
    if (cancelLoading) return;
    setCancelTarget(null);
    setCancelReason('');
    setCancelNotes('');
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    if (!cancelReason) {
      Alert.alert('Reason Required', 'Please select a reason for cancelling this appointment.');
      return;
    }
    if (cancelReason === 'Other' && !cancelNotes.trim()) {
      Alert.alert('Notes Required', 'Please add notes when selecting Other.');
      return;
    }
    setCancelLoading(true);
    try {
      await cancelAppointment(cancelTarget, {
        reason: cancelReason,
        notes: cancelNotes.trim(),
        cancelledBy: user?.uid || cancelTarget.studentId || cancelTarget.userId || 'student',
      });
      setCancelTarget(null);
      setCancelReason('');
      setCancelNotes('');
    } catch (error) {
      Alert.alert('Unable to Cancel', 'Please check your connection and try again.');
    }
    setCancelLoading(false);
  };

  const renderAppointmentCard = ({ item }) => {
    const isUpcoming = viewMode === 'upcoming';
    return (
      <View style={styles.appointmentCard}>
        <View style={styles.cardTopRow}>
          
          <View style={styles.cardHeaderLeft}>
            {/* Mock Profile Avatar */}
            <Image 
              source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }} 
              style={styles.avatar} 
            />
            <View>
              <Text style={styles.drName}>{item.counselorName || item.counselor}</Text>
              <Text style={styles.typeText}>{item.counselorSpecialty || item.counselorRole || 'Guidance Counselor'}</Text>
            </View>
          </View>

          <View style={[styles.statusBadge, isUpcoming ? styles.statusUpcoming : styles.statusCompleted]}>
            <Text style={isUpcoming ? styles.statusUpcomingText : styles.statusCompletedText}>
              {isUpcoming ? item.status.toUpperCase() : item.status.toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.dateTimeContainer}>
          <View style={styles.dateTimeBox}>
            <MaterialCommunityIcons name="calendar-month" size={16} color="#6B7280" />
            <Text style={styles.dateTimeText}>{item.date}</Text>
          </View>
          <View style={styles.dateTimeBox}>
            <MaterialCommunityIcons name="clock-outline" size={16} color="#6B7280" />
            <Text style={styles.dateTimeText}>{item.time}</Text>
          </View>
        </View>

        <View style={styles.dateTimeContainer}>
          <View style={styles.dateTimeBox}>
            <MaterialCommunityIcons name={item.sessionType === 'video' ? 'video' : 'phone'} size={16} color="#6B7280" />
            <Text style={styles.dateTimeText}>
              {item.sessionType === 'video' ? 'Video Call Session' : 'Phone Call Session'}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {isUpcoming ? (
          <View style={styles.actionButtons}>
            {item.isJoinable ? (
              <TouchableOpacity 
                style={styles.actionBtnPrimary} 
                onPress={() => navigation.navigate('JoinSession', { appointment: item })}
              >
                <Text style={styles.actionBtnPrimaryText}>Join Session</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.pendingLabelBox}>
                <Text style={styles.pendingLabelText}>
                  {item.status === 'Pending' ? 'Awaiting approval' : 'Not ready yet'}
                </Text>
              </View>
            )}
            <TouchableOpacity 
              style={styles.actionBtnOutline} 
              onPress={() => navigation.navigate('Reschedule', { appointment: item })}
            >
              <Text style={styles.actionBtnOutlineText}>Reschedule</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.actionBtnDanger} 
              onPress={() => openCancelModal(item)}
            >
              <Text style={styles.actionBtnDangerText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.actionButtons}>
            <View style={styles.completedLabelBox}>
              <Text style={styles.completedLabelText}>Completed</Text>
            </View>
            <TouchableOpacity style={styles.actionBtnOutline}>
              <Text style={styles.actionBtnOutlineText}>Book Again</Text>
            </TouchableOpacity>
          </View>
        )}

      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.navigate('Root')} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color="#16A34A" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>My Appointments</Text>
          <View style={styles.placeholderIcon} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#16A34A" />
        </View>
      </SafeAreaView>
    );
  }

  const currentData = viewMode === 'upcoming' ? upcomingAppointments : completedAppointments;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Root')} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#013237" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Appointments</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.navigate('BookAppointment')}>
          <MaterialCommunityIcons name="plus" size={24} color="#013237" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={currentData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {renderCalendar()}
            {renderTabs()}
            <Text style={styles.sectionHeaderTitle}>Scheduled Sessions</Text>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="calendar-blank-outline" size={48} color="#9CA3AF" />
            <Text style={styles.emptyText}>No {viewMode} appointments</Text>
          </View>
        }
        renderItem={renderAppointmentCard}
        ListFooterComponent={renderEmergencyCard}
      />

      <Modal visible={!!cancelTarget} transparent animationType="fade" onRequestClose={closeCancelModal}>
        <View style={styles.modalBackdrop}>
          <View style={styles.cancelModal}>
            <View style={styles.modalHeader}>
              <View style={styles.modalIcon}>
                <MaterialCommunityIcons name="calendar-remove" size={22} color="#16A34A" />
              </View>
              <View style={styles.modalTitleWrap}>
                <Text style={styles.modalTitle}>Cancel Appointment</Text>
                <Text style={styles.modalSubtitle}>{cancelTarget?.date} • {cancelTarget?.time}</Text>
              </View>
              <TouchableOpacity onPress={closeCancelModal} style={styles.modalCloseBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabel}>Reason</Text>
            <View style={styles.reasonList}>
              {CANCEL_REASONS.map((reason) => {
                const active = cancelReason === reason;
                return (
                  <TouchableOpacity
                    key={reason}
                    style={[styles.cancelReasonChip, active && styles.cancelReasonChipActive]}
                    onPress={() => setCancelReason(reason)}
                  >
                    <MaterialCommunityIcons
                      name={active ? 'radiobox-marked' : 'radiobox-blank'}
                      size={18}
                      color={active ? '#16A34A' : '#94A3B8'}
                    />
                    <Text style={[styles.cancelReasonText, active && styles.cancelReasonTextActive]}>{reason}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.modalLabel}>Additional Notes {cancelReason === 'Other' ? '(required)' : '(optional)'}</Text>
            <TextInput
              style={styles.cancelNotesInput}
              placeholder="Add details for the guidance office..."
              placeholderTextColor="#94A3B8"
              value={cancelNotes}
              onChangeText={setCancelNotes}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalSecondaryBtn} onPress={closeCancelModal}>
                <Text style={styles.modalSecondaryText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalDangerBtn} onPress={handleConfirmCancel} disabled={cancelLoading}>
                <Text style={styles.modalDangerText}>{cancelLoading ? 'Cancelling...' : 'Confirm Cancel'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F3F4F6' // Light Gray Background Requested
  },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 20, 
    paddingVertical: 15,
    backgroundColor: '#FFFFFF',
    width: '100%',
  },
  headerTitle: { 
    fontSize: 18, 
    fontWeight: 'bold', 
    color: '#013237',
    flex: 1,
    textAlign: 'center',
  },
  backBtn: { padding: 4, width: 40, alignItems: 'center' },
  placeholderIcon: { width: 40 },
  
  // ListView 
  listContent: { 
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeaderTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#013237',
    marginBottom: 16,
    marginTop: 8,
  },

  // Calendar
  calendarCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  calHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  calMonth: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#013237',
  },
  calArrows: {
    flexDirection: 'row',
    gap: 16,
  },
  calDaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  calDayName: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#6B7280',
    width: '14.28%',
    textAlign: 'center',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    rowGap: 8,
    width: '100%',
  },
  calCell: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  calDay: {
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  calDayMuted: {
    fontSize: 14,
    color: '#D1D5DB',
  },
  calLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 16,
    gap: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  legendText: {
    fontSize: 10,
    color: '#6B7280',
  },

  // Segmented Control Tabs
  toggleContainer: { 
    flexDirection: 'row', 
    backgroundColor: '#E5E7EB', 
    borderRadius: 8, 
    padding: 4, 
    marginBottom: 20,
    width: '100%',
  },
  toggleBtn: { 
    flex: 1, 
    paddingVertical: 12, 
    alignItems: 'center', 
    borderRadius: 6,
  },
  toggleActive: { 
    backgroundColor: '#FFFFFF', 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.1, 
    shadowRadius: 2, 
    elevation: 3,
  },
  toggleText: { 
    fontSize: 14, 
    color: '#6B7280', 
    fontWeight: '600' 
  },
  toggleTextActive: { 
    color: '#16A34A', 
    fontWeight: 'bold' 
  },
  
  // Cards
  appointmentCard: { 
    backgroundColor: '#FFFFFF',
    borderRadius: 16, 
    padding: 20, 
    marginBottom: 16, 
    shadowColor: '#000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.05, 
    shadowRadius: 8, 
    elevation: 2,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 12,
  },
  drName: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#013237' 
  },
  typeText: { 
    fontSize: 12, 
    color: '#6B7280', 
    marginTop: 2 
  },
  
  // Status Badges
  statusBadge: { 
    paddingHorizontal: 10, 
    paddingVertical: 4, 
    borderRadius: 12, 
  },
  statusUpcoming: { backgroundColor: '#EFF6FF' }, 
  statusCompleted: { backgroundColor: '#F0FDF4' }, 
  statusUpcomingText: { color: '#3B82F6', fontSize: 10, fontWeight: 'bold' }, 
  statusCompletedText: { color: '#16A34A', fontSize: 10, fontWeight: 'bold' }, 
  
  // Date & Time
  dateTimeContainer: { 
    flexDirection: 'row', 
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
    gap: 12,
  },
  dateTimeBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    marginRight: 8,
  },
  dateTimeText: { 
    marginLeft: 8, 
    color: '#6B7280', 
    fontSize: 12,
  },
  
  divider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 16,
  },

  // Action Buttons
  actionButtons: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  actionBtnOutline: { 
    flex: 1, 
    borderWidth: 1, 
    borderColor: '#D1D5DB', 
    borderRadius: 8, 
    height: 40,
    justifyContent: 'center',
    alignItems: 'center', 
    marginLeft: 0 
  },
  actionBtnOutlineText: { 
    color: '#4B5563', 
    fontWeight: 'bold',
    fontSize: 12,
  },
  actionBtnPrimary: { 
    flex: 1, 
    backgroundColor: '#16A34A', 
    borderRadius: 8, 
    height: 40,
    justifyContent: 'center',
    alignItems: 'center', 
    marginRight: 0 
  },
  actionBtnDanger: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: 8,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
  },
  actionBtnDangerText: {
    color: '#DC2626',
    fontWeight: 'bold',
    fontSize: 12,
  },
  actionBtnPrimaryText: { 
    color: '#FFFFFF', 
    fontWeight: 'bold',
    fontSize: 12,
  },
  completedLabelBox: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    marginRight: 0,
  },
  completedLabelText: {
    color: '#16A34A',
    fontWeight: 'bold',
    fontSize: 12,
  },
  pendingLabelBox: {
    flex: 1,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    marginRight: 0,
  },
  pendingLabelText: {
    color: '#92400E',
    fontWeight: 'bold',
    fontSize: 12,
  },

  // Emergency Card
  emergencyCard: {
    backgroundColor: '#16A34A',
    borderRadius: 16,
    padding: 24,
    marginTop: 10,
    marginBottom: 20,
  },
  emergencyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  emergencySub: {
    fontSize: 12,
    color: '#DCFCE7',
    marginBottom: 20,
    lineHeight: 18,
  },
  emergencyActions: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
  },
  emSessionBtn: {
    flex: 1,
    backgroundColor: '#22C55E', // Slightly lighter green per instructions "Emergency Session (green)"
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  emSessionText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  emCrisisBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF', // Outline per mockup visual/instructions mismatch, actually instructions say "Crisis Support (outline)", but screenshot has it white background. I will put white background green text.
    paddingVertical: 12,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  emCrisisText: {
    color: '#16A34A',
    fontWeight: 'bold',
    fontSize: 12,
  },

  // Empty State
  emptyState: { 
    padding: 40,
    alignItems: 'center',
  },
  emptyText: { 
    color: '#9CA3AF', 
    fontSize: 14, 
    marginTop: 16 
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  cancelModal: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  modalIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  modalTitleWrap: { flex: 1 },
  modalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#013237',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#64748B',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  reasonList: {
    marginBottom: 14,
  },
  cancelReasonChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    backgroundColor: '#F8FAFC',
  },
  cancelReasonChipActive: {
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
  },
  cancelReasonText: {
    marginLeft: 8,
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  cancelReasonTextActive: {
    color: '#013237',
  },
  cancelNotesInput: {
    minHeight: 96,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
    padding: 12,
    color: '#013237',
    fontSize: 13,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalSecondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  modalSecondaryText: {
    color: '#475569',
    fontWeight: 'bold',
    fontSize: 12,
  },
  modalDangerBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: '#16A34A',
  },
  modalDangerText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
});
