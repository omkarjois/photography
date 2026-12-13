import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  deleteDoc,
  query,
  where,
  serverTimestamp,
  updateDoc,
  increment,
} from 'firebase/firestore';
import { db } from '@shared/firebase';

function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? 0 : d.getTime();
}

export async function fetchPublishedVideos() {
  const q = query(
    collection(db, 'channelVideos'),
    where('published', '==', true)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function fetchVideoById(videoId) {
  const snap = await getDoc(doc(db, 'channelVideos', videoId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function incrementVideoViews(videoId) {
  try {
    await updateDoc(doc(db, 'channelVideos', videoId), {
      views: increment(1),
    });
  } catch {
    // non-fatal if member lacks update permission on video doc
  }
}

export async function fetchComments(videoId) {
  const q = query(
    collection(db, 'channelComments'),
    where('videoId', '==', videoId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function addComment({ videoId, text, user }) {
  const payload = {
    videoId,
    text: text.trim(),
    authorId: user.uid,
    authorName: user.displayName || user.email?.split('@')[0] || 'Member',
    authorPhoto: user.photoURL || '',
    createdAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, 'channelComments'), payload);
  return { id: ref.id, ...payload, createdAt: new Date() };
}

export async function removeComment(commentId) {
  await deleteDoc(doc(db, 'channelComments', commentId));
}

export async function fetchPublishedAlbums() {
  const q = query(
    collection(db, 'channelAlbums'),
    where('published', '==', true)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
}

export async function fetchAlbumWithPhotos(albumId) {
  const [albumSnap, photosSnap] = await Promise.all([
    getDoc(doc(db, 'channelAlbums', albumId)),
    getDocs(
      query(
        collection(db, 'channelPhotos'),
        where('albumId', '==', albumId)
      )
    ),
  ]);
  if (!albumSnap.exists()) return null;
  return {
    id: albumSnap.id,
    ...albumSnap.data(),
    photos: photosSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)),
  };
}

export function getEmbedUrl(url) {
  if (!url) return null;
  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    return `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`;
  }
  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  }
  return null;
}
