export const ANSWER_OPTIONS = [
  { label: 'Not at all',      emoji: '😊', score: 0 },
  { label: 'Sometimes',       emoji: '🙂', score: 1 },
  { label: 'Often',           emoji: '😟', score: 2 },
  { label: 'Almost Every Day',emoji: '😞', score: 3 },
];

export const ASSESSMENTS = {
  wellness: {
    id: 'wellness',
    title: 'Wellness Check-in',
    subtitle: 'Quick overall wellbeing reflection.',
    icon: 'heart-pulse',
    color: '#16A34A',
    duration: '~3 min',
    questions: [
      { id: 1, text: 'Have you been feeling emotionally drained or mentally exhausted?' },
      { id: 2, text: 'Have you been finding it difficult to stay positive throughout the day?' },
      { id: 3, text: 'Have you felt unsupported or disconnected from people around you?' },
      { id: 4, text: 'Have you been neglecting your physical health, such as eating or exercise?' },
      { id: 5, text: 'Have you felt overwhelmed by your daily responsibilities and tasks?' },
      { id: 6, text: 'Have you been struggling to find purpose or satisfaction in your daily activities?' },
    ],
    levels: [
      { min: 0,  max: 25,  label: 'Healthy Wellness', color: '#16A34A', description: 'Your overall wellness is in great shape. Keep nurturing your healthy habits and continue prioritizing self-care and balance.' },
      { min: 26, max: 50,  label: 'Mild Concern',     color: '#EAB308', description: 'Some areas of your wellbeing may need attention. Small adjustments in routine and self-care can make a meaningful difference.' },
      { min: 51, max: 75,  label: 'Moderate Concern', color: '#F97316', description: 'Your wellness reflects moderate challenges. Consider reaching out for support and focusing on restorative habits each day.' },
      { min: 76, max: 100, label: 'High Concern',     color: '#EF4444', description: 'Your wellness needs significant attention. Connecting with a counselor or support resource soon is strongly encouraged.' },
    ],
    recommendations: {
      low:      ['Maintain your healthy habits',          'Continue regular self-care practices',    'Practice mindfulness daily'],
      mild:     ['Schedule a daily check-in with yourself','Reach out to a trusted friend or family', 'Try a 10-minute relaxation routine'],
      moderate: ['Consider speaking with a counselor',    'Prioritize rest and recovery',            'Reduce non-essential commitments'],
      high:     ['Speak with a counselor or professional','Take immediate steps to reduce stress',   'Talk to Sage for guidance and support'],
    },
  },

  mood: {
    id: 'mood',
    title: 'Mood Check-in',
    subtitle: 'Monitor emotional wellbeing and mood patterns.',
    icon: 'emoticon-happy-outline',
    color: '#8B5CF6',
    duration: '~4 min',
    questions: [
      { id: 1, text: 'Have you felt little interest or pleasure in things you usually enjoy?' },
      { id: 2, text: 'Have you been feeling down, sad, or emotionally empty?' },
      { id: 3, text: 'Have you been feeling tired or lacking energy throughout the day?' },
      { id: 4, text: 'Have you had trouble concentrating on studying or daily tasks?' },
      { id: 5, text: 'Have you been feeling bad about yourself or lacking self-confidence?' },
      { id: 6, text: 'Have you felt emotionally disconnected from friends or family?' },
      { id: 7, text: 'Have you had difficulty feeling motivated to start or finish tasks?' },
    ],
    levels: [
      { min: 0,  max: 25,  label: 'Positive Mood',      color: '#16A34A', description: 'Your mood is in a healthy range. Continue engaging in activities that bring you joy and maintaining social connections.' },
      { min: 26, max: 50,  label: 'Mild Low Mood',      color: '#EAB308', description: 'Some low mood symptoms are present. Journaling and light movement can help lift your spirits throughout the day.' },
      { min: 51, max: 75,  label: 'Moderate Low Mood',  color: '#F97316', description: 'Your mood reflects moderate difficulty. Consider speaking with someone you trust and practicing grounding exercises.' },
      { min: 76, max: 100, label: 'Severe Low Mood',    color: '#EF4444', description: 'Your mood responses indicate significant difficulty. Please reach out to a counselor or mental health support as soon as possible.' },
    ],
    recommendations: {
      low:      ['Write 3 things you\'re grateful for',        'Spend 15 minutes outside today',              'Share how you\'re feeling with a friend'],
      mild:     ['Write 3 things you\'re grateful for',        'Spend 15 minutes outside today',              'Talk to Sage about how you\'re feeling'],
      moderate: ['Consider journaling your thoughts',          'Talk to a trusted person in your life',       'Schedule a counseling appointment'],
      high:     ['Speak with a school counselor immediately',  'Avoid isolating yourself from others',        'Talk to Sage for immediate support'],
    },
  },

  sleep: {
    id: 'sleep',
    title: 'Sleep Check-in',
    subtitle: 'Assess sleep quality and rest habits.',
    icon: 'weather-night',
    color: '#3B82F6',
    duration: '~2 min',
    questions: [
      { id: 1, text: 'Have you had trouble falling asleep within a reasonable amount of time?' },
      { id: 2, text: 'Have you been waking up in the middle of the night and struggling to fall back asleep?' },
      { id: 3, text: 'Have you felt unrested even after getting a full night of sleep?' },
      { id: 4, text: 'Have you been using your phone or screens late at night before sleeping?' },
      { id: 5, text: 'Has daytime sleepiness been affecting your focus in class or daily activities?' },
    ],
    levels: [
      { min: 0,  max: 25,  label: 'Healthy Sleep',            color: '#16A34A', description: 'Your sleep patterns look healthy. Keep maintaining consistent sleep and wake times to preserve your rest quality.' },
      { min: 26, max: 50,  label: 'Mild Sleep Disruption',    color: '#EAB308', description: 'Some sleep disruption is occurring. Small adjustments to your bedtime routine can significantly improve your rest.' },
      { min: 51, max: 75,  label: 'Moderate Sleep Difficulty',color: '#F97316', description: 'Your sleep is being moderately impacted. Establishing a calming pre-sleep routine and limiting screens before bed may help.' },
      { min: 76, max: 100, label: 'Significant Sleep Concern',color: '#EF4444', description: 'Your sleep is significantly disrupted. This level of sleep difficulty can affect your mental health and should be addressed.' },
    ],
    recommendations: {
      low:      ['Maintain a consistent sleep schedule',         'Avoid screens 30 min before bed',               'Keep your room cool and dark'],
      mild:     ['Avoid screens 30 min before bed',             'Try the 4-7-8 breathing technique to fall asleep','Keep your room cool and dark'],
      moderate: ['Create a calming bedtime ritual',             'Limit caffeine intake after 2 PM',              'Try relaxation exercises before sleeping'],
      high:     ['Speak with a counselor about sleep concerns', 'Avoid using your phone in bed at night',        'Track your sleep and discuss with a professional'],
    },
  },

  anxiety: {
    id: 'anxiety',
    title: 'Anxiety Check-in',
    subtitle: 'Identify anxiety-related concerns and stress indicators.',
    icon: 'wave',
    color: '#06B6D4',
    duration: '~4 min',
    questions: [
      { id: 1, text: 'Have you been feeling nervous, anxious, or on edge?' },
      { id: 2, text: 'Have you found it difficult to stop or control your worrying?' },
      { id: 3, text: 'Have you been worrying too much about different things in your life?' },
      { id: 4, text: 'Have you had trouble relaxing or unwinding after a long day?' },
      { id: 5, text: 'Have you felt so restless inside that it was hard to sit still?' },
      { id: 6, text: 'Have you been becoming easily annoyed, irritable, or frustrated?' },
      { id: 7, text: 'Have you felt afraid, as if something awful might happen?' },
    ],
    levels: [
      { min: 0,  max: 25,  label: 'Minimal Anxiety',  color: '#16A34A', description: 'Your anxiety levels appear minimal. Continue practicing healthy coping habits and stress management routines.' },
      { min: 26, max: 50,  label: 'Mild Anxiety',     color: '#EAB308', description: 'Some worry is present but manageable. Breathing exercises and journaling can help keep anxiety in check.' },
      { min: 51, max: 75,  label: 'Moderate Anxiety', color: '#F97316', description: 'Your anxiety is at a moderate level. Grounding techniques and professional guidance can help you manage these feelings.' },
      { min: 76, max: 100, label: 'High Anxiety',     color: '#EF4444', description: 'Your responses indicate high anxiety. Please reach out to a counselor or mental health professional as soon as possible.' },
    ],
    recommendations: {
      low:      ['Practice daily mindfulness or deep breathing',    'Stay active with light physical movement',          'Limit news and social media exposure'],
      mild:     ['Try box breathing: 4 in, 4 hold, 4 out, repeat', 'Write your worries down — it reduces their power',  'Limit news and social media before bed'],
      moderate: ['Practice grounding exercises (5-4-3-2-1)',        'Speak with a counselor about your anxiety',         'Reduce caffeine and prioritize relaxation'],
      high:     ['Seek counseling support immediately',             'Practice slow, deep breathing throughout the day',  'Talk to Sage for immediate guidance and support'],
    },
  },

  burnout: {
    id: 'burnout',
    title: 'Burnout Check-in',
    subtitle: 'Evaluate academic exhaustion and mental fatigue.',
    icon: 'fire-off',
    color: '#EF4444',
    duration: '~4 min',
    questions: [
      { id: 1, text: 'Have you been feeling emotionally drained from your studies?' },
      { id: 2, text: 'Have you felt completely used up or exhausted at the end of a school day?' },
      { id: 3, text: 'Have you been dreading going to class or starting school-related tasks?' },
      { id: 4, text: 'Have you felt that your academic workload is a real strain on your wellbeing?' },
      { id: 5, text: 'Have you become less interested or engaged in your studies recently?' },
      { id: 6, text: 'Have you felt less enthusiastic about your academic goals than before?' },
      { id: 7, text: 'Have you been questioning the meaning or value of what you are studying?' },
      { id: 8, text: 'Have you felt unable to keep up with the demands of your academic workload?' },
    ],
    levels: [
      { min: 0,  max: 25,  label: 'Low Burnout',      color: '#16A34A', description: 'Burnout signs are minimal. You\'re managing your academic responsibilities well. Keep balancing work with rest and recreation.' },
      { min: 26, max: 50,  label: 'Mild Burnout',     color: '#EAB308', description: 'Early burnout signs are appearing. Small changes now — like study breaks and self-care — can prevent bigger problems later.' },
      { min: 51, max: 75,  label: 'Moderate Burnout', color: '#F97316', description: 'You are experiencing moderate burnout. It\'s important to take deliberate steps to rest and seek support from a counselor.' },
      { min: 76, max: 100, label: 'Severe Burnout',   color: '#EF4444', description: 'Your responses indicate severe burnout. Please speak with a counselor right away. Your health matters more than academics.' },
    ],
    recommendations: {
      low:      ['Take one study-free hour per day',               'Celebrate small academic wins',                      'Maintain a balanced and realistic schedule'],
      mild:     ['Take one study-free hour per day',               'Talk to Sage about what feels heavy',                'Break your biggest task into 3 micro-steps'],
      moderate: ['Speak with a counselor about workload',          'Temporarily reduce non-critical commitments',         'Prioritize sleep and physical activity daily'],
      high:     ['Seek counselor support immediately',             'Communicate with professors about your situation',    'Focus entirely on rest and recovery first'],
    },
  },
};

export const ASSESSMENT_LIST = [
  ASSESSMENTS.wellness,
  ASSESSMENTS.mood,
  ASSESSMENTS.sleep,
  ASSESSMENTS.anxiety,
  ASSESSMENTS.burnout,
];

export function getResultLevel(assessmentId, percentage) {
  const assessment = ASSESSMENTS[assessmentId];
  if (!assessment) return null;
  return assessment.levels.find(l => percentage >= l.min && percentage <= l.max) || assessment.levels[0];
}

export function getRecommendations(assessmentId, percentage) {
  const assessment = ASSESSMENTS[assessmentId];
  if (!assessment) return [];
  if (percentage <= 25) return assessment.recommendations.low;
  if (percentage <= 50) return assessment.recommendations.mild;
  if (percentage <= 75) return assessment.recommendations.moderate;
  return assessment.recommendations.high;
}

export function getRiskCategory(percentage) {
  if (percentage <= 25) return 'low';
  if (percentage <= 50) return 'mild';
  if (percentage <= 75) return 'moderate';
  return 'high';
}
