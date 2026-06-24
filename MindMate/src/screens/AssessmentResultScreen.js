import React from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, StatusBar,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { ASSESSMENTS } from '../data/assessmentData';

const METER_SEGMENTS = [
  { color: '#16A34A', label: 'Calm' },
  { color: '#86EFAC', label: '' },
  { color: '#EAB308', label: 'Mild' },
  { color: '#F97316', label: 'Moderate' },
  { color: '#EF4444', label: 'High' },
];

export default function AssessmentResultScreen({ route, navigation }) {
  const { assessmentType, percentage, level, recommendations } = route.params;
  const assessment = ASSESSMENTS[assessmentType];

  if (!assessment || !level) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Result data unavailable.</Text>
      </SafeAreaView>
    );
  }

  const pct = Math.min(Math.max(percentage, 0), 100);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.navigate('Root')}
          style={styles.headerBtn}
        >
          <MaterialCommunityIcons name="home-outline" size={20} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Your Results</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* Mascot / thank you card */}
        <View style={styles.thankYouCard}>
          <View style={styles.mascotCircle}>
            <MaterialCommunityIcons name="emoticon-happy" size={44} color={COLORS.primary} />
          </View>
          <Text style={styles.thankYouTitle}>Thank you for sharing</Text>
          <Text style={styles.thankYouSub}>Your {assessment.title.toLowerCase()} reflection</Text>
        </View>

        {/* Score card */}
        <View style={styles.scoreCard}>
          <View style={styles.scoreTopRow}>
            <Text style={[styles.riskLabel, { color: level.color }]}>{level.label}</Text>
            <Text style={[styles.pctText, { color: level.color }]}>{pct}%</Text>
          </View>

          {/* Wellness meter */}
          <WellnessMeter percentage={pct} levelColor={level.color} />

          {/* Meter axis labels */}
          <View style={styles.meterLabels}>
            {METER_SEGMENTS.map((seg, i) =>
              seg.label ? (
                <Text
                  key={i}
                  style={[styles.meterLabel, { color: seg.color }]}
                >
                  {seg.label}
                </Text>
              ) : (
                <View key={i} style={{ flex: 1 }} />
              )
            )}
          </View>

          {/* Description */}
          <Text style={styles.description}>{level.description}</Text>
        </View>

        {/* Recommendations */}
        {recommendations?.length > 0 && (
          <View style={styles.recommendCard}>
            <View style={styles.recommendHeader}>
              <MaterialCommunityIcons name="lightbulb-outline" size={18} color="#F59E0B" />
              <Text style={styles.recommendTitle}>WHAT MIGHT HELP</Text>
            </View>
            {recommendations.map((rec, i) => (
              <View key={i} style={styles.recommendRow}>
                <Text style={styles.recommendBullet}>·</Text>
                <Text style={styles.recommendText}>{rec}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Action buttons */}
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() =>
            navigation.navigate('Root', {
              screen: 'Chatbot',
              params: {
                initialMessage: `I just completed a ${assessment.title} and my result was "${level.label}" (${pct}%). Can you help me understand and cope with this?`,
                isUserMessage: true,
                autoReply: `I can see you completed a ${assessment.title}. Your result of "${level.label}" at ${pct}% tells me something important. Let's talk through what you can do to take care of yourself. How are you feeling right now?`,
              },
            })
          }
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="message-text-outline" size={18} color="#fff" />
          <Text style={styles.primaryBtnText}>Talk to Sage</Text>
        </TouchableOpacity>

        <View style={styles.secondaryRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() =>
              navigation.navigate('AssessmentQuestion', {
                assessmentType,
              })
            }
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="refresh" size={15} color="#374151" />
            <Text style={styles.secondaryBtnText}>Retake</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('SelfAssessment')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="view-grid-outline" size={15} color="#374151" />
            <Text style={styles.secondaryBtnText}>Other Check-ins</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => navigation.navigate('Root')}
            activeOpacity={0.8}
          >
            <MaterialCommunityIcons name="home-outline" size={15} color="#374151" />
            <Text style={styles.secondaryBtnText}>Home</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

function WellnessMeter({ percentage, levelColor }) {
  const clampedPct = Math.min(Math.max(percentage, 0), 100);
  const METER_WIDTH_APPROX = 280;

  return (
    <View style={meterStyles.wrapper}>
      {/* Segmented bar */}
      <View style={meterStyles.bar}>
        {METER_SEGMENTS.map((seg, i) => (
          <View
            key={i}
            style={[
              meterStyles.segment,
              { backgroundColor: seg.color },
              i === 0 && meterStyles.segFirst,
              i === METER_SEGMENTS.length - 1 && meterStyles.segLast,
            ]}
          />
        ))}
      </View>

      {/* Marker dot positioned by percentage */}
      <View
        style={[
          meterStyles.markerContainer,
          { paddingLeft: `${clampedPct}%`, marginLeft: -10 },
        ]}
      >
        <View style={[meterStyles.markerOuter, { borderColor: levelColor }]}>
          <View style={[meterStyles.markerInner, { backgroundColor: levelColor }]} />
        </View>
      </View>
    </View>
  );
}

const meterStyles = StyleSheet.create({
  wrapper: {
    marginVertical: 14,
  },
  bar: {
    flexDirection: 'row',
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
  },
  segFirst: {
    borderTopLeftRadius: 5,
    borderBottomLeftRadius: 5,
  },
  segLast: {
    borderTopRightRadius: 5,
    borderBottomRightRadius: 5,
  },
  markerContainer: {
    marginTop: -16,
    flexDirection: 'row',
  },
  markerOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2.5,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6',
  },
  errorText: {
    textAlign: 'center',
    marginTop: 60,
    color: '#94A3B8',
    fontSize: 15,
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  scroll: {
    padding: 16,
    paddingTop: 20,
  },
  thankYouCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  mascotCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    borderWidth: 2,
    borderColor: '#BBF7D0',
  },
  thankYouTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 4,
  },
  thankYouSub: {
    fontSize: 13,
    color: '#64748B',
  },
  scoreCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  scoreTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  riskLabel: {
    fontSize: 18,
    fontWeight: '800',
  },
  pctText: {
    fontSize: 18,
    fontWeight: '800',
  },
  meterLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  meterLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  description: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 20,
    marginTop: 14,
  },
  recommendCard: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  recommendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  recommendTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
    letterSpacing: 0.8,
  },
  recommendRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 8,
  },
  recommendBullet: {
    fontSize: 18,
    color: COLORS.primary,
    lineHeight: 20,
  },
  recommendText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 20,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E293B',
    borderRadius: 16,
    paddingVertical: 16,
    gap: 8,
    marginBottom: 12,
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 12,
    gap: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
});
