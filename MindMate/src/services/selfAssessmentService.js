import {
  collection, addDoc, serverTimestamp, doc, setDoc, getDoc, getDocs, onSnapshot,
} from 'firebase/firestore';
import { db } from '../utils/firebase';
import {
  ASSESSMENTS, ANSWER_OPTIONS, getRiskCategory,
} from '../data/assessmentData';
import { analyzeAndStoreStudentRisk } from './nlpRiskService';

const COL_ASSESSMENTS   = 'self_assessments';
const COL_TEMPLATES     = 'assessmentTemplates';
const COL_QUESTIONS     = 'assessmentQuestions';
const COL_RISK_SCORES   = 'risk_scores';
const COL_NLP_ALERTS    = 'nlp_alerts';
const COL_ANALYTICS     = 'mental_health_analytics';

const SEED_TYPES = ['wellness', 'mood', 'sleep', 'anxiety', 'burnout'];

function templateDocId(type) {
  return `${type}-check-in`;
}

function normalizeStatus(status) {
  return String(status || 'Published').toLowerCase();
}

function normalizeAssessmentType(type) {
  const t = String(type || '').toLowerCase().replace(/[_-]/g, ' ');
  if (t.includes('mood')) return 'mood';
  if (t.includes('sleep')) return 'sleep';
  if (t.includes('wellness')) return 'wellness';
  if (t.includes('anxiety')) return 'anxiety';
  if (t.includes('burnout')) return 'burnout';
  return t || 'wellness';
}

function typeSortIndex(type) {
  const index = SEED_TYPES.indexOf(type);
  return index === -1 ? SEED_TYPES.length : index;
}

function defaultScoreValues(options) {
  return (options || ANSWER_OPTIONS).map((option, index) => Number(option.score ?? index));
}

function normalizeQuestion(raw, template) {
  const data = raw || {};
  const options = data.options || data.choices || data.answers || ANSWER_OPTIONS.map(o => o.label);
  const scoreValues = data.scoreValues || data.scores || defaultScoreValues(options);
  return {
    id: data.id,
    templateId: data.templateId || template?.id || '',
    assessmentType: normalizeAssessmentType(data.assessmentType || template?.assessmentType || template?.type || template?.category),
    text: data.questionText || data.text || data.question || data.title || data.prompt || '',
    options: Array.isArray(options) ? options.map(o => (typeof o === 'string' ? o : o.label || String(o))) : [],
    scoreValues: Array.isArray(scoreValues) ? scoreValues.map(v => Number(v) || 0) : [],
    order: Number(data.order) || 0,
    required: data.required ?? true,
    status: data.status || template?.status || 'Published',
  };
}

function normalizeTemplate(raw, questions) {
  const data = raw || {};
  const type = normalizeAssessmentType(data.assessmentType || data.type || data.category || data.id);
  const fallback = ASSESSMENTS[type] || {};
  return {
    id: data.id || type,
    assessmentType: type,
    title: data.title || data.assessmentTitle || fallback.title || 'Assessment',
    subtitle: data.subtitle || data.description || fallback.subtitle || '',
    icon: data.icon || fallback.icon || 'clipboard-list-outline',
    color: data.color || fallback.color || '#16A34A',
    duration: data.duration || fallback.duration || '~3 min',
    status: data.status || 'Published',
    questions: [...questions].sort((a, b) => a.order - b.order),
    levels: data.levels || fallback.levels || [],
    recommendations: data.recommendations || fallback.recommendations || {},
  };
}

function buildAssessments(templates, questions) {
  const publishedTemplates = templates.filter(t => normalizeStatus(t.status) === 'published');
  return publishedTemplates
    .map(template => normalizeTemplate(
      template,
      questions.filter(q => q.templateId === template.id && normalizeStatus(q.status) === 'published')
        .map(q => normalizeQuestion(q, template))
    ))
    .filter(template => template.questions.length > 0)
    .sort((a, b) => typeSortIndex(a.assessmentType) - typeSortIndex(b.assessmentType));
}

export async function seedDefaultAssessmentQuestionsIfEmpty() {
  const existing = await getDocs(collection(db, COL_QUESTIONS));
  const existingTypes = new Set(existing.docs.map((snap) => {
    const data = snap.data();
    return normalizeAssessmentType(data.assessmentType || data.category || data.templateId);
  }).filter(Boolean));
  const typesToSeed = SEED_TYPES.filter(type => !existingTypes.has(type));
  if (typesToSeed.length === 0) return false;

  await Promise.all(typesToSeed.map(async (type) => {
    const assessment = ASSESSMENTS[type];
    if (!assessment) return;
    const templateId = templateDocId(type);
    await setDoc(doc(db, COL_TEMPLATES, templateId), {
      title: assessment.title,
      assessmentTitle: assessment.title,
      description: assessment.subtitle,
      subtitle: assessment.subtitle,
      assessmentType: type,
      category: type,
      icon: assessment.icon,
      color: assessment.color,
      duration: assessment.duration,
      targetAudience: 'All Students',
      status: 'Published',
      questionCount: assessment.questions.length,
      levels: assessment.levels,
      recommendations: assessment.recommendations,
      seededFrom: 'student_app',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    await Promise.all(assessment.questions.map((question, index) => setDoc(doc(db, COL_QUESTIONS, `${templateId}-q${index + 1}`), {
      templateId,
      assessmentType: type,
      questionText: question.text,
      text: question.text,
      options: ANSWER_OPTIONS.map(option => option.label),
      scoreValues: ANSWER_OPTIONS.map(option => option.score),
      order: index,
      required: true,
      status: 'Published',
      seededFrom: 'student_app',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true })));
  }));
  return true;
}

export function subscribePublishedAssessments(onData, onError) {
  let templates = [];
  let questions = [];
  let seeded = false;
  const emit = () => onData(buildAssessments(templates, questions));

  seedDefaultAssessmentQuestionsIfEmpty()
    .then(() => { seeded = true; })
    .catch(err => {
      seeded = true;
      console.warn('selfAssessment: seed failed:', err?.message);
      onError?.(err);
    });

  const unsubTemplates = onSnapshot(collection(db, COL_TEMPLATES), snap => {
    templates = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    emit();
  }, err => {
    console.warn('selfAssessment templates:', err?.message);
    onError?.(err);
  });

  const unsubQuestions = onSnapshot(collection(db, COL_QUESTIONS), snap => {
    questions = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (seeded && questions.length === 0) {
      seedDefaultAssessmentQuestionsIfEmpty().catch(err => console.warn('selfAssessment: seed failed:', err?.message));
    }
    emit();
  }, err => {
    console.warn('selfAssessment questions:', err?.message);
    onError?.(err);
  });

  return () => {
    unsubTemplates();
    unsubQuestions();
  };
}

export function subscribePublishedAssessment(assessmentType, onData, onError) {
  return subscribePublishedAssessments((list) => {
    onData(list.find(a => a.assessmentType === assessmentType || a.id === assessmentType) || null);
  }, onError);
}

function mapRiskLevel(percentage) {
  if (percentage <= 25) return 'Low';
  if (percentage <= 50) return 'Mild';
  if (percentage <= 75) return 'Moderate';
  return 'High';
}

function mapRiskScore(percentage) {
  if (percentage <= 25) return 1;
  if (percentage <= 50) return 3;
  if (percentage <= 75) return 6;
  return 9;
}

function mapSeverity(percentage) {
  if (percentage <= 25) return 'low';
  if (percentage <= 50) return 'medium';
  if (percentage <= 75) return 'high';
  return 'critical';
}

function shouldAlert(percentage) {
  return percentage >= 51;
}

export async function saveAssessment({
  userId,
  studentId,
  studentName,
  assessmentType,
  assessmentTitle,
  totalScore,
  maxScore,
  percentage,
  riskLabel,
  answers,
  recommendations,
}) {
  const riskCategory = getRiskCategory(percentage);
  const riskLevel    = mapRiskLevel(percentage);
  const riskScore    = mapRiskScore(percentage);
  const severity     = mapSeverity(percentage);

  // 1. Save the assessment record
  const assessmentRef = await addDoc(collection(db, COL_ASSESSMENTS), {
    userId:          userId || null,
    studentId:       studentId || userId || null,
    studentName:     studentName || null,
    assessmentType,
    assessmentTitle,
    score:           totalScore,
    maxScore,
    percentage:      Math.round(percentage),
    riskLevel:       riskLabel,
    riskCategory,
    answers,
    recommendations,
    createdAt:       serverTimestamp(),
  });
  analyzeAndStoreStudentRisk({
    studentId: studentId || userId,
    userId,
    studentName,
    source: 'self_assessment',
    text: `${assessmentTitle} score ${Math.round(percentage)}% ${riskLabel || ''}`,
    score: Math.round(percentage),
    metadata: { assessmentId: assessmentRef.id, assessmentType },
  }).catch(() => {});

  // 2. Upsert risk score document for this student
  try {
    const riskDocRef = doc(db, COL_RISK_SCORES, userId || assessmentRef.id);
    const existing   = await getDoc(riskDocRef);

    if (existing.exists()) {
      await setDoc(riskDocRef, {
        riskScore,
        riskLevel,
        lastAssessmentType: assessmentType,
        lastAssessmentDate:  serverTimestamp(),
        assessmentCount:     (existing.data().assessmentCount || 0) + 1,
        updatedAt:           serverTimestamp(),
      }, { merge: true });
    } else {
      await setDoc(riskDocRef, {
        userId:              userId || null,
        studentId:           studentId || userId || null,
        studentName:         studentName || null,
        riskScore,
        riskLevel,
        lastAssessmentType:  assessmentType,
        lastAssessmentDate:  serverTimestamp(),
        assessmentCount:     1,
        createdAt:           serverTimestamp(),
        updatedAt:           serverTimestamp(),
      });
    }
  } catch (err) {
    console.warn('selfAssessment: risk_scores write failed:', err?.message);
  }

  // 3. Create NLP alert if moderate or high concern
  if (shouldAlert(percentage)) {
    try {
      await addDoc(collection(db, COL_NLP_ALERTS), {
        alertType:       `${assessmentTitle} Alert`,
        message:         `${studentName || 'A student'} completed a ${assessmentTitle} and scored ${Math.round(percentage)}% (${riskLabel}).`,
        studentName:     studentName || 'Student',
        studentId:       studentId || userId || null,
        userId:          userId || null,
        severity,
        priority:        severity === 'critical' ? 'High' : 'Medium',
        source:          'self_assessment',
        assessmentType,
        percentage:      Math.round(percentage),
        status:          'Pending',
        createdAt:       serverTimestamp(),
      });
    } catch (err) {
      console.warn('selfAssessment: nlp_alerts write failed:', err?.message);
    }
  }

  // 4. Log to mental health analytics
  try {
    await addDoc(collection(db, COL_ANALYTICS), {
      type:            'self_assessment',
      assessmentType,
      riskLevel,
      riskCategory,
      percentage:      Math.round(percentage),
      userId:          userId || null,
      studentId:       studentId || userId || null,
      studentName:     studentName || null,
      createdAt:       serverTimestamp(),
    });
  } catch (err) {
    console.warn('selfAssessment: mental_health_analytics write failed:', err?.message);
  }

  return assessmentRef.id;
}
