import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import AdminLoadingScreen from './AdminLoadingScreen';

/**
 * RequireAdmin
 * Protects admin routes (role: admin | super_admin | counselor).
 * Counselors also use the admin dashboard with limited tabs (original behavior).
 *
 * Guard logic:
 *   loading === true                LoadingScreen (don't redirect yet)
 *   !user                           /login
 *   role === null                   LoadingScreen (still resolving)
 *   role is admin/super_admin/counselor  render children
 *   else                            /login with unauthorized state
 */
export default function RequireAdmin({ children }) {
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

  // 4. Role check  counselors use admin dashboard with limited tab permissions
  if (role === 'admin' || role === 'super_admin' || role === 'counselor') {
    return children;
  }

  // 5. Wrong role (including 'unknown' when no Firestore doc was found)
  console.warn(`RequireAdmin: access denied for role "${role}"`);
  return (
    <Navigate
      to="/login"
      replace
      state={{ from: location.pathname, error: 'unauthorized', role }}
    />
  );
}
