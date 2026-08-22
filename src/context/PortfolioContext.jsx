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
  reorderVideosInFirestore
} from '../services/portfolioService';

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const [albums, setAlbums] = useState([]);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load portfolios and videos on mount
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [joinedAlbums, fetchedVideos] = await Promise.all([
          fetchAlbumsFromFirestore(),
          fetchVideosFromFirestore()
        ]);
        setAlbums(joinedAlbums);
        setVideos(fetchedVideos);
        setError(null);
      } catch (err) {
        console.error("Error fetching database content:", err);
        setError(err.message || "Failed to load database content.");
        setAlbums([]);
        setVideos([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Add a new album
  const addAlbum = async (albumInput) => {
    setLoading(true);
    try {
      const newAlbum = await createAlbumInFirestore(albumInput, albums);
      setAlbums((prev) => [...prev, newAlbum]);
      return newAlbum;
    } catch (err) {
      console.error("Error adding new album:", err);
      setError("Failed to create new album.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Update existing album
  const updateAlbum = async (albumId, updatedFields) => {
    setLoading(true);
    try {
      const updatedAlbum = await updateAlbumInFirestore(albumId, updatedFields, albums);
      setAlbums((prev) => prev.map(a => a.id === albumId ? updatedAlbum : a));
    } catch (err) {
      console.error("Error updating album:", err);
      setError("Failed to save album updates.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Delete album
  const deleteAlbum = async (albumId) => {
    setLoading(true);
    try {
      const updatedAlbums = await deleteAlbumFromFirestore(albumId, albums);
      setAlbums(updatedAlbums);
    } catch (err) {
      console.error("Error deleting album:", err);
      setError("Failed to delete album.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Reorder albums sequence list
  const reorderAlbums = async (newOrderedAlbums) => {
    setLoading(true);
    try {
      const updatedAlbums = await reorderAlbumsInFirestore(newOrderedAlbums);
      setAlbums(updatedAlbums);
    } catch (err) {
      console.error("Error reordering albums:", err);
      setError("Failed to save custom layout sequence.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // --- VIDEO HANDLERS ---
  const addVideo = async (videoInput) => {
    setLoading(true);
    try {
      const newVid = await createVideoInFirestore(videoInput, videos);
      setVideos((prev) => [...prev, newVid]);
      return newVid;
    } catch (err) {
      console.error("Error adding new video:", err);
      setError("Failed to add video.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const updateVideo = async (videoId, updatedFields) => {
    setLoading(true);
    try {
      const updatedVid = await updateVideoInFirestore(videoId, updatedFields, videos);
      setVideos((prev) => prev.map(v => v.id === videoId ? updatedVid : v));
    } catch (err) {
      console.error("Error updating video:", err);
      setError("Failed to update video.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const deleteVideo = async (videoId) => {
    setLoading(true);
    try {
      const updatedVideos = await deleteVideoFromFirestore(videoId, videos);
      setVideos(updatedVideos);
    } catch (err) {
      console.error("Error deleting video:", err);
      setError("Failed to delete video.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const reorderVideos = async (newOrderedVideos) => {
    setLoading(true);
    try {
      const updatedVideos = await reorderVideosInFirestore(newOrderedVideos);
      setVideos(updatedVideos);
    } catch (err) {
      console.error("Error reordering videos:", err);
      setError("Failed to reorder videos.");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Reset database back to original defaults
  const resetToDefaultData = async () => {
    setLoading(true);
    try {
      const defaultAlbums = await resetDatabaseToDefaults();
      setAlbums(defaultAlbums);
      setError(null);
    } catch (err) {
      console.error("Error resetting database:", err);
      setError("Failed to perform database seed reset.");
      throw err;
    } finally {
      setLoading(false);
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
        resetToDefaultData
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
