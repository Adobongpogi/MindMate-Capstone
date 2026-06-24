/**
 * firestoreRiskScoring.js  Automatic Risk Scoring module.
 *
 * Reads risk score records from the Firestore `risk_scores` collection.
 * All student demographic data is resolved from the `students` collection
 * via studentId  no locally hardcoded student records.
 *
 * Risk score formula and thresholds are defined in firestoreMaster.js and
 * shared across all wellness modules.
 */

import {
  collection, onSnapshot, query, orderBy,
  updateDoc, doc, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  RISK_LEVEL_STYLES as _RISK_LEVEL_STYLES,
  getRiskLevel as _getRiskLevel,
  computeRiskScore as _computeRiskScore,
  fmtDate as _fmtDate,
  fmtDatetime as _fmtDatetime,
} from './firestoreMaster';

const COL = 'risk_scores';

//  Style Maps 

export const RISK_LEVEL_STYLES = {
  ..._RISK_LEVEL_STYLES,
  // Add hex alias `color` so chart components that expect `.color` still work.
  ...Object.fromEntries(
    Object.entries(_RISK_LEVEL_STYLES).map(([k, v]) => [k, { ...v, color: v.hex }])
  ),
};
// Merge overrides back so original keys resolve correctly
Object.assign(RISK_LEVEL_STYLES, {
  Low:      { ..._RISK_LEVEL_STYLES.Low,      color: _RISK_LEVEL_STYLES.Low.hex      },
  Moderate: { ..._RISK_LEVEL_STYLES.Moderate, color: _RISK_LEVEL_STYLES.Moderate.hex },
  High:     { ..._RISK_LEVEL_STYLES.High,     color: _RISK_LEVEL_STYLES.High.hex     },
  Critical: { ..._RISK_LEVEL_STYLES.Critical, color: _RISK_LEVEL_STYLES.Critical.hex },
});

export const SOURCE_META = [
  { key: 'chatbotScore',         label: 'Chatbot NLP',        weight: 20, color: '#16a34a', bg: 'bg-green-500'  },
  { key: 'journalScore',         label: 'Journal NLP',        weight: 15, color: '#7c3aed', bg: 'bg-purple-600' },
  { key: 'moodScore',            label: 'Mood Logs',          weight: 10, color: '#d97706', bg: 'bg-amber-500'  },
  { key: 'selfAssessmentScore',  label: 'Self Assessment',    weight: 25, color: '#2563eb', bg: 'bg-blue-600'   },
  { key: 'teacherReferralScore', label: 'Teacher Referral',   weight: 15, color: '#ea580c', bg: 'bg-orange-500' },
  { key: 'mindSpaceScore',       label: 'MindSpace Activity', weight: 15, color: '#0d9488', bg: 'bg-teal-600'   },
];

//  Helpers 

export const computeFinalRiskScore = (s) => _computeRiskScore({
  chatbot:         s.chatbotScore         || 0,
  journal:         s.journalScore         || 0,
  mood:            s.moodScore            || 0,
  selfAssessment:  s.selfAssessmentScore  || 0,
  teacherReferral: s.teacherReferralScore || 0,
  mindSpace:       s.mindSpaceScore       || 0,
});

export const scoreToRiskLevel = _getRiskLevel;
export const fmtDate          = _fmtDate;
export const fmtDatetime      = _fmtDatetime;

export function scoreTextColor(score) {
  if (score >= 75) return 'text-red-600 font-bold';
  if (score >= 50) return 'text-orange-600 font-semibold';
  if (score >= 30) return 'text-amber-600 font-medium';
  return 'text-green-600';
}

//  Analytics Aggregation 
// Computes summary analytics from a live array of risk score records.

export function aggregateRiskAnalytics(records) {
  if (!records.length) {
    return {
      summary: { totalScored: 0, lowRisk: 0, moderateRisk: 0, highRisk: 0, criticalRisk: 0, avgScore: 0 },
      riskDistribution: [
        { name: 'Low Risk (029)',        value: 0, color: '#16a34a', pct: 0 },
        { name: 'Moderate Risk (3049)',  value: 0, color: '#d97706', pct: 0 },
        { name: 'High Risk (5074)',      value: 0, color: '#ea580c', pct: 0 },
        { name: 'Critical Risk (75100)', value: 0, color: '#dc2626', pct: 0 },
      ],
      riskTrend:      [],
      topRiskFactors: [],
    };
  }

  const total = records.length;
  const low      = records.filter(r => (r.finalRiskScore ?? 0) <  30).length;
  const moderate = records.filter(r => { const s = r.finalRiskScore ?? 0; return s >= 30 && s < 50; }).length;
  const high     = records.filter(r => { const s = r.finalRiskScore ?? 0; return s >= 50 && s < 75; }).length;
  const critical = records.filter(r => (r.finalRiskScore ?? 0) >= 75).length;
  const avg      = Math.round(records.reduce((s, r) => s + (r.finalRiskScore ?? 0), 0) / total * 10) / 10;

  const pct = (n) => Math.round((n / total) * 100);

  return {
    summary: { totalScored: total, lowRisk: low, moderateRisk: moderate, highRisk: high, criticalRisk: critical, avgScore: avg },
    riskDistribution: [
      { name: 'Low Risk (029)',        value: low,      color: '#16a34a', pct: pct(low)      },
      { name: 'Moderate Risk (3049)',  value: moderate, color: '#d97706', pct: pct(moderate) },
      { name: 'High Risk (5074)',      value: high,     color: '#ea580c', pct: pct(high)     },
      { name: 'Critical Risk (75100)', value: critical, color: '#dc2626', pct: pct(critical) },
    ],
    riskTrend: [],
    topRiskFactors: buildTopRiskFactors(records),
  };
}

function buildTopRiskFactors(records) {
  const total = records.length || 1;
  const factors = [
    { factor: 'High Self-Assessment Score', key: 'selfAssessmentScore', threshold: 60 },
    { factor: 'Repeated Negative Mood',     key: 'moodScore',           threshold: 50 },
    { factor: 'Teacher Referrals',          key: 'teacherReferralScore',threshold: 50 },
    { factor: 'NLP Negative Keywords',      key: 'chatbotScore',        threshold: 50 },
    { factor: 'MindSpace Activity',         key: 'mindSpaceScore',      threshold: 50 },
  ];
  return factors
    .map(f => ({
      factor: f.factor,
      pct: Math.round(records.filter(r => (r[f.key] || 0) >= f.threshold).length / total * 100),
    }))
    .sort((a, b) => b.pct - a.pct);
}

//  Firebase Subscription 

export function subscribeRiskScores(onData, onError) {
  try {
    return onSnapshot(
      query(collection(db, COL), orderBy('updatedAt', 'desc')),
      snap => onData(snap.docs.map(d => ({ ...d.data(), id: d.id }))),
      err => {
        console.warn('risk_scores: Firestore unavailable ', err?.code || err?.message);
        onData([]);
        onError?.(err);
      }
    );
  } catch (err) {
    onData([]);
    return () => {};
  }
}

export async function updateRiskScore(id, data) {
  await updateDoc(doc(db, COL, id), { ...data, updatedAt: serverTimestamp() });
}
