import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Calendar,
  Users,
  UserSquare2,
  Video,
  Smile,
  Bell,
  BarChart3,
  Settings,
  LogOut,
  Search,
  PlusCircle,
  VideoIcon,
  UserPlus2,
  Send,
  Menu,
  Clock,
  CheckCircle2,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  Edit,
  X,
  Plus,
  Play,
  CalendarDays,
  UserCheck2,
  ArrowUpRight,
  TrendingUp,
  FolderKanban,
  HelpCircle,
  FileText,
  UserCog2,
  History,
  Eye,
  Check,
  Trash2,
  CalendarRange,
  Filter,
  Download,
  User,
  RefreshCw,
  AlertCircle,
  CalendarClock,
  MapPin,
  Mail,
  FileSpreadsheet,
  Printer,
  BellRing,
  ChevronRight,
  Award,
  Moon,
  Flame,
  Sparkles,
  Brain,
  Compass,
  BatteryCharging,
  GraduationCap,
  Activity,
  Share2,
  ClipboardList,
  AlertTriangle,
  MessageSquare,
} from 'lucide-react';

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';

import VideoLibraryPage from './VideoLibraryPage';
import JournalEntriesPage from './JournalEntriesPage';
import SelfAssessmentsPage from './SelfAssessmentsPage';
import MoodInsightsPage from './MoodInsightsPage';
import StudentWellnessMonitoringPage from './StudentWellnessMonitoringPage';
import TeacherReferralsPage from './TeacherReferralsPage';
import NLPAlertsPage from './NLPAlertsPage';
import StudentCaseProfilesPage from './StudentCaseProfilesPage';
import AutomaticRiskScoringPage from './AutomaticRiskScoringPage';
import CounselorNotesPage from './CounselorNotesPage';
import MentalHealthAnalyticsPage from './MentalHealthAnalyticsPage';
import NotificationsPage from './NotificationsPage';
import StudentChatPage from './StudentChatPage';
import MindSpaceManagementPage from './MindSpaceManagementPage';
import ReportsAnalyticsPage from './ReportsAnalyticsPage';
import SettingsPage from './SettingsPage';
import ActivityLogsPage from './ActivityLogsPage';
import AdminsCounselorsPage from './AdminsCounselorsPage';
import AdminProfileDropdown from './AdminProfileDropdown';
import MindMateLogo from './MindMateLogo';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth } from './firebase';
import { signOut } from 'firebase/auth';
import {
  subscribeAdminNotifications,
  createNotification,
  markAllNotificationsRead,
  subscribeCounselors,
  subscribeJournalEntries,
  subscribeMoodLogs,
  computeDashboardStats,
  computeAppointmentChartData,
  computeMoodChartData,
  computeAppointmentTypeData,
  joinAppointmentsWithWellness,
  subscribeStudentWellness,
} from './firestoreService';
import { subscribeVideos } from './firestoreVideos';
import { ALL_DEPARTMENTS_OPTION, DepartmentSelect, getDepartmentLabel } from './departmentOptions';
import { ConfirmModal } from './uiActions';

function formatAuditTimestamp(value) {
  if (!value) return 'Not recorded';
  try {
    const date = typeof value?.toDate === 'function' ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return 'Not recorded';
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return 'Not recorded';
  }
}

const APPOINTMENT_CANCEL_REASONS = [
  'Conflict with class schedule',
  'Personal emergency',
  'Not feeling well',
  'Family matter',
  'Internet/technical issues',
  'Appointment no longer needed',
  'Other',
];

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const TAB_ROUTES = {
    Dashboard: '/dashboard',
    Appointments: '/appointments',
    'Student Chat': '/student-chat',
    'MindSpace Management': '/mindspace-management',
    'Student Case Profiles': '/student-case-profiles',
    'Mood Insights': '/mood-insights',
    'Journal Entries': '/journal-entries',
    'Self-Assessments': '/self-assessments',
    Users: '/users',
    Counselors: '/counselors',
    'Sage Content Library': '/sage-content-library',
  };

  const ROUTE_TABS = Object.fromEntries(Object.entries(TAB_ROUTES).map(([tab, route]) => [route, tab]));
  const caseProfileRouteMatch = location.pathname.match(/^\/student-case-profiles\/([^/]+)/);
  const routeCaseStudentId = caseProfileRouteMatch ? decodeURIComponent(caseProfileRouteMatch[1]) : null;

  // Navigation & Interactive States
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.startsWith('/student-case-profiles')) return 'Student Case Profiles';
    if (ROUTE_TABS[location.pathname]) return ROUTE_TABS[location.pathname];
    return 'Dashboard';
  });
  const [focusCaseStudentId, setFocusCaseStudentId] = useState(null);
  const [focusCaseStudent, setFocusCaseStudent] = useState(null);
  const [focusChatStudentId, setFocusChatStudentId] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const navigateToTab = (tabName) => {
    setActiveTab(tabName);
    setIsSidebarOpen(false);
    const path = TAB_ROUTES[tabName];
    if (path) navigate(path);
    else if (location.pathname !== '/' && location.pathname !== '/dashboard') navigate('/');
  };

  useEffect(() => {
    if (location.pathname.startsWith('/student-case-profiles')) setActiveTab('Student Case Profiles');
    else if (ROUTE_TABS[location.pathname]) setActiveTab(ROUTE_TABS[location.pathname]);
    else if (location.pathname === '/') setActiveTab('Dashboard');
  }, [location.pathname]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotificationDropdown, setShowNotificationDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const notificationDropdownRef = useRef(null);

  // Modal States
  const [activeModal, setActiveModal] = useState(null); // 'tip' | 'video' | 'counselor' | 'notification' | null
  const [modalInput, setModalInput] = useState({});
  const [studentSearchResults, setStudentSearchResults] = useState([]);
  const [studentSearchLoading, setStudentSearchLoading] = useState(false);
  const [studentSearchTouched, setStudentSearchTouched] = useState(false);
  const [appointmentSaving, setAppointmentSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmSaving, setConfirmSaving] = useState(false);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        showNotificationDropdown &&
        notificationDropdownRef.current &&
        !notificationDropdownRef.current.contains(event.target)
      ) {
        setShowNotificationDropdown(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setShowNotificationDropdown(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [showNotificationDropdown]);

  // Dashboard stats  aggregated live from Firestore
  const [stats, setStats] = useState([
    { title: 'Total Users',           value: '0', trend: '', isPositive: true,  time: 'registered users', color: 'bg-green-100 text-green-600',     icon: Users       },
    { title: 'Total Appointments',    value: '0', trend: '', isPositive: true,  time: 'all time',         color: 'bg-emerald-100 text-emerald-600', icon: Calendar    },
    { title: 'Pending Appointments',  value: '0', trend: '', isPositive: false, time: 'awaiting action',  color: 'bg-amber-100 text-amber-600',     icon: Clock       },
    { title: 'Completed Sessions',    value: '0', trend: '', isPositive: true,  time: 'all time',         color: 'bg-teal-100 text-teal-600',       icon: CheckCircle2},
    { title: 'Daily Journal Entries', value: '0', trend: '', isPositive: true,  time: 'today',            color: 'bg-purple-100 text-purple-600',   icon: BookOpen    },
    { title: 'Average Mood',          value: '', trend: '', isPositive: true,  time: 'from mood logs',   color: 'bg-blue-100 text-blue-600',       icon: Smile       },
  ]);

  const [appointments, setAppointments] = useState([]);
  const [appointmentsLoading, setAppointmentsLoading] = useState(true);
  const [appointmentsError, setAppointmentsError] = useState(null);
  const [dashboardDataError, setDashboardDataError] = useState(null);

  // Appointment management filters & sorting states
  const [apptSearchQuery, setApptSearchQuery] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('All');
  const [apptCounselorFilter, setApptCounselorFilter] = useState('All');
  const [apptDateFilter, setApptDateFilter] = useState('');
  const [apptSortBy, setApptSortBy] = useState('newest-desc');
  const [selectedAppt, setSelectedAppt] = useState(null);
  const [apptFeedbackMessage, setApptFeedbackMessage] = useState(null);

  const showFeedback = (msg) => {
    setApptFeedbackMessage(msg);
    setTimeout(() => setApptFeedbackMessage(null), 4000);
  };

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState(null);
  const [selectedUser, setSelectedUser] = useState(null);
  const [usersSearchQuery, setUsersSearchQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('All');
  const [userStatusFilter, setUserStatusFilter] = useState('All');
  const [userCourseFilter, setUserCourseFilter] = useState(ALL_DEPARTMENTS_OPTION);
  const [userYearFilter, setUserYearFilter] = useState('All');
  const [userStatsFilter, setUserStatsFilter] = useState('all');
  const [showUsersMoreOptions, setShowUsersMoreOptions] = useState(false);
  const [usersFeedbackMessage, setUsersFeedbackMessage] = useState(null);
  const [userCurrentPage, setUserCurrentPage] = useState(1);

  const showUsersFeedback = (msg) => {
    setUsersFeedbackMessage(msg);
    setTimeout(() => setUsersFeedbackMessage(null), 4000);
  };

  const runConfirmAction = async () => {
    if (!confirmAction) return;
    setConfirmSaving(true);
    try {
      await confirmAction.run?.();
      setConfirmAction(null);
    } catch (err) {
      console.error('Confirmed action failed:', err);
      showFeedback?.('Action failed. Please try again.');
    } finally {
      setConfirmSaving(false);
    }
  };

  const handleSidebarLogout = async () => {
    setConfirmAction({
      title: 'Sign out?',
      message: 'You will be returned to the MindMate login screen.',
      confirmLabel: 'Sign out',
      danger: true,
      run: async () => {
        await signOut(auth);
        navigate('/login', { replace: true });
      },
    });
  };

  const performDeleteUser = async (id) => {
    const target = users.find(u => u.id === id);
    const name = target ? target.name : 'User';
    const { deleteUser } = await import('./firestoreAdmin');
    await deleteUser(id);
    createNotification({
      title: 'User Account Deleted',
      message: `User account deleted: ${name}`,
      type: 'User', priority: 'High',
    }).catch(() => {});
    showUsersFeedback(`Deleted user ${name} successfully.`);
  };

  const handleDeleteUser = (id) => {
    const target = users.find(u => u.id === id);
    setConfirmAction({
      title: 'Delete user?',
      message: `Delete ${target?.name || 'this user'} from the admin portal? This cannot be undone.`,
      confirmLabel: 'Delete user',
      danger: true,
      run: async () => performDeleteUser(id),
    });
  };

  const handleSuspendUser = async (id) => {
    const target = users.find(u => u.id === id);
    if (!target) return;
    const newStatus = target.status === 'Suspended' ? 'Active' : 'Suspended';
    const { updateUser } = await import('./firestoreAdmin');
    await updateUser(id, { ...target, status: newStatus });
    createNotification({
      title: 'User Status Changed',
      message: `User status changed to ${newStatus}: ${target.name}`,
      type: 'User', priority: 'Medium',
    }).catch(() => {});
    showUsersFeedback(`Account for ${target.name} is now ${newStatus}.`);
  };

  const handleEditUser = async (input) => {
    const { updateUser } = await import('./firestoreAdmin');
    await updateUser(input.id, input);
    showUsersFeedback(`Updated details for ${input.name}!`);
  };

  const handleCreateUser = async (input) => {
    const { createUser } = await import('./firestoreAdmin');
    await createUser(input);
    createNotification({
      title: 'New User Registered',
      message: `New user registered: ${input.name || 'New User'} (${input.role || 'Student'})`,
      type: 'User', priority: 'Low',
    }).catch(() => {});
    showUsersFeedback(`Successfully created account for ${input.name || 'New User'}!`);
  };

  const handleExportUsers = () => {
    const csvContent = "data:text/csv;charset=utf-8," 
      + ["ID,Full Name,Email,Role,Course/Dept,Year Level,Status,Date Registered\n"]
        .concat(users.map(u => `${u.id},${u.name},${u.email},${u.role},${getDepartmentLabel(u, '')},${u.yearLevel},${u.status},${u.dateRegistered}`))
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `mindmate_users_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showUsersFeedback("User list exported to CSV successfully!");
  };

  const handleSendAnnouncement = (msg) => {
    createNotification({
      title: 'System Announcement',
      message: `Announcement: ${msg}`,
      type: 'System', priority: 'High', audience: 'admin',
    }).catch(() => {});
    showUsersFeedback("System-wide announcement sent successfully!");
  };

  const performDeleteCounselor = async (id) => {
    const target = counselors.find(c => c.id === id);
    const name = target ? target.name : 'Counselor';
    const { deleteCounselor } = await import('./firestoreService');
    await deleteCounselor(id);
    createNotification({
      title: 'Counselor Account Deleted',
      message: `Counselor registered account deleted: ${name}`,
      type: 'Counselor', priority: 'High',
    }).catch(() => {});
    showCounselorsFeedback(`Successfully deleted counselor ${name} from records.`);
  };

  const handleDeleteCounselor = (id) => {
    const target = counselors.find(c => c.id === id);
    setConfirmAction({
      title: 'Delete counselor?',
      message: `Delete ${target?.name || 'this counselor'} from counselor records? This cannot be undone.`,
      confirmLabel: 'Delete counselor',
      danger: true,
      run: async () => performDeleteCounselor(id),
    });
  };

  const handleSetCounselorAvailability = async (id, availability) => {
    const target = counselors.find(c => c.id === id);
    if (!target) return;
    const { updateCounselor } = await import('./firestoreService');
    await updateCounselor(id, { availability });
    showCounselorsFeedback(`Counselor ${target.name} status updated to ${availability}.`);
  };

  const handleEditCounselor = async (input) => {
    const { updateCounselor } = await import('./firestoreService');
    await updateCounselor(input.id, {
      name: input.name,
      specialty: input.specialty,
      specialization: input.specialty,
      email: input.email,
      phone: input.phone,
      experience: parseInt(input.experience) || 0,
      bio: input.bio,
      avatar: input.avatar || input.profileImage || '',
      profileImage: input.profileImage || input.avatar || '',
      department: input.department || input.course || '',
      course: input.department || input.course || '',
      availability: input.availability || 'Offline',
      availabilitySchedule: normalizeAvailabilityScheduleInput(input.availabilitySchedule),
    });
    showCounselorsFeedback(`Successfully updated profile info for ${input.name}!`);
  };

  const handleCreateCounselor = async (input) => {
    const { createCounselor } = await import('./firestoreService');
    await createCounselor({
      ...input,
      specialty: input.specialty || 'Guidance Counselor',
      specialization: input.specialty || 'Guidance Counselor',
      department: input.department || input.course || '',
      course: input.department || input.course || '',
      experience: parseInt(input.experience) || 0,
      availability: 'Offline',
      status: 'active',
      availabilitySchedule: normalizeAvailabilityScheduleInput(input.availabilitySchedule),
    });
    createNotification({
      title: 'New Counselor Registered',
      message: `New Counselor Registered: ${input.name || 'New Counselor'}`,
      type: 'Counselor', priority: 'Low',
    }).catch(() => {});
    showCounselorsFeedback(`Successfully registered ${input.name || 'New Counselor'} as school counselor.`);
  };

  const handleSaveCounselorSchedule = async (id, availabilitySchedule) => {
    const target = counselors.find(c => c.id === id);
    const { updateCounselor } = await import('./firestoreService');
    await updateCounselor(id, {
      availabilitySchedule: normalizeAvailabilityScheduleInput(availabilitySchedule || target?.availabilitySchedule),
    });
    showCounselorsFeedback(`Schedule updated for counselor ${target?.name || 'counselor'}!`);
  };

  const handleExportCounselors = () => {
    const csvContent = "data:text/csv;charset=utf-8,"
      + ["ID,Full Name,Email,Phone,Specialty,Experience (Years),Status,Sessions\n"]
        .concat(counselors.map(c => `${c.id},${c.name},${c.email},${c.phone},${c.specialty},${c.experience},${c.availability},${c.sessions}`))
        .join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `mindmate_counselors_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showCounselorsFeedback("Counselors list exported to CSV successfully!");
  };


  // Journal entries  loaded from Firestore `journalEntries` collection
  const [journalEntries, setJournalEntries] = useState([]);
  const [journalEntriesLoading, setJournalEntriesLoading] = useState(true);
  const [journalEntriesError, setJournalEntriesError] = useState(null);

  // usersOverview is derived from the live users subscription
  const [usersOverview, setUsersOverview] = useState([]);

  // Counselors  loaded from Firestore `counselors` collection via real-time listener
  const [counselors, setCounselors] = useState([]);

  const [selectedCounselor, setSelectedCounselor] = useState(null);
  const [counselorsSearchQuery, setCounselorsSearchQuery] = useState('');
  const [counselorSpecialtyFilter, setCounselorSpecialtyFilter] = useState('All');
  const [counselorAvailabilityFilter, setCounselorAvailabilityFilter] = useState('All');
  const [counselorSortBy, setCounselorSortBy] = useState('name-asc');
  const [counselorStatsFilter, setCounselorStatsFilter] = useState('all');
  const [counselorsFeedbackMessage, setCounselorsFeedbackMessage] = useState(null);

  const showCounselorsFeedback = (msg) => {
    setCounselorsFeedbackMessage(msg);
    setTimeout(() => setCounselorsFeedbackMessage(null), 4000);
  };

  const availabilityDays = [
    { key: 'monday', label: 'Monday' },
    { key: 'tuesday', label: 'Tuesday' },
    { key: 'wednesday', label: 'Wednesday' },
    { key: 'thursday', label: 'Thursday' },
    { key: 'friday', label: 'Friday' },
    { key: 'saturday', label: 'Saturday' },
  ];
  const availabilityTimeOptions = [
    '08:00 AM', '08:30 AM',
    '09:00 AM', '09:30 AM',
    '10:00 AM', '10:30 AM',
    '11:00 AM', '11:30 AM',
    '12:00 PM', '12:30 PM',
    '01:00 PM', '01:30 PM',
    '02:00 PM', '02:30 PM',
    '03:00 PM', '03:30 PM',
    '04:00 PM', '04:30 PM',
    '05:00 PM', '05:30 PM',
    '06:00 PM',
  ];

  const availabilityTimeToMinutes = (time) => {
    const match = String(time || '').match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    const period = match[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return hours * 60 + minutes;
  };

  const emptyAvailabilitySchedule = () => Object.fromEntries(availabilityDays.map((day) => [day.key, []]));
  const normalizeAvailabilityScheduleInput = (schedule = {}) => ({
    ...emptyAvailabilitySchedule(),
    ...Object.fromEntries(availabilityDays.map((day) => [
      day.key,
      Array.isArray(schedule?.[day.key])
        ? schedule[day.key].map((slot) => ({ start: slot?.start || '', end: slot?.end || '' }))
        : [],
    ])),
  });

  const setAvailabilitySchedule = (nextSchedule) => {
    setModalInput((current) => ({
      ...current,
      availabilitySchedule: normalizeAvailabilityScheduleInput(nextSchedule),
    }));
  };

  const toggleAvailabilityDay = (dayKey) => {
    const schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule);
    schedule[dayKey] = schedule[dayKey].length ? [] : [{ start: '', end: '' }];
    setAvailabilitySchedule(schedule);
  };

  const addAvailabilitySlot = (dayKey) => {
    const schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule);
    schedule[dayKey] = [...schedule[dayKey], { start: '', end: '' }];
    setAvailabilitySchedule(schedule);
  };

  const updateAvailabilitySlot = (dayKey, index, field, value) => {
    const schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule);
    schedule[dayKey] = schedule[dayKey].map((slot, slotIndex) => (
      slotIndex === index
        ? {
            ...slot,
            [field]: value,
            ...(field === 'start' && slot.end && availabilityTimeToMinutes(slot.end) <= availabilityTimeToMinutes(value) ? { end: '' } : {}),
          }
        : slot
    ));
    setAvailabilitySchedule(schedule);
  };

  const removeAvailabilitySlot = (dayKey, index) => {
    const schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule);
    schedule[dayKey] = schedule[dayKey].filter((_, slotIndex) => slotIndex !== index);
    setAvailabilitySchedule(schedule);
  };

  const validateAvailabilitySchedule = (schedule) => {
    const normalized = normalizeAvailabilityScheduleInput(schedule);
    return availabilityDays.every((day) => normalized[day.key].every((slot, index) => !getAvailabilitySlotError(day.key, slot, index, normalized)));
  };

  const hasAvailabilitySlots = (schedule) => {
    const normalized = normalizeAvailabilityScheduleInput(schedule);
    return availabilityDays.some((day) => normalized[day.key].some((slot) => slot.start && slot.end));
  };

  const dayKeyForDate = (value) => {
    if (!value) return '';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return '';
    return ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][parsed.getDay()] || '';
  };

  const counselorSlotsForDate = (counselorId, date) => {
    const counselor = findCounselorById(counselorId);
    const dayKey = dayKeyForDate(date);
    return (counselor?.availabilitySchedule?.[dayKey] || []).filter((slot) => slot.start && slot.end);
  };

  const formatAvailabilitySlot = (slot) => `${slot.start} - ${slot.end}`;

  const getAvailabilitySlotError = (dayKey, slot, index, schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule)) => {
    if (!slot.start || !slot.end) return 'Select both start and end time.';
    const startMinutes = availabilityTimeToMinutes(slot.start);
    const endMinutes = availabilityTimeToMinutes(slot.end);
    if (startMinutes === null || endMinutes === null) return 'Use a valid time option.';
    if (endMinutes <= startMinutes) return 'End time must be later than start time.';
    const duplicate = schedule[dayKey].some((otherSlot, otherIndex) =>
      otherIndex !== index && otherSlot.start === slot.start && otherSlot.end === slot.end
    );
    if (duplicate) return 'This time slot already exists for this day.';
    return '';
  };

  const renderAvailabilityScheduleEditor = () => {
    const schedule = normalizeAvailabilityScheduleInput(modalInput.availabilitySchedule);
    return (
      <div className="space-y-3 rounded-2xl border border-green-100 bg-green-50/30 p-4">
        <div>
          <h4 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Weekly Availability & Shift Slots</h4>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">Select days, then add one or more start/end slots per day.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {availabilityDays.map((day) => {
            const active = schedule[day.key].length > 0;
            return (
              <button
                key={day.key}
                type="button"
                onClick={() => toggleAvailabilityDay(day.key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                  active ? 'bg-green-600 text-white border-green-600' : 'bg-white text-slate-500 border-slate-200 hover:border-green-200'
                }`}
              >
                {day.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-3">
          {availabilityDays.map((day) => (
            schedule[day.key].length > 0 && (
              <div key={day.key} className="bg-white border border-slate-100 rounded-2xl p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-extrabold text-slate-800">{day.label}</p>
                  <button
                    type="button"
                    onClick={() => addAvailabilitySlot(day.key)}
                    className="px-2.5 py-1 rounded-lg border border-green-200 text-green-700 hover:bg-green-50 text-[10px] font-bold"
                  >
                    + Add time slot
                  </button>
                </div>
                <div className="space-y-2">
                  {schedule[day.key].map((slot, index) => (
                    <div key={`${day.key}-${index}`} className="space-y-1.5">
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-2">
                        <select
                          required
                          value={slot.start}
                          onChange={(e) => updateAvailabilitySlot(day.key, index, 'start', e.target.value)}
                          className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs outline-none font-semibold cursor-pointer ${
                            getAvailabilitySlotError(day.key, slot, index, schedule) ? 'border-red-200 focus:border-red-400' : 'border-slate-100 focus:border-green-400'
                          }`}
                        >
                          <option value="">Start time</option>
                          {availabilityTimeOptions.map((time) => (
                            <option key={time} value={time}>{time}</option>
                          ))}
                        </select>
                        <select
                          required
                          value={slot.end}
                          onChange={(e) => updateAvailabilitySlot(day.key, index, 'end', e.target.value)}
                          className={`w-full px-3 py-2 bg-slate-50 border rounded-xl text-xs outline-none font-semibold cursor-pointer ${
                            getAvailabilitySlotError(day.key, slot, index, schedule) ? 'border-red-200 focus:border-red-400' : 'border-slate-100 focus:border-green-400'
                          }`}
                        >
                          <option value="">End time</option>
                          {availabilityTimeOptions.map((time) => (
                            <option
                              key={time}
                              value={time}
                              disabled={slot.start && availabilityTimeToMinutes(time) <= availabilityTimeToMinutes(slot.start)}
                            >
                              {time}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => removeAvailabilitySlot(day.key, index)}
                          className="px-3 py-2 rounded-xl border border-red-100 text-red-600 hover:bg-red-50 text-xs font-bold"
                        >
                          Remove
                        </button>
                      </div>
                      {getAvailabilitySlotError(day.key, slot, index, schedule) && (
                        <p className="text-[10px] font-bold text-red-500 pl-1">{getAvailabilitySlotError(day.key, slot, index, schedule)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )
          ))}
        </div>
      </div>
    );
  };

  // Removed duplicate dummy counselors

    // { id: 2, name: 'Removed', specialty: '//', avatar: 'https://images.unsplash.com/photo-1594824813573-246434e33963?w=80&h=80&fit=crop&crop=face', sessions: 12 },




  const [videos, setVideos] = useState([]);

  // Notifications  loaded from Firestore `notifications` collection via real-time listener
  const [notifications, setNotifications] = useState([]);
  const unreadNotifications = notifications.filter((notif) => notif.status === 'Unread' || notif.read === false);
  const unreadNotificationCount = unreadNotifications.length;
  const unreadNotificationBadge = unreadNotificationCount > 99 ? '99+' : unreadNotificationCount;
  const handleMarkHeaderNotificationsRead = async () => {
    const unreadPaths = unreadNotifications
      .map((notif) => notif.path || notif.id)
      .filter(Boolean);
    if (unreadPaths.length === 0) return;
    setNotifications((current) =>
      current.map((notif) =>
        unreadPaths.includes(notif.path || notif.id)
          ? { ...notif, read: true, status: 'Read', readAt: new Date() }
          : notif
      )
    );
    try {
      await markAllNotificationsRead(unreadPaths);
    } catch (err) {
      console.error('Unable to mark all notifications read:', err);
    }
  };


  // --- CATEGORIES MANAGEMENT STATES ---
  // Real-time Firestore listeners  failures must never crash the UI
  useEffect(() => {
    let cancelled = false;
    let unsubscribeAppointments = () => {};
    let unsubscribeUsers = () => {};
    let appointmentsReady = false;
    let usersReady = false;

    const finishLoading = () => {
      if (!appointmentsReady) {
        setAppointmentsLoading(false);
      }
      if (!usersReady) {
        setUsersLoading(false);
      }
    };

    const loadingTimeout = setTimeout(finishLoading, 10000);

    (async () => {
      try {
        const { subscribeAppointments, subscribeUsers } = await import('./firestoreAdmin');

        if (cancelled) return;

        unsubscribeAppointments = subscribeAppointments(
          (data) => {
            if (cancelled) return;
            setAppointments(data ?? []);
            setAppointmentsLoading(false);
            setAppointmentsError(null);
            appointmentsReady = true;
          },
          (err) => {
            console.error('Unable to load appointments:', err);
            if (cancelled) return;
            setAppointments([]);
            setAppointmentsLoading(false);
            setAppointmentsError('Unable to load data.');
            setDashboardDataError('Unable to load dashboard data.');
            appointmentsReady = true;
          }
        );

        unsubscribeUsers = subscribeUsers(
          (data) => {
            if (cancelled) return;
            setUsers(data ?? []);
            setUsersLoading(false);
            setUsersError(null);
            usersReady = true;
            setUsersOverview(
              (data ?? []).slice(0, 10).map((u) => ({
                id: u?.id,
                name: u?.name || 'Unknown',
                department: getDepartmentLabel(u, ''),
                course: getDepartmentLabel(u, ''),
                avatar: u?.avatar,
                status: u?.status || 'Active',
              }))
            );
          },
          (err) => {
            console.error('Unable to load users:', err);
            if (cancelled) return;
            setUsers([]);
            setUsersLoading(false);
            setUsersError('Unable to load data.');
            setDashboardDataError('Unable to load dashboard data.');
            usersReady = true;
          }
        );
      } catch (err) {
        console.error('Firebase module or listener setup failed:', err);
        if (!cancelled) {
          setDashboardDataError('Unable to load dashboard data.');
          setAppointmentsLoading(false);
          setUsersLoading(false);
          appointmentsReady = true;
          usersReady = true;
        }
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(loadingTimeout);
      try {
        unsubscribeAppointments?.();
        unsubscribeUsers?.();
      } catch (err) {
        console.error('Listener cleanup error:', err);
      }
    };
  }, []);

  //  Firestore real-time listeners: notifications, counselors, mood logs, wellness, journals 
  useEffect(() => {
    const unsubs = [];

    // Notifications  admin notification bell + count badge
    try {
      unsubs.push(subscribeAdminNotifications(
        (data) => setNotifications(data),
        (err) => console.error('notifications listener:', err)
      ));
    } catch (e) { console.error('notifications setup:', e); }

    // Counselors  Firestore `counselors` collection
    try {
      unsubs.push(subscribeCounselors(
        (data) => setCounselors(data),
        (err) => console.error('counselors listener:', err)
      ));
    } catch (e) { console.error('counselors setup:', e); }

    // Mood logs  for dashboard stats + chart data
    try {
      unsubs.push(subscribeMoodLogs(
        (data) => {
          setMoodLogs(data);
          setMoodInsightsData(computeMoodChartData(data));
          setMoodLogsLoading(false);
          setMoodLogsError(null);
        },
        (err) => {
          console.error('moodLogs listener:', err);
          setMoodLogsLoading(false);
          setMoodLogsError('Unable to load mood insights.');
        }
      ));
    } catch (e) {
      console.error('moodLogs setup:', e);
      setMoodLogsLoading(false);
      setMoodLogsError('Unable to load mood insights.');
    }

    // Student wellness  for appointment risk enrichment
    try {
      unsubs.push(subscribeStudentWellness(
        (data) => setWellnessRecords(data),
        (err) => console.error('wellness listener:', err)
      ));
    } catch (e) { console.error('wellness setup:', e); }

    // Journal entries  for the Journal Entries management tab
    try {
      unsubs.push(subscribeJournalEntries(
        (data) => {
          setJournalEntries(data.map(e => ({
            id: e.id,
            user: e.studentName || e.userName || e.name || 'Anonymous',
            avatar: e.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(e.studentName || e.userName || 'A')}&background=16A34A&color=fff&size=80`,
            content: e.content || e.text || '',
            createdAt: e.createdAt,
            date: typeof e.createdAt?.toDate === 'function'
              ? e.createdAt.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
              : (e.date || ''),
          })));
          setJournalEntriesLoading(false);
          setJournalEntriesError(null);
        },
        (err) => {
          console.error('journalEntries listener:', err);
          setJournalEntriesLoading(false);
          setJournalEntriesError('Unable to load journal entries.');
        }
      ));
    } catch (e) {
      console.error('journalEntries setup:', e);
      setJournalEntriesLoading(false);
      setJournalEntriesError('Unable to load journal entries.');
    }

    // Videos  dashboard widget loaded from Firestore `videos` collection
    try {
      unsubs.push(subscribeVideos(
        (data) => setVideos(data),
        (err) => console.error('videos listener:', err)
      ));
    } catch (e) { console.error('videos setup:', e); }

    return () => { unsubs.forEach(u => { try { u?.(); } catch {} }); };
  }, []);

  // Recharts Chart Data  computed from live Firestore data
  const [appointmentOverviewData, setAppointmentOverviewData] = useState([{ name: 'No data', appointments: 0 }]);
  const [moodInsightsData, setMoodInsightsData] = useState([{ name: 'Neutral', value: 0, count: 0, color: '#eab308' }]);
  const [appointmentTypeData, setAppointmentTypeData] = useState([{ name: 'No data', value: 0, count: 0, color: '#94a3b8' }]);
  // Wellness records  for cross-module appointment join
  const [wellnessRecords, setWellnessRecords] = useState([]);
  // Mood logs  for chart computation and dashboard stats
  const [moodLogs, setMoodLogs] = useState([]);
  const [moodLogsLoading, setMoodLogsLoading] = useState(true);
  const [moodLogsError, setMoodLogsError] = useState(null);

  // Recompute chart data + dashboard stats whenever appointments or mood logs change
  useEffect(() => {
    if (appointments.length || moodLogs.length || users.length || journalEntries.length) {
      const nextStats = computeDashboardStats({ users, appointments, moodLogs, journalEntries });
      setStats((currentStats) => nextStats.map((stat) => ({
        ...stat,
        icon: currentStats.find((item) => item.title === stat.title)?.icon,
      })));
      setAppointmentOverviewData(computeAppointmentChartData(appointments));
      setAppointmentTypeData(computeAppointmentTypeData(appointments));
    }
  }, [appointments, moodLogs, users, journalEntries]);

  // Enrich appointments with wellness data whenever either updates
  useEffect(() => {
    if (appointments.length && wellnessRecords.length) {
      const enriched = joinAppointmentsWithWellness(appointments, wellnessRecords);
      setAppointments(enriched);
    }
  }, [wellnessRecords]); // eslint-disable-line react-hooks/exhaustive-deps

  // Menu Items Config
  const menuItems = [
    { name: 'Dashboard', icon: LayoutDashboard, section: 'core' },
    { name: 'Self-Assessments', icon: Award, section: 'management' },
    { name: 'Appointments', icon: Calendar, section: 'management' },
    { name: 'Student Chat', icon: MessageSquare, section: 'management' },
    { name: 'MindSpace Management', icon: Compass, section: 'management' },
    { name: 'Users', icon: Users, section: 'management' },
    { name: 'Counselors', icon: UserSquare2, section: 'management' },
    { name: 'Sage Content Library', icon: Video, section: 'management' },
    { name: 'Journal Entries', icon: BookOpen, section: 'management' },
    { name: 'Mood Insights', icon: Smile, section: 'management' },
    { name: 'Notifications', icon: Bell, section: 'management' },
  ];

  const wellnessItems = [
    { name: 'Student Wellness Monitoring', icon: Brain },
    { name: 'Teacher Referrals', icon: ClipboardList },
    { name: 'NLP Alerts', icon: AlertTriangle },
    { name: 'Student Case Profiles', icon: FolderKanban },
    { name: 'Automatic Risk Scoring', icon: TrendingUp },
    { name: 'Counselor Notes', icon: FileText },
    { name: 'Mental Health Analytics', icon: Activity },
  ];

  const systemItems = [
    { name: 'Reports & Analytics', icon: BarChart3 },
    { name: 'Settings', icon: Settings },
    { name: 'Admins & Counselors', icon: UserCog2 },
    { name: 'Activity Logs', icon: History }
  ];

  // Handle Modal Actions
  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (activeModal === 'video') {
      const newVideo = {
        id: Date.now(),
        title: modalInput.title || 'Untitled Video',
        source: 'YouTube Video',
        duration: modalInput.duration || '5:00',
        thumbnail: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=200&h=120&fit=crop'
      };
      setVideos([newVideo, ...videos]);
      createNotification({
        title: 'New Video Uploaded',
        message: `New video uploaded: "${modalInput.title}"`,
        type: 'System', priority: 'Low',
      }).catch(() => {});
    } else if (activeModal === 'counselor') {
      await handleCreateCounselor({
        name: modalInput.name || 'New Counselor',
        specialty: modalInput.specialty || 'Guidance Counselor',
        availability: 'Offline',
        status: 'active',
      });
    } else if (activeModal === 'notification') {
      createNotification({
        title: 'Admin Broadcast',
        message: modalInput.message || 'Notification broadcast sent.',
        type: 'System', priority: 'Medium', audience: 'admin',
      }).catch(() => {});
    }
    setActiveModal(null);
    setModalInput({});
  };

  // Appointment management mutations (synced to Firestore)
  const handleApprove = async (id) => {
    try {
      const { updateAppointmentStatus, createStudentNotification } = await import('./firestoreAdmin');
      await updateAppointmentStatus(id, 'Approved');
      createStudentNotification(target?.studentId, {
        type: 'appointment_approved',
        title: 'Appointment Approved',
        message: 'Your appointment request has been approved. A meeting link will be sent once scheduled.',
        meta: { appointmentId: id },
      }).catch(() => {});
      createNotification({
        title: 'Appointment Approved',
        message: `Appointment for ${target?.user || 'student'} has been approved.`,
        type: 'Appointment', priority: 'Medium',
        studentId: target?.studentId || null,
      }).catch(() => {});
      showFeedback(`Approved session for ${target?.user || 'student'}!`);
    } catch (err) {
      console.error('Failed to approve appointment:', err);
      showFeedback('Unable to update appointment.');
    }
  };

  const openCancelAppointmentModal = (appointment) => {
    const target = typeof appointment === 'string'
      ? appointments.find((a) => a.id === appointment)
      : appointment;
    if (!target) return;
    const returnToDetails = activeModal === 'view_appt';
    setSelectedAppt(target);
    setModalInput({ cancellationReason: '', cancellationNotes: '', returnToDetails });
    setActiveModal('cancel_appt');
  };

  const closeCancelAppointmentModal = () => {
    const shouldReturn = modalInput.returnToDetails;
    setModalInput({});
    setActiveModal(shouldReturn ? 'view_appt' : null);
    if (!shouldReturn) setSelectedAppt(null);
  };

  const handleConfirmCancel = async () => {
    const target = selectedAppt;
    const reason = modalInput.cancellationReason;
    const notes = (modalInput.cancellationNotes || '').trim();
    if (!target) return;
    if (!reason) {
      showFeedback('Please select a cancellation reason.');
      return;
    }
    if (reason === 'Other' && !notes) {
      showFeedback('Please add notes when selecting Other.');
      return;
    }
    try {
      const { patchAppointment, createStudentNotification } = await import('./firestoreAdmin');
      await patchAppointment(target.id, {
        status: 'Cancelled',
        cancellationReason: reason,
        cancellationNotes: notes,
        cancelledAt: new Date().toISOString(),
        cancelledBy: 'admin',
      });
      createStudentNotification(target?.studentId, {
        type: 'appointment_cancelled',
        title: 'Appointment Cancelled',
        message: 'Your appointment has been cancelled. Please contact the guidance office if you need help.',
        meta: { appointmentId: target.id, cancellationReason: reason },
      }).catch(() => {});
      createNotification({
        title: 'Appointment Cancelled',
        message: `${target?.user || 'Student'}'s appointment has been cancelled.`,
        type: 'Appointment', priority: 'Medium',
        studentId: target?.studentId || null,
      }).catch(() => {});
      showFeedback(`Cancelled session for ${target?.user || 'student'}.`);
      setActiveModal(null);
      setModalInput({});
      setSelectedAppt(null);
    } catch (err) {
      console.error('Failed to cancel appointment:', err);
      showFeedback('Unable to update appointment.');
    }
  };

  const handleComplete = async (id) => {
    const target = appointments.find((a) => a.id === id);
    try {
      const { updateAppointmentStatus, createStudentNotification } = await import('./firestoreAdmin');
      await updateAppointmentStatus(id, 'Completed');
      createStudentNotification(target?.studentId, {
        type: 'session_completed',
        title: 'Session Completed',
        message: 'Your video session is complete. You can now give feedback in the app.',
        meta: { appointmentId: id },
      }).catch(() => {});
      createNotification({
        title: 'Session Completed',
        message: `Session completed with ${target?.user || 'student'}.`,
        type: 'Appointment', priority: 'Low',
        studentId: target?.studentId || null,
      }).catch(() => {});
      showFeedback(`Completed session for ${target?.user || 'student'}!`);
    } catch (err) {
      console.error('Failed to complete appointment:', err);
      showFeedback('Unable to update appointment.');
    }
  };

  const handleConfirmReschedule = async (id, newDate, newTime, counselorIdOrName, reason, notes) => {
    const target = appointments.find((a) => a.id === id);
    const selected = findCounselorById(counselorIdOrName)
      || counselors.find((c) => c.name === counselorIdOrName);
    const counselorPayload = selected
      ? applySelectedCounselor(selected)
      : {
          counselor: counselorIdOrName || target?.counselor || 'Guidance Office',
          counselorName: counselorIdOrName || target?.counselorName || target?.counselor || 'Guidance Office',
          counselorId: target?.counselorId || '',
          counselorEmail: target?.counselorEmail || '',
          counselorSpecialty: target?.counselorSpecialty || '',
          counselorRole: target?.counselorRole || 'Guidance Counselor',
        };
    try {
      const { patchAppointment, createStudentNotification } = await import('./firestoreAdmin');
      await patchAppointment(id, {
        status: 'Rescheduled',
        date: newDate || target?.date,
        time: newTime || target?.time,
        ...counselorPayload,
        rescheduleReason: reason || 'Admin schedule adjustment',
        rescheduleNotes: notes || '',
        oldDate: target?.date || '',
        oldTime: target?.time || '',
        newDate: newDate || target?.date || '',
        newTime: newTime || target?.time || '',
        rescheduledAt: new Date().toISOString(),
        rescheduledBy: 'admin',
      });
      createStudentNotification(target?.studentId, {
        type: 'appointment_rescheduled',
        title: 'Appointment Rescheduled',
        message: `Your appointment was rescheduled to ${newDate || target?.date} at ${newTime || target?.time}.`,
        meta: { appointmentId: id },
      }).catch(() => {});
      createNotification({
        title: 'Appointment Rescheduled',
        message: `Rescheduled ${target?.user || 'student'}'s appointment to ${newDate} at ${newTime}.`,
        type: 'Appointment', priority: 'Medium',
        studentId: target?.studentId || null,
      }).catch(() => {});
      showFeedback(`Rescheduled appointment for ${target?.user || 'student'}.`);
    } catch (err) {
      console.error('Failed to reschedule appointment:', err);
      showFeedback('Unable to update appointment.');
    }
  };

  const openAppointmentModalFromSource = (source, record = {}) => {
    const studentId = record.studentId || record.userId || record.id || '';
    const student = users.find((u) => u.id === studentId || u.studentId === studentId) || {};
    const studentNumber = studentNumberForSearch(student) || record.studentNumber || record.studentId || '';
    const studentName = record.studentName || record.fullName || record.name || studentNameForSearch(student) || '';
    const department = getDepartmentLabel(record, getDepartmentLabel(student, ''));
    setSelectedAppt(null);
    setModalInput({
      selectedStudentUid: student.id || '',
      studentId: studentNumber,
      studentNumber,
      studentName,
      email: record.studentEmail || record.email || student.email || '',
      department,
      course: department,
      yearLevel: record.yearLevel || student.yearLevel || '1st Year',
      type: 'Counseling',
      ...applySelectedCounselor(counselors[0]),
      source,
      reason: record.reason || record.summary || record.alertText || record.result || record.content || `${source.replace(/_/g, ' ')} support follow-up`,
    });
    setStudentSearchResults([]);
    setStudentSearchTouched(!student.id);
    setActiveModal('add_appt');
    setActiveTab('Appointments');
  };

  const handleAddAppointment = async (apptData) => {
    if (!apptData.selectedStudentUid) {
      showFeedback('Please select a student from Firestore before scheduling.');
      return false;
    }
    const selectedStudent = users.find((u) => u.id === apptData.selectedStudentUid);
    if (!selectedStudent || String(selectedStudent.role || '').toLowerCase() !== 'student') {
      showFeedback('Please select a valid student account from Firestore.');
      return false;
    }
    if (counselors.length > 0 && !apptData.counselorId) {
      showFeedback('Please select a counselor from Firestore before scheduling.');
      return false;
    }
    setAppointmentSaving(true);
    try {
      const { createAppointment } = await import('./firestoreAdmin');
      await createAppointment({
        ...apptData,
        studentId: selectedStudent.id,
        userId: selectedStudent.id,
        studentNumber: apptData.studentNumber || selectedStudent.studentNumber || selectedStudent.studentId || '',
        studentName: apptData.studentName || selectedStudent.name,
        studentEmail: apptData.email || selectedStudent.email || '',
        department: apptData.department || getDepartmentLabel(selectedStudent, ''),
        appointmentType: apptData.type || 'Counseling',
        counselorId: apptData.counselorId || '',
        counselorName: apptData.counselorName || apptData.counselor || 'Guidance Office',
        counselorEmail: apptData.counselorEmail || '',
        counselorSpecialty: apptData.counselorSpecialty || '',
        counselorRole: apptData.counselorRole || apptData.counselorSpecialty || 'Guidance Counselor',
        source: apptData.source || 'manual',
        createdBy: 'admin',
        status: 'Scheduled',
      });
      createNotification({
        title: 'New Appointment Scheduled',
        message: `New appointment created for ${apptData.studentName || 'student'}.`,
        type: 'Appointment', priority: 'Medium',
      }).catch(() => {});
      showFeedback(`Successfully scheduled appointment for ${apptData.studentName || 'student'}!`);
      return true;
    } catch (err) {
      console.error('Failed to add appointment:', err);
      showFeedback('Unable to create appointment.');
      return false;
    } finally {
      setAppointmentSaving(false);
    }
  };

  const handleSchedule = async (id) => {
    const target = appointments.find((a) => a.id === id);
    try {
      const { updateAppointmentStatus, createStudentNotification } = await import('./firestoreAdmin');
      await updateAppointmentStatus(id, 'Scheduled');
      createStudentNotification(target?.studentId, {
        type: 'appointment_scheduled',
        title: 'Appointment Scheduled',
        message: 'Your appointment has been scheduled. Please check your appointment details.',
        meta: { appointmentId: id },
      }).catch(() => {});
      showFeedback(`Scheduled session for ${target?.user || 'student'}.`);
    } catch (err) {
      console.error('Failed to schedule appointment:', err);
      showFeedback('Unable to schedule appointment.');
    }
  };

  const handleAssignCounselor = async (id, counselorIdOrName) => {
    const target = appointments.find((a) => a.id === id);
    const selected = findCounselorById(counselorIdOrName)
      || counselors.find((c) => c.name === counselorIdOrName);
    const counselorPayload = selected
      ? applySelectedCounselor(selected)
      : {
          counselor: counselorIdOrName || target?.counselor || 'Guidance Office',
          counselorName: counselorIdOrName || target?.counselor || 'Guidance Office',
        };
    try {
      const { patchAppointment } = await import('./firestoreAdmin');
      await patchAppointment(id, counselorPayload);
      showFeedback(`Assigned counselor for ${target?.user || 'student'}.`);
    } catch (err) {
      console.error('Failed to assign counselor:', err);
      showFeedback('Unable to assign counselor.');
    }
  };

  const handleCreateMeeting = async (id) => {
    const target = appointments.find((a) => a.id === id);
    const status = appointmentStatusKey(target);
    if (status !== 'approved' && status !== 'rescheduled') {
      showFeedback('Approve the appointment before creating a meeting.');
      return;
    }
    if (!hasAssignedCounselor(target)) {
      showFeedback('Assign a counselor before creating a meeting.');
      return;
    }
    try {
      const { createAppointmentMeeting, createStudentNotification } = await import('./firestoreAdmin');
      const meeting = await createAppointmentMeeting(id);
      createStudentNotification(target?.studentId, {
        type: 'meeting_link_created',
        title: 'Video Meeting Ready',
        message: 'Your appointment video meeting link is ready. Open your appointment to join at the scheduled time.',
        meta: { appointmentId: id, ...meeting },
      }).catch(() => {});
      createNotification({
        title: 'Meeting Link Created',
        message: `Video meeting created for ${target?.user || 'student'}.`,
        type: 'Appointment', priority: 'Medium',
        studentId: target?.studentId || null,
      }).catch(() => {});
      showFeedback('Meeting link created and sent.');
    } catch (err) {
      console.error('Failed to create meeting:', err);
      showFeedback('Unable to create meeting link.');
    }
  };

  const handleSendMeetingLink = async (id) => {
    const target = appointments.find((a) => a.id === id);
    if (appointmentStatusKey(target) !== 'scheduled') {
      showFeedback('Meeting links can only be sent for scheduled appointments.');
      return;
    }
    try {
      const { createStudentNotification } = await import('./firestoreAdmin');
      createStudentNotification(target?.studentId, {
        type: 'meeting_link_sent',
        title: 'Video Session Link',
        message: target?.meetingLink
          ? `Your video session link is ready: ${target.meetingLink}`
          : 'Your video session link will be available once the meeting is created.',
        meta: { appointmentId: id, meetingLink: target?.meetingLink || '' },
      }).catch(() => {});
      showFeedback(`Meeting link sent to ${target?.user || 'student'}.`);
    } catch (err) {
      console.error('Failed to send meeting link:', err);
      showFeedback('Unable to send meeting link.');
    }
  };

  const handleStartSession = async (id) => {
    const target = appointments.find((a) => a.id === id);
    const status = appointmentStatusKey(target);
    if (status !== 'scheduled' && status !== 'ongoing') {
      showFeedback('Only scheduled or ongoing appointments can be joined.');
      return;
    }
    if (!target?.meetingLink) {
      showFeedback('No meeting link is available for this appointment yet.');
      return;
    }
    try {
      const { updateAppointmentStatus, createStudentNotification } = await import('./firestoreAdmin');
      if (status === 'scheduled') {
        await updateAppointmentStatus(id, 'Ongoing');
        createStudentNotification(target?.studentId, {
          type: 'session_starting',
          title: 'Session Starting',
          message: 'Your counselor has started the video session. You can join now from My Appointments.',
          meta: { appointmentId: id, meetingLink: target?.meetingLink || '' },
        }).catch(() => {});
      }
      if (target?.meetingLink) window.open(target.meetingLink, '_blank', 'noopener,noreferrer');
      showFeedback(status === 'ongoing' ? 'Opened ongoing meeting.' : `Started session for ${target?.user || 'student'}.`);
    } catch (err) {
      console.error('Failed to start session:', err);
      showFeedback('Unable to start session.');
    }
  };

  const handleSendReminder = (name) => {
    createNotification({
      title: 'Reminder Sent',
      message: `Reminder sent to ${name || 'students'}.`,
      type: 'Reminder', priority: 'Low',
    }).catch(() => {});
    showFeedback(name ? `Sent reminder notification to ${name}!` : "Sent reminders to all pending students!");
  };

  // --- CATEGORIES MANAGEMENT MUTATIONS ---
  const lookupUserById = (userId) => (users ?? []).find((u) => u.id === userId || u.studentId === userId);

  const apptStudentName = (appt) =>
    appt?.studentName || appt?.userName || appt?.user || appt?.name
    || lookupUserById(appt?.studentId || appt?.userId)?.name
    || 'Unknown Student';

  const apptStudentAvatar = (appt) =>
    appt?.avatar || appt?.profileImage || lookupUserById(appt?.studentId || appt?.userId)?.avatar
    || `https://ui-avatars.com/api/?name=${encodeURIComponent(apptStudentName(appt))}&background=16A34A&color=fff&size=80`;

  const apptTypeLabel = (appt) => appt?.appointmentType || appt?.type || appt?.category || 'Counseling';
  const apptCounselorLabel = (appt) => appt?.counselorName || appt?.counselor || appt?.assignedCounselor || 'Guidance Office';
  const appointmentStatusKey = (appt) => String(appt?.status || 'pending').trim().toLowerCase();
  const getStatusBadge = (status) => {
    const key = String(status || '').trim().toLowerCase();
    const badgeClasses = {
      pending: 'bg-amber-100 text-amber-700 border-amber-200',
      approved: 'bg-green-100 text-green-700 border-green-200',
      scheduled: 'bg-cyan-100 text-cyan-700 border-cyan-200',
      ongoing: 'bg-indigo-100 text-indigo-700 border-indigo-200',
      completed: 'bg-blue-100 text-blue-700 border-blue-200',
      cancelled: 'bg-red-100 text-red-700 border-red-200',
      canceled: 'bg-red-100 text-red-700 border-red-200',
      rescheduled: 'bg-purple-100 text-purple-700 border-purple-200',
      active: 'bg-green-100 text-green-700 border-green-200',
      inactive: 'bg-slate-100 text-slate-600 border-slate-200',
      enabled: 'bg-green-100 text-green-700 border-green-200',
      disabled: 'bg-slate-100 text-slate-600 border-slate-200',
      available: 'bg-green-100 text-green-700 border-green-200',
      busy: 'bg-amber-100 text-amber-700 border-amber-200',
      'in session': 'bg-blue-100 text-blue-700 border-blue-200',
      in_session: 'bg-blue-100 text-blue-700 border-blue-200',
      offline: 'bg-slate-100 text-slate-600 border-slate-200',
      unread: 'bg-red-100 text-red-700 border-red-200',
      read: 'bg-green-100 text-green-700 border-green-200',
    };
    return badgeClasses[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  };
  const hasAssignedCounselor = (appt) => {
    const counselor = apptCounselorLabel(appt);
    return Boolean(appt?.counselorId || (counselor && counselor !== 'Unassigned'));
  };

  const toDateSafe = (value) => {
    if (!value) return null;
    if (typeof value?.toDate === 'function') return value.toDate();
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };

  const appointmentDateTime = (appt) => {
    const direct = toDateSafe(appt?.startDateTime || appt?.dateTime || appt?.scheduleAt || appt?.scheduledDate || appt?.appointmentDate);
    if (direct) return direct;
    const date = appt?.date || appt?.scheduledDate || appt?.appointmentDate;
    const time = appt?.time || appt?.timeBlock || appt?.scheduledTime;
    const joined = [date, time].filter(Boolean).join(' ');
    return toDateSafe(joined) || toDateSafe(appt?.createdAt);
  };

  const appointmentNewestMillis = (appt) => {
    const created = toDateSafe(appt?.createdAt);
    if (created) return created.getTime();
    const updated = toDateSafe(appt?.updatedAt);
    if (updated) return updated.getTime();
    const dateTime = toDateSafe(appt?.dateTime || appt?.startDateTime || appt?.scheduleAt);
    if (dateTime) return dateTime.getTime();
    const joined = toDateSafe([appt?.date, appt?.time].filter(Boolean).join(' '));
    return joined ? joined.getTime() : 0;
  };

  const sortAppointmentsNewestFirst = (items = []) =>
    [...items].sort((a, b) => appointmentNewestMillis(b) - appointmentNewestMillis(a));

  const sortAppointmentsByScheduleAscending = (items = []) =>
    [...items].sort((a, b) => {
      const left = appointmentDateTime(a)?.getTime?.() || 0;
      const right = appointmentDateTime(b)?.getTime?.() || 0;
      return left - right;
    });

  const isAppointmentOnDate = (appt, targetDate = new Date()) => {
    const date = appointmentDateTime(appt);
    if (!date) return false;
    return date.getFullYear() === targetDate.getFullYear()
      && date.getMonth() === targetDate.getMonth()
      && date.getDate() === targetDate.getDate();
  };

  const formatDashboardTime = (appt) => {
    if (appt?.time) return appt.time;
    const date = appointmentDateTime(appt);
    return date ? date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }) : '';
  };

  const openDashboardTab = (tabName) => {
    navigateToTab(tabName);
  };

  const activeDashboardAppointments = (appointments ?? [])
    .map((appt) => ({ ...appt, _dashboardDate: appointmentDateTime(appt) }))
    .filter((appt) => {
      const status = appt?.status || 'Pending';
      if (status === 'Cancelled' || status === 'Completed') return false;
      const date = appt._dashboardDate;
      if (!date) return true;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return date >= today;
    })
    .sort((a, b) => appointmentNewestMillis(b) - appointmentNewestMillis(a))
    .slice(0, 8);

  const latestDashboardJournals = (journalEntries ?? []).slice(0, 6);
  const moodLogTotal = (moodInsightsData ?? []).reduce((sum, item) => sum + (Number(item.count) || 0), 0);

  const studentNameForSearch = (student) =>
    student?.name || student?.fullName || student?.displayName || student?.studentName || 'Unknown Student';
  const studentNumberForSearch = (student) =>
    student?.studentNumber || student?.studentId || student?.id || '';
  const studentDepartmentForSearch = (student) =>
    getDepartmentLabel(student, student?.department || student?.course || student?.program || '');
  const isStudentUser = (user) => String(user?.role || '').trim().toLowerCase() === 'student';
  const findCounselorById = (id) => counselors.find((c) => c.id === id || c.uid === id);
  const applySelectedCounselor = (counselor) => ({
    counselorId: counselor?.id || counselor?.uid || '',
    counselor: counselor?.name || 'Guidance Office',
    counselorName: counselor?.name || 'Guidance Office',
    counselorEmail: counselor?.email || '',
    counselorSpecialty: counselor?.specialty || counselor?.specialization || '',
    counselorRole: counselor?.specialty || counselor?.specialization || 'Guidance Counselor',
  });
  const setModalCounselorById = (id) => {
    const counselor = findCounselorById(id);
    setModalInput((current) => ({
      ...current,
      ...applySelectedCounselor(counselor),
    }));
  };

  const clearSelectedStudent = (patch) => {
    setStudentSearchTouched(true);
    setModalInput((current) => ({
      ...current,
      ...patch,
      selectedStudentUid: '',
      studentNumber: '',
      ...(current.selectedStudentUid ? { email: '', department: '', course: '' } : {}),
    }));
  };

  const selectAppointmentStudent = (student) => {
    const name = studentNameForSearch(student);
    const number = studentNumberForSearch(student);
    const department = studentDepartmentForSearch(student);
    setModalInput((current) => ({
      ...current,
      selectedStudentUid: student.id,
      studentId: number,
      studentNumber: number,
      studentName: name,
      email: student.email || '',
      department,
      course: department,
      yearLevel: student.yearLevel || current.yearLevel || '1st Year',
    }));
    setStudentSearchResults([]);
    setStudentSearchTouched(false);
  };

  const openManualAddAppointmentModal = () => {
    setSelectedAppt(null);
    const defaultCounselor = counselors[0];
    setModalInput({
      source: 'manual',
      yearLevel: '1st Year',
      time: '',
      type: 'Counseling',
      ...applySelectedCounselor(defaultCounselor),
    });
    setStudentSearchResults([]);
    setStudentSearchTouched(false);
    setActiveModal('add_appt');
  };

  useEffect(() => {
    if (activeModal !== 'add_appt') return;
    const queryText = `${modalInput.studentName || ''} ${modalInput.studentId || ''}`.trim().toLowerCase();
    if (modalInput.selectedStudentUid || queryText.length < 2) {
      setStudentSearchResults([]);
      setStudentSearchLoading(false);
      return;
    }
    setStudentSearchLoading(true);
    const timer = setTimeout(() => {
      const matches = (users ?? [])
        .filter(isStudentUser)
        .filter((user) => {
          const haystack = [
            user.name,
            user.fullName,
            user.displayName,
            user.studentName,
            user.studentId,
            user.studentNumber,
            user.email,
          ].filter(Boolean).join(' ').toLowerCase();
          return haystack.includes(queryText);
        })
        .slice(0, 8);
      setStudentSearchResults(matches);
      setStudentSearchLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [activeModal, modalInput.studentName, modalInput.studentId, modalInput.selectedStudentUid, users]);

  const openAppointmentDetails = (appt) => {
    setSelectedAppt(appt);
    setActiveModal('view_appt');
  };

  const openAppointmentReschedule = (appt) => {
    setSelectedAppt(appt);
    setActiveModal('reschedule_appt');
  };

  const openAssignCounselorModal = (appt) => {
    setSelectedAppt(appt);
    setModalInput({
      counselorId: appt?.counselorId || '',
      counselor: appt?.counselorName || appt?.counselor || 'Guidance Office',
      counselorName: appt?.counselorName || appt?.counselor || 'Guidance Office',
      counselorEmail: appt?.counselorEmail || '',
      counselorSpecialty: appt?.counselorSpecialty || '',
      counselorRole: appt?.counselorRole || 'Guidance Counselor',
    });
    setActiveModal('assign_counselor');
  };

  const openAppointmentNotes = (appt) => {
    setSelectedAppt(appt);
    setActiveTab('Counselor Notes');
  };

  const renderAppointmentActions = (appt, mode = 'desktop') => {
    const status = appointmentStatusKey(appt);
    const compact = mode === 'desktop';
    const actionClass = compact
      ? 'p-1.5 rounded-lg transition-colors'
      : 'px-2.5 py-1 text-[10px] font-bold rounded-lg transition-colors';

    const ActionButton = ({ label, title, icon: Icon, onClick, tone = 'slate' }) => {
      const tones = {
        slate: compact ? 'hover:bg-slate-100 text-slate-600' : 'border border-slate-200 text-slate-600 hover:bg-slate-50',
        green: compact ? 'hover:bg-green-50 text-green-600' : 'bg-green-600 text-white hover:bg-green-700',
        red: compact ? 'hover:bg-red-50 text-red-600' : 'bg-red-50 text-red-600 hover:bg-red-100',
        purple: compact ? 'hover:bg-purple-50 text-purple-600' : 'bg-purple-50 text-purple-600 hover:bg-purple-100',
        emerald: compact ? 'hover:bg-emerald-50 text-emerald-600' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
        blue: compact ? 'hover:bg-blue-50 text-blue-600' : 'bg-blue-50 text-blue-700 hover:bg-blue-100',
        indigo: compact ? 'hover:bg-indigo-50 text-indigo-600' : 'bg-indigo-600 text-white hover:bg-indigo-700',
      };
      return (
        <button
          type="button"
          onClick={onClick}
          title={title || label}
          aria-label={title || label}
          className={`${actionClass} ${tones[tone] || tones.slate}`}
        >
          {compact && Icon ? <Icon className="w-4 h-4" /> : label}
        </button>
      );
    };

    const actions = [
      <ActionButton
        key="view"
        label="View"
        title="View Details"
        icon={Eye}
        onClick={() => openAppointmentDetails(appt)}
      />,
    ];

    if (status === 'pending') {
      actions.push(
        <ActionButton key="approve" label="Approve" title="Approve Appointment" icon={Check} tone="green" onClick={() => handleApprove(appt.id)} />,
        <ActionButton key="cancel" label="Cancel" title="Cancel Appointment" icon={Trash2} tone="red" onClick={() => openCancelAppointmentModal(appt)} />,
        <ActionButton key="assign" label="Assign" title="Assign Counselor" icon={UserCog2} onClick={() => openAssignCounselorModal(appt)} />,
        <ActionButton key="reschedule" label="Reschedule" title="Reschedule Appointment" icon={CalendarClock} tone="purple" onClick={() => openAppointmentReschedule(appt)} />
      );
    } else if (status === 'approved' || status === 'rescheduled') {
      actions.push(
        <ActionButton key="reschedule" label="Reschedule" title="Reschedule Appointment" icon={CalendarClock} tone="purple" onClick={() => openAppointmentReschedule(appt)} />,
        <ActionButton key="cancel" label="Cancel" title="Cancel Appointment" icon={Trash2} tone="red" onClick={() => openCancelAppointmentModal(appt)} />
      );
      if (hasAssignedCounselor(appt)) {
        actions.push(
          <ActionButton key="meeting" label="Create Meeting" title="Create Meeting" icon={Video} tone="emerald" onClick={() => handleCreateMeeting(appt.id)} />
        );
      }
    } else if (status === 'scheduled') {
      actions.push(
        <ActionButton key="send" label="Send Link" title="Send Meeting Link" icon={Send} tone="blue" onClick={() => handleSendMeetingLink(appt.id)} />,
        <ActionButton key="start" label="Start Meeting" title="Start Meeting" icon={Play} tone="indigo" onClick={() => handleStartSession(appt.id)} />,
        <ActionButton key="reschedule" label="Reschedule" title="Reschedule Appointment" icon={CalendarClock} tone="purple" onClick={() => openAppointmentReschedule(appt)} />,
        <ActionButton key="cancel" label="Cancel" title="Cancel Appointment" icon={Trash2} tone="red" onClick={() => openCancelAppointmentModal(appt)} />
      );
    } else if (status === 'ongoing') {
      actions.push(
        <ActionButton key="join" label="Join" title="Join Meeting" icon={VideoIcon} tone="indigo" onClick={() => handleStartSession(appt.id)} />,
        <ActionButton key="notes" label="Counselor Notes" title="Counselor Notes" icon={FileText} tone="blue" onClick={() => openAppointmentNotes(appt)} />
      );
    } else if (status === 'completed') {
      actions.push(
        <ActionButton key="session-notes" label="Session Notes" title="Session Notes" icon={FileText} tone="blue" onClick={() => openAppointmentDetails(appt)} />,
        <ActionButton key="feedback" label="Feedback" title="Feedback Results" icon={Award} tone="emerald" onClick={() => openAppointmentDetails(appt)} />
      );
    }

    return actions;
  };

  const renderAppointments = () => {
    if (appointmentsLoading) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
          <RefreshCw className="w-8 h-8 text-green-600 animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-600">Loading data</p>
        </div>
      );
    }

    if (appointmentsError) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft text-center px-6">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <p className="text-sm font-semibold text-slate-700">{appointmentsError}</p>
          <p className="text-xs text-slate-400 mt-1">Check your Firebase connection and try again.</p>
        </div>
      );
    }

    const apptList = appointments ?? [];
    const totalCount = apptList.length;
    const pendingCount = apptList.filter((a) => a.status === 'Pending').length;
    const approvedCount = apptList.filter((a) => a.status === 'Approved').length;
    const scheduledCount = apptList.filter((a) => a.status === 'Scheduled').length;
    const ongoingCount = apptList.filter((a) => a.status === 'Ongoing').length;
    const cancelledCount = apptList.filter((a) => a.status === 'Cancelled').length;
    const completedCount = apptList.filter((a) => a.status === 'Completed').length;
    const rescheduledCount = apptList.filter((a) => a.status === 'Rescheduled').length;
    const searchLower = (apptSearchQuery || '').toLowerCase();

    const filteredAppointments = apptList.filter((appt) => {
      const userName = (appt?.user || '').toLowerCase();
      const studentId = String(appt?.studentId || '').toLowerCase();
      const matchesSearch =
        !searchLower ||
        userName.includes(searchLower) ||
        studentId.includes(searchLower);
      const matchesStatus =
        apptStatusFilter === 'All' ||
        (apptStatusFilter === 'Approved/Scheduled'
          ? ['Approved', 'Scheduled'].includes(appt?.status)
          : appt?.status === apptStatusFilter);
      const matchesCounselor = apptCounselorFilter === 'All' || appt?.counselor === apptCounselorFilter;
      const matchesDate = !apptDateFilter || appt?.date === apptDateFilter;
      return matchesSearch && matchesStatus && matchesCounselor && matchesDate;
    });

    const sortedAppointments = sortAppointmentsNewestFirst(filteredAppointments);
    const todaySessions = sortAppointmentsNewestFirst(apptList.filter((appt) => isAppointmentOnDate(appt)));
    const weekdayCalendar = [
      { name: 'Monday', index: 1 },
      { name: 'Tuesday', index: 2 },
      { name: 'Wednesday', index: 3 },
      { name: 'Thursday', index: 4 },
      { name: 'Friday', index: 5 },
    ].map((weekday) => ({
      ...weekday,
      appointments: sortAppointmentsByScheduleAscending(apptList.filter((appt) => appointmentDateTime(appt)?.getDay?.() === weekday.index)),
    }));

    const hasActiveFilters =
      apptSearchQuery ||
      apptStatusFilter !== 'All' ||
      apptCounselorFilter !== 'All' ||
      apptDateFilter;

    const appointmentStatCards = [
      { title: 'Total Appointments', value: totalCount, filter: 'All', color: 'bg-green-50 text-green-600 border-green-100', icon: Calendar },
      { title: 'Pending Appointments', value: pendingCount, filter: 'Pending', color: 'bg-amber-50 text-amber-600 border-amber-100', icon: Clock },
      { title: 'Approved / Scheduled', value: approvedCount + scheduledCount, filter: 'Approved/Scheduled', color: 'bg-emerald-50 text-emerald-600 border-emerald-100', icon: CheckCircle2 },
      { title: 'Cancelled Appointments', value: cancelledCount, filter: 'Cancelled', color: 'bg-red-50 text-red-600 border-red-100', icon: AlertCircle },
      { title: 'Completed Sessions', value: completedCount, filter: 'Completed', color: 'bg-blue-50 text-blue-600 border-blue-100', icon: UserCheck2 },
      { title: 'Ongoing Sessions', value: ongoingCount, filter: 'Ongoing', color: 'bg-purple-50 text-purple-600 border-purple-100', icon: Video },
    ];

    const activeAppointmentFilterLabel =
      appointmentStatCards.find((card) => card.filter === apptStatusFilter)?.title ||
      (apptStatusFilter === 'Rescheduled' ? 'Rescheduled Appointments' : `${apptStatusFilter} Appointments`);

    const applyAppointmentCardFilter = (filter) => {
      setApptStatusFilter(filter);
      setApptSearchQuery('');
      setApptCounselorFilter('All');
      setApptDateFilter('');
      window.setTimeout(() => {
        document.getElementById('appointment-list-section')?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 0);
    };

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* Feedback Message */}
        {apptFeedbackMessage && (
          <div className="bg-green-600 text-white px-4 py-3 rounded-2xl flex items-center justify-between shadow-lg shadow-green-600/15 animate-in slide-in-from-top-3 duration-300">
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 shrink-0" />
              <span className="text-sm font-semibold">{apptFeedbackMessage}</span>
            </div>
            <button onClick={() => setApptFeedbackMessage(null)} className="p-1 hover:bg-green-700/50 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/*  PAGE HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Appointment Management</h1>
            <p className="text-sm text-slate-400 font-medium mt-0.5">Manage student counseling appointments and schedules.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button 
              onClick={openManualAddAppointmentModal}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add Appointment</span>
            </button>
            <button 
              onClick={() => {
                const csvContent = "data:text/csv;charset=utf-8," 
                  + ["ID,Student Name,Student ID,Type,Counselor,Date,Time,Status\n"]
                    .concat(appointments.map(a => `${a.id},${a.user},${a.studentId},${a.type},${a.counselor},${a.date},${a.time},${a.status}`))
                    .join("\n");
                const encodedUri = encodeURI(csvContent);
                const link = document.createElement("a");
                link.setAttribute("href", encodedUri);
                link.setAttribute("download", `mindmate_appointments_${new Date().toISOString().split('T')[0]}.csv`);
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                showFeedback("Appointments list exported successfully!");
              }}
              className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export</span>
            </button>
          </div>
        </div>

        {/*  APPOINTMENT SUMMARY CARDS */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {appointmentStatCards.map((card, i) => {
            const CardIcon = card.icon;
            const isActive = apptStatusFilter === card.filter;
            return (
            <button
              key={i}
              type="button"
              onClick={() => applyAppointmentCardFilter(card.filter)}
              className={`text-left bg-white border rounded-2xl p-4 shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-1 group cursor-pointer focus:outline-none focus:ring-4 focus:ring-green-100 ${
                isActive ? 'border-green-500 shadow-md shadow-green-600/10' : 'border-slate-100'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2.5 rounded-xl ${card.color} group-hover:scale-105 transition-transform duration-300`}>
                  <CardIcon className="w-4.5 h-4.5" />
                </div>
                {isActive && (
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-100">
                    Active
                  </span>
                )}
              </div>
              <p className="text-2xl font-bold text-slate-800 tracking-tight">{card.value}</p>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1.5 truncate">{card.title}</p>
            </button>
            );
          })}
        </div>

        {/*  SEARCH & FILTER SECTION */}
        <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-soft flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {/* Search Input */}
            <div className="relative col-span-1 sm:col-span-2 lg:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search student name or ID..." 
                value={apptSearchQuery}
                onChange={(e) => setApptSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-100 focus:border-green-300 rounded-xl outline-none transition-all focus:ring-4 focus:ring-green-100"
              />
            </div>

            {/* Filter by Counselor */}
            <div>
              <select 
                value={apptCounselorFilter}
                onChange={(e) => setApptCounselorFilter(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-100 rounded-xl outline-none focus:ring-4 focus:ring-green-100"
              >
                <option value="All">All Counselors</option>
                {counselors.map((counselor) => (
                  <option key={counselor.id} value={counselor.name}>{counselor.name}</option>
                ))}
              </select>
            </div>

            {/* Filter by Date */}
            <div>
              <input 
                type="date"
                value={apptDateFilter}
                onChange={(e) => setApptDateFilter(e.target.value)}
                className="w-full px-3 py-1.5 text-sm bg-slate-50 focus:bg-white border border-slate-100 rounded-xl outline-none focus:ring-4 focus:ring-green-100"
              />
            </div>

            {/* Sort Dropdown */}
            <div>
              <select 
                value={apptSortBy}
                onChange={() => setApptSortBy('newest-desc')}
                className="w-full px-3 py-2 text-sm bg-slate-50 focus:bg-white border border-slate-100 rounded-xl outline-none focus:ring-4 focus:ring-green-100"
              >
                <option value="newest-desc">Newest First</option>
              </select>
            </div>
          </div>

          {/* Status Badges Filter Tab bar */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 pt-0.5 border-t border-slate-50">
            {['All', 'Pending', 'Approved', 'Scheduled', 'Ongoing', 'Completed', 'Cancelled', 'Rescheduled'].map((status) => {
              const count = status === 'All' ? appointments.length : appointments.filter(a => a.status === status).length;
              return (
                <button
                  key={status}
                  onClick={() => setApptStatusFilter(status)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all duration-200 flex items-center gap-1.5 border ${apptStatusFilter === status ? 'bg-green-600 text-white border-green-600 shadow-md shadow-green-600/10' : 'bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100'}`}
                >
                  <span>{status}</span>
                  <span className={`px-1.5 py-0.5 text-[10px] rounded-lg ${apptStatusFilter === status ? 'bg-green-700/50 text-white' : 'bg-slate-200 text-slate-600 font-bold'}`}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/*  APPOINTMENTS TABLE & SECTIONS */}
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6 items-start">
          {/* Main List and Schedule */}
          <div className="xl:col-span-3 space-y-6">
            {/* Table Card */}
            <div id="appointment-list-section" className="bg-white border border-slate-100 rounded-2xl shadow-soft flex flex-col overflow-hidden scroll-mt-6">
              <div className="p-4 border-b border-slate-50 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <CalendarRange className="w-5 h-5 text-green-600" />
                  <span>Appointments List ({sortedAppointments.length})</span>
                </h3>
                <span className="text-xs text-slate-500 font-semibold">
                  Showing: {activeAppointmentFilterLabel} ({sortedAppointments.length})
                </span>
              </div>

              {sortedAppointments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mb-3">
                    <Search className="w-6 h-6" />
                  </div>
                  <p className="font-bold text-slate-700 text-sm">
                    {!hasActiveFilters && totalCount === 0
                      ? 'No appointments available yet.'
                      : apptStatusFilter !== 'All'
                        ? 'No appointments found for this category.'
                        : 'No appointments found'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1 max-w-xs">
                    {!hasActiveFilters && totalCount === 0
                      ? 'When students book sessions in the mobile app, they will appear here.'
                      : apptStatusFilter !== 'All'
                        ? 'Choose another category or clear filters to see more appointments.'
                        : 'Try adjusting your filters or search query to find relevant sessions.'}
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Student</th>
                          <th className="py-3 px-4">Student ID</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Counselor</th>
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4 text-center">Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 text-xs">
                        {sortedAppointments.map((appt) => (
                          <tr key={appt.id} className="hover:bg-slate-50/40 transition-colors group">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-3">
                                <img src={apptStudentAvatar(appt)} alt={apptStudentName(appt)} className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-100" />
                                <div>
                                  <span className="font-bold text-slate-800 block">{apptStudentName(appt)}</span>
                                  <span className="text-[10px] text-slate-400 block font-medium">{appt.email}</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-bold text-slate-600">{appt.studentId}</td>
                            <td className="py-3.5 px-4">
                              <span className="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg font-bold text-[10px] uppercase">
                                {appt.type}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-slate-500 font-semibold">{appt.counselor}</td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-col">
                                <span className="font-bold text-slate-800">{appt.date}</span>
                                <span className="text-[10px] text-slate-400 font-medium">{appt.time}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span className={`inline-block px-2.5 py-0.5 text-[10px] font-bold rounded-full border ${
                                appt.status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                                appt.status === 'Approved' ? 'bg-green-100 text-green-700 border-green-200' :
                                appt.status === 'Scheduled' ? 'bg-cyan-100 text-cyan-700 border-cyan-200' :
                                appt.status === 'Ongoing' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                                appt.status === 'Completed' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                                appt.status === 'Cancelled' ? 'bg-red-100 text-red-700 border-red-200' :
                                appt.status === 'Rescheduled' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                                'bg-slate-100 text-slate-700 border-slate-200'
                              }`}>
                                {appt.status === 'Pending' && ' '}
                                {appt.status === 'Approved' && ' '}
                                {appt.status === 'Completed' && ' '}
                                {appt.status === 'Cancelled' && ' '}
                                {appt.status === 'Rescheduled' && ' '}
                                {appt.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {renderAppointmentActions(appt, 'desktop')}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card View */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {sortedAppointments.map((appt) => (
                      <div key={appt.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <img src={apptStudentAvatar(appt)} alt={apptStudentName(appt)} className="w-8 h-8 rounded-full object-cover" />
                            <div>
                              <p className="font-bold text-slate-800 text-xs">{apptStudentName(appt)}</p>
                              <p className="text-[10px] text-slate-400 font-medium">{appt.studentId}</p>
                            </div>
                          </div>
                          <span className={`inline-block px-2 py-0.5 text-[9px] font-bold rounded-full border ${
                            appt.status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                            appt.status === 'Approved' ? 'bg-green-100 text-green-700 border-green-200' :
                            appt.status === 'Scheduled' ? 'bg-cyan-100 text-cyan-700 border-cyan-200' :
                            appt.status === 'Ongoing' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                            appt.status === 'Completed' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                            appt.status === 'Cancelled' ? 'bg-red-100 text-red-700 border-red-200' :
                            appt.status === 'Rescheduled' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                            'bg-slate-100 text-slate-700 border-slate-200'
                          }`}>
                            {appt.status}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl">
                          <div>
                            <span className="text-slate-400 font-medium block">Type:</span>
                            <span className="font-bold text-slate-700 uppercase text-[9px]">{appt.type}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 font-medium block">Counselor:</span>
                            <span className="font-bold text-slate-700">{appt.counselor}</span>
                          </div>
                          <div className="col-span-2 border-t border-slate-100 pt-1.5 mt-1.5 flex items-center justify-between">
                            <div>
                              <span className="text-slate-400 font-medium block">Date & Time:</span>
                              <span className="font-bold text-slate-700">{appt.date}  {appt.time}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 justify-end flex-wrap">
                          {renderAppointmentActions(appt, 'mobile')}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/*  APPOINTMENT CALENDAR VIEW */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <CalendarDays className="w-5 h-5 text-green-600" />
                    <span>Schedule Calendar</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">Weekly counseling blocks and counselor schedules</p>
                </div>
                <div className="flex gap-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-slate-400">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-500"></span>
                    <span>Approved</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                    <span>Pending</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                    <span>Rescheduled</span>
                  </div>
                </div>
              </div>

              {/* Week Layout Grid */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 border border-slate-100 rounded-2xl overflow-hidden bg-slate-50">
                {weekdayCalendar.map((weekday, index) => {
                  const dayAppts = weekday.appointments;
                  return (
                    <div key={weekday.name} className="bg-white p-3.5 min-h-[190px] border-r border-b border-slate-100 last:border-r-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between border-b border-slate-50 pb-2 mb-2">
                          <p className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">{weekday.name}</p>
                          <p className="text-[10px] font-semibold text-green-600 bg-green-50 px-1.5 py-0.5 rounded-md">{dayAppts.length} appt{dayAppts.length === 1 ? '' : 's'}</p>
                        </div>
                        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                          {dayAppts.length === 0 ? (
                            <p className="text-[10px] text-slate-300 italic py-2 text-center">No blocks scheduled</p>
                          ) : (
                            dayAppts.map(appt => {
                              const scheduleDate = appointmentDateTime(appt);
                              const timeLabel = appt?.time || appt?.timeBlock || appt?.scheduledTime || (scheduleDate
                                ? scheduleDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
                                : 'Time TBD');
                              return (
                              <div 
                                key={appt.id} 
                                onClick={() => { setSelectedAppt(appt); setActiveModal('view_appt'); }}
                                className="p-2 rounded-xl text-[10px] font-semibold transition-all duration-200 hover:shadow-soft cursor-pointer border border-slate-100 bg-slate-50/60 hover:bg-white"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <span className="font-extrabold text-slate-800 whitespace-nowrap">{timeLabel}</span>
                                  <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold ${getStatusBadge(appt.status)}`}>
                                    {appt.status}
                                  </span>
                                </div>
                                <p className="truncate font-extrabold text-slate-900 mt-1">{apptStudentName(appt)}</p>
                                <p className="truncate text-slate-500 mt-0.5">{apptCounselorLabel(appt)}</p>
                                <p className="truncate text-slate-400 mt-0.5 uppercase tracking-wide">{apptTypeLabel(appt)}</p>
                              </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                      <div className="border-t border-slate-50 pt-2 mt-4 text-[9px] text-slate-400 font-semibold text-center uppercase tracking-wider">
                        Live appointments from Firestore
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Side Column Panel */}
          <div className="xl:col-span-1 space-y-6">
            {/*  UPCOMING TODAY SECTION */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-50 pb-3 mb-4">
                <div>
                  <h3 className="font-bold text-slate-800">Today's Sessions</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Sessions occurring today</p>
                </div>
                <span className="px-2.5 py-0.5 bg-green-50 text-green-700 text-[10px] font-bold rounded-full">
                  {todaySessions.length} Sessions
                </span>
              </div>
              <div className="space-y-3.5">
                {todaySessions.length === 0 ? (
                  <p className="text-xs text-slate-400 italic text-center py-6">No sessions scheduled for today.</p>
                ) : (
                  todaySessions.map(appt => (
                    <div 
                      key={appt.id} 
                      onClick={() => { setSelectedAppt(appt); setActiveModal('view_appt'); }}
                      className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 transition-colors border border-transparent hover:border-slate-100 cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img src={apptStudentAvatar(appt)} alt={apptStudentName(appt)} className="w-8 h-8 rounded-full object-cover shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{apptStudentName(appt)}</p>
                          <p className="text-[10px] text-slate-400 font-medium">{appt.time}  {appt.counselor}</p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full shrink-0 border ${
                        appt.status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                        appt.status === 'Approved' ? 'bg-green-100 text-green-700 border-green-200' :
                        'bg-purple-100 text-purple-700 border-purple-200'
                      }`}>
                        {appt.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/*  QUICK ACTIONS PANEL */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5">
              <h3 className="font-bold text-slate-800 mb-3 text-xs uppercase tracking-widest text-slate-400">Quick Actions</h3>
              <div className="grid grid-cols-1 gap-2">
                <button 
                  onClick={openManualAddAppointmentModal}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-50 border border-slate-100 hover:border-green-200 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                >
                  <PlusCircle className="w-4 h-4 text-green-600" />
                  <span>Add Appointment</span>
                </button>
                <button 
                  onClick={() => handleSendReminder()}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-50 border border-slate-100 hover:border-green-200 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                >
                  <BellRing className="w-4 h-4 text-amber-500" />
                  <span>Send Reminders</span>
                </button>
                <button 
                  onClick={() => {
                    showFeedback("Weekly PDF report schedule generated successfully!");
                  }}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-50 border border-slate-100 hover:border-green-200 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                >
                  <FileSpreadsheet className="w-4 h-4 text-blue-500" />
                  <span>Generate Schedule</span>
                </button>
                <button 
                  onClick={() => window.print()}
                  className="flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-50 border border-slate-100 hover:border-green-200 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                >
                  <Printer className="w-4 h-4 text-purple-500" />
                  <span>Print Schedule</span>
                </button>
              </div>
            </div>

            {/*  NOTIFICATIONS PREVIEW */}
            <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5">
              <div className="flex items-center justify-between border-b border-slate-50 pb-2 mb-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-widest text-slate-400">Updates Feed</h3>
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              </div>
              <div className="space-y-3.5">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-3">No recent notifications.</p>
                ) : notifications.slice(0, 4).map((notif) => {
                  const typeColor = notif.priority === 'High' || notif.priority === 'Urgent'
                    ? 'bg-red-50 text-red-700 border-red-100'
                    : notif.type === 'Appointment' ? 'bg-green-50 text-green-700 border-green-100'
                    : notif.type === 'Alert' ? 'bg-amber-50 text-amber-700 border-amber-100'
                    : 'bg-blue-50 text-blue-700 border-blue-100';
                  const ts = notif.createdAt;
                  let timeAgo = '';
                  try {
                    const d = typeof ts?.toDate === 'function' ? ts.toDate() : new Date(ts);
                    const diff = Date.now() - d.getTime();
                    if (diff < 3600000) timeAgo = `${Math.max(1, Math.floor(diff / 60000))} min ago`;
                    else if (diff < 86400000) timeAgo = `${Math.floor(diff / 3600000)} hr ago`;
                    else timeAgo = `${Math.floor(diff / 86400000)} day ago`;
                  } catch {}
                  return (
                    <div key={notif.id} className="flex gap-2.5 text-[11px] items-start">
                      <div className={`p-1.5 rounded-lg shrink-0 ${typeColor} border`}>
                        <Clock className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <p className="text-slate-600 font-bold leading-normal">{notif.title || notif.message || 'Notification'}</p>
                        {notif.message && notif.title && (
                          <p className="text-[9px] text-slate-500 leading-tight mt-0.5 line-clamp-1">{notif.message}</p>
                        )}
                        <p className="text-[9px] text-slate-400 font-medium mt-0.5">{timeAgo}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderUsers = () => {
    if (usersLoading) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft">
          <RefreshCw className="w-8 h-8 text-green-600 animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-600">Loading data</p>
        </div>
      );
    }

    if (usersError) {
      return (
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft text-center px-6">
          <AlertCircle className="w-10 h-10 text-red-500 mb-3" />
          <p className="text-sm font-semibold text-slate-700">{usersError}</p>
          <p className="text-xs text-slate-400 mt-1">Check your Firebase connection and try again.</p>
        </div>
      );
    }

    const userList = users ?? [];
    const roleOf = (u) => String(u?.role || '').toLowerCase();
    const statusOf = (u) => String(u?.status || '').toLowerCase();
    const userCreatedDate = (u) => {
      const raw = u?.createdAt || u?.dateRegistered || u?.updatedAt;
      if (!raw || raw === '-') return null;
      const date = typeof raw?.toDate === 'function' ? raw.toDate() : new Date(raw);
      return Number.isNaN(date.getTime()) ? null : date;
    };
    const isCurrentMonth = (u) => {
      const date = userCreatedDate(u);
      if (!date) return false;
      const now = new Date();
      return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
    };
    const totalUsers = userList.length;
    const activeCount = userList.filter((u) => statusOf(u) === 'active').length;
    const inactiveCount = userList.filter((u) => ['inactive', 'suspended'].includes(statusOf(u))).length;
    const suspendedCount = userList.filter((u) => statusOf(u) === 'suspended').length;
    const newThisMonthCount = userList.filter(isCurrentMonth).length;
    const studentCount = userList.filter((u) => roleOf(u) === 'student').length;
    const counselorCount = userList.filter((u) => roleOf(u) === 'counselor').length;

    const activePct = totalUsers > 0 ? Math.round((activeCount / totalUsers) * 100) : 0;
    const inactivePct = totalUsers > 0 ? Math.round((inactiveCount / totalUsers) * 100) : 0;
    const searchLower = (usersSearchQuery || '').toLowerCase();

    const filtered = userList.filter((u) => {
      const name = (u?.name || '').toLowerCase();
      const email = (u?.email || '').toLowerCase();
      const id = String(u?.id || '').toLowerCase();
      const matchSearch =
        !searchLower ||
        name.includes(searchLower) ||
        email.includes(searchLower) ||
        id.includes(searchLower);
      const matchRole = userRoleFilter === 'All' || roleOf(u) === userRoleFilter.toLowerCase();
      const matchStatus = userStatusFilter === 'All' || statusOf(u) === userStatusFilter.toLowerCase();
      const matchCourse = userCourseFilter === ALL_DEPARTMENTS_OPTION || getDepartmentLabel(u, '') === userCourseFilter;
      const matchYear = userYearFilter === 'All' || u?.yearLevel === userYearFilter;
      const matchStats =
        userStatsFilter === 'all' ||
        (userStatsFilter === 'active' && statusOf(u) === 'active') ||
        (userStatsFilter === 'inactive' && ['inactive', 'suspended'].includes(statusOf(u))) ||
        (userStatsFilter === 'new_this_month' && isCurrentMonth(u)) ||
        (userStatsFilter === 'students' && roleOf(u) === 'student') ||
        (userStatsFilter === 'counselors' && roleOf(u) === 'counselor');
      return matchSearch && matchRole && matchStatus && matchCourse && matchYear && matchStats;
    });

    const pageSize = 8;
    const totalResults = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
    const startIndex = (userCurrentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalResults);
    const paginatedUsers = filtered.slice(startIndex, endIndex);

    const hasActiveFilters =
      usersSearchQuery ||
      userRoleFilter !== 'All' ||
      userStatusFilter !== 'All' ||
      userCourseFilter !== ALL_DEPARTMENTS_OPTION ||
      userYearFilter !== 'All' ||
      userStatsFilter !== 'all';

    const statsFilterLabels = {
      all: 'All Users',
      active: 'Active Users',
      inactive: 'Inactive / Suspended Users',
      new_this_month: 'New This Month',
      students: 'Students',
      counselors: 'Counselors',
    };
    const showingLabel = `Showing: ${statsFilterLabels[userStatsFilter] || 'All Users'} (${totalResults})`;
    const applyUserStatsFilter = (filterKey) => {
      setUserStatsFilter(filterKey);
      setUserCurrentPage(1);
    };

    const userPieData = [
      { name: 'Students', value: studentCount || 0, color: '#16a34a' },
      { name: 'Counselors', value: counselorCount || 0, color: '#a855f7' },
    ];

    const formatJoinedDate = (dateRegistered) => {
      if (!dateRegistered || dateRegistered === '') return '';
      const parts = String(dateRegistered).split(' ');
      return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : dateRegistered;
    };

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {usersFeedbackMessage && (
          <div className="bg-green-600 text-white px-4 py-3 rounded-2xl flex items-center justify-between shadow-lg shadow-green-600/15 animate-in slide-in-from-top-3 duration-300">
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 shrink-0" />
              <span className="text-sm font-semibold">{usersFeedbackMessage}</span>
            </div>
            <button onClick={() => setUsersFeedbackMessage(null)} className="p-1 hover:bg-green-700/50 rounded-lg">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Users Management</h1>
            <p className="text-sm text-slate-400 font-medium mt-0.5">Manage students, counselors, and registered users.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button 
              onClick={() => { setSelectedUser(null); setModalInput({ role: 'Student', status: 'Active', department: '', course: '', yearLevel: '1st Year' }); setActiveModal('add_user'); }}
              className="flex items-center gap-1.5 px-4 py-2.5 bg-[#16A34A] hover:bg-[#15803d] text-white rounded-xl text-xs font-bold transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
            >
              <Plus className="w-4 h-4" />
              <span>Add New User</span>
            </button>
            <button 
              onClick={() => handleExportUsers()}
              className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Export Users</span>
            </button>
            <div className="relative" ref={notificationDropdownRef}>
              <button
                type="button"
                onClick={() => setShowUsersMoreOptions((open) => !open)}
                className="flex items-center gap-1.5 px-3 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-bold transition-colors"
              >
                <span>More Options</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              {showUsersMoreOptions && (
              <div className="absolute right-0 mt-2 w-52 max-w-[calc(100vw-2rem)] bg-white border border-slate-100 rounded-xl shadow-soft-lg py-1.5 z-30">
                <button 
                  onClick={() => { setModalInput({ message: '' }); setActiveModal('announcement'); setShowUsersMoreOptions(false); }}
                  className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Send Announcement
                </button>
                <button 
                  onClick={() => {
                    const lines = [
                      'MindMate User Audit Report',
                      `Generated,${new Date().toLocaleString()}`,
                      `Total Users,${totalUsers}`,
                      `Active Users,${activeCount}`,
                      `Inactive/Suspended,${inactiveCount}`,
                      `Students,${studentCount}`,
                      `Counselors,${counselorCount}`,
                    ];
                    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `mindmate-user-audit-${new Date().toISOString().slice(0, 10)}.csv`;
                    link.click();
                    URL.revokeObjectURL(url);
                    setShowUsersMoreOptions(false);
                    showUsersFeedback("User activity audit report generated!");
                    createNotification({ title: 'Report Generated', message: 'User activity report generated by administrator', type: 'System', priority: 'Low' }).catch(() => {});
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Generate Audit Report
                </button>
              </div>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { key: 'all', title: 'Total Users', value: totalUsers, change: '+12.5%', color: 'bg-green-50 text-green-600 border-green-100', icon: Users },
            { key: 'active', title: 'Active Users', value: activeCount, change: '+10.3%', color: 'bg-emerald-50 text-emerald-600 border-emerald-100', icon: Check },
            { key: 'inactive', title: 'Inactive Users', value: inactiveCount, change: '-3.2%', color: 'bg-red-50 text-red-600 border-red-100', icon: AlertCircle },
            { key: 'new_this_month', title: 'New This Month', value: newThisMonthCount, change: '+15.7%', color: 'bg-blue-50 text-blue-600 border-blue-100', icon: CalendarDays },
            { key: 'students', title: 'Students', value: studentCount, change: '+11.4%', color: 'bg-teal-50 text-teal-600 border-teal-100', icon: BookOpen },
            { key: 'counselors', title: 'Counselors', value: counselorCount, change: '+8.6%', color: 'bg-purple-50 text-purple-600 border-purple-100', icon: UserCog2 },
          ].map((card, i) => {
            const Icon = card.icon;
            const active = userStatsFilter === card.key;
            return (
              <button
                key={i}
                type="button"
                onClick={() => applyUserStatsFilter(card.key)}
                className={`bg-white border rounded-2xl p-4 text-left shadow-soft transition-all duration-300 group cursor-pointer hover:-translate-y-1 hover:shadow-md ${
                  active ? 'border-green-500 shadow-lg shadow-green-600/10 ring-2 ring-green-100' : 'border-slate-100 hover:border-green-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-2.5 rounded-xl ${card.color} group-hover:scale-105 transition-transform duration-300`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-50 text-slate-500`}>
                    {card.change}
                  </span>
                </div>
                <p className="text-2xl font-bold text-slate-800 tracking-tight">{card.value}</p>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1.5 truncate">{card.title}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
          <div className="xl:col-span-3 space-y-6">
            <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-soft flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative col-span-1 sm:col-span-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input 
                    type="text" 
                    placeholder="Search user by name, email, or ID..." 
                    value={usersSearchQuery}
                    onChange={(e) => { setUsersSearchQuery(e.target.value); setUserCurrentPage(1); }}
                    className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-100 focus:border-green-300 rounded-xl outline-none transition-all focus:ring-4 focus:ring-green-100"
                  />
                </div>
                <div>
                  <select 
                    value={userRoleFilter} 
                    onChange={(e) => { setUserRoleFilter(e.target.value); setUserCurrentPage(1); }}
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none transition-all focus:border-green-300 focus:ring-4 focus:ring-green-100 font-semibold text-slate-600"
                  >
                    <option value="All">All Roles</option>
                    <option value="Student">Student</option>
                    <option value="Counselor">Counselor</option>
                    <option value="Admin">Admin</option>
                  </select>
                </div>
                <div>
                  <select 
                    value={userStatusFilter} 
                    onChange={(e) => { setUserStatusFilter(e.target.value); setUserCurrentPage(1); }}
                    className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none transition-all focus:border-green-300 focus:ring-4 focus:ring-green-100 font-semibold text-slate-600"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
                <div>
                  <button 
                    onClick={() => {
                      setUsersSearchQuery('');
                      setUserRoleFilter('All');
                      setUserStatusFilter('All');
                      setUserCourseFilter(ALL_DEPARTMENTS_OPTION);
                      setUserYearFilter('All');
                      setUserStatsFilter('all');
                      setUserCurrentPage(1);
                    }}
                    className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset Filters</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-50 pt-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Department / School</label>
                  <DepartmentSelect
                    includeAll
                    value={userCourseFilter}
                    onChange={(value) => { setUserCourseFilter(value); setUserCurrentPage(1); }}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none font-semibold text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Year Level</label>
                  <select 
                    value={userYearFilter} 
                    onChange={(e) => { setUserYearFilter(e.target.value); setUserCurrentPage(1); }}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none font-semibold text-slate-600"
                  >
                    <option value="All">All Year Levels</option>
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                    <option value="-">- (Counselor/Admin)</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-hidden flex flex-col">
              <div className="p-4 border-b border-slate-50 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-800 uppercase tracking-wider">Registered Users List</h3>
                  <p className="mt-1 text-xs font-bold text-green-700">{showingLabel}</p>
                </div>
                <span className="text-xs bg-green-50 text-green-700 font-bold px-2.5 py-0.5 rounded-full">
                  {totalResults} Users Found
                </span>
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse border-spacing-0">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                      <th className="py-3.5 px-4">Profile</th>
                      <th className="py-3.5 px-4">User ID</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Department / School</th>
                      <th className="py-3.5 px-4">Year</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Date Registered</th>
                      <th className="py-3.5 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-xs">
                    {paginatedUsers.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-10 text-center text-slate-400 font-semibold">
                          {!hasActiveFilters && totalUsers === 0
                            ? 'No registered users yet.'
                            : 'No users found matching your filters.'}
                        </td>
                      </tr>
                    ) : (
                      paginatedUsers.map((user) => (
                        <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <img src={user.avatar} className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-100" />
                              <div>
                                <p className="font-bold text-slate-800 whitespace-nowrap">{user.name}</p>
                                <p className="text-[10px] text-slate-400 font-medium">{user.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-500">{user.id}</td>
                          <td className="py-3 px-4">
                            <span className={`inline-block px-2.5 py-0.5 text-[9px] font-bold rounded-full ${
                              user.role === 'Student' ? 'bg-green-100 text-green-700' :
                              user.role === 'Counselor' ? 'bg-purple-100 text-purple-700' :
                              'bg-blue-100 text-blue-700'
                            }`}>
                              {user.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-600">{getDepartmentLabel(user, '')}</td>
                          <td className="py-3 px-4 font-semibold text-slate-500">{user.yearLevel}</td>
                          <td className="py-3 px-4">
                            <span className={`inline-block px-2.5 py-0.5 text-[9px] font-bold rounded-full ${
                              user.status === 'Active' ? 'bg-green-100 text-green-700 border border-green-200' :
                              user.status === 'Inactive' ? 'bg-red-100 text-red-700 border border-red-200' :
                              'bg-amber-100 text-amber-700 border border-amber-200'
                            }`}>
                              {user.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-400 font-medium">{user.dateRegistered}</td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-1.5">
                              <button 
                                onClick={() => { setSelectedUser(user); setActiveModal('view_user'); }}
                                className="p-1.5 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all"
                                title="View Details"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => { setSelectedUser(user); setModalInput(user); setActiveModal('edit_user'); }}
                                className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                title="Edit Profile"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => handleDeleteUser(user.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                title="Delete Account"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="block md:hidden divide-y divide-slate-50">
                {paginatedUsers.length === 0 ? (
                  <div className="py-10 text-center text-slate-400 font-semibold text-xs">
                    {!hasActiveFilters && totalUsers === 0
                      ? 'No registered users yet.'
                      : 'No users found matching your filters.'}
                  </div>
                ) : (
                  paginatedUsers.map((user) => (
                    <div key={user.id} className="p-4 space-y-3.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img src={user.avatar} className="w-10 h-10 rounded-full object-cover" />
                          <div>
                            <p className="font-bold text-slate-800 text-sm">{user.name}</p>
                            <p className="text-[10px] text-slate-400 font-medium">{user.email}</p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 text-[9px] font-bold rounded-full ${
                          user.role === 'Student' ? 'bg-green-100 text-green-700' :
                          user.role === 'Counselor' ? 'bg-purple-100 text-purple-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {user.role}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-slate-500 bg-slate-50/50 p-2.5 rounded-xl border border-slate-100/50">
                        <div>ID: <span className="text-slate-800">{user.id}</span></div>
                        <div>Status: <span className={user.status === 'Active' ? 'text-green-600' : user.status === 'Inactive' ? 'text-red-500' : 'text-amber-500'}>{user.status}</span></div>
                        <div className="col-span-2">Department: <span className="text-slate-800">{getDepartmentLabel(user, '')}</span></div>
                        {user.yearLevel !== '-' && <div>Year: <span className="text-slate-800">{user.yearLevel}</span></div>}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] text-slate-400 font-medium">Joined {formatJoinedDate(user?.dateRegistered)}</span>
                        <div className="flex gap-2">
                          <button 
                            onClick={() => { setSelectedUser(user); setActiveModal('view_user'); }}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold rounded-lg transition-colors flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                          <button 
                            onClick={() => { setSelectedUser(user); setModalInput(user); setActiveModal('edit_user'); }}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold rounded-lg transition-colors flex items-center gap-1"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button 
                            onClick={() => handleDeleteUser(user.id)}
                            className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-bold rounded-lg transition-colors flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {totalPages > 1 && (
                <div className="p-4 border-t border-slate-50 flex items-center justify-between flex-wrap gap-2 text-xs">
                  <p className="text-slate-400 font-medium">
                    Showing <span className="font-bold text-slate-700">{startIndex + 1}</span> to{' '}
                    <span className="font-bold text-slate-700">{endIndex}</span> of{' '}
                    <span className="font-bold text-slate-700">{totalResults}</span> results
                  </p>
                  <div className="flex items-center gap-1">
                    <button 
                      disabled={userCurrentPage === 1}
                      onClick={() => setUserCurrentPage(userCurrentPage - 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronLeft className="w-4 h-4 text-slate-600" />
                    </button>
                    {Array.from({ length: totalPages }).map((_, index) => {
                      const pageNum = index + 1;
                      return (
                        <button 
                          key={pageNum}
                          onClick={() => setUserCurrentPage(pageNum)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                            userCurrentPage === pageNum 
                              ? 'bg-green-600 text-white shadow-sm' 
                              : 'border border-slate-200 hover:bg-slate-50 text-slate-600'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button 
                      disabled={userCurrentPage === totalPages}
                      onClick={() => setUserCurrentPage(userCurrentPage + 1)}
                      className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <ChevronRight className="w-4 h-4 text-slate-600" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-soft flex flex-col">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider mb-4">Users by Role</h3>
              <div className="h-44 relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={userPieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={65}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {userPieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute text-center">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Total</p>
                  <p className="text-xl font-extrabold text-slate-800">{totalUsers}</p>
                </div>
              </div>
              <div className="mt-2 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span>
                    <span className="font-semibold text-slate-600">Students</span>
                  </div>
                  <span className="font-bold text-slate-800">{studentCount} <span className="text-[10px] text-slate-400 font-medium">({totalUsers > 0 ? Math.round((studentCount / totalUsers) * 100) : 0}%)</span></span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                    <span className="font-semibold text-slate-600">Counselors</span>
                  </div>
                  <span className="font-bold text-slate-800">{counselorCount} <span className="text-[10px] text-slate-400 font-medium">({totalUsers > 0 ? Math.round((counselorCount / totalUsers) * 100) : 0}%)</span></span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider mb-4">Users by Status</h3>
              <div className="space-y-4 text-xs font-semibold text-slate-600">
                <div>
                  <div className="flex justify-between mb-1.5">
                    <span>Active Accounts</span>
                    <span className="font-bold text-slate-800">{activeCount} ({activePct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-green-600 h-full rounded-full transition-all duration-500" style={{ width: `${activePct}%` }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-1.5">
                    <span>Inactive / Suspended</span>
                    <span className="font-bold text-slate-800">{inactiveCount} ({100 - activePct}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full rounded-full transition-all duration-500" style={{ width: `${100 - activePct}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-slate-100 p-5 rounded-2xl shadow-soft">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Recent Registered</h3>
                <button onClick={() => { setUserRoleFilter('All'); setUserStatusFilter('All'); setUsersSearchQuery(''); }} className="text-[10px] text-green-600 font-bold hover:underline">View All</button>
              </div>
              <div className="space-y-3.5">
                {users.slice(0, 4).map((rUser) => (
                  <div key={rUser.id} className="flex items-center justify-between text-xs hover:-translate-x-0.5 transition-transform duration-200">
                    <div className="flex items-center gap-2.5">
                      <img src={rUser.avatar} className="w-8 h-8 rounded-full object-cover" />
                      <div>
                        <p className="font-bold text-slate-800 leading-tight">{rUser.name}</p>
                        <p className="text-[9px] text-slate-400 font-medium mt-0.5">{rUser.role}  {rUser.id}</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-bold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">
                      {formatJoinedDate(rUser?.dateRegistered)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-green-600 to-[#16A34A] p-5 rounded-2xl shadow-soft text-white space-y-4">
              <div>
                <h3 className="font-extrabold text-sm uppercase tracking-wider">Quick Actions Panel</h3>
                <p className="text-[10px] text-green-100 mt-0.5">Manage user database tools</p>
              </div>
              <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
                <button 
                  onClick={() => { setSelectedUser(null); setModalInput({ role: 'Student', status: 'Active', department: '', course: '', yearLevel: '1st Year' }); setActiveModal('add_user'); }}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-colors flex flex-col items-center gap-1.5 text-center border border-white/5"
                >
                  <Plus className="w-5 h-5 text-green-200" />
                  <span>Add User</span>
                </button>
                <button 
                  onClick={() => { setModalInput({ message: '' }); setActiveModal('announcement'); }}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-colors flex flex-col items-center gap-1.5 text-center border border-white/5"
                >
                  <BellRing className="w-5 h-5 text-green-200" />
                  <span>Announce</span>
                </button>
                <button 
                  onClick={() => handleExportUsers()}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-colors flex flex-col items-center gap-1.5 text-center border border-white/5"
                >
                  <FileSpreadsheet className="w-5 h-5 text-green-200" />
                  <span>Export CSV</span>
                </button>
                <button 
                  onClick={() => {
                    showUsersFeedback("Successfully printed database report!");
                    createNotification({ title: 'Report Printed', message: 'Counseling system user list generated & printed', type: 'System', priority: 'Low' }).catch(() => {});
                  }}
                  className="p-2.5 bg-white/10 hover:bg-white/20 rounded-xl transition-colors flex flex-col items-center gap-1.5 text-center border border-white/5"
                >
                  <Printer className="w-5 h-5 text-green-200" />
                  <span>Print list</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderCounselors = () => {
    const totalCounselors = counselors.length;
    const availableCount = counselors.filter(c => c.availability === 'Available').length;
    const busyCount = counselors.filter(c => c.availability === 'Busy' || c.availability === 'In Session').length;
    const offlineCount = counselors.filter(c => c.availability === 'Offline').length;

    // Computed Stats
    const totalSessions = counselors.reduce((acc, curr) => acc + (curr.sessions || 0), 0);
    const ratedCounselors = counselors.filter(c => Number(c.rating) > 0);
    const averageRating = (ratedCounselors.reduce((acc, curr) => acc + (Number(curr.rating) || 0), 0) / (ratedCounselors.length || 1)).toFixed(1);

    const filteredCounselors = counselors.filter(c => {
      const q = counselorsSearchQuery.toLowerCase();
      const availability = c.availability === 'In Session' ? 'Busy' : c.availability;
      const matchesSearch = c.name.toLowerCase().includes(q) ||
                            c.specialty.toLowerCase().includes(q) ||
                            String(c.email || '').toLowerCase().includes(q) ||
                            String(c.id).toLowerCase().includes(q);
      const matchesSpecialty = counselorSpecialtyFilter === 'All' || c.specialty === counselorSpecialtyFilter;
      const matchesAvailability = counselorAvailabilityFilter === 'All' || c.availability === counselorAvailabilityFilter;
      const matchesStats =
        counselorStatsFilter === 'all' ||
        (counselorStatsFilter === 'available' && availability === 'Available') ||
        (counselorStatsFilter === 'busy' && availability === 'Busy') ||
        (counselorStatsFilter === 'offline' && availability === 'Offline');
      return matchesSearch && matchesSpecialty && matchesAvailability && matchesStats;
    });

    const sortedCounselors = [...filteredCounselors].sort((a, b) => {
      if (counselorSortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (counselorSortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (counselorSortBy === 'experience-desc') return b.experience - a.experience;
      if (counselorSortBy === 'sessions-desc') return b.sessions - a.sessions;
      if (counselorSortBy === 'rating-desc') return b.rating - a.rating;
      return 0;
    });

    const applyCounselorCard = (key) => {
      if (key === 'sessions') {
        setCounselorStatsFilter('all');
        setCounselorSortBy('sessions-desc');
        return;
      }
      if (key === 'rating') {
        setCounselorStatsFilter('all');
        setCounselorSortBy('rating-desc');
        return;
      }
      setCounselorStatsFilter(key);
    };

    return (
      <div className="space-y-6 animate-in fade-in duration-300">
        {/* Toast Alert Feedback */}
        {counselorsFeedbackMessage && (
          <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-5 py-3 rounded-2xl shadow-soft-lg flex items-center gap-2.5 text-xs font-bold animate-in fade-in slide-in-from-bottom-5 duration-300">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
            <span>{counselorsFeedbackMessage}</span>
          </div>
        )}

        {/* Page Title Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-800 tracking-tight">Counselors Management</h2>
            <p className="text-xs text-slate-400 font-semibold mt-0.5 uppercase tracking-wider">Manage counselors, schedules, availability, and session shifts</p>
          </div>
          <div className="flex gap-2.5 shrink-0">
            <button 
              onClick={() => { setModalInput({ specialty: 'Clinical Psychologist', availabilitySchedule: emptyAvailabilitySchedule() }); setActiveModal('add_counselor'); }}
              className="px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all hover:shadow-lg hover:shadow-green-600/10 flex items-center gap-2 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Register Counselor</span>
            </button>
          </div>
        </div>

        {/* KPI Counselor Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { key: 'all', title: 'Total Staff', value: totalCounselors, change: 'All counselors', color: 'bg-green-50 text-green-600 border-green-100', icon: Users },
            { key: 'available', title: 'Available Today', value: availableCount, change: 'Ready for sessions', color: 'bg-emerald-50 text-emerald-600 border-emerald-100', icon: CheckCircle2 },
            { key: 'busy', title: 'Currently Busy', value: busyCount, change: 'In active sessions', color: 'bg-amber-50 text-amber-600 border-amber-100', icon: Clock },
            { key: 'offline', title: 'Offline Status', value: offlineCount, change: 'Not on duty', color: 'bg-slate-50 text-slate-500 border-slate-100', icon: AlertCircle },
            { key: 'sessions', title: 'Total Sessions', value: totalSessions, change: 'Sort by sessions', color: 'bg-teal-50 text-teal-600 border-teal-100', icon: Calendar },
            { title: 'Average Rating', value: averageRating + ' ', change: 'Student feedback', color: 'bg-purple-50 text-purple-600 border-purple-100', icon: TrendingUp },
          ].map((card, i) => {
            const IconComponent = card.icon;
            const cardKey = card.key || 'rating';
            const active = counselorStatsFilter === cardKey || (cardKey === 'sessions' && counselorSortBy === 'sessions-desc') || (cardKey === 'rating' && counselorSortBy === 'rating-desc');
            return (
              <button
                key={i}
                type="button"
                onClick={() => applyCounselorCard(cardKey)}
                className={`bg-white border rounded-2xl p-4 text-left shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-1 group cursor-pointer ${
                  active ? 'border-green-500 ring-2 ring-green-100 shadow-lg shadow-green-600/10' : 'border-slate-100 hover:border-green-200'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className={`p-2.5 rounded-xl ${card.color} group-hover:scale-105 transition-transform duration-300`}>
                    <IconComponent className="w-4.5 h-4.5" />
                  </div>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full bg-slate-50 text-slate-400`}>
                    STATS
                  </span>
                </div>
                <p className="text-2xl font-bold text-slate-800 tracking-tight">{card.value}</p>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mt-1.5 truncate">{card.title}</p>
                <p className="text-[9px] text-slate-400 mt-0.5 font-medium">{card.change}</p>
              </button>
            );
          })}
        </div>

        {/* Filters and Search toolbar */}
        <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-soft flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="relative col-span-1 sm:col-span-2">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search counselor by name, specialty, or ID..." 
                value={counselorsSearchQuery}
                onChange={(e) => setCounselorsSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 focus:bg-white border border-slate-100 focus:border-green-300 rounded-xl outline-none transition-all focus:ring-4 focus:ring-green-100 font-medium"
              />
            </div>
            <div>
              <select 
                value={counselorSpecialtyFilter} 
                onChange={(e) => setCounselorSpecialtyFilter(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none transition-all focus:border-green-300 focus:ring-4 focus:ring-green-100 font-semibold text-slate-600 cursor-pointer"
              >
                <option value="All">All Specialties</option>
                <option value="Clinical Psychologist">Clinical Psychologist</option>
                <option value="Guidance Counselor">Guidance Counselor</option>
                <option value="Therapist">Therapist</option>
                <option value="Academic Counselor">Academic Counselor</option>
                <option value="Stress Management Specialist">Stress Management Specialist</option>
              </select>
            </div>
            <div>
              <select 
                value={counselorAvailabilityFilter} 
                onChange={(e) => setCounselorAvailabilityFilter(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl outline-none transition-all focus:border-green-300 focus:ring-4 focus:ring-green-100 font-semibold text-slate-600 cursor-pointer"
              >
                <option value="All">All Availability</option>
                <option value="Available">Available</option>
                <option value="In Session">In Session</option>
                <option value="Busy">Busy</option>
                <option value="Offline">Offline</option>
              </select>
            </div>
            <div>
              <button 
                onClick={() => {
                  setCounselorsSearchQuery('');
                  setCounselorSpecialtyFilter('All');
                  setCounselorAvailabilityFilter('All');
                  setCounselorStatsFilter('all');
                  setCounselorSortBy('name-asc');
                }}
                className="w-full py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between pt-3 border-t border-slate-50 gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 uppercase">Sort Order:</span>
              <div className="flex gap-1.5 flex-wrap">
                {[
                  { value: 'name-asc', label: 'Name (A-Z)' },
                  { value: 'experience-desc', label: 'Experience' },
                  { value: 'sessions-desc', label: 'Sessions Completed' },
                  { value: 'rating-desc', label: 'Student Rating' },
                ].map(sortOpt => (
                  <button 
                    key={sortOpt.value}
                    onClick={() => setCounselorSortBy(sortOpt.value)}
                    className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      counselorSortBy === sortOpt.value 
                        ? 'bg-green-50 text-green-700 border border-green-200/50' 
                        : 'border border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    {sortOpt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={() => handleExportCounselors()}
                className="px-3.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 rounded-xl text-[10px] font-bold transition-all flex items-center gap-1.5 shadow-sm"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </div>

        {/* Counselors Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-6">
          {sortedCounselors.length === 0 ? (
            <div className="col-span-full py-16 bg-white border border-slate-100 rounded-3xl shadow-soft text-center p-8 flex flex-col items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mb-3.5">
                <Users className="w-6 h-6" />
              </div>
              <h4 className="text-slate-800 font-extrabold text-sm">No Counselors Found</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-xs font-medium">No professional staff profiles match your active search terms or availability status filters.</p>
            </div>
          ) : (
            sortedCounselors.map((counselor) => {
              const availabilityColors = {
                Available: 'bg-green-50 text-green-700 border-green-200',
                'In Session': 'bg-blue-50 text-blue-700 border-blue-200',
                Busy: 'bg-amber-50 text-amber-700 border-amber-200',
                Offline: 'bg-slate-100 text-slate-500 border-slate-200'
              };

              return (
                <div key={counselor.id} className="bg-white border border-slate-100 rounded-3xl shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-1 flex flex-col overflow-hidden group">
                  {/* Top Status Header */}
                  <div className="p-5 pb-0 flex flex-col sm:flex-row gap-2 justify-between items-start">
                    <span className={`px-2.5 py-1 text-[9px] font-bold rounded-full border ${availabilityColors[counselor.availability] || 'bg-slate-50 text-slate-500 border-slate-200'}`}>
                      {counselor.availability}
                    </span>
                    <div className="hidden">
                      <span></span>
                      <span>{counselor.rating}</span>
                    </div>
                    <select
                      value={counselor.availability || 'Offline'}
                      onChange={(e) => handleSetCounselorAvailability(counselor.id, e.target.value)}
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-xl text-[10px] font-bold text-slate-600 outline-none focus:border-green-300 focus:ring-2 focus:ring-green-100 cursor-pointer max-w-full"
                      title="Change Status"
                    >
                      <option value="Available">Change Status: Available</option>
                      <option value="Busy">Change Status: Busy</option>
                      <option value="In Session">Change Status: In Session</option>
                      <option value="Offline">Change Status: Offline</option>
                    </select>
                  </div>

                  {/* Avatar and Info */}
                  <div className="p-5 flex-1 flex flex-col items-center text-center space-y-3.5">
                    <div>
                      <img 
                        src={counselor.avatar} 
                        alt={counselor.name} 
                        className="w-18 h-18 rounded-full object-cover border-4 border-slate-50 shadow-sm group-hover:scale-102 transition-transform duration-300"
                      />
                      <span className={`hidden ${
                        counselor.availability === 'Available' ? 'bg-green-500' :
                        counselor.availability === 'In Session' ? 'bg-purple-500' :
                        counselor.availability === 'Busy' ? 'bg-amber-500' : 'bg-slate-400'
                      }`}></span>
                    </div>
                    <div>
                      <h4 className="font-extrabold text-slate-800 text-sm leading-snug group-hover:text-green-600 transition-colors">{counselor.name}</h4>
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">{counselor.specialty}</p>
                      <p className="text-[10px] text-slate-500 font-semibold mt-1 truncate max-w-[220px]">{counselor.email || 'No email listed'}</p>
                      <p className="text-[10px] text-green-700 font-bold mt-0.5 truncate max-w-[220px]">{getDepartmentLabel(counselor, 'Guidance & Counseling')}</p>
                    </div>

                    <p className="text-[11px] text-slate-500 font-semibold leading-relaxed line-clamp-2 max-w-[200px]">
                      "{counselor.bio}"
                    </p>

                    <div className="w-full grid grid-cols-2 gap-2 bg-slate-50/50 p-2.5 rounded-2xl border border-slate-100/50 text-[10px] font-bold text-slate-500">
                      <div className="text-center border-r border-slate-100">
                        <p className="text-[13px] font-black text-slate-800">{counselor.experience} Yrs</p>
                        <p className="text-[8px] text-slate-400 uppercase font-bold mt-0.5">Experience</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[13px] font-black text-slate-800">{counselor.sessions}</p>
                        <p className="text-[8px] text-slate-400 uppercase font-bold mt-0.5">Sessions</p>
                      </div>
                    </div>
                    <div className="w-full grid grid-cols-2 gap-2 text-[10px] font-bold">
                      <div className="rounded-xl bg-green-50 border border-green-100 px-2 py-2 text-green-700">
                        <p className="text-[12px] font-black">{counselor.completedSessions || 0}</p>
                        <p className="text-[8px] uppercase">Completed</p>
                      </div>
                      <div className="rounded-xl bg-blue-50 border border-blue-100 px-2 py-2 text-blue-700">
                        <p className="text-[12px] font-black truncate">{counselor.nextAppointment || 'No schedule'}</p>
                        <p className="text-[8px] uppercase">Next Appt</p>
                      </div>
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="p-4 bg-slate-50/50 border-t border-slate-100 grid grid-cols-3 gap-2">
                    <button 
                      onClick={() => { setSelectedCounselor(counselor); setActiveModal('view_counselor_profile'); }}
                      className="px-2.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[10px] font-bold rounded-xl transition-all flex items-center justify-center gap-1 active:scale-95 shadow-sm cursor-pointer"
                      title="View Profile Details"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-400" />
                      <span>Profile</span>
                    </button>
                    <button 
                      onClick={() => { setSelectedCounselor(counselor); setModalInput({ ...counselor, availabilitySchedule: normalizeAvailabilityScheduleInput(counselor.availabilitySchedule) }); setActiveModal('manage_schedule'); }}
                      className="px-2.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[10px] font-bold rounded-xl transition-all flex items-center justify-center gap-1 active:scale-95 shadow-sm cursor-pointer"
                      title="Manage Shift Hours"
                    >
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>Shifts</span>
                    </button>
                    <button 
                      onClick={() => handleDeleteCounselor(counselor.id)}
                      className="px-2.5 py-2 bg-red-50 hover:bg-red-100 text-red-600 text-[10px] font-bold rounded-xl transition-all flex items-center justify-center gap-1 active:scale-95 border border-transparent hover:border-red-200/50 cursor-pointer"
                      title="Delete Counselor Profile"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4fbf7]">

      {/* ========================================================================= */}
      {/* 1. SIDEBAR (Fixed and responsive drawer) */}
      {/* ========================================================================= */}
      <aside className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0a4224] text-white flex flex-col justify-between transition-transform duration-300 ease-in-out transform lg:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:static lg:h-full`}>
        <div>
          {/* Logo Section */}
          <div className="flex items-center gap-3 px-6 py-5 border-b border-green-900/50">
            <MindMateLogo size={40} rounded="xl" className="shadow-md shadow-green-950/20" />
            <div>
              <h1 className="font-bold text-lg leading-tight tracking-wide text-white">MindMate</h1>
              <p className="text-xs text-green-300/80 tracking-wider uppercase font-semibold">Admin Panel</p>
            </div>
            <button 
              onClick={() => setIsSidebarOpen(false)}
              className="lg:hidden ml-auto p-1.5 rounded-lg bg-green-900/30 hover:bg-green-900/60 transition-colors"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>

          {/* Sidebar Menu Items */}
          <div className="px-3 py-4 space-y-7 overflow-y-auto max-h-[calc(100vh-210px)]">
            {/* Core Item */}
            <div>
              <ul className="space-y-1">
                {menuItems.filter(item => item.section === 'core').map(item => (
                  <li key={item.name}>
                    <button
                      onClick={() => navigateToTab(item.name)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 sidebar-glow-item ${activeTab === item.name ? 'bg-green-600 text-white shadow-lg shadow-green-950/30 active' : 'text-green-100 hover:bg-green-900/40 hover:text-white'}`}
                    >
                      <item.icon className="w-5 h-5 shrink-0" />
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Management Section */}
            <div>
              <p className="px-4 text-xs font-semibold text-green-300/60 uppercase tracking-widest mb-2">Management</p>
              <ul className="space-y-1">
                {menuItems.filter(item => item.section === 'management').map(item => (
                  <li key={item.name}>
                    <button
                      onClick={() => navigateToTab(item.name)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 sidebar-glow-item ${activeTab === item.name ? 'bg-green-600 text-white shadow-lg shadow-green-950/30 active' : 'text-green-100 hover:bg-green-900/40 hover:text-white'}`}
                    >
                      <item.icon className="w-5 h-5 shrink-0" />
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Wellness & Monitoring Section */}
            <div>
              <p className="px-4 text-xs font-semibold text-green-300/60 uppercase tracking-widest mb-2">Wellness & Monitoring</p>
              <ul className="space-y-1">
                {wellnessItems.map(item => (
                  <li key={item.name}>
                    <button
                      onClick={() => navigateToTab(item.name)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 sidebar-glow-item ${activeTab === item.name ? 'bg-green-600 text-white shadow-lg shadow-green-950/30 active' : 'text-green-100 hover:bg-green-900/40 hover:text-white'}`}
                    >
                      <item.icon className="w-5 h-5 shrink-0" />
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* System Section */}
            <div>
              <p className="px-4 text-xs font-semibold text-green-300/60 uppercase tracking-widest mb-2">System</p>
              <ul className="space-y-1">
                {systemItems.map(item => (
                  <li key={item.name}>
                    <button
                      onClick={() => navigateToTab(item.name)}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 sidebar-glow-item ${activeTab === item.name ? 'bg-green-600 text-white shadow-lg shadow-green-950/30 active' : 'text-green-100 hover:bg-green-900/40 hover:text-white'}`}
                    >
                      <item.icon className="w-5 h-5 shrink-0" />
                      <span>{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Admin Profile & Logout at Bottom */}
        <div className="p-4 border-t border-green-900/50 space-y-3 bg-green-950/35">
          {/* Profile Card */}
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-green-900/20 border border-green-800/30">
            <img 
              src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face" 
              alt="Admin avatar" 
              className="w-10 h-10 rounded-lg object-cover ring-2 ring-green-500/40"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">Admin User</p>
              <p className="text-xs text-green-300/80 truncate">Super Admin</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                <span className="text-[10px] text-green-300/70 font-medium">Online</span>
              </div>
            </div>
          </div>

          {/* Logout Button */}
          <button
            type="button"
            onClick={handleSidebarLogout}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-green-200 hover:text-white hover:bg-green-900/50 transition-colors text-sm font-medium"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Overlay for mobile sidebar */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-sm lg:hidden"
        ></div>
      )}

      {/* ========================================================================= */}
      {/* MAIN CONTAINER */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* ========================================================================= */}
        {/* 2. TOP NAVBAR */}
        {/* ========================================================================= */}
        <header className="bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between shrink-0 shadow-sm relative z-20">
          <div className="flex items-center gap-4">
            {/* Hamburger for mobile */}
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100 lg:hidden transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                Welcome back, Admin! 
              </h2>
              <p className="text-xs text-slate-400 font-medium hidden md:block">Here's what's happening with MindMate today.</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Search Bar */}
            <div className="relative max-w-xs hidden md:block">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search anything..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 pl-9 pr-4 py-2 text-sm bg-slate-50 hover:bg-slate-100/60 focus:bg-white border border-slate-100 focus:border-green-300 rounded-xl outline-none transition-all focus:ring-4 focus:ring-green-100"
              />
            </div>

            {/* Notification Bell */}
            <div className="relative">
              <button 
                onClick={() => { setShowNotificationDropdown(!showNotificationDropdown); setShowProfileDropdown(false); }}
                className="p-2 rounded-xl bg-slate-50 border border-slate-100 text-slate-600 hover:bg-slate-100 transition-colors relative focus:outline-none focus:ring-4 focus:ring-green-100"
                aria-label={`Notifications${unreadNotificationCount ? `, ${unreadNotificationCount} unread` : ''}`}
              >
                <Bell className="w-5 h-5" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                    {unreadNotificationBadge}
                  </span>
                )}
              </button>

              {/* Notification Dropdown Menu */}
              {showNotificationDropdown && (
                <div className="fixed inset-x-3 top-20 sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 w-auto sm:w-80 bg-white border border-slate-100 rounded-2xl shadow-soft-lg py-2 z-50 animate-in fade-in slide-in-from-top-3 duration-200 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2 border-b border-slate-50 mb-2">
                    <div>
                      <p className="font-semibold text-sm text-slate-800">Notifications</p>
                      <p className="text-[10px] text-slate-400">
                        {unreadNotificationCount ? `${unreadNotificationCount} unread` : 'All caught up'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={unreadNotificationCount === 0}
                      onClick={handleMarkHeaderNotificationsRead}
                      className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:text-slate-300 disabled:cursor-not-allowed"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-[min(70vh,22rem)] overflow-y-auto px-2 space-y-1">
                    {notifications.length === 0 ? (
                      <div className="px-3 py-8 text-center">
                        <p className="text-xs font-semibold text-slate-500">No notifications yet.</p>
                      </div>
                    ) : notifications.map((notif) => (
                      <div key={notif.path || notif.id} className="flex gap-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer">
                        <div className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center ${notif.color}`}>
                          <Bell className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs text-slate-600 font-medium leading-relaxed">{notif.text || notif.title}</p>
                            {(notif.status === 'Unread' || notif.read === false) && (
                              <span className="mt-1 w-2 h-2 bg-green-500 rounded-full shrink-0" />
                            )}
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">{notif.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <AdminProfileDropdown
              onNavigate={(tab) => setActiveTab(tab)}
              onLogoutComplete={() => navigate('/login', { replace: true })}
            />
          </div>
        </header>

        {/* ========================================================================= */}
        {/* 3. MAIN DASHBOARD CONTENT */}
        {/* ========================================================================= */}
        <main className="flex-1 overflow-y-auto px-6 py-6 space-y-6">

          {dashboardDataError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl text-sm font-semibold">
              {dashboardDataError} Live Firebase data may be unavailable.
            </div>
          )}
          
          {/* State Display Switch */}
          {activeTab === 'Student Wellness Monitoring' ? (
            <StudentWellnessMonitoringPage />
          ) : activeTab === 'Teacher Referrals' ? (
            <TeacherReferralsPage />
          ) : activeTab === 'NLP Alerts' ? (
            <NLPAlertsPage />
          ) : activeTab === 'Self-Assessments' ? (
            <SelfAssessmentsPage
              onOpenCaseProfile={(studentId) => {
                setFocusCaseStudentId(studentId);
                setFocusCaseStudent(null);
                setActiveTab('Student Case Profiles');
                navigate(`/student-case-profiles/${encodeURIComponent(studentId)}`);
              }}
              onBookAppointment={(assessment) => openAppointmentModalFromSource('self_assessment', assessment)}
              onViewMoodLogs={() => setActiveTab('Mood Insights')}
            />
          ) : activeTab === 'Student Case Profiles' ? (
            <StudentCaseProfilesPage
              focusStudentId={focusCaseStudentId || routeCaseStudentId}
              focusStudent={focusCaseStudent}
              onFocusConsumed={() => setFocusCaseStudentId(null)}
              onMessageStudent={(profile) => {
                const targetId = profile?.studentId || profile?.id;
                if (targetId) setFocusChatStudentId(targetId);
                setActiveTab('Student Chat');
                navigate('/student-chat');
              }}
              onCreateAppointment={(profile) => openAppointmentModalFromSource('manual', {
                id: profile?.studentId || profile?.id,
                studentId: profile?.studentId || profile?.id,
                studentNumber: profile?.studentNumber,
                studentName: profile?.studentName,
                studentEmail: profile?.email,
                email: profile?.email,
                department: getDepartmentLabel(profile, profile?.department || profile?.course),
                reason: 'Student Case Profile follow-up',
              })}
            />
          ) : activeTab === 'Automatic Risk Scoring' ? (
            <AutomaticRiskScoringPage />
          ) : activeTab === 'Counselor Notes' ? (
            <CounselorNotesPage />
          ) : activeTab === 'Mental Health Analytics' ? (
            <MentalHealthAnalyticsPage />
          ) : activeTab === 'Appointments' ? (
            renderAppointments()
          ) : activeTab === 'Student Chat' ? (
            <StudentChatPage
              focusStudentId={focusChatStudentId}
              onOpenCaseProfile={(studentId, student) => {
                setFocusCaseStudentId(studentId);
                setFocusCaseStudent(student || null);
                setActiveTab('Student Case Profiles');
                navigate(`/student-case-profiles/${encodeURIComponent(studentId)}`);
              }}
              onBookAppointment={(student) => openAppointmentModalFromSource('manual', {
                id: student?.id,
                studentId: student?.id,
                studentNumber: student?.studentNumber,
                studentName: student?.name,
                studentEmail: student?.email,
                email: student?.email,
                department: student?.department,
                reason: 'Student Chat / Sage Inbox follow-up',
              })}
            />
          ) : activeTab === 'MindSpace Management' ? (
            <MindSpaceManagementPage
              onCreateAnnouncement={() => navigateToTab('Notifications')}
              onViewNLPAlerts={() => navigateToTab('NLP Alerts')}
              onCreateNLPAlert={() => navigateToTab('NLP Alerts')}
            />
          ) : activeTab === 'Users' ? (
            renderUsers()
          ) : activeTab === 'Counselors' ? (
            renderCounselors()
          ) : activeTab === 'Journal Entries' ? (
            <JournalEntriesPage
              onOpenCaseProfile={(studentId) => {
                setFocusCaseStudentId(studentId);
                setFocusCaseStudent(null);
                setActiveTab('Student Case Profiles');
                navigate(`/student-case-profiles/${encodeURIComponent(studentId)}`);
              }}
            />
          ) : activeTab === 'Sage Content Library' ? (
            <VideoLibraryPage />
          ) : activeTab === 'Mood Insights' ? (
            <MoodInsightsPage />
          ) : activeTab === 'Notifications' ? (
            <NotificationsPage />
          ) : activeTab === 'Reports & Analytics' ? (
            <ReportsAnalyticsPage />
          ) : activeTab === 'Settings' ? (
            <SettingsPage />
          ) : activeTab === 'Activity Logs' ? (
            <ActivityLogsPage />
          ) : activeTab === 'Admins & Counselors' ? (
            <AdminsCounselorsPage
              counselors={counselors}
              appointments={appointments}
              users={users}
            />
          ) : activeTab !== 'Dashboard' ? (
            <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl shadow-soft text-center p-8">
              <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center text-green-600 mb-4 animate-bounce">
                <CalendarDays className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-800">{activeTab} Page Under Construction</h3>
              <p className="text-sm text-slate-400 mt-2 max-w-sm">This page is scheduled for development next. Currently, only the Dashboard screen is available as requested.</p>
              <button 
                onClick={() => setActiveTab('Dashboard')}
                className="mt-6 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg hover:shadow-green-600/20"
              >
                Go back to Dashboard
              </button>
            </div>
          ) : (
            <>
              {/* Stat Cards Grid */}
              <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                {stats.map((stat, i) => {
                  const StatIcon = stat.icon;
                  return (
                  <div key={i} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft hover:shadow-md transition-all duration-300 hover:-translate-y-1 group">
                    <div className="flex items-center justify-between mb-2">
                      <div className={`p-2.5 rounded-xl ${stat.color} group-hover:scale-105 transition-transform duration-300`}>
                        {StatIcon ? <StatIcon className="w-5 h-5" /> : null}
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${stat.isPositive ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                        {stat.trend}
                      </span>
                    </div>
                    <p className="text-2xl font-bold text-slate-800 tracking-tight">{stat.value}</p>
                    <p className="text-slate-400 text-[10px] font-semibold uppercase tracking-wider mt-1">{stat.title}</p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">{stat.time}</p>
                  </div>
                  );
                })}
              </section>

              {/* Main Grid: Row 1 */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Upcoming Appointments Table */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft flex flex-col overflow-hidden lg:col-span-1 xl:col-span-1">
                  <div className="p-5 border-b border-slate-50 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800">Upcoming Appointments</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Scheduled sessions for today</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Appointments')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      View All
                    </button>
                  </div>
                  <div className="flex-1 overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                          <th className="py-3 px-4">Time</th>
                          <th className="py-3 px-4">User</th>
                          <th className="py-3 px-4">Type</th>
                          <th className="py-3 px-4">Counselor</th>
                          <th className="py-3 px-4 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50 text-xs">
                        {appointmentsLoading ? (
                          <tr>
                            <td colSpan="5" className="py-8 text-center text-slate-400 font-medium text-xs">
                              Loading upcoming appointments...
                            </td>
                          </tr>
                        ) : appointmentsError ? (
                          <tr>
                            <td colSpan="5" className="py-8 text-center text-red-500 font-semibold text-xs">
                              {appointmentsError}
                            </td>
                          </tr>
                        ) : activeDashboardAppointments.length === 0 ? (
                          <tr>
                            <td colSpan="5" className="py-8 text-center text-slate-400 font-medium text-xs">
                              No upcoming appointments.
                            </td>
                          </tr>
                        ) : (
                        activeDashboardAppointments.map((appt) => (
                          <tr key={appt?.id} className="hover:bg-slate-50/50 transition-colors">
                            <td className="py-3.5 px-4 font-semibold text-slate-600 whitespace-nowrap">{formatDashboardTime(appt)}</td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <img src={apptStudentAvatar(appt)} alt={apptStudentName(appt)} className="w-7 h-7 rounded-full object-cover" />
                                <span className="font-bold text-slate-800 whitespace-nowrap">{apptStudentName(appt)}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-slate-500 font-medium">{apptTypeLabel(appt)}</td>
                            <td className="py-3.5 px-4 text-slate-500 font-medium whitespace-nowrap">{apptCounselorLabel(appt)}</td>
                            <td className="py-3.5 px-4 text-center whitespace-nowrap">
                              <span className={`inline-block px-2.5 py-0.5 text-[10px] font-bold rounded-full border ${getStatusBadge(appt?.status)}`}>
                                {appt?.status || ''}
                              </span>
                            </td>
                          </tr>
                        )))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mood Insights (Recharts Donut) */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft flex flex-col p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Mood Insights</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Student mood logs this week</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Mood Insights')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      View Report
                    </button>
                  </div>
                  {moodLogsLoading ? (
                    <div className="flex-1 flex items-center justify-center py-12 text-xs font-semibold text-slate-400">
                      Loading mood insights...
                    </div>
                  ) : moodLogsError ? (
                    <div className="flex-1 flex items-center justify-center py-12 text-xs font-semibold text-red-500 text-center">
                      {moodLogsError}
                    </div>
                  ) : moodLogTotal === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
                      <Smile className="w-9 h-9 text-slate-200 mb-2" />
                      <p className="text-xs text-slate-400 font-semibold">No mood logs yet.</p>
                      <p className="text-[10px] text-slate-300 mt-0.5">Mood distribution appears when students submit logs.</p>
                    </div>
                  ) : (
                  <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-6 py-4">
                    {/* Recharts Pie */}
                    <div className="relative w-44 h-44 flex items-center justify-center shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={moodInsightsData}
                            cx="50%"
                            cy="50%"
                            innerRadius={55}
                            outerRadius={75}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {moodInsightsData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute text-center">
                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Total</p>
                        <p className="text-2xl font-extrabold text-slate-800">{moodLogTotal}</p>
                      </div>
                    </div>

                    {/* Custom Legend */}
                    <div className="flex-1 space-y-2.5 w-full">
                      {moodInsightsData.map((item, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></span>
                            <span className="font-semibold text-slate-600">{item.name}</span>
                          </div>
                          <div className="font-bold text-slate-800">
                            {item.value}% <span className="text-[10px] text-slate-400 font-medium">({item.count})</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  )}
                </div>

                {/* Recent Journal Entries List */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft flex flex-col overflow-hidden">
                  <div className="p-5 border-b border-slate-50 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800">Recent Journal Entries</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Anonymized thoughts shared</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Journal Entries')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      View All
                    </button>
                  </div>
                  <div className="flex-1 divide-y divide-slate-50 overflow-y-auto max-h-[300px]">
                    {journalEntriesLoading ? (
                      <div className="py-10 text-center text-xs font-semibold text-slate-400">
                        Loading journal entries...
                      </div>
                    ) : journalEntriesError ? (
                      <div className="py-10 text-center text-xs font-semibold text-red-500">
                        {journalEntriesError}
                      </div>
                    ) : latestDashboardJournals.length === 0 ? (
                      <div className="py-10 px-6 text-center">
                        <BookOpen className="w-9 h-9 text-slate-200 mx-auto mb-2" />
                        <p className="text-xs text-slate-400 font-semibold">No journal entries yet.</p>
                        <p className="text-[10px] text-slate-300 mt-0.5">Recent entries will appear here as students write.</p>
                      </div>
                    ) : latestDashboardJournals.map((entry) => (
                      <div key={entry.id} className="p-4 hover:bg-slate-50/50 transition-colors flex gap-3">
                        <img src={entry.avatar} alt={entry.user} className="w-8 h-8 rounded-full object-cover shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-bold text-xs text-slate-800">{entry.user}</span>
                            <span className="text-[10px] text-slate-400 font-medium">{entry.date}</span>
                          </div>
                          <p className="text-xs text-slate-500 italic leading-relaxed">"{entry.content}"</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Main Grid: Row 2 */}
              <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Users Overview Section */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Users Overview</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Active Student Population</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Users')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      View All
                    </button>
                  </div>
                  <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[280px] pr-1">
                    {usersOverview.map((user) => (
                      <div key={user.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <img src={user.avatar} alt={user.name} className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-100" />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{user.name}</p>
                    <p className="text-[10px] text-slate-400 font-medium">{getDepartmentLabel(user, '')}</p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full ${user.status === 'Active' ? 'bg-green-50 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
                          {user.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Counselors Section */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Counselors</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Specialized advisors active</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Counselors')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      Manage
                    </button>
                  </div>
                  <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[280px] pr-1">
                    {counselors.map((counselor) => (
                      <div key={counselor.id} className="flex items-center justify-between p-2 rounded-xl hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-3">
                          <img src={counselor.avatar} alt={counselor.name} className="w-9 h-9 rounded-full object-cover ring-2 ring-slate-100" />
                          <div>
                            <p className="text-xs font-bold text-slate-800">{counselor.name}</p>
                            <p className="text-[10px] text-slate-400 font-medium">{counselor.specialty}</p>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 text-[10px] font-bold bg-green-50 text-green-700 rounded-full">
                          {counselor.sessions} Sessions
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sage Content Library Section */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Sage Content Library</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Resources for anxiety & focus</p>
                    </div>
                    <button
                      onClick={() => openDashboardTab('Sage Content Library')}
                      className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors"
                    >
                      View All
                    </button>
                  </div>
                  <div className="space-y-3 flex-1 overflow-y-auto max-h-[280px] pr-1">
                    {videos.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center">
                        <Video className="w-8 h-8 text-slate-200 mb-2" />
                        <p className="text-xs text-slate-400 font-medium">No videos added yet.</p>
                        <p className="text-[10px] text-slate-300 mt-0.5">Add content in the Sage Content Library.</p>
                      </div>
                    ) : videos.map((vid) => (
                      <div key={vid.id} className="flex gap-3 p-1.5 rounded-xl hover:bg-slate-50 transition-colors">
                        <div className="relative w-16 h-10 rounded-lg overflow-hidden bg-slate-200 shrink-0">
                          <img src={vid.thumbnail} alt={vid.title} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/10 flex items-center justify-center">
                            <Play className="w-3.5 h-3.5 text-white fill-current drop-shadow" />
                          </div>
                          <span className="absolute bottom-0.5 right-0.5 bg-black/60 text-white text-[8px] px-1 rounded font-bold">
                            {vid.duration}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 flex flex-col justify-center">
                          <p className="text-xs font-bold text-slate-800 leading-tight truncate">{vid.title}</p>
                          <p className="text-[10px] text-slate-400 font-medium mt-0.5">{vid.source}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Actions Panel */}
                <div className="space-y-4 flex flex-col justify-between">
                  {/* Quick Actions Panel */}
                  <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft space-y-3">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Quick Actions</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        onClick={() => { setActiveModal('video'); setModalInput({}); }}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-100 hover:border-green-200 bg-slate-50 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Video</span>
                      </button>
                      <button 
                        onClick={() => { setActiveModal('counselor'); setModalInput({}); }}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-100 hover:border-green-200 bg-slate-50 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Counselor</span>
                      </button>
                      <button 
                        onClick={() => { setActiveModal('notification'); setModalInput({}); }}
                        className="flex items-center justify-center gap-1.5 py-2 px-3 border border-slate-100 hover:border-green-200 bg-slate-50 hover:bg-green-50 text-slate-700 hover:text-green-700 rounded-xl text-xs font-bold transition-all duration-200"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Notif</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Main Grid: Row 3 */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Recent Notifications List Card */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Recent Notifications</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Admin and system logs</p>
                    </div>
                    <button className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors">
                      View All
                    </button>
                  </div>
                  <div className="space-y-3.5 flex-1 overflow-y-auto max-h-[300px]">
                    {notifications.map((notif) => (
                      <div key={notif.id} className="flex gap-3 items-start p-2.5 rounded-xl hover:bg-slate-50 transition-colors">
                        <div className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${notif.color}`}>
                          <Bell className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-700 font-semibold leading-relaxed">{notif.text}</p>
                          <p className="text-[10px] text-slate-400 mt-1">{notif.time}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Appointments Overview Line Chart */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col lg:col-span-1">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Appointments Overview</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Monthly appointment volume trends</p>
                    </div>
                    <div className="flex items-center gap-1 bg-green-50 px-2 py-1 rounded-lg text-green-700 text-[10px] font-bold">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>+14.2%</span>
                    </div>
                  </div>
                  <div className="flex-1 w-full min-h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={appointmentOverviewData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorAppointments" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }} />
                        <YAxis tickLine={false} axisLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 500 }} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #f1f5f9', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.05)' }} 
                          labelStyle={{ fontWeight: 'bold', fontSize: 11, color: '#334155' }}
                          itemStyle={{ fontSize: 11, color: '#16a34a', fontWeight: 600 }}
                        />
                        <Area type="monotone" dataKey="appointments" stroke="#16a34a" strokeWidth={2} fillOpacity={1} fill="url(#colorAppointments)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Appointments by Type Donut Chart */}
                <div className="bg-white border border-slate-100 rounded-2xl shadow-soft p-5 flex flex-col lg:col-span-1">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-slate-800">Appointments by Type</h3>
                      <p className="text-xs text-slate-400 mt-0.5">Breakdown of support format</p>
                    </div>
                    <button className="px-3 py-1.5 border border-green-200 text-green-600 hover:bg-green-50 rounded-xl text-xs font-semibold transition-colors">
                      View Report
                    </button>
                  </div>
                  <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-6 py-2">
                    {/* Donut Chart */}
                    <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={appointmentTypeData}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={62}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {appointmentTypeData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="absolute text-center">
                        <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Total</p>
                        <p className="text-xl font-extrabold text-slate-800">324</p>
                      </div>
                    </div>

                    {/* Custom Legend */}
                    <div className="flex-1 space-y-2 w-full">
                      {appointmentTypeData.map((item, i) => (
                        <div key={i} className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></span>
                            <span className="font-semibold text-slate-500">{item.name}</span>
                          </div>
                          <div className="font-bold text-slate-800">
                            {item.value}% <span className="text-[10px] text-slate-400 font-medium">({item.count})</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Footer */}
          <footer className="text-center py-4 border-t border-slate-100 text-slate-400 text-xs font-semibold shrink-0">
            &copy; 2026 MindMate. All rights reserved.
          </footer>
        </main>
      </div>

      {/* ========================================================================= */}
      {/* 4. DIALOG MODALS FOR QUICK ACTIONS */}
      {/* ========================================================================= */}
      {activeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-soft-lg w-full max-w-md p-6 mx-4 relative overflow-hidden animate-in zoom-in-95 duration-200">
            <button 
              onClick={() => setActiveModal(null)}
              className="absolute right-4 top-4 p-1.5 rounded-xl bg-slate-50 border border-slate-100 text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {activeModal === 'video' && (
              <form onSubmit={handleModalSubmit} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                    <Video className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Add Video Resource</h3>
                    <p className="text-xs text-slate-400">Add mindfulness videos to the app</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Video Title</label>
                    <input 
                      type="text" 
                      required
                      value={modalInput.title || ''}
                      onChange={(e) => setModalInput({...modalInput, title: e.target.value})}
                      placeholder="e.g. Guided Meditation for Overthinking"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Duration</label>
                      <input 
                        type="text" 
                        required
                        value={modalInput.duration || ''}
                        onChange={(e) => setModalInput({...modalInput, duration: e.target.value})}
                        placeholder="e.g. 14:15"
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">YouTube Link</label>
                      <input 
                        type="text" 
                        placeholder="https://youtube.com/..."
                        className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button" 
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
                  >
                    Add Video
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'counselor' && (
              <form onSubmit={handleModalSubmit} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                    <UserPlus2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Add Counselor Account</h3>
                    <p className="text-xs text-slate-400">Register a new specialist</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Full Name</label>
                    <input 
                      type="text" 
                      required
                      value={modalInput.name || ''}
                      onChange={(e) => setModalInput({...modalInput, name: e.target.value})}
                      placeholder="e.g. Dr. Jane Carter"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Specialty / Role</label>
                    <input 
                      type="text" 
                      required
                      value={modalInput.specialty || ''}
                      onChange={(e) => setModalInput({...modalInput, specialty: e.target.value})}
                      placeholder="e.g. Cognitive Behavioral Therapist"
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                    />
                  </div>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button" 
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
                  >
                    Save Counselor
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'notification' && (
              <form onSubmit={handleModalSubmit} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                    <Send className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Broadcast Notification</h3>
                    <p className="text-xs text-slate-400">Send push alert to all students</p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Message</label>
                  <textarea 
                    required
                    rows="3"
                    value={modalInput.message || ''}
                    onChange={(e) => setModalInput({...modalInput, message: e.target.value})}
                    placeholder="e.g. System maintenance scheduled today at 11:00 PM PST. App will be briefly unavailable."
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 resize-none"
                  ></textarea>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button" 
                    onClick={() => setActiveModal(null)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
                  >
                    Send Broadcast
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'cancel_appt' && selectedAppt && (
              <form onSubmit={(e) => {
                e.preventDefault();
                handleConfirmCancel();
              }} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-green-50 text-green-700 rounded-2xl">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Cancel Appointment?</h3>
                    <p className="text-xs text-slate-400">This will notify the student after confirmation.</p>
                  </div>
                </div>

                <div className="bg-green-50 border border-green-100 rounded-2xl p-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-green-700/70 font-bold uppercase text-[9px] block">Student</span>
                      <span className="text-slate-800 font-extrabold">{selectedAppt.user || 'Unknown Student'}</span>
                    </div>
                    <div>
                      <span className="text-green-700/70 font-bold uppercase text-[9px] block">Counselor</span>
                      <span className="text-slate-800 font-extrabold">{selectedAppt.counselor || 'Unassigned'}</span>
                    </div>
                    <div>
                      <span className="text-green-700/70 font-bold uppercase text-[9px] block">Date</span>
                      <span className="text-slate-800 font-extrabold">{selectedAppt.date || 'No date'}</span>
                    </div>
                    <div>
                      <span className="text-green-700/70 font-bold uppercase text-[9px] block">Time</span>
                      <span className="text-slate-800 font-extrabold">{selectedAppt.time || 'No time'}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Cancellation Reason</label>
                  <select
                    required
                    value={modalInput.cancellationReason || ''}
                    onChange={(e) => setModalInput({...modalInput, cancellationReason: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                  >
                    <option value="">Select a reason</option>
                    {APPOINTMENT_CANCEL_REASONS.map((reason) => (
                      <option key={reason} value={reason}>{reason}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                    Additional Notes {modalInput.cancellationReason === 'Other' ? '(required)' : '(optional)'}
                  </label>
                  <textarea
                    rows="4"
                    value={modalInput.cancellationNotes || ''}
                    onChange={(e) => setModalInput({...modalInput, cancellationNotes: e.target.value})}
                    placeholder="Additional notes"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 resize-none"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row gap-3 sm:justify-end pt-2">
                  <button
                    type="button"
                    onClick={closeCancelAppointmentModal}
                    className="w-full sm:w-auto px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Keep Appointment
                  </button>
                  <button
                    type="submit"
                    disabled={
                      !modalInput.cancellationReason ||
                      (modalInput.cancellationReason === 'Other' && !modalInput.cancellationNotes?.trim())
                    }
                    className={`w-full sm:w-auto px-5 py-2.5 text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md ${
                      !modalInput.cancellationReason || (modalInput.cancellationReason === 'Other' && !modalInput.cancellationNotes?.trim())
                        ? 'bg-slate-300 cursor-not-allowed shadow-none'
                        : 'bg-green-600 hover:bg-green-700 shadow-green-600/10 hover:shadow-lg'
                    }`}
                  >
                    Confirm Cancel
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'view_appt' && selectedAppt && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <img src={selectedAppt.avatar} alt={selectedAppt.user} className="w-12 h-12 rounded-full object-cover ring-2 ring-slate-100" />
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg leading-snug">{selectedAppt.user}</h3>
                    <p className="text-xs text-slate-400 font-semibold">{selectedAppt.studentId}  {getDepartmentLabel(selectedAppt, '')} ({selectedAppt.yearLevel})</p>
                  </div>
                </div>

                <div className="border-t border-b border-slate-50 py-3.5 space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Email Address</span>
                      <span className="text-slate-700 font-semibold break-all">{selectedAppt.email}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Counselor Assigned</span>
                      <span className="text-slate-700 font-bold">{selectedAppt.counselor}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Date Scheduled</span>
                      <span className="text-slate-700 font-bold">{selectedAppt.date}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block">Time Block</span>
                      <span className="text-slate-700 font-bold">{selectedAppt.time}</span>
                    </div>
                  </div>

                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Reason for Session</span>
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-slate-600 font-medium leading-relaxed">
                      {selectedAppt.reason}
                    </div>
                  </div>

                  {selectedAppt.notes && (
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Notes / Observations</span>
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-slate-600 font-medium leading-relaxed">
                        {selectedAppt.notes}
                      </div>
                    </div>
                  )}

                  {(selectedAppt.cancellationReason || selectedAppt.cancellationNotes || selectedAppt.cancelledAt) && (
                    <div className="bg-red-50 border border-red-100 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-red-600" />
                        <span className="text-red-700 font-extrabold uppercase text-[10px] tracking-wide">Cancellation Details</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="text-red-400 font-bold uppercase text-[9px] block">Reason</span>
                          <span className="text-red-900 font-bold">{selectedAppt.cancellationReason || 'Not recorded'}</span>
                        </div>
                        <div>
                          <span className="text-red-400 font-bold uppercase text-[9px] block">Cancelled At</span>
                          <span className="text-red-900 font-bold">{formatAuditTimestamp(selectedAppt.cancelledAt)}</span>
                        </div>
                        <div>
                          <span className="text-red-400 font-bold uppercase text-[9px] block">Cancelled By</span>
                          <span className="text-red-900 font-bold break-all">{selectedAppt.cancelledBy || 'Not recorded'}</span>
                        </div>
                      </div>
                      {selectedAppt.cancellationNotes && (
                        <div>
                          <span className="text-red-400 font-bold uppercase text-[9px] block mb-1">Additional Notes</span>
                          <div className="bg-white/70 p-2.5 rounded-lg text-red-900 font-medium leading-relaxed">
                            {selectedAppt.cancellationNotes}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {(selectedAppt.rescheduleReason || selectedAppt.rescheduleNotes || selectedAppt.rescheduledAt) && (
                    <div className="bg-green-50 border border-green-100 rounded-xl p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <CalendarClock className="w-4 h-4 text-green-700" />
                        <span className="text-green-700 font-extrabold uppercase text-[10px] tracking-wide">Reschedule Details</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block">Reason</span>
                          <span className="text-green-950 font-bold">{selectedAppt.rescheduleReason || 'Not recorded'}</span>
                        </div>
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block">Rescheduled At</span>
                          <span className="text-green-950 font-bold">{formatAuditTimestamp(selectedAppt.rescheduledAt)}</span>
                        </div>
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block">Old Schedule</span>
                          <span className="text-green-950 font-bold">{selectedAppt.oldDate || 'Not recorded'} {selectedAppt.oldTime || ''}</span>
                        </div>
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block">New Schedule</span>
                          <span className="text-green-950 font-bold">{selectedAppt.newDate || selectedAppt.date || 'Not recorded'} {selectedAppt.newTime || selectedAppt.time || ''}</span>
                        </div>
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block">Rescheduled By</span>
                          <span className="text-green-950 font-bold break-all">{selectedAppt.rescheduledBy || 'Not recorded'}</span>
                        </div>
                      </div>
                      {selectedAppt.rescheduleNotes && (
                        <div>
                          <span className="text-green-500 font-bold uppercase text-[9px] block mb-1">Additional Notes</span>
                          <div className="bg-white/70 p-2.5 rounded-lg text-green-950 font-medium leading-relaxed">
                            {selectedAppt.rescheduleNotes}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <span className="text-slate-400 font-bold uppercase text-[9px] block mb-1">Status Badge</span>
                    <span className={`inline-block px-2.5 py-0.5 text-[10px] font-bold rounded-full border ${
                      selectedAppt.status === 'Pending' ? 'bg-amber-100 text-amber-700 border-amber-200' :
                      selectedAppt.status === 'Approved' ? 'bg-green-100 text-green-700 border-green-200' :
                      selectedAppt.status === 'Scheduled' ? 'bg-cyan-100 text-cyan-700 border-cyan-200' :
                      selectedAppt.status === 'Ongoing' ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                      selectedAppt.status === 'Completed' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                      selectedAppt.status === 'Cancelled' ? 'bg-red-100 text-red-700 border-red-200' :
                      selectedAppt.status === 'Rescheduled' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                      'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {selectedAppt.status}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 justify-between pt-2">
                  <div className="flex gap-2">
                    {selectedAppt.status === 'Pending' && (
                      <button 
                        onClick={() => { handleApprove(selectedAppt.id); setActiveModal(null); }}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-colors"
                      >
                        Approve
                      </button>
                    )}
                    {selectedAppt.status !== 'Completed' && selectedAppt.status !== 'Cancelled' && (
                      <button 
                        onClick={() => { setActiveModal('reschedule_appt'); }}
                        className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-xs transition-colors"
                      >
                        Reschedule
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {selectedAppt.status !== 'Cancelled' && selectedAppt.status !== 'Completed' && (
                      <button 
                        onClick={() => openCancelAppointmentModal(selectedAppt)}
                        className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 font-bold rounded-xl text-xs transition-colors"
                      >
                        Cancel Session
                      </button>
                    )}
                    <button 
                      onClick={() => setActiveModal(null)}
                      className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeModal === 'reschedule_appt' && selectedAppt && (
              <form onSubmit={(e) => {
                e.preventDefault();
                if (!modalInput.rescheduleReason) {
                  showFeedback('Please select a reschedule reason.');
                  return;
                }
                if (modalInput.rescheduleReason === 'Other' && !modalInput.rescheduleNotes?.trim()) {
                  showFeedback('Please add notes when selecting Other.');
                  return;
                }
                handleConfirmReschedule(
                  selectedAppt.id,
                  modalInput.date,
                  modalInput.time,
                  modalInput.counselor,
                  modalInput.rescheduleReason,
                  modalInput.rescheduleNotes?.trim()
                );
                setActiveModal(null);
                setModalInput({});
              }} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-purple-50 text-purple-600 rounded-2xl">
                    <CalendarClock className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Reschedule Appointment</h3>
                    <p className="text-xs text-slate-400">Update schedule for {selectedAppt.user}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Reschedule Reason</label>
                    <select
                      required
                      value={modalInput.rescheduleReason || ''}
                      onChange={(e) => setModalInput({...modalInput, rescheduleReason: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                    >
                      <option value="">Select a reason</option>
                      <option value="Conflict with class schedule">Conflict with class schedule</option>
                      <option value="Personal emergency">Personal emergency</option>
                      <option value="Not feeling well">Not feeling well</option>
                      <option value="Family matter">Family matter</option>
                      <option value="Internet/technical issues">Internet/technical issues</option>
                      <option value="Appointment no longer needed">Appointment no longer needed</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">
                      Additional Notes {modalInput.rescheduleReason === 'Other' ? '(required)' : '(optional)'}
                    </label>
                    <textarea
                      rows="3"
                      value={modalInput.rescheduleNotes || ''}
                      onChange={(e) => setModalInput({...modalInput, rescheduleNotes: e.target.value})}
                      placeholder="Add helpful context for this schedule change..."
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 resize-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">New Date</label>
                    <input 
                      type="date" 
                      required
                      value={modalInput.date || selectedAppt.date}
                      onChange={(e) => setModalInput({...modalInput, date: e.target.value, time: ''})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-purple-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-purple-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">New Time Slot</label>
                    <select 
                      value={modalInput.time || ''}
                      required
                      onChange={(e) => setModalInput({...modalInput, time: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-purple-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-purple-500/10"
                    >
                      {(() => {
                        const slots = counselorSlotsForDate(modalInput.counselorId || selectedAppt.counselorId || '', modalInput.date || selectedAppt.date);
                        if (!(modalInput.counselorId || selectedAppt.counselorId)) return <option value="">Select counselor first</option>;
                        if (!(modalInput.date || selectedAppt.date)) return <option value="">Select date first</option>;
                        if (slots.length === 0) return <option value="">No available schedule for this counselor</option>;
                        return (
                          <>
                            <option value="">Select available time</option>
                            {slots.map((slot) => {
                              const label = formatAvailabilitySlot(slot);
                              return <option key={label} value={label}>{label}</option>;
                            })}
                          </>
                        );
                      })()}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Counselor Assigned</label>
                    <select 
                      value={modalInput.counselorId || selectedAppt.counselorId || ''}
                      onChange={(e) => {
                        setModalCounselorById(e.target.value);
                        setModalInput((current) => ({ ...current, time: '' }));
                      }}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-purple-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-purple-500/10"
                    >
                      <option value="">Guidance Office</option>
                      {counselors.map((counselor) => (
                        <option key={counselor.id} value={counselor.id}>
                          {counselor.name}{counselor.specialty ? ` - ${counselor.specialty}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button" 
                    onClick={() => { setActiveModal('view_appt'); setModalInput({}); }}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Back
                  </button>
                  <button 
                    type="submit" 
                    className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-purple-600/10 hover:shadow-lg"
                  >
                    Confirm Reschedule
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'assign_counselor' && selectedAppt && (
              <form onSubmit={async (e) => {
                e.preventDefault();
                if (counselors.length > 0 && !modalInput.counselorId) {
                  showFeedback('Please select a counselor from Firestore.');
                  return;
                }
                await handleAssignCounselor(selectedAppt.id, modalInput.counselorId || modalInput.counselorName);
                setActiveModal(null);
                setModalInput({});
                setSelectedAppt(null);
              }} className="space-y-4">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-green-50 text-green-600 rounded-2xl">
                    <UserCog2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Assign Counselor</h3>
                    <p className="text-xs text-slate-400">Choose a counselor for {selectedAppt.user || selectedAppt.studentName}</p>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 text-xs text-slate-600">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">Student</span>
                      <span className="font-extrabold text-slate-800">{selectedAppt.user || selectedAppt.studentName || 'Unknown Student'}</span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase font-bold text-slate-400">Schedule</span>
                      <span className="font-extrabold text-slate-800">{selectedAppt.date || 'No date'}  {selectedAppt.time || 'No time'}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Counselor</label>
                  <select
                    required={counselors.length > 0}
                    value={modalInput.counselorId || ''}
                    onChange={(e) => setModalCounselorById(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10"
                  >
                    <option value="">Guidance Office</option>
                    {counselors.map((counselor) => (
                      <option key={counselor.id} value={counselor.id}>
                        {counselor.name}{counselor.specialty ? ` - ${counselor.specialty}` : ''}
                      </option>
                    ))}
                  </select>
                  {counselors.length === 0 && (
                    <p className="mt-2 text-[11px] font-semibold text-amber-600">No counselor records found in Firestore. Add counselors first for linked assignments.</p>
                  )}
                </div>

                <div className="flex gap-3 justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => { setActiveModal(null); setModalInput({}); setSelectedAppt(null); }}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={counselors.length > 0 && !modalInput.counselorId}
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
                  >
                    Assign Counselor
                  </button>
                </div>
              </form>
            )}

            {activeModal === 'add_appt' && (
              <form onSubmit={async (e) => {
                e.preventDefault();
                const saved = await handleAddAppointment(modalInput);
                if (saved) {
                  setActiveModal(null);
                  setModalInput({});
                  setStudentSearchResults([]);
                  setStudentSearchTouched(false);
                }
              }} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
                <div className="flex items-center gap-3 mb-2">
                  <div className="p-3 bg-green-50 text-green-600 rounded-2xl">
                    <PlusCircle className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-800 text-lg">Add Appointment</h3>
                    <p className="text-xs text-slate-400">Schedule a session for a student</p>
                  </div>
                </div>
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Student Name</label>
                      <input 
                        type="text" 
                        required
                        autoComplete="off"
                        name="mindmate-appointment-student-name"
                        placeholder="e.g. John Doe"
                        value={modalInput.studentName || ''}
                        onChange={(e) => clearSelectedStudent({ studentName: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Student ID / Number</label>
                      <input 
                        type="text" 
                        required
                        autoComplete="off"
                        name="mindmate-appointment-student-number"
                        placeholder="e.g. 2026-10492"
                        value={modalInput.studentId || ''}
                        onChange={(e) => clearSelectedStudent({ studentId: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                  </div>
                  <input type="hidden" name="selectedStudentUid" value={modalInput.selectedStudentUid || ''} />
                  {(studentSearchLoading || studentSearchResults.length > 0 || (studentSearchTouched && !modalInput.selectedStudentUid && `${modalInput.studentName || ''}${modalInput.studentId || ''}`.trim().length >= 2)) && (
                    <div className="border border-green-100 rounded-2xl overflow-hidden bg-white shadow-soft">
                      {studentSearchLoading || usersLoading ? (
                        <div className="px-4 py-3 text-xs font-semibold text-slate-400">Searching students...</div>
                      ) : studentSearchResults.length === 0 ? (
                        <div className="px-4 py-3 text-xs font-semibold text-slate-400">No student found</div>
                      ) : (
                        <div className="max-h-56 overflow-y-auto divide-y divide-slate-50">
                          {studentSearchResults.map((student) => {
                            const name = studentNameForSearch(student);
                            const number = studentNumberForSearch(student);
                            const department = studentDepartmentForSearch(student);
                            return (
                              <button
                                key={student.id}
                                type="button"
                                onClick={() => selectAppointmentStudent(student)}
                                className="w-full text-left px-4 py-3 hover:bg-green-50 transition-colors"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                  <span className="font-extrabold text-slate-800">{name}</span>
                                  <span className="text-[10px] font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full w-fit">{number || student.id}</span>
                                </div>
                                <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-slate-500 font-semibold">
                                  <span className="break-all">{student.email || 'No email'}</span>
                                  <span>{department || 'No department listed'}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {modalInput.selectedStudentUid && (
                    <div className="px-3 py-2 rounded-xl bg-green-50 border border-green-100 text-green-700 text-xs font-bold">
                      Selected Firestore student UID: {modalInput.selectedStudentUid}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Department / School</label>
                      <DepartmentSelect
                        required
                        value={modalInput.department || modalInput.course || ''}
                        onChange={(value) => setModalInput({...modalInput, department: value, course: value})}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Year Level</label>
                      <select 
                        value={modalInput.yearLevel || '1st Year'}
                        onChange={(e) => setModalInput({...modalInput, yearLevel: e.target.value})}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      >
                        <option value="1st Year">1st Year</option>
                        <option value="2nd Year">2nd Year</option>
                        <option value="3rd Year">3rd Year</option>
                        <option value="4th Year">4th Year</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Source</label>
                    <select
                      value={modalInput.source || 'manual'}
                      onChange={(e) => setModalInput({...modalInput, source: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                    >
                      <option value="manual">Manual</option>
                      <option value="chatbot">Chatbot</option>
                      <option value="nlp_alert">NLP Alert</option>
                      <option value="self_assessment">Self-Assessment</option>
                      <option value="mood_log">Mood Log</option>
                      <option value="mindspace">MindSpace</option>
                      <option value="teacher_referral">Teacher Referral</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Email Address</label>
                    <input 
                      type="email" 
                      required
                      autoComplete="off"
                      name="mindmate-appointment-student-email"
                      placeholder="e.g. email@school.edu.ph"
                      value={modalInput.email || ''}
                      onChange={(e) => setModalInput({...modalInput, email: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Date</label>
                      <input 
                        type="date" 
                        required
                        value={modalInput.date || ''}
                        onChange={(e) => setModalInput({...modalInput, date: e.target.value, time: ''})}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Time Block</label>
                      <select 
                        value={modalInput.time || ''}
                        required
                        onChange={(e) => setModalInput({...modalInput, time: e.target.value})}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      >
                        {(() => {
                          const slots = counselorSlotsForDate(modalInput.counselorId || '', modalInput.date || '');
                          if (!modalInput.counselorId) return <option value="">Select counselor first</option>;
                          if (!modalInput.date) return <option value="">Select date first</option>;
                          if (slots.length === 0) return <option value="">No available schedule for this counselor</option>;
                          return (
                            <>
                              <option value="">Select available time</option>
                              {slots.map((slot) => {
                                const label = formatAvailabilitySlot(slot);
                                return <option key={label} value={label}>{label}</option>;
                              })}
                            </>
                          );
                        })()}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Type</label>
                      <select 
                        value={modalInput.type || 'Counseling'}
                        onChange={(e) => setModalInput({...modalInput, type: e.target.value})}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      >
                        <option value="Counseling">Counseling</option>
                        <option value="Therapy">Therapy</option>
                        <option value="Academic Support">Academic Support</option>
                        <option value="Stress Management">Stress Management</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Counselor</label>
                      <select 
                        value={modalInput.counselorId || ''}
                        onChange={(e) => {
                          setModalCounselorById(e.target.value);
                          setModalInput((current) => ({ ...current, time: '' }));
                        }}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10"
                      >
                        <option value="">Guidance Office</option>
                        {counselors.map((counselor) => (
                          <option key={counselor.id} value={counselor.id}>
                            {counselor.name}{counselor.specialty ? ` - ${counselor.specialty}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Reason for Session</label>
                    <textarea 
                      required
                      rows="2"
                      placeholder="e.g. Feeling anxiety about exams..."
                      value={modalInput.reason || ''}
                      onChange={(e) => setModalInput({...modalInput, reason: e.target.value})}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none focus:ring-4 focus:ring-green-500/10 resize-none"
                    ></textarea>
                  </div>
                </div>
                <div className="flex gap-3 justify-end pt-2">
                  <button 
                    type="button" 
                    onClick={() => {
                      setActiveModal(null);
                      setModalInput({});
                      setStudentSearchResults([]);
                      setStudentSearchTouched(false);
                    }}
                    className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    disabled={appointmentSaving || !modalInput.selectedStudentUid || (counselors.length > 0 && !modalInput.counselorId)}
                    className="px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all duration-200 shadow-md shadow-green-600/10 hover:shadow-lg"
                  >
                    {appointmentSaving ? 'Scheduling...' : 'Schedule Session'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* View User Modal */}
      {activeModal === 'view_user' && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-soft-lg w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">User Details</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              <div className="flex items-center gap-4">
                <img src={selectedUser.avatar} className="w-16 h-16 rounded-full object-cover ring-4 ring-green-50" />
                <div>
                  <h4 className="font-extrabold text-slate-850 text-base leading-snug">{selectedUser.name}</h4>
                  <p className="text-xs text-slate-400 font-semibold">{selectedUser.email}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                      selectedUser.role === 'Student' ? 'bg-green-100 text-green-700' :
                      selectedUser.role === 'Counselor' ? 'bg-purple-100 text-purple-700' :
                      'bg-blue-100 text-blue-700'
                    }`}>
                      {selectedUser.role}
                    </span>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                      selectedUser.status === 'Active' ? 'bg-green-50 text-green-600' :
                      selectedUser.status === 'Inactive' ? 'bg-red-50 text-red-600' :
                      'bg-amber-50 text-amber-600'
                    }`}>
                      {selectedUser.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">User ID</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedUser.id}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Phone Number</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedUser.phone}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Department / School</p>
                  <p className="font-bold text-slate-700 mt-0.5">{getDepartmentLabel(selectedUser, '')}</p>
                </div>
                {selectedUser.yearLevel !== '-' && (
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Year Level</p>
                    <p className="font-bold text-slate-700 mt-0.5">{selectedUser.yearLevel}</p>
                  </div>
                )}
                <div className="col-span-2">
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Registration Date</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedUser.dateRegistered}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-center">
                <div className="bg-green-50/50 border border-green-100 p-3 rounded-xl">
                  <p className="text-lg font-black text-green-700">{selectedUser.journalEntriesCount}</p>
                  <p className="text-[10px] font-bold text-green-600/80 uppercase mt-0.5">Journal Entries</p>
                </div>
                <div className="bg-blue-50/50 border border-blue-100 p-3 rounded-xl">
                  <p className="text-lg font-black text-blue-700">{selectedUser.moodStatus}</p>
                  <p className="text-[10px] font-bold text-blue-600/80 uppercase mt-0.5">Mood Status</p>
                </div>
              </div>

              <div>
                <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-2.5">Counseling Session History</h5>
                {selectedUser.appointmentHistory.length === 0 ? (
                  <p className="text-[11px] text-slate-400 font-semibold italic p-3 bg-slate-50 rounded-xl border border-slate-100/50">No appointment records registered.</p>
                ) : (
                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {selectedUser.appointmentHistory.map((appt, idx) => (
                      <div key={idx} className="flex justify-between items-center text-xs p-2.5 bg-slate-50 border border-slate-100 rounded-xl">
                        <div>
                          <p className="font-bold text-slate-700">{appt.type} Session</p>
                          <p className="text-[10px] text-slate-400 font-semibold">{appt.date}  {appt.time}  Counselor: {appt.counselor}</p>
                        </div>
                        <span className="text-[9px] font-bold text-green-700 bg-green-100 border border-green-200 px-2 py-0.5 rounded-full">{appt.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end shrink-0">
              <button 
                onClick={() => { setModalInput(selectedUser); setActiveModal('edit_user'); }}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors"
              >
                Edit User
              </button>
              <button 
                onClick={() => { handleSuspendUser(selectedUser.id); setActiveModal(null); }}
                className="px-4 py-2 border border-amber-300 hover:bg-amber-50 text-amber-700 rounded-xl text-xs font-bold transition-colors"
              >
                {selectedUser.status === 'Suspended' ? 'Unsuspend User' : 'Suspend User'}
              </button>
              <button 
                onClick={() => { handleDeleteUser(selectedUser.id); setActiveModal(null); }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-colors"
              >
                Delete User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {activeModal === 'edit_user' && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-soft-lg w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Edit User Profile</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleEditUser(modalInput);
              setActiveModal(null);
            }}>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Full Name</label>
                  <input 
                    type="text" 
                    value={modalInput.name || ''} 
                    onChange={(e) => setModalInput({...modalInput, name: e.target.value})}
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Email Address</label>
                  <input 
                    type="email" 
                    value={modalInput.email || ''} 
                    onChange={(e) => setModalInput({...modalInput, email: e.target.value})}
                    required
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 font-medium"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Role</label>
                    <select 
                      value={modalInput.role || 'Student'} 
                      onChange={(e) => setModalInput({...modalInput, role: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="Student">Student</option>
                      <option value="Counselor">Counselor</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Status</label>
                    <select 
                      value={modalInput.status || 'Active'} 
                      onChange={(e) => setModalInput({...modalInput, status: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Department / School</label>
                  <DepartmentSelect
                    required
                    value={modalInput.department || modalInput.course || ''}
                    onChange={(value) => setModalInput({...modalInput, department: value, course: value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all font-medium"
                  />
                </div>
                {modalInput.role === 'Student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Year Level</label>
                    <select 
                      value={modalInput.yearLevel || '1st Year'} 
                      onChange={(e) => setModalInput({...modalInput, yearLevel: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button 
                  type="button" 
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {activeModal === 'add_user' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-soft-lg w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Add New User</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleCreateUser(modalInput);
              setActiveModal(null);
            }}>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Full Name</label>
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Kyle Villanueva"
                    value={modalInput.name || ''} 
                    onChange={(e) => setModalInput({...modalInput, name: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Email Address</label>
                  <input 
                    type="email" 
                    required
                    placeholder="e.g. student@school.edu.ph"
                    value={modalInput.email || ''} 
                    onChange={(e) => setModalInput({...modalInput, email: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all focus:ring-4 focus:ring-green-500/10 font-medium"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Role</label>
                    <select 
                      value={modalInput.role || 'Student'} 
                      onChange={(e) => setModalInput({...modalInput, role: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="Student">Student</option>
                      <option value="Counselor">Counselor</option>
                      <option value="Admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Status</label>
                    <select 
                      value={modalInput.status || 'Active'} 
                      onChange={(e) => setModalInput({...modalInput, status: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Phone Number</label>
                  <input 
                    type="text" 
                    placeholder="e.g. 0912-345-6789"
                    value={modalInput.phone || ''} 
                    onChange={(e) => setModalInput({...modalInput, phone: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Department / School</label>
                  <DepartmentSelect
                    required
                    value={modalInput.department || modalInput.course || ''}
                    onChange={(value) => setModalInput({...modalInput, department: value, course: value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all font-medium"
                  />
                </div>
                {modalInput.role === 'Student' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Year Level</label>
                    <select 
                      value={modalInput.yearLevel || '1st Year'} 
                      onChange={(e) => setModalInput({...modalInput, yearLevel: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700"
                    >
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                    </select>
                  </div>
                )}
              </div>
              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button 
                  type="button" 
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-colors font-bold"
                >
                  Register User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Announcement Modal */}
      {activeModal === 'announcement' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-soft-lg w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Broadcast Announcement</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              handleSendAnnouncement(modalInput.message);
              setActiveModal(null);
            }}>
              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1.5">Announcement Content</label>
                  <textarea 
                    rows="4"
                    required
                    placeholder="Write announcement or notification to be sent to all users..."
                    value={modalInput.message || ''} 
                    onChange={(e) => setModalInput({...modalInput, message: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all resize-none font-medium"
                  ></textarea>
                </div>
              </div>
              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button 
                  type="button" 
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold rounded-xl text-xs transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl text-xs transition-colors flex items-center gap-1.5 font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Broadcast Announcement</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Counselor Modal */}
      {activeModal === 'view_counselor_profile' && selectedCounselor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-soft-lg w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Counselor Profile Details</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="flex items-center gap-4">
                <img src={selectedCounselor.avatar} className="w-16 h-16 rounded-full object-cover ring-4 ring-green-50 shadow-sm" />
                <div>
                  <h4 className="font-extrabold text-slate-850 text-base leading-snug">{selectedCounselor.name}</h4>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">{selectedCounselor.specialty}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className={`px-2.5 py-0.5 text-[9px] font-bold rounded-full border ${
                      selectedCounselor.availability === 'Available' ? 'bg-green-50 text-green-700 border-green-200' :
                      selectedCounselor.availability === 'In Session' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      selectedCounselor.availability === 'Busy' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-slate-100 text-slate-500 border-slate-200'
                    }`}>
                      {selectedCounselor.availability}
                    </span>
                    <span className="bg-amber-50 text-amber-600 px-2 py-0.5 rounded-lg border border-amber-100 text-[10px] font-extrabold">
                       {selectedCounselor.rating}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Employee ID</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedCounselor.id}</p>
                </div>
                <div>
                  <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Experience</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedCounselor.experience} Years Active</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Email Address</p>
                  <p className="font-bold text-slate-700 mt-0.5 break-all">{selectedCounselor.email}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Contact Phone</p>
                  <p className="font-bold text-slate-700 mt-0.5">{selectedCounselor.phone}</p>
                </div>
              </div>

              <div>
                <p className="text-[9px] text-slate-400 uppercase font-bold tracking-wider mb-1.5">Biography & Specialty Statement</p>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 text-slate-600 text-xs font-semibold leading-relaxed">
                  "{selectedCounselor.bio}"
                </div>
              </div>

              <div>
                <h5 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-2.5">Weekly Availability & Shift Slots</h5>
                <div className="space-y-2">
                  {availabilityDays.some((day) => selectedCounselor.availabilitySchedule?.[day.key]?.length) ? (
                    availabilityDays.map((day) => (
                      selectedCounselor.availabilitySchedule?.[day.key]?.length > 0 && (
                        <div key={day.key} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                          <p className="text-[11px] font-extrabold text-slate-800 mb-2">{day.label}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {selectedCounselor.availabilitySchedule[day.key].map((slot, idx) => (
                              <span key={idx} className="bg-white border border-slate-200/70 px-2.5 py-1 rounded-xl text-[9px] font-bold text-slate-600 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{formatAvailabilitySlot(slot)}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )
                    ))
                  ) : (
                    <p className="text-xs text-slate-400 font-semibold rounded-2xl bg-slate-50 border border-slate-100 p-4">No availability schedule saved.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end shrink-0">
              <button 
                type="button"
                onClick={() => { setModalInput({ ...selectedCounselor, availabilitySchedule: normalizeAvailabilityScheduleInput(selectedCounselor.availabilitySchedule) }); setActiveModal('edit_counselor'); }}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs font-bold transition-all hover:shadow-lg shadow-green-600/10 cursor-pointer animate-none"
              >
                Edit Profile
              </button>
              <button 
                type="button"
                onClick={() => {
                  setModalInput({ availability: selectedCounselor.availability || 'Offline' });
                  setActiveModal('set_counselor_status');
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Toggle Status
              </button>
              <button 
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === 'set_counselor_status' && selectedCounselor && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-soft-lg w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Set Counselor Status</h3>
                <p className="text-[11px] text-slate-400 font-semibold mt-1">{selectedCounselor.name}</p>
              </div>
              <button onClick={() => setActiveModal('view_counselor_profile')} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={async (e) => {
              e.preventDefault();
              await handleSetCounselorAvailability(selectedCounselor.id, modalInput.availability || 'Offline');
              setActiveModal('view_counselor_profile');
            }}>
              <div className="p-5 space-y-3">
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Availability Status</label>
                <select
                  value={modalInput.availability || 'Offline'}
                  onChange={(e) => setModalInput({ ...modalInput, availability: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-sm outline-none transition-all font-semibold text-slate-700"
                >
                  <option value="Available">Available</option>
                  <option value="Busy">Busy</option>
                  <option value="In Session">In Session</option>
                  <option value="Offline">Offline</option>
                </select>
              </div>
              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModal('view_counselor_profile')}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-green-600/10 hover:shadow-lg cursor-pointer"
                >
                  Save Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Schedule Modal */}
      {activeModal === 'manage_schedule' && selectedCounselor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-soft-lg w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Manage Counselor Shifts</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!validateAvailabilitySchedule(modalInput.availabilitySchedule) || !hasAvailabilitySlots(modalInput.availabilitySchedule)) {
                showCounselorsFeedback('Please complete all schedule start and end times.');
                return;
              }
              handleSaveCounselorSchedule(selectedCounselor.id, modalInput.availabilitySchedule);
              setActiveModal(null);
            }}>
              <div className="p-6 space-y-5 text-xs">
                <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                  <img src={selectedCounselor.avatar} className="w-10 h-10 rounded-full object-cover" />
                  <div>
                    <p className="font-extrabold text-slate-800 leading-snug">{selectedCounselor.name}</p>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{selectedCounselor.specialty}</p>
                  </div>
                </div>

                {renderAvailabilityScheduleEditor()}
              </div>

              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button 
                  type="button" 
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-green-600/10 hover:shadow-lg cursor-pointer"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Counselor Modal */}
      {activeModal === 'add_counselor' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-soft-lg w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between shrink-0">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider">Register Counselor Profile</h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-50 rounded-lg text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => {
              e.preventDefault();
              if (!validateAvailabilitySchedule(modalInput.availabilitySchedule) || !hasAvailabilitySlots(modalInput.availabilitySchedule)) {
                showCounselorsFeedback('Please select at least one available day and complete all schedule start and end times.');
                return;
              }
              handleCreateCounselor(modalInput);
              setActiveModal(null);
              setModalInput({});
            }}>
              <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Full Name</label>
                    <input 
                      type="text" 
                      required
                      placeholder="e.g. Ms. Jane Ramirez"
                      value={modalInput.name || ''} 
                      onChange={(e) => setModalInput({...modalInput, name: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all font-semibold text-slate-700"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Specialty Department</label>
                    <select 
                      value={modalInput.specialty || 'Guidance Counselor'} 
                      onChange={(e) => setModalInput({...modalInput, specialty: e.target.value})}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <option value="Clinical Psychologist">Clinical Psychologist</option>
                      <option value="Guidance Counselor">Guidance Counselor</option>
                      <option value="Therapist">Therapist</option>
                      <option value="Academic Counselor">Academic Counselor</option>
                      <option value="Stress Management Specialist">Stress Management Specialist</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Department / School</label>
                  <DepartmentSelect
                    value={modalInput.department || modalInput.course || ''}
                    onChange={(value) => setModalInput({...modalInput, department: value, course: value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all font-semibold text-slate-700"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Email Address</label>
                  <input 
                    type="email" 
                    required
                    placeholder="counselor@school.edu.ph"
                    value={modalInput.email || ''} 
                    onChange={(e) => setModalInput({...modalInput, email: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all font-semibold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Contact Phone</label>
                    <input 
                      type="text" 
                      required
                      placeholder="0917-000-0000"
                      value={modalInput.phone || ''} 
                      onChange={(e) => setModalInput({...modalInput, phone: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Experience (Years)</label>
                    <input 
                      type="number" 
                      required
                      min="1"
                      max="40"
                      placeholder="e.g. 5"
                      value={modalInput.experience || ''} 
                      onChange={(e) => setModalInput({...modalInput, experience: e.target.value})}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">Short Biography / Specialty Focus</label>
                  <textarea 
                    rows="3"
                    required
                    placeholder="Short description of experience, credentials, and mental health counseling focus..."
                    value={modalInput.bio || ''} 
                    onChange={(e) => setModalInput({...modalInput, bio: e.target.value})}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 focus:border-green-400 rounded-xl text-xs outline-none transition-all resize-none font-semibold leading-relaxed"
                  ></textarea>
                </div>

                {renderAvailabilityScheduleEditor()}
              </div>
              <div className="p-5 border-t border-slate-50 bg-slate-50/50 flex gap-2.5 justify-end">
                <button 
                  type="button" 
                  onClick={() => setActiveModal(null)}
                  className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 font-bold rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl text-xs transition-all shadow-md shadow-green-600/10 hover:shadow-lg cursor-pointer"
                >
                  Register Counselor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        cancelLabel={confirmAction?.cancelLabel}
        danger={confirmAction?.danger}
        loading={confirmSaving}
        onConfirm={runConfirmAction}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
}
