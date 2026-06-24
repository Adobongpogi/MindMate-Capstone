import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import AdminLoadingScreen from './AdminLoadingScreen';

/**
 * RequireTeacher
 * Protects teacher-only routes (role: teacher).
 *
 * Guard logic:
 *   loading === true   LoadingScreen (don't redirect yet)
 *   !user              /login
 *   role === null      LoadingScreen (still resolving)
 *   role === 'teacher'  render children
 *   else               /login?error=unauthorized
 */
export default function RequireTeacher({ children }) {
  const { user, loading, role } = useAuth();
  const location = useLocation();

  // 1. Auth is still initializing
  if (loading) {
    return <AdminLoadingScreen message="Checking your session" />;
  }

  // 2. Not signed in
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // 3. Signed in but role not yet resolved (safety net)
  if (role === null) {
    return <AdminLoadingScreen message="Loading your account" />;
  }

  // 4. Role check
  if (role === 'teacher') {
    return children;
  }

  // 5. Wrong role
  console.warn(`RequireTeacher: access denied for role "${role}"`);
  return (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname, error: 'unauthorized' }}
    />
  );
}
