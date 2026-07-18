import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, ScrollView, Alert, Image, TextInput, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import { COLORS } from '../utils/colors';
import { rescheduleAppointment } from '../services/appointmentService';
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

export default function RescheduleScreen({ navigation, route }) {
  const appointment = route.params?.appointment || {};
  const counselorName = appointment?.counselorName || appointment?.counselor || 'Guidance Office';
  const counselorRole = appointment?.counselorSpecialty || appointment?.counselorRole || 'Guidance Counselor';

  const [loading, setLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [selectedReason, setSelectedReason] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [selectedCounselorId, setSelectedCounselorId] = useState(appointment?.counselorId || '');
  const [counselors, setCounselors] = useState([]);
  const [counselorsLoading, setCounselorsLoading] = useState(true);
  const [currentMonthDate, setCurrentMonthDate] = useState(new Date()); 
  const [selectedFullDate, setSelectedFullDate] = useState(null); // YYYY-MM-DD
  const [selectedTime, setSelectedTime] = useState(null);

  const counselorHasBookableSlots = (counselor) =>
    String(counselor?.availability || '').toLowerCase() === 'available'
    && Object.values(counselor?.availabilitySchedule || {}).some((slots) =>
      Array.isArray(slots) && slots.some((slot) => slot?.start && slot?.end)
    );

  const reasons = [
    'Conflict with class schedule',
    'Personal emergency',
    'Not feeling well',
    'Family matter',
    'Internet/technical issues',
    'Appointment no longer needed',
    'Other'
  ];

  useEffect(() => {
    return subscribeCounselors((items) => {
      setCounselors(items);
      setCounselorsLoading(false);
      const bookableItems = items.filter(counselorHasBookableSlots);
      setSelectedCounselorId((current) => (
        bookableItems.some((item) => item.id === current) ? current : bookableItems[0]?.id || ''
      ));
    }, () => setCounselorsLoading(false));
  }, []);

  const bookableCounselors = counselors.filter(counselorHasBookableSlots);
  const selectedCounselor = bookableCounselors.find((item) => item.id === selectedCounselorId) || null;
  const selectedCounselorName = selectedCounselor?.name || counselorName;
  const selectedCounselorRole = selectedCounselor?.specialty || counselorRole;

  const dayKeyForDate = (dateString) => {
    if (!dateString) return '';
    const [y, m, d] = dateString.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    return Number.isNaN(parsed.getTime()) ? '' : dayKeys[parsed.getDay()];
  };

  const formatSlot = (slot) => `${slot.start} - ${slot.end}`;

  const availableTimeSlots = () => {
    if (!selectedFullDate || !selectedCounselor?.availabilitySchedule) return [];
    const dayKey = dayKeyForDate(selectedFullDate);
    return (selectedCounselor.availabilitySchedule?.[dayKey] || [])
      .filter((slot) => slot?.start && slot?.end);
  };

  const generateMonthGrid = () => {
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    
    // First day of the month
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const numDaysInMonth = new Date(year, month + 1, 0).getDate();
    
    let days = [];
    
    for (let i = 0; i < firstDayIndex; i++) {
       days.push({ day: '', type: 'empty', id: `pad_start_${i}` });
    }
    
    const today = new Date();
    today.setHours(0,0,0,0); 
    
    for (let i = 1; i <= numDaysInMonth; i++) {
       const d = new Date(year, month, i);
       d.setHours(0,0,0,0);
       
       const isPast = d < today;
       const dayOfWeek = d.getDay(); 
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
    setSelectedTime(null); 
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

  const isPrevDisabled = () => {
    const today = new Date();
    return new Date(currentMonthDate.getFullYear(), currentMonthDate.getMonth(), 1) <= new Date(today.getFullYear(), today.getMonth(), 1);
  };

  const handleReschedule = async () => {
    if (!selectedReason) {
      Alert.alert('Error', 'Please select a reason for rescheduling.');
      return;
    }
    if (selectedReason === 'Other' && !rescheduleNotes.trim()) {
      Alert.alert('Notes Required', 'Please add notes when selecting Other.');
      return;
    }
    if (!selectedFullDate || !selectedTime) {
      Alert.alert('Incomplete Selection', 'Please select a new date and time.');
      return;
    }
    if (bookableCounselors.length === 0 || !selectedCounselor?.id) {
      Alert.alert('No Available Counselors', 'No counselor is currently available for rescheduling.');
      return;
    }

    setLoading(true);
    try {
      const [y, m, d] = selectedFullDate.split('-').map(Number);
      const dObj = new Date(y, m - 1, d);
      const formattedDate = `${monthNames[dObj.getMonth()].substring(0,3)} ${dObj.getDate()}, ${dObj.getFullYear()}`;

      if (appointment?.id) {
        await rescheduleAppointment(appointment, {
          reason: selectedReason,
          notes: rescheduleNotes.trim(),
          newDate: formattedDate,
          newTime: selectedTime,
          counselorId: selectedCounselor?.id || appointment.counselorId || '',
          counselorName: selectedCounselorName,
          counselorEmail: selectedCounselor?.email || appointment.counselorEmail || '',
          counselorSpecialty: selectedCounselorRole,
          counselorRole: selectedCounselorRole,
          rescheduledBy: appointment.studentId || appointment.userId || 'student',
        });
      }
      setIsSuccess(true);
    } catch (error) {
      Alert.alert('Error', 'Failed to reschedule. Please try again.');
    }
    setLoading(false);
  };

  if (isSuccess) {
    return (
      <SafeAreaView style={styles.successContainer}>
        <ScrollView contentContainerStyle={styles.successScroll} showsVerticalScrollIndicator={false}>
          
          <View style={styles.successHeaderRow}>
            <MaterialCommunityIcons name="check-circle" size={24} color="#16A34A" />
            <Text style={styles.successHeaderTitle}>Reschedule Request Sent</Text>
          </View>

          <View style={styles.largeIconWrapper}>
            <View style={styles.largeGreenCircle}>
              <MaterialCommunityIcons name="check" size={48} color="#FFFFFF" />
            </View>
          </View>

          <Text style={styles.successMainTitle}>Your reschedule request has been{'\n'}submitted!</Text>
          <Text style={styles.successSubtitle}>Your original schedule remains active until the guidance office approves the new schedule.</Text>

          <View style={styles.successApptCard}>
             <View style={styles.cardHeaderLeft}>
                <Image 
                  source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }} 
                  style={styles.avatar} 
                />
                <View>
                  <Text style={styles.drName}>{selectedCounselorName}</Text>
                  <Text style={styles.typeText}>{selectedCounselorRole}</Text>
                </View>
              </View>

              <View style={styles.dateTimeContainer}>
                <View style={[styles.dateTimeBox, { marginBottom: 8 }]}>
                  <MaterialCommunityIcons name="calendar-month" size={16} color="#9CA3AF" />
                  <Text style={styles.dateTimeText}>
                     {(() => {
                        if (!selectedFullDate) return "No Date";
                        const [y, m, d] = selectedFullDate.split('-').map(Number);
                        const dObj = new Date(y, m - 1, d);
                        return `${monthNames[dObj.getMonth()].substring(0,3)} ${dObj.getDate()}, ${dObj.getFullYear()} â€“ ${selectedTime}`;
                     })()}
                  </Text>
                </View>
                <View style={styles.dateTimeBox}>
                  <MaterialCommunityIcons name="video" size={16} color="#9CA3AF" />
                  <Text style={styles.dateTimeText}>
                    {appointment.sessionType === 'video' ? 'Video Call Session' : 'Phone Call Session'}
                  </Text>
                </View>
              </View>
          </View>

          <TouchableOpacity 
            style={styles.confirmBtn}
            onPress={() => navigation.navigate('MyAppointments')}
          >
            <Text style={styles.confirmBtnText}>Go to My Appointments</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.contactBtn}
            onPress={() => {
              let dateStr = "an upcoming date";
              if (selectedFullDate) {
                const [y, m, d] = selectedFullDate.split('-').map(Number);
                const dObj = new Date(y, m - 1, d);
                dateStr = `${monthNames[dObj.getMonth()].substring(0,3)} ${dObj.getDate()}, ${dObj.getFullYear()}`;
              }
              const msg = `Hello! I requested to reschedule my session to ${dateStr} at ${selectedTime}. I have a few questions regarding my appointment.`;
              navigation.navigate('Root', { 
                screen: 'Chatbot', 
                params: { initialMessage: msg, isUserMessage: true } 
              });
            }}
          >
            <Text style={styles.contactBtnText}>Contact Counselor</Text>
          </TouchableOpacity>

        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#013237" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Reschedule Session</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        
        {/* Current Appointment Card */}
        <View style={styles.currentApptCard}>
          <View style={styles.cardHeaderLeft}>
            <Image 
              source={{ uri: 'https://randomuser.me/api/portraits/men/32.jpg' }} 
              style={styles.avatar} 
            />
            <View>
              <Text style={styles.drName}>{counselorName}</Text>
              <Text style={styles.typeText}>{counselorRole}</Text>
            </View>
          </View>

          <View style={styles.dateTimeContainer}>
            <View style={[styles.dateTimeBox, { marginBottom: 8 }]}>
              <MaterialCommunityIcons name="calendar-month" size={16} color="#9CA3AF" />
              <Text style={styles.dateTimeText}>{appointment.date || 'Unknown Date'} â€“ {appointment.time || 'Unknown Time'}</Text>
            </View>
            <View style={styles.dateTimeBox}>
              <MaterialCommunityIcons name="video" size={16} color="#9CA3AF" />
              <Text style={styles.dateTimeText}>{appointment.sessionType === 'video' ? 'Video Call Session' : 'Phone Call Session'}</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Why are you rescheduling this session?</Text>
        <View style={styles.pickerCard}>
          <Picker
            selectedValue={selectedReason}
            onValueChange={setSelectedReason}
            style={styles.picker}
          >
            <Picker.Item label="Select a reason" value="" />
            {reasons.map((reason) => (
              <Picker.Item key={reason} label={reason} value={reason} />
            ))}
          </Picker>
        </View>

        <Text style={styles.sectionTitle}>Additional Notes {selectedReason === 'Other' ? '(required)' : '(optional)'}</Text>
        <TextInput
          style={styles.notesInput}
          placeholder="Share helpful context for the guidance office..."
          placeholderTextColor="#9CA3AF"
          value={rescheduleNotes}
          onChangeText={setRescheduleNotes}
          multiline
          textAlignVertical="top"
        />

        <Text style={styles.sectionTitle}>Select New Date</Text>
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
                ]}>
                  {time}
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

        <Text style={styles.sectionTitle}>Counselor</Text>
        <View style={styles.pickerCard}>
          {counselorsLoading ? (
            <View style={styles.loadingPickerRow}>
              <ActivityIndicator size="small" color="#16A34A" />
              <Text style={styles.loadingPickerText}>Loading counselors...</Text>
            </View>
          ) : (
            <Picker
              selectedValue={selectedCounselorId}
              onValueChange={(value) => {
                setSelectedCounselorId(value);
                setSelectedTime(null);
              }}
              style={styles.picker}
            >
              {bookableCounselors.length === 0 && (
                <Picker.Item label="No available counselors" value="" />
              )}
              {bookableCounselors.map((counselor) => (
                <Picker.Item
                  key={counselor.id}
                  label={`${counselor.name}${counselor.specialty ? ` - ${counselor.specialty}` : ''}`}
                  value={counselor.id}
                />
              ))}
            </Picker>
          )}
        </View>

        <View style={styles.footerSpacing}>
          <TouchableOpacity 
            style={styles.confirmBtn}
            onPress={handleReschedule}
            disabled={loading}
          >
             {loading ? (
               <Text style={styles.confirmBtnText}>Submitting...</Text>
             ) : (
               <Text style={styles.confirmBtnText}>Submit Reschedule Request</Text>
             )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.contactBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.contactBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: '#F3F4F6', // Aligning to calm light gray canvas seen in screenshot
  },
  successContainer: {
    flex: 1, 
    backgroundColor: '#FFFFFF', // Clean white
  },
  header: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    paddingHorizontal: 20, 
    paddingVertical: 15,
    backgroundColor: '#FFFFFF'
  },
  headerTitle: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#013237' 
  },
  scroll: { 
    paddingHorizontal: 20,
    paddingTop: 20,
    backgroundColor: '#FFFFFF', // Make content scroll within white bounds over gray? Actually, setting card background to white is standard
  },
  
  // Reusable Card Structures
  currentApptCard: { 
    backgroundColor: '#FAFAFA', 
    marginBottom: 24, 
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F3F4F6'
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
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
  dateTimeContainer: { 
    paddingLeft: 4,
  },
  dateTimeBox: { 
    flexDirection: 'row', 
    alignItems: 'center', 
  },
  dateTimeText: { 
    marginLeft: 8, 
    color: '#374151', 
    fontSize: 12,
    fontWeight: '500'
  },

  sectionTitle: { 
    fontSize: 14, 
    fontWeight: 'bold', 
    color: '#013237', 
    marginBottom: 16,
    lineHeight: 20,
  },
  
  reasonRow: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#FAFAFA', 
    padding: 16, 
    borderRadius: 8, 
    marginBottom: 8, 
  },
  reasonRowActive: { 
    backgroundColor: '#FAFAFA' 
  },
  reasonText: { fontSize: 13, color: '#374151', marginLeft: 12 },
  reasonTextActive: { color: '#013237', fontWeight: '500' },
  pickerCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 18,
    overflow: 'hidden',
  },
  picker: {
    color: '#013237',
  },
  loadingPickerRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  loadingPickerText: {
    marginLeft: 10,
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '600',
  },
  notesInput: {
    minHeight: 110,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    fontSize: 13,
    color: '#013237',
    marginBottom: 22,
  },
  
  // Live Calendar Layout
  calendarCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: '#F3F4F6' },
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

  // Live Time Grid
  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginBottom: 24, rowGap: 12 },
  timeGridChip: {
    width: '31%', backgroundColor: '#FFFFFF', paddingVertical: 12, borderRadius: 8,
    borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center',
  },
  timeGridChipActive: { backgroundColor: '#16A34A', borderColor: '#16A34A' },
  timeGridChipDisabled: { backgroundColor: '#E5E7EB', borderColor: '#E5E7EB' },
  timeGridEmpty: { width: '31%', height: 0 },
  timeGridText: { fontSize: 13, color: '#374151', fontWeight: '600' },
  timeGridTextActive: { color: '#FFFFFF' },
  timeGridTextDisabled: { color: '#9CA3AF' },
  noTimesText: { fontSize: 13, color: '#6B7280', fontStyle: 'italic', marginBottom: 16, marginTop: -10 },
  
  footerSpacing: {
    paddingBottom: 40,
  },
  confirmBtn: { 
    width: '100%',
    backgroundColor: '#16A34A', // Strict Green Primary Action
    paddingVertical: 16,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  contactBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  contactBtnText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '600',
  },

  // Success Overlay Styles
  successScroll: {
    paddingHorizontal: 20,
    paddingTop: 60,
    alignItems: 'center',
  },
  successHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginBottom: 60,
  },
  successHeaderTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#013237',
    marginLeft: 8,
  },
  largeIconWrapper: {
    marginBottom: 30,
  },
  largeGreenCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#4ADE80', // Beautiful calm green from screenshot 2
    justifyContent: 'center',
    alignItems: 'center',
  },
  successMainTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#013237',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 26,
  },
  successSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 30,
  },
  successApptCard: {
    width: '100%',
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    padding: 20,
    marginBottom: 40,
  }
});


