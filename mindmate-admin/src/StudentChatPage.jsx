import React, { useEffect, useMemo, useState } from 'react';
import {
  Search, Send, MessageSquare, User, Mail, GraduationCap, AlertTriangle,
  ClipboardList, CalendarPlus, FileText, RefreshCw, X, Plus,
} from 'lucide-react';
import {
  sendAdminStudentMessage,
  subscribeStudentAdminMessages,
  subscribeStudentAssessmentSummary,
  subscribeStudentChatStudents,
  subscribeStudentRiskProfile,
} from './firestoreStudentChat';
import {
  createCaseProfile,
  fmtDatetime,
  RISK_LEVEL_STYLES,
  subscribeStudentCaseProfiles,
} from './firestoreStudentCaseProfiles';
import { getDepartmentLabel } from './departmentOptions';

const QUICK_REPLIES = [
  'Hi, this is the MindMate Admin. How are you today?',
  'We noticed your recent check-in and would like to talk with you.',
  'Are you available for a guidance appointment?',
  'Please let us know how we can support you.',
];

function tsLabel(value) {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function dayLabel(value) {
  if (!value) return '';
  const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
}

function initials(name) {
  return String(name || 'Student').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();
}

function riskClass(level = '') {
  const l = String(level).toLowerCase();
  if (l.includes('critical') || l.includes('high')) return 'bg-red-50 text-red-700 border-red-200';
  if (l.includes('moderate')) return 'bg-orange-50 text-orange-700 border-orange-200';
  if (l.includes('mild')) return 'bg-amber-50 text-amber-700 border-amber-200';
  return 'bg-green-50 text-green-700 border-green-200';
}

function profileMatchesStudent(profile, student) {
  if (!profile || !student) return false;
  const keys = [
    student.id,
    student.uid,
    student.studentId,
    student.studentNumber,
    student.email,
  ].filter(Boolean).map(value => String(value));
  return [
    profile.studentId,
    profile.uid,
    profile.id,
    profile.studentNumber,
    profile.email,
  ].some(value => value && keys.includes(String(value)));
}

function messageMatchesStudent(message, student) {
  if (!message || !student) return false;
  const studentKeys = [
    student.id,
    student.uid,
    student.studentId,
    student.studentNumber,
    student.email,
  ].filter(Boolean).map(value => String(value));
  return [
    message.studentId,
    message.userId,
    message.uid,
    message.studentNumber,
    message.studentEmail,
  ].some(value => value && studentKeys.includes(String(value)));
}

function senderLabel(message, studentName = 'Student') {
  const role = String(message?.senderRole || '').toLowerCase();
  if (role === 'admin') return 'MindMate Admin';
  if (role === 'sage' || role === 'ai' || role === 'bot') return 'Sage';
  return 'Student';
}

export default function StudentChatPage({ onBookAppointment, onOpenCaseProfile, focusStudentId }) {
  const [students, setStudents] = useState([]);
  const [messages, setMessages] = useState([]);
  const [caseProfiles, setCaseProfiles] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [profileDrawerStudent, setProfileDrawerStudent] = useState(null);
  const [isProfileDrawerOpen, setIsProfileDrawerOpen] = useState(false);
  const [creatingProfile, setCreatingProfile] = useState(false);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [assessments, setAssessments] = useState([]);
  const [riskProfile, setRiskProfile] = useState(null);
  const [mobilePanel, setMobilePanel] = useState('list');

  useEffect(() => {
    const unsubs = [
      subscribeStudentChatStudents(setStudents, err => setError(err?.message || 'Unable to load students.')),
      subscribeStudentAdminMessages(setMessages, err => setError(err?.message || 'Unable to load conversations.')),
      subscribeStudentCaseProfiles(setCaseProfiles, err => setError(err?.message || 'Unable to load case profiles.')),
    ];
    return () => unsubs.forEach(unsub => unsub?.());
  }, []);

  const selectedStudent = useMemo(
    () => students.find(student => student.id === selectedStudentId) || students[0] || null,
    [students, selectedStudentId],
  );

  useEffect(() => {
    if (!selectedStudent?.id) return undefined;
    const unsubs = [
      subscribeStudentAssessmentSummary(
        selectedStudent.id,
        setAssessments,
        err => console.warn('student assessment summary:', err?.message),
      ),
      subscribeStudentRiskProfile(
        selectedStudent.id,
        setRiskProfile,
        err => console.warn('student risk profile:', err?.message),
      ),
    ];
    return () => unsubs.forEach(unsub => unsub?.());
  }, [selectedStudent?.id]);

  useEffect(() => {
    if (!selectedStudentId && students.length) setSelectedStudentId(students[0].id);
  }, [students, selectedStudentId]);

  useEffect(() => {
    if (!focusStudentId || !students.length) return;
    const match = students.find(student => (
      String(student.id) === String(focusStudentId) ||
      String(student.uid) === String(focusStudentId) ||
      String(student.studentId) === String(focusStudentId) ||
      String(student.studentNumber) === String(focusStudentId)
    ));
    if (match) setSelectedStudentId(match.id);
  }, [focusStudentId, students]);

  const conversations = useMemo(() => {
    const latestByStudent = new Map();
    return students.map(student => {
      const studentMessages = messages.filter(message => messageMatchesStudent(message, student));
      studentMessages.forEach((msg) => {
        const current = latestByStudent.get(student.id);
        if (!current || msg.createdAtMs > current.createdAtMs) latestByStudent.set(student.id, msg);
      });
      const latest = latestByStudent.get(student.id);
      const unread = studentMessages.filter(m => m.senderRole === 'student' && !m.readBy?.includes('admin')).length;
      return { student, latest, unread, sortMs: latest?.createdAtMs || 0 };
    }).sort((a, b) => b.sortMs - a.sortMs || a.student.name.localeCompare(b.student.name));
  }, [students, messages]);

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(({ student }) => [
      student.name,
      student.studentNumber,
      student.studentId,
      student.email,
    ].some(value => String(value || '').toLowerCase().includes(q)));
  }, [conversations, search]);

  const selectedMessages = useMemo(() => (
    selectedStudent
      ? messages.filter(msg => messageMatchesStudent(msg, selectedStudent)).sort((a, b) => a.createdAtMs - b.createdAtMs)
      : []
  ), [messages, selectedStudent]);

  const latestRisk = riskProfile?.riskLevel || assessments[0]?.riskLevel || assessments[0]?.riskLabel || 'No recent risk';
  const selectedCaseProfile = useMemo(
    () => caseProfiles.find(profile => profileMatchesStudent(profile, selectedStudent)),
    [caseProfiles, selectedStudent],
  );
  const drawerProfile = useMemo(
    () => caseProfiles.find(profile => profileMatchesStudent(profile, profileDrawerStudent)),
    [caseProfiles, profileDrawerStudent],
  );
  const drawerMessages = useMemo(
    () => profileDrawerStudent
        ? messages.filter(msg => messageMatchesStudent(msg, profileDrawerStudent)).slice().sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)).slice(0, 4)
      : [],
    [messages, profileDrawerStudent],
  );

  useEffect(() => {
    if (!isProfileDrawerOpen) return;
    console.log('[Student Chat] loaded profile:', drawerProfile || null);
    console.log('[Student Chat] drawer open state:', isProfileDrawerOpen);
  }, [drawerProfile, isProfileDrawerOpen]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(''), 3500);
  };

  const sendMessage = async (text = draft) => {
    if (!selectedStudent || !text.trim()) return;
    setSaving(true);
    setError('');
    try {
      await sendAdminStudentMessage(selectedStudent, text);
      setDraft('');
      showToast('Message sent to Sage.');
    } catch (err) {
      setError(err?.message || 'Failed to send message.');
    } finally {
      setSaving(false);
    }
  };

  const openProfileDrawer = (student) => {
    const studentId = student?.id || student?.uid || student?.studentId;
    console.log('[Student Chat] clicked studentId:', studentId);
    if (!studentId) {
      setError('Student profile ID not found.');
      window.alert('Student profile ID not found.');
      return;
    }
    setProfileDrawerStudent(student);
    setIsProfileDrawerOpen(true);
    const loaded = caseProfiles.find(profile => profileMatchesStudent(profile, student));
    console.log('[Student Chat] loaded profile:', loaded || null);
    console.log('[Student Chat] drawer open state:', true);
  };

  const closeProfileDrawer = () => {
    setIsProfileDrawerOpen(false);
    console.log('[Student Chat] drawer open state:', false);
  };

  const createDrawerCaseProfile = async () => {
    const student = profileDrawerStudent;
    const studentId = student?.id || student?.uid || student?.studentId;
    if (!studentId) {
      setError('Student profile ID not found.');
      return;
    }
    setCreatingProfile(true);
    setError('');
    try {
      await createCaseProfile({
        studentId,
        studentName: student.name || student.studentName || 'Unknown Student',
        studentNumber: student.studentNumber || student.studentId || '',
        email: student.email || '',
        department: student.department || student.course || student.program || '',
        course: student.course || student.department || student.program || '',
        yearLevel: student.yearLevel || '',
        caseStatus: 'Monitoring',
        source: 'student_chat_profile_drawer',
      });
      showToast('Case profile created.');
    } catch (err) {
      setError(err?.message || 'Unable to create case profile.');
    } finally {
      setCreatingProfile(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {toast && <div className="rounded-2xl bg-green-600 px-4 py-3 text-sm font-bold text-white">{toast}</div>}
      {error && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-green-50 p-3 text-green-700">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-800 sm:text-2xl">Student Chat / Sage Inbox</h1>
            <p className="text-xs font-semibold text-slate-400">Talk to students directly through Sage.</p>
          </div>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-extrabold text-green-700">
          <span className="h-2 w-2 rounded-full bg-green-500" /> Connected
        </div>
      </div>

      <div className="grid min-h-[640px] grid-cols-1 gap-4 xl:grid-cols-[320px_minmax(0,1fr)_300px]">
        <aside className={`${mobilePanel === 'chat' ? 'hidden xl:block' : 'block'} rounded-2xl border border-slate-100 bg-white shadow-soft overflow-hidden`}>
          <div className="border-b border-slate-50 p-4">
            <h2 className="font-extrabold text-slate-800">Conversations</h2>
            <div className="relative mt-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search student name, email, or number..."
                className="w-full rounded-xl border border-slate-100 bg-slate-50 py-2.5 pl-9 pr-3 text-xs font-semibold outline-none focus:border-green-300"
              />
            </div>
          </div>
          <div className="max-h-[540px] overflow-y-auto p-2">
            {filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs font-semibold text-slate-400">No student found.</div>
            ) : filteredConversations.map(({ student, latest, unread }) => (
              <button
                key={student.id}
                type="button"
                onClick={() => {
                  setSelectedStudentId(student.id);
                  setMobilePanel('chat');
                }}
                className={`w-full rounded-2xl p-3 text-left transition-colors ${selectedStudent?.id === student.id ? 'bg-green-50 ring-1 ring-green-200' : 'hover:bg-slate-50'}`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-600 text-xs font-extrabold text-white">
                    {initials(student.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-extrabold text-slate-800">{student.name}</p>
                      {latest && <span className="shrink-0 text-[10px] font-semibold text-slate-400">{tsLabel(latest.createdAt)}</span>}
                    </div>
                    <p className="text-[10px] font-bold text-slate-400">{student.studentNumber || student.studentId}</p>
                    <p className="mt-1 truncate text-xs text-slate-500">{latest?.message || student.email || 'No messages yet.'}</p>
                  </div>
                  {unread > 0 && <span className="rounded-full bg-green-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{unread}</span>}
                </div>
              </button>
            ))}
          </div>
        </aside>

        <main className={`${mobilePanel === 'list' ? 'hidden xl:flex' : 'flex'} min-h-[640px] flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft`}>
          {selectedStudent ? (
            <>
              <div className="border-b border-slate-50 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobilePanel('list')}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 xl:hidden"
                    >
                      Back
                    </button>
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-sm font-extrabold text-white">
                      {initials(selectedStudent.name)}
                    </div>
                    <div>
                      <h2 className="font-extrabold text-slate-800">{selectedStudent.name}</h2>
                      <p className="text-xs font-semibold text-slate-400">
                        {selectedStudent.studentNumber || selectedStudent.studentId}  {selectedStudent.email || 'No email'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openProfileDrawer(selectedStudent)}
                    className="rounded-xl border border-green-200 px-4 py-2 text-xs font-bold text-green-700 hover:bg-green-50"
                  >
                    View Profile
                  </button>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/50 p-4">
                {selectedMessages.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-center text-sm font-semibold text-slate-400">
                    No messages yet. Send a quick reply to start the Sage conversation.
                  </div>
                ) : selectedMessages.map(msg => {
                  const role = String(msg.senderRole || '').toLowerCase();
                  const isAdmin = role === 'admin';
                  const isSage = role === 'sage' || role === 'ai' || role === 'bot';
                  return (
                    <div key={`${msg.source}-${msg.id}`} className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[86%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                        isAdmin ? 'bg-green-100 text-slate-800'
                          : isSage ? 'bg-green-50 text-slate-800 border border-green-100'
                            : 'bg-white text-slate-800 border border-slate-100'
                      }`}>
                        <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wide text-slate-400">
                          {senderLabel(msg, selectedStudent.name)}
                        </p>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                        <p className="mt-1 text-right text-[10px] font-semibold text-slate-400">{tsLabel(msg.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-slate-50 bg-white p-4">
                <div className="mb-3 flex flex-wrap gap-2 pb-1">
                  {QUICK_REPLIES.map(reply => (
                    <button
                      key={reply}
                      type="button"
                      onClick={() => setDraft(reply)}
                    className="rounded-full border border-green-200 bg-green-50 px-3 py-1.5 text-[11px] font-bold text-green-700 hover:bg-green-100"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
                <div className="flex items-end gap-2">
                  <textarea
                    value={draft}
                    onChange={e => setDraft(e.target.value)}
                    placeholder="Type your message..."
                    rows={2}
                    className="min-h-[48px] flex-1 resize-none rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-green-300"
                  />
                  <button
                    type="button"
                    disabled={saving || !draft.trim()}
                    onClick={() => sendMessage()}
                    className="flex h-12 items-center gap-2 rounded-2xl bg-green-600 px-4 text-sm font-bold text-white shadow-md shadow-green-600/15 hover:bg-green-700 disabled:bg-slate-300"
                  >
                    {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Send
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-1 items-center justify-center text-sm font-semibold text-slate-400">Select a student to start chatting.</div>
          )}
        </main>

        <aside className="hidden rounded-2xl border border-slate-100 bg-white p-4 shadow-soft xl:block">
          <h2 className="font-extrabold text-slate-800">Student Summary</h2>
          {selectedStudent ? (
            <div className="mt-4 space-y-4">
              <div className="space-y-2 text-xs">
                <InfoRow icon={User} label="Student" value={selectedStudent.name} />
                <InfoRow icon={Mail} label="Email" value={selectedStudent.email || 'No email'} />
                <InfoRow icon={GraduationCap} label="Department" value={selectedCaseProfile ? getDepartmentLabel(selectedCaseProfile, selectedStudent.department) : selectedStudent.department} />
              </div>

              <div className="rounded-2xl border border-slate-100 p-3">
                <p className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-500">
                  <AlertTriangle className="h-4 w-4 text-orange-500" /> Risk Level
                </p>
                <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-extrabold ${riskClass(selectedCaseProfile?.riskLevel || latestRisk)}`}>{selectedCaseProfile?.riskLevel || latestRisk}</span>
                {(selectedCaseProfile?.riskScore !== undefined || riskProfile?.riskScore !== undefined) && (
                  <p className="mt-2 text-xs font-bold text-slate-600">Score: {selectedCaseProfile?.riskScore ?? riskProfile?.riskScore}/100</p>
                )}
                {riskProfile?.mainConcern && (
                  <p className="mt-1 text-xs font-semibold text-slate-500">Main Concern: {riskProfile.mainConcern}</p>
                )}
              </div>

              {riskProfile?.detectedPatterns?.length > 0 && (
                <div className="rounded-2xl border border-slate-100 p-3">
                  <p className="mb-2 text-xs font-extrabold text-slate-500">Detected Issues</p>
                  <div className="flex flex-wrap gap-1.5">
                    {riskProfile.detectedPatterns.slice(0, 8).map(pattern => (
                      <span key={pattern.key || pattern.label} className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600">
                        {pattern.label} ({pattern.count})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-500">
                  <ClipboardList className="h-4 w-4 text-green-600" /> Recent Assessments
                </p>
                <div className="space-y-2">
                  {assessments.length === 0 ? (
                    <p className="rounded-xl bg-slate-50 p-3 text-xs font-semibold text-slate-400">No recent assessments found.</p>
                  ) : assessments.map(item => (
                    <div key={item.id} className="rounded-xl border border-slate-100 p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-extrabold text-slate-700">{item.assessmentTitle || item.assessmentType || 'Assessment'}</p>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${riskClass(item.riskLevel || item.riskLabel)}`}>{item.riskLevel || item.riskLabel || 'Risk'}</span>
                      </div>
                      <p className="mt-1 text-[10px] font-semibold text-slate-400">{dayLabel(item.createdAt)}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <button type="button" onClick={() => openProfileDrawer(selectedStudent)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  <FileText className="h-4 w-4" /> View Profile
                </button>
                <button type="button" onClick={() => onBookAppointment?.(selectedStudent)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-700">
                  <CalendarPlus className="h-4 w-4" /> Create Appointment
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-xs font-semibold text-slate-400">No student selected.</p>
          )}
        </aside>
      </div>

      {isProfileDrawerOpen && profileDrawerStudent && (
        <StudentProfileDrawer
          student={profileDrawerStudent}
          profile={drawerProfile}
          messages={drawerMessages}
          assessments={assessments}
          riskProfile={riskProfile}
          creating={creatingProfile}
          onClose={closeProfileDrawer}
          onCreateProfile={createDrawerCaseProfile}
          onMessage={() => {
            closeProfileDrawer();
            setSelectedStudentId(profileDrawerStudent.id);
          }}
          onCreateAppointment={() => onBookAppointment?.(profileDrawerStudent)}
          onOpenFullProfile={() => onOpenCaseProfile?.(profileDrawerStudent.id, profileDrawerStudent)}
        />
      )}
    </div>
  );
}

function StudentProfileDrawer({
  student,
  profile,
  messages,
  assessments,
  riskProfile,
  creating,
  onClose,
  onCreateProfile,
  onMessage,
  onCreateAppointment,
  onOpenFullProfile,
}) {
  const displayName = profile?.studentName || student?.name || 'Unknown Student';
  const riskLevel = profile?.riskLevel || riskProfile?.riskLevel || assessments?.[0]?.riskLevel || 'No recent risk';
  const riskScore = profile?.riskScore ?? riskProfile?.riskScore ?? null;
  const riskStyle = RISK_LEVEL_STYLES[riskLevel] || null;
  return (
    <div className="fixed inset-0 z-[1000] flex justify-end bg-slate-950/40 backdrop-blur-sm">
      <button type="button" aria-label="Close profile drawer" className="hidden flex-1 sm:block" onClick={onClose} />
      <aside className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-5 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Student Case Profile</h2>
            <p className="text-xs font-semibold text-slate-400">Detailed view of the selected student</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-2xl border border-slate-100 p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-green-600 text-xl font-extrabold text-white">
                {initials(displayName)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-extrabold text-slate-900">{displayName}</h3>
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-extrabold text-green-700">Active</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {profile?.studentNumber || student.studentNumber || student.studentId || 'No student number'}  {profile?.yearLevel || student.yearLevel || 'Year not set'}
                </p>
                <p className="text-xs font-semibold text-slate-500">{profile?.email || student.email || 'No email'}</p>
                <p className="text-xs font-semibold text-slate-500">{profile ? getDepartmentLabel(profile, 'No department') : student.department || 'No department'}</p>
              </div>
            </div>
          </div>

          {!profile ? (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
              <h3 className="text-sm font-extrabold text-green-900">Create case profile for this student</h3>
              <p className="mt-2 text-sm font-semibold leading-relaxed text-green-800">
                This student does not have a case profile yet. Create one now to connect chat, assessments, mood, journal, and appointment records.
              </p>
              <button
                type="button"
                onClick={onCreateProfile}
                disabled={creating}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-green-700 px-4 py-2 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60"
              >
                <Plus className="h-4 w-4" /> {creating ? 'Creating...' : 'Create Case Profile'}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-extrabold uppercase text-slate-400">Risk Level</p>
                  <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-extrabold ${riskStyle ? `${riskStyle.bg} ${riskStyle.text} ${riskStyle.border}` : riskClass(riskLevel)}`}>{riskLevel}</span>
                </div>
                <div className="rounded-2xl border border-slate-100 p-4">
                  <p className="text-xs font-extrabold uppercase text-slate-400">Risk Score</p>
                  <p className="mt-2 text-2xl font-extrabold text-orange-600">{riskScore ?? 0}<span className="text-sm text-slate-400"> / 100</span></p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.min(100, Number(riskScore || 0))}%` }} />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <ProfilePanel title="Recent Assessments">
                  {(profile.selfAssessment || assessments?.[0]) ? (
                    <div className="text-xs">
                      <p className="font-extrabold text-slate-700">{profile.selfAssessment?.type || assessments?.[0]?.assessmentTitle || assessments?.[0]?.assessmentType || 'Latest assessment'}</p>
                      <p className="mt-1 font-semibold text-slate-500">Score: {profile.selfAssessmentScore ?? assessments?.[0]?.score ?? 'N/A'}</p>
                      <p className="text-slate-400">{fmtDatetime(profile.selfAssessment?.completedAt || assessments?.[0]?.createdAt)}</p>
                    </div>
                  ) : <EmptyLine>No recent assessments.</EmptyLine>}
                </ProfilePanel>

                <ProfilePanel title="Mood Trend">
                  {profile.riskTrend?.length ? (
                    <div className="flex items-end gap-1 pt-3">
                      {profile.riskTrend.slice(-7).map((point, index) => (
                        <div key={`${point.date}-${index}`} className="flex-1 rounded-t bg-green-500" style={{ height: `${Math.max(12, Math.min(80, Number(point.risk || 0)))}px` }} title={`${point.date}: ${point.risk}`} />
                      ))}
                    </div>
                  ) : <EmptyLine>No mood trend yet.</EmptyLine>}
                </ProfilePanel>

                <ProfilePanel title="Journal Flags">
                  <p className="text-lg font-extrabold text-red-600">{profile.journalFlags?.length || profile.mindSpaceActivity?.flaggedPosts || 0}</p>
                  <p className="text-xs font-semibold text-slate-500">flagged entries</p>
                </ProfilePanel>

                <ProfilePanel title="Appointments">
                  {profile.appointments?.length ? (
                    <div className="space-y-2">
                      {profile.appointments.slice(0, 2).map(appt => (
                        <div key={appt.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                          <p className="font-extrabold text-slate-700">{appt.type || 'Guidance Session'}</p>
                          <p className="font-semibold text-slate-500">{appt.counselor || 'Guidance Office'}</p>
                          <p className="text-slate-400">{fmtDatetime(appt.date)}</p>
                        </div>
                      ))}
                    </div>
                  ) : <EmptyLine>No appointment history.</EmptyLine>}
                </ProfilePanel>
              </div>

              <ProfilePanel title="Recent Sage Messages">
                {messages.length ? (
                  <div className="space-y-2">
                    {messages.map(msg => (
                      <div key={msg.id} className="rounded-xl bg-slate-50 p-3 text-xs">
                        <p className="font-extrabold text-slate-700">{senderLabel(msg, displayName)}</p>
                        <p className="mt-1 text-slate-600">{msg.message}</p>
                        <p className="mt-1 text-[10px] font-semibold text-slate-400">{fmtDatetime(msg.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                ) : <EmptyLine>No Sage messages yet.</EmptyLine>}
              </ProfilePanel>
            </>
          )}

          <div className="sticky bottom-0 grid grid-cols-1 gap-2 border-t border-slate-100 bg-white py-4 sm:grid-cols-3">
            <button type="button" onClick={onMessage} className="rounded-xl bg-green-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-green-700">Message Student</button>
            <button type="button" onClick={onCreateAppointment} className="rounded-xl border border-green-200 px-3 py-2.5 text-xs font-bold text-green-700 hover:bg-green-50">Create Appointment</button>
            <button type="button" onClick={onOpenFullProfile} className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50">Open Full Profile</button>
          </div>
        </div>
      </aside>
    </div>
  );
}

function ProfilePanel({ title, children }) {
  return (
    <div className="rounded-2xl border border-slate-100 p-4">
      <h4 className="mb-3 text-xs font-extrabold uppercase text-slate-500">{title}</h4>
      {children}
    </div>
  );
}

function EmptyLine({ children }) {
  return <p className="text-xs font-semibold text-slate-400">{children}</p>;
}

function InfoRow({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
      <Icon className="mt-0.5 h-4 w-4 text-green-600" />
      <div className="min-w-0">
        <p className="text-[10px] font-extrabold uppercase text-slate-400">{label}</p>
        <p className="break-words font-bold text-slate-700">{value}</p>
      </div>
    </div>
  );
}
