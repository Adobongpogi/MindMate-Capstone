import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Image, Dimensions, ActivityIndicator } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Video, ResizeMode, Audio } from 'expo-av';
import { completeAppointmentSession } from '../services/appointmentService';

const { width, height } = Dimensions.get('window');

export default function SessionScreen({ navigation, route }) {
  const appointment = route.params?.appointment;
  
  const counselorName = appointment?.counselorName || appointment?.counselor || 'Guidance Office';
  const counselorRole = appointment?.counselorSpecialty || appointment?.counselorRole || 'Guidance Counselor';

  const [permission, requestPermission] = useCameraPermissions();
  const [hasConnected, setHasConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const videoRef = useRef(null);

  useEffect(() => {
    Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      staysActiveInBackground: false,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
  }, []);

  useEffect(() => {
    if (!permission?.granted) {
      requestPermission();
    }
    
    // Simulate real WebRTC connection delay
    const timer = setTimeout(() => {
      setHasConnected(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, [permission]);

  const endSession = async () => {
    setHasConnected(false); // Clean teardown
    if (appointment?.id) {
      await completeAppointmentSession(appointment).catch(() => {});
    }
    navigation.navigate('AfterSession', { appointment: { ...appointment, status: 'Completed' } });
  };

  return (
    <SafeAreaView style={styles.container}>
      
      {/* Background Main Video Feed */}
      {hasConnected ? (
        <Video
          ref={videoRef}
          style={styles.mainVideo}
          source={require('../../assets/videos/counselor.mp4')}
          useNativeControls={false}
          resizeMode={ResizeMode.COVER}
          isLooping
          shouldPlay
          isMuted={false}
          volume={1.0}
        />
      ) : (
        <View style={styles.connectingWrapper}>
          <ActivityIndicator size="large" color="#16A34A" />
          <Text style={styles.connectingText}>Connecting to counselor...</Text>
        </View>
      )}
      
      {/* Dim Overlay for readability */}
      <View style={styles.overlayTracker} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Live Session</Text>
        <TouchableOpacity onPress={endSession}>
          <Text style={styles.leaveText}>Leave</Text>
        </TouchableOpacity>
      </View>

      {/* Counselor Info Tag */}
      <View style={styles.counselorTag}>
        <Text style={styles.counselorName}>{counselorName}</Text>
        <Text style={styles.counselorRole}>{counselorRole}</Text>
        <Text style={styles.sessionType}>{appointment?.meetingRoomId || appointment?.meetingProvider || 'Video Call Session'}</Text>
      </View>

      {/* Self View Floating Camera */}
      {hasConnected && (
        <View style={styles.selfViewWrapper}>
          {isCameraOn && permission?.granted ? (
            <CameraView 
              style={styles.selfVideo} 
              facing="front" 
            />
          ) : (
            <View style={styles.cameraOffOverlay}>
               <MaterialCommunityIcons name="video-off" size={32} color="#9CA3AF" />
            </View>
          )}
        </View>
      )}

      {/* Bottom Controls Bar */}
      <View style={styles.controlsBar}>
        
        <TouchableOpacity 
          style={[styles.controlCircle, isMuted && { backgroundColor: '#4B5563' }]} 
          onPress={() => setIsMuted(!isMuted)}
        >
          <MaterialCommunityIcons name={isMuted ? "microphone-off" : "microphone"} size={24} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={[styles.controlCircle, !isCameraOn && { backgroundColor: '#4B5563' }]} 
          onPress={() => setIsCameraOn(!isCameraOn)}
        >
          <MaterialCommunityIcons name={!isCameraOn ? "video-off" : "video"} size={24} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.controlCircle, { backgroundColor: '#EF4444', width: 64, height: 64, borderRadius: 32 }]} onPress={endSession}>
          <MaterialCommunityIcons name="phone-hangup" size={32} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlCircle}>
          <MaterialCommunityIcons name="message-processing" size={24} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.controlCircle}>
          <MaterialCommunityIcons name="export-variant" size={24} color="#FFF" />
        </TouchableOpacity>

      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  mainVideo: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  overlayTracker: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 15,
    paddingBottom: 15,
    backgroundColor: 'rgba(0,0,0,0.4)',
    zIndex: 10,
  },
  iconBtn: {
    padding: 4,
  },
  headerTitle: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  leaveText: {
    color: '#EF4444',
    fontWeight: 'bold',
    fontSize: 14,
  },
  counselorTag: {
    position: 'absolute',
    top: 90,
    left: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    padding: 12,
    borderRadius: 8,
  },
  counselorName: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  counselorRole: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  sessionType: {
    color: '#22C55E', // Green
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 4,
  },
  connectingWrapper: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  connectingText: {
    color: '#FFF',
    fontSize: 16,
    marginTop: 16,
    fontWeight: '500',
  },
  cameraOffOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#1F2937',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selfViewWrapper: {
    position: 'absolute',
    bottom: 110,
    right: 20,
    width: 100,
    height: 140,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFF',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 10,
  },
  selfVideo: {
    width: '100%',
    height: '100%',
  },
  controlsBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#000000', // Solid black base
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 15,
    paddingBottom: 30, // iPhone notch padding
    gap: 16, // spaced out slightly
  },
  controlCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#374151', // Dark grey bg
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
  }
});
