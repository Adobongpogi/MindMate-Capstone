import React from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Image } from 'react-native';
import Button from '../components/Button';
import { COLORS } from '../utils/colors';

export default function AppointmentSuccessScreen({ navigation }) {
  const handleAnotherRequest = () => {
    // Navigate back to the book form or reset the stack
    navigation.goBack(); 
  };

  const handleViewAppointment = () => {
    // End flow -> Route to My Appointments list
    navigation.navigate('MyAppointments');
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        
        {/* Success Icon */}
        <View style={styles.successCircle}>
          <Image source={require('../../assets/SageLogo.png')} style={styles.sageLogo} resizeMode="contain" />
        </View>

        {/* Titles */}
        <Text style={styles.title}>Your Request Has{'\n'}Been Created!</Text>
        <Text style={styles.subtitle}>
          Your appointment is confirmed.{'\n'}We'll be here to support you{'\n'}every step of the way.
        </Text>

        {/* Pagination Dots representation per mockup */}
        <View style={styles.dotsContainer}>
          <View style={[styles.dot, { opacity: 0.3 }]} />
          <View style={[styles.dot, { opacity: 0.5 }]} />
          <View style={[styles.dot, { backgroundColor: '#013237' }]} />
        </View>
      </View>

      {/* Action Buttons Pinned to Bottom */}
      <View style={styles.footer}>
        <TouchableOpacity style={styles.primaryButton} onPress={handleAnotherRequest}>
          <Text style={styles.primaryButtonText}>Make Another Request</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.accentButton} onPress={handleViewAppointment}>
          <Text style={styles.accentButtonText}>View Appointment</Text>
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
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
    marginTop: -40, // slight offset upwards
  },
  successCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#16A34A',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 8,
    marginBottom: 40,
  },
  sageLogo: {
    width: 74,
    height: 74,
    borderRadius: 37,
  },
  title: {
    fontSize: 22,
    fontWeight: '900', // Very black font
    textAlign: 'center',
    color: '#013237', // Dark slate text color defined in prompt
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 40,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#013237',
    marginHorizontal: 3,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12, // For react-native 0.71+, applies spacing between flex children
  },
  primaryButton: {
    width: '100%',
    backgroundColor: '#16A34A', // Green Main Theme
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 12,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  accentButton: {
    width: '100%',
    backgroundColor: '#0000FF', // Blue Accent
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#0000FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  accentButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  }
});
