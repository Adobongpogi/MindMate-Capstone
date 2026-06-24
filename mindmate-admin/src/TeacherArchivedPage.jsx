import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  subscribeMyReferrals, fmtDate, fmtDatetime,
  ARCHIVED_STATUSES,
} from './firestoreTeacherReferrals';
import { Archive, Eye, MessageSquare, X } from 'lucide-react';
import { getDepartmentLabel } from './departmentOptions';

//  Badges 
function StatusBadge({ status }) {
  const colors = { Resolved:'#14b8a6', Closed:'#64748b', Archived:'#94a3b8' };
  const c = colors[status] || '#94a3b8';
  return <span style={{ padding:'3px 10px', borderRadius:20, fontSize:11, fontWeight:700, background:`${c}22`, color:c, border:`1px solid ${c}44` }}>{status}</span>;
}

function SeverityBadge({ severity }) {
  const c = { Low:'#22c55e', Moderate:'#f59e0b', High:'#f97316', Critical:'#ef4444' }[severity] || '#94a3b8';
  return <span style={{ padding:'2px 10px', borderRadius:20, fontSize:11, fontWeight:700, background:`${c}22`, color:c, border:`1px solid ${c}44` }}>{severity}</span>;
}

//  Detail Modal 
function DetailModal({ referral, onClose }) {
  return (
    <div style={{ position:'fixed', inset:0, zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:16 }}>
      <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.3)' }} onClick={onClose} />
      <div style={{ position:'relative', background:'white', borderRadius:20, width:'100%', maxWidth:480, maxHeight:'90vh', overflowY:'auto', boxShadow:'0 20px 60px rgba(0,0,0,0.2)' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'18px 20px', borderBottom:'1px solid #f1f5f9', position:'sticky', top:0, background:'white', zIndex:1 }}>
          <div>
            <div style={{ fontWeight:800, fontSize:15, color:'#1e293b' }}>Archived Referral</div>
            <div style={{ fontSize:11, color:'#94a3b8', marginTop:2 }}>{referral.referralId}</div>
          </div>
          <button onClick={onClose} style={{ background:'none', border:'none', cursor:'pointer', color:'#94a3b8', padding:6 }}><X size={18} /></button>
        </div>
        <div style={{ padding:20, display:'flex', flexDirection:'column', gap:14 }}>
          <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
            <StatusBadge status={referral.status} />
            <SeverityBadge severity={referral.severity} />
          </div>
          {[
            ['Student Name',   referral.studentName],
            ['Student Number', referral.studentNumber],
            ['Department / School', getDepartmentLabel(referral, 'N/A')],
            ['Year Level',     referral.yearLevel],
            ['Concern Type',   referral.concernType],
            ['Subject',        referral.subject || ''],
            ['Date Observed',  referral.dateObserved || ''],
            ['Date Submitted', fmtDatetime(referral.createdAt)],
            ['Last Updated',   fmtDatetime(referral.updatedAt) || ''],
          ].map(([l, v]) => (
            <div key={l} style={{ display:'grid', gridTemplateColumns:'140px 1fr', gap:8, paddingBottom:10, borderBottom:'1px solid #f8fafc' }}>
              <span style={{ fontSize:11, color:'#94a3b8', fontWeight:700 }}>{l}</span>
              <span style={{ fontSize:13, color:'#1e293b', fontWeight:600 }}>{v}</span>
            </div>
          ))}
          {referral.observationReport && (
            <div>
              <div style={{ fontSize:10, color:'#94a3b8', fontWeight:700, marginBottom:6, textTransform:'uppercase', letterSpacing:'0.06em' }}>Observations</div>
              <p style={{ fontSize:13, color:'#475569', lineHeight:1.6, margin:0 }}>{referral.observationReport}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

//  Main 
export default function TeacherArchivedPage() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [referrals, setReferrals] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [selected,  setSelected]  = useState(null);
  const [search,    setSearch]    = useState('');

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeMyReferrals(
      user.uid,
      data => {
        setReferrals(data.filter(r => ARCHIVED_STATUSES.includes(r.status)));
        setLoading(false);
      },
      () => setLoading(false),
      user.email // email fallback for old referrals
    );
    return unsub;
  }, [user?.uid, user?.email]);

  const filtered = referrals.filter(r => {
    const q = search.toLowerCase();
    return !q || r.studentName.toLowerCase().includes(q) || r.concernType.toLowerCase().includes(q);
  });

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <h1 style={{ fontSize:20, fontWeight:800, color:'#1e293b', margin:0, display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ background:'linear-gradient(135deg,#64748b,#475569)', borderRadius:10, padding:'6px 8px', display:'flex' }}><Archive size={18} color="white" /></div>
          Archived Referrals
        </h1>
        <p style={{ color:'#64748b', fontSize:13, marginTop:4 }}>Closed and resolved referrals archive.</p>
      </div>

      {/* Search */}
      <div style={{ marginBottom:16 }}>
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search student or concern"
          style={{ width:'100%', maxWidth:360, padding:'10px 14px', border:'1.5px solid #e2e8f0', borderRadius:10, fontSize:13, outline:'none', background:'white', boxSizing:'border-box' }}
          onFocus={e => e.target.style.borderColor='#22c55e'}
          onBlur={e => e.target.style.borderColor='#e2e8f0'}
        />
      </div>

      {loading && (
        <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
          {[...Array(3)].map((_,i) => <div key={i} style={{ height:60, background:'white', borderRadius:12, border:'1px solid #f1f5f9', animation:'pulse 1.5s infinite' }} />)}
        </div>
      )}

      {!loading && (
        <>
          {/* Desktop table */}
          <div className="arch-table" style={{ background:'white', borderRadius:16, border:'1px solid #f1f5f9', boxShadow:'0 1px 4px rgba(0,0,0,0.04)', overflow:'hidden' }}>
            {filtered.length === 0 ? (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'60px 20px', gap:8 }}>
                <Archive size={32} color="#cbd5e1" />
                <p style={{ fontWeight:700, color:'#94a3b8', fontSize:13, margin:0 }}>No archived referrals</p>
                <p style={{ fontSize:12, color:'#cbd5e1', margin:0 }}>Resolved referrals moved to archive will appear here.</p>
              </div>
            ) : (
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', minWidth:600 }}>
                  <thead>
                    <tr style={{ background:'#f8fafc' }}>
                      {['Student','Department / School','Concern','Severity','Status','Date Resolved','Actions'].map(h => (
                        <th key={h} style={{ padding:'10px 14px', textAlign:'left', fontSize:10, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.06em', whiteSpace:'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(r => (
                      <tr key={r.id} style={{ borderTop:'1px solid #f8fafc' }}
                        onMouseEnter={e=>e.currentTarget.style.background='#fafafa'}
                        onMouseLeave={e=>e.currentTarget.style.background='white'}
                      >
                        <td style={{ padding:'12px 14px', fontWeight:700, color:'#1e293b', fontSize:13 }}>{r.studentName}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b', maxWidth:180, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{getDepartmentLabel(r, 'N/A')}</td>
                        <td style={{ padding:'12px 14px', fontSize:12, color:'#64748b' }}>{r.concernType}</td>
                        <td style={{ padding:'12px 14px' }}><SeverityBadge severity={r.severity} /></td>
                        <td style={{ padding:'12px 14px' }}><StatusBadge status={r.status} /></td>
                        <td style={{ padding:'12px 14px', fontSize:11, color:'#94a3b8', whiteSpace:'nowrap' }}>{fmtDate(r.updatedAt || r.createdAt)}</td>
                        <td style={{ padding:'12px 14px' }}>
                          <button onClick={() => setSelected(r)} style={{ display:'flex', alignItems:'center', gap:5, padding:'6px 12px', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:8, fontSize:12, fontWeight:700, color:'#475569', cursor:'pointer' }}>
                            <Eye size={13} /> View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Mobile cards */}
          <div className="arch-cards" style={{ display:'none', flexDirection:'column', gap:12 }}>
            {filtered.map(r => (
              <div key={r.id} style={{ background:'white', borderRadius:14, border:'1px solid #f1f5f9', padding:16, boxShadow:'0 1px 4px rgba(0,0,0,0.04)' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:8 }}>
                  <div>
                    <div style={{ fontWeight:800, fontSize:14, color:'#1e293b' }}>{r.studentName}</div>
                    <div style={{ fontSize:12, color:'#64748b', marginTop:2 }}>{r.course}  {r.yearLevel}</div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                <div style={{ fontSize:12, color:'#64748b', marginBottom:4 }}>{r.concernType}</div>
                <div style={{ fontSize:11, color:'#94a3b8', marginBottom:12 }}>{fmtDate(r.updatedAt || r.createdAt)}</div>
                <button onClick={() => setSelected(r)} style={{ display:'flex', alignItems:'center', gap:6, padding:'8px 14px', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:10, fontSize:12, fontWeight:700, color:'#475569', cursor:'pointer' }}>
                  <Eye size={13} /> View Details
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {selected && <DetailModal referral={selected} onClose={() => setSelected(null)} />}

      <style>{`
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:.5}}
        @media(max-width:640px){
          .arch-table{display:none!important}
          .arch-cards{display:flex!important}
        }
      `}</style>
    </div>
  );
}
