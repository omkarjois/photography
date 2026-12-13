import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  fetchAlbumsFromFirestore, 
  createAlbumInFirestore, 
  updateAlbumInFirestore, 
  deleteAlbumFromFirestore, 
  reorderAlbumsInFirestore, 
  resetDatabaseToDefaults,
  fetchVideosFromFirestore,
  createVideoInFirestore,
  updateVideoInFirestore,
  deleteVideoFromFirestore,
  reorderVideosInFirestore,
  getInitialPortfolioData
} from '../services/portfolioService';

import { portfolioData as defaultData } from './portfolioData';

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const [albums, setAlbums] = useState(() => defaultData || []);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeMode, setActiveMode] = useState('spiral'); // 'spiral' (default) | 'film'

  // Load portfolios and videos on mount
  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      try {
        const [joinedAlbums, fetchedVideos] = await getInitialPortfolioData();
        if (isMounted) {
          if (joinedAlbums && joinedAlbums.length > 0) {
            setAlbums(joinedAlbums);
          } else {
            setAlbums(defaultData || []);
          }
          if (fetchedVideos) {
            setVideos(fetchedVideos);
          }
          setError(null);
        }
      } catch (err) {
        console.warn("Could not load from live cloud Firestore:", err);
        if (isMounted) {
          setError(err.message || "Could not connect to Firebase database.");
          setAlbums(defaultData || []);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Add a new album (background sync, no page unmount)
  const addAlbum = async (albumInput) => {
    try {
      const newAlbum = await createAlbumInFirestore(albumInput, albums);
      setAlbums((prev) => [...prev, newAlbum]);
      return newAlbum;
    } catch (err) {
      console.error("Error adding new album:", err);
      setError("Failed to create new album.");
      throw err;
    }
  };

  // Update existing album (background sync, no page unmount)
  const updateAlbum = async (albumId, updatedFields) => {
    try {
      const updatedAlbum = await updateAlbumInFirestore(albumId, updatedFields, albums);
      setAlbums((prev) => prev.map(a => a.id === albumId ? updatedAlbum : a));
    } catch (err) {
      console.error("Error updating album:", err);
      setError("Failed to save album updates.");
      throw err;
    }
  };

  // Delete album (background sync, no page unmount)
  const deleteAlbum = async (albumId) => {
    try {
      const updatedAlbums = await deleteAlbumFromFirestore(albumId, albums);
      setAlbums(updatedAlbums);
    } catch (err) {
      console.error("Error deleting album:", err);
      setError("Failed to delete album.");
      throw err;
    }
  };

  // Reorder albums sequence list (Optimistic UI + Background sync)
  const reorderAlbums = async (newOrderedAlbums) => {
    // 1. Instantly update UI optimistically
    const previousAlbums = [...albums];
    setAlbums(newOrderedAlbums);

    // 2. Persist to Firestore in the background
    try {
      const updatedAlbums = await reorderAlbumsInFirestore(newOrderedAlbums);
      if (updatedAlbums && updatedAlbums.length > 0) {
        setAlbums(updatedAlbums);
      }
    } catch (err) {
      console.error("Error reordering albums in background:", err);
      // Revert to previous state if write failed
      setAlbums(previousAlbums);
      setError("Failed to save custom layout sequence.");
      throw err;
    }
  };

  // --- VIDEO HANDLERS ---
  const addVideo = async (videoInput) => {
    try {
      const newVid = await createVideoInFirestore(videoInput, videos);
      setVideos((prev) => [...prev, newVid]);
      return newVid;
    } catch (err) {
      console.error("Error adding new video:", err);
      setError("Failed to add video.");
      throw err;
    }
  };

  const updateVideo = async (videoId, updatedFields) => {
    try {
      const updatedVid = await updateVideoInFirestore(videoId, updatedFields, videos);
      setVideos((prev) => prev.map(v => v.id === videoId ? updatedVid : v));
    } catch (err) {
      console.error("Error updating video:", err);
      setError("Failed to update video.");
      throw err;
    }
  };

  const deleteVideo = async (videoId) => {
    try {
      const updatedVideos = await deleteVideoFromFirestore(videoId, videos);
      setVideos(updatedVideos);
    } catch (err) {
      console.error("Error deleting video:", err);
      setError("Failed to delete video.");
      throw err;
    }
  };

  // Reorder videos sequence list (Optimistic UI + Background sync)
  const reorderVideos = async (newOrderedVideos) => {
    // 1. Instantly update UI optimistically
    const previousVideos = [...videos];
    setVideos(newOrderedVideos);

    // 2. Persist to Firestore in the background
    try {
      const updatedVideos = await reorderVideosInFirestore(newOrderedVideos);
      if (updatedVideos && updatedVideos.length > 0) {
        setVideos(updatedVideos);
      }
    } catch (err) {
      console.error("Error reordering videos in background:", err);
      // Revert to previous state if write failed
      setVideos(previousVideos);
      setError("Failed to reorder videos.");
      throw err;
    }
  };

  // Reset database back to original defaults
  const resetToDefaultData = async () => {
    try {
      const defaultAlbums = await resetDatabaseToDefaults();
      setAlbums(defaultAlbums);
      setError(null);
    } catch (err) {
      console.error("Error resetting database:", err);
      setError("Failed to perform database seed reset.");
      throw err;
    }
  };

  return (
    <PortfolioContext.Provider
      value={{
        albums,
        videos,
        loading,
        error,
        isDemoMode: false,
        addAlbum,
        updateAlbum,
        deleteAlbum,
        reorderAlbums,
        addVideo,
        updateVideo,
        deleteVideo,
        reorderVideos,
        resetToDefaultData,
        activeMode,
        setActiveMode
      }}
    >
      {children}
    </PortfolioContext.Provider>
  );
}

export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
}
