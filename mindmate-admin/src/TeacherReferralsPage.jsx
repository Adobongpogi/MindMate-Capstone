import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ClipboardList, Bell, Search, AlertTriangle, X, RefreshCw,
  ChevronLeft, ChevronRight, Check, Eye, UserCheck2, Calendar,
  XCircle, AlertCircle, Download, Filter, User, Mail,
  BookOpen, FileText, Clock, CheckCircle2, TrendingUp,
  MoreVertical, Building2, ShieldAlert, Send, MessageSquare, CheckCheck,
} from 'lucide-react';
import {
  subscribeTeacherReferrals, updateReferralStatus,
  sendMessage, SEVERITY_STYLES, STATUS_STYLES,
  fmtDate, fmtDatetime, tsToMs,
} from './firestoreTeacherReferrals';
import { createTeacherNotification } from './firestoreTeacherNotifications';
import {
  subscribeConversation, sendChatMessage, markChatRead,
  subscribeConvUnread, relativeTime as chatRelTime,
} from './firestoreChat';
import { useAuth } from './AuthProvider';
import { ALL_DEPARTMENTS_OPTION, DepartmentSelect, getDepartmentLabel } from './departmentOptions';

const PER_PAGE = 8;

const CONCERN_COLORS = {
  'Lack of Participation':  'bg-slate-100 text-slate-700',
  'Emotional Concern':      'bg-pink-100 text-pink-700',
  'Behavioral Concern':     'bg-blue-100 text-blue-700',
  'Academic Decline':       'bg-amber-100 text-amber-700',
  'Low Motivation':         'bg-purple-100 text-purple-700',
  'Social Withdrawal':      'bg-indigo-100 text-indigo-700',
  'Attendance Issue':       'bg-orange-100 text-orange-700',
  'Self-Harm Risk':         'bg-red-100 text-red-700',
};

function concernStyle(type) {
  return CONCERN_COLORS[type] || 'bg-slate-100 text-slate-700';
}

//  Loading Skeleton 

function LoadingSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft flex items-center gap-4">
        <div className="w-12 h-12 bg-slate-100 rounded-xl" />
        <div className="space-y-2 flex-1">
          <div className="w-48 h-5 bg-slate-100 rounded-lg" />
          <div className="w-80 h-3 bg-slate-100 rounded-lg" />
        </div>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft space-y-3">
            <div className="w-10 h-10 bg-slate-100 rounded-xl" />
            <div className="w-12 h-8 bg-slate-100 rounded-lg" />
            <div className="w-28 h-3 bg-slate-100 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        <div className="p-5 border-b border-slate-100">
          <div className="w-48 h-5 bg-slate-100 rounded-lg" />
        </div>
        <div className="p-5 space-y-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="w-8 h-8 bg-slate-100 rounded-full" />
              <div className="flex-1 h-4 bg-slate-100 rounded-lg" />
              <div className="w-24 h-4 bg-slate-100 rounded-lg" />
              <div className="w-20 h-6 bg-slate-100 rounded-full" />
              <div className="w-16 h-6 bg-slate-100 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

//  Referral Drawer 

function ReferralDrawer({ referral, onClose, onStatusChange }) {
  const { user }              = useAuth();
  const [updating, setUpdating] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [replyText,  setReplyText]  = useState('');
  const [replying,   setReplying]   = useState(false);
  const [replyToast, setReplyToast] = useState(null);

  const showReplyToast = (msg, type = 'success') => {
    setReplyToast({ msg, type });
    setTimeout(() => setReplyToast(null), 3500);
  };

  const handleReply = async () => {
    if (!replyText.trim() || replying) return;
    const text = replyText.trim();
    setReplying(true);
    try {
      // 1. Save message to teacher_referral_messages
      await sendMessage({
        conversationId: referral.id,
        referralId:     referral.id,
        senderId:       user?.uid || 'admin',
        senderName:     user?.displayName || user?.email?.split('@')[0] || 'Guidance Counselor',
        senderRole:     'counselor',
        message:        text,
      });
      // 2. Notify the teacher
      if (referral.teacherId) {
        await createTeacherNotification({
          teacherId:  referral.teacherId,
          type:       'counselor_replied',
          title:      'Counselor Replied',
          message:    `A counselor replied to your referral for ${referral.studentName}: "${text.slice(0, 80)}${text.length > 80 ? '' : ''}"`,
          referralId: referral.id,
          route:      '/teacher/messages',
        });
      }
      setReplyText('');
      showReplyToast('Reply sent to teacher.');
    } catch (err) {
      console.error('handleReply:', err);
      showReplyToast('Failed to send reply.', 'error');
    } finally { setReplying(false); }
  };

  const ss = SEVERITY_STYLES[referral.severity] || SEVERITY_STYLES.Low;
  const st = STATUS_STYLES[referral.status]     || STATUS_STYLES['New'];

  const handleStatus = async (status) => {
    if (updating) return;
    setUpdating(true);
    try {
      await updateReferralStatus(referral.id, status);
      onStatusChange?.(referral.id, status);
      setFeedback(`Status updated to "${status}"`);
      setTimeout(() => setFeedback(null), 3000);
    } catch (err) {
      console.error('updateReferralStatus:', err);
      setFeedback('Failed to update status.');
    } finally { setUpdating(false); }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full md:w-[440px] bg-white shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 animate-in slide-in-from-right-4 duration-300">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-base font-bold text-slate-800">Referral Details</h2>
          <p className="text-xs text-slate-400 mt-0.5">Referral ID: {referral.referralId || referral.id || ''}</p>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* Status + Severity row */}
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3">
          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${st.bg} ${st.text} ${st.border}`}>{referral.status}</span>
          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${ss.bg} ${ss.text} ${ss.border}`}>{referral.severity} Severity</span>
          <span className="text-[10px] text-slate-400 ml-auto">{fmtDate(referral.createdAt)}</span>
        </div>

        {/* Feedback */}
        {feedback && (
          <div className="mx-5 mt-3 px-3 py-2 bg-green-50 text-green-700 text-xs font-semibold rounded-xl border border-green-100 flex items-center gap-2">
            <Check className="w-3.5 h-3.5 shrink-0" />{feedback}
          </div>
        )}

        <div className="px-5 py-4 space-y-5">
          {/* Section 1  Student Information */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-green-100 rounded-lg">
                <User className="w-3.5 h-3.5 text-green-600" />
              </div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Student Information</h4>
            </div>
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 grid grid-cols-2 gap-3">
              {[
                ['Full Name',      referral.studentName],
                ['Student Number', referral.studentNumber],
                ['Department / School', getDepartmentLabel(referral, 'N/A')],
                ['Year Level',     referral.yearLevel],
              ].map(([label, val]) => (
                <div key={label}>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">{label}</p>
                  <p className="text-xs font-semibold text-slate-700">{val || 'N/A'}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Section 2  Teacher Information */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-blue-100 rounded-lg">
                <UserCheck2 className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Teacher Information</h4>
            </div>
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 space-y-2.5">
              {[
                ['Teacher Name',  referral.teacherName],
                ['Teacher Email', referral.teacherEmail],
                ['Department',    getDepartmentLabel(referral, 'N/A')],
              ].map(([label, val]) => (
                <div key={label} className="flex items-start gap-2">
                  <div>
                    <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">{label}</p>
                    <p className="text-xs font-semibold text-slate-700">{val || 'N/A'}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Section 3  Referral Information */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-amber-100 rounded-lg">
                <ClipboardList className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Referral Information</h4>
            </div>
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 grid grid-cols-2 gap-3">
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Concern Type</p>
                <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${concernStyle(referral.concernType)}`}>{referral.concernType || 'N/A'}</span>
              </div>
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Severity Level</p>
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${ss.bg} ${ss.text} ${ss.border}`}>{referral.severity || 'N/A'}</span>
              </div>
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Date Submitted</p>
                <p className="text-xs font-semibold text-slate-700">{fmtDatetime(referral.createdAt)}</p>
              </div>
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mb-0.5">Last Updated</p>
                <p className="text-xs font-semibold text-slate-700">{fmtDatetime(referral.updatedAt) || ''}</p>
              </div>
            </div>
          </section>

          {/* Section 4  Observation Report */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <div className="p-1.5 bg-purple-100 rounded-lg">
                <FileText className="w-3.5 h-3.5 text-purple-600" />
              </div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Observation Report</h4>
            </div>
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100">
              {referral.observationReport ? (
                <p className="text-xs text-slate-600 leading-relaxed">{referral.observationReport}</p>
              ) : (
                <p className="text-xs text-slate-400 italic">No observation report submitted.</p>
              )}
            </div>
          </section>

          {/* Future placeholders */}
          <div className="border border-dashed border-slate-200 rounded-xl p-3.5 space-y-1.5">
            <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">Future Integrations</p>
            {['Student Wellness Monitoring', 'NLP Alerts', 'Automatic Risk Scoring', 'Student Case Profile'].map(item => (
              <div key={item} className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-200" />
                <p className="text-[11px] text-slate-300 font-medium">{item}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Actions Footer */}
      <div className="px-5 py-4 border-t border-slate-100 shrink-0 space-y-2">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Quick Actions</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => handleStatus('Under Review')}
            disabled={updating || referral.status === 'Under Review'}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Search className="w-3.5 h-3.5" /> Mark Under Review
          </button>
          <button
            onClick={() => handleStatus('Assessment Required')}
            disabled={updating || referral.status === 'Assessment Required'}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ClipboardList className="w-3.5 h-3.5" /> Assessment Required
          </button>
          <button
            onClick={() => handleStatus('Appointment Scheduled')}
            disabled={updating || referral.status === 'Appointment Scheduled'}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border border-green-200 bg-green-50 hover:bg-green-100 text-green-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Calendar className="w-3.5 h-3.5" /> Schedule Appointment
          </button>
          <button
            onClick={() => handleStatus('Resolved')}
            disabled={updating || referral.status === 'Resolved'}
            className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
          </button>
        </div>
        <button
          onClick={() => handleStatus('Closed')}
          disabled={updating || referral.status === 'Closed'}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <XCircle className="w-3.5 h-3.5" /> Close Referral
        </button>

        {/*  Reply to Teacher  */}
        <div className="pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 mb-2">
            <MessageSquare className="w-3.5 h-3.5 text-blue-500" />
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Reply to Teacher</p>
          </div>

          {replyToast && (
            <div className={`mb-2 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              replyToast.type === 'success'
                ? 'bg-green-50 text-green-700 border border-green-100'
                : 'bg-red-50 text-red-700 border border-red-100'
            }`}>
              {replyToast.type === 'success' ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
              {replyToast.msg}
            </div>
          )}

          <textarea
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            placeholder="Type a reply to the teacher"
            rows={3}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl resize-none outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100 transition-all"
          />
          <button
            onClick={handleReply}
            disabled={!replyText.trim() || replying}
            className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold rounded-xl bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            {replying ? 'Sending' : 'Send Reply'}
          </button>
        </div>
      </div>
    </div>
  );
}

//  Admin Chat Drawer 

function AdminChatDrawer({ referral, onClose }) {
  const { user }     = useAuth();
  const [messages,   setMessages]  = useState([]);
  const [text,       setText]      = useState('');
  const [sending,    setSending]   = useState(false);
  const [toast,      setToast]     = useState(null);
  const endRef   = useRef(null);
  const inputRef = useRef(null);

  // Real-time messages
  useEffect(() => {
    if (!referral?.id) return;
    const unsub = subscribeConversation(referral.id, setMessages);
    return unsub;
  }, [referral?.id]);

  // Mark read when admin opens chat
  useEffect(() => {
    if (referral?.id && user?.uid) markChatRead(referral.id, user.uid);
  }, [referral?.id, user?.uid, messages.length]);

  // Auto-scroll
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSend = useCallback(async () => {
    if (!text.trim() || sending) return;
    const msgText = text.trim();

    //  Debug logs 
    console.log('[Admin] Current User:', { uid: user?.uid, email: user?.email });
    console.log('[Admin] Referral:', { id: referral.id, studentName: referral.studentName, teacherId: referral.teacherId });
    console.log('[Admin] Message:', msgText);

    setSending(true);
    try {
      await sendChatMessage({
        referralId: referral.id,
        senderId:   user?.uid   || 'admin',
        senderName: user?.displayName || user?.email?.split('@')[0] || 'Guidance Counselor',
        senderRole: 'counselor',
        receiverId: referral.teacherId || '',
        message:    msgText,
      });

      // Clear input ONLY after confirmed write
      setText('');

      // Notify teacher  non-blocking
      if (referral.teacherId) {
        createTeacherNotification({
          teacherId:  referral.teacherId,
          type:       'counselor_replied',
          title:      'New Message from Counselor',
          message:    `"${msgText.slice(0, 80)}${msgText.length > 80 ? '' : ''}"`,
          referralId: referral.id,
          route:      '/teacher/messages',
        }).catch(e => console.warn('[Admin] Teacher notify failed (non-blocking):', e.message));
      }

    } catch (err) {
      console.error('[Admin] Chat send error:', err.code, err.message);
      alert(`Failed to send message: ${err.message}`);
      // Input NOT cleared so admin can retry
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  }, [text, sending, referral, user]);

  const uid = user?.uid;
  const STATUS_C = {
    New:'#3b82f6','Under Review':'#f59e0b','Assessment Required':'#8b5cf6',
    'Appointment Scheduled':'#22c55e',Resolved:'#14b8a6',Closed:'#64748b',
  };
  const sc = STATUS_C[referral.status] || '#94a3b8';

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="fixed right-0 top-0 bottom-0 z-50 flex flex-col bg-white shadow-2xl"
        style={{ width: 'min(440px,100vw)', animation: 'slideInRight 0.22s ease' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {(referral.teacherName || 'T').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="font-bold text-slate-800 text-sm">{referral.teacherName}</div>
              <div className="text-[11px] text-slate-400">Re: {referral.studentName}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span style={{ padding: '2px 8px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: `${sc}22`, color: sc, border: `1px solid ${sc}44` }}>
              {referral.status}
            </span>
            <button onClick={onClose} className="p-2 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Toast */}
        {toast && (
          <div className={`mx-4 mt-3 px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            toast.type === 'success' ? 'bg-green-50 text-green-700 border border-green-100' : 'bg-red-50 text-red-700 border border-red-100'
          }`}>
            {toast.type === 'success' ? <Check className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
            {toast.msg}
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3" style={{ background: '#f8fafc' }}>
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center flex-1 gap-3 text-slate-400 py-10">
              <MessageSquare className="w-10 h-10 opacity-30" />
              <p className="text-sm font-semibold">No messages yet</p>
              <p className="text-xs text-center">Start the conversation with the teacher about this referral.</p>
            </div>
          )}
          {messages.map(msg => {
            const isMe = msg.senderId === uid;
            return (
              <div key={msg.id} style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexDirection: isMe ? 'row-reverse' : 'row' }}>
                {!isMe && (
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#22c55e,#16a34a)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 11, fontWeight: 800, flexShrink: 0 }}>
                    {(msg.senderName || 'T').charAt(0).toUpperCase()}
                  </div>
                )}
                <div style={{
                  maxWidth: '65%', padding: '10px 14px', borderRadius: 16,
                  borderBottomRightRadius: isMe ? 4 : 16,
                  borderBottomLeftRadius: isMe ? 16 : 4,
                  background: isMe ? 'linear-gradient(135deg,#3b82f6,#1d4ed8)' : 'white',
                  color: isMe ? 'white' : '#1e293b',
                  fontSize: 13, lineHeight: 1.55,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                  wordBreak: 'break-word',
                }}>
                  {!isMe && <div style={{ fontSize: 10, fontWeight: 700, color: '#22c55e', marginBottom: 4 }}>{msg.senderName}</div>}
                  <span style={{ whiteSpace: 'pre-wrap' }}>{msg.message}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end', marginTop: 4, opacity: 0.65, fontSize: 10 }}>
                    {chatRelTime(msg.createdAt)}
                    {isMe && <CheckCheck size={12} style={{ color: msg.read ? '#93c5fd' : 'white' }} />}
                  </div>
                </div>
                {isMe && (
                  <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'linear-gradient(135deg,#3b82f6,#1d4ed8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 11, fontWeight: 800, flexShrink: 0 }}>
                    {(user?.displayName || user?.email || 'A').charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center gap-2 shrink-0 bg-white">
          <input
            ref={inputRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder={`Message ${referral.teacherName}`}
            className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-full outline-none bg-slate-50 focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all"
          />
          <button
            onClick={handleSend}
            disabled={!text.trim() || sending}
            className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{ background: text.trim() ? 'linear-gradient(135deg,#3b82f6,#1d4ed8)' : '#f1f5f9', color: text.trim() ? 'white' : '#94a3b8', boxShadow: text.trim() ? '0 2px 8px rgba(59,130,246,0.4)' : 'none' }}
          >
            <Send className="w-4 h-4" />
          </button>
        </div>

        <style>{`@keyframes slideInRight{ from{transform:translateX(100%)} to{transform:translateX(0)} }`}</style>
      </div>
    </>
  );
}

//  Main Page 

export default function TeacherReferralsPage() {
  const [referrals,  setReferrals]  = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);
  const [selected,   setSelected]   = useState(null);
  const [chatTarget, setChatTarget] = useState(null); // for AdminChatDrawer
  const [search,     setSearch]     = useState('');
  const [statusFilter,   setStatusFilter]   = useState('All Status');
  const [severityFilter, setSeverityFilter] = useState('All Severity');
  const [dateFilter,     setDateFilter]     = useState('All Time');
  const [departmentFilter, setDepartmentFilter] = useState(ALL_DEPARTMENTS_OPTION);
  const [page,       setPage]       = useState(1);
  const [exportMsg,  setExportMsg]  = useState(null);
  const [feedback,   setFeedback]   = useState(null);

  useEffect(() => {
    let cancelled = false;
    const timeout = setTimeout(() => { if (!cancelled) setLoading(false); }, 10000);

    const unsub = subscribeTeacherReferrals(
      data => {
        if (!cancelled) { setReferrals(data); setLoading(false); clearTimeout(timeout); }
      },
      err => {
        if (!cancelled) { setError('Unable to load referrals. Check Firebase connection.'); setLoading(false); clearTimeout(timeout); }
      }
    );

    return () => { cancelled = true; clearTimeout(timeout); try { unsub(); } catch {} };
  }, []);

  // Update selected referral when Firestore updates come in
  useEffect(() => {
    if (!selected) return;
    const updated = referrals.find(r => r.id === selected.id);
    if (updated) setSelected(updated);
  }, [referrals, selected?.id]);

  // Summary stats
  const summary = useMemo(() => {
    const total     = referrals.length;
    const newCount  = referrals.filter(r => r.status === 'New').length;
    const reviewing = referrals.filter(r => r.status === 'Under Review').length;
    const highPrio  = referrals.filter(r => r.severity === 'High' || r.severity === 'Critical').length;
    return { total, newCount, reviewing, highPrio };
  }, [referrals]);

  // Date filter helper
  const now = Date.now();
  const dateFilterFn = (r) => {
    if (dateFilter === 'All Time') return true;
    const ms = tsToMs(r.createdAt);
    if (!ms) return true;
    if (dateFilter === 'Today') {
      const today = new Date(); today.setHours(0, 0, 0, 0);
      return ms >= today.getTime();
    }
    if (dateFilter === 'Last 7 Days')  return ms >= now - 7  * 86400000;
    if (dateFilter === 'Last 30 Days') return ms >= now - 30 * 86400000;
    return true;
  };

  // Filtered list
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return referrals.filter(r => {
      const department = getDepartmentLabel(r, '');
      const matchSearch = !q ||
        r.studentName.toLowerCase().includes(q)  ||
        r.studentNumber.toLowerCase().includes(q)||
        r.teacherName.toLowerCase().includes(q)  ||
        r.concernType.toLowerCase().includes(q)  ||
        department.toLowerCase().includes(q);
      const matchStatus   = statusFilter === 'All Status'     || r.status   === statusFilter;
      const matchSeverity = severityFilter === 'All Severity'  || r.severity === severityFilter;
      const matchDepartment = departmentFilter === ALL_DEPARTMENTS_OPTION || department === departmentFilter;
      return matchSearch && matchStatus && matchSeverity && matchDepartment && dateFilterFn(r);
    });
  }, [referrals, search, statusFilter, severityFilter, departmentFilter, dateFilter, now]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const paginated  = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const handleStatusChange = (id, status) => {
    setReferrals(prev => prev.map(r => r.id === id ? { ...r, status } : r));
    showFeedback(`Referral updated to "${status}"`);
  };

  const handleRowAction = async (referral, action) => {
    const statusMap = { review: 'Under Review', schedule: 'Appointment Scheduled', close: 'Closed' };
    const status = statusMap[action];
    if (!status) return;
    try {
      await updateReferralStatus(referral.id, status);
      handleStatusChange(referral.id, status);
    } catch (err) {
      console.error('rowAction:', err);
    }
  };

  const showFeedback = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleExport = () => {
    const rows = filtered.map(r =>
      [r.studentName, r.studentNumber, getDepartmentLabel(r, ''), r.teacherName, r.concernType, r.severity, fmtDate(r.createdAt), r.status].join(',')
    );
    const csv = ['Student Name,Student Number,Department,Teacher Name,Concern Type,Severity,Date Submitted,Status', ...rows].join('\n');
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })),
      download: `mindmate_referrals_${new Date().toISOString().split('T')[0]}.csv`,
    });
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setExportMsg('Report exported successfully!');
    setTimeout(() => setExportMsg(null), 3000);
  };

  if (loading) return <LoadingSkeleton />;

  const SUMMARY_CARDS = [
    {
      label: 'Total Referrals',
      value: summary.total,
      sub: 'All submitted referrals',
      iconBg: 'bg-green-100', iconColor: 'text-green-600',
      Icon: ClipboardList,
      trendColor: 'text-green-600', trendBg: 'bg-green-50',
    },
    {
      label: 'New Referrals',
      value: summary.newCount,
      sub: 'Needs your attention',
      iconBg: 'bg-blue-100', iconColor: 'text-blue-600',
      Icon: Bell,
      trendColor: 'text-blue-600', trendBg: 'bg-blue-50',
    },
    {
      label: 'Under Review',
      value: summary.reviewing,
      sub: 'In progress',
      iconBg: 'bg-amber-100', iconColor: 'text-amber-600',
      Icon: Search,
      trendColor: 'text-amber-600', trendBg: 'bg-amber-50',
    },
    {
      label: 'High Priority',
      value: summary.highPrio,
      sub: 'High or Critical severity',
      iconBg: 'bg-red-100', iconColor: 'text-red-600',
      Icon: AlertTriangle,
      trendColor: 'text-red-600', trendBg: 'bg-red-50',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Toast feedback */}
      {(feedback || exportMsg) && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl flex items-center gap-2 shadow-lg shadow-green-600/15 animate-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 shrink-0" />
          <span className="text-sm font-semibold">{feedback || exportMsg}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-green-100 rounded-xl shrink-0">
            <ClipboardList className="w-6 h-6 text-green-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800">Teacher Referrals</h1>
            <p className="text-xs text-slate-400 font-medium mt-0.5">Review teacher-submitted student concerns and referral reports for counselor assessment and intervention.</p>
          </div>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-colors shadow-md shadow-green-600/10 shrink-0"
        >
          <Download className="w-3.5 h-3.5" /> Export Report
        </button>
      </div>

      {/* Error banner */}
      {error && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" /> {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {SUMMARY_CARDS.map(({ label, value, sub, iconBg, iconColor, Icon, trendColor, trendBg }) => (
          <div key={label} className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 group">
            <div className="flex items-start justify-between mb-3">
              <div className={`p-2.5 rounded-xl ${iconBg} group-hover:scale-105 transition-transform`}>
                <Icon className={`w-4 h-4 ${iconColor}`} />
              </div>
              <button className="p-1 text-slate-200 hover:text-slate-400 transition-colors">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
            <p className="text-3xl font-extrabold text-slate-800 mb-0.5">{value}</p>
            <p className="text-xs font-semibold text-slate-700 mb-0.5">{label}</p>
            <p className={`text-[10px] font-semibold ${trendColor}`}>{sub}</p>
          </div>
        ))}
      </div>

      {/* Filters + Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden">
        {/* Filter bar */}
        <div className="p-5 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="font-bold text-slate-800">Teacher Referral Inbox</h2>
            <p className="text-xs text-slate-400 mt-0.5">{filtered.length} referral{filtered.length !== 1 ? 's' : ''} found</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search student, teacher, or concern"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-200 bg-slate-50 w-56"
              />
            </div>
            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
              className="text-xs px-3 py-2 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer"
            >
              {['All Status', 'New', 'Under Review', 'Assessment Required', 'Appointment Scheduled', 'Closed'].map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
            {/* Severity filter */}
            <select
              value={severityFilter}
              onChange={e => { setSeverityFilter(e.target.value); setPage(1); }}
              className="text-xs px-3 py-2 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer"
            >
              {['All Severity', 'Low', 'Moderate', 'High', 'Critical'].map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
            {/* Date filter */}
            <select
              value={dateFilter}
              onChange={e => { setDateFilter(e.target.value); setPage(1); }}
              className="text-xs px-3 py-2 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer"
            >
              {['Today', 'Last 7 Days', 'Last 30 Days', 'All Time'].map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <DepartmentSelect
              includeAll
              value={departmentFilter}
              onChange={value => { setDepartmentFilter(value); setPage(1); }}
              className="text-xs px-3 py-2 border border-slate-200 rounded-xl text-slate-600 focus:outline-none focus:ring-2 focus:ring-green-200 bg-white cursor-pointer max-w-full"
              style={{ minWidth: 220 }}
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Student Name</th>
                <th className="py-3 px-4">Student Number</th>
                <th className="py-3 px-4">Teacher Name</th>
                <th className="py-3 px-4">Concern Type</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Date Submitted</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center">
                        <ClipboardList className="w-8 h-8 text-slate-200" />
                      </div>
                      <p className="text-sm font-semibold text-slate-500">No teacher referrals submitted yet.</p>
                      <p className="text-xs text-slate-400 max-w-xs">Teacher-submitted concerns will appear here once referrals are received.</p>
                    </div>
                  </td>
                </tr>
              ) : paginated.map(ref => {
                const ss = SEVERITY_STYLES[ref.severity] || SEVERITY_STYLES.Low;
                const st = STATUS_STYLES[ref.status]     || STATUS_STYLES['New'];
                return (
                  <tr key={ref.id} className="hover:bg-slate-50/60 transition-colors">
                    {/* Student Name */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center shrink-0 text-green-700 font-bold text-[11px]">
                          {(ref.studentName || 'N').charAt(0).toUpperCase()}
                        </div>
                        <span className="font-bold text-slate-800 whitespace-nowrap">{ref.studentName}</span>
                      </div>
                    </td>
                    {/* Student Number */}
                    <td className="py-3.5 px-4 text-slate-500 font-medium">{ref.studentNumber}</td>
                    {/* Teacher Name */}
                    <td className="py-3.5 px-4 text-slate-600 font-medium whitespace-nowrap">{ref.teacherName}</td>
                    {/* Concern Type */}
                    <td className="py-3.5 px-4">
                      <span className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${concernStyle(ref.concernType)}`}>
                        {ref.concernType}
                      </span>
                    </td>
                    {/* Severity */}
                    <td className="py-3.5 px-4">
                      <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${ss.bg} ${ss.text} ${ss.border}`}>
                        {ref.severity}
                      </span>
                    </td>
                    {/* Date */}
                    <td className="py-3.5 px-4 text-slate-400 font-medium whitespace-nowrap">{fmtDate(ref.createdAt)}</td>
                    {/* Status */}
                    <td className="py-3.5 px-4">
                      <span className={`inline-block text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${st.bg} ${st.text} ${st.border}`}>
                        {ref.status}
                      </span>
                    </td>
                    {/* Actions */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setSelected(ref)}
                          className="p-1.5 rounded-lg border border-green-200 bg-green-50 hover:bg-green-100 text-green-700 transition-colors"
                          title="View Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRowAction(ref, 'review')}
                          disabled={ref.status === 'Under Review' || ref.status === 'Closed'}
                          className="p-1.5 rounded-lg border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Mark Under Review"
                        >
                          <Search className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRowAction(ref, 'schedule')}
                          disabled={ref.status === 'Appointment Scheduled' || ref.status === 'Closed'}
                          className="p-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Schedule Appointment"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleRowAction(ref, 'close')}
                          disabled={ref.status === 'Closed'}
                          className="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-500 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title="Close Referral"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => { setSelected(null); setChatTarget(ref); }}
                          className="p-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                          title="Message Teacher"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {filtered.length > PER_PAGE && (
          <div className="px-5 py-4 border-t border-slate-50 flex items-center justify-between">
            <p className="text-xs text-slate-400 font-medium">
              Showing {(page - 1) * PER_PAGE + 1}{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length} referrals
            </p>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronLeft className="w-4 h-4 text-slate-500" />
              </button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => i + 1).map(n => (
                <button key={n} onClick={() => setPage(n)} className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${page === n ? 'bg-green-600 text-white' : 'border border-slate-200 text-slate-500 hover:bg-slate-50'}`}>{n}</button>
              ))}
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Referral Drawer overlay */}
      {selected && (
        <>
          <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]" onClick={() => setSelected(null)} />
          <ReferralDrawer
            referral={selected}
            onClose={() => setSelected(null)}
            onStatusChange={handleStatusChange}
          />
        </>
      )}

      {/* Admin Chat Drawer */}
      {chatTarget && (
        <AdminChatDrawer
          referral={chatTarget}
          onClose={() => setChatTarget(null)}
        />
      )}
    </div>
  );
}
