import { db } from './firebase';
import { 
  collection, 
  getDocs, 
  doc, 
  addDoc,
  deleteDoc,
  writeBatch 
} from 'firebase/firestore';
import { portfolioData as defaultData } from '../data/portfolioData';

// Helper to create standard URL-friendly ID from title
const generateSlug = (title, year) => {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base}-${year}`;
};

// Fetch all albums and photos, join in-memory, sort, and return them
export const fetchAlbumsFromFirestore = async () => {
  const albumsCol = collection(db, 'albums');
  const photosCol = collection(db, 'photos');

  // Helper promise that rejects after 5 seconds to prevent loader hanging
  const timeoutPromise = new Promise((_, reject) => 
    setTimeout(() => reject(new Error("Database connection timed out. Please check your keys in .env.local and verify your Firestore security rules.")), 5000)
  );

  // Fetch collections concurrently
  const fetchPromise = Promise.all([
    getDocs(albumsCol),
    getDocs(photosCol)
  ]);

  // Race fetching against our 5-second connection timeout
  const [albumsSnap, photosSnap] = await Promise.race([
    fetchPromise,
    timeoutPromise
  ]);
  
  const photosList = [];
  photosSnap.forEach((doc) => {
    photosList.push({ ...doc.data(), id: doc.id });
  });
  
  const joinedAlbums = [];
  albumsSnap.forEach((albumDoc) => {
    const albumData = albumDoc.data();
    // Find matching photos
    const albumPhotos = photosList
      .filter(p => p.albumId === albumDoc.id)
      .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
    
    joinedAlbums.push({
      ...albumData,
      id: albumDoc.id,
      photos: albumPhotos
    });
  });

  // Sort albums by number sequence
  joinedAlbums.sort((a, b) => (a.number || '').localeCompare(b.number || ''));
  return joinedAlbums;
};

// Create a new album and batch save to Firestore
export const createAlbumInFirestore = async (albumInput, currentAlbums) => {
  const albumId = generateSlug(albumInput.title, albumInput.year);
  
  // Check for uniqueness of ID
  const exists = currentAlbums.some(a => a.id === albumId);
  const finalId = exists ? `${albumId}-${Date.now().toString().slice(-4)}` : albumId;

  const nextNum = String(currentAlbums.length + 1).padStart(2, '0');
  
  const newAlbumMeta = {
    id: finalId,
    title: albumInput.title,
    year: albumInput.year,
    genre: albumInput.genre,
    image: albumInput.image,
    description: albumInput.description,
    number: nextNum
  };

  const batch = writeBatch(db);
  
  // Save album meta
  batch.set(doc(db, 'albums', finalId), newAlbumMeta);
  
  // Save photos in separate 'photos' collection
  if (albumInput.photos) {
    albumInput.photos.forEach((photo, idx) => {
      const photoSlug = photo.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      const photoId = `${finalId}_${photoSlug}`;
      const photoData = {
        id: photoId,
        albumId: finalId,
        name: photo.name,
        url: photo.url,
        description: photo.description || '',
        sequence: idx
      };
      batch.set(doc(db, 'photos', photoId), photoData);
    });
  }
  await batch.commit();

  return {
    ...newAlbumMeta,
    photos: albumInput.photos || []
  };
};

// Update an album and rewrite its photo collection in Firestore
export const updateAlbumInFirestore = async (albumId, updatedFields, currentAlbums) => {
  const originalAlbum = currentAlbums.find(a => a.id === albumId);
  if (!originalAlbum) throw new Error("Album not found.");

  const mergedMeta = {
    id: albumId,
    title: updatedFields.title ?? originalAlbum.title,
    year: updatedFields.year ?? originalAlbum.year,
    genre: updatedFields.genre ?? originalAlbum.genre,
    image: updatedFields.image ?? originalAlbum.image,
    description: updatedFields.description ?? originalAlbum.description,
    number: originalAlbum.number
  };

  const updatedPhotosList = updatedFields.photos ?? originalAlbum.photos;

  const batch = writeBatch(db);
  
  // Update parent album document
  batch.set(doc(db, 'albums', albumId), mergedMeta);
  
  // Delete all old photos first
  const photosCol = collection(db, 'photos');
  const photosSnap = await getDocs(photosCol);
  photosSnap.forEach((photoDoc) => {
    if (photoDoc.data().albumId === albumId) {
      batch.delete(doc(db, 'photos', photoDoc.id));
    }
  });
  
  // Write new photos list
  updatedPhotosList.forEach((photo, idx) => {
    const photoSlug = photo.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const photoId = `${albumId}_${photoSlug}`;
    const photoData = {
      id: photoId,
      albumId: albumId,
      name: photo.name,
      url: photo.url,
      description: photo.description || '',
      sequence: idx
    };
    batch.set(doc(db, 'photos', photoId), photoData);
  });
  
  await batch.commit();

  return {
    ...mergedMeta,
    photos: updatedPhotosList
  };
};

// Delete an album and associated photos, then update remaining sequences in Firestore
export const deleteAlbumFromFirestore = async (albumId, currentAlbums) => {
  const batch = writeBatch(db);
  
  // Delete parent album document
  batch.delete(doc(db, 'albums', albumId));
  
  // Delete all photos linking to it
  const photosCol = collection(db, 'photos');
  const photosSnap = await getDocs(photosCol);
  photosSnap.forEach((photoDoc) => {
    if (photoDoc.data().albumId === albumId) {
      batch.delete(doc(db, 'photos', photoDoc.id));
    }
  });
  
  await batch.commit();

  // Filter and re-index sequence list
  const remaining = currentAlbums.filter(a => a.id !== albumId);
  const reindexed = remaining.map((album, idx) => ({
    ...album,
    number: String(idx + 1).padStart(2, '0')
  }));

  // Update Firestore sequence in bulk
  const sequenceBatch = writeBatch(db);
  reindexed.forEach((album) => {
    sequenceBatch.set(doc(db, 'albums', album.id), { number: album.number }, { merge: true });
  });
  await sequenceBatch.commit();

  return reindexed;
};

// Reorder albums sequence numbers in Firestore
export const reorderAlbumsInFirestore = async (newOrderedAlbums) => {
  const reindexed = newOrderedAlbums.map((album, idx) => ({
    ...album,
    number: String(idx + 1).padStart(2, '0')
  }));

  const batch = writeBatch(db);
  reindexed.forEach((album) => {
    batch.set(doc(db, 'albums', album.id), { number: album.number }, { merge: true });
  });
  await batch.commit();

  return reindexed;
};

// Clear database and reseed default album records
export const resetDatabaseToDefaults = async () => {
  const batch = writeBatch(db);
  
  // Clear albums
  const albumsCol = collection(db, 'albums');
  const albumsSnap = await getDocs(albumsCol);
  albumsSnap.forEach((docSnap) => {
    batch.delete(doc(db, 'albums', docSnap.id));
  });
  
  // Clear photos
  const photosCol = collection(db, 'photos');
  const photosSnap = await getDocs(photosCol);
  photosSnap.forEach((docSnap) => {
    batch.delete(doc(db, 'photos', docSnap.id));
  });
  
  await batch.commit();
  
  // Reseed collections
  const seedBatch = writeBatch(db);
  defaultData.forEach((album) => {
    const albumMeta = { ...album };
    delete albumMeta.photos;
    
    seedBatch.set(doc(db, 'albums', album.id), albumMeta);
    
    if (album.photos) {
      album.photos.forEach((photo, idx) => {
        const photoSlug = photo.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const photoId = `${album.id}_${photoSlug}`;
        const photoData = {
          id: photoId,
          albumId: album.id,
          name: photo.name,
          url: photo.url,
          description: photo.description || '',
          sequence: idx
        };
        seedBatch.set(doc(db, 'photos', photoId), photoData);
      });
    }
  });
  await seedBatch.commit();

  return defaultData;
};

// Extract YouTube video ID from various link formats (watch, shorts, embed, youtu.be, or raw ID)
export const extractYoutubeId = (url) => {
  if (!url) return '';
  const trimmed = url.trim();
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
  const match = trimmed.match(regExp);
  if (match && match[1]) {
    return match[1];
  }
  if (trimmed.length === 11 && !trimmed.includes('/') && !trimmed.includes('.')) {
    return trimmed;
  }
  return '';
};

export const defaultVideos = [
  {
    id: 'vid-nagarhole-expedition',
    title: 'Nagarhole Monsoon Wildlife Expedition',
    youtubeUrl: 'https://www.youtube.com/watch?v=ysz5S6PUM-U',
    youtubeId: 'ysz5S6PUM-U',
    thumbnail: 'https://img.youtube.com/vi/ysz5S6PUM-U/hqdefault.jpg',
    genre: 'Wildlife Expedition',
    year: '2025',
    description: 'Traversing the dense emerald rainforests of Nagarhole during peak monsoon season documenting apex predators.',
    sequence: 0,
    number: '01'
  },
  {
    id: 'vid-bandipur-story',
    title: 'Shadows of Bandipur: In Search of Leopards',
    youtubeUrl: 'https://www.youtube.com/watch?v=LXb3EKWsInQ',
    youtubeId: 'LXb3EKWsInQ',
    thumbnail: 'https://img.youtube.com/vi/LXb3EKWsInQ/hqdefault.jpg',
    genre: 'Documentary',
    year: '2024',
    description: 'A deep dive into the dry deciduous timberland of Bandipur National Park tracking elusive big cats.',
    sequence: 1,
    number: '02'
  }
];

// Fetch all videos from Firestore
export const fetchVideosFromFirestore = async () => {
  const videosCol = collection(db, 'videos');
  
  try {
    const videosSnap = await getDocs(videosCol);
    const videoList = [];
    videosSnap.forEach((docSnap) => {
      videoList.push({ ...docSnap.data(), id: docSnap.id });
    });

    if (videoList.length === 0) {
      return defaultVideos;
    }

    videoList.sort((a, b) => (a.number || '').localeCompare(b.number || ''));
    return videoList;
  } catch (err) {
    console.warn("Could not fetch videos from Firestore, falling back to default data:", err);
    return defaultVideos;
  }
};

// Create a new video in Firestore
export const createVideoInFirestore = async (videoInput, currentVideos) => {
  const videoId = generateSlug(videoInput.title, videoInput.year || '2026');
  const exists = currentVideos.some(v => v.id === videoId);
  const finalId = exists ? `${videoId}-${Date.now().toString().slice(-4)}` : videoId;
  const nextNum = String(currentVideos.length + 1).padStart(2, '0');

  const youtubeUrl = videoInput.youtubeUrl || '';
  const youtubeId = extractYoutubeId(youtubeUrl);
  const defaultThumb = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : '';

  const newVideoData = {
    id: finalId,
    title: videoInput.title,
    youtubeUrl: youtubeUrl,
    youtubeId: youtubeId,
    instagramUrl: videoInput.instagramUrl || '',
    thumbnail: videoInput.thumbnail || defaultThumb || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1200',
    genre: videoInput.genre || 'Film',
    year: videoInput.year || new Date().getFullYear().toString(),
    description: videoInput.description || '',
    number: nextNum,
    createdAt: new Date().toISOString()
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'videos', finalId), newVideoData);
  await batch.commit();

  return newVideoData;
};

// Update an existing video in Firestore
export const updateVideoInFirestore = async (videoId, updatedFields, currentVideos) => {
  const original = currentVideos.find(v => v.id === videoId);
  if (!original) throw new Error("Video record not found.");

  const youtubeUrl = updatedFields.youtubeUrl !== undefined ? updatedFields.youtubeUrl : (original.youtubeUrl || '');
  const youtubeId = extractYoutubeId(youtubeUrl);
  const defaultThumb = youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : '';

  const mergedMeta = {
    id: videoId,
    title: updatedFields.title ?? original.title,
    youtubeUrl: youtubeUrl,
    youtubeId: youtubeId,
    instagramUrl: updatedFields.instagramUrl !== undefined ? updatedFields.instagramUrl : (original.instagramUrl || ''),
    thumbnail: updatedFields.thumbnail ?? (original.thumbnail || defaultThumb),
    genre: updatedFields.genre ?? original.genre,
    year: updatedFields.year ?? original.year,
    description: updatedFields.description ?? original.description,
    number: original.number
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'videos', videoId), mergedMeta);
  await batch.commit();

  return mergedMeta;
};

// Delete video from Firestore
export const deleteVideoFromFirestore = async (videoId, currentVideos) => {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'videos', videoId));
  await batch.commit();

  const remaining = currentVideos.filter(v => v.id !== videoId);
  const reindexed = remaining.map((vid, idx) => ({
    ...vid,
    number: String(idx + 1).padStart(2, '0')
  }));

  const sequenceBatch = writeBatch(db);
  reindexed.forEach((vid) => {
    sequenceBatch.set(doc(db, 'videos', vid.id), { number: vid.number }, { merge: true });
  });
  await sequenceBatch.commit();

  return reindexed;
};

// Reorder videos sequence list
export const reorderVideosInFirestore = async (newOrderedVideos) => {
  const reindexed = newOrderedVideos.map((vid, idx) => ({
    ...vid,
    number: String(idx + 1).padStart(2, '0')
  }));

  const batch = writeBatch(db);
  reindexed.forEach((vid) => {
    batch.set(doc(db, 'videos', vid.id), { number: vid.number }, { merge: true });
  });
  await batch.commit();

  return reindexed;
};

// Save contact inquiry message to Firestore
export const saveContactMessageInFirestore = async (messageData) => {
  const messagesCol = collection(db, 'messages');
  const newMessage = {
    name: messageData.name,
    email: messageData.email,
    subject: messageData.subject,
    message: messageData.message,
    createdAt: new Date().toISOString(),
    read: false
  };
  const docRef = await addDoc(messagesCol, newMessage);
  return { id: docRef.id, ...newMessage };
};

// Fetch contact inquiry messages from Firestore for Admin CRM
export const fetchContactMessagesFromFirestore = async () => {
  const messagesCol = collection(db, 'messages');
  try {
    const snap = await getDocs(messagesCol);
    const list = [];
    snap.forEach(docSnap => {
      list.push({ id: docSnap.id, ...docSnap.data() });
    });
    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return list;
  } catch (err) {
    console.warn("Could not fetch messages from Firestore:", err);
    return [];
  }
};

// Delete message from Firestore
export const deleteContactMessageFromFirestore = async (messageId) => {
  await deleteDoc(doc(db, 'messages', messageId));
};
