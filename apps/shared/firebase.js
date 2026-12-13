import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

// Allow longer retry windows for large video uploads to Firebase Storage
storage.maxUploadRetryTime = 10 * 60 * 1000;
storage.maxOperationRetryTime = 60 * 1000;

const googleProvider = new GoogleAuthProvider();

export const ALLOWED_EMAILS = [
  'omkarjois2003@gmail.com',
  'khushim0605@gmail.com',
];

export function isEmailAllowed(email) {
  if (!email) return false;
  return ALLOWED_EMAILS.includes(email.trim().toLowerCase());
}

export function assertEmailAllowed(email) {
  if (!isEmailAllowed(email)) {
    throw new Error(
      'Access restricted. Only authorized email addresses can use this app.'
    );
  }
}

export async function ensureMemberProfile(user) {
  if (!user) return null;
  if (!isEmailAllowed(user.email)) {
    await signOut(auth);
    throw new Error(
      'Access restricted. Only authorized email addresses can use this app.'
    );
  }
  const ref = doc(db, 'channelMembers', user.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    const data = snap.data();
    // Update lastLoginAt without overwriting role/status
    setDoc(
      ref,
      {
        lastLoginAt: serverTimestamp(),
        email: user.email || data.email || '',
        displayName: user.displayName || data.displayName || '',
      },
      { merge: true }
    ).catch(() => {});
    return { id: snap.id, ...data };
  }

  const profile = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Member'),
    photoURL: user.photoURL || '',
    role: 'member',
    status: 'active',
    createdAt: serverTimestamp(),
    lastLoginAt: serverTimestamp(),
  };

  await setDoc(ref, profile);
  return { id: user.uid, ...profile };
}

export async function isUserAdmin(user, memberProfile) {
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult();
    if (token?.claims?.admin === true) return true;
  } catch {
    // ignore token refresh errors
  }
  return memberProfile?.role === 'admin' && memberProfile?.status !== 'suspended';
}

export function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  if (typeof seconds === 'string') return seconds;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatDate(timestamp) {
  if (!timestamp) return '';
  const date = timestamp?.toDate ? timestamp.toDate() : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export {
  app,
  auth,
  db,
  storage,
  googleProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  onAuthStateChanged,
};
