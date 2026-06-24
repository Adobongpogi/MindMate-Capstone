/**
 * firestoreStudentCaseProfiles.js  Student Case Profiles module.
 *
 * Builds case profiles from live MindMate app data (users, mood logs, referrals,
 * NLP alerts, assessments, journals, appointments, MindSpace) and merges stored
 * counselor metadata from `student_case_profiles`.
 */

import {
  collection, onSnapshot, query, orderBy, setDoc,
  updateDoc, addDoc, deleteDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { getDepartmentLabel } from './departmentOptions';
import {
  RISK_LEVEL_STYLES as _RISK_LEVEL_STYLES,
  getRiskLevel as _getRiskLevel,
  fmtDate as _fmtDate,
  fmtDatetime as _fmtDatetime,
  computeRiskScore as computeMasterRiskScore,
} from './firestoreMaster';
import { computeFinalRiskScore } from './firestoreRiskScoring';
import {
  subscribeWellnessStudents, subscribeAllMoodLogs, subscribeAllReferrals,
  subscribeMasterStudents, subscribeRiskScores, subscribeNLPAlerts,
  mergeMasterStudentData, matchesStudent, filterStudentReferrals,
  filterStudentMoodLogs, filterStudentNlpAlerts, findRiskRecord,
  severityToScore, normalizeWellnessStudent,
} from './firestoreWellness';

const COL = 'student_case_profiles';

//  Style Maps 

export const CASE_STATUS_STYLES = {
  'Monitoring':            { text: 'text-blue-700',   bg: 'bg-blue-50',   border: 'border-blue-200'   },
  'Under Review':          { text: 'text-amber-700',  bg: 'bg-amber-50',  border: 'border-amber-200'  },
  'Counselor Assigned':    { text: 'text-purple-700', bg: 'bg-purple-50', border: 'border-purple-200' },
  'Appointment Scheduled': { text: 'text-teal-700',   bg: 'bg-teal-50',   border: 'border-teal-200'   },
  'Ongoing Intervention':  { text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
  'Resolved':              { text: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200'  },
  'Closed':                { text: 'text-slate-500',  bg: 'bg-slate-100', border: 'border-slate-200'  },
};

export const RISK_LEVEL_STYLES = _RISK_LEVEL_STYLES;

export const PRIORITY_STYLES = {
  Low:    { text: 'text-green-700',  bg: 'bg-green-50',  border: 'border-green-200'  },
  Medium: { text: 'text-amber-700',  bg: 'bg-amber-50',  border: 'border-amber-200'  },
  High:   { text: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-200' },
  Urgent: { text: 'text-red-700',    bg: 'bg-red-50',    border: 'border-red-200'    },
};

export const APPOINTMENT_STATUS_STYLES = {
  Upcoming:    { text: 'text-blue-700',  bg: 'bg-blue-50',  border: 'border-blue-200'  },
  Completed:   { text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
  Missed:      { text: 'text-red-700',   bg: 'bg-red-50',   border: 'border-red-200'   },
  Rescheduled: { text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200' },
};

export const INTERVENTION_STATUS_STYLES = {
  Planned:   { text: 'text-blue-700',  bg: 'bg-blue-50',  border: 'border-blue-200'  },
  Active:    { text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200' },
  Completed: { text: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200' },
  Cancelled: { text: 'text-red-700',   bg: 'bg-red-50',   border: 'border-red-200'   },
};

export const SEVERITY_STYLES = {
  Low:      { text: 'text-green-700',  bg: 'bg-green-100',  border: 'border-green-200'  },
  Moderate: { text: 'text-amber-700',  bg: 'bg-amber-100',  border: 'border-amber-200'  },
  High:     { text: 'text-orange-700', bg: 'bg-orange-100', border: 'border-orange-200' },
  Critical: { text: 'text-red-700',    bg: 'bg-red-100',    border: 'border-red-200'    },
};

export const TIMELINE_TYPE_CONFIG = {
  alert:       { color: 'bg-red-500',    light: 'bg-red-50',    label: 'NLP Alert'   },
  referral:    { color: 'bg-orange-500', light: 'bg-orange-50', label: 'Referral'    },
  mindspace:   { color: 'bg-teal-500',   light: 'bg-teal-50',   label: 'MindSpace'   },
  assessment:  { color: 'bg-blue-500',   light: 'bg-blue-50',   label: 'Assessment'  },
  counselor:   { color: 'bg-purple-500', light: 'bg-purple-50', label: 'Counselor'   },
  appointment: { color: 'bg-green-500',  light: 'bg-green-50',  label: 'Appointment' },
  case:        { color: 'bg-slate-400',  light: 'bg-slate-50',  label: 'Case'        },
  note:        { color: 'bg-indigo-500', light: 'bg-indigo-50', label: 'Note'        },
  mood:        { color: 'bg-amber-500',  light: 'bg-amber-50',  label: 'Mood'        },
};

export const fmtDate     = _fmtDate;
export const fmtDatetime = _fmtDatetime;
export const getRiskLevel = _getRiskLevel;

//  Internal helpers 

function tsMs(ts) {
  if (!ts) return 0;
  try {
    if (typeof ts?.toMillis === 'function') return ts.toMillis();
    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  } catch { return 0; }
}

function sortByNewest(items, tsKey = 'createdAt') {
  return [...items].sort((a, b) => {
    const ta = tsMs(a[tsKey] || a.timestamp || a.updatedAt || a.date);
    const tb = tsMs(b[tsKey] || b.timestamp || b.updatedAt || b.date);
    return tb - ta;
  });
}

function filterForStudent(items, student) {
  return (items || []).filter(item => matchesStudent(student, item));
}

function capitalizeSeverity(value) {
  const s = String(value || 'Low').toLowerCase();
  if (s === 'critical') return 'Critical';
  if (s === 'high') return 'High';
  if (s === 'medium' || s === 'moderate') return 'Moderate';
  return 'Low';
}

function mapAlertSource(source) {
  const map = {
    self_assessment: 'Self-Assessment',
    chatbot: 'Chatbot',
    journal: 'Journal',
    mood: 'Mood Logs',
    mindspace: 'MindSpace Post',
  };
  return map[source] || source || 'NLP Detection';
}

function mapApptStatus(status) {
  const v = String(status || '').toLowerCase();
  if (v === 'completed') return 'Completed';
  if (v === 'missed' || v === 'cancelled') return 'Missed';
  if (v === 'rescheduled') return 'Rescheduled';
  return 'Upcoming';
}

function avgMoodScore(logs) {
  const scores = logs.slice(0, 7).map(l => Number(l.moodScore) || 3).filter(n => !isNaN(n));
  return scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10
    : 3;
}

function moodRiskScore(logs) {
  const avg = avgMoodScore(logs);
  return Math.round((1 - avg / 5) * 100);
}

function referralRiskScore(referrals) {
  if (!referrals.length) return 0;
  const severityScore = {
    Critical: 90, High: 70, Moderate: 50, Low: 25,
  };
  const top = referrals.reduce((max, r) => {
    const s = severityScore[r.severity] || 25;
    return Math.max(max, s);
  }, 0);
  return Math.min(100, top + Math.max(0, referrals.length - 1) * 10);
}

function nlpRiskScore(alerts, riskRecord, journals) {
  if (riskRecord) {
    const chatbot = Number(riskRecord.chatbotScore) || 0;
    const journal = Number(riskRecord.journalScore) || 0;
    const parts = [chatbot, journal].filter(n => n > 0);
    if (parts.length) return Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
  }
  if (alerts.length) {
    const scores = alerts.map(a =>
      Number(a.riskScore) || severityToScore(a.severity) || severityToScore(a.priority)
    );
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  }
  const journalScores = journals
    .map(j => Number(j.nlpScore || j.riskScore || j.sentimentScore) || 0)
    .filter(n => n > 0);
  return journalScores.length
    ? Math.round(journalScores.reduce((a, b) => a + b, 0) / journalScores.length)
    : 0;
}

function assessmentRiskScore(assessments) {
  const latest = assessments[0];
  if (!latest) return 0;
  return Number(latest.percentage) || 0;
}

function mindSpaceRiskScore(posts) {
  const flagged = posts.filter(p => p.flagged || p.isFlagged || p.crisisDetected);
  if (!flagged.length) return 0;
  return Math.min(100, flagged.length * 30);
}

function computeProfileRiskScore(scores, riskRecord, moodLogs, referrals, alerts) {
  if (riskRecord?.finalRiskScore != null) return Number(riskRecord.finalRiskScore);
  if (
    riskRecord?.chatbotScore != null ||
    riskRecord?.journalScore != null ||
    riskRecord?.selfAssessmentScore != null
  ) {
    return computeFinalRiskScore(riskRecord);
  }
  const avgMood = avgMoodScore(moodLogs);
  const nlp = nlpRiskScore(alerts, riskRecord, []);
  return computeMasterRiskScore({
    chatbot: nlp,
    journal: scores.nlpScore,
    mood: scores.moodScore,
    selfAssessment: scores.selfAssessmentScore,
    teacherReferral: scores.teacherReferralScore,
    mindSpace: scores.mindSpaceScore,
  }) || Math.round(
    0.4 * (1 - avgMood / 5) * 100 +
    0.4 * nlp +
    0.2 * Math.min(referrals.length * 25, 100)
  );
}

function extractKeywords(alerts, journals) {
  const map = {};
  const addWord = (word, count = 1) => {
    const w = String(word || '').trim().toLowerCase();
    if (w.length > 2) map[w] = (map[w] || 0) + count;
  };

  alerts.forEach(a => {
    (a.keywords || []).forEach(kw => addWord(typeof kw === 'string' ? kw : kw?.word, 1));
    String(a.message || a.alertType || '')
      .split(/\W+/)
      .filter(w => ['stress', 'anxiety', 'sad', 'depressed', 'suicide', 'overwhelmed', 'burnout'].includes(w))
      .forEach(w => addWord(w, 1));
  });

  journals.forEach(j => {
    (j.tags || j.keywords || []).forEach(tag => addWord(String(tag).replace(/^#/, ''), 1));
  });

  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));
}

function buildRiskTrend(alerts, moodLogs) {
  const days = [];
  for (let i = 29; i >= 0; i -= 5) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push({
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      risk: 0,
      count: 0,
    });
  }

  alerts.forEach(a => {
    const ms = tsMs(a.createdAt);
    if (!ms) return;
    const ageDays = Math.floor((Date.now() - ms) / (24 * 60 * 60 * 1000));
    const bucket = days[Math.min(days.length - 1, Math.floor(ageDays / 5))];
    if (bucket) {
      bucket.risk += Number(a.riskScore) || severityToScore(a.severity);
      bucket.count++;
    }
  });

  moodLogs.forEach(l => {
    const ms = tsMs(l.timestamp || l.createdAt);
    if (!ms) return;
    const ageDays = Math.floor((Date.now() - ms) / (24 * 60 * 60 * 1000));
    const bucket = days[Math.min(days.length - 1, Math.floor(ageDays / 5))];
    if (bucket) {
      bucket.risk += Math.round((1 - (Number(l.moodScore) || 3) / 5) * 100);
      bucket.count++;
    }
  });

  return days.map(d => ({
    date: d.date,
    risk: d.count ? Math.round(d.risk / d.count) : 0,
  }));
}

function buildTimelineEvents({ alerts, referrals, assessments, appointments, notes, moodLogs, posts, studentName }) {
  const events = [];

  alerts.forEach(a => events.push({
    id: `alert-${a.id}`,
    type: 'alert',
    title: a.alertType || 'NLP Alert',
    description: a.message || `${studentName} triggered an NLP alert.`,
    severity: capitalizeSeverity(a.severity || a.priority),
    date: a.createdAt,
  }));

  referrals.forEach(r => events.push({
    id: `ref-${r.id}`,
    type: 'referral',
    title: `Teacher Referral  ${r.concernType || r.type || 'Concern'}`,
    description: r.observationReport || r.observation || r.description || '',
    severity: capitalizeSeverity(r.severity),
    date: r.createdAt || r.date,
  }));

  assessments.forEach(a => events.push({
    id: `assess-${a.id}`,
    type: 'assessment',
    title: a.assessmentTitle || a.assessmentType || 'Self-Assessment',
    description: `Scored ${a.percentage ?? a.score ?? 0}% (${a.riskLevel || a.riskLabel || ''})`,
    severity: capitalizeSeverity(a.severity || (Number(a.percentage) >= 76 ? 'High' : Number(a.percentage) >= 51 ? 'Moderate' : 'Low')),
    date: a.createdAt,
  }));

  appointments.forEach(a => events.push({
    id: `appt-${a.id}`,
    type: 'appointment',
    title: a.type || a.sessionType || 'Counseling Session',
    description: `Status: ${mapApptStatus(a.status)} with ${a.counselor || 'counselor'}`,
    date: a.createdAt || a.date,
  }));

  notes.forEach(n => events.push({
    id: `note-${n.id}`,
    type: 'note',
    title: n.title || 'Counselor Note',
    description: n.body || n.note || '',
    date: n.createdAt,
  }));

  moodLogs.filter(l => (Number(l.moodScore) || 3) <= 2).forEach(l => events.push({
    id: `mood-${l.id}`,
    type: 'mood',
    title: `Low Mood Check-in (${l.moodType || 'Sad'})`,
    description: l.notes || `Mood score: ${l.moodScore || 2}/5`,
    date: l.timestamp || l.createdAt,
  }));

  posts.filter(p => p.flagged || p.isFlagged || p.crisisDetected).forEach(p => events.push({
    id: `ms-${p.id}`,
    type: 'mindspace',
    title: 'Flagged MindSpace Post',
    description: p.content || p.text || p.body || '',
    severity: 'High',
    date: p.createdAt,
  }));

  return sortByNewest(events, 'date');
}

function shouldCreateCaseProfile({
  stored, referrals, alerts, assessments, riskScore, posts, moodLogs,
}) {
  if (stored) return true;
  if (referrals.length) return true;
  if (alerts.length) return true;
  if (assessments.some(a => Number(a.percentage) >= 51)) return true;
  if (riskScore >= 30) return true;
  if (posts.some(p => p.flagged || p.isFlagged || p.crisisDetected)) return true;
  if (moodLogs.filter(l => (Number(l.moodScore) || 3) <= 2).length >= 3) return true;
  return false;
}

function inferCaseStatus(riskScore, storedStatus, referrals, alerts, appointments) {
  if (storedStatus) return storedStatus;
  if (appointments.some(a => mapApptStatus(a.status) === 'Upcoming')) return 'Appointment Scheduled';
  if (riskScore >= 75) return 'Counselor Assigned';
  if (riskScore >= 50) return 'Under Review';
  if (referrals.length || alerts.length) return 'Monitoring';
  return 'Monitoring';
}

function mapStoredNotes(notes) {
  return notes.map(n => ({
    id: n.id,
    title: n.title || (n.note ? n.note.slice(0, 48) + (n.note.length > 48 ? '' : '') : 'Counselor Note'),
    body: n.body || n.note || '',
    priority: n.priority || 'Medium',
    author: n.author || n.authorName || 'Counselor Admin',
    createdAt: n.createdAt,
  }));
}

function buildCaseProfile(student, data, storedProfiles) {
  const studentKey = String(student.id);
  const stored = (storedProfiles || []).find(p =>
    String(p.studentId) === studentKey ||
    String(p.studentId) === String(student.studentId) ||
    String(p.id) === studentKey
  );

  const moodLogs     = filterStudentMoodLogs(data.moodLogs, student);
  const referrals    = filterStudentReferrals(data.referrals, student);
  const alerts       = filterStudentNlpAlerts(data.nlpAlerts, student);
  const assessments = sortByNewest(filterForStudent(data.assessments, student));
  const journals     = sortByNewest(filterForStudent(data.journals, student));
  const appointments = sortByNewest(filterForStudent(data.appointments, student));
  const notes        = sortByNewest(filterForStudent(data.notes, student));
  const posts        = sortByNewest(filterForStudent(data.mindspacePosts, student));
  const riskRecord   = findRiskRecord(data.riskScores, student);

  const moodScore            = moodRiskScore(moodLogs);
  const nlpScore             = nlpRiskScore(alerts, riskRecord, journals);
  const selfAssessmentScore  = assessmentRiskScore(assessments);
  const teacherReferralScore = referralRiskScore(referrals);
  const mindSpaceScore       = mindSpaceRiskScore(posts);

  const componentScores = {
    moodScore, nlpScore, selfAssessmentScore, teacherReferralScore, mindSpaceScore,
  };
  const riskScore = computeProfileRiskScore(
    componentScores, riskRecord, moodLogs, referrals, alerts
  );
  const riskLevel = getRiskLevel(riskScore);

  if (!shouldCreateCaseProfile({
    stored, referrals, alerts, assessments, riskScore, posts, moodLogs,
  })) {
    return null;
  }

  const keywords = extractKeywords(alerts, journals);
  const latestAlert = alerts[0];
  const latestAssessment = assessments[0];

  const alertHistory = alerts.map(a => ({
    id: a.id,
    date: a.createdAt,
    source: mapAlertSource(a.source),
    alertType: a.alertType || 'NLP Alert',
    severity: capitalizeSeverity(a.severity || a.priority),
    riskScore: Number(a.riskScore) || severityToScore(a.severity),
    status: a.status || 'New',
  }));

  const teacherReferrals = referrals.map(r => ({
    id: r.id,
    teacherName: r.teacherName || r.referredBy || 'Teacher',
    department: getDepartmentLabel(r, ''),
    type: r.concernType || r.type || 'Concern',
    severity: capitalizeSeverity(r.severity),
    description: r.observationReport || r.observation || r.notes || r.reason || '',
    date: r.createdAt || r.date,
    status: r.status || 'New',
  }));

  const mappedAppointments = appointments.map(a => ({
    id: a.id,
    type: a.type || a.sessionType || 'Counseling Session',
    counselor: a.counselor || 'Counselor',
    date: a.createdAt || a.date,
    status: mapApptStatus(a.status),
    notes: a.notes || '',
  }));

  const counselorNotes = mapStoredNotes(notes);
  const timelineEvents = buildTimelineEvents({
    alerts, referrals, assessments, appointments: mappedAppointments,
    notes: counselorNotes, moodLogs, posts, studentName: student.name,
  });

  const flaggedPosts = posts.filter(p => p.flagged || p.isFlagged || p.crisisDetected);

  return {
    id: stored?.id || `case-${studentKey}`,
    studentId: studentKey,
    studentName: student.name,
    studentNumber: student.studentId || studentKey,
    department: getDepartmentLabel(student, ''),
    course: getDepartmentLabel(student, ''),
    yearLevel: student.yearLevel || '',
    section: stored?.section || '',
    email: student.email || '',
    profilePhoto: student.avatar,
    riskLevel,
    riskScore,
    moodScore,
    nlpScore,
    selfAssessmentScore,
    teacherReferralScore,
    mindSpaceScore,
    caseStatus: inferCaseStatus(
      riskScore,
      stored?.caseStatus,
      referrals,
      alerts,
      mappedAppointments
    ),
    assignedCounselor: stored?.assignedCounselor || mappedAppointments[0]?.counselor || null,
    interventionPlan: stored?.interventionPlan || null,
    trends: {
      mood: moodScore >= 50 ? 'Declining' : moodScore >= 30 ? 'Stable' : 'Improving',
      nlp: nlpScore >= 50 ? 'Declining' : 'Stable',
      selfAssessment: selfAssessmentScore >= 50 ? 'Declining' : 'Stable',
      teacherReferral: teacherReferralScore >= 50 ? 'Declining' : 'Stable',
      mindSpace: mindSpaceScore >= 50 ? 'Declining' : 'Stable',
    },
    nlpFindings: {
      keywords,
      totalOccurrences: keywords.reduce((s, k) => s + k.count, 0),
      sources: [...new Set(alerts.map(a => mapAlertSource(a.source)))],
      recentTrigger: latestAlert ? {
        message: latestAlert.message || latestAlert.alertType || '',
        source: mapAlertSource(latestAlert.source),
        date: latestAlert.createdAt,
      } : null,
    },
    alertHistory,
    teacherReferrals,
    selfAssessment: latestAssessment ? {
      totalScore: Number(latestAssessment.percentage) || 0,
      completedAt: latestAssessment.createdAt,
      categories: {
        primary: {
          label: latestAssessment.assessmentTitle || latestAssessment.assessmentType || 'Wellness',
          score: Number(latestAssessment.score) || 0,
          max: Number(latestAssessment.maxScore) || 100,
          level: latestAssessment.riskLevel || latestAssessment.riskLabel || getRiskLevel(Number(latestAssessment.percentage) || 0),
        },
      },
    } : null,
    mindSpaceActivity: {
      totalPosts: posts.length,
      totalComments: 0,
      flaggedPosts: flaggedPosts.length,
      flaggedComments: 0,
      riskActivityCount: flaggedPosts.length,
      recentPosts: posts.slice(0, 5).map(p => ({
        text: p.content || p.text || p.body || '',
        sentiment: p.sentiment || (p.flagged ? 'Negative' : 'Neutral'),
        flagged: !!(p.flagged || p.isFlagged || p.crisisDetected),
        date: p.createdAt,
        riskLevel: getRiskLevel(mindSpaceScore),
      })),
    },
    appointments: mappedAppointments,
    counselorNotes,
    timelineEvents,
    riskTrend: buildRiskTrend(alerts, moodLogs),
    updatedAt: stored?.updatedAt || riskRecord?.updatedAt || moodLogs[0]?.timestamp || student.updatedAt,
    createdAt: stored?.createdAt || student.createdAt,
    _isStored: !!stored,
  };
}

export function buildCaseProfilesFromAppData(data) {
  const students = mergeMasterStudentData(data.users || [], data.masterStudents || []);
  const profiles = students
    .map(student => buildCaseProfile(student, data, data.storedProfiles))
    .filter(Boolean);
  return sortByNewest(profiles, 'updatedAt');
}

//  Raw collection subscriptions 

function subscribeCollection(col, onData, onError, mapper = d => d) {
  try {
    return onSnapshot(
      collection(db, col),
      snap => onData(snap.docs.map(d => mapper({ id: d.id, ...d.data() }))),
      err => { console.warn(`${col}:`, err?.code || err?.message); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); return () => {}; }
}

function subscribeStoredCaseProfiles(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, COL), orderBy('updatedAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
      err => { console.warn('student_case_profiles:', err?.code || err?.message); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); return () => {}; }
}

//  Composite subscription 

export function subscribeStudentCaseProfiles(onData, onError) {
  const state = {
    users: [], masterStudents: [], moodLogs: [], referrals: [],
    nlpAlerts: [], riskScores: [], assessments: [], journals: [],
    appointments: [], notes: [], mindspacePosts: [], storedProfiles: [],
  };

  const emit = () => onData(buildCaseProfilesFromAppData(state));

  const unsubs = [
    subscribeWellnessStudents(d => { state.users = d; emit(); }, onError),
    subscribeMasterStudents(d => { state.masterStudents = d; emit(); }, onError),
    subscribeAllMoodLogs(d => { state.moodLogs = d; emit(); }, onError),
    subscribeAllReferrals(d => { state.referrals = d; emit(); }, onError),
    subscribeNLPAlerts(d => { state.nlpAlerts = d; emit(); }, onError),
    subscribeRiskScores(d => { state.riskScores = d; emit(); }, onError),
    subscribeCollection('self_assessments', d => { state.assessments = sortByNewest(d); emit(); }, onError),
    subscribeCollection('journal_entries', d => { state.journals = sortByNewest(d); emit(); }, onError),
    subscribeCollection('appointments', d => { state.appointments = sortByNewest(d); emit(); }, onError),
    subscribeCollection('counselorNotes', d => { state.notes = sortByNewest(d); emit(); }, onError),
    subscribeCollection('mindspace_posts', d => { state.mindspacePosts = sortByNewest(d); emit(); }, onError),
    subscribeStoredCaseProfiles(d => { state.storedProfiles = d; emit(); }, onError),
  ];

  return () => unsubs.forEach(u => { try { u(); } catch {} });
}

//  Write Operations 

async function upsertStoredProfile(profileId, studentId, data) {
  await setDoc(doc(db, COL, profileId), {
    studentId,
    ...data,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function updateCaseStatus(id, status, studentId) {
  const profileId = id.startsWith('case-') ? id : id;
  await upsertStoredProfile(profileId, studentId || id.replace(/^case-/, ''), { caseStatus: status });
}

export async function updateCaseProfile(id, data, studentId) {
  const profileId = id.startsWith('case-') ? id : id;
  await upsertStoredProfile(profileId, studentId || data.studentId || id.replace(/^case-/, ''), data);
}

export async function createCaseProfile(data) {
  return addDoc(collection(db, COL), {
    ...data,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function saveCounselorCaseNote(studentId, { title, body, priority, author }) {
  return addDoc(collection(db, 'counselorNotes'), {
    studentId,
    title,
    note: body,
    body,
    priority: priority || 'Medium',
    authorName: author || 'Counselor Admin',
    author: author || 'Counselor Admin',
    createdAt: serverTimestamp(),
  });
}

export async function updateCounselorCaseNote(noteId, { title, body, priority }) {
  return updateDoc(doc(db, 'counselorNotes', noteId), {
    title,
    note: body,
    body,
    priority,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCounselorCaseNote(noteId) {
  return deleteDoc(doc(db, 'counselorNotes', noteId));
}

