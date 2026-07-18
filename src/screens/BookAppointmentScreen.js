import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { createAppointment } from '../services/appointmentService';
import { subscribeCounselors } from '../services/counselorService';

const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

// Convert "9:00 AM" to minutes from midnight
const parseTimeStr = (timeStr) => {
  const [time, period] = timeStr.split(' ');
  let [hours, minutes] = time.split(':').map(Number);
  if (period === 'PM' && hours !== 12) hours += 12;
  if (period === 'AM' && hours === 12) hours = 0;
  return hours * 60 + minutes;
};

export default function BookAppointmentScreen({ navigation, route }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  
  const initialType = route?.params?.prefilledType || 'Counseling';
  const [selectedType, setSelectedType] = useState(initialType);
  
  // Real dynamic states
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date()); 
  const [selectedFullDate, setSelectedFullDate] = useState(null); // YYYY-MM-DD
  const [selectedTime, setSelectedTime] = useState(null);
  const [counselors, setCounselors] = useState([]);
  const [counselorsLoading, setCounselorsLoading] = useState(true);
  const [selectedCounselorId, setSelectedCounselorId] = useState('');

  const counselorHasBookableSlots = (counselor) =>
    String(counselor?.availability || '').toLowerCase() === 'available'
    && Object.values(counselor?.availabilitySchedule || {}).some((slots) =>
      Array.isArray(slots) && slots.some((slot) => slot?.start && slot?.end)
    );

  useEffect(() => {
    return subscribeCounselors((items) => {
      setCounselors(items);
      setCounselorsLoading(false);
      const bookableItems = items.filter(counselorHasBookableSlots);
      setSelectedCounselorId((current) => (
        bookableItems.some((item) => item.id === current) ? current
          : bookableItems.some((item) => item.id === route?.params?.counselorId) ? route?.params?.counselorId
            : bookableItems[0]?.id || ''
      ));
    }, () => setCounselorsLoading(false));
  }, [route?.params?.counselorId]);

  const bookableCounselors = counselors.filter(counselorHasBookableSlots);
  const selectedCounselor = bookableCounselors.find((item) => item.id === selectedCounselorId) || bookableCounselors[0] || null;

  const dayKeyForDate = (dateString) => {
    if (!dateString) return '';
    const [y, m, d] = dateString.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    return Number.isNaN(parsed.getTime()) ? '' : dayKeys[parsed.getDay()];
  };

  const formatSlot = (slot) => `${slot.start} - ${slot.end}`;
  const formatSlotDisplay = (time) => {
    const match = String(time || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return String(time || '');
    const [, startHour, startMinute, startPeriod, endHour, endMinute, endPeriod] = match;
    const start = `${Number(startHour)}:${startMinute}`;
    const end = `${Number(endHour)}:${endMinute}`;
    const dash = '\u2013';
    if (startPeriod.toUpperCase() === endPeriod.toUpperCase()) {
      return `${start}${dash}${end} ${endPeriod.toUpperCase()}`;
    }
    return `${start} ${startPeriod.toUpperCase()}${dash}${end} ${endPeriod.toUpperCase()}`;
  };

  const availableTimeSlots = () => {
    if (!selectedFullDate || !selectedCounselor?.availabilitySchedule) return [];
    const dayKey = dayKeyForDate(selectedFullDate);
    return (selectedCounselor.availabilitySchedule?.[dayKey] || [])
      .filter((slot) => slot?.start && slot?.end);
  };

  const appointmentTypes = [
    { id: 'Counseling', title: 'Counseling', desc: 'Mental health & guidance', icon: 'chat-processing', color: '#22C55E' },
    { id: 'Academic', title: 'Academic', desc: 'Course planning & advice', icon: 'school', color: '#3B82F6' },
    { id: 'Health', title: 'Health', desc: 'Medical consultation', icon: 'hospital-box', color: '#22C55E' }
  ];

  const generateMonthGrid = () => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    
    // First day of the month
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const numDaysInMonth = new Date(year, month + 1, 0).getDate();
    
    let days = [];
    
    // Padding
    for (let i = 0; i < firstDayIndex; i++) {
       days.push({ day: '', type: 'empty', id: `pad_start_${i}` });
    }
    
    const today = new Date();
    today.setHours(0,0,0,0); // Zero out time for clean day matching
    
    for (let i = 1; i <= numDaysInMonth; i++) {
       const d = new Date(year, month, i);
       d.setHours(0,0,0,0);
       
       const isPast = d < today;
       const dayOfWeek = d.getDay(); // 0 is Sun, 6 is Sat
       const isWeekend = dayOfWeek === 0;
       
       const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
       
       days.push({ 
         day: i, 
         type: 'day', 
         id: `day_${i}`,
         dateString,
         isDisabled: isPast || isWeekend,
       });
    }
    
    while(days.length % 7 !== 0) {
       days.push({ day: '', type: 'empty', id: `pad_end_${days.length}` });
    }
    
    return days;
  };

  const isTimeDisabled = (timeStr) => {
    if (!selectedFullDate) return true;
    const startTime = String(timeStr || '').split('-')[0].trim();
    
    const [y, m, d] = selectedFullDate.split('-').map(Number);
    const selectedObj = new Date(y, m - 1, d);
    selectedObj.setHours(0,0,0,0);
    
    const today = new Date();
    const tonight = new Date(today);
    tonight.setHours(0,0,0,0);
    
    if (selectedObj.getTime() === tonight.getTime()) {
      const nowMinutes = today.getHours() * 60 + today.getMinutes();
      const slotMins = parseTimeStr(startTime);
      return slotMins <= (nowMinutes + 30);
    }
    return false;
  };

  const handleDateSelect = (cell) => {
    if (cell.isDisabled) return;
    setSelectedFullDate(cell.dateString);
    setSelectedTime(null); // Reset time if date changes
  };

  const handlePrevMonth = () => {
    const today = new Date();
    const currentBase = new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth(), 1);
    const todayBase = new Date(today.getFullYear(), today.getMonth(), 1);
    
    if (currentBase > todayBase) {
      setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() - 1, 1));
    }
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth() + 1, 1));
  };

  const handleBook = async () => {
    if (!selectedFullDate || !selectedTime) {
      Alert.alert('Incomplete Selection', 'Please choose an available date and time slot first.');
      return;
    }
    if (bookableCounselors.length > 0 && !selectedCounselor?.id) {
      Alert.alert('Counselor Required', 'Please select a counselor from the guidance office list.');
      return;
    }
    if (bookableCounselors.length === 0) {
      Alert.alert('No Available Counselors', 'No counselor is currently available for booking.');
      return;
    }

    setLoading(true);
    try {
      const [y, m, d] = selectedFullDate.split('-').map(Number);
      const dObj = new Date(y, m - 1, d);
      const formattedDate = `${monthNames[dObj.getMonth()].substring(0,3)} ${dObj.getDate()}, ${dObj.getFullYear()}`;

      await createAppointment({
        studentId: user?.uid || 'guest',
        userId: user?.uid || 'guest',
        studentName: user?.displayName || user?.email?.split('@')[0] || 'Student',
        studentEmail: user?.email || '',
        counselorId: selectedCounselor?.id || '',
        counselorName: selectedCounselor?.name || 'Guidance Office',
        counselorEmail: selectedCounselor?.email || '',
        counselorSpecialty: selectedCounselor?.specialty || '',
        counselorRole: selectedCounselor?.specialty || 'Guidance Counselor',
        sessionType: 'video',
        appointmentType: selectedType,
        type: selectedType,
        date: formattedDate,
        time: selectedTime,
        source: route?.params?.source || 'manual',
        createdBy: route?.params?.createdBy || 'student',
        status: 'Pending'
      });
      navigation.navigate('AppointmentSuccess');
    } catch (error) {
      Alert.alert('Error', 'Failed to book appointment. Please try again.');
    }
    setLoading(false);
  };

  const renderPreviewText = () => {
    let text = `You're booking ${selectedType} with ${selectedCounselor?.name || 'Guidance Office'}`;
    if (selectedFullDate) {
      const [y, m, d] = selectedFullDate.split('-').map(Number);
      const dObj = new Date(y, m - 1, d);
      text += ` on ${monthNames[dObj.getMonth()].substring(0,3)} ${dObj.getDate()}`;
      if (selectedTime) {
         text += `, ${selectedTime}`;
      } else {
         text += `, ${dObj.getFullYear()}`;
      }
    }
    return text;
  };

  const renderRadioCard = (item) => {
    const isActive = selectedType === item.id;
    return (
      <TouchableOpacity 
        key={item.id}
        style={[styles.typeCard, isActive && styles.typeCardActive]}
        onPress={() => setSelectedType(item.id)}
      >
        <View style={styles.typeRow}>
          <View style={[styles.typeIconBox, { backgroundColor: `${item.color}20` }]}> 
            <MaterialCommunityIcons name={item.icon} size={20} color={item.color} />
          </View>
          <View style={styles.typeTextWrap}>
            <Text style={styles.typeTitle}>{item.title}</Text>
            <Text style={styles.typeDesc}>{item.desc}</Text>
          </View>
          {isActive ? (
            <MaterialCommunityIcons name="check-circle" size={24} color="#16A34A" />
          ) : (
            <MaterialCommunityIcons name="checkbox-blank-circle-outline" size={24} color="#D1D5DB" />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const isPrevDisabled = () => {
    const today = new Date();
    return new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth(), 1) <= new Date(today.getFullYear(), today.getMonth(), 1);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#013237" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book Appointment</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        
        <Text style={styles.sectionTitle}>Select Appointment Type</Text>
        <View style={styles.typesContainer}>
          {appointmentTypes.map(renderRadioCard)}
        </View>

        <Text style={styles.sectionTitle}>Select Counselor</Text>
        {counselorsLoading ? (
          <View style={styles.counselorLoadingCard}>
            <ActivityIndicator size="small" color="#16A34A" />
            <Text style={styles.counselorLoadingText}>Loading counselors...</Text>
          </View>
        ) : counselors.length === 0 ? (
          <View style={styles.counselorLoadingCard}>
            <Text style={styles.counselorLoadingText}>No counselors found.</Text>
          </View>
        ) : (
          <View style={styles.counselorList}>
            {counselors.map((counselor) => {
              const isActive = selectedCounselorId === counselor.id;
              const isBookable = counselorHasBookableSlots(counselor);
              return (
                <TouchableOpacity
                  key={counselor.id}
                  style={[
                    styles.counselorOption,
                    isActive && styles.counselorOptionActive,
                    !isBookable && styles.counselorOptionDisabled,
                  ]}
                  onPress={() => {
                    if (!isBookable) return;
                    setSelectedCounselorId(counselor.id);
                    setSelectedTime(null);
                  }}
                  activeOpacity={0.8}
                  disabled={!isBookable}
                >
                  <View style={styles.counselorAvatar}>
                    <Text style={styles.counselorAvatarText}>
                      {(counselor.name || 'GO').split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.counselorTextWrap}>
                    <Text style={styles.counselorName}>{counselor.name}</Text>
                    <Text style={styles.counselorMeta}>{counselor.specialty}</Text>
                    {!!counselor.email && <Text style={styles.counselorMeta}>{counselor.email}</Text>}
                    <Text style={[styles.counselorStatus, isBookable ? styles.counselorStatusAvailable : styles.counselorStatusDisabled]}>
                      {isBookable ? 'Available for booking' : `${counselor.availability || 'Offline'} - Schedule disabled`}
                    </Text>
                  </View>
                  {isActive && <MaterialCommunityIcons name="check-circle" size={22} color="#16A34A" />}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <Text style={styles.sectionTitle}>Choose Date</Text>
        <View style={styles.calendarCard}>
          <View style={styles.calendarHeader}>
             <TouchableOpacity onPress={handlePrevMonth} disabled={isPrevDisabled()} hitSlop={{top:10, bottom:10, left:20, right:20}}>
               <MaterialCommunityIcons name="chevron-left" size={24} color={isPrevDisabled() ? "#D1D5DB" : "#4B5563"} />
             </TouchableOpacity>
             <Text style={styles.calendarMonth}>{`${monthNames[currentMonthDate.getMonth()]} ${currentMonthDate.getFullYear()}`}</Text>
             <TouchableOpacity onPress={handleNextMonth} hitSlop={{top:10, bottom:10, left:20, right:20}}>
               <MaterialCommunityIcons name="chevron-right" size={24} color="#4B5563" />
             </TouchableOpacity>
          </View>
          <View style={styles.daysRow}>
            {['S','M','T','W','T','F','S'].map((d, i) => (
              <Text key={`dw_${i}`} style={styles.dayColText}>{d}</Text>
            ))}
          </View>
          <View style={styles.gridContainer}>
            {generateMonthGrid().map((cell) => {
              if (cell.type === 'empty') {
                return <View key={cell.id} style={styles.gridCell} />;
              }
              const isActive = selectedFullDate === cell.dateString;
              return (
                <TouchableOpacity 
                  key={cell.id} 
                  style={[
                    styles.gridCell, 
                    isActive && styles.gridCellActive,
                    cell.isDisabled && styles.gridCellDisabled
                  ]}
                  onPress={() => handleDateSelect(cell)}
                  disabled={cell.isDisabled}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    styles.gridCellText, 
                    isActive && styles.gridCellTextActive,
                    cell.isDisabled && styles.gridCellTextDisabled
                  ]}>
                    {cell.day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <Text style={styles.sectionTitle}>Available Times</Text>
        <View style={styles.timeGrid}>
          {selectedFullDate && availableTimeSlots().map((slot) => {
            const time = formatSlot(slot);
            const isActive = selectedTime === time;
            const disabled = isTimeDisabled(time);
            return (
              <TouchableOpacity 
                key={time} 
                style={[
                  styles.timeGridChip, 
                  isActive && styles.timeGridChipActive,
                  disabled && styles.timeGridChipDisabled
                ]}
                onPress={() => setSelectedTime(time)}
                activeOpacity={0.7}
                disabled={disabled}
              >
                <Text style={[
                  styles.timeGridText, 
                  isActive && styles.timeGridTextActive,
                  disabled && styles.timeGridTextDisabled
                ]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.9}>
                  {formatSlotDisplay(time)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {!selectedFullDate && (
           <Text style={styles.noTimesText}>Please select a valid date first.</Text>
        )}
        {selectedFullDate && availableTimeSlots().length === 0 && (
           <Text style={styles.noTimesText}>No available schedule for this counselor.</Text>
        )}

        <View style={styles.previewCard}>
          <View style={styles.previewIconBox}>
            <MaterialCommunityIcons name="calendar-check" size={20} color="#013237" />
          </View>
          <View style={styles.previewTextWrap}>
            <Text style={styles.previewTitle}>Appointment Preview</Text>
            <Text style={styles.previewSub}>
              {renderPreviewText()}
            </Text>
          </View>
        </View>

        <View style={styles.infoNote}>
          <MaterialCommunityIcons name="lightbulb-on" size={18} color="#D97706" />
          <Text style={styles.infoText}>Appointments usually last 30-45 minutes.</Text>
        </View>

        <TouchableOpacity 
          style={[styles.bookButton, (!selectedCounselor?.id || loading) && styles.bookButtonDisabled]} 
          onPress={handleBook}
          disabled={loading || !selectedCounselor?.id}
          activeOpacity={0.8}
        >
          {loading ? (
            <Text style={styles.bookButtonText}>Processing...</Text>
          ) : (
            <Text style={styles.bookButtonText}>{selectedCounselor?.id ? 'Request Appointment' : 'Schedule Unavailable'}</Text>
          )}
        </TouchableOpacity>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#DCFCE7' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 15, paddingBottom: 10, backgroundColor: '#FFFFFF',
  },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#013237' },
  backButton: { padding: 4 },
  scroll: { padding: 20 },
  sectionTitle: { fontSize: 14, fontWeight: 'bold', color: '#013237', marginBottom: 12, marginTop: 8 },
  typesContainer: { marginBottom: 20 },
  typeCard: {
    backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 10,
    borderWidth: 1.5, borderColor: '#F3F4F6', flexDirection: 'row', alignItems: 'center',
  },
  typeCardActive: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  typeRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  typeIconBox: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  typeTextWrap: { flex: 1 },
  typeTitle: { fontSize: 14, fontWeight: 'bold', color: '#013237' },
  typeDesc: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  counselorList: { marginBottom: 20 },
  counselorLoadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
  },
  counselorLoadingText: { marginLeft: 10, color: '#6B7280', fontSize: 12, fontWeight: '600' },
  counselorOption: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: '#F3F4F6',
    flexDirection: 'row',
    alignItems: 'center',
  },
  counselorOptionActive: { borderColor: '#16A34A', backgroundColor: '#F0FDF4' },
  counselorOptionDisabled: { opacity: 0.55, backgroundColor: '#F9FAFB' },
  counselorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  counselorAvatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  counselorTextWrap: { flex: 1 },
  counselorName: { fontSize: 14, fontWeight: 'bold', color: '#013237' },
  counselorMeta: { fontSize: 11, color: '#6B7280', marginTop: 2 },
  counselorStatus: { fontSize: 10, fontWeight: '800', marginTop: 4 },
  counselorStatusAvailable: { color: '#16A34A' },
  counselorStatusDisabled: { color: '#9CA3AF' },
  
  calendarCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 24 },
  calendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  calendarMonth: { fontSize: 14, fontWeight: 'bold', color: '#013237' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 12 },
  dayColText: { fontSize: 12, color: '#6B7280', fontWeight: 'bold', textAlign: 'center', width: 30 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
  gridCell: { width: '14.28%', height: 40, justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  gridCellActive: { backgroundColor: '#16A34A', borderRadius: 6 },
  gridCellDisabled: { opacity: 0.5 },
  gridCellText: { fontSize: 14, color: '#374151', fontWeight: '500' },
  gridCellTextActive: { color: '#FFFFFF', fontWeight: 'bold' },
  gridCellTextDisabled: { color: '#D1D5DB' },

  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 12 },
  timeGridChip: {
    width: '48%', minHeight: 56, backgroundColor: '#FFFFFF', paddingVertical: 10, paddingHorizontal: 8,
    borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center',
    justifyContent: 'center', marginBottom: 12,
  },
  timeGridChipActive: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  timeGridChipDisabled: { backgroundColor: '#E5E7EB', borderColor: '#E5E7EB' },
  timeGridEmpty: { width: '48%', height: 0 },
  timeGridText: { fontSize: 14, color: '#374151', fontWeight: '600', textAlign: 'center', lineHeight: 18 },
  timeGridTextActive: { color: '#FFFFFF' },
  timeGridTextDisabled: { color: '#9CA3AF' },
  noTimesText: { fontSize: 13, color: '#6B7280', fontStyle: 'italic', marginBottom: 16, marginTop: -10 },

  previewCard: {
    backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#4CA771', borderRadius: 12,
    padding: 16, flexDirection: 'row', alignItems: 'center', marginBottom: 16,
  },
  previewIconBox: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: '#DCFCE7',
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  previewTextWrap: { flex: 1 },
  previewTitle: { fontSize: 12, fontWeight: 'bold', color: '#013237', marginBottom: 2 },
  previewSub: { fontSize: 11, color: '#374151', lineHeight: 16 },

  infoNote: {
    backgroundColor: '#FEF9C3', borderRadius: 8, padding: 16, flexDirection: 'row',
    alignItems: 'center', marginBottom: 30,
  },
  infoText: { fontSize: 12, color: '#92400E', marginLeft: 10, fontWeight: '500' },

  bookButton: {
    backgroundColor: '#16A34A', paddingVertical: 16, borderRadius: 12, alignItems: 'center',
    shadowColor: '#16A34A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2,
    shadowRadius: 8, elevation: 4, marginBottom: 40,
  },
  bookButtonDisabled: { backgroundColor: '#9CA3AF', shadowOpacity: 0, elevation: 0 },
  bookButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: 'bold' }
});
