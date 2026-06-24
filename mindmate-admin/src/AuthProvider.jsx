import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from './firebase';

//  Role normalizer 
// Accepts stored lowercase values AND old display-format strings.
export function normalizeRole(raw) {
  if (!raw) return null;
  const r = String(raw).trim().toLowerCase().replace(/\s+/g, '_');
  if (r === 'super_admin') return 'super_admin';
  if (r === 'admin')       return 'admin';
  if (r === 'teacher')     return 'teacher';
  if (r === 'counselor')   return 'counselor';
  return null;
}

//  Safe single-doc fetch 
async function safeGetDoc(ref) {
  try {
    return await getDoc(ref);
  } catch (err) {
    console.warn('[Auth] safeGetDoc skipped:', ref.path, '', err.code || err.message);
    return null;
  }
}

//  Safe collection query 
async function safeGetDocs(q, label) {
  try {
    return await getDocs(q);
  } catch (err) {
    console.warn('[Auth] safeGetDocs skipped:', label, '', err.code || err.message);
    return null;
  }
}

//  Firestore role resolution 
// Each lookup is independent  a permission error on one does NOT abort the rest.
//
// fallbackRole: role to use when NO Firestore document is found.
//   Set to 'teacher' when the user selected the Teacher portal, 'admin' otherwise.
//   This means accounts with no Firestore doc route correctly based on portal selection.
//
// Security note: if an account DOES have a Firestore role, it is always enforced.
//   The fallback only applies when there is no document at all.
export async function resolveUserRole(uid, fallbackRole = 'admin') {
  if (!uid) return fallbackRole;

  console.log('[Auth] Resolving role for uid:', uid, '| portal hint:', fallbackRole);

  //  1. users/{uid}  (teachers & new-style admin accounts) 
  const userSnap = await safeGetDoc(doc(db, 'users', uid));
  if (userSnap?.exists()) {
    const rawRole = userSnap.data()?.role;
    console.log('[Auth] RAW ROLE (users/{uid}):', rawRole);
    const normalized = normalizeRole(rawRole);
    if (normalized) {
      console.log('[Auth] NORMALIZED ROLE:', normalized, '(source: users collection)');
      return normalized;
    }
  }

  //  2. admin_users/{uid}  (alternate admin store) 
  const adminUserSnap = await safeGetDoc(doc(db, 'admin_users', uid));
  if (adminUserSnap?.exists()) {
    const rawRole = adminUserSnap.data()?.role;
    console.log('[Auth] RAW ROLE (admin_users/{uid}):', rawRole);
    const normalized = normalizeRole(rawRole);
    if (normalized) {
      console.log('[Auth] NORMALIZED ROLE:', normalized, '(source: admin_users)');
      return normalized;
    }
  }

  //  3. admins collection  (legacy data  where uid field matches) 
  const adminsSnap = await safeGetDocs(
    query(collection(db, 'admins'), where('uid', '==', uid)),
    'admins'
  );
  if (adminsSnap && !adminsSnap.empty) {
    const rawRole = adminsSnap.docs[0].data()?.role;
    console.log('[Auth] RAW ROLE (admins collection):', rawRole);
    const normalized = normalizeRole(rawRole) || 'admin';
    console.log('[Auth] NORMALIZED ROLE:', normalized, '(source: admins collection)');
    return normalized;
  }

  //  4. counselors collection  (uid or authUid field) 
  const cSnap = await safeGetDocs(
    query(collection(db, 'counselors'), where('uid', '==', uid)),
    'counselors uid'
  );
  if (cSnap && !cSnap.empty) {
    console.log('[Auth] NORMALIZED ROLE: counselor (source: counselors collection)');
    return 'counselor';
  }

  const cSnap2 = await safeGetDocs(
    query(collection(db, 'counselors'), where('authUid', '==', uid)),
    'counselors authUid'
  );
  if (cSnap2 && !cSnap2.empty) {
    console.log('[Auth] NORMALIZED ROLE: counselor (source: counselors/authUid)');
    return 'counselor';
  }

  //  Fallback 
  // No Firestore document found. Use the portal hint supplied by the login form.
  // Admin portal  'admin' | Teacher portal  'teacher'
  console.warn('[Auth] No Firestore role doc found for uid:', uid,
    ' using portal hint fallback:', fallbackRole);
  return fallbackRole;
}

//  Context 
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user,           setUser]           = useState(null);
  const [role,           setRole]           = useState(null);
  const [loading,        setLoading]        = useState(true);
  const [roleError,      setRoleError]      = useState(null);
  const [selectedPortal, setSelectedPortal] = useState(null);

  // portalHintRef: set by the login form BEFORE signInWithEmailAndPassword.
  // Used as the fallback role when no Firestore doc is found.
  // A ref (not state) so the onAuthStateChanged closure always sees the latest value.
  const portalHintRef = useRef('admin');

  // Login form calls this before signing in to declare which portal was selected.
  const setPortalHint = useCallback((hint) => {
    portalHintRef.current = hint || 'admin';
    console.log('[Auth] Portal hint set to:', portalHintRef.current);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        setLoading(true);
        setRoleError(null);

        if (!firebaseUser) {
          setUser(null);
          setRole(null);
          setLoading(false);
          return;
        }

        // Pass current portal hint as fallback so no-doc users route correctly.
        const resolvedRole = await resolveUserRole(
          firebaseUser.uid,
          portalHintRef.current   // 'admin' or 'teacher' based on portal selection
        );

        console.log('[Auth] Final role:', resolvedRole);

        // Expose user + role together so guards always see consistent state
        setUser(firebaseUser);
        setRole(resolvedRole);
        setLoading(false);
      },
      (err) => {
        console.error('[Auth] onAuthStateChanged error:', err);
        setUser(null);
        setRole(null);
        setLoading(false);
      }
    );

    // Safety timeout
    const timeout = setTimeout(() => {
      setLoading((prev) => {
        if (prev) console.warn('[Auth] Loading timed out after 10s');
        return prev ? false : prev;
      });
    }, 10000);

    return () => {
      clearTimeout(timeout);
      unsub();
    };
  }, []);

  const value = {
    user,
    loading,
    role,
    roleError,
    selectedPortal,
    setSelectedPortal,
    setPortalHint,        //  login form uses this before sign-in
    isAuthenticated: !!user,
    isAdmin:         role === 'admin' || role === 'super_admin',
    isTeacher:       role === 'teacher',
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
