import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  auth,
  googleProvider,
  ensureMemberProfile,
  assertEmailAllowed,
  isEmailAllowed,
  isUserAdmin,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from '@shared/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [member, setMember] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && !isEmailAllowed(firebaseUser.email)) {
        await signOut(auth);
        setUser(null);
        setMember(null);
        setIsAdmin(false);
        setAuthError(
          'Access restricted. Only authorized email addresses can access CRM Studio.'
        );
        setLoading(false);
        return;
      }

      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const profile = await ensureMemberProfile(firebaseUser);
          setMember(profile);
          const adminFlag = await isUserAdmin(firebaseUser, profile);
          setIsAdmin(adminFlag);
          setAuthError('');
        } catch (err) {
          console.error('Failed to verify admin status:', err);
          setMember(null);
          setIsAdmin(false);
        }
      } else {
        setMember(null);
        setIsAdmin(false);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const signInEmail = (email, password) => {
    assertEmailAllowed(email);
    setAuthError('');
    return signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const signInGoogle = async () => {
    setAuthError('');
    const cred = await signInWithPopup(auth, googleProvider);
    if (!isEmailAllowed(cred.user?.email)) {
      await signOut(auth);
      throw new Error(
        'Access restricted. Only authorized email addresses can access CRM Studio.'
      );
    }
    return cred;
  };

  const logout = () => signOut(auth);

  return (
    <AuthContext.Provider
      value={{
        user,
        member,
        isAdmin,
        authError,
        loading,
        signInEmail,
        signInGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
