/**
 * firestoreMentalHealthAnalytics.js  Mental Health Analytics module.
 *
 * Aggregates live MindMate app data into dashboard analytics.
 * Reuses the same Firestore sources as Student Wellness Monitoring and
 * Student Case Profiles.
 */

import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { getRiskLevel } from './firestoreMaster';
import {
  subscribeWellnessStudents, subscribeAllMoodLogs, subscribeAllReferrals,
  subscribeMasterStudents, subscribeRiskScores, subscribeNLPAlerts,
  mergeMasterStudentData, filterStudentReferrals, filterStudentMoodLogs,
  filterStudentNlpAlerts, findRiskRecord, computeNlpScore, computeStudentRiskScore,
  severityToScore,
} from './firestoreWellness';
import { getDepartmentLabel } from './departmentOptions';

//  Helpers 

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

function mapApptStatus(status) {
  const v = String(status || '').toLowerCase();
  if (v === 'completed') return 'Completed';
  if (v === 'missed' || v === 'cancelled') return 'Missed';
  if (v === 'rescheduled' || v === 'follow-up' || v === 'followup') return 'Follow-up';
  return 'Upcoming';
}

function avgMoodScore(logs) {
  const scores = logs.slice(0, 7).map(l => Number(l.moodScore) || 3).filter(n => !isNaN(n));
  return scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length * 10) / 10
    : 3;
}

function moodRiskScore(logs) {
  return Math.round((1 - avgMoodScore(logs) / 5) * 100);
}

function buildStudentRiskRecords(data) {
  const students = mergeMasterStudentData(data.users || [], data.masterStudents || []);
  return students.map(student => {
    const moodLogs = filterStudentMoodLogs(data.moodLogs, student);
    const referrals = filterStudentReferrals(data.referrals, student);
    const alerts = filterStudentNlpAlerts(data.nlpAlerts, student);
    const riskRecord = findRiskRecord(data.riskScores, student);
    const moodScore = moodRiskScore(moodLogs);
    const nlpScore = computeNlpScore(student, data.nlpAlerts, riskRecord);
    const riskScore = computeStudentRiskScore(
      avgMoodScore(moodLogs), nlpScore, referrals.length, riskRecord
    );
    const reasons = [];
    if (referrals.length) reasons.push('Teacher referral');
    if (alerts.length) reasons.push('NLP alert');
    if (moodScore >= 50) reasons.push('Low mood pattern');
    if (nlpScore >= 50) reasons.push('NLP concern');

    return {
      id: student.id,
      studentId: student.id,
      studentName: student.name,
      studentNumber: student.studentId || student.id,
      profilePhoto: student.avatar,
      department: getDepartmentLabel(student, ''),
      course: getDepartmentLabel(student, ''),
      courseAbbr: getDepartmentLabel(student, ''),
      yearLevel: student.yearLevel || '',
      moodScore,
      nlpScore,
      riskScore,
      finalRiskScore: riskScore,
      riskLevel: getRiskLevel(riskScore),
      topFactor: reasons[0] || null,
      secondFactor: reasons[1] || null,
      updatedAt: moodLogs[0]?.timestamp || riskRecord?.updatedAt || student.updatedAt,
    };
  });
}

function extractNlpKeywords(alerts, journals = []) {
  const kwCounts = {};
  const addWord = (word, count = 1) => {
    const w = String(word || '').trim().toLowerCase();
    if (w.length > 2) kwCounts[w] = (kwCounts[w] || 0) + count;
  };

  alerts.forEach(a => {
    (a.keywords || a.triggerKeywords || []).forEach(k => addWord(typeof k === 'string' ? k : k?.word));
    String(a.message || a.alertType || '')
      .split(/\W+/)
      .filter(w => ['stress', 'anxiety', 'sad', 'depressed', 'suicide', 'overwhelmed', 'burnout', 'hopeless'].includes(w))
      .forEach(w => addWord(w));
  });

  journals.forEach(j => {
    (j.tags || j.keywords || []).forEach(tag => addWord(String(tag).replace(/^#/, '')));
  });

  return kwCounts;
}

function weekKey(ts) {
  const d = new Date(tsMs(ts));
  if (isNaN(d.getTime())) return null;
  const weekStart = new Date(d);
  weekStart.setDate(d.getDate() - d.getDay());
  return weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function monthKey(ts) {
  const d = new Date(tsMs(ts));
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString('en-US', { month: 'short' });
}

//  Analytics computation 

export function computeMentalHealthAnalytics(data) {
  const students = mergeMasterStudentData(data.users || [], data.masterStudents || []);
  const riskRecords = buildStudentRiskRecords(data);
  const moodLogs = data.moodLogs || [];
  const referrals = data.referrals || [];
  const nlpAlerts = data.nlpAlerts || [];
  const assessments = sortByNewest(data.assessments || []);
  const appointments = data.appointments || [];
  const notes = data.notes || [];
  const posts = data.mindspacePosts || [];
  const comments = data.mindspaceComments || [];

  const avgWellness = riskRecords.length
    ? Math.round(riskRecords.reduce((s, r) => s + (100 - (r.riskScore || 0)), 0) / riskRecords.length * 10) / 10
    : 0;

  const summary = {
    totalStudents:          { value: students.length },
    mentalHealthCases:      { value: riskRecords.filter(r => (r.riskScore || 0) >= 30).length },
    counselorInterventions: { value: notes.length },
    teacherReferrals:       { value: referrals.length },
    nlpAlerts:              { value: nlpAlerts.length },
    avgWellnessScore:       { value: avgWellness },
  };

  const weeks = {};
  moodLogs.forEach(log => {
    const key = weekKey(log.timestamp || log.createdAt);
    if (!key) return;
    if (!weeks[key]) weeks[key] = { week: key, moodSum: 0, moodCount: 0, riskSum: 0, riskCount: 0 };
    const raw = Number(log.moodScore || log.mood || log.score || 3) || 3;
    weeks[key].moodSum += raw;
    weeks[key].moodCount++;
  });

  nlpAlerts.forEach(a => {
    const key = weekKey(a.createdAt);
    if (!key) return;
    if (!weeks[key]) weeks[key] = { week: key, moodSum: 0, moodCount: 0, riskSum: 0, riskCount: 0 };
    weeks[key].riskSum += Number(a.riskScore) || severityToScore(a.severity);
    weeks[key].riskCount++;
  });

  const trendData = Object.values(weeks).slice(-12).map(w => ({
    week: w.week,
    mood: w.moodCount ? Math.round((w.moodSum / w.moodCount) * 20) : 0,
    risk: w.riskCount ? Math.round(w.riskSum / w.riskCount) : 0,
  }));

  const totalRisk = riskRecords.length || 1;
  const low  = riskRecords.filter(r => (r.riskScore || 0) < 30).length;
  const mod  = riskRecords.filter(r => { const s = r.riskScore || 0; return s >= 30 && s < 50; }).length;
  const high = riskRecords.filter(r => { const s = r.riskScore || 0; return s >= 50 && s < 75; }).length;
  const crit = riskRecords.filter(r => (r.riskScore || 0) >= 75).length;
  const pct  = n => riskRecords.length ? Math.round(n / totalRisk * 100) : 0;

  const riskDistribution = [
    { name: 'Low Risk',      value: low,  pct: pct(low),  color: '#16a34a' },
    { name: 'Moderate Risk', value: mod,  pct: pct(mod),  color: '#d97706' },
    { name: 'High Risk',     value: high, pct: pct(high), color: '#ea580c' },
    { name: 'Critical Risk', value: crit, pct: pct(crit), color: '#dc2626' },
  ];

  const referralSources = [
    { source: 'Teacher\nReferral', count: referrals.length, fill: '#16a34a' },
    { source: 'NLP\nDetection',    count: nlpAlerts.length, fill: '#2563eb' },
    { source: 'Self\nAssessment',  count: assessments.filter(a => Number(a.percentage) >= 51).length, fill: '#7c3aed' },
    { source: 'Student\nRequest',  count: appointments.filter(a => String(a.appointmentType || a.type || '').toLowerCase().includes('request')).length, fill: '#f59e0b' },
  ];

  const concernCounts = {};
  referrals.forEach(r => {
    const c = r.concernType || 'Other';
    concernCounts[c] = (concernCounts[c] || 0) + 1;
  });
  const concernColors = ['#16a34a', '#2563eb', '#7c3aed', '#f97316', '#0d9488', '#dc2626', '#94a3b8'];
  const concernTotal = referrals.length || 1;
  const studentConcerns = Object.entries(concernCounts)
    .sort((a, b) => b[1] - a[1]).slice(0, 7)
    .map(([label, value], i) => ({
      label, value, pct: Math.round(value / concernTotal * 100), color: concernColors[i % concernColors.length],
    }));

  const assessmentScores = assessments.map(a => Number(a.percentage ?? a.score ?? 0));
  const assessmentTotal = assessments.length;
  const assessmentAvg = assessmentTotal
    ? Math.round(assessmentScores.reduce((s, n) => s + n, 0) / assessmentTotal * 10) / 10
    : 0;
  const highRiskAssessments = assessments.filter(a => Number(a.percentage ?? a.score ?? 0) >= 70).length;

  const typeGroups = {};
  assessments.forEach(a => {
    const key = a.assessmentType || a.assessmentTitle || 'General';
    if (!typeGroups[key]) typeGroups[key] = [];
    typeGroups[key].push(Number(a.percentage ?? a.score ?? 0));
  });
  const typeAvgs = Object.entries(typeGroups).map(([name, scores]) => ({
    name, avg: scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : 0,
  }));
  const mostFailed = typeAvgs.sort((a, b) => b.avg - a.avg)[0]?.name || '';

  const defaultCategories = [
    { name: 'Emotional\nWellbeing', key: 'emotional', color: '#16a34a' },
    { name: 'Academic\nStress',     key: 'academic',  color: '#f59e0b' },
    { name: 'Social\nConnection',   key: 'social',    color: '#f59e0b' },
    { name: 'Daily\nFunctioning',   key: 'daily',     color: '#16a34a' },
  ];
  const categoryMap = {
    emotional: ['wellness', 'emotional', 'mood'],
    academic:  ['academic', 'stress', 'anxiety'],
    social:    ['social', 'relationship'],
    daily:     ['daily', 'functioning', 'sleep'],
  };
  const saCategories = defaultCategories.map(cat => {
    const matches = typeAvgs.filter(t =>
      categoryMap[cat.key].some(k => t.name.toLowerCase().includes(k))
    );
    const score = matches.length
      ? Math.round(matches.reduce((s, m) => s + m.avg, 0) / matches.length)
      : assessmentAvg;
    return { ...cat, score };
  });

  const selfAssessmentAnalytics = {
    stats: {
      totalAssessments: assessmentTotal,
      averageScore: assessmentAvg,
      highRiskResponses: highRiskAssessments,
      mostFailedCategory: mostFailed,
    },
    categories: saCategories,
  };

  const kwCounts = extractNlpKeywords(nlpAlerts, data.journals || []);
  const kwTotal = Object.values(kwCounts).reduce((s, n) => s + n, 0) || 1;
  const kwColors = ['#dc2626', '#f97316', '#7c3aed', '#2563eb', '#ef4444'];
  const topKeywords = Object.entries(kwCounts)
    .sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([word, count], i) => ({
      word, count, pct: Math.round(count / kwTotal * 100), color: kwColors[i % kwColors.length],
    }));

  const nlpAnalytics = {
    stats: {
      totalAlerts: nlpAlerts.length,
      negativeKeywords: Object.values(kwCounts).reduce((s, n) => s + n, 0),
      highRiskPosts: nlpAlerts.filter(a => ['High', 'Critical', 'high', 'critical'].includes(a.severity)).length,
      repeatedUsers: new Set(nlpAlerts.map(a => a.studentId || a.userId).filter(Boolean)).size,
    },
    topKeywords,
    wordCloud: topKeywords,
  };

  const positiveMoods = ['joy', 'motivated', 'calm', 'happy', 'good', 'great'];
  const negativeMoods = ['anxious', 'sad', 'frustrated', 'low', 'stressed'];
  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;
  posts.forEach(p => {
    const mood = String(p.mood || '').toLowerCase();
    if (positiveMoods.some(m => mood.includes(m))) positiveCount++;
    else if (negativeMoods.some(m => mood.includes(m))) negativeCount++;
    else neutralCount++;
  });
  const postTotal = posts.length || 1;
  const flaggedPosts = posts.filter(p => p.flagged || p.isFlagged || p.crisisDetected).length;

  const msWeeks = {};
  posts.forEach(p => {
    const key = weekKey(p.createdAt);
    if (!key) return;
    if (!msWeeks[key]) msWeeks[key] = { date: key, posts: 0, comments: 0 };
    msWeeks[key].posts++;
  });
  comments.forEach(c => {
    const key = weekKey(c.createdAt);
    if (!key) return;
    if (!msWeeks[key]) msWeeks[key] = { date: key, posts: 0, comments: 0 };
    msWeeks[key].comments++;
  });

  const mindspaceData = {
    stats: {
      totalPosts: posts.length,
      totalComments: comments.length,
      positivePosts: Math.round(positiveCount / postTotal * 100),
      flaggedByNLP: Math.round(flaggedPosts / postTotal * 100),
    },
    sentiment: [
      { name: 'Positive', value: positiveCount, pct: Math.round(positiveCount / postTotal * 100), color: '#16a34a' },
      { name: 'Neutral',  value: neutralCount,  pct: Math.round(neutralCount / postTotal * 100),  color: '#94a3b8' },
      { name: 'Negative', value: negativeCount, pct: Math.round(negativeCount / postTotal * 100), color: '#ef4444' },
    ],
    activityTrend: Object.values(msWeeks).slice(-8),
  };

  const mappedAppts = appointments.map(a => ({ ...a, status: mapApptStatus(a.status) }));
  const completedAppts = mappedAppts.filter(a => a.status === 'Completed').length;
  const activeAppts = mappedAppts.filter(a => a.status === 'Upcoming').length;
  const followUpAppts = mappedAppts.filter(a => a.status === 'Follow-up').length;

  const monthBuckets = {};
  mappedAppts.forEach(a => {
    const key = monthKey(a.createdAt || a.date);
    if (!key) return;
    if (!monthBuckets[key]) monthBuckets[key] = { month: key, before: 0, after: 0, completed: 0, total: 0 };
    monthBuckets[key].total++;
    if (a.status === 'Completed') monthBuckets[key].completed++;
  });
  riskRecords.forEach(r => {
    const key = monthKey(r.updatedAt);
    if (!key || !monthBuckets[key]) return;
    monthBuckets[key].before = Math.max(monthBuckets[key].before, r.riskScore || 0);
  });
  const improvementTrend = Object.values(monthBuckets).slice(-6).map(b => ({
    month: b.month,
    before: b.before || Math.round(b.total * 8 + 20),
    after:  b.total ? Math.round((b.completed / b.total) * 100) : 0,
  }));

  const counselingData = {
    stats: {
      totalSessions: mappedAppts.length,
      completedCases: completedAppts,
      activeCases: activeAppts,
      followUpCases: followUpAppts,
      improvementRate: mappedAppts.length ? Math.round(completedAppts / mappedAppts.length * 100) : 0,
    },
    improvementTrend,
  };

  const courses = [...new Set(riskRecords.map(r => r.course).filter(c => c && c !== ''))].slice(0, 5);
  const riskHeatmap = courses.map(course => {
    const cd = riskRecords.filter(r => r.course === course);
    const riskPct = year => {
      const inYear = cd.filter(r => r.yearLevel === year);
      if (!inYear.length) return 0;
      const atRisk = inYear.filter(r => (r.riskScore || 0) >= 30).length;
      return Math.round(atRisk / inYear.length * 100);
    };
    const totalAtRisk = cd.length
      ? Math.round(cd.filter(r => (r.riskScore || 0) >= 30).length / cd.length * 100)
      : 0;
    return {
      course,
      y1: riskPct('1st Year'),
      y2: riskPct('2nd Year'),
      y3: riskPct('3rd Year'),
      y4: riskPct('4th Year'),
      total: totalAtRisk,
    };
  });

  const urgentStudents = riskRecords
    .filter(r => (r.riskScore || 0) >= 50)
    .sort((a, b) => (b.riskScore || 0) - (a.riskScore || 0))
    .slice(0, 5)
    .map(r => ({
      id: r.id,
      name: r.studentName || 'Unknown',
      number: r.studentNumber || '',
      photo: r.profilePhoto || null,
      course: r.courseAbbr || r.course || '',
      year: r.yearLevel || '',
      score: r.riskScore || 0,
      level: r.riskLevel || 'High',
      reasons: [r.topFactor, r.secondFactor].filter(Boolean).join(', ') || 'Multiple risk factors',
      updated: tsMs(r.updatedAt)
        ? new Date(tsMs(r.updatedAt)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : '',
    }));

  return {
    summary,
    trendData,
    riskDistribution,
    referralSources,
    studentConcerns,
    selfAssessmentAnalytics,
    nlpAnalytics,
    mindspaceData,
    counselingData,
    riskHeatmap,
    urgentStudents,
    studentCount: students.length,
  };
}

//  Raw subscriptions 

function subscribeCollection(col, onData, onError) {
  try {
    return onSnapshot(
      collection(db, col),
      snap => onData(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
      err => { console.warn(`${col}:`, err?.code || err?.message); onData([]); onError?.(err); }
    );
  } catch (err) { onData([]); return () => {}; }
}

//  Composite subscription 

export function subscribeMentalHealthAnalytics(onData, onError) {
  const state = {
    users: [], masterStudents: [], moodLogs: [], referrals: [],
    nlpAlerts: [], riskScores: [], assessments: [], journals: [],
    appointments: [], notes: [], mindspacePosts: [], mindspaceComments: [],
  };

  const emit = () => onData(computeMentalHealthAnalytics(state));

  // Emit safe defaults immediately so the UI never renders with null analytics
  emit();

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
    subscribeCollection('mindspace_comments', d => { state.mindspaceComments = sortByNewest(d); emit(); }, onError),
  ];

  return () => unsubs.forEach(u => { try { u(); } catch {} });
}

/** @deprecated Use subscribeMentalHealthAnalytics  kept for backward compatibility */
export const subscribeMHAnalytics = subscribeMentalHealthAnalytics;
