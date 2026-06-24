import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';

// Lazy-load heavy admin App to keep initial bundle small
import AdminLoginPage      from './AdminLoginPage';
import AdminLoadingScreen  from './AdminLoadingScreen';
import RequireAdmin        from './RequireAdmin';
import RequireTeacher      from './RequireTeacher';
import App                 from './App';

// Teacher portal
import TeacherLayout          from './TeacherLayout';
import TeacherDashboardPage   from './TeacherDashboardPage';
import TeacherMessagesPage    from './TeacherMessagesPage';
import TeacherNewReferralPage from './TeacherNewReferralPage';
import TeacherMyReferralsPage from './TeacherMyReferralsPage';
import TeacherDraftsPage      from './TeacherDraftsPage';
import TeacherArchivedPage    from './TeacherArchivedPage';

//  LoginRoute 
function LoginRoute() {
  const { user, loading, role } = useAuth();
  const location = useLocation();

  // 1. Auth still initializing  show loading, do NOT redirect
  if (loading) return <AdminLoadingScreen message="Checking your session" />;

  // 2. Signed in but role resolving (safety net)
  if (user && role === null) return <AdminLoadingScreen message="Loading your account" />;

  // 3. role='unknown' means AuthProvider couldn't find a Firestore doc.
  //    Show the login page  AdminLoginPage's useEffect will sign out + show error.
  if (user && role === 'unknown') return <AdminLoginPage />;

  // 4. Already signed in with a valid role  redirect to correct dashboard
  if (user && role) {
    const fromPath = location.state?.from;
    const isUsableFrom = fromPath && fromPath !== '/login' && fromPath !== '/';

    if (role === 'admin' || role === 'super_admin') {
      const target = isUsableFrom ? fromPath : '/';
      console.log('REDIRECTING TO (admin):', target);
      return <Navigate to={target} replace />;
    }
    if (role === 'teacher') {
      const target = (isUsableFrom && fromPath.startsWith('/teacher')) ? fromPath : '/teacher/dashboard';
      console.log('REDIRECTING TO (teacher):', target);
      return <Navigate to={target} replace />;
    }
    if (role === 'counselor') {
      console.log('REDIRECTING TO (counselor):', '/');
      return <Navigate to="/" replace />;
    }
    // Anything else  show login to avoid loops
    return <AdminLoginPage />;
  }

  // 5. Not signed in  show login page
  return <AdminLoginPage />;
}

//  AppRouter 
export default function AppRouter() {
  return (
    <Routes>
      {/*  Public  */}
      <Route path="/login" element={<LoginRoute />} />

      {/*  Admin portal  */}
      {/* Both "/" and "/dashboard" resolve to the admin App */}
      <Route
        path="/"
        element={
          <RequireAdmin>
            <App />
          </RequireAdmin>
        }
      />
      <Route
        path="/self-assessments"
        element={
          <RequireAdmin>
            <App />
          </RequireAdmin>
        }
      />
      {[
        '/appointments',
        '/student-chat',
        '/mindspace-management',
        '/student-case-profiles',
        '/student-case-profiles/:studentId',
        '/mood-insights',
        '/journal-entries',
        '/users',
        '/counselors',
        '/sage-content-library',
      ].map((path) => (
        <Route
          key={path}
          path={path}
          element={
            <RequireAdmin>
              <App />
            </RequireAdmin>
          }
        />
      ))}
      <Route
        path="/dashboard"
        element={
          <RequireAdmin>
            <App />
          </RequireAdmin>
        }
      />

      {/*  Teacher portal  */}
      <Route
        path="/teacher"
        element={
          <RequireTeacher>
            <TeacherLayout />
          </RequireTeacher>
        }
      >
        {/* /teacher  redirect to /teacher/dashboard */}
        <Route index element={<Navigate to="/teacher/dashboard" replace />} />
        <Route path="dashboard"    element={<TeacherDashboardPage />}   />
        <Route path="messages"     element={<TeacherMessagesPage />}    />
        <Route path="new-referral" element={<TeacherNewReferralPage />} />
        <Route path="my-referrals" element={<TeacherMyReferralsPage />} />
        <Route path="drafts"       element={<TeacherDraftsPage />}      />
        <Route path="archived"     element={<TeacherArchivedPage />}    />
      </Route>

      {/*  Catch-all  */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
