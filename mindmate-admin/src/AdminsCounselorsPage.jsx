import React, { useState, useEffect, useMemo } from 'react';
import { UserCog2, Plus, Shield, Search, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  subscribeAdmins,
  subscribeMoodAlerts,
  mergeAdminAccounts,
  computeAdminsStats,
  normalizeAdminAccount,
  createAdminAccount,
  createCounselorAccount,
  updateAccountStatus,
  resolveMoodAlert,
  ROLE_PERMISSIONS,
} from './firestoreAdmins';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { createActivityLog } from './firestoreActivityLogs';

export default function AdminsCounselorsPage({ counselors = [], appointments = [], users = [] }) {
  const [admins, setAdmins] = useState([]);
  const [moodAlerts, setMoodAlerts] = useState([]);
  const [firestoreCounselors, setFirestoreCounselors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [accessFilter, setAccessFilter] = useState('All');
  const [accountTab, setAccountTab] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [showAddCounselor, setShowAddCounselor] = useState(false);
  const [showRoles, setShowRoles] = useState(false);
  const [form, setForm] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let un1 = () => {};
    let un2 = () => {};
    let un3 = () => {};
    const timeout = setTimeout(() => setLoading(false), 10000);
    try {
      un1 = subscribeAdmins(
        (data) => {
          setAdmins(data ?? []);
          setLoading(false);
          setError(null);
        },
        () => {
          setAdmins([]);
          setLoading(false);
          setError('Unable to load administrators.');
        }
      );
      un2 = subscribeMoodAlerts(
        (data) => setMoodAlerts(data ?? []),
        () => setMoodAlerts([])
      );
      un3 = onSnapshot(
        collection(db, 'counselors'),
        (snap) => {
          setFirestoreCounselors(
            (snap?.docs || []).map((d) => ({ id: d.id, ...d.data() }))
          );
        },
        () => setFirestoreCounselors([])
      );
    } catch (err) {
      console.error('Admins page setup failed:', err);
      setError('Unable to load administrators.');
      setLoading(false);
    }
    return () => {
      clearTimeout(timeout);
      un1?.();
      un2?.();
      un3?.();
    };
  }, []);

  const counselorSource = firestoreCounselors.length ? firestoreCounselors : counselors;
  const accounts = useMemo(
    () => mergeAdminAccounts(admins, counselorSource),
    [admins, counselorSource]
  );

  const stats = useMemo(
    () => computeAdminsStats(accounts, moodAlerts, appointments),
    [accounts, moodAlerts, appointments]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.toLowerCase();
    let list = accounts.filter((a) => {
      const matchSearch =
        !q ||
        (a.name || '').toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q);
      const matchRole = roleFilter === 'All' || a.role === roleFilter;
      const matchStatus = statusFilter === 'All' || a.status === statusFilter;
      const matchAccess = accessFilter === 'All' || a.accessLevel === accessFilter;
      const matchTab =
        accountTab === 'all' ||
        (accountTab === 'admins' &&
          (a.role === 'Super Admin' || a.role === 'Admin')) ||
        (accountTab === 'counselors' && a.role === 'Counselor') ||
        (accountTab === 'inactive' && a.status !== 'Active');
      return matchSearch && matchRole && matchStatus && matchAccess && matchTab;
    });
    if (sortBy === 'name') {
      list = [...list].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'role') {
      list = [...list].sort((a, b) => (a.role || '').localeCompare(b.role || ''));
    }
    return list;
  }, [accounts, searchQuery, roleFilter, statusFilter, accessFilter, accountTab, sortBy]);

  const pageSize = 8;
  const totalResults = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  const openAlerts = moodAlerts.filter((a) => a.status !== 'Resolved');
  const recentAppts = (appointments || [])
    .filter((a) => {
      const s = (a.status || '').toLowerCase();
      return s === 'pending' || s === 'upcoming' || s === 'approved';
    })
    .slice(0, 5);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createAdminAccount({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role || 'Admin',
      });
      await createActivityLog({
        activity: 'Admin Account Created',
        type: 'Admin',
        description: `Admin ${form.name} was created.`,
        user: 'Super Admin',
        device: 'Web',
      });
      showMsg('Admin account created.');
      setShowAddAdmin(false);
      setForm({});
    } catch (err) {
      console.error(err);
      showMsg(err?.message || 'Unable to create admin account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCounselor = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCounselorAccount({
        name: form.name,
        email: form.email,
        password: form.password,
        specialty: form.specialty,
        phone: form.phone,
      });
      await createActivityLog({
        activity: 'Counselor Account Created',
        type: 'Counselor',
        description: `Counselor ${form.name} was created.`,
        user: 'Super Admin',
        device: 'Web',
      });
      showMsg('Counselor account created.');
      setShowAddCounselor(false);
      setForm({});
    } catch (err) {
      console.error(err);
      showMsg(err?.message || 'Unable to create counselor account.');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleStatus = async (account) => {
    const col = account.source === 'counselors' ? 'counselors' : 'admins';
    const next = account.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await updateAccountStatus(col, account.id, next);
      showMsg(`${account.name} is now ${next}.`);
    } catch (err) {
      showMsg('Unable to update status.');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <UserCog2 className="w-8 h-8 text-green-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Admins & Counselors</h1>
            <p className="text-xs text-slate-400 font-semibold">
              Manage administrator accounts, counselor access, and student support monitoring.
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-slate-100 rounded-2xl p-4 h-24 animate-pulse" />
          ))}
        </div>
        <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl">
          <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
          <p className="text-sm font-semibold text-slate-600">Loading administrators</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-amber-200 rounded-2xl p-8 text-center">
        <p className="font-bold text-slate-800">{error}</p>
      </div>
    );
  }

  const tabCounts = {
    all: accounts.length,
    admins: accounts.filter((a) => a.role === 'Super Admin' || a.role === 'Admin').length,
    counselors: accounts.filter((a) => a.role === 'Counselor').length,
    inactive: accounts.filter((a) => a.status !== 'Active').length,
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <UserCog2 className="w-8 h-8 text-green-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Admins & Counselors</h1>
            <p className="text-xs text-slate-400 font-semibold">
              Manage administrator accounts, counselor access, and student support monitoring.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setForm({ role: 'Admin' });
              setShowAddAdmin(true);
            }}
            className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Admin
          </button>
          <button
            type="button"
            onClick={() => {
              setForm({ specialty: 'Guidance Counselor' });
              setShowAddCounselor(true);
            }}
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> Add Counselor
          </button>
          <button
            type="button"
            onClick={() => setShowRoles(true)}
            className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Shield className="w-3.5 h-3.5" /> Manage Roles
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Total Admins', value: stats.totalAdmins },
          { title: 'Active Counselors', value: stats.activeCounselors },
          { title: 'Students Needing Support', value: stats.studentsNeedingSupport },
          { title: 'Pending Counselor Appointments', value: stats.pendingAppts },
        ].map((card) => (
          <div key={card.title} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">{card.title}</p>
          </div>
        ))}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
        <div className="xl:col-span-3 space-y-4">
          <div className="bg-white p-5 border border-slate-100 rounded-2xl shadow-soft space-y-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', label: `All Accounts (${tabCounts.all})` },
                { id: 'admins', label: `Administrators (${tabCounts.admins})` },
                { id: 'counselors', label: `Counselors (${tabCounts.counselors})` },
                { id: 'inactive', label: `Inactive (${tabCounts.inactive})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setAccountTab(tab.id);
                    setCurrentPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-bold ${
                    accountTab === tab.id
                      ? 'bg-green-600 text-white'
                      : 'bg-slate-50 text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="relative lg:col-span-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search admin or counselor..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-4 py-2.5 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold outline-none"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold"
              >
                <option value="All">All Roles</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admin">Admin</option>
                <option value="Counselor">Counselor</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
              <select
                value={accessFilter}
                onChange={(e) => {
                  setAccessFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold"
              >
                <option value="All">All Access</option>
                <option value="Full Access">Full Access</option>
                <option value="Limited Access">Limited Access</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full px-3 py-2.5 text-xs bg-slate-50 border rounded-xl font-semibold"
              >
                <option value="newest">Newest First</option>
                <option value="name">Name</option>
                <option value="role">Role</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl shadow-soft overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-xs">
              <thead>
                <tr className="border-b text-[10px] font-bold uppercase text-slate-400">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Access</th>
                  <th className="px-4 py-3">Students</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Active</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center font-bold text-slate-600">
                      {accounts.length === 0
                        ? 'No administrators available yet.'
                        : 'No accounts match your filters.'}
                    </td>
                  </tr>
                ) : (
                  paginated.map((acc) => (
                    <tr key={`${acc.source}-${acc.id}`} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <img
                            src={acc.avatar}
                            alt=""
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          <div>
                            <p className="font-bold text-slate-800">{acc.name}</p>
                            <p className="text-[10px] text-slate-400">{acc.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${acc.roleColor}`}>
                          {acc.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600 font-medium">{acc.accessLevel}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {typeof acc.assignedStudents === 'number'
                          ? `${acc.assignedStudents} Students`
                          : acc.assignedStudents}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`flex items-center gap-1 text-[10px] font-bold ${
                            acc.status === 'Active' ? 'text-green-600' : 'text-red-600'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              acc.status === 'Active' ? 'bg-green-500' : 'bg-red-400'
                            }`}
                          />
                          {acc.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{acc.lastActive}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleStatus(acc)}
                          className="p-1.5 hover:bg-slate-100 rounded-lg"
                          title="Toggle status"
                        >
                          <Eye className="w-4 h-4 text-slate-500" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white border p-3 rounded-xl text-xs">
              <span className="text-slate-500">
                Showing {startIndex + 1}{Math.min(startIndex + pageSize, totalResults)} of {totalResults}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                  className="p-1.5 border rounded-lg disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                  className="p-1.5 border rounded-lg disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">
              Students Needing Support
            </h3>
            {openAlerts.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No active alerts.</p>
            ) : (
              <div className="space-y-3">
                {openAlerts.slice(0, 6).map((alert) => (
                  <div key={alert.id} className="border border-slate-50 rounded-xl p-3">
                    <div className="flex justify-between gap-2">
                      <p className="text-[10px] font-bold text-slate-800">{alert.studentName}</p>
                      <span className={`px-1.5 py-0.5 text-[8px] font-bold rounded-full ${alert.priorityColor}`}>
                        {alert.priority}
                      </span>
                    </div>
                    <p className="text-[9px] text-slate-500 mt-1 line-clamp-2">{alert.message}</p>
                    <p className="text-[8px] text-slate-400 mt-1">{alert.alertType}</p>
                    {alert.recommendAppointment && (
                      <p className="text-[8px] text-green-600 font-bold mt-1">
                        Recommend scheduling appointment
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => resolveMoodAlert(alert.id)}
                      className="mt-2 text-[9px] font-bold text-green-600"
                    >
                      Mark resolved
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Recent Appointments</h3>
            {recentAppts.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No pending appointments.</p>
            ) : (
              <div className="space-y-2">
                {recentAppts.map((appt) => (
                  <div
                    key={appt.id}
                    className="flex justify-between items-center text-[10px] border-b border-slate-50 pb-2"
                  >
                    <span className="font-semibold text-slate-700">
                      {appt.user || appt.studentName || 'Student'}
                    </span>
                    <span className="text-slate-400">
                      {appt.date} {appt.time}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Add Admin', color: 'bg-green-50 text-green-700', onClick: () => setShowAddAdmin(true) },
              { label: 'Add Counselor', color: 'bg-blue-50 text-blue-700', onClick: () => setShowAddCounselor(true) },
              { label: 'Manage Roles', color: 'bg-purple-50 text-purple-700', onClick: () => setShowRoles(true) },
              {
                label: 'View Alerts',
                color: 'bg-red-50 text-red-700',
                onClick: () => setAccountTab('all'),
              },
            ].map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={action.onClick}
                className={`py-3 rounded-xl text-[10px] font-bold ${action.color}`}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {showAddAdmin && (
        <Modal title="Add Admin Account" onClose={() => setShowAddAdmin(false)}>
          <form onSubmit={handleCreateAdmin} className="space-y-3">
            <Field label="Full Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <Field
              label="Password"
              type="password"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            <select
              value={form.role || 'Admin'}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="w-full px-3 py-2 text-xs border rounded-xl"
            >
              <option value="Admin">Admin</option>
              <option value="Super Admin">Super Admin</option>
            </select>
            <SubmitRow submitting={submitting} onCancel={() => setShowAddAdmin(false)} label="Create Admin" />
          </form>
        </Modal>
      )}

      {showAddCounselor && (
        <Modal title="Add Counselor Account" onClose={() => setShowAddCounselor(false)}>
          <form onSubmit={handleCreateCounselor} className="space-y-3">
            <Field label="Full Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} />
            <Field
              label="Password"
              type="password"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            <Field
              label="Specialty"
              value={form.specialty}
              onChange={(v) => setForm({ ...form, specialty: v })}
            />
            <SubmitRow submitting={submitting} onCancel={() => setShowAddCounselor(false)} label="Create Counselor" />
          </form>
        </Modal>
      )}

      {showRoles && (
        <Modal title="Role Permissions" onClose={() => setShowRoles(false)}>
          <div className="space-y-4 text-xs max-h-[50vh] overflow-y-auto">
            {Object.entries(ROLE_PERMISSIONS).map(([role, cfg]) => (
              <div key={role} className="border border-slate-100 rounded-xl p-3">
                <p className="font-bold text-slate-800">{role}</p>
                <p className="text-slate-400 mt-0.5">{cfg.accessLevel}</p>
                <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                  {(cfg.tabs || []).join('  ')}
                </p>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl border w-full max-w-md p-5 shadow-soft-lg">
        <div className="flex justify-between mb-4">
          <h3 className="font-bold text-slate-800 text-sm">{title}</h3>
          <button type="button" onClick={onClose} className="text-slate-400">
            
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text' }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-500 uppercase">{label}</label>
      <input
        type={type}
        required
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="w-full mt-1 px-3 py-2 text-xs border rounded-xl"
      />
    </div>
  );
}

function SubmitRow({ submitting, onCancel, label }) {
  return (
    <div className="flex gap-2 justify-end pt-2">
      <button type="button" onClick={onCancel} className="px-4 py-2 border rounded-xl text-xs font-bold">
        Cancel
      </button>
      <button
        type="submit"
        disabled={submitting}
        className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold disabled:opacity-50"
      >
        {submitting ? 'Saving' : label}
      </button>
    </div>
  );
}
