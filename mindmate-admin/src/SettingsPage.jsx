import React, { useState, useEffect, useCallback } from 'react';
import { Settings, Check, RefreshCw, Download, Shield, Trash2, AlertTriangle, Loader } from 'lucide-react';
import {
  subscribeSettings,
  saveSettings,
  resetSettingsToDefaults,
  exportSettingsJson,
  DEFAULT_SETTINGS,
} from './firestoreSettings';
import { createNotification } from './firestoreNotifications';
import {
  CLEANUP_COLLECTIONS,
  getCollectionCount,
  clearCollection,
} from './firestoreCleanup';

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-colors ${checked ? 'bg-green-600' : 'bg-slate-200'}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

function SettingsCard({ title, iconBg, icon, children }) {
  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
      <div className="flex items-center gap-2 mb-4">
        <div className={`p-2 rounded-xl ${iconBg}`}>{icon}</div>
        <h3 className="font-bold text-slate-800 text-sm">{title}</h3>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function FieldRow({ label, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
      <label className="text-xs font-bold text-slate-500">{label}</label>
      <div className="sm:min-w-[180px]">{children}</div>
    </div>
  );
}

//  Database Management (Danger Zone) 

function DatabaseManagement() {
  const [counts, setCounts]       = useState({});
  const [loading, setLoading]     = useState(true);
  const [clearing, setClearing]   = useState(null); // colName being cleared
  const [cleared, setCleared]     = useState({});   // colName  deletedCount
  const [confirm, setConfirm]     = useState(null); // colName awaiting confirm
  const [progress, setProgress]   = useState({});

  const refreshCounts = useCallback(async () => {
    setLoading(true);
    const result = {};
    await Promise.all(
      CLEANUP_COLLECTIONS.map(async col => {
        result[col.key] = await getCollectionCount(col.key);
      })
    );
    setCounts(result);
    setLoading(false);
  }, []);

  useEffect(() => { refreshCounts(); }, [refreshCounts]);

  const handleClear = async (colKey) => {
    setConfirm(null);
    setClearing(colKey);
    setProgress(p => ({ ...p, [colKey]: 0 }));
    try {
      const n = await clearCollection(colKey, (deleted) => {
        setProgress(p => ({ ...p, [colKey]: deleted }));
      });
      setCleared(c => ({ ...c, [colKey]: n }));
      setCounts(c => ({ ...c, [colKey]: 0 }));
    } catch (err) {
      console.error('clearCollection failed:', err);
    } finally {
      setClearing(null);
    }
  };

  return (
    <div className="bg-white border-2 border-red-100 rounded-2xl p-5 shadow-soft">
      <div className="flex items-center gap-2 mb-1">
        <div className="p-2 rounded-xl bg-red-50 text-red-600"><Trash2 className="w-5 h-5" /></div>
        <h3 className="font-bold text-slate-800 text-sm">Database Management</h3>
      </div>
      <p className="text-xs text-slate-500 mb-4 ml-10">
        Remove test or seeded records from Firestore. Only use this to clean demo data  this action is irreversible.
      </p>

      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Collections</span>
        <button
          onClick={refreshCounts}
          disabled={loading || !!clearing}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-green-600 transition-colors disabled:opacity-40"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Refresh Counts
        </button>
      </div>

      <div className="space-y-2">
        {CLEANUP_COLLECTIONS.map(col => {
            const count    = counts[col.key] ?? '';
          const isClear  = clearing === col.key;
          const isDone   = cleared[col.key] !== undefined;
            const prog     = progress[col.key] ?? 0;

          return (
            <div key={col.key} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-700 truncate">{col.label}</p>
                <p className="text-[10px] text-slate-400 truncate">{col.description}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                {isClear ? (
                  <span className="text-[10px] text-amber-600 font-semibold flex items-center gap-1">
                    <Loader className="w-3 h-3 animate-spin" /> {prog} deleted
                  </span>
                ) : isDone ? (
                  <span className="text-[10px] text-green-600 font-semibold">
                    Cleared {cleared[col.key]} records
                  </span>
                ) : (
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    loading ? 'bg-slate-100 text-slate-400'
                    : count === 0 ? 'bg-green-50 text-green-600'
                    : 'bg-red-50 text-red-600'
                  }`}>
                    {loading ? '' : count === 0 ? 'Empty' : `${count} records`}
                  </span>
                )}
                {confirm === col.key ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleClear(col.key)}
                      className="px-2 py-1 bg-red-600 text-white text-[10px] font-bold rounded-lg hover:bg-red-700"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirm(null)}
                      className="px-2 py-1 border border-slate-200 text-[10px] font-bold rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirm(col.key)}
                    disabled={!!clearing || loading || count === 0 || isDone}
                    className="px-2.5 py-1 border border-red-200 text-red-600 text-[10px] font-bold rounded-lg hover:bg-red-50 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl">
        <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-amber-700 font-medium">
          Clearing a collection permanently deletes all its documents from Firebase.
          This cannot be undone. Only clear collections that contain test or demo data
           not real student records.
        </p>
      </div>
    </div>
  );
}

//  Main Page 

export default function SettingsPage() {
  const [draft, setDraft] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    let unsub = () => {};
    const timeout = setTimeout(() => setLoading(false), 10000);
    try {
      unsub = subscribeSettings(
        (data) => {
          setDraft(data);
          setLoading(false);
          setError(null);
        },
        () => {
          setDraft(DEFAULT_SETTINGS);
          setLoading(false);
          setError('Unable to load settings.');
        }
      );
    } catch (err) {
      console.error('Settings subscribe failed:', err);
      setError('Unable to load settings.');
      setLoading(false);
    }
    return () => {
      clearTimeout(timeout);
      unsub?.();
    };
  }, []);

  const patch = (section, key, value) => {
    setDraft((prev) => {
      const base = prev || DEFAULT_SETTINGS;
      return { ...base, [section]: { ...base[section], [key]: value } };
    });
  };

  const showMsg = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSave = async () => {
    try {
      await saveSettings(draft || DEFAULT_SETTINGS, {
        text: 'Settings updated',
        detail: 'All sections',
        time: 'Just now',
      });
      showMsg('Settings saved and synced to mobile app.');
    } catch (err) {
      console.error('saveSettings failed:', err);
      showMsg('Unable to save settings.');
    }
  };

  const handleReset = async () => {
    try {
      await resetSettingsToDefaults();
      showMsg('Settings restored to defaults.');
    } catch (err) {
      console.error('reset failed:', err);
      showMsg('Unable to reset settings.');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white border border-slate-100 rounded-2xl">
        <div className="w-10 h-10 border-4 border-green-200 border-t-green-600 rounded-full animate-spin mb-3" />
        <p className="text-sm font-semibold text-slate-600">Loading settings</p>
      </div>
    );
  }

  if (error && !draft) {
    return (
      <div className="bg-white border border-amber-200 rounded-2xl p-8 text-center">
        <p className="font-bold text-slate-800">{error}</p>
      </div>
    );
  }

  const s = draft || DEFAULT_SETTINGS;
  const inputCls = 'w-full px-3 py-2 text-xs bg-slate-50 border border-slate-100 rounded-xl font-semibold outline-none';
  const selectCls = inputCls;

  return (
    <div className="space-y-6">
      {feedback && (
        <div className="bg-green-600 text-white px-4 py-3 rounded-2xl text-sm font-semibold">{feedback}</div>
      )}
      {error && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-2 rounded-xl text-xs font-semibold">
          {error}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-green-50 text-green-600 rounded-2xl">
            <Settings className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Settings</h1>
            <p className="text-xs text-slate-400 font-semibold mt-1">
              Manage system configurations and application preferences.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleSave} className="px-4 py-2 bg-green-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
            <Check className="w-4 h-4" /> Save Changes
          </button>
          <button type="button" onClick={handleReset} className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4" /> Reset Settings
          </button>
          <button
            type="button"
            onClick={() => {
              const blob = new Blob([exportSettingsJson(s)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'mindmate-config.json';
              a.click();
              showMsg('Configuration exported.');
            }}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Export Config
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
          <SettingsCard title="General Settings" iconBg="bg-green-50 text-green-700" icon={<Settings className="w-5 h-5" />}>
            <FieldRow label="App Name">
              <input className={inputCls} value={s.general.appName} onChange={(e) => patch('general', 'appName', e.target.value)} />
            </FieldRow>
            <FieldRow label="System Status">
              <span className="px-2 py-1 text-[10px] font-bold rounded-full bg-green-100 text-green-700">{s.general.systemStatus}</span>
            </FieldRow>
            <FieldRow label="Maintenance Mode">
              <Toggle checked={s.general.maintenanceMode} onChange={(v) => patch('general', 'maintenanceMode', v)} />
            </FieldRow>
            <FieldRow label="Time Zone">
              <select className={selectCls} value={s.general.timeZone} onChange={(e) => patch('general', 'timeZone', e.target.value)}>
                <option value="Asia/Manila">(GMT+08:00) Asia/Manila</option>
                <option value="UTC">UTC</option>
              </select>
            </FieldRow>
          </SettingsCard>

          <SettingsCard title="Appointment Settings" iconBg="bg-blue-50 text-blue-700" icon={<Settings className="w-5 h-5" />}>
            <FieldRow label="Appointment Duration">
              <select className={selectCls} value={s.appointments.duration} onChange={(e) => patch('appointments', 'duration', e.target.value)}>
                <option>30 Minutes</option>
                <option>50 Minutes</option>
                <option>60 Minutes</option>
              </select>
            </FieldRow>
            <FieldRow label="Auto Confirmation">
              <Toggle checked={s.appointments.autoConfirmation} onChange={(v) => patch('appointments', 'autoConfirmation', v)} />
            </FieldRow>
            <FieldRow label="Reschedule Limit">
              <select className={selectCls} value={s.appointments.rescheduleLimit} onChange={(e) => patch('appointments', 'rescheduleLimit', e.target.value)}>
                <option>1 Times</option>
                <option>3 Times</option>
                <option>5 Times</option>
              </select>
            </FieldRow>
            <FieldRow label="Booking Availability">
              <select className={selectCls} value={s.appointments.bookingAvailability} onChange={(e) => patch('appointments', 'bookingAvailability', e.target.value)}>
                <option>Everyday (6:00 AM - 9:00 PM)</option>
                <option>Weekdays Only</option>
              </select>
            </FieldRow>
          </SettingsCard>

          <SettingsCard title="Notification Settings" iconBg="bg-amber-50 text-amber-700" icon={<Settings className="w-5 h-5" />}>
            {['email', 'push', 'appointmentAlerts', 'moodAlerts'].map((key) => (
              <FieldRow key={key} label={key === 'email' ? 'Email Notifications' : key === 'push' ? 'Push Notifications' : key === 'appointmentAlerts' ? 'Appointment Alerts' : 'Mood Alerts'}>
                <Toggle checked={s.notifications[key]} onChange={(v) => patch('notifications', key, v)} />
              </FieldRow>
            ))}
          </SettingsCard>

          <SettingsCard title="Chatbot Settings" iconBg="bg-purple-50 text-purple-700" icon={<Settings className="w-5 h-5" />}>
            <FieldRow label="AI Chat Enabled">
              <Toggle checked={s.chatbot.aiChatEnabled} onChange={(v) => patch('chatbot', 'aiChatEnabled', v)} />
            </FieldRow>
            <FieldRow label="Video Suggestions">
              <Toggle checked={s.chatbot.videoSuggestions} onChange={(v) => patch('chatbot', 'videoSuggestions', v)} />
            </FieldRow>
            <FieldRow label="Emergency Response">
              <Toggle checked={s.chatbot.emergencyResponse} onChange={(v) => patch('chatbot', 'emergencyResponse', v)} />
            </FieldRow>
          </SettingsCard>

          <SettingsCard title="Security Settings" iconBg="bg-red-50 text-red-700" icon={<Shield className="w-5 h-5" />}>
            <FieldRow label="Admin Access">
              <select className={selectCls} value={s.security.adminAccess} onChange={(e) => patch('security', 'adminAccess', e.target.value)}>
                <option>Super Admin Only</option>
                <option>All Admins</option>
              </select>
            </FieldRow>
            <FieldRow label="Session Timeout">
              <select className={selectCls} value={s.security.sessionTimeout} onChange={(e) => patch('security', 'sessionTimeout', e.target.value)}>
                <option>15 Minutes</option>
                <option>30 Minutes</option>
                <option>60 Minutes</option>
              </select>
            </FieldRow>
            <FieldRow label="Password Rules">
              <button type="button" className="text-xs font-bold text-green-600">View Rules</button>
            </FieldRow>
            <FieldRow label="Firebase Auth Status">
              <span className="px-2 py-1 text-[10px] font-bold rounded-full bg-green-100 text-green-700">Connected</span>
            </FieldRow>
          </SettingsCard>

          <SettingsCard title="Theme Settings" iconBg="bg-teal-50 text-teal-700" icon={<Settings className="w-5 h-5" />}>
            <FieldRow label="Dashboard Theme">
              <select className={selectCls} value={s.theme.dashboardTheme} onChange={(e) => patch('theme', 'dashboardTheme', e.target.value)}>
                <option>Light</option>
                <option>Dark</option>
              </select>
            </FieldRow>
            <FieldRow label="Accent Color">
              <input type="color" className="w-12 h-8 rounded border-0" value={s.theme.accentColor} onChange={(e) => patch('theme', 'accentColor', e.target.value)} />
            </FieldRow>
            <FieldRow label="Font Size">
              <select className={selectCls} value={s.theme.fontSize} onChange={(e) => patch('theme', 'fontSize', e.target.value)}>
                <option>Small</option>
                <option>Medium</option>
                <option>Large</option>
              </select>
            </FieldRow>
            <FieldRow label="Compact Mode">
              <Toggle checked={s.theme.compactMode} onChange={(v) => patch('theme', 'compactMode', v)} />
            </FieldRow>
          </SettingsCard>
        </div>

        <div className="space-y-6">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft text-xs space-y-2">
            <h3 className="font-bold uppercase text-slate-400 mb-2">System Overview</h3>
            <p><span className="text-slate-400">App Version:</span> {s.overview.appVersion}</p>
            <p><span className="text-slate-400">Database:</span> <span className="text-green-600 font-bold">{s.overview.database}</span></p>
            <p><span className="text-slate-400">Last Synced:</span> {s.overview.lastSynced}</p>
            <p><span className="text-slate-400">Environment:</span> {s.overview.environment}</p>
            <p><span className="text-slate-400">Timezone:</span> {s.general.timeZone}</p>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => createNotification({ title: 'Test Notification', message: 'Settings test notification sent.', type: 'System', priority: 'Low' })}
                className="w-full py-2.5 bg-green-50 text-green-700 rounded-xl text-xs font-bold"
              >
                Test Notification
              </button>
              <button type="button" onClick={handleSave} className="w-full py-2.5 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold">
                Sync Firebase
              </button>
              <button type="button" onClick={() => showMsg('Cache cleared (local).')} className="w-full py-2.5 bg-amber-50 text-amber-700 rounded-xl text-xs font-bold">
                Clear Cache
              </button>
            </div>
          </div>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-soft">
            <h3 className="font-bold text-xs uppercase text-slate-400 mb-3">Recent Activity</h3>
            <div className="space-y-3">
              {(s.recentActivity || []).map((a, i) => (
                <div key={i} className="border-l-2 border-green-400 pl-3">
                  <p className="text-[10px] font-semibold text-slate-700">{a.text}</p>
                  <p className="text-[9px] text-slate-400">{a.detail}  {a.time}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <DatabaseManagement />

      <div className="bg-green-50 border border-green-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <p className="text-xs font-semibold text-green-800 flex items-center gap-2">
          <Shield className="w-4 h-4" />
          All changes sync to the mobile app in real-time when saved.
          {s.lastSavedLabel ? ` Last saved: ${s.lastSavedLabel}` : ''}
        </p>
        <span className="px-3 py-1 bg-green-100 text-green-700 text-[10px] font-bold rounded-full">Auto-saved on Save</span>
      </div>
    </div>
  );
}
