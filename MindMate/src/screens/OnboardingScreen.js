import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, SafeAreaView, Dimensions, FlatList, TouchableOpacity, Image } from 'react-native';
import { COLORS } from '../utils/colors';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Button from '../components/Button';

const { width, height } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    title: 'Welcome to MindMate',
    description: 'Your companion for mental wellness and support.',
    image: require('../../assets/mindmate_brain_mascot.jpg'),
    iconBg: '#FFFFFF'
  },
  {
    id: '2',
    title: 'Your Wellness, Our Priority',
    description: 'Access guidance, resources, and counseling anytime.',
    image: require('../../assets/mindmate_heart_brain_mascot.jpg'),
    iconBg: '#FFFFFF'
  },
  {
    id: '3',
    title: 'Safe & Confidential',
    description: 'Your data and conversations are always private and secure.',
    image: require('../../assets/mindmate_shield_brain_mascot.jpg'),
    iconBg: '#FFFFFF'
  },
  {
    id: '4',
    title: 'Stronger Together',
    description: 'You are not alone. We are here to support you.',
    image: require('../../assets/mindmate_two_brains_mascot.jpg'),
    iconBg: '#FFFFFF'
  },
  {
    id: '5',
    title: 'Get Started',
    description: 'Take the first step toward better mental health.',
    image: require('../../assets/mindmate_ready_brain_mascot.jpg'),
    iconBg: '#FFFFFF'
  }
];

export default function OnboardingScreen({ navigation }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef(null);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems[0]) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({
        index: currentIndex + 1,
        animated: true,
      });
    } else {
      // Last slide, go to login
      navigation.navigate('Login');
    }
  };

  const renderSlide = ({ item }) => {
    return (
      <View style={styles.slide}>
        <View style={[styles.illustrationContainer, { backgroundColor: item.iconBg }]}>
          {item.image ? (
            <Image 
              source={item.image} 
              style={{ width: '80%', height: '80%', resizeMode: 'contain' }} 
            />
          ) : (
            <MaterialCommunityIcons name={item.icon} size={100} color={item.iconColor} />
          )}
        </View>

        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.mainContent}>
        <FlatList
          data={SLIDES}
          renderItem={renderSlide}
          horizontal
          showsHorizontalScrollIndicator={false}
          pagingEnabled
          bounces={false}
          keyExtractor={(item) => item.id}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewConfig}
          ref={flatListRef}
        />
      </View>
      
      <View style={styles.bottomSection}>
        {/* Pagination Dots */}
        <View style={styles.dotContainer}>
          {SLIDES.map((_, index) => (
            <View 
              key={index.toString()} 
              style={[
                styles.dot, 
                currentIndex === index ? styles.dotActive : styles.dotInactive
              ]} 
            />
          ))}
        </View>

        {/* Action Button */}
        <Button 
          title={currentIndex === SLIDES.length - 1 ? "Get Started" : "Next"} 
          onPress={handleNext} 
          style={styles.actionButton}
        />

        {/* Option to skip to login if not on the last page */}
        {currentIndex < SLIDES.length - 1 && (
          <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.skipContainer}>
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#DCFCE7', // Exact Background requested
  },
  mainContent: {
    flex: 3,
  },
  slide: {
    width: width,
    alignItems: 'center',
    padding: 20,
    paddingTop: height * 0.15, // Push content down a bit
  },
  illustrationContainer: {
    width: 240,
    height: 240,
    borderRadius: 120, // Circular background
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
    overflow: 'hidden', // Clips the square image corners so they don't poke out
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#013237', // Text color requested
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#013237',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 24,
    opacity: 0.8,
  },
  bottomSection: {
    flex: 1,
    justifyContent: 'flex-start',
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  dotContainer: {
    flexDirection: 'row',
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  dot: {
    height: 10,
    borderRadius: 5,
    marginHorizontal: 8,
  },
  dotActive: {
    width: 24, // Wider active dot for distinct visualization
    backgroundColor: '#16A34A', // Primary color for active
  },
  dotInactive: {
    width: 10,
    backgroundColor: 'rgba(22, 163, 74, 0.3)', // Muted primary color
  },
  actionButton: {
    width: '100%',
    backgroundColor: '#16A34A',
  },
  skipContainer: {
    marginTop: 20,
    paddingVertical: 10,
  },
  skipText: {
    color: '#16A34A',
    fontWeight: '600',
    fontSize: 16,
  }
});
