import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  subscribeMyReferrals, archiveReferral, fmtDate, fmtDatetime,
  STATUS_STYLES, PENDING_STATUSES, ARCHIVED_STATUSES,
} from './firestoreTeacherReferrals';
import {
  ClipboardList, Search, Filter, Eye, MessageSquare,
  Archive, X, ChevronDown, RefreshCw, AlertCircle,
} from 'lucide-react';
import { ALL_DEPARTMENTS_OPTION, DepartmentSelect, getDepartmentLabel } from './departmentOptions';

//  Status badge 
function StatusBadge({ status }) {
  const colors = {
    Draft:'#94a3b8',New:'#3b82f6','Under Review':'#f59e0b',
    'Assessment Required':'#8b5cf6','Appointment Scheduled':'#22c55e',
    Resolved:'#14b8a6',Closed:'#64748b',Archived:'#94a3b8',
  };
  const c = colors[status] || '#94a3b8';
  return <span style={{ padding:'3px 10px', borderRadius:20, fontSize:11, fontWeight:700, background:`${c}22`, color:c, border:`1px solid ${c}44`, whiteSpace:'nowrap' }}>{status}</span>;
}

function SeverityBadge({ severity }) {
  const c = { Low:'#22c55e', Moderate:'#f59e0b', High:'#f97316', Critical:'#ef4444' }[severity] || '#94a3b8';
  return <span style={{ padding:'2px 10px', borderRadius:20, fontSize:11, fontWeight:700, background:`${c}22`, color:c, border:`1px solid ${c}44` }}>{severity}</span>;
}

//  Referral Detail Drawer 
function ReferralDrawer({ referral, onClose, onMessage, onArchive }) {
  const [archiving, setArchiving] = useState(false);
  const [confirm,   setConfirm]   = useState(false);

  const canArchive = ARCHIVED_STATUSES.includes(referral.status);

  const doArchive = async () => {
    setArchiving(true);
    try { await archiveReferral(referral.id); onClose(); }
    catch (e) { console.error(e); }
    finally { setArchiving(false); setConfirm(false); }
  };

  return (
    <div style={{ position:'fixed', inset:0, zIndex:50, display:'flex' }}>
      <div style={{ flex:1, background:'rgba(0,0,0,0.3)' }} onClick={onClose} />
      <div style={{
        width:'min(420px,100vw)', background:'white', display:'flex', flexDirection:'column',
        boxShadow:'-8px 0 40px rgba(0,0,0,0.15)', overflowY:'auto',
        animation:'slideInRight 0.25s ease',
      }}>
        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'16px 20px', borderBottom:'1px solid #f1f5f9' }}>
          <div>
            <div style={{ fontWeight:800, fontSize:15, color:'#1e293b' }}>Referral Details</div>
            <div style={{ fontSize:11, color:'#94a3b8', marginTop:2 }}>{referral.referralId}</div>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', padding:6, borderRadius:8, color:'#94a3b8' }}><X size={18} /></button>
        </div>

        <div style={{ flex:1, padding:20, display:'flex', flexDirection:'column', gap:16 }}>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <StatusBadge status={referral.status} />
            <SeverityBadge severity={referral.severity} />
          </div>

          <Section title="Student Information">
            <Row label="Full Name"      value={referral.studentName} />
            <Row label="Student Number" value={referral.studentNumber} />
            <Row label="Department / School" value={getDepartmentLabel(referral, 'N/A')} />
            <Row label="Year Level"     value={referral.yearLevel} />
          </Section>

          <Section title="Referral Information">
            <Row label="Concern Type"   value={referral.concernType} />
            <Row label="Subject"        value={referral.subject || ''} />
            <Row label="Date Observed"  value={referral.dateObserved || ''} />
            <Row label="Date Submitted" value={fmtDatetime(referral.createdAt)} />
            <Row label="Last Updated"   value={fmtDatetime(referral.updatedAt) || ''} />
          </Section>

          {referral.observationReport && (
            <Section title="Observations">
              <p style={{ fontSize:13, color:'#475569', lineHeight:1.6, margin:0 }}>{referral.observationReport}</p>
            </Section>
          )}

          {referral.observedBehavior && (
            <Section title="Observed Behavior">
              <p style={{ fontSize:13, color:'#475569', lineHeight:1.6, margin:0 }}>{referral.observedBehavior}</p>
            </Section>
          )}

          {referral.assignedCounselor && (
            <Section title="Assigned Counselor">
              <p style={{ fontSize:13, color:'#22c55e', fontWeight:700, margin:0 }}>{referral.assignedCounselor}</p>
            </Section>
          )}
        </div>

        {/* Footer actions */}
        <div style={{ padding:'16px 20px', borderTop:'1px solid #f1f5f9', display:'flex', flexDirection:'column', gap:8 }}>
          <button
            onClick={() => onMessage(referral)}
            style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, padding:'11px', background:'linear-gradient(135deg,#3b82f6,#2563eb)', color:'white', border:'none', borderRadius:12, fontWeight:700, fontSize:13, cursor:'pointer' }}
          >
            <MessageSquare size={16} /> Message Counselor
          </button>

          {referral.status === 'Resolved' && !confirm && (
            <button
              onClick={() => setConfirm(true)}
              style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:8, padding:'11px', background:'#f8fafc', color:'#64748b', border:'1.5px solid #e2e8f0', borderRadius:12, fontWeight:700, fontSize:13, cursor:'pointer' }}
            >
              <Archive size={16} /> Archive Referral
            </button>
          )}

          {confirm && (
            <div style={{ background:'#fff5f5', border:'1.5px solid #fca5a5', borderRadius:12, padding:14 }}>
              <p style={{ fontSize:13, color:'#dc2626', fontWeight:600, margin:'0 0 10px' }}>Archive this referral? This cannot be undone.</p>
              <div style={{ display:'flex', gap:8 }}>
                <button onClick={doArchive} disabled={archiving} style={{ flex:1, padding:'9px', background:'#ef4444', color:'white', border:'none', borderRadius:10, fontWeight:700, fontSize:13, cursor:'pointer' }}>{archiving ? 'Archiving' : 'Yes, Archive'}</button>
                <button onClick={() => setConfirm(false)} style={{ flex:1, padding:'9px', background:'white', color:'#64748b', border:'1.5px solid #e2e8f0', borderRadius:10, fontWeight:700, fontSize:13, cursor:'pointer' }}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <style>{`@keyframes slideInRight{ from{transform:translateX(100%)} to{transform:translateX(0)} }`}</style>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div style={{ fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:8 }}>{title}</div>
      <div style={{ background:'#f8fafc', borderRadius:10, padding:'12px 14px', border:'1px solid #f1f5f9', display:'flex', flexDirection:'column', gap:8 }}>{children}</div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display:'grid', gridTemplateColumns:'120px 1fr', gap:8 }}>
      <span style={{ fontSize:11, color:'#94a3b8', fontWeight:600 }}>{label}</span>
      <span style={{ fontSize:13, color:'#1e293b', fontWeight:600 }}>{value || 'N/A'}</span>
    </div>
  );
}

//  Referral Card (mobile) 
function ReferralCard({ referral, onView, onMessage }) {
  const department = getDepartmentLabel(referral, 'N/A');
  return (
    <div style={{ background:'white', borderRadius:14, border:'1px solid #f1f5f9', padding:16, boxShadow:'0 1px 4px rgba(0,0,0,0.04)' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
        <div>
          <div style={{ fontWeight:800, fontSize:14, color:'#1e293b' }}>{referral.studentName}</div>
          <div style={{ fontSize:12, color:'#64748b', marginTop:2 }}>{referral.studentNumber}  {department}</div>
        </div>
        <StatusBadge status={referral.status} />
      </div>
      <div style={{ display:'flex', gap:6, marginBottom:12, flexWrap:'wrap' }}>
        <span style={{ fontSize:12, color:'#64748b' }}>{referral.concernType}</span>
        <span style={{ color:'#e2e8f0' }}></span>
        <SeverityBadge severity={referral.severity} />
      </div>
      <div style={{ fontSize:11, color:'#94a3b8', marginBottom:12 }}>Submitted {fmtDate(referral.createdAt)}</div>
      <div style={{ display:'flex', gap:8 }}>
        <button onClick={() => onView(referral)} style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:10, fontSize:12, fontWeight:700, color:'#475569', cursor:'pointer' }}><Eye size={14}/> View</button>
        <button onClick={() => onMessage(referral)} style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'9px', background:'#dbeafe', border:'none', borderRadius:10, fontSize:12, fontWeight:700, color:'#2563eb', cursor:'pointer' }}><MessageSquare size={14}/> Message</button>
      </div>
    </div>
  );
}

//  Main page 
const ALL_STATUSES = ['All', 'New', 'Under Review', 'Assessment Required', 'Appointment Scheduled', 'Resolved'];

export default function TeacherMyReferralsPage() {
  const { user }    = useAuth();
  const navigate    = useNavigate();
  const [params]    = useSearchParams();

  const [referrals, setReferrals] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState('');
  const [statusF,   setStatusF]   = useState('All');
  const [departmentF, setDepartmentF] = useState(ALL_DEPARTMENTS_OPTION);
  const [selected,  setSelected]  = useState(null);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeMyReferrals(
      user.uid,
      data => { setReferrals(data.filter(r => r.status !== 'Draft')); setLoading(false); },
      ()   => setLoading(false),
      user.email  // email fallback for old referrals
    );
    return unsub;
  }, [user?.uid, user?.email]);


  // Pre-open referral from URL param (e.g. from notification click)
  useEffect(() => {
    const rid = params.get('referralId');
    if (rid && referrals.length) {
      const found = referrals.find(r => r.id === rid);
      if (found) setSelected(found);
    }
  }, [params, referrals]);

  const filtered = referrals.filter(r => {
    const q = search.toLowerCase();
    const department = getDepartmentLabel(r, '');
    const matchSearch = !q || r.studentName.toLowerCase().includes(q) || r.studentNumber.toLowerCase().includes(q) || r.concernType.toLowerCase().includes(q) || department.toLowerCase().includes(q);
    const matchStatus = statusF === 'All' || r.status === statusF;
    const matchDepartment = departmentF === ALL_DEPARTMENTS_OPTION || department === departmentF;
    return matchSearch && matchStatus && matchDepartment;
  });

  const handleMessage = (referral) => {
    navigate(`/teacher/messages?referralId=${referral.id}`);
  };

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <h1 style={{ fontSize:20, fontWeight:800, color:'#1e293b', margin:0, display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ background:'linear-gradient(135deg,#22c55e,#16a34a)', borderRadius:10, padding:'6px 8px', display:'flex' }}><ClipboardList size={18} color="white" /></div>
          My Referrals
        </h1>
        <p style={{ color:'#64748b', fontSize:13, marginTop:4 }}>Track the status of all referrals you have submitted.</p>
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
        <div style={{ position:'relative', flex:1, minWidth:200 }}>
          <Search size={15} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#94a3b8', pointerEvents:'none' }} />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Search student name, number, or concern"
            style={{ width:'100%', paddingLeft:36, paddingRight:14, paddingTop:10, paddingBottom:10, border:'1.5px solid #e2e8f0', borderRadius:10, fontSize:13, outline:'none', background:'white', boxSizing:'border-box' }}
            onFocus={e => e.target.style.borderColor='#22c55e'}
            onBlur={e => e.target.style.borderColor='#e2e8f0'}
          />
        </div>
        <div style={{ position:'relative' }}>
          <select
            value={statusF} onChange={e => setStatusF(e.target.value)}
            style={{ appearance:'none', padding:'10px 36px 10px 14px', border:'1.5px solid #e2e8f0', borderRadius:10, fontSize:13, outline:'none', background:'white', cursor:'pointer', fontWeight:600, color:'#475569' }}
          >
            {ALL_STATUSES.map(s => <option key={s}>{s}</option>)}
          </select>
          <ChevronDown size={14} style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', color:'#94a3b8', pointerEvents:'none' }} />
        </div>
        <DepartmentSelect
          includeAll
          value={departmentF}
          onChange={setDepartmentF}
          style={{ minWidth:220, flex:'1 1 220px', padding:'10px 14px', border:'1.5px solid #e2e8f0', borderRadius:10, fontSize:13, outline:'none', background:'white', cursor:'pointer', fontWeight:600, color:'#475569' }}
        />
      </div>

      {/* Loading */}
      {loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {[...Array(4)].map((_,i) => <div key={i} style={{ height:60, background:'white', borderRadius:12, border:'1px solid #f1f5f9', animation:'pulse 1.5s infinite' }} />)}
        </div>
      )}

      {/* Desktop table */}
      {!loading && (
        <>
          <div className="ref-table-desktop" style={{ background:'white', borderRadius:16, border:'1px solid #f1f5f9', boxShadow:'0 1px 4px rgba(0,0,0,0.04)', overflow:'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'60px 20px', gap:8 }}>
                <ClipboardList size={32} color="#cbd5e1" />
                <p style={{ fontWeight:700, color:'#94a3b8', fontSize:13, margin:0 }}>No referrals found</p>
                <p style={{ fontSize:12, color:'#cbd5e1', margin:0 }}>{search || statusF !== 'All' ? 'Try adjusting your search or filter.' : 'Referrals you submit will appear here.'}</p>
              </div>
            ) : (
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', minWidth:700 }}>
                  <thead>
                    <tr style={{ background:'#f8fafc' }}>
                      {['Student','Student No.','Department / School','Year','Concern','Severity','Status','Date','Actions'].map(h => (
                        <th key={h} style={{ padding:'10px 14px', textAlign:'left', fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.06em', whiteSpace:'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(r => (
                      <tr key={r.id} style={{ borderTop:'1px solid #f8fafc' }} onMouseEnter={e=>e.currentTarget.style.background='#fafafa'} onMouseLeave={e=>e.currentTarget.style.background='white'}>
                        <td style={{ padding:'12px 14px', fontWeight:700, color:'#1e293b', fontSize:13, whiteSpace:'nowrap' }}>{r.studentName}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b' }}>{r.studentNumber}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b', maxWidth:180, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{getDepartmentLabel(r, 'N/A')}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b', whiteSpace:'nowrap' }}>{r.yearLevel}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b', maxWidth:140, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.concernType}</td>
                        <td style={{ padding:'12px 14px' }}><SeverityBadge severity={r.severity} /></td>
                        <td style={{ padding:'12px 14px' }}><StatusBadge status={r.status} /></td>
                        <td style={{ padding:'12px 14px', fontSize:11, color:'#94a3b8', whiteSpace:'nowrap' }}>{fmtDate(r.createdAt)}</td>
                        <td style={{ padding:'12px 14px' }}>
                          <div style={{ display:'flex', gap:6 }}>
                            <IconBtn icon={Eye} title="View Details" color="#22c55e" bg="#dcfce7" onClick={() => setSelected(r)} />
                            <IconBtn icon={MessageSquare} title="Message Counselor" color="#3b82f6" bg="#dbeafe" onClick={() => handleMessage(r)} />
                            {r.status === 'Resolved' && <IconBtn icon={Archive} title="Archive" color="#64748b" bg="#f1f5f9" onClick={() => setSelected(r)} />}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Mobile cards */}
          <div className="ref-cards-mobile" style={{ display:'none', flexDirection:'column', gap:12 }}>
            {filtered.length === 0 ? (
              <div style={{ textAlign:'center', padding:'40px 20px', color:'#94a3b8', fontWeight:700, fontSize:13 }}>No referrals found</div>
            ) : (
              filtered.map(r => <ReferralCard key={r.id} referral={r} onView={setSelected} onMessage={handleMessage} />)
            )}
          </div>
        </>
      )}

      {selected && (
        <ReferralDrawer referral={selected} onClose={() => setSelected(null)} onMessage={handleMessage} onArchive={() => setSelected(null)} />
      )}

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
        @media (max-width:640px) {
          .ref-table-desktop { display: none !important; }
          .ref-cards-mobile  { display: flex !important; }
        }
      `}</style>
    </div>
  );
}

function IconBtn({ icon: Icon, title, color, bg, onClick }) {
  return (
    <button title={title} onClick={onClick} style={{ width:30, height:30, borderRadius:8, background:bg, border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'opacity 0.15s' }}
      onMouseEnter={e=>e.currentTarget.style.opacity='0.75'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
      <Icon size={14} color={color} />
    </button>
  );
}
