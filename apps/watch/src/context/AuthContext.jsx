import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  auth,
  googleProvider,
  ensureMemberProfile,
  assertEmailAllowed,
  isEmailAllowed,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from '@shared/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [member, setMember] = useState(null);
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser && !isEmailAllowed(firebaseUser.email)) {
        await signOut(auth);
        setUser(null);
        setMember(null);
        setAuthError(
          'Access restricted. Only authorized email addresses can use Watch.'
        );
        setLoading(false);
        return;
      }

      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const profile = await ensureMemberProfile(firebaseUser);
          setMember(profile);
          setAuthError('');
        } catch (err) {
          console.error('Failed to load member profile:', err);
          setMember(null);
        }
      } else {
        setMember(null);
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

  const signUpEmail = async (email, password, displayName) => {
    assertEmailAllowed(email);
    setAuthError('');
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (displayName) {
      await updateProfile(cred.user, { displayName });
    }
    const profile = await ensureMemberProfile(cred.user);
    setMember(profile);
    return cred;
  };

  const signInGoogle = async () => {
    setAuthError('');
    const cred = await signInWithPopup(auth, googleProvider);
    if (!isEmailAllowed(cred.user?.email)) {
      await signOut(auth);
      throw new Error(
        'Access restricted. Only authorized email addresses can use Watch.'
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
        authError,
        loading,
        isSuspended: member?.status === 'suspended',
        signInEmail,
        signUpEmail,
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
