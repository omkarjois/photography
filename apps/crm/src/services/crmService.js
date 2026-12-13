import {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch,
  increment,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { db, storage } from '@shared/firebase';

export function startAssetUpload(file, folder, onProgress) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type || undefined,
  });

  const promise = new Promise((resolve, reject) => {
    task.on(
      'state_changed',
      (snap) => {
        if (onProgress) {
          const pct = snap.totalBytes
            ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100)
            : 0;
          onProgress({
            pct,
            transferred: snap.bytesTransferred,
            total: snap.totalBytes,
          });
        }
      },
      reject,
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);
        resolve({ url, storagePath });
      }
    );
  });

  return {
    promise,
    cancel: () => task.cancel(),
    storagePath,
  };
}

export async function uploadAsset(file, folder, onProgress) {
  const { promise } = startAssetUpload(file, folder, (info) => {
    if (onProgress) onProgress(info.pct);
  });
  const result = await promise;
  return result.url;
}

export async function deleteAssetByPath(storagePath) {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    // Non-fatal if file was already removed externally
    console.warn('Could not delete storage object:', storagePath, err?.message);
  }
}

// Videos
export async function listVideos() {
  const snap = await getDocs(
    query(collection(db, 'channelVideos'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createVideo(data) {
  const payload = {
    title: data.title.trim(),
    description: data.description?.trim() || '',
    videoUrl: data.videoUrl.trim(),
    thumbnailUrl: data.thumbnailUrl?.trim() || '',
    category: data.category?.trim() || 'General',
    duration: data.duration?.trim() || '',
    tags: data.tags || [],
    published: Boolean(data.published),
    views: 0,
    ...(data.storagePath ? { storagePath: data.storagePath } : {}),
    ...(data.thumbnailStoragePath
      ? { thumbnailStoragePath: data.thumbnailStoragePath }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, 'channelVideos'), payload);
  return { id: docRef.id, ...payload, createdAt: new Date() };
}

export async function updateVideo(videoId, data) {
  await updateDoc(doc(db, 'channelVideos', videoId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteVideo(video) {
  const videoId = typeof video === 'string' ? video : video.id;
  await deleteDoc(doc(db, 'channelVideos', videoId));
  if (typeof video === 'object' && video) {
    await Promise.all([
      deleteAssetByPath(video.storagePath),
      deleteAssetByPath(video.thumbnailStoragePath),
    ]);
  }
}

// Albums & Photos
export async function listAlbums() {
  const snap = await getDocs(
    query(collection(db, 'channelAlbums'), orderBy('createdAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function createAlbum(data) {
  const payload = {
    title: data.title.trim(),
    description: data.description?.trim() || '',
    coverUrl: data.coverUrl?.trim() || '',
    category: data.category?.trim() || 'Photography',
    location: data.location?.trim() || '',
    year: data.year?.trim() || String(new Date().getFullYear()),
    published: Boolean(data.published),
    photoCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, 'channelAlbums'), payload);
  return { id: docRef.id, ...payload, createdAt: new Date() };
}

export async function updateAlbum(albumId, data) {
  await updateDoc(doc(db, 'channelAlbums', albumId), {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteAlbum(albumId) {
  const photosSnap = await getDocs(
    query(collection(db, 'channelPhotos'), where('albumId', '==', albumId))
  );
  const batch = writeBatch(db);
  photosSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, 'channelAlbums', albumId));
  await batch.commit();
}

export async function listAlbumPhotos(albumId) {
  const snap = await getDocs(
    query(collection(db, 'channelPhotos'), where('albumId', '==', albumId))
  );
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
}

export async function addPhotoToAlbum(albumId, data) {
  const payload = {
    albumId,
    title: data.title?.trim() || '',
    caption: data.caption?.trim() || '',
    url: data.url.trim(),
    sequence: data.sequence ?? Date.now(),
    createdAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, 'channelPhotos'), payload);
  await updateDoc(doc(db, 'channelAlbums', albumId), {
    photoCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  return { id: docRef.id, ...payload };
}

export async function deletePhotoFromAlbum(albumId, photoId) {
  await deleteDoc(doc(db, 'channelPhotos', photoId));
  await updateDoc(doc(db, 'channelAlbums', albumId), {
    photoCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
}

// Members
export async function listMembers() {
  const snap = await getDocs(collection(db, 'channelMembers'));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function updateMember(uid, data) {
  await setDoc(doc(db, 'channelMembers', uid), data, { merge: true });
}
