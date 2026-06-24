import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FilePlus, Send, User, AlertCircle, ChevronDown,
  Save, CheckCircle, Paperclip, X, Calendar,
  BookOpen, GraduationCap, Hash, Layers,
} from 'lucide-react';
import { useAuth } from './AuthProvider';
import {
  submitReferral, saveDraft,
  CONCERN_TYPES, SEVERITY_LEVELS, YEAR_LEVELS,
} from './firestoreTeacherReferrals';
import {
  createTeacherNotification,
} from './firestoreTeacherNotifications';
import { createNotification } from './firestoreService';
import { DepartmentSelect } from './departmentOptions';

//  Helpers 

function Toast({ message, type = 'success', onDone }) {
  React.useEffect(() => {
    const t = setTimeout(onDone, 3500);
    return () => clearTimeout(t);
  }, [onDone]);
  const bg = type === 'success' ? '#22c55e' : '#ef4444';
  return (
    <div style={{
      position: 'fixed', top: 20, right: 20, zIndex: 9999,
      background: bg, color: 'white', borderRadius: 14,
      padding: '14px 20px', fontWeight: 700, fontSize: 14,
      boxShadow: `0 8px 30px ${bg}40`,
      display: 'flex', alignItems: 'center', gap: 10,
      animation: 'slideInRight 0.25s ease',
      maxWidth: 340,
    }}>
      <CheckCircle size={18} />
      {message}
    </div>
  );
}

function FieldLabel({ children, required }) {
  return (
    <label style={{ display: 'block', fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
      {children} {required && <span style={{ color: '#ef4444' }}>*</span>}
    </label>
  );
}

function Input({ icon: Icon, error, ...props }) {
  return (
    <div style={{ position: 'relative' }}>
      {Icon && (
        <Icon size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
      )}
      <input
        {...props}
        style={{
          width: '100%', padding: Icon ? '10px 14px 10px 36px' : '10px 14px',
          border: `1.5px solid ${error ? '#fca5a5' : '#e2e8f0'}`,
          borderRadius: 10, fontSize: 13, outline: 'none',
          background: error ? '#fff5f5' : 'white',
          transition: 'border-color 0.15s, box-shadow 0.15s',
          boxSizing: 'border-box',
        }}
        onFocus={e => e.target.style.borderColor = '#22c55e'}
        onBlur={e => e.target.style.borderColor = error ? '#fca5a5' : '#e2e8f0'}
      />
      {error && <span style={{ fontSize: 11, color: '#ef4444', marginTop: 3, display: 'block' }}>{error}</span>}
    </div>
  );
}

function Select({ icon: Icon, error, children, ...props }) {
  return (
    <div style={{ position: 'relative' }}>
      {Icon && (
        <Icon size={15} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none', zIndex: 1 }} />
      )}
      <select
        {...props}
        style={{
          width: '100%', padding: Icon ? '10px 36px 10px 36px' : '10px 36px 10px 14px',
          border: `1.5px solid ${error ? '#fca5a5' : '#e2e8f0'}`,
          borderRadius: 10, fontSize: 13, outline: 'none',
          background: error ? '#fff5f5' : 'white',
          appearance: 'none', cursor: 'pointer',
          transition: 'border-color 0.15s',
          boxSizing: 'border-box',
        }}
        onFocus={e => e.target.style.borderColor = '#22c55e'}
        onBlur={e => e.target.style.borderColor = error ? '#fca5a5' : '#e2e8f0'}
      >
        {children}
      </select>
      <ChevronDown size={14} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
      {error && <span style={{ fontSize: 11, color: '#ef4444', marginTop: 3, display: 'block' }}>{error}</span>}
    </div>
  );
}

//  Main component 

const EMPTY_FORM = {
  studentName:      '',
  studentNumber:    '',
  department:       '',
  course:           '',
  yearLevel:        YEAR_LEVELS[0],
  subject:          '',
  concernType:      CONCERN_TYPES[0],
  severity:         'Moderate',
  dateObserved:     '',
  observationReport:'',
  observedBehavior: '',
  // TODO: Firebase Storage integration
  // Folder structure: teacher_referrals/{referralId}/attachments/{fileName}
  attachments:      [], // stores { fileName, fileType, fileSize, downloadURL, uploadedAt }
};

export default function TeacherNewReferralPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [form,       setForm]       = useState(EMPTY_FORM);
  const [errors,     setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [saving,     setSaving]     = useState(false);
  const [toast,      setToast]      = useState(null);

  const set = useCallback((key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm(f => ({ ...f, [key]: val }));
    setErrors(er => ({ ...er, [key]: undefined }));
  }, []);

  //  Validation 
  function validate() {
    const e = {};
    if (!form.studentName.trim())      e.studentName       = 'Student full name is required.';
    if (!form.studentNumber.trim())    e.studentNumber     = 'Student number is required.';
    if (!form.department.trim())       e.department        = 'Department is required.';
    if (!form.yearLevel)               e.yearLevel         = 'Year level is required.';
    if (!form.concernType)             e.concernType       = 'Concern type is required.';
    if (!form.severity)                e.severity          = 'Severity is required.';
    if (!form.observationReport.trim()) e.observationReport = 'Description / Observations is required.';
    if (!form.dateObserved)            e.dateObserved      = 'Date observed is required.';
    return e;
  }

  //  Build Firestore payload 
  function buildPayload() {
    return {
      ...form,
      studentName:      form.studentName.trim(),
      studentNumber:    form.studentNumber.trim(),
      department:       form.department.trim(),
      course:           form.department.trim(),
      subject:          form.subject.trim(),
      observationReport:form.observationReport.trim(),
      observedBehavior: form.observedBehavior.trim(),
      teacherName:      user?.displayName || user?.email?.split('@')[0] || 'Teacher',
      teacherEmail:     user?.email || '',
    };
  }

  //  Submit 
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    try {
      const payload   = buildPayload();
      const docRef    = await submitReferral(user.uid, payload);

      // 1. Admin notification (appears in Admin Panel  notifications)
      await createNotification({
        title:   `New Teacher Referral: ${payload.studentName}`,
        message: `${payload.teacherName} submitted a referral for ${payload.studentName} (${payload.concernType}).`,
        type:    'Referral',
        priority: payload.severity === 'Critical' || payload.severity === 'High' ? 'High' : 'Medium',
        audience: 'admin',
        teacherId: user.uid,
        referralId: docRef.id,
      });

      // 2. Teacher's own notification (confirmation)
      await createTeacherNotification({
        teacherId:  user.uid,
        type:       'referral_submitted',
        title:      'Referral Submitted Successfully',
        message:    `Your referral for ${payload.studentName} has been submitted and is under review.`,
        referralId: docRef.id,
      });

      setToast({ message: 'Referral submitted successfully!', type: 'success' });
      setTimeout(() => navigate('/teacher/my-referrals'), 1500);
    } catch (err) {
      console.error('submitReferral:', err);
      setToast({ message: 'Failed to submit. Please try again.', type: 'error' });
      setSubmitting(false);
    }
  };

  //  Save Draft 
  const handleSaveDraft = async () => {
    if (!form.studentName.trim()) {
      setErrors({ studentName: 'Enter at least a student name to save draft.' });
      return;
    }
    setSaving(true);
    try {
      await saveDraft(user.uid, buildPayload());
      setToast({ message: 'Draft saved!', type: 'success' });
      setTimeout(() => navigate('/teacher/drafts'), 1200);
    } catch (err) {
      console.error('saveDraft:', err);
      setToast({ message: 'Failed to save draft.', type: 'error' });
    } finally { setSaving(false); }
  };

  const isHighSeverity = form.severity === 'High' || form.severity === 'Critical';

  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      {toast && <Toast {...toast} onDone={() => setToast(null)} />}

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)', borderRadius: 10, padding: '6px 8px', display: 'flex' }}>
            <FilePlus size={18} color="white" />
          </div>
          New Student Referral
        </h1>
        <p style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
          Refer a student concern to the guidance counseling office.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        {/*  Section 1: Student Information  */}
        <div style={sectionStyle}>
          <SectionHeader icon={User} title="Student Information" color="#22c55e" bg="#dcfce7" />

          <div style={gridStyle}>
            <div>
              <FieldLabel required>Student Full Name</FieldLabel>
              <Input icon={User} placeholder="e.g. Juan Dela Cruz" value={form.studentName} onChange={set('studentName')} error={errors.studentName} />
            </div>
            <div>
              <FieldLabel required>Student Number</FieldLabel>
              <Input icon={Hash} placeholder="e.g. 2024-00123" value={form.studentNumber} onChange={set('studentNumber')} error={errors.studentNumber} />
            </div>
          </div>

          <div style={gridStyle}>
            <div>
              <FieldLabel required>Course / Program</FieldLabel>
              <DepartmentSelect
                required
                value={form.department}
                onChange={(value) => {
                  setForm(f => ({ ...f, department: value, course: value }));
                  setErrors(er => ({ ...er, department: undefined }));
                }}
                className=""
                style={{
                  width: '100%',
                  padding: '10px 36px 10px 14px',
                  border: `1.5px solid ${errors.department ? '#fca5a5' : '#e2e8f0'}`,
                  borderRadius: 10,
                  fontSize: 13,
                  outline: 'none',
                  background: errors.department ? '#fff5f5' : 'white',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
              />
              {errors.department && <span style={{ fontSize: 11, color: '#ef4444', marginTop: 3, display: 'block' }}>{errors.department}</span>}
            </div>
            <div>
              <FieldLabel required>Year Level</FieldLabel>
              <Select icon={Layers} value={form.yearLevel} onChange={set('yearLevel')} error={errors.yearLevel}>
                {YEAR_LEVELS.map(y => <option key={y} value={y}>{y}</option>)}
              </Select>
            </div>
          </div>
        </div>

        {/*  Section 2: Concern Details  */}
        <div style={sectionStyle}>
          <SectionHeader icon={AlertCircle} title="Concern Details" color="#f59e0b" bg="#fef3c7" />

          <div style={gridStyle}>
            <div>
              <FieldLabel required>Concern Type</FieldLabel>
              <Select value={form.concernType} onChange={set('concernType')} error={errors.concernType}>
                {CONCERN_TYPES.map(c => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <FieldLabel required>Subject (if applicable)</FieldLabel>
              <Input icon={BookOpen} placeholder="e.g. Mathematics" value={form.subject} onChange={set('subject')} />
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <FieldLabel required>Date Observed</FieldLabel>
            <Input icon={Calendar} type="date" value={form.dateObserved} onChange={set('dateObserved')} error={errors.dateObserved} max={new Date().toISOString().split('T')[0]} />
          </div>

          <div style={{ marginTop: 16 }}>
            <FieldLabel required>Severity Level</FieldLabel>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SEVERITY_LEVELS.map(lvl => {
                const active = form.severity === lvl;
                const colors = { Low: '#22c55e', Moderate: '#f59e0b', High: '#f97316', Critical: '#ef4444' };
                const c = colors[lvl];
                return (
                  <button
                    key={lvl} type="button"
                    onClick={() => { setForm(f => ({ ...f, severity: lvl })); setErrors(e => ({ ...e, severity: undefined })); }}
                    style={{
                      padding: '8px 18px', borderRadius: 10, fontWeight: 700, fontSize: 13,
                      border: `2px solid ${active ? c : '#e2e8f0'}`,
                      background: active ? c : 'white',
                      color: active ? 'white' : '#64748b',
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >{lvl}</button>
                );
              })}
            </div>
            {errors.severity && <span style={{ fontSize: 11, color: '#ef4444', marginTop: 4, display: 'block' }}>{errors.severity}</span>}

            {isHighSeverity && (
              <div style={{ marginTop: 12, background: '#fff5f5', border: '1.5px solid #fca5a5', borderRadius: 10, padding: '10px 14px', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertCircle size={16} color="#ef4444" style={{ marginTop: 1, flexShrink: 0 }} />
                <span style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>
                  {form.severity === 'Critical' ? 'CRITICAL:' : 'HIGH:'} The counselor will be notified immediately.
                </span>
              </div>
            )}
          </div>
        </div>

        {/*  Section 3: Observations  */}
        <div style={sectionStyle}>
          <SectionHeader icon={FilePlus} title="Observations & Description" color="#8b5cf6" bg="#ede9fe" />

          <div>
            <FieldLabel required>Description / Observations</FieldLabel>
            <textarea
              value={form.observationReport}
              onChange={set('observationReport')}
              placeholder="Describe the behavior, academic performance, or situation that prompted this referral"
              rows={5}
              style={{
                width: '100%', padding: '10px 14px',
                border: `1.5px solid ${errors.observationReport ? '#fca5a5' : '#e2e8f0'}`,
                borderRadius: 10, fontSize: 13, resize: 'vertical', outline: 'none',
                background: errors.observationReport ? '#fff5f5' : 'white',
                boxSizing: 'border-box', lineHeight: 1.6, fontFamily: 'inherit',
              }}
              onFocus={e => e.target.style.borderColor = '#22c55e'}
              onBlur={e => e.target.style.borderColor = errors.observationReport ? '#fca5a5' : '#e2e8f0'}
            />
            {errors.observationReport && <span style={{ fontSize: 11, color: '#ef4444', marginTop: 3, display: 'block' }}>{errors.observationReport}</span>}
          </div>

          <div style={{ marginTop: 16 }}>
            <FieldLabel>Observed Behavior (optional)</FieldLabel>
            <textarea
              value={form.observedBehavior}
              onChange={set('observedBehavior')}
              placeholder="Any specific behaviors, withdrawal signs, academic changes, or other observable patterns"
              rows={3}
              style={{
                width: '100%', padding: '10px 14px',
                border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 13,
                resize: 'vertical', outline: 'none', background: 'white',
                boxSizing: 'border-box', lineHeight: 1.6, fontFamily: 'inherit',
              }}
              onFocus={e => e.target.style.borderColor = '#22c55e'}
              onBlur={e => e.target.style.borderColor = '#e2e8f0'}
            />
          </div>
        </div>

        {/*  Section 4: Attachments  */}
        <div style={sectionStyle}>
          <SectionHeader icon={Paperclip} title="Attachments (Optional)" color="#64748b" bg="#f1f5f9" />
          <div style={{
            border: '2px dashed #e2e8f0', borderRadius: 12, padding: '24px',
            textAlign: 'center', color: '#94a3b8', fontSize: 13,
          }}>
            <Paperclip size={24} style={{ margin: '0 auto 8px', display: 'block', color: '#cbd5e1' }} />
            <p style={{ margin: 0, fontWeight: 600 }}>File upload coming soon</p>
            <p style={{ margin: '4px 0 0', fontSize: 11 }}>
              Firebase Storage integration pending.
              {/* TODO: Implement Firebase Storage upload */}
              {/* Folder structure: teacher_referrals/{referralId}/attachments/{fileName} */}
              {/* Fields: fileName, fileType, fileSize, downloadURL, uploadedAt */}
            </p>
          </div>
        </div>

        {/*  Actions  */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 8 }}>
          <button
            type="button"
            onClick={handleSaveDraft}
            disabled={saving || submitting}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '12px 24px', border: '1.5px solid #e2e8f0',
              borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: 'pointer',
              background: 'white', color: '#475569',
              opacity: saving || submitting ? 0.7 : 1,
              transition: 'all 0.15s',
            }}
          >
            <Save size={16} />
            {saving ? 'Saving' : 'Save as Draft'}
          </button>

          <button
            type="submit"
            disabled={submitting || saving}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              padding: '12px 24px',
              background: submitting ? '#86efac' : 'linear-gradient(135deg,#22c55e,#16a34a)',
              color: 'white', border: 'none', borderRadius: 12,
              fontSize: 13, fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 16px rgba(34,197,94,0.35)',
              transition: 'all 0.15s', minWidth: 180,
            }}
          >
            <Send size={16} />
            {submitting ? 'Submitting' : 'Submit Referral'}
          </button>
        </div>
      </form>

      <style>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(20px); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}

//  Sub-components 

const sectionStyle = {
  background: 'white', borderRadius: 16, border: '1px solid #f1f5f9',
  padding: 24, marginBottom: 16,
  boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
};

const gridStyle = {
  display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
  gap: 16, marginTop: 16,
};

function SectionHeader({ icon: Icon, title, color, bg }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
      <div style={{ width: 34, height: 34, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={17} color={color} />
      </div>
      <span style={{ fontSize: 14, fontWeight: 700, color: '#1e293b' }}>{title}</span>
    </div>
  );
}
