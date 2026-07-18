import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, StyleSheet, SafeAreaView, ScrollView,
  TouchableOpacity, StatusBar, Alert, ActivityIndicator,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../utils/colors';
import { useAuth } from '../context/AuthContext';
import { getUserProfile } from '../services/userService';
import { saveAssessment, subscribePublishedAssessment } from '../services/selfAssessmentService';
import { ANSWER_OPTIONS } from '../data/assessmentData';

export default function AssessmentQuestionScreen({ route, navigation }) {
  const { assessmentType } = route.params;
  const { user } = useAuth();

  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading]         = useState(true);
  const [loadError, setLoadError]     = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers]           = useState({});
  const [submitting, setSubmitting]     = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    const unsub = subscribePublishedAssessment(assessmentType, (item) => {
      setAssessment(item);
      setCurrentIndex(0);
      setAnswers({});
      setLoading(false);
      setLoadError('');
    }, (err) => {
      setLoading(false);
      setLoadError(err?.message || 'Unable to load assessment.');
    });
    return unsub;
  }, [assessmentType]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerState}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.centerStateText}>Loading assessment...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!assessment) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerState}>
          <Text style={styles.centerStateText}>{loadError || 'Assessment not found.'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const questions    = assessment.questions;
  const totalQ       = questions.length;
  const currentQ     = questions[currentIndex];
  const progressPct  = ((currentIndex) / totalQ) * 100;
  const isLastQ      = currentIndex === totalQ - 1;
  const selectedScore = answers[currentQ.id];
  const currentOptions = buildQuestionOptions(currentQ);

  function handleSelectOption(score) {
    setAnswers(prev => ({ ...prev, [currentQ.id]: score }));
  }

  function handleNext() {
    if (selectedScore === undefined) {
      Alert.alert('Please select an answer', 'Choose one of the options before continuing.');
      return;
    }
    if (isLastQ) {
      handleSubmit();
    } else {
      setCurrentIndex(i => i + 1);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }

  function handleBack() {
    if (currentIndex === 0) {
      navigation.goBack();
    } else {
      setCurrentIndex(i => i - 1);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }

  async function handleSubmit() {
    if (selectedScore === undefined) {
      Alert.alert('Please select an answer', 'Choose one of the options before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const finalAnswers = { ...answers, [currentQ.id]: selectedScore };
      const maxScore     = questions.reduce((sum, q) => {
        const values = buildQuestionOptions(q).map(o => o.score);
        return sum + Math.max(...values, 0);
      }, 0);
      const totalScore   = Object.values(finalAnswers).reduce((s, v) => s + v, 0);
      const percentage   = (totalScore / maxScore) * 100;

      const level           = getResultLevelFromAssessment(assessment, percentage);
      const recommendations = getRecommendationsFromAssessment(assessment, percentage);

      let studentName = null;
      let studentId   = null;
      try {
        const profile = await getUserProfile(user?.uid);
        studentName   = profile?.name || null;
        studentId     = profile?.studentId || null;
      } catch {}

      const answerList = questions.map(q => ({
        questionId: q.id,
        question:   q.text,
        answer:     buildQuestionOptions(q).find(o => o.score === finalAnswers[q.id])?.label || null,
        score:      finalAnswers[q.id] ?? 0,
      }));

      await saveAssessment({
        userId:          user?.uid,
        studentId,
        studentName,
        assessmentType,
        assessmentTitle: assessment.title,
        totalScore,
        maxScore,
        percentage,
        riskLabel:       level?.label || 'Unknown',
        answers:         answerList,
        recommendations,
      });

      navigation.replace('AssessmentResult', {
        assessmentType,
        totalScore,
        maxScore,
        percentage: Math.round(percentage),
        level,
        recommendations,
      });
    } catch (err) {
      console.error('Assessment submit error:', err);
      Alert.alert('Error', 'Failed to save your assessment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.headerBtn}>
          <MaterialCommunityIcons name="arrow-left" size={22} color="#fff" />
          <Text style={styles.headerBtnText}>{currentIndex === 0 ? 'Exit' : 'Back'}</Text>
        </TouchableOpacity>

        <View style={styles.headerCenter}>
          <MaterialCommunityIcons name={assessment.icon} size={16} color="rgba(255,255,255,0.9)" />
          <Text style={styles.headerAssessmentName}>{assessment.title}</Text>
        </View>

        <Text style={styles.headerProgress}>
          {currentIndex + 1} / {totalQ}
        </Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressBarBg}>
        <View style={[styles.progressBarFill, { width: `${progressPct + (100 / totalQ)}%` }]} />
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Time period label */}
        <Text style={styles.timePeriod}>In the past 2 weeks</Text>

        {/* Question */}
        <Text style={styles.questionText}>{currentQ.text}</Text>

        {/* Answer options */}
        <View style={styles.optionsContainer}>
          {currentOptions.map((opt) => {
            const isSelected = selectedScore === opt.score;
            return (
              <TouchableOpacity
                key={`${opt.label}-${opt.score}`}
                style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                onPress={() => handleSelectOption(opt.score)}
                activeOpacity={0.75}
              >
                <Text style={styles.optionEmoji}>{opt.emoji}</Text>
                <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                  {opt.label}
                </Text>
                <View style={[styles.optionRadio, isSelected && styles.optionRadioSelected]}>
                  {isSelected && <View style={styles.optionRadioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Skip notice */}
        <Text style={styles.skipNote}>Please answer all questions for an accurate result.</Text>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Navigation buttons */}
      <View style={styles.navRow}>
        {currentIndex > 0 ? (
          <TouchableOpacity style={styles.navBackBtn} onPress={handleBack}>
            <MaterialCommunityIcons name="arrow-left" size={18} color="#64748B" />
            <Text style={styles.navBackText}>Previous</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.navBackBtn} />
        )}

        <TouchableOpacity
          style={[styles.navNextBtn, selectedScore === undefined && styles.navNextBtnDisabled]}
          onPress={handleNext}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <>
              <Text style={styles.navNextText}>{isLastQ ? 'Submit' : 'Next'}</Text>
              <MaterialCommunityIcons
                name={isLastQ ? 'check' : 'arrow-right'}
                size={18}
                color="#fff"
              />
            </>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function buildQuestionOptions(question) {
  const labels = Array.isArray(question?.options) && question.options.length
    ? question.options
    : ANSWER_OPTIONS.map(option => option.label);
  const scores = Array.isArray(question?.scoreValues) && question.scoreValues.length
    ? question.scoreValues
    : ANSWER_OPTIONS.map(option => option.score);
  return labels.map((label, index) => ({
    label,
    score: Number(scores[index] ?? index) || 0,
    emoji: ANSWER_OPTIONS[index]?.emoji || '',
  }));
}

function getResultLevelFromAssessment(assessment, percentage) {
  const levels = assessment?.levels || [];
  return levels.find(l => percentage >= Number(l.min || 0) && percentage <= Number(l.max ?? 100))
    || levels[0]
    || { label: 'Unknown', color: COLORS.primary, description: '' };
}

function getRecommendationsFromAssessment(assessment, percentage) {
  const recommendations = assessment?.recommendations || {};
  if (Array.isArray(recommendations)) return recommendations;
  if (percentage <= 25) return recommendations.low || [];
  if (percentage <= 50) return recommendations.mild || [];
  if (percentage <= 75) return recommendations.moderate || [];
  return recommendations.high || [];
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  centerStateText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  headerAssessmentName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  headerProgress: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
    minWidth: 40,
    textAlign: 'right',
  },
  progressBarBg: {
    height: 4,
    backgroundColor: 'rgba(22,163,74,0.2)',
  },
  progressBarFill: {
    height: 4,
    backgroundColor: COLORS.primary,
    maxWidth: '100%',
  },
  scroll: {
    padding: 20,
    paddingTop: 28,
  },
  timePeriod: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 12,
  },
  questionText: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E293B',
    lineHeight: 32,
    marginBottom: 28,
  },
  optionsContainer: {
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
    gap: 12,
  },
  optionRowSelected: {
    borderColor: COLORS.primary,
    backgroundColor: '#F0FDF4',
  },
  optionEmoji: {
    fontSize: 22,
  },
  optionLabel: {
    flex: 1,
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  optionLabelSelected: {
    color: '#166534',
    fontWeight: '700',
  },
  optionRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRadioSelected: {
    borderColor: COLORS.primary,
  },
  optionRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  skipNote: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 20,
    fontStyle: 'italic',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    backgroundColor: '#fff',
  },
  navBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
    minWidth: 100,
  },
  navBackText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
  },
  navNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 14,
    gap: 6,
    minWidth: 120,
  },
  navNextBtnDisabled: {
    backgroundColor: '#A7F3D0',
  },
  navNextText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
});
