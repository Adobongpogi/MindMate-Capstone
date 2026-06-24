import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, reload } from 'firebase/auth';
import { auth } from '../utils/firebase';

const AuthContext = createContext({
  user: null,
  loading: true,
  refreshUser: async () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        await reload(firebaseUser);
      } catch (error) {
        console.warn('[AuthContext] user reload failed:', error?.code || error?.message);
      }

      const refreshedUser = auth.currentUser || firebaseUser;
      console.log('[AuthContext] user.email:', refreshedUser?.email);
      console.log('[AuthContext] user.emailVerified:', firebaseUser?.emailVerified);
      console.log('[AuthContext] auth.currentUser.emailVerified:', auth.currentUser?.emailVerified);
      setUser(refreshedUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const refreshUser = useCallback(async () => {
    if (!auth.currentUser) return null;

    await reload(auth.currentUser);
    console.log('[AuthContext.refreshUser] user.email:', auth.currentUser?.email);
    console.log('[AuthContext.refreshUser] user.emailVerified:', auth.currentUser?.emailVerified);
    console.log('[AuthContext.refreshUser] auth.currentUser.emailVerified:', auth.currentUser?.emailVerified);
    setUser(auth.currentUser);
    return auth.currentUser;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
