import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  subscribeMyReferrals, fmtDate,
  PENDING_STATUSES, URGENT_SEVERITIES, STATUS_STYLES,
} from './firestoreTeacherReferrals';
import {
  ClipboardList, FilePlus, MessageSquare,
  CheckCircle, Clock, AlertTriangle, TrendingUp,
  ChevronRight, ArrowRight, RefreshCw,
} from 'lucide-react';

//  Stat Card 
function StatCard({ label, value, icon: Icon, color, bg, loading }) {
  return (
    <div style={{
      background: 'white', borderRadius: 16, padding: '20px',
      border: '1px solid #f1f5f9', boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
      display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={20} color={color} />
      </div>
      <div>
        {loading ? (
          <div style={{ height: 32, width: 48, background: '#f1f5f9', borderRadius: 8, marginBottom: 4 }} />
        ) : (
          <div style={{ fontSize: 28, fontWeight: 800, color: '#1e293b', lineHeight: 1 }}>{value}</div>
        )}
        <div style={{ fontSize: 12, color: '#64748b', marginTop: 4, fontWeight: 600 }}>{label}</div>
      </div>
    </div>
  );
}

//  Status Badge 
function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || STATUS_STYLES['New'];
  const hex = {
    'Draft': '#94a3b8', 'New': '#3b82f6', 'Under Review': '#f59e0b',
    'Assessment Required': '#8b5cf6', 'Appointment Scheduled': '#22c55e',
    'Resolved': '#14b8a6', 'Closed': '#64748b', 'Archived': '#94a3b8',
  }[status] || '#94a3b8';
  return (
    <span style={{
      padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
      background: hex + '22', color: hex, border: `1px solid ${hex}44`,
    }}>{status}</span>
  );
}

//  Main 
export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [referrals, setReferrals] = useState([]);
  const [loading,   setLoading]   = useState(true);

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Teacher';

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeMyReferrals(
      user.uid,
      data => { setReferrals(data); setLoading(false); },
      ()   => setLoading(false),
      user.email // email fallback for old referrals
    );
    return unsub;
  }, [user?.uid, user?.email]);

  //  Computed stats 
  const total    = referrals.filter(r => r.status !== 'Draft').length;
  const pending  = referrals.filter(r => PENDING_STATUSES.includes(r.status)).length;
  const resolved = referrals.filter(r => r.status === 'Resolved').length;
  const urgent   = referrals.filter(r => URGENT_SEVERITIES.includes(r.severity) && r.status !== 'Draft').length;

  const recentReferrals = referrals
    .filter(r => r.status !== 'Draft')
    .slice(0, 5);

  const STATS = [
    { label: 'Total Referrals',  value: total,    icon: ClipboardList, color: '#22c55e', bg: '#dcfce7' },
    { label: 'Pending Review',   value: pending,  icon: Clock,         color: '#f59e0b', bg: '#fef3c7' },
    { label: 'Resolved',         value: resolved, icon: CheckCircle,   color: '#14b8a6', bg: '#ccfbf1' },
    { label: 'Urgent',           value: urgent,   icon: AlertTriangle, color: '#ef4444', bg: '#fee2e2' },
  ];

  const QUICK_ACTIONS = [
    { label: 'Submit New Referral', icon: FilePlus,     to: '/teacher/new-referral', color: '#22c55e', bg: '#dcfce7' },
    { label: 'View Messages',       icon: MessageSquare, to: '/teacher/messages',     color: '#3b82f6', bg: '#dbeafe' },
    { label: 'My Referrals',        icon: ClipboardList, to: '/teacher/my-referrals', color: '#8b5cf6', bg: '#ede9fe' },
  ];

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {/* Greeting */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ background: 'linear-gradient(135deg,#22c55e,#16a34a)', borderRadius: 10, padding: '6px 8px', display: 'inline-flex', alignItems: 'center' }}>
            <TrendingUp size={18} color="white" />
          </span>
          Good day, {displayName}!
        </h1>
        <p style={{ color: '#64748b', fontSize: 14, marginTop: 4 }}>
          Overview of your student referrals and recent activity.
        </p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16, marginBottom: 28 }}>
        {STATS.map(s => <StatCard key={s.label} {...s} loading={loading} />)}
      </div>

      {/* Quick Actions */}
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', marginBottom: 14 }}>Quick Actions</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
          {QUICK_ACTIONS.map(({ label, icon: Icon, to, color, bg }) => (
            <QuickActionCard key={label} label={label} icon={Icon} to={to} color={color} bg={bg} onClick={() => navigate(to)} />
          ))}
        </div>
      </div>

      {/* Recent Referrals */}
      <div style={{ background: 'white', borderRadius: 16, border: '1px solid #f1f5f9', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #f8fafc' }}>
          <h2 style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', margin: 0 }}>Recent Referrals</h2>
          <button
            onClick={() => navigate('/teacher/my-referrals')}
            style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#22c55e' }}
          >
            View all <ArrowRight size={14} />
          </button>
        </div>

        {loading ? (
          <div style={{ padding: 20 }}>
            {[...Array(3)].map((_, i) => (
              <div key={i} style={{ height: 48, background: '#f8fafc', borderRadius: 8, marginBottom: 10, animation: 'pulse 1.5s infinite' }} />
            ))}
          </div>
        ) : recentReferrals.length === 0 ? (
          <EmptyState navigate={navigate} />
        ) : (
          <>
            {/* Desktop table */}
            <div style={{ overflowX: 'auto' }} className="referral-table-wrap">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 600 }}>
                <thead>
                  <tr style={{ background: '#f8fafc' }}>
                    {['Student', 'Concern', 'Severity', 'Status', 'Date'].map(h => (
                      <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentReferrals.map(r => (
                    <tr key={r.id} style={{ borderTop: '1px solid #f8fafc' }}>
                      <td style={{ padding: '12px 16px', fontWeight: 700, color: '#1e293b', fontSize: 13 }}>{r.studentName}</td>
                      <td style={{ padding: '12px 16px', color: '#64748b', fontSize: 13 }}>{r.concernType}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <SeverityBadge severity={r.severity} />
                      </td>
                      <td style={{ padding: '12px 16px' }}>
                        <StatusBadge status={r.status} />
                      </td>
                      <td style={{ padding: '12px 16px', color: '#94a3b8', fontSize: 12 }}>{fmtDate(r.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
      `}</style>
    </div>
  );
}

//  Sub-components 

function QuickActionCard({ label, icon: Icon, color, bg, onClick }) {
  const [hover, setHover] = React.useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 18px', background: 'white',
        border: `1.5px solid ${hover ? color : '#f1f5f9'}`, borderRadius: 14,
        cursor: 'pointer', textAlign: 'left',
        boxShadow: hover ? `0 4px 16px ${color}28` : '0 1px 4px rgba(0,0,0,0.05)',
        transition: 'all 0.18s', width: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={color} />
        </div>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{label}</span>
      </div>
      <ChevronRight size={16} color="#94a3b8" />
    </button>
  );
}

function SeverityBadge({ severity }) {
  const colors = { Low: '#22c55e', Moderate: '#f59e0b', High: '#f97316', Critical: '#ef4444' };
  const c = colors[severity] || '#94a3b8';
  return (
    <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: c + '22', color: c, border: `1px solid ${c}44` }}>{severity}</span>
  );
}

function EmptyState({ navigate }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 20px', gap: 8 }}>
      <div style={{ width: 52, height: 52, borderRadius: 14, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <ClipboardList size={24} color="#cbd5e1" />
      </div>
      <p style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8', margin: 0 }}>No referrals yet</p>
      <p style={{ fontSize: 12, color: '#cbd5e1', margin: 0 }}>Submit your first referral to get started</p>
      <button
        onClick={() => navigate('/teacher/new-referral')}
        style={{ marginTop: 10, padding: '9px 20px', background: 'linear-gradient(135deg,#22c55e,#16a34a)', color: 'white', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer', boxShadow: '0 2px 8px rgba(34,197,94,0.35)', transition: 'opacity 0.15s' }}
        onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
        onMouseLeave={e => e.currentTarget.style.opacity = '1'}
      >
        + New Referral
      </button>
    </div>
  );
}
