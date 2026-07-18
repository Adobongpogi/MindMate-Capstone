import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, StatusBar, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { subscribePublishedAssessments } from '../services/selfAssessmentService';

const CARD_ACCENT_COLORS = ['#16A34A', '#8B5CF6', '#3B82F6', '#06B6D4', '#EF4444'];

export default function SelfAssessmentScreen({ navigation }) {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const unsub = subscribePublishedAssessments((items) => {
      setAssessments(items);
      setLoading(false);
      setError('');
    }, (err) => {
      setLoading(false);
      setError(err?.message || 'Unable to load assessments.');
    });
    return unsub;
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Self Assessment</Text>
          <Text style={styles.headerSub}>A confidential check-in for your wellbeing</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Intro banner */}
        <View style={styles.introBanner}>
          <MaterialCommunityIcons name="shield-check-outline" size={20} color={COLORS.primary} />
          <Text style={styles.introText}>
            Your responses are private and used only to support your wellbeing.
          </Text>
        </View>

        <Text style={styles.sectionLabel}>Choose a Check-in</Text>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.stateText}>Loading assessments...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <MaterialCommunityIcons name="alert-circle-outline" size={24} color="#EF4444" />
            <Text style={styles.stateText}>{error}</Text>
          </View>
        ) : assessments.length === 0 ? (
          <View style={styles.stateBox}>
            <MaterialCommunityIcons name="clipboard-text-outline" size={24} color="#94A3B8" />
            <Text style={styles.stateText}>No published assessments are available.</Text>
          </View>
        ) : assessments.map((assessment, index) => (
            <AssessmentCard
              key={assessment.id}
              assessment={assessment}
              accentColor={assessment.color || CARD_ACCENT_COLORS[index % CARD_ACCENT_COLORS.length]}
              onStart={() =>
                navigation.navigate('AssessmentQuestion', {
                  assessmentType: assessment.assessmentType || assessment.id,
                })
              }
            />
          ))}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function AssessmentCard({ assessment, accentColor, onStart }) {
  return (
    <View style={[styles.card, { borderLeftColor: accentColor, borderLeftWidth: 4 }]}>
      <View style={styles.cardTop}>
        {/* Icon box */}
        <View style={[styles.iconBox, { backgroundColor: accentColor + '18' }]}>
          <MaterialCommunityIcons name={assessment.icon} size={26} color={accentColor} />
        </View>

        {/* Text */}
        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle}>{assessment.title}</Text>
          <Text style={styles.cardSubtitle}>{assessment.subtitle}</Text>

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <MaterialCommunityIcons name="help-circle-outline" size={12} color="#64748B" />
              <Text style={styles.metaText}>{assessment.questions.length} questions</Text>
            </View>
            <View style={styles.metaChip}>
              <MaterialCommunityIcons name="clock-outline" size={12} color="#64748B" />
              <Text style={styles.metaText}>{assessment.duration}</Text>
            </View>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.startBtn, { backgroundColor: accentColor }]}
        onPress={onStart}
        activeOpacity={0.85}
      >
        <Text style={styles.startBtnText}>Start Check-in</Text>
        <MaterialCommunityIcons name="arrow-right" size={16} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  headerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginTop: 2,
  },
  scroll: {
    padding: 16,
    paddingTop: 20,
  },
  introBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    gap: 8,
  },
  introText: {
    flex: 1,
    fontSize: 12,
    color: '#166534',
    lineHeight: 18,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 12,
    marginLeft: 2,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 3,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 8,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  stateBox: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
    gap: 8,
  },
  stateText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
    textAlign: 'center',
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    paddingVertical: 12,
    gap: 6,
  },
  startBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
