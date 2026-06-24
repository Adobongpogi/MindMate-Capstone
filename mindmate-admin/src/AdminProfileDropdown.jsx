import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Camera,
  ChevronDown,
  ChevronRight,
  Lock,
  LogOut,
  Moon,
  Settings,
  Shield,
  User,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import {
  DEFAULT_PROFILE_PREFERENCES,
  appendActivity,
  changeAdminPassword,
  clearAllSessions,
  recordLoginSession,
  saveAdminProfile,
  saveProfilePreferences,
  subscribeAdminProfile,
  updateAdminAvatarUrl,
  uploadAdminAvatar,
} from './firestoreAdminProfile';

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&h=80&fit=crop&crop=face';
const PREF_STORAGE_KEY = 'mindmateAdminProfilePreferences';
const THEME_STORAGE_KEY = 'mindmateAdminTheme';

function loadStoredPreferences() {
  if (typeof window === 'undefined') return DEFAULT_PROFILE_PREFERENCES;
  try {
    const storedPrefs = JSON.parse(localStorage.getItem(PREF_STORAGE_KEY) || '{}');
    const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    return {
      ...DEFAULT_PROFILE_PREFERENCES,
      loginAlerts: true,
      pushNotifications: true,
      appointmentReminders: true,
      messageNotifications: true,
      systemUpdates: false,
      ...storedPrefs,
      ...(storedTheme ? { theme: storedTheme } : {}),
    };
  } catch (_) {
    return DEFAULT_PROFILE_PREFERENCES;
  }
}

function persistPreferencesLocally(preferences) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PREF_STORAGE_KEY, JSON.stringify(preferences));
  if (preferences.theme) localStorage.setItem(THEME_STORAGE_KEY, preferences.theme);
}

function applyAdminTheme(theme) {
  if (typeof document === 'undefined') return;
  const isDark = theme === 'Dark';
  document.documentElement.classList.toggle('dark', isDark);
  document.body.classList.toggle('mindmate-admin-dark', isDark);
}

function Toggle({ checked, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-green-100 disabled:opacity-50 ${
        checked ? 'bg-green-600' : 'bg-slate-200'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5' : ''
        }`}
      />
    </button>
  );
}

export default function AdminProfileDropdown({ onLogoutComplete }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [modal, setModal] = useState(null);
  const [profileForm, setProfileForm] = useState({});
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' });
  const [prefs, setPrefs] = useState(() => loadStoredPreferences());
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const wrapRef = useRef(null);
  const fileRef = useRef(null);

  const showToast = (message, tone = 'success') => {
    setToast({ message, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    applyAdminTheme(prefs.theme || 'Light');
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      if (!user) {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!authUser) return undefined;
    setLoading(true);
    const unsub = subscribeAdminProfile(
      authUser,
      (data) => {
        const nextPrefs = { ...loadStoredPreferences(), ...(data?.preferences || {}) };
        setProfile(data);
        setPrefs(nextPrefs);
        persistPreferencesLocally(nextPrefs);
        applyAdminTheme(nextPrefs.theme || 'Light');
        setLoading(false);
      },
      (err) => {
        console.error('Admin profile listener failed:', err);
        setLoading(false);
        showToast('Unable to load admin profile.', 'error');
      }
    );
    return unsub;
  }, [authUser]);

  const handleLoginRecord = useCallback(() => {
    if (authUser) recordLoginSession('Web Dashboard').catch(() => {});
  }, [authUser]);

  useEffect(() => {
    if (authUser) handleLoginRecord();
  }, [authUser, handleLoginRecord]);

  useEffect(() => {
    const onDocClick = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setModal(null);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const displayName = profile?.name || authUser?.displayName || 'Admin User';
  const email = profile?.email || authUser?.email || '';
  const roleLabel = profile?.roleLabel || profile?.role || 'Super Admin';
  const avatarSrc = avatarPreview || profile?.avatar || authUser?.photoURL || DEFAULT_AVATAR;

  const handlePrefChange = async (key, value) => {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    persistPreferencesLocally(next);
    if (key === 'theme') applyAdminTheme(value);

    if (!auth.currentUser) {
      showToast('Preference saved on this device.');
      return;
    }

    try {
      await saveProfilePreferences(profile, { [key]: value });
      await appendActivity(profile, `${key} updated`);
      showToast('Preference saved.');
    } catch (err) {
      console.error('Preference save failed:', err);
      showToast('Saved locally. Firestore update failed.', 'error');
    }
  };

  const openProfileModal = () => {
    setProfileForm({
      name: displayName,
      email,
      phone: profile?.phone || '',
      position: profile?.position || profile?.role || roleLabel,
      role: profile?.role || roleLabel,
      bio: profile?.bio || '',
    });
    setOpen(false);
    setModal('profile');
  };

  const handleAvatarPick = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Use JPG, PNG, or WEBP only.', 'error');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleUploadAvatar = async () => {
    if (!avatarFile || !authUser?.uid) return null;
    setUploading(true);
    try {
      const url = await uploadAdminAvatar(avatarFile, authUser.uid);
      await updateAdminAvatarUrl(url);
      setAvatarFile(null);
      setAvatarPreview(null);
      showToast('Profile photo updated.');
      return url;
    } catch (err) {
      console.error('Avatar upload failed:', err);
      showToast(err?.message || 'Profile photo upload failed.', 'error');
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!auth.currentUser) {
      showToast('Sign in to save profile.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (avatarFile) await handleUploadAvatar();
      await saveAdminProfile(profile, profileForm);
      await appendActivity(profile, 'Profile updated');
      showToast('Profile saved successfully.');
      setModal(null);
    } catch (err) {
      console.error('Profile save failed:', err);
      showToast(err?.message || 'Unable to save profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    if (passwordForm.next !== passwordForm.confirm) {
      showToast('New passwords do not match.', 'error');
      return;
    }
    if (passwordForm.next.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      await changeAdminPassword(passwordForm.current, passwordForm.next);
      setPasswordForm({ current: '', next: '', confirm: '' });
      setModal(null);
      showToast('Password changed successfully.');
    } catch (err) {
      console.error('Password change failed:', err);
      showToast(err?.message || 'Unable to change password.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    setSaving(true);
    try {
      await signOut(auth);
      setOpen(false);
      setModal(null);
      onLogoutComplete?.();
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Logout failed:', err);
      showToast(err?.message || 'Logout failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AdminProfileThemeStyles />

      {toast && (
        <div
          className={`fixed right-4 top-4 z-[100] max-w-xs rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${
            toast.tone === 'error' ? 'bg-red-600' : 'bg-green-600'
          }`}
        >
          {toast.message}
        </div>
      )}

      <div className="relative" ref={wrapRef}>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex items-center gap-2 rounded-xl border border-transparent p-1.5 pr-3 transition-all duration-200 hover:border-slate-100 hover:bg-slate-50 focus:outline-none focus:ring-4 focus:ring-green-100"
        >
          <div className="relative">
            <img src={avatarSrc} alt={displayName} className="h-8 w-8 rounded-lg object-cover ring-1 ring-slate-100" />
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-500" />
          </div>
          <div className="hidden max-w-[130px] text-left sm:block">
            <p className="truncate text-xs font-bold leading-tight text-slate-800">
              {loading ? 'Loading...' : displayName}
            </p>
            <p className="truncate text-[10px] font-medium text-slate-400">{roleLabel}</p>
          </div>
          <ChevronDown className={`hidden h-4 w-4 text-slate-400 transition-transform sm:block ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div
            role="menu"
            className="fixed inset-x-3 top-20 z-50 max-h-[calc(100vh-5rem)] overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-soft-lg sm:absolute sm:inset-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[min(100vw-2rem,22rem)]"
          >
            <div className="hidden sm:block absolute -top-2 right-6 h-4 w-4 rotate-45 border-l border-t border-slate-100 bg-white" />

            <div className="border-b border-slate-50 p-4">
              <div className="flex gap-3">
                <div className="group relative shrink-0">
                  <img src={avatarSrc} alt="" className="h-12 w-12 rounded-xl object-cover" />
                  <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-green-500" />
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="absolute inset-0 flex items-center justify-center rounded-xl bg-slate-900/40 opacity-0 transition-opacity group-hover:opacity-100"
                    title="Change photo"
                  >
                    <Camera className="h-5 w-5 text-white" />
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-bold text-slate-800">{displayName}</p>
                    <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[9px] font-bold text-green-700">
                      {roleLabel}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">{email || 'No email available'}</p>
                  <p className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    Online
                  </p>
                </div>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleAvatarPick}
              />

              {avatarPreview && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={handleUploadAvatar}
                    className="flex-1 rounded-lg bg-green-600 py-2 text-[10px] font-bold text-white disabled:opacity-50"
                  >
                    {uploading ? 'Uploading...' : 'Save photo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarPreview(null);
                      setAvatarFile(null);
                    }}
                    className="rounded-lg border px-3 py-2 text-[10px] font-bold"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div className="max-h-[52vh] overflow-y-auto py-1">
              <button
                type="button"
                onClick={openProfileModal}
                className="mx-2 flex w-[calc(100%-1rem)] items-center gap-3 rounded-xl bg-green-50/80 px-4 py-3 text-left transition-colors hover:bg-green-50"
              >
                <div className="rounded-lg bg-green-100 p-2 text-green-700">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-green-800">My Profile</p>
                  <p className="text-[10px] text-slate-500">View and edit your profile information</p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </button>

              <MenuRow
                icon={Settings}
                label="Account Settings"
                description="Manage your account preferences"
                onClick={() => {
                  setModal('settings');
                  setOpen(false);
                }}
              />

              <div className="my-2 border-t border-slate-50" />

              <MenuRow
                icon={Shield}
                label="Security Settings"
                description="Manage security and privacy"
                onClick={() => {
                  setModal('security');
                  setOpen(false);
                }}
              />
              <MenuRow
                icon={Lock}
                label="Change Password"
                description="Update your password"
                onClick={() => {
                  setModal('password');
                  setOpen(false);
                }}
              />

              <ToggleRow
                icon={Shield}
                label="Two-Factor Authentication"
                checked={!!prefs.twoFactor}
                onChange={(value) => handlePrefChange('twoFactor', value)}
                onLabelClick={() => {
                  setModal('security');
                  setOpen(false);
                }}
              />

              <button
                type="button"
                onClick={() => handlePrefChange('theme', prefs.theme === 'Dark' ? 'Light' : 'Dark')}
                className="flex w-full items-center justify-between px-4 py-2.5 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex items-center gap-3">
                  <Moon className="h-4 w-4 text-slate-400" />
                  <span className="text-xs font-semibold text-slate-700">Theme</span>
                </div>
                <span className="flex items-center gap-1 text-[10px] font-bold text-green-600">
                  {prefs.theme || 'Light'}
                  <ChevronRight className="h-3 w-3" />
                </span>
              </button>

              <ToggleRow
                icon={Bell}
                label="Notification Preferences"
                checked={!!prefs.notifications}
                onChange={(value) => handlePrefChange('notifications', value)}
                onLabelClick={() => {
                  setModal('notifications');
                  setOpen(false);
                }}
              />
            </div>

            <div className="border-t border-slate-50 p-2">
              <button
                type="button"
                onClick={() => {
                  setModal('logout');
                  setOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-red-50"
              >
                <div className="rounded-lg bg-red-100 p-2 text-red-600">
                  <LogOut className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-red-600">Logout</p>
                  <p className="text-[10px] text-slate-500">Sign out from your account</p>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {modal === 'profile' && (
        <ModalShell title="My Profile" onClose={() => setModal(null)}>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="flex justify-center">
              <div className="group relative">
                <img src={avatarSrc} alt="" className="h-20 w-20 rounded-2xl object-cover" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute inset-0 flex items-center justify-center rounded-2xl bg-black/40 opacity-0 group-hover:opacity-100"
                >
                  <Camera className="h-6 w-6 text-white" />
                </button>
              </div>
            </div>
            <Field label="Full Name" value={profileForm.name} onChange={(value) => setProfileForm({ ...profileForm, name: value })} />
            <Field label="Email" type="email" value={profileForm.email} onChange={(value) => setProfileForm({ ...profileForm, email: value })} />
            <Field label="Phone" value={profileForm.phone} onChange={(value) => setProfileForm({ ...profileForm, phone: value })} required={false} />
            <Field label="Position / Role" value={profileForm.position} onChange={(value) => setProfileForm({ ...profileForm, position: value })} />
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500">Bio</label>
              <textarea
                rows={3}
                value={profileForm.bio || ''}
                onChange={(event) => setProfileForm({ ...profileForm, bio: event.target.value })}
                className="mt-1 w-full resize-none rounded-xl border border-slate-100 px-3 py-2 text-xs text-slate-700"
              />
            </div>
            <button type="submit" disabled={saving || uploading} className="w-full rounded-xl bg-green-600 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              {saving || uploading ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </ModalShell>
      )}

      {modal === 'settings' && (
        <ModalShell title="Account Settings" onClose={() => setModal(null)}>
          <div className="space-y-4 text-xs">
            <Field label="Admin Email" type="email" value={email} readOnly onChange={() => {}} />
            <SelectField label="Language" value="English" options={['English']} onChange={() => {}} />
            <SelectField label="Time Zone" value="(GMT+08:00) Asia/Manila" options={['(GMT+08:00) Asia/Manila']} onChange={() => {}} />
            <SelectField label="Theme" value={prefs.theme || 'Light'} options={['Light', 'Dark']} onChange={(value) => handlePrefChange('theme', value)} />
            <ToggleSetting label="Email notifications" checked={!!prefs.emailNotifications} onChange={(value) => handlePrefChange('emailNotifications', value)} />
            <ToggleSetting label="Push notifications" checked={!!prefs.pushNotifications} onChange={(value) => handlePrefChange('pushNotifications', value)} />
            <p className="text-[10px] font-semibold text-green-600">Settings save to Firestore and localStorage.</p>
          </div>
        </ModalShell>
      )}

      {modal === 'security' && (
        <ModalShell title="Security Settings" onClose={() => setModal(null)}>
          <div className="space-y-3 text-xs">
            <ToggleSetting label="Login alerts" checked={!!prefs.loginAlerts} onChange={(value) => handlePrefChange('loginAlerts', value)} />
            <ToggleSetting label="Two-factor authentication" checked={!!prefs.twoFactor} onChange={(value) => handlePrefChange('twoFactor', value)} />
            <p>
              <span className="text-slate-400">Last login:</span>{' '}
              <strong className="text-slate-700">{profile?.lastLoginLabel || 'Just now'}</strong>
            </p>
            <p className="text-slate-400">Active sessions</p>
            {(profile?.sessions || []).length === 0 ? (
              <p className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-slate-500">This device only.</p>
            ) : (
              <ul className="space-y-2">
                {profile.sessions.map((session) => (
                  <li key={session.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2">
                    <p className="font-semibold text-slate-700">{session.device || 'Device'}</p>
                    <p className="text-[10px] text-slate-400">{session.lastLogin}</p>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await clearAllSessions();
                  showToast('All other sessions cleared.');
                  setModal(null);
                } catch (err) {
                  showToast(err?.message || 'Unable to clear sessions.', 'error');
                } finally {
                  setSaving(false);
                }
              }}
              className="w-full rounded-xl border border-amber-200 py-2 font-bold text-amber-800 disabled:opacity-50"
            >
              Log out all devices
            </button>
          </div>
        </ModalShell>
      )}

      {modal === 'password' && (
        <ModalShell title="Change Password" onClose={() => setModal(null)}>
          <form onSubmit={handleChangePassword} className="space-y-3">
            <Field label="Current Password" type="password" value={passwordForm.current} onChange={(value) => setPasswordForm({ ...passwordForm, current: value })} />
            <Field label="New Password" type="password" value={passwordForm.next} onChange={(value) => setPasswordForm({ ...passwordForm, next: value })} />
            <Field label="Confirm Password" type="password" value={passwordForm.confirm} onChange={(value) => setPasswordForm({ ...passwordForm, confirm: value })} />
            <button type="submit" disabled={saving} className="w-full rounded-xl bg-green-600 py-2.5 text-xs font-bold text-white disabled:opacity-50">
              {saving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </ModalShell>
      )}

      {modal === 'notifications' && (
        <ModalShell title="Notification Preferences" onClose={() => setModal(null)}>
          <div className="space-y-3 text-xs">
            <ToggleSetting label="Enable notifications" checked={!!prefs.notifications} onChange={(value) => handlePrefChange('notifications', value)} />
            <ToggleSetting label="Email notifications" checked={!!prefs.emailNotifications} onChange={(value) => handlePrefChange('emailNotifications', value)} />
            <ToggleSetting label="Push notifications" checked={!!prefs.pushNotifications} onChange={(value) => handlePrefChange('pushNotifications', value)} />
            <ToggleSetting label="Appointment reminders" checked={!!prefs.appointmentReminders} onChange={(value) => handlePrefChange('appointmentReminders', value)} />
            <ToggleSetting label="New messages" checked={!!prefs.messageNotifications} onChange={(value) => handlePrefChange('messageNotifications', value)} />
            <ToggleSetting label="System updates" checked={!!prefs.systemUpdates} onChange={(value) => handlePrefChange('systemUpdates', value)} />
            <p className="text-[10px] font-semibold text-green-600">Notification preferences save automatically.</p>
          </div>
        </ModalShell>
      )}

      {modal === 'logout' && (
        <ModalShell title="Confirm Logout" onClose={() => setModal(null)}>
          <p className="mb-4 text-sm text-slate-600">Are you sure you want to sign out of MindMate Admin?</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setModal(null)} className="flex-1 rounded-xl border py-2 text-xs font-bold">
              Cancel
            </button>
            <button type="button" disabled={saving} onClick={handleLogout} className="flex-1 rounded-xl bg-red-600 py-2 text-xs font-bold text-white disabled:opacity-50">
              {saving ? 'Signing out...' : 'Logout'}
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
}

function MenuRow({ icon: Icon, label, description, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50">
      <div className="rounded-lg bg-slate-100 p-2 text-slate-600">
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-bold text-slate-800">{label}</p>
        {description && <p className="text-[10px] text-slate-500">{description}</p>}
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
    </button>
  );
}

function ToggleRow({ icon: Icon, label, checked, onChange, onLabelClick }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-2.5">
      <button type="button" onClick={onLabelClick} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left transition-colors hover:bg-slate-50">
        <Icon className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="truncate text-xs font-semibold text-slate-700">{label}</span>
      </button>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

function ToggleSetting({ label, checked, onChange }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 p-3">
      <span className="font-semibold text-slate-700">{label}</span>
      <Toggle checked={checked} onChange={onChange} />
    </div>
  );
}

function ModalShell({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-100 bg-white shadow-soft-lg">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white p-4">
          <h3 className="font-bold text-slate-800">{title}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 transition-colors hover:bg-slate-50">
            <X className="h-5 w-5 text-slate-400" />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', readOnly = false, required = true }) {
  return (
    <div>
      <label className="text-[10px] font-bold uppercase text-slate-500">{label}</label>
      <input
        type={type}
        required={required}
        readOnly={readOnly}
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-xl border border-slate-100 bg-white px-3 py-2 text-xs text-slate-700 read-only:bg-slate-50"
      />
    </div>
  );
}

function SelectField({ label, value, options, onChange }) {
  return (
    <div>
      <label className="mb-1 block font-semibold text-slate-600">{label}</label>
      <select value={value} onChange={(event) => onChange(event.target.value)} className="w-full rounded-xl border border-slate-100 bg-white px-3 py-2 text-slate-700">
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function AdminProfileThemeStyles() {
  return (
    <style>{`
      .mindmate-admin-dark {
        background: #07140f;
        color: #e5f3ea;
      }
      .mindmate-admin-dark #root,
      .mindmate-admin-dark main,
      .mindmate-admin-dark .bg-\\[\\#f4fbf7\\],
      .mindmate-admin-dark .bg-green-50\\/30 {
        background-color: #07140f !important;
      }
      .mindmate-admin-dark header,
      .mindmate-admin-dark .bg-white {
        background-color: #101b16 !important;
        color: #e5f3ea !important;
        border-color: #23352c !important;
      }
      .mindmate-admin-dark .bg-slate-50,
      .mindmate-admin-dark .hover\\:bg-slate-50:hover,
      .mindmate-admin-dark .hover\\:bg-slate-100:hover {
        background-color: #172820 !important;
      }
      .mindmate-admin-dark .text-slate-800,
      .mindmate-admin-dark .text-slate-700,
      .mindmate-admin-dark .text-slate-600 {
        color: #e5f3ea !important;
      }
      .mindmate-admin-dark .text-slate-500,
      .mindmate-admin-dark .text-slate-400 {
        color: #9fb4a8 !important;
      }
      .mindmate-admin-dark .border,
      .mindmate-admin-dark .border-slate-50,
      .mindmate-admin-dark .border-slate-100 {
        border-color: #23352c !important;
      }
      .mindmate-admin-dark input,
      .mindmate-admin-dark textarea,
      .mindmate-admin-dark select {
        background-color: #0b1511 !important;
        color: #e5f3ea !important;
        border-color: #2d4438 !important;
      }
      .mindmate-admin-dark input::placeholder,
      .mindmate-admin-dark textarea::placeholder {
        color: #8fa398 !important;
      }
      .mindmate-admin-dark .shadow-soft-lg,
      .mindmate-admin-dark .shadow-soft {
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35) !important;
      }
      @media (max-width: 640px) {
        .mindmate-admin-dark .fixed[role='menu'],
        .mindmate-admin-dark [role='menu'] {
          color: #e5f3ea;
        }
      }
    `}</style>
  );
}
