import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  ChevronDown,
  UserCog,
  GraduationCap,
} from 'lucide-react';
import MindMateLogo from './MindMateLogo';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  signOut,
} from 'firebase/auth';
import { auth } from './firebase';
import { useAuth } from './AuthProvider';
import AdminLoadingScreen from './AdminLoadingScreen';
import LoginWellnessBackground from './LoginWellnessBackground';

const REMEMBER_KEY = 'mindmate_remember_email';
const PORTAL_KEY   = 'mindmate_last_portal';

function friendlyAuthError(code) {
  const map = {
    'auth/invalid-email':          'Please enter a valid email address.',
    'auth/user-disabled':          'This account has been disabled.',
    'auth/user-not-found':         'No account found with this email.',
    'auth/wrong-password':         'Incorrect password. Please try again.',
    'auth/invalid-credential':     'Invalid email or password.',
    'auth/too-many-requests':      'Too many attempts. Please wait and try again.',
    'auth/network-request-failed': 'Network error. Check your connection.',
  };
  return map[code] || 'Sign in failed. Please check your credentials.';
}

// Portal definitions
const PORTALS = [
  {
    id: 'admin',
    label: 'Admin',
    description: 'Administrator, counselor or super admin',
    icon: UserCog,
    // counselor is also included  they access admin dashboard with limited tabs
    allowedRoles: ['admin', 'super_admin', 'counselor'],
    redirect: '/',
  },
  {
    id: 'teacher',
    label: 'Teacher',
    description: 'Faculty / referral portal',
    icon: GraduationCap,
    allowedRoles: ['teacher'],
    redirect: '/teacher/dashboard',
  },
];

export default function LoginPage() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { user, loading: authLoading, role, roleError, selectedPortal, setSelectedPortal, setPortalHint } = useAuth();

  const [email,          setEmail]          = useState('');
  const [password,       setPassword]       = useState('');
  const [showPassword,   setShowPassword]   = useState(false);
  const [rememberMe,     setRememberMe]     = useState(false);
  const [submitting,     setSubmitting]     = useState(false);
  const [error,          setError]          = useState('');
  const [info,           setInfo]           = useState('');
  const [resetSending,   setResetSending]   = useState(false);
  const [portalOpen,     setPortalOpen]     = useState(false);
  const [awaitingRole,   setAwaitingRole]   = useState(false); // true after sign-in, before role resolves

  // Restore remembered email & portal on mount
  useEffect(() => {
    const saved = localStorage.getItem(REMEMBER_KEY);
    if (saved) { setEmail(saved); setRememberMe(true); }
    const savedPortal = localStorage.getItem(PORTAL_KEY) || 'admin';
    const match = PORTALS.find(p => p.id === savedPortal);
    if (match) setSelectedPortal(match.id);
    else setSelectedPortal('admin');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Show error if AuthProvider found a role error (e.g. account has no role doc)
  useEffect(() => {
    if (roleError) setError(roleError);
  }, [roleError]);

  //  Post-login redirect logic 
  // Fires after AuthProvider fully resolves: user + role both set, loading false.
  useEffect(() => {
    if (!awaitingRole) return; // only run after a submit attempt
    if (authLoading)  return; // still resolving

    if (!user) {
      // Sign-in failed for some reason not caught in handleSubmit
      setAwaitingRole(false);
      setSubmitting(false);
      if (!error) setError('Sign in failed. Please try again.');
      return;
    }

    if (!role) {
      // Role still resolving  wait
      return;
    }

    const portal = PORTALS.find(p => p.id === selectedPortal);
    if (!portal) {
      setError('Please select a portal (Admin or Teacher).');
      setAwaitingRole(false);
      setSubmitting(false);
      return;
    }

    // Role vs portal mismatch  only fires when Firestore returned a REAL role
    // that conflicts with the selected portal. Fallback roles always match because
    // AuthProvider uses the portal hint as the fallback.
    if (!portal.allowedRoles.includes(role)) {
      setError(
        `Unauthorized access. Your account (role: "${role}") does not match ` +
        `the selected portal ("${portal.label}"). Please select the correct portal.`
      );
      signOut(auth).catch(() => {});
      setAwaitingRole(false);
      setSubmitting(false);
      return;
    }

    //  Role matches portal  redirect
    const from = location.state?.from;
    const safeFrom = from && from !== '/login' && from !== '/' ? from : null;
    const targetRoute = safeFrom || portal.redirect;
    console.log('[Login] Redirecting to:', targetRoute, '| role:', role, '| portal:', selectedPortal);
    setAwaitingRole(false);
    setSubmitting(false);
    navigate(targetRoute, { replace: true });
  }, [awaitingRole, authLoading, user, role, selectedPortal, navigate, location.state, error]);

  //  Already-logged-in redirect (page refresh on /login) 
  useEffect(() => {
    if (authLoading || awaitingRole) return;
    if (!user || !role) return;

    const portal = PORTALS.find(p => p.allowedRoles.includes(role));
    if (portal) {
      console.log('[Login] Already logged in  redirecting to:', portal.redirect, '| role:', role);
      navigate(portal.redirect, { replace: true });
    }
    // If no portal found, just show the login form  don't sign out or loop
  }, [authLoading, user, role, awaitingRole, navigate]);

  // While initially checking session
  if (authLoading && !awaitingRole) {
    return <AdminLoadingScreen message="Checking your session" />;
  }

  const currentPortal = PORTALS.find(p => p.id === selectedPortal) || PORTALS[0];

  const handlePortalSelect = (portal) => {
    setSelectedPortal(portal.id);
    localStorage.setItem(PORTAL_KEY, portal.id);
    setPortalOpen(false);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (!selectedPortal) {
      setError('Please select a portal (Admin or Teacher) before signing in.');
      return;
    }

    setSubmitting(true);

    try {
      // Set persistence BEFORE sign-in
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );

      // Remember email if requested
      if (rememberMe) {
        localStorage.setItem(REMEMBER_KEY, email.trim());
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }

      //  KEY FIX: tell AuthProvider which portal was selected BEFORE signing in.
      // This is used as the fallback role when no Firestore document is found.
      // Teacher portal  role fallback = 'teacher'
      // Admin portal    role fallback = 'admin'
      setPortalHint(selectedPortal);

      await signInWithEmailAndPassword(auth, email.trim(), password);

      // Flag that we are waiting for AuthProvider to resolve role
      // The useEffect above will handle the redirect once role is loaded
      setAwaitingRole(true);

      // Note: do NOT navigate here  wait for role resolution in useEffect

    } catch (err) {
      setError(friendlyAuthError(err?.code) || err?.message || 'Sign in failed.');
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setInfo('');
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Enter your email above, then tap Forgot Password.');
      return;
    }
    setResetSending(true);
    try {
      await sendPasswordResetEmail(auth, trimmed);
      setInfo('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(friendlyAuthError(err?.code) || err?.message || 'Could not send reset email.');
    } finally {
      setResetSending(false);
    }
  };

  // Show loading screen while awaiting role resolution after sign-in
  if (awaitingRole || (submitting && authLoading)) {
    return <AdminLoadingScreen message="Verifying your account" />;
  }

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <LoginWellnessBackground />

      <div className="w-full max-w-md relative z-10 flex flex-col items-center">
        <div className="text-center mb-6 sm:mb-8 animate-in fade-in duration-700">
          <MindMateLogo size={72} rounded="2xl" ring className="mb-4 shadow-xl shadow-green-600/15" />
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 tracking-tight drop-shadow-sm">
            MindMate Portal
          </h1>
          <p className="text-sm text-slate-600 mt-1 font-medium">
            Mental wellness management system
          </p>
        </div>

        <div className="mm-login-glass w-full rounded-3xl p-6 sm:p-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
          <h2 className="text-lg font-bold text-slate-800 mb-5">Sign in to continue</h2>

          {/* Portal Selector */}
          <div className="mb-5">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Select Portal
            </label>
            <div className="relative">
              <button
                type="button"
                onClick={() => setPortalOpen(v => !v)}
                className="w-full flex items-center justify-between pl-4 pr-3 py-3 bg-white/80 border border-slate-100 rounded-xl text-sm font-semibold text-slate-700 outline-none hover:border-green-300 focus:border-green-300 focus:ring-4 focus:ring-green-100 transition-all"
                id="portal-selector"
              >
                <span className="flex items-center gap-2">
                  <currentPortal.icon className="w-4 h-4 text-green-600 shrink-0" />
                  <span>{currentPortal.label}</span>
                  <span className="text-xs font-normal text-slate-400 hidden sm:inline"> {currentPortal.description}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${portalOpen ? 'rotate-180' : ''}`} />
              </button>

              {portalOpen && (
                <div className="absolute top-full mt-1 left-0 right-0 bg-white rounded-xl border border-slate-100 shadow-xl z-50 overflow-hidden">
                  {PORTALS.map(portal => (
                    <button
                      key={portal.id}
                      type="button"
                      onClick={() => handlePortalSelect(portal)}
                      className={`w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-green-50 transition-colors ${
                        selectedPortal === portal.id ? 'bg-green-50 text-green-700' : 'text-slate-700'
                      }`}
                      id={`portal-option-${portal.id}`}
                    >
                      <portal.icon className="w-4 h-4 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">{portal.label}</p>
                        <p className="text-xs text-slate-400">{portal.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@mindmate.org"
                  className="w-full pl-10 pr-4 py-3 bg-white/80 border border-slate-100 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-green-300 focus:ring-4 focus:ring-green-100 transition-all"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  className="w-full pl-10 pr-11 py-3 bg-white/80 border border-slate-100 rounded-xl text-sm font-medium outline-none focus:bg-white focus:border-green-300 focus:ring-4 focus:ring-green-100 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="remember-me"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-green-600 focus:ring-green-500"
                />
                <span className="text-xs font-semibold text-slate-600">Remember Me</span>
              </label>
              <button
                type="button"
                disabled={resetSending || submitting}
                onClick={handleForgotPassword}
                className="text-xs font-bold text-green-600 hover:text-green-700 disabled:opacity-50"
              >
                {resetSending ? 'Sending' : 'Forgot Password?'}
              </button>
            </div>

            {error && (
              <div className="text-xs font-semibold text-red-600 bg-red-50/90 border border-red-100 rounded-xl px-3 py-2.5">
                {error}
              </div>
            )}
            {info && (
              <div className="text-xs font-semibold text-green-700 bg-green-50/90 border border-green-100 rounded-xl px-3 py-2.5">
                {info}
              </div>
            )}

            <button
              type="submit"
              id="login-submit"
              disabled={submitting}
              className="w-full py-3.5 bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-bold rounded-xl text-sm shadow-lg shadow-green-600/20 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing in
                </>
              ) : (
                `Sign In as ${currentPortal.label}`
              )}
            </button>
          </form>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200/80" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase tracking-widest">
              <span className="bg-transparent px-2 text-slate-400 font-bold">secured by</span>
            </div>
          </div>

          <p className="text-[10px] text-center text-slate-500 leading-relaxed flex items-center justify-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-green-600 shrink-0" />
            Authorized MindMate personnel only. Unauthorized access is prohibited.
          </p>
        </div>

        <p className="mt-8 text-[11px] text-slate-400 font-medium relative z-10">
           2026 MindMate. All rights reserved.
        </p>
      </div>
    </div>
  );
}
