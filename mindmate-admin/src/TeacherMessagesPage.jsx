/**
 * TeacherMessagesPage.jsx
 * Messenger-style chat: Teacher  Admin/Counselor
 * Uses: teacher_admin_messages (firestoreChat.js)
 *       teacher_referrals      (firestoreTeacherReferrals.js)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import {
  collection, onSnapshot, query, where, getDocs,
} from 'firebase/firestore';
import { db } from './firebase';

import { normalizeReferral } from './firestoreTeacherReferrals';
import {
  subscribeConversation, sendChatMessage, markChatRead,
  subscribeConvUnread, relativeTime,
} from './firestoreChat';
import { createTeacherNotification } from './firestoreTeacherNotifications';
import { createNotification } from './firestoreService';
import {
  Send, Info, CheckCheck, ArrowLeft,
  X, MessageSquare, Search,
} from 'lucide-react';
import { getDepartmentLabel } from './departmentOptions';

//  Constants 
const STATUS_COLORS = {
  New: '#3b82f6', 'Under Review': '#f59e0b', 'Assessment Required': '#8b5cf6',
  'Appointment Scheduled': '#22c55e', Resolved: '#14b8a6',
  Closed: '#64748b', Draft: '#94a3b8', Archived: '#94a3b8',
};

//  Sub-components 

function Avatar({ name = '', size = 36, bg = 'linear-gradient(135deg,#22c55e,#16a34a)' }) {
  const initials = name.trim().split(/\s+/).map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?';
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: size * 0.33, fontWeight: 800, flexShrink: 0 }}>
      {initials}
    </div>
  );
}

function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || '#94a3b8';
  return (
    <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: `${c}22`, color: c, border: `1px solid ${c}44`, whiteSpace: 'nowrap' }}>
      {status}
    </span>
  );
}

function MessageBubble({ msg, uid }) {
  const isMe = msg.senderId === uid;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexDirection: isMe ? 'row-reverse' : 'row' }}>
      {!isMe && (
        <Avatar
          name={msg.senderName || 'GC'}
          size={28}
          bg="linear-gradient(135deg,#3b82f6,#1d4ed8)"
        />
      )}
      <div style={{
        maxWidth: '65%', padding: '10px 14px', borderRadius: 16,
        borderBottomRightRadius: isMe ? 4 : 16,
        borderBottomLeftRadius: isMe ? 16 : 4,
        background: isMe ? 'linear-gradient(135deg,#22c55e,#16a34a)' : '#f1f5f9',
        color: isMe ? 'white' : '#1e293b',
        fontSize: 13, lineHeight: 1.55,
        wordBreak: 'break-word',
      }}>
        {!isMe && (
          <div style={{ fontSize: 10, fontWeight: 700, color: '#3b82f6', marginBottom: 4 }}>
            {msg.senderName}
          </div>
        )}
        <span style={{ whiteSpace: 'pre-wrap' }}>{msg.message}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end', marginTop: 4, opacity: 0.7, fontSize: 10 }}>
          {relativeTime(msg.createdAt)}
          {isMe && <CheckCheck size={12} style={{ color: msg.read ? '#86efac' : 'white' }} />}
        </div>
      </div>
      {isMe && <Avatar name="Me" size={28} bg="linear-gradient(135deg,#22c55e,#16a34a)" />}
    </div>
  );
}

function ConvoItem({ referral, active, lastMsg, unread, onClick }) {
  const preview = lastMsg
    ? lastMsg.message.slice(0, 50) + (lastMsg.message.length > 50 ? '' : '')
    : 'No messages yet  tap to start';
  const time = lastMsg ? relativeTime(lastMsg.createdAt) : relativeTime(referral.createdAt);
  const c = STATUS_COLORS[referral.status] || '#94a3b8';

  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%',
        padding: '12px 14px', background: active ? '#f0fdf4' : 'white',
        border: 'none', borderBottom: '1px solid #f8fafc',
        cursor: 'pointer', textAlign: 'left', transition: 'background 0.12s',
      }}
      onMouseEnter={e => { if (!active) e.currentTarget.style.background = '#f8fafc'; }}
      onMouseLeave={e => { if (!active) e.currentTarget.style.background = 'white'; }}
    >
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <Avatar name="Guidance Counselor" size={40} bg="linear-gradient(135deg,#3b82f6,#1d4ed8)" />
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -4, right: -4, width: 17, height: 17,
            background: '#ef4444', borderRadius: '50%', fontSize: 10, fontWeight: 800,
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid white',
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
          <span style={{ fontWeight: unread > 0 ? 800 : 700, fontSize: 13, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 130 }}>
            {referral.studentName}
          </span>
          <span style={{ fontSize: 10, color: '#94a3b8', flexShrink: 0, marginLeft: 4 }}>{time}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: c, flexShrink: 0 }} />
          <span style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {preview}
          </span>
        </div>
      </div>
    </button>
  );
}

function DetailPanel({ referral, onClose }) {
  const c = STATUS_COLORS[referral.status] || '#94a3b8';
  return (
    <div style={{ width: 'min(260px,100%)', borderLeft: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', background: 'white', overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 16px', borderBottom: '1px solid #f1f5f9' }}>
        <span style={{ fontWeight: 700, fontSize: 13, color: '#1e293b' }}>Referral Info</span>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={16} /></button>
      </div>
      <div style={{ flex: 1, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <StatusBadge status={referral.status} />
        <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', wordBreak: 'break-word' }}>{referral.referralId}</div>

        {[
          ['Student',    referral.studentName],
          ['Concern',    referral.concernType],
          ['Department / School', getDepartmentLabel(referral, '')],
          ['Year Level', referral.yearLevel],
          ['Subject',    referral.subject || ''],
          ['Severity',   referral.severity],
        ].map(([l, v]) => v && (
          <div key={l} style={{ paddingBottom: 10, borderBottom: '1px solid #f8fafc' }}>
            <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 700, marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{l}</div>
            <div style={{ fontSize: 12, color: '#1e293b', fontWeight: 600 }}>{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

//  Load referrals: teacherId == uid, fallback to teacherEmail == email 
async function loadTeacherReferrals(uid, email) {
  const results = new Map();

  // Primary: teacherId field
  try {
    const snap1 = await getDocs(
      query(
        collection(db, 'teacher_referrals'),
        where('teacherId', '==', uid),
        orderBy('createdAt', 'desc')
      )
    );
    snap1.docs.forEach(d => results.set(d.id, normalizeReferral({ id: d.id, ...d.data() })));
  } catch (err) {
    console.warn('loadTeacherReferrals[uid]:', err?.code);
  }

  // Fallback: teacherEmail (repairs old referrals that don't have teacherId)
  if (email) {
    try {
      const snap2 = await getDocs(
        query(
          collection(db, 'teacher_referrals'),
          where('teacherEmail', '==', email)
        )
      );
      snap2.docs.forEach(d => {
        if (!results.has(d.id)) {
          results.set(d.id, normalizeReferral({ id: d.id, ...d.data() }));
        }
      });
    } catch (err) {
      console.warn('loadTeacherReferrals[email]:', err?.code);
    }
  }

  return Array.from(results.values())
    .filter(r => r.status !== 'Draft')
    .sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() || 0;
      const tb = b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    });
}

//  Real-time subscription (primary) 
function subscribeTeacherReferrals(uid, email, onData) {
  const unsubs = [];
  const map = new Map();

  const emit = () => {
    const sorted = Array.from(map.values())
      .filter(r => r.status !== 'Draft')
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis?.() || 0;
        const tb = b.createdAt?.toMillis?.() || 0;
        return tb - ta;
      });
    onData(sorted);
  };

  // by teacherId
  if (uid) {
    try {
      const u1 = onSnapshot(
        query(collection(db, 'teacher_referrals'), where('teacherId', '==', uid), orderBy('createdAt', 'desc')),
        snap => {
          snap.docs.forEach(d => map.set(d.id, normalizeReferral({ id: d.id, ...d.data() })));
          emit();
        },
        err => console.warn('sub[teacherId]:', err?.code)
      );
      unsubs.push(u1);
    } catch (err) { console.warn(err?.message); }
  }

  // by teacherEmail (fallback)
  if (email) {
    try {
      const u2 = onSnapshot(
        query(collection(db, 'teacher_referrals'), where('teacherEmail', '==', email)),
        snap => {
          snap.docs.forEach(d => {
            if (!map.has(d.id)) map.set(d.id, normalizeReferral({ id: d.id, ...d.data() }));
          });
          emit();
        },
        err => console.warn('sub[teacherEmail]:', err?.code)
      );
      unsubs.push(u2);
    } catch (err) { console.warn(err?.message); }
  }

  return () => unsubs.forEach(u => u());
}

//  Main component 
export default function TeacherMessagesPage() {
  const { user }   = useAuth();
  const navigate   = useNavigate();
  const [params]   = useSearchParams();

  const [referrals,  setReferrals]  = useState([]);
  const [lastMsgs,   setLastMsgs]   = useState({});  // { [referralId]: msg }
  const [unreadMap,  setUnreadMap]  = useState({});  // { [referralId]: count }
  const [active,     setActive]     = useState(null);
  const [messages,   setMessages]   = useState([]);
  const [text,       setText]       = useState('');
  const [sending,    setSending]    = useState(false);
  const [showDetail, setShowDetail] = useState(true);
  const [view,       setView]       = useState('list');
  const [loading,    setLoading]    = useState(true);
  const [search,     setSearch]     = useState('');

  const endRef   = useRef(null);
  const inputRef = useRef(null);
  const uid      = user?.uid;
  const email    = user?.email;

  //  Load referral conversations 
  useEffect(() => {
    if (!uid) return;
    const unsub = subscribeTeacherReferrals(uid, email, data => {
      setReferrals(data);
      setLoading(false);
    });
    return unsub;
  }, [uid, email]);

  //  Subscribe to last message per referral 
  useEffect(() => {
    if (!referrals.length) return;
    const unsubs = referrals.map(r =>
      onSnapshot(
        // No orderBy  sorts client-side to avoid composite index requirement
        query(collection(db, 'teacher_referral_messages'), where('referralId', '==', r.id)),
        snap => {
          const msgs = snap.docs
            .map(d => ({ id: d.id, ...d.data() }))
            .sort((a, b) => {
              const ta = a.createdAt?.toMillis?.() || 0;
              const tb = b.createdAt?.toMillis?.() || 0;
              return tb - ta; // newest first
            });
          setLastMsgs(prev => ({ ...prev, [r.id]: msgs[0] || null }));
        },
        () => {}
      )
    );
    return () => unsubs.forEach(u => u());
  }, [referrals.length]);


  //  Subscribe to unread counts per referral 
  useEffect(() => {
    if (!referrals.length || !uid) return;
    const unsubs = referrals.map(r => {
      return subscribeConvUnread(r.id, uid, count => {
        setUnreadMap(prev => ({ ...prev, [r.id]: count }));
      });
    });
    return () => unsubs.forEach(u => u());
  }, [referrals.length, uid]);

  //  Subscribe to messages in active conversation 
  useEffect(() => {
    if (!active?.id) return;
    const unsub = subscribeConversation(active.id, setMessages);
    return unsub;
  }, [active?.id]);

  //  Mark messages read when opening a conversation 
  useEffect(() => {
    if (active?.id && uid) markChatRead(active.id, uid);
  }, [active?.id, uid, messages.length]);

  //  Scroll to bottom 
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  //  Auto-select referral from URL param 
  useEffect(() => {
    const rid = params.get('referralId');
    if (rid && referrals.length && !active) {
      const found = referrals.find(r => r.id === rid);
      if (found) { setActive(found); setView('chat'); }
    }
  }, [params, referrals.length]);

  //  Send message 
  const handleSend = useCallback(async () => {
    if (!text.trim() || !active || sending) return;
    const msgText = text.trim();

    //  Debug logs (remove after confirming chat works) 
    console.log('[Teacher] Current User:', { uid, email });
    console.log('[Teacher] Referral:', { id: active.id, studentName: active.studentName });
    console.log('[Teacher] Message:', msgText);

    setSending(true);
    try {
      await sendChatMessage({
        referralId: active.id,
        senderId:   uid,
        senderName: user.displayName || user.email?.split('@')[0] || 'Teacher',
        senderRole: 'teacher',
        receiverId: '', // admin reads all messages by referralId
        message:    msgText,
      });

      // Clear input ONLY after confirmed write
      setText('');

      // Notify admin  non-blocking, never fails send
      createNotification({
        title:    'New Teacher Message',
        message:  `${user.displayName || user.email?.split('@')[0] || 'Teacher'}: "${msgText.slice(0, 60)}${msgText.length > 60 ? '' : ''}"`,
        type:     'Message',
        priority: 'Medium',
        audience: 'admin',
        referralId: active.id,
      }).catch(e => console.warn('[Teacher] Admin notify failed (non-blocking):', e.message));

    } catch (err) {
      console.error('[Teacher] Chat send error:', err.code, err.message);
      alert(`Failed to send message: ${err.message}`);
      // Input is NOT cleared so user can retry
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }, [text, active, sending, uid, user]);


  const openConvo = (ref) => { setActive(ref); setView('chat'); };

  const filtered = referrals.filter(r => {
    if (!search) return true;
    const q = search.toLowerCase();
    return r.studentName?.toLowerCase().includes(q) || r.concernType?.toLowerCase().includes(q);
  });

  const totalUnread = Object.values(unreadMap).reduce((a, b) => a + b, 0);

  return (
    <div style={{
      display: 'flex', height: '100%', background: 'white', borderRadius: 16,
      border: '1px solid #e2e8f0', overflow: 'hidden', margin: -24,
      fontFamily: "'Inter','Outfit',system-ui,sans-serif",
    }}>

      {/*  Left: Conversation List  */}
      <div
        className={`msg-list ${view === 'chat' ? 'msg-list-hidden' : ''}`}
        style={{ width: 260, minWidth: 260, borderRight: '1px solid #f1f5f9', display: 'flex', flexDirection: 'column', background: 'white' }}
      >
        {/* Header */}
        <div style={{ padding: '14px 14px 10px', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 800, fontSize: 14, color: '#1e293b' }}>Messages</span>
            {totalUnread > 0 && (
              <span style={{ padding: '2px 8px', borderRadius: 20, background: '#ef444422', color: '#ef4444', fontSize: 11, fontWeight: 800 }}>
                {totalUnread} unread
              </span>
            )}
          </div>
          {/* Search */}
          <div style={{ position: 'relative', marginTop: 8 }}>
            <Search size={13} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', pointerEvents: 'none' }} />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search"
              style={{ width: '100%', paddingLeft: 30, paddingRight: 10, paddingTop: 7, paddingBottom: 7, border: '1.5px solid #e2e8f0', borderRadius: 8, fontSize: 12, outline: 'none', background: '#f8fafc', boxSizing: 'border-box' }}
              onFocus={e => e.target.style.borderColor = '#22c55e'}
              onBlur={e => e.target.style.borderColor = '#e2e8f0'}
            />
          </div>
        </div>

        {/* List */}
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loading && [...Array(4)].map((_, i) => (
            <div key={i} style={{ margin: '10px 14px', height: 54, background: '#f8fafc', borderRadius: 10, animation: 'pulse 1.5s infinite' }} />
          ))}

          {!loading && filtered.length === 0 && (
            <div style={{ padding: '40px 16px', textAlign: 'center', color: '#94a3b8' }}>
              <MessageSquare size={28} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.35 }} />
              <p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>No conversations yet</p>
              <p style={{ margin: '4px 0 0', fontSize: 11 }}>
                {search ? 'No referrals match your search.' : 'Submit a referral to begin chatting with the counselor.'}
              </p>
            </div>
          )}

          {filtered.map(ref => (
            <ConvoItem
              key={ref.id}
              referral={ref}
              active={active?.id === ref.id}
              lastMsg={lastMsgs[ref.id] || null}
              unread={unreadMap[ref.id] || 0}
              onClick={() => openConvo(ref)}
            />
          ))}
        </div>
      </div>

      {/*  Center: Chat Window  */}
      <div
        className={`msg-chat ${view === 'list' ? 'msg-chat-hidden' : ''}`}
        style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}
      >
        {!active ? (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, color: '#94a3b8', padding: 20 }}>
            <div style={{ width: 72, height: 72, borderRadius: 20, background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <MessageSquare size={36} color="#22c55e" style={{ opacity: 0.6 }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontWeight: 700, margin: 0, fontSize: 14, color: '#64748b' }}>Select a referral to chat</p>
              <p style={{ margin: '4px 0 0', fontSize: 12 }}>Messages with the guidance counselor appear here.</p>
            </div>
          </div>
        ) : (
          <>
            {/* Chat header */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid #f1f5f9', flexShrink: 0, background: 'white' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  className="msg-back-btn"
                  onClick={() => setView('list')}
                  style={{ display: 'none', background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 4, marginRight: 2 }}
                >
                  <ArrowLeft size={18} />
                </button>
                <Avatar name="Guidance Counselor" size={38} bg="linear-gradient(135deg,#3b82f6,#1d4ed8)" />
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13, color: '#1e293b' }}>Guidance Counselor</div>
                  <div style={{ fontSize: 11, color: '#64748b', marginTop: 1 }}>Re: {active.studentName}</div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <StatusBadge status={active.status} />
                <button
                  onClick={() => setShowDetail(d => !d)}
                  title="Toggle referral details"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 6, borderRadius: 8, color: showDetail ? '#22c55e' : '#94a3b8', transition: 'color 0.15s' }}
                >
                  <Info size={18} />
                </button>
              </div>
            </div>

            {/* Message area */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: 12, background: '#fafafa' }}>
              {messages.length === 0 && (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', padding: '40px 20px', textAlign: 'center' }}>
                  <MessageSquare size={32} style={{ marginBottom: 8, opacity: 0.3 }} />
                  <p style={{ margin: 0, fontWeight: 700, fontSize: 13 }}>No messages yet</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12 }}>Start the conversation with the guidance counselor.</p>
                </div>
              )}
              {messages.map(msg => (
                <MessageBubble key={msg.id} msg={msg} uid={uid} />
              ))}
              <div ref={endRef} />
            </div>

            {/* Input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 14px', borderTop: '1px solid #f1f5f9', flexShrink: 0, background: 'white' }}>
              <input
                ref={inputRef}
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                placeholder="Type a message"
                style={{ flex: 1, padding: '10px 16px', border: '1.5px solid #e2e8f0', borderRadius: 24, fontSize: 13, outline: 'none', background: '#f8fafc', transition: 'border-color 0.15s' }}
                onFocus={e => e.target.style.borderColor = '#22c55e'}
                onBlur={e => e.target.style.borderColor = '#e2e8f0'}
              />
              <button
                onClick={handleSend}
                disabled={!text.trim() || sending}
                style={{
                  width: 40, height: 40, borderRadius: '50%',
                  background: text.trim() ? 'linear-gradient(135deg,#22c55e,#16a34a)' : '#f1f5f9',
                  color: text.trim() ? 'white' : '#94a3b8',
                  border: 'none', cursor: text.trim() ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0, transition: 'all 0.15s',
                  boxShadow: text.trim() ? '0 2px 8px rgba(34,197,94,0.4)' : 'none',
                }}
              >
                <Send size={16} />
              </button>
            </div>
          </>
        )}
      </div>

      {/*  Right: Detail Panel  */}
      {showDetail && active && (
        <div className="msg-detail-panel" style={{ display: 'flex' }}>
          <DetailPanel referral={active} onClose={() => setShowDetail(false)} />
        </div>
      )}

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.5} }
        @media (max-width: 900px) { .msg-detail-panel { display:none!important; } }
        @media (max-width: 640px) {
          .msg-list { width:100%!important; min-width:0!important; }
          .msg-list-hidden { display:none!important; }
          .msg-chat { width:100%!important; }
          .msg-chat-hidden { display:none!important; }
          .msg-back-btn { display:flex!important; }
        }
      `}</style>
    </div>
  );
}
