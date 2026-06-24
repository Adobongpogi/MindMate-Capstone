import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Search, Eye, CheckCircle2, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  subscribeNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  deleteNotifications,
} from './firestoreNotifications';
import { ConfirmModal } from './uiActions';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [currentPage, setCurrentPage] = useState(1);
  const [feedback, setFeedback] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let unsub = () => {};
    const timeout = setTimeout(() => setLoading(false), 10000);
    try {
      unsub = subscribeNotifications(
        (data) => {
          setNotifications(data ?? []);
          setLoading(false);
          setError(null);
        },
        () => {
          setNotifications([]);
          setLoading(false);
          setError('Unable to load notifications.');
        }
      );
    } catch (err) {
      console.error('Notifications setup failed:', err);
      setError('Unable to load notifications.');
      setLoading(false);
    }
    return () => {
      clearTimeout(timeout);
      unsub?.();
    };
  }, []);

  const filtered = useMemo(() => {
    return (notifications || []).filter((n) => {
      const q = searchQuery.toLowerCase();
      const matchSearch =
        !q ||
        (n.title || '').toLowerCase().includes(q) ||
        (n.message || '').toLowerCase().includes(q);
      const matchType = typeFilter === 'All' || n.type === typeFilter;
      const matchPriority = priorityFilter === 'All' || n.priority === priorityFilter;
      const matchStatus =
        statusFilter === 'All' || (statusFilter === 'Read' ? n.read : !n.read);
      return matchSearch && matchType && matchPriority && matchStatus;
    });
  }, [notifications, searchQuery, typeFilter, priorityFilter, statusFilter]);

  const unreadCount = (notifications || []).filter((n) => !n.read).length;
  const pageSize = 8;
  const totalResults = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = filtered.slice(startIndex, startIndex + pageSize);

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const runConfirmed = async () => {
    if (!confirmAction) return;
    setSaving(true);
    try {
      await confirmAction.run();
      setConfirmAction(null);
    } catch (err) {
      console.error('notification action failed:', err);
      showMsg('Unable to complete notification action.');
    } finally {
      setSaving(false);
    }
  };

  const openNotification = async (notif) => {
    try {
      if (!notif.read) await markNotificationRead(notif.id);
    } catch (err) {
      console.warn('mark read failed:', err);
    }
    const route = notif.route || notif.path;
    if (route) {
      navigate(route + (notif.referralId ? `?referralId=${notif.referralId}` : ''));
      return;
    }
    setSelected(notif);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading notifications</p>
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

  const priorityClass = (p) => {
    if (p === 'High') return 'bg-red-100 text-red-700';
    if (p === 'Low') return 'bg-blue-100 text-blue-700';
    return 'bg-amber-100 text-amber-700';
  };

  return (
    <div className="space-y-6">
      {feedback && <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Bell className="w-8 h-8 text-green-600" />
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Notifications</h1>
            <p className="text-xs text-slate-400 font-semibold">Monitor real-time activities and system alerts.</p>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            onClick={async () => {
              const ids = notifications.filter((n) => !n.read).map((n) => n.id);
              if (!ids.length) return;
              try {
                await markAllNotificationsRead(ids);
                showMsg('All marked as read.');
              } catch (err) {
                console.error('mark all failed:', err);
                showMsg('Unable to mark notifications read.');
              }
            }}
            className="px-4 py-2 border border-green-200 text-green-700 bg-green-50 rounded-xl text-xs font-bold"
          >
            Mark all as read
          </button>
          <button
            type="button"
            onClick={() => {
              if (!notifications.length) return;
              setConfirmAction({
                title: 'Clear notifications?',
                message: 'This will permanently delete all visible admin notifications.',
                confirmLabel: 'Clear notifications',
                danger: true,
                run: async () => {
                  await deleteNotifications(notifications.map((n) => n.id));
                  showMsg('Notifications cleared.');
                },
              });
            }}
            className="px-4 py-2 border border-red-200 text-red-600 bg-red-50 rounded-xl text-xs font-bold"
          >
            Clear notifications
          </button>
        </div>
      </div>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: 'Total Notifications', value: notifications.length },
          { title: 'Unread Notifications', value: unreadCount },
          { title: 'System Alerts', value: notifications.filter((n) => n.type === 'System' || n.type === 'Mood Alert').length },
          { title: 'Appointment Notifications', value: notifications.filter((n) => n.type === 'Appointment').length },
        ].map((card) => (
          <div key={card.title} className="bg-white border border-slate-100 rounded-2xl p-4 shadow-soft">
            <p className="text-2xl font-bold text-slate-800">{card.value}</p>
            <p className="text-[9px] font-bold text-slate-400 uppercase">{card.title}</p>
          </div>
        ))}
      </section>

      <div className="bg-white p-4 border border-slate-100 rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="w-full pl-9 py-2 text-xs border rounded-xl bg-slate-50"
            placeholder="Search notifications..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
          />
        </div>
        <select className="text-xs border rounded-xl px-3 py-2" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="All">All Types</option>
          {['Appointment', 'User', 'Mood Alert', 'Counselor', 'System', 'Reminder'].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select className="text-xs border rounded-xl px-3 py-2" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Status</option>
          <option value="Unread">Unread</option>
          <option value="Read">Read</option>
        </select>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl divide-y">
        {paginated.length === 0 ? (
          <p className="p-12 text-center font-bold text-slate-600">
            {notifications.length === 0 ? 'No notifications available yet.' : 'No matches.'}
          </p>
        ) : (
          paginated.map((notif) => (
            <div key={notif.id} className={`flex gap-4 p-4 ${!notif.read ? 'bg-green-50/40' : ''}`}>
              <div className="flex-1">
                <h3 className="font-bold text-sm text-slate-800">{notif.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{notif.message}</p>
                <p className="text-[10px] text-slate-400 mt-2">{notif.timeLabel}</p>
                <div className="flex gap-1 mt-2">
                  <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${priorityClass(notif.priority)}`}>
                    {notif.priority}
                  </span>
                  <span className="px-2 py-0.5 text-[9px] font-bold rounded-full bg-slate-100">{notif.type}</span>
                </div>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => openNotification(notif)} className="p-1.5 hover:bg-slate-50 rounded" title="Open notification">
                  <Eye className="w-4 h-4 text-slate-500" />
                </button>
                {!notif.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await markNotificationRead(notif.id);
                        showMsg('Notification marked as read.');
                      } catch (err) {
                        showMsg('Unable to mark notification read.');
                      }
                    }}
                    className="p-1.5 hover:bg-green-50 rounded"
                  >
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmAction({
                    title: 'Delete notification?',
                    message: `Delete "${notif.title || 'this notification'}"? This cannot be undone.`,
                    confirmLabel: 'Delete',
                    danger: true,
                    run: async () => {
                      await deleteNotification(notif.id);
                      showMsg('Notification deleted.');
                    },
                  })}
                  className="p-1.5 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full">
            <h3 className="font-bold text-lg">{selected.title}</h3>
            <p className="text-sm text-slate-600 mt-2">{selected.message}</p>
            <button type="button" onClick={() => setSelected(null)} className="mt-4 px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-bold">
              Close
            </button>
          </div>
        </div>
      )}
      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmLabel={confirmAction?.confirmLabel}
        danger={confirmAction?.danger}
        loading={saving}
        onConfirm={runConfirmed}
        onCancel={() => saving ? null : setConfirmAction(null)}
      />
    </div>
  );
}
