import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  subscribeMyReferrals, deleteDraft, submitDraft,
  fmtDate, fmtDatetime,
} from './firestoreTeacherReferrals';
import { createTeacherNotification } from './firestoreTeacherNotifications';
import { createNotification } from './firestoreService';
import { FileEdit, Trash2, Send, Eye, X, AlertCircle } from 'lucide-react';
import { getDepartmentLabel } from './departmentOptions';

//  Draft Card 
function DraftCard({ draft, onDelete, onSubmit }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitting,    setSubmitting]    = useState(false);
  const [deleting,      setDeleting]      = useState(false);

  const doDelete = async () => {
    setDeleting(true);
    try { await onDelete(draft.id); }
    catch (e) { console.error(e); setDeleting(false); }
  };

  const doSubmit = async () => {
    setSubmitting(true);
    try { await onSubmit(draft); }
    catch (e) { console.error(e); setSubmitting(false); }
  };
  const department = getDepartmentLabel(draft, '');

  return (
    <div style={{ background:'white', borderRadius:14, border:'1px solid #f1f5f9', padding:20, boxShadow:'0 1px 4px rgba(0,0,0,0.04)', display:'flex', flexDirection:'column', gap:12 }}>
      {/* Top row */}
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div>
          <div style={{ fontWeight:800, fontSize:14, color:'#1e293b' }}>{draft.studentName || 'Untitled Draft'}</div>
          <div style={{ fontSize:12, color:'#64748b', marginTop:2 }}>{draft.studentNumber || 'No student number'}</div>
        </div>
        <span style={{ padding:'3px 10px', borderRadius:20, fontSize:11, fontWeight:700, background:'#f1f5f9', color:'#64748b', border:'1px solid #e2e8f0' }}>Draft</span>
      </div>

      {/* Info */}
      <div style={{ display:'flex', gap:16, flexWrap:'wrap' }}>
        {department && <InfoChip label="Department / School" value={department} />}
        {draft.yearLevel && <InfoChip label="Year" value={draft.yearLevel} />}
        {draft.concernType && <InfoChip label="Concern" value={draft.concernType} />}
        {draft.severity && <InfoChip label="Severity" value={draft.severity} />}
      </div>

      <div style={{ fontSize:11, color:'#94a3b8' }}>Saved {fmtDatetime(draft.createdAt)}</div>

      {/* Confirm delete */}
      {confirmDelete && (
        <div style={{ background:'#fff5f5', border:'1.5px solid #fca5a5', borderRadius:10, padding:12 }}>
          <div style={{ fontSize:12, color:'#dc2626', fontWeight:600, marginBottom:10, display:'flex', alignItems:'center', gap:6 }}>
            <AlertCircle size={14} /> Delete this draft? This cannot be undone.
          </div>
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={doDelete} disabled={deleting} style={{ flex:1, padding:'8px', background:'#ef4444', color:'white', border:'none', borderRadius:8, fontWeight:700, fontSize:12, cursor:'pointer' }}>
              {deleting ? 'Deleting' : 'Delete'}
            </button>
            <button onClick={() => setConfirmDelete(false)} style={{ flex:1, padding:'8px', background:'white', color:'#64748b', border:'1px solid #e2e8f0', borderRadius:8, fontWeight:700, fontSize:12, cursor:'pointer' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      {!confirmDelete && (
        <div style={{ display:'flex', gap:8 }}>
          <button onClick={doSubmit} disabled={submitting} style={{ flex:2, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'linear-gradient(135deg,#22c55e,#16a34a)', color:'white', border:'none', borderRadius:10, fontSize:12, fontWeight:700, cursor:'pointer', opacity: submitting ? 0.7 : 1 }}>
            <Send size={14} /> {submitting ? 'Submitting' : 'Submit Now'}
          </button>
          <button onClick={() => setConfirmDelete(true)} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px 14px', background:'#fff5f5', border:'1px solid #fca5a5', borderRadius:10, fontSize:12, fontWeight:700, color:'#ef4444', cursor:'pointer' }}>
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function InfoChip({ label, value }) {
  return (
    <div>
      <div style={{ fontSize:10, color:'#94a3b8', fontWeight:700 }}>{label}</div>
      <div style={{ fontSize:12, color:'#1e293b', fontWeight:600 }}>{value}</div>
    </div>
  );
}

//  Main 
export default function TeacherDraftsPage() {
  const { user }  = useAuth();
  const navigate  = useNavigate();
  const [drafts,   setDrafts]   = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [toast,    setToast]    = useState(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeMyReferrals(
      user.uid,
      data => { setDrafts(data.filter(r => r.status === 'Draft')); setLoading(false); },
      ()   => setLoading(false),
      user.email // email fallback for old referrals
    );
    return unsub;
  }, [user?.uid, user?.email]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleDelete = async (id) => {
    await deleteDraft(id);
    showToast('Draft deleted.');
  };

  const handleSubmit = async (draft) => {
    await submitDraft(draft.id);
    // Admin notification
    await createNotification({
      title:   `New Teacher Referral: ${draft.studentName}`,
      message: `${draft.teacherName || 'Teacher'} submitted a referral for ${draft.studentName} (${draft.concernType}).`,
      type:    'Referral',
      priority: draft.severity === 'Critical' || draft.severity === 'High' ? 'High' : 'Medium',
      audience: 'admin',
      referralId: draft.id,
    });
    // Teacher notification
    await createTeacherNotification({
      teacherId:  user.uid,
      type:       'referral_submitted',
      title:      'Referral Submitted',
      message:    `Your referral for ${draft.studentName} has been submitted.`,
      referralId: draft.id,
    });
    showToast('Referral submitted successfully!');
    setTimeout(() => navigate('/teacher/my-referrals'), 1500);
  };

  return (
    <div>
      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', top:20, right:20, zIndex:9999, background: toast.type === 'success' ? '#22c55e' : '#ef4444', color:'white', borderRadius:12, padding:'12px 18px', fontWeight:700, fontSize:13, boxShadow:'0 4px 20px rgba(0,0,0,0.15)' }}>
          {toast.msg}
        </div>
      )}

      <div style={{ marginBottom:24 }}>
        <h1 style={{ fontSize:20, fontWeight:800, color:'#1e293b', margin:0, display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ background:'linear-gradient(135deg,#f59e0b,#d97706)', borderRadius:10, padding:'6px 8px', display:'flex' }}><FileEdit size={18} color="white" /></div>
          Drafts
        </h1>
        <p style={{ color:'#64748b', fontSize:13, marginTop:4 }}>Unsaved referral drafts  review and submit when ready.</p>
      </div>

      {loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {[...Array(3)].map((_,i) => <div key={i} style={{ height:140, background:'white', borderRadius:14, border:'1px solid #f1f5f9', animation:'pulse 1.5s infinite' }} />)}
        </div>
      )}

      {!loading && drafts.length === 0 && (
        <div style={{ background:'white', borderRadius:16, border:'1px solid #f1f5f9', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'60px 20px', gap:8, boxShadow:'0 1px 4px rgba(0,0,0,0.04)' }}>
          <FileEdit size={32} color="#cbd5e1" />
          <p style={{ fontWeight:700, color:'#94a3b8', fontSize:13, margin:0 }}>No drafts saved</p>
          <p style={{ fontSize:12, color:'#cbd5e1', margin:0 }}>Use "Save as Draft" when filling out a new referral.</p>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))', gap:16 }}>
        {drafts.map(d => (
          <DraftCard key={d.id} draft={d} onDelete={handleDelete} onSubmit={handleSubmit} />
        ))}
      </div>

      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}`}</style>
    </div>
  );
}
