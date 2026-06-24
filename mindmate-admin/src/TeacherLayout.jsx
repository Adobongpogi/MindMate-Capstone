import React, { useState, useEffect, useRef } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { useAuth } from './AuthProvider';
import {
  LayoutDashboard, MessageSquare, FilePlus, ClipboardList,
  FileEdit, Archive, LogOut, Menu, X, Bell, ChevronDown,
  BookOpen, Users, CheckCheck, Trash2,
} from 'lucide-react';
import {
  subscribeTeacherNotifications,
  markTeacherNotificationRead,
  markAllTeacherNotificationsRead,
  deleteTeacherNotification,
  NOTIF_CONFIG,
} from './firestoreTeacherNotifications';

//  Nav items 
const NAV_ITEMS = [
  { to: '/teacher/dashboard',    label: 'Dashboard',    icon: LayoutDashboard },
  { to: '/teacher/messages',     label: 'Messages',     icon: MessageSquare },
  { to: '/teacher/new-referral', label: 'New Referral', icon: FilePlus },
  { to: '/teacher/my-referrals', label: 'My Referrals', icon: ClipboardList },
  { to: '/teacher/drafts',       label: 'Drafts',       icon: FileEdit },
  { to: '/teacher/archived',     label: 'Archived',     icon: Archive },
];

//  Notification Dropdown 
function NotificationDropdown({ notifications, teacherId, onClose, navigate }) {
  const unreadIds = notifications.filter(n => !n.read).map(n => n.id);

  const handleClick = async (notif) => {
    if (!notif.read) await markTeacherNotificationRead(notif.id);
    onClose();
    if (notif.route) navigate(notif.route + (notif.referralId ? `?referralId=${notif.referralId}` : ''));
  };

  const handleMarkAll = async () => {
    await markAllTeacherNotificationsRead(teacherId);
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await deleteTeacherNotification(id);
  };

  return (
    <div style={{
      position:'absolute', top:'calc(100% + 8px)', right:0,
      background:'white', borderRadius:16, border:'1px solid #e2e8f0',
      boxShadow:'0 8px 40px rgba(0,0,0,0.14)', width:'min(360px,92vw)',
      zIndex:200, overflow:'hidden',
      animation:'dropIn 0.18s ease',
    }}>
      {/* Header */}
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'14px 16px', borderBottom:'1px solid #f1f5f9' }}>
        <div style={{ fontWeight:800, fontSize:14, color:'#1e293b' }}>
          Notifications
          {unreadIds.length > 0 && (
            <span style={{ marginLeft:8, padding:'2px 8px', borderRadius:20, background:'#ef444422', color:'#ef4444', fontSize:11, fontWeight:700 }}>
              {unreadIds.length} new
            </span>
          )}
        </div>
        {unreadIds.length > 0 && (
          <button onClick={handleMarkAll} style={{ display:'flex', alignItems:'center', gap:4, background:'none', border:'none', cursor:'pointer', fontSize:12, fontWeight:700, color:'#22c55e' }}>
            <CheckCheck size={14} /> Mark all read
          </button>
        )}
      </div>

      {/* List */}
      <div style={{ maxHeight:400, overflowY:'auto' }}>
        {notifications.length === 0 && (
          <div style={{ padding:'40px 20px', textAlign:'center', color:'#94a3b8' }}>
            <Bell size={28} style={{ margin:'0 auto 8px', display:'block', opacity:0.4 }} />
            <p style={{ margin:0, fontWeight:700, fontSize:13 }}>No notifications</p>
            <p style={{ margin:'4px 0 0', fontSize:12 }}>You're all caught up!</p>
          </div>
        )}

        {notifications.map(n => (
          <div
            key={n.id}
            onClick={() => handleClick(n)}
            style={{
              display:'flex', alignItems:'flex-start', gap:10, padding:'12px 16px',
              cursor:'pointer', borderBottom:'1px solid #f8fafc',
              background: n.read ? 'white' : '#f0fdf4',
              transition:'background 0.12s',
            }}
            onMouseEnter={e => e.currentTarget.style.background = n.read ? '#f8fafc' : '#dcfce7'}
            onMouseLeave={e => e.currentTarget.style.background = n.read ? 'white' : '#f0fdf4'}
          >
            {/* Icon dot */}
            <div style={{ width:36, height:36, borderRadius:10, background: n.bg || '#f1f5f9', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
              <Bell size={16} color={n.color || '#64748b'} />
            </div>

            <div style={{ flex:1, minWidth:0 }}>
              <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                <span style={{ fontWeight: n.read ? 600 : 800, fontSize:13, color:'#1e293b' }}>{n.title}</span>
                {!n.read && <span style={{ width:7, height:7, borderRadius:'50%', background:'#22c55e', flexShrink:0 }} />}
              </div>
              <p style={{ margin:'2px 0 4px', fontSize:12, color:'#64748b', lineHeight:1.4 }}>{n.message}</p>
              <span style={{ fontSize:10, color:'#94a3b8', fontWeight:600 }}>
                {n.createdAt
                  ? (typeof n.createdAt.toDate === 'function'
                      ? new Date(n.createdAt.toDate()).toLocaleString('en-US', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' })
                      : new Date(n.createdAt).toLocaleString())
                  : 'Just now'}
              </span>
            </div>

            <button
              onClick={(e) => handleDelete(e, n.id)}
              style={{ background:'none', border:'none', cursor:'pointer', color:'#cbd5e1', padding:4, borderRadius:6, flexShrink:0 }}
              onMouseEnter={e => { e.currentTarget.style.color='#ef4444'; e.currentTarget.style.background='#fff5f5'; }}
              onMouseLeave={e => { e.currentTarget.style.color='#cbd5e1'; e.currentTarget.style.background='none'; }}
            >
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>

      <style>{`@keyframes dropIn{ from{opacity:0;transform:translateY(-8px)} to{opacity:1;transform:translateY(0)} }`}</style>
    </div>
  );
}

//  Main Layout 
export default function TeacherLayout() {
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [profileOpen,  setProfileOpen]  = useState(false);
  const [notifOpen,    setNotifOpen]    = useState(false);
  const [notifications, setNotifications] = useState([]);

  const { user }  = useAuth();
  const navigate  = useNavigate();
  const notifRef  = useRef(null);
  const profileRef = useRef(null);

  // Real-time notifications
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeTeacherNotifications(user.uid, setNotifications);
    return unsub;
  }, [user?.uid]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target))   setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleLogout = async () => {
    try { await signOut(auth); navigate('/login', { replace:true }); }
    catch (err) { console.error('Logout:', err); }
  };

  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Teacher';
  const initials    = displayName.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <div style={{ display:'flex', height:'100vh', background:'#f8fafc', fontFamily:"'Inter','Outfit',system-ui,sans-serif", overflow:'hidden' }}>

      {/*  Sidebar  */}
      <aside style={{
        width:220, minWidth:220, background:'white', borderRight:'1px solid #e2e8f0',
        display:'flex', flexDirection:'column', overflowY:'auto', zIndex:50,
        transition:'transform 0.25s ease',
      }} className={`teacher-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>

        {/* Logo */}
        <div style={{ display:'flex', alignItems:'center', gap:10, padding:'18px 16px 14px', borderBottom:'1px solid #f1f5f9' }}>
          <div style={{ width:36, height:36, background:'linear-gradient(135deg,#22c55e,#16a34a)', borderRadius:10, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
            <BookOpen size={20} color="white" />
          </div>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:13, fontWeight:800, color:'#1e293b', lineHeight:1.2 }}>Teacher Referral</div>
            <div style={{ fontSize:11, color:'#64748b', lineHeight:1.2 }}>Management</div>
          </div>
          <button onClick={() => setSidebarOpen(false)} className="sidebar-close-btn" style={{ display:'none', background:'none', border:'none', color:'#94a3b8', cursor:'pointer', padding:4 }}>
            <X size={18} />
          </button>
        </div>

        {/* New Referral CTA */}
        <NavLink to="/teacher/new-referral" onClick={() => setSidebarOpen(false)} style={{ display:'flex', alignItems:'center', gap:8, margin:'14px 14px 10px', background:'linear-gradient(135deg,#22c55e,#16a34a)', color:'white', padding:'9px 14px', borderRadius:10, fontSize:13, fontWeight:700, textDecoration:'none', boxShadow:'0 2px 8px rgba(34,197,94,0.35)', transition:'opacity 0.15s' }}
          onMouseEnter={e=>e.currentTarget.style.opacity='0.88'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
          <FilePlus size={16} /> + New Referral
        </NavLink>

        {/* Nav */}
        <nav style={{ display:'flex', flexDirection:'column', padding:'4px 10px', gap:2 }}>
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => isActive ? 'nav-item nav-active' : 'nav-item'}
              style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', borderRadius:9, fontSize:13, fontWeight:500, color:'#475569', textDecoration:'none', transition:'all 0.15s' }}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Labels */}
        <div style={{ padding:'14px 16px 8px', borderTop:'1px solid #f1f5f9', marginTop:6 }}>
          <div style={{ fontSize:11, fontWeight:700, color:'#94a3b8', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:8 }}>Labels</div>
          {[['#4f8ef7','Academic'],['#f7934f','Behavioral'],['#22c55e','Attendance'],['#a855f7','Emotional']].map(([color, label]) => (
            <div key={label} style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, color:'#475569', padding:'5px 0', cursor:'pointer' }}>
              <span style={{ width:10, height:10, borderRadius:'50%', background:color, flexShrink:0 }} />
              {label}
            </div>
          ))}
        </div>

        {/* Help */}
        <div style={{ margin:'auto 14px 14px', background:'#f8fafc', border:'1px solid #e2e8f0', borderRadius:12, padding:'14px 12px', display:'flex', flexDirection:'column', gap:6 }}>
          <div style={{ width:34, height:34, background:'#dcfce7', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center' }}>
            <Users size={18} color="#16a34a" />
          </div>
          <div style={{ fontSize:13, fontWeight:700, color:'#1e293b' }}>Need Help?</div>
          <div style={{ fontSize:11, color:'#64748b', lineHeight:1.4 }}>Contact guidance office for support.</div>
          <button onClick={() => { navigate('/teacher/messages'); setSidebarOpen(false); }}
            style={{ width:'100%', padding:8, background:'linear-gradient(135deg,#22c55e,#16a34a)', color:'white', border:'none', borderRadius:8, fontSize:12, fontWeight:700, cursor:'pointer', marginTop:4 }}>
            Contact Counselor
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ display:'none', position:'fixed', inset:0, background:'rgba(0,0,0,0.4)', zIndex:49 }} className="sidebar-overlay" />
      )}

      {/*  Main  */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden' }}>

        {/* Topbar */}
        <header style={{ height:60, background:'white', borderBottom:'1px solid #e2e8f0', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 20px', flexShrink:0 }}>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <button onClick={() => setSidebarOpen(true)} className="hamburger-btn" style={{ display:'none', background:'none', border:'none', color:'#64748b', cursor:'pointer', padding:6, borderRadius:8 }}>
              <Menu size={20} />
            </button>
            <div style={{ fontSize:14, fontWeight:600, color:'#475569' }} className="topbar-title">
              Student Support &amp; Referral System
            </div>
          </div>

          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            {/* Notification bell */}
            <div ref={notifRef} style={{ position:'relative' }}>
              <button
                onClick={() => { setNotifOpen(o => !o); setProfileOpen(false); }}
                style={{ position:'relative', background:'none', border:'none', color:'#475569', cursor:'pointer', padding:8, borderRadius:10, transition:'background 0.12s' }}
                onMouseEnter={e=>e.currentTarget.style.background='#f1f5f9'}
                onMouseLeave={e=>e.currentTarget.style.background='none'}
              >
                <Bell size={20} />
                {unreadCount > 0 && (
                  <span style={{ position:'absolute', top:4, right:4, width:17, height:17, background:'#ef4444', borderRadius:'50%', fontSize:10, fontWeight:800, color:'white', display:'flex', alignItems:'center', justifyContent:'center', border:'2px solid white' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <NotificationDropdown
                  notifications={notifications}
                  teacherId={user?.uid}
                  onClose={() => setNotifOpen(false)}
                  navigate={navigate}
                />
              )}
            </div>

            {/* Profile */}
            <div ref={profileRef} style={{ position:'relative' }}>
              <button
                onClick={() => { setProfileOpen(o => !o); setNotifOpen(false); }}
                style={{ display:'flex', alignItems:'center', gap:8, background:'none', border:'none', cursor:'pointer', padding:'6px 10px', borderRadius:10, transition:'background 0.15s' }}
                onMouseEnter={e=>e.currentTarget.style.background='#f1f5f9'}
                onMouseLeave={e=>e.currentTarget.style.background='none'}
              >
                <div style={{ width:36, height:36, borderRadius:'50%', background:'linear-gradient(135deg,#22c55e,#16a34a)', display:'flex', alignItems:'center', justifyContent:'center', color:'white', fontSize:13, fontWeight:700, flexShrink:0 }}>
                  {initials}
                </div>
                <div style={{ textAlign:'left' }} className="profile-info-text">
                  <div style={{ fontSize:13, fontWeight:700, color:'#1e293b', lineHeight:1.2 }}>{displayName}</div>
                  <div style={{ fontSize:11, color:'#64748b', lineHeight:1.2 }}>Teacher</div>
                </div>
                <ChevronDown size={16} color="#94a3b8" style={{ transform: profileOpen ? 'rotate(180deg)' : 'none', transition:'transform 0.2s' }} />
              </button>

              {profileOpen && (
                <div style={{ position:'absolute', right:0, top:'calc(100% + 8px)', background:'white', border:'1px solid #e2e8f0', borderRadius:14, boxShadow:'0 8px 30px rgba(0,0,0,0.12)', minWidth:220, zIndex:100, overflow:'hidden', animation:'dropIn 0.15s ease' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:10, padding:'14px 16px', borderBottom:'1px solid #f1f5f9' }}>
                    <div style={{ width:32, height:32, borderRadius:'50%', background:'linear-gradient(135deg,#22c55e,#16a34a)', display:'flex', alignItems:'center', justifyContent:'center', color:'white', fontSize:12, fontWeight:700 }}>{initials}</div>
                    <div>
                      <div style={{ fontSize:13, fontWeight:700, color:'#1e293b' }}>{displayName}</div>
                      <div style={{ fontSize:11, color:'#64748b' }}>{user?.email}</div>
                    </div>
                  </div>
                  <button onClick={handleLogout} style={{ display:'flex', alignItems:'center', gap:10, width:'100%', padding:'12px 16px', background:'none', border:'none', cursor:'pointer', fontSize:13, fontWeight:700, color:'#ef4444', textAlign:'left', transition:'background 0.12s' }}
                    onMouseEnter={e=>e.currentTarget.style.background='#fff5f5'}
                    onMouseLeave={e=>e.currentTarget.style.background='none'}>
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main style={{ flex:1, overflowY:'auto', padding:24 }}>
          <Outlet />
        </main>
      </div>

      {/*  Scoped styles  */}
      <style>{`
        .nav-item:hover { background: #f1f5f9 !important; color: #1e293b !important; }
        .nav-active     { background: #dcfce7 !important; color: #16a34a !important; font-weight: 700 !important; }

        @media (max-width: 768px) {
          .teacher-sidebar {
            position: fixed !important; left: 0; top: 0; bottom: 0;
            transform: translateX(-100%) !important; width: 260px !important;
          }
          .sidebar-open { transform: translateX(0) !important; }
          .sidebar-close-btn { display: flex !important; }
          .sidebar-overlay   { display: block !important; }
          .hamburger-btn     { display: flex !important; }
          .topbar-title      { display: none; }
          .profile-info-text { display: none; }
        }

        @keyframes dropIn {
          from { opacity:0; transform: translateY(-8px); }
          to   { opacity:1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
