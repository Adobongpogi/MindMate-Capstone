/**
 * firestoreSelfAssessments.js  Self-Assessment Management module.
 *
 * Reads live `self_assessments` submissions from the MindMate mobile app.
 */

import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc, getDocs,
} from 'firebase/firestore';
import { db } from './firebase';
import { fmtDate, fmtDatetime } from './firestoreMaster';
import {
  mergeMasterStudentData, normalizeWellnessStudent,
  subscribeMasterStudents, subscribeWellnessStudents,
} from './firestoreWellness';

const ASSESSMENTS_COL = 'self_assessments';
const TEMPLATES_COL = 'assessmentTemplates';
const QUESTIONS_COL = 'assessmentQuestions';
const RESPONSES_COL = 'assessmentResponses';
const RESULTS_COL = 'assessmentResults';
const RISK_RULES_COL = 'assessmentRiskRules';
const NLP_COL = 'nlp_alerts';
const MOOD_LOGS_COL = 'moodLogs';
const MOOD_CHECKINS_COL = 'mood_checkins';
const WELLNESS_CHECKINS_COL = 'wellness_checkins';
const SLEEP_CHECKINS_COL = 'sleep_checkins';
const RISK_SCORES_COL = 'risk_scores';
const WELLNESS_COL = 'student_wellness';

const DEFAULT_ANSWER_OPTIONS = [
  { label: 'Not at all', score: 0 },
  { label: 'Sometimes', score: 1 },
  { label: 'Often', score: 2 },
  { label: 'Almost Every Day', score: 3 },
];

const DEFAULT_APP_ASSESSMENTS = {
  wellness: {
    title: 'Wellness Check-in',
    description: 'Quick overall wellbeing reflection.',
    icon: 'heart-pulse',
    color: '#16A34A',
    duration: '~3 min',
    questions: [
      'Have you been feeling emotionally drained or mentally exhausted?',
      'Have you been finding it difficult to stay positive throughout the day?',
      'Have you felt unsupported or disconnected from people around you?',
      'Have you been neglecting your physical health, such as eating or exercise?',
      'Have you felt overwhelmed by your daily responsibilities and tasks?',
      'Have you been struggling to find purpose or satisfaction in your daily activities?',
    ],
  },
  mood: {
    title: 'Mood Check-in',
    description: 'Monitor emotional wellbeing and mood patterns.',
    icon: 'emoticon-happy-outline',
    color: '#8B5CF6',
    duration: '~4 min',
    questions: [
      'Have you felt little interest or pleasure in things you usually enjoy?',
      'Have you been feeling down, sad, or emotionally empty?',
      'Have you been feeling tired or lacking energy throughout the day?',
      'Have you had trouble concentrating on studying or daily tasks?',
      'Have you been feeling bad about yourself or lacking self-confidence?',
      'Have you felt emotionally disconnected from friends or family?',
      'Have you had difficulty feeling motivated to start or finish tasks?',
    ],
  },
  sleep: {
    title: 'Sleep Check-in',
    description: 'Assess sleep quality and rest habits.',
    icon: 'weather-night',
    color: '#3B82F6',
    duration: '~2 min',
    questions: [
      'Have you had trouble falling asleep within a reasonable amount of time?',
      'Have you been waking up in the middle of the night and struggling to fall back asleep?',
      'Have you felt unrested even after getting a full night of sleep?',
      'Have you been using your phone or screens late at night before sleeping?',
      'Has daytime sleepiness been affecting your focus in class or daily activities?',
    ],
  },
  anxiety: {
    title: 'Anxiety Check-in',
    description: 'Identify anxiety-related concerns and stress indicators.',
    icon: 'wave',
    color: '#06B6D4',
    duration: '~4 min',
    questions: [
      'Have you been feeling nervous, anxious, or on edge?',
      'Have you found it difficult to stop or control your worrying?',
      'Have you been worrying too much about different things in your life?',
      'Have you had trouble relaxing or unwinding after a long day?',
      'Have you felt so restless inside that it was hard to sit still?',
      'Have you been becoming easily annoyed, irritable, or frustrated?',
      'Have you felt afraid, as if something awful might happen?',
    ],
  },
  burnout: {
    title: 'Burnout Check-in',
    description: 'Evaluate academic exhaustion and mental fatigue.',
    icon: 'fire-off',
    color: '#EF4444',
    duration: '~4 min',
    questions: [
      'Have you been feeling emotionally drained from your studies?',
      'Have you felt completely used up or exhausted at the end of a school day?',
      'Have you been dreading going to class or starting school-related tasks?',
      'Have you felt that your academic workload is a real strain on your wellbeing?',
      'Have you become less interested or engaged in your studies recently?',
      'Have you felt less enthusiastic about your academic goals than before?',
      'Have you been questioning the meaning or value of what you are studying?',
      'Have you felt unable to keep up with the demands of your academic workload?',
    ],
  },
};

const ANSWER_LABELS = {
  0: 'Not at all',
  1: 'Sometimes',
  2: 'Often',
  3: 'Almost Every Day',
};

export const RISK_LEVEL_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200' },
  Mild:     { text: 'text-yellow-700', bg: 'bg-yellow-100', border: 'border-yellow-200' },
  Moderate: { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200' },
  High:     { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200' },
  Critical: { text: 'text-red-800',    bg: 'bg-red-200',    border: 'border-red-300' },
};

export const TYPE_STYLES = {
  wellness: { text: 'text-green-700',  bg: 'bg-green-50',  label: 'Wellness Check-in' },
  mood:     { text: 'text-purple-700', bg: 'bg-purple-50', label: 'Mood Check-in' },
  sleep:    { text: 'text-blue-700',   bg: 'bg-blue-50',   label: 'Sleep Check-in' },
  anxiety:  { text: 'text-cyan-700',   bg: 'bg-cyan-50',   label: 'Anxiety Check-in' },
  burnout:  { text: 'text-red-700',    bg: 'bg-red-50',    label: 'Burnout Check-in' },
};

export { fmtDate, fmtDatetime };

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sortByNewest(items) {
  return [...items].sort((a, b) => tsMs(b.createdAt) - tsMs(a.createdAt));
}

function sortByUpdated(items) {
  return [...items].sort((a, b) => (tsMs(b.updatedAt) || tsMs(b.createdAt)) - (tsMs(a.updatedAt) || tsMs(a.createdAt)));
}

function subscribeCollection(col, onData, onError) {
  try {
    return onSnapshot(
      collection(db, col),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => {
        console.warn(`${col}:`, err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

export function normalizeRiskLevel(raw) {
  const pct = Number(raw.percentage) || 0;
  const label = String(raw.riskLevel || raw.riskLabel || '').toLowerCase();
  if (label.includes('critical') || label.includes('severe') || label.includes('significant') || pct >= 76) {
    return 'Critical';
  }
  if (label.includes('high') || pct >= 51) return 'High';
  if (label.includes('moderate') || pct >= 26) return 'Moderate';
  if (label.includes('mild') || pct >= 11) return 'Mild';
  return 'Low';
}

function normalizeAssessmentType(type) {
  const raw = String(type || '').toLowerCase();
  const t = raw.replace(/[_-]/g, ' ');
  if (t.includes('wellness')) return 'wellness';
  if (t.includes('mood')) return 'mood';
  if (t.includes('sleep')) return 'sleep';
  if (t.includes('anxiety')) return 'anxiety';
  if (t.includes('burnout')) return 'burnout';
  if (['wellness', 'mood', 'sleep', 'anxiety', 'burnout'].includes(t)) return t;
  return t || 'wellness';
}

function normalizeTypeLabel(type, title) {
  const style = TYPE_STYLES[type];
  return style?.label || title || type || 'Assessment';
}

function normalizeRecommendations(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    return Object.values(raw).flat().filter(Boolean);
  }
  return [];
}

function normalizeAnswers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map((a, i) => ({
    questionId: a.questionId || a.id || i + 1,
    question: a.question || a.text || `Question ${i + 1}`,
    answer: a.answer || ANSWER_LABELS[a.score] || ANSWER_LABELS[a.value] || `Score: ${a.score ?? ''}`,
    score: a.score ?? a.value ?? null,
  }));
}

function buildStudentMap(users, masterStudents) {
  const merged = mergeMasterStudentData(users, masterStudents);
  const map = new Map();
  merged.forEach(s => {
    const norm = normalizeWellnessStudent(s);
    if (s.id) map.set(String(s.id), norm);
    if (s.studentId) map.set(String(s.studentId), norm);
  });
  return map;
}

export function normalizeSelfAssessment(raw, ctx = {}) {
  const d = raw || {};
  const studentId = d.studentId || d.userId || null;
  const student = ctx.studentMap?.get(String(studentId)) || null;
  const assessmentType = normalizeAssessmentType(d.assessmentType);
  const totalScore = Number(d.totalScore ?? d.score) || 0;
  const maxScore = Number(d.maxScore) || 0;
  const percentage = Number(d.percentage) || (maxScore ? Math.round(totalScore / maxScore * 100) : 0);
  const riskLevel = normalizeRiskLevel(d);
  const recommendations = normalizeRecommendations(d.recommendations || d.recommendation);
  const answers = normalizeAnswers(d.answers || d.questions);

  return {
    id: d.id,
    studentId,
    userId: d.userId || studentId,
    studentName: d.studentName || student?.name || 'Student',
    studentEmail: d.studentEmail || d.email || student?.email || '',
    studentNumber: d.studentNumber || student?.studentId || studentId || '',
    course: student?.course || '',
    yearLevel: student?.yearLevel || '',
    studentPhoto: student?.avatar || null,
    assessmentType,
    assessmentTitle: d.assessmentTitle || normalizeTypeLabel(assessmentType),
    typeLabel: normalizeTypeLabel(assessmentType, d.assessmentTitle),
    questions: answers,
    answers,
    totalScore,
    maxScore,
    percentage,
    scoreDisplay: maxScore ? `${percentage}% (${totalScore}/${maxScore})` : `${percentage}%`,
    riskLevel,
    riskLabel: d.riskLevel || d.riskLabel || riskLevel,
    recommendation: recommendations,
    recommendations,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    createdAtLabel: fmtDatetime(d.createdAt),
    adminNotified: Boolean(d.adminNotified),
    nlpAlertCreated: Boolean(d.nlpAlertCreated),
    source: 'self_assessments',
  };
}

export const ASSESSMENT_CATEGORIES = [
  'Mental Health',
  'Wellness Check',
  'Stress Assessment',
  'Anxiety Assessment',
  'Depression Screening',
  'Academic Wellbeing',
  'Sleep Assessment',
  'Emotional Wellness',
  'Custom',
];

export const TARGET_AUDIENCES = ['All Students', 'By Department', 'By Year Level', 'By Course'];
export const TEMPLATE_STATUSES = ['Draft', 'Published', 'Archived'];
export const QUESTION_TYPES = [
  'Multiple Choice',
  'Single Choice',
  'Rating Scale (1-5)',
  'Rating Scale (1-10)',
  'Yes / No',
  'Text Response',
  'Paragraph Response',
  'Emoji Mood Scale',
  'Custom Scale',
];

export const DEFAULT_RISK_RULES = [
  { label: 'Low Risk', min: 0, max: 5, level: 'Low' },
  { label: 'Moderate Risk', min: 6, max: 10, level: 'Moderate' },
  { label: 'High Risk', min: 11, max: 15, level: 'High' },
  { label: 'Critical Risk', min: 16, max: null, level: 'Critical' },
];

function normalizeStatus(status) {
  const s = String(status || 'Draft').toLowerCase();
  if (s === 'published') return 'Published';
  if (s === 'archived') return 'Archived';
  return 'Draft';
}

export function normalizeAssessmentTemplate(raw, questions = [], rules = []) {
  const d = raw || {};
  const status = normalizeStatus(d.status);
  return {
    id: d.id,
    title: d.title || d.assessmentTitle || 'Untitled Assessment',
    description: d.description || '',
    category: d.category || d.assessmentCategory || 'Mental Health',
    targetAudience: d.targetAudience || 'All Students',
    targetValue: d.targetValue || '',
    status,
    questionCount: questions.length || Number(d.questionCount) || 0,
    questions,
    riskRules: rules.length ? rules : (Array.isArray(d.riskRules) ? d.riskRules : DEFAULT_RISK_RULES),
    publishedAt: d.publishedAt || null,
    archivedAt: d.archivedAt || null,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function normalizeTemplateQuestion(raw) {
  const d = raw || {};
  const type = d.type || d.questionType || 'Single Choice';
  const options = d.options || d.choices || d.answers || defaultOptionsForType(type);
  const scoreValues = d.scoreValues || d.scores || options.map((_, index) => index);
  const rawAssessmentType = d.assessmentType || d.typeCategory || d.category;
  return {
    id: d.id,
    templateId: d.templateId || '',
    text: d.questionText || d.text || d.question || d.title || d.prompt || '',
    questionText: d.questionText || d.text || d.question || d.title || d.prompt || '',
    assessmentType: rawAssessmentType ? normalizeAssessmentType(rawAssessmentType) : '',
    type,
    options: Array.isArray(options) ? options : defaultOptionsForType(type),
    scoreValues: Array.isArray(scoreValues) ? scoreValues.map(v => Number(v) || 0) : [],
    score: d.score ?? d.value ?? d.scoreValue ?? '',
    status: normalizeStatus(d.status || 'Published'),
    required: d.required ?? true,
    order: Number(d.order) || 0,
  };
}

function defaultOptionsForType(type) {
  if (type === 'Rating Scale (1-5)') return ['1', '2', '3', '4', '5'];
  if (type === 'Rating Scale (1-10)') return ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  if (type === 'Yes / No') return ['Yes', 'No'];
  if (type === 'Emoji Mood Scale') return ['Very Sad', 'Sad', 'Neutral', 'Happy', 'Very Happy'];
  if (type === 'Text Response' || type === 'Paragraph Response') return [];
  return ['Option 1', 'Option 2'];
}

function normalizeRiskRule(raw) {
  const d = raw || {};
  return {
    id: d.id,
    templateId: d.templateId || '',
    label: d.label || d.name || 'Low Risk',
    min: Number(d.min ?? 0),
    max: d.max === null || d.max === '' || d.max === undefined ? null : Number(d.max),
    level: d.level || String(d.label || 'Low Risk').replace(' Risk', ''),
  };
}

function joinTemplates(templates, questions, riskRules) {
  return sortByUpdated(templates.map(t => {
    const qs = questions
      .filter(q => q.templateId === t.id)
      .sort((a, b) => a.order - b.order);
    const rules = riskRules
      .filter(r => r.templateId === t.id)
      .sort((a, b) => a.min - b.min);
    return normalizeAssessmentTemplate(t, qs, rules);
  }));
}

function buildAssessmentQuestions(templates, questions) {
  const templateMap = new Map(templates.map(t => [t.id, t]));
  return questions.map((q) => {
    const template = templateMap.get(q.templateId);
    const templateType = normalizeAssessmentType(template?.category || template?.assessmentType || template?.type);
    return {
      ...q,
      assessmentType: q.assessmentType || templateType,
      assessmentTitle: template?.title || q.assessmentTitle || q.assessmentType || 'Assessment',
      status: normalizeStatus(q.status || template?.status || 'Published'),
    };
  });
}

function pctChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
}

function countInRange(items, daysAgoStart, daysAgoEnd) {
  const now = Date.now();
  const start = now - daysAgoEnd * 86400000;
  const end = now - daysAgoStart * 86400000;
  return items.filter(i => {
    const t = tsMs(i.createdAt);
    return t >= start && t < end;
  }).length;
}

function inDateRange(ts, startDate, endDate) {
  const t = tsMs(ts);
  if (!t) return true;
  if (startDate) {
    const s = new Date(startDate).setHours(0, 0, 0, 0);
    if (t < s) return false;
  }
  if (endDate) {
    const e = new Date(endDate).setHours(23, 59, 59, 999);
    if (t > e) return false;
  }
  return true;
}

export function buildSelfAssessmentDashboard(data) {
  const studentMap = buildStudentMap(data.users || [], data.masterStudents || []);
  const checkinResults = [
    ...(data.moodCheckins || []).map(item => ({ ...item, assessmentType: item.assessmentType || item.type || 'mood' })),
    ...(data.wellnessCheckins || []).map(item => ({ ...item, assessmentType: item.assessmentType || item.type || 'wellness' })),
    ...(data.sleepCheckins || []).map(item => ({ ...item, assessmentType: item.assessmentType || item.type || 'sleep' })),
  ];
  const assessments = sortByNewest(
    [...(data.assessments || []), ...(data.results || []), ...checkinResults].map(a => normalizeSelfAssessment(a, { studentMap }))
  );

  const thisWeek = countInRange(assessments, 0, 7);
  const prevWeek = countInRange(assessments, 7, 14);
  const wellness = assessments.filter(a => a.assessmentType === 'wellness');
  const mood = assessments.filter(a => a.assessmentType === 'mood');
  const sleep = assessments.filter(a => a.assessmentType === 'sleep');
  const highRisk = assessments.filter(a => a.riskLevel === 'High' || a.riskLevel === 'Critical');
  const avgScore = assessments.length
    ? Math.round(assessments.reduce((s, a) => s + (a.percentage || 0), 0) / assessments.length)
    : 0;

  const avgRiskLabel = avgScore >= 76 ? 'High' : avgScore >= 51 ? 'Moderate' : avgScore >= 26 ? 'Mild' : 'Low';

  return {
    assessments,
    summary: {
      total: { value: assessments.length, trend: pctChange(thisWeek, prevWeek) },
      wellness: { value: wellness.length, trend: pctChange(countInRange(wellness, 0, 7), countInRange(wellness, 7, 14)) },
      mood: { value: mood.length, trend: pctChange(countInRange(mood, 0, 7), countInRange(mood, 7, 14)) },
      sleep: { value: sleep.length, trend: pctChange(countInRange(sleep, 0, 7), countInRange(sleep, 7, 14)) },
      highRisk: { value: highRisk.length, trend: pctChange(countInRange(highRisk, 0, 7), countInRange(highRisk, 7, 14)) },
      avgScore: { value: avgScore, label: avgRiskLabel },
    },
    studentMap,
    moodLogs: data.moodLogs || [],
    templates: joinTemplates(data.templates || [], data.questions || [], data.riskRules || []),
    questions: buildAssessmentQuestions(data.templates || [], data.questions || []),
    responses: data.responses || [],
    isEmpty: assessments.length === 0,
  };
}

const EMPTY = buildSelfAssessmentDashboard({
  assessments: [], users: [], masterStudents: [], moodLogs: [],
});

function seedTemplateId(type) {
  return `${type}-check-in`;
}

export async function seedDefaultAssessmentQuestionsIfEmpty() {
  const existing = await getDocs(collection(db, QUESTIONS_COL));
  const existingTypes = new Set(existing.docs.map((snap) => {
    const data = snap.data();
    return normalizeAssessmentType(data.assessmentType || data.category || data.templateId);
  }).filter(Boolean));
  const entriesToSeed = Object.entries(DEFAULT_APP_ASSESSMENTS).filter(([type]) => !existingTypes.has(type));
  if (entriesToSeed.length === 0) return false;

  await Promise.all(entriesToSeed.map(async ([type, assessment]) => {
    const templateId = seedTemplateId(type);
    await setDoc(doc(db, TEMPLATES_COL, templateId), {
      title: assessment.title,
      assessmentTitle: assessment.title,
      description: assessment.description,
      subtitle: assessment.description,
      assessmentType: type,
      category: type,
      icon: assessment.icon,
      color: assessment.color,
      duration: assessment.duration,
      targetAudience: 'All Students',
      status: 'Published',
      questionCount: assessment.questions.length,
      seededFrom: 'admin_auto_seed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    await Promise.all(assessment.questions.map((questionText, index) => setDoc(doc(db, QUESTIONS_COL, `${templateId}-q${index + 1}`), {
      templateId,
      assessmentType: type,
      questionText,
      text: questionText,
      options: DEFAULT_ANSWER_OPTIONS.map(option => option.label),
      scoreValues: DEFAULT_ANSWER_OPTIONS.map(option => option.score),
      order: index,
      required: true,
      status: 'Published',
      seededFrom: 'admin_auto_seed',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true })));
  }));
  return true;
}

export function subscribeSelfAssessmentManagement(onData, onError) {
  const state = {
    assessments: [],
    results: [],
    templates: [],
    questions: [],
    responses: [],
    riskRules: [],
    moodCheckins: [],
    wellnessCheckins: [],
    sleepCheckins: [],
    users: [],
    masterStudents: [],
    moodLogs: [],
  };
  const emit = () => onData(buildSelfAssessmentDashboard(state));
  onData(EMPTY);
  let seedChecked = false;

  const unsubs = [
    subscribeCollection(ASSESSMENTS_COL, d => { state.assessments = d; emit(); }, onError),
    subscribeCollection(RESULTS_COL, d => { state.results = d; emit(); }, onError),
    subscribeCollection(TEMPLATES_COL, d => { state.templates = d; emit(); }, onError),
    subscribeCollection(QUESTIONS_COL, d => {
      state.questions = d.map(normalizeTemplateQuestion);
      if (!seedChecked) {
        seedChecked = true;
        seedDefaultAssessmentQuestionsIfEmpty().catch(err => {
          console.warn('assessment seed:', err?.message);
          onError?.(err);
        });
      }
      emit();
    }, onError),
    subscribeCollection(RESPONSES_COL, d => { state.responses = d; emit(); }, onError),
    subscribeCollection(RISK_RULES_COL, d => { state.riskRules = d.map(normalizeRiskRule); emit(); }, onError),
    subscribeCollection(MOOD_CHECKINS_COL, d => { state.moodCheckins = d; emit(); }, onError),
    subscribeCollection(WELLNESS_CHECKINS_COL, d => { state.wellnessCheckins = d; emit(); }, onError),
    subscribeCollection(SLEEP_CHECKINS_COL, d => { state.sleepCheckins = d; emit(); }, onError),
    subscribeWellnessStudents(d => { state.users = d; emit(); }, onError),
    subscribeMasterStudents(d => { state.masterStudents = d; emit(); }, onError),
    subscribeCollection(MOOD_LOGS_COL, d => {
      state.moodLogs = sortByNewest(
        d.map(log => ({ ...log, createdAt: log.timestamp || log.createdAt }))
      );
      emit();
    }, onError),
  ];

  return () => unsubs.forEach(u => { try { u(); } catch {} });
}

export async function saveAssessmentTemplate(template) {
  const payload = {
    title: template.title || 'Untitled Assessment',
    description: template.description || '',
    category: template.category || 'Mental Health',
    assessmentType: template.assessmentType || template.questions?.[0]?.assessmentType || normalizeAssessmentType(template.category || template.title),
    targetAudience: template.targetAudience || 'All Students',
    targetValue: template.targetValue || '',
    status: normalizeStatus(template.status || 'Draft'),
    questionCount: (template.questions || []).length,
    riskRules: template.riskRules || DEFAULT_RISK_RULES,
    updatedAt: serverTimestamp(),
  };

  let templateId = template.id;
  if (templateId) {
    await updateDoc(doc(db, TEMPLATES_COL, templateId), payload);
  } else {
    const ref = await addDoc(collection(db, TEMPLATES_COL), {
      ...payload,
      createdAt: serverTimestamp(),
    });
    templateId = ref.id;
  }

  await Promise.all((template.questions || []).map((q, index) => {
    const questionPayload = {
      templateId,
      text: q.text || q.question || `Question ${index + 1}`,
      questionText: q.questionText || q.text || q.question || `Question ${index + 1}`,
      type: q.type || 'Single Choice',
      options: Array.isArray(q.options) ? q.options : defaultOptionsForType(q.type),
      scoreValues: Array.isArray(q.scoreValues) ? q.scoreValues.map(v => Number(v) || 0) : (Array.isArray(q.options) ? q.options.map((_, i) => i) : defaultOptionsForType(q.type).map((_, i) => i)),
      assessmentType: q.assessmentType || normalizeAssessmentType(template.category),
      required: q.required ?? true,
      status: normalizeStatus(q.status || template.status || 'Published'),
      order: index,
      updatedAt: serverTimestamp(),
    };
    if (q.id) return updateDoc(doc(db, QUESTIONS_COL, q.id), questionPayload);
    return addDoc(collection(db, QUESTIONS_COL), {
      ...questionPayload,
      createdAt: serverTimestamp(),
    });
  }));

  await Promise.all((template.riskRules || DEFAULT_RISK_RULES).map((r) => {
    const rulePayload = {
      templateId,
      label: r.label || r.level || 'Low Risk',
      min: Number(r.min ?? 0),
      max: r.max === '' || r.max === undefined ? null : r.max,
      level: r.level || String(r.label || 'Low').replace(' Risk', ''),
      updatedAt: serverTimestamp(),
    };
    if (r.id) return updateDoc(doc(db, RISK_RULES_COL, r.id), rulePayload);
    return addDoc(collection(db, RISK_RULES_COL), {
      ...rulePayload,
      createdAt: serverTimestamp(),
    });
  }));

  return templateId;
}

export async function updateAssessmentTemplateStatus(templateId, status) {
  const payload = {
    status: normalizeStatus(status),
    updatedAt: serverTimestamp(),
  };
  if (status === 'Published') payload.publishedAt = serverTimestamp();
  if (status === 'Archived') payload.archivedAt = serverTimestamp();
  await updateDoc(doc(db, TEMPLATES_COL, templateId), payload);
}

export async function duplicateAssessmentTemplate(template) {
  return saveAssessmentTemplate({
    ...template,
    id: null,
    title: `${template.title} Copy`,
    status: 'Draft',
    questions: (template.questions || []).map(q => ({ ...q, id: null })),
    riskRules: (template.riskRules || DEFAULT_RISK_RULES).map(r => ({ ...r, id: null })),
  });
}

export async function deleteAssessmentTemplate(template) {
  await Promise.all([
    ...(template.questions || []).map(q => q.id ? deleteDoc(doc(db, QUESTIONS_COL, q.id)) : Promise.resolve()),
    ...(template.riskRules || []).map(r => r.id ? deleteDoc(doc(db, RISK_RULES_COL, r.id)) : Promise.resolve()),
  ]);
  await deleteDoc(doc(db, TEMPLATES_COL, template.id));
}

export function filterAssessments(assessments, filters = {}) {
  const q = (filters.search || '').toLowerCase();
  return assessments.filter(a => {
    const matchSearch = !q
      || (a.studentName || '').toLowerCase().includes(q)
      || (a.studentEmail || '').toLowerCase().includes(q)
      || (a.studentNumber || '').toLowerCase().includes(q);
    const matchType = !filters.type || filters.type === 'All Types' || a.assessmentType === filters.type;
    const matchRisk = !filters.riskLevel
      || filters.riskLevel === 'All Risk Levels'
      || (filters.riskLevel === 'High/Critical' ? ['High', 'Critical'].includes(a.riskLevel) : a.riskLevel === filters.riskLevel);
    const matchDate = inDateRange(a.createdAt, filters.startDate, filters.endDate);
    return matchSearch && matchType && matchRisk && matchDate;
  });
}

export function getStudentMoodLogs(moodLogs, studentId) {
  if (!studentId) return [];
  const sid = String(studentId);
  return (moodLogs || []).filter(log => {
    const ids = [log.userId, log.studentId, log.studentNumber].filter(Boolean).map(String);
    return ids.includes(sid);
  }).slice(0, 10);
}

//  Write Operations 

export async function notifyCounselorForAssessment(assessment, student) {
  const { createNotification } = await import('./firestoreService');
  await createNotification({
    title: 'Self-Assessment Counselor Alert',
    message: `${student?.name || assessment.studentName} completed a ${assessment.typeLabel} with ${assessment.percentage}% (${assessment.riskLevel} risk).`,
    type: 'Counselor',
    priority: assessment.riskLevel === 'Critical' || assessment.riskLevel === 'High' ? 'High' : 'Medium',
    studentId: assessment.studentId || student?.id || null,
    audience: 'counselor',
  });
}

export async function createAssessmentNLPAlert(assessment, student) {
  const severity = assessment.riskLevel === 'Critical' ? 'Critical'
    : assessment.riskLevel === 'High' ? 'High' : 'Moderate';
  const riskScore = assessment.riskLevel === 'Critical' ? 90
    : assessment.riskLevel === 'High' ? 75 : 50;

  const ref = await addDoc(collection(db, NLP_COL), {
    alertType: `${assessment.assessmentTitle || assessment.typeLabel} Alert`,
    message: `${student?.name || assessment.studentName} scored ${assessment.percentage}% on ${assessment.typeLabel} (${assessment.riskLabel || assessment.riskLevel}).`,
    studentName: student?.name || assessment.studentName || 'Student',
    studentId: assessment.studentId || student?.id || null,
    userId: assessment.userId || null,
    assessmentId: assessment.id,
    assessmentType: assessment.assessmentType,
    percentage: assessment.percentage,
    severity,
    riskScore,
    riskLevel: assessment.riskLevel,
    priority: severity === 'Critical' || severity === 'High' ? 'High' : 'Medium',
    source: 'Self-Assessment',
    status: 'New',
    createdAt: serverTimestamp(),
  });

  await updateDoc(doc(db, ASSESSMENTS_COL, assessment.id), {
    nlpAlertCreated: true,
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function createAdminAssessmentNotification(assessment) {
  const { createNotification } = await import('./firestoreService');
  await createNotification({
    title: 'High-Risk Self-Assessment',
    message: `${assessment.studentName} submitted a ${assessment.typeLabel} with ${assessment.percentage}% score (${assessment.riskLevel} risk). Review in Self-Assessments.`,
    type: 'NLP Alert',
    priority: assessment.riskLevel === 'Critical' ? 'High' : 'Medium',
    studentId: assessment.studentId || null,
    audience: 'admin',
  });
}

export async function markAssessmentAdminNotified(assessmentId) {
  await updateDoc(doc(db, ASSESSMENTS_COL, assessmentId), {
    adminNotified: true,
    updatedAt: serverTimestamp(),
  });
}

export async function processHighRiskAssessment(assessment, student) {
  if (!['High', 'Critical'].includes(assessment.riskLevel)) return;
  if (assessment.adminNotified) return;

  if (!assessment.nlpAlertCreated) {
    await createAssessmentNLPAlert(assessment, student);
  }
  await createAdminAssessmentNotification(assessment);
  if (assessment.riskLevel === 'High' || assessment.riskLevel === 'Critical') {
    await notifyCounselorForAssessment(assessment, student);
  }
  await addDoc(collection(db, RISK_SCORES_COL), {
    studentId: assessment.studentId || student?.id || null,
    userId: assessment.userId || assessment.studentId || null,
    studentName: student?.name || assessment.studentName || 'Student',
    source: 'self_assessment',
    sourceId: assessment.id,
    finalRiskScore: assessment.percentage,
    riskLevel: assessment.riskLevel,
    status: 'Active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }).catch(() => {});
  const wellnessId = String(assessment.studentId || student?.id || assessment.id);
  await setDoc(doc(db, WELLNESS_COL, wellnessId), {
    studentId: assessment.studentId || student?.id || null,
    studentName: student?.name || assessment.studentName || 'Student',
    riskLevel: assessment.riskLevel,
    overallRiskScore: assessment.percentage,
    wellnessStatus: assessment.riskLevel === 'Critical' ? 'Critical' : 'Needs Support',
    latestAssessmentId: assessment.id,
    latestAssessmentType: assessment.assessmentType,
    lastUpdated: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true }).catch(() => {});
  await markAssessmentAdminNotified(assessment.id);
}

export async function deleteAssessmentQuestion(questionId) {
  await deleteDoc(doc(db, QUESTIONS_COL, questionId));
}

export async function updateAssessmentQuestionStatus(questionId, status) {
  await updateDoc(doc(db, QUESTIONS_COL, questionId), {
    status: normalizeStatus(status),
    updatedAt: serverTimestamp(),
  });
}

export async function updateAssessmentQuestionOrder(questionId, order) {
  await updateDoc(doc(db, QUESTIONS_COL, questionId), {
    order: Number(order) || 0,
    updatedAt: serverTimestamp(),
  });
}

const _processedIds = new Set();

export function queueHighRiskAssessmentAlerts(assessments, studentMap) {
  assessments.forEach(a => {
    if (!['High', 'Critical'].includes(a.riskLevel)) return;
    if (a.adminNotified || _processedIds.has(a.id)) return;
    _processedIds.add(a.id);
    const student = studentMap?.get(String(a.studentId));
    processHighRiskAssessment(a, student).catch(err => {
      console.warn('assessment alert sync:', err?.message);
      _processedIds.delete(a.id);
    });
  });
}

