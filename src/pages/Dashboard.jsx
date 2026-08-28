import React, { useState, useEffect, useRef } from 'react';
import { useGallery } from '../context/useGallery';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { compressAndResizeImage } from '../utils/imageCompressor';
import { uploadImage, uploadVideo } from '../services/storage';
import { extractYoutubeId, fetchContactMessagesFromFirestore, deleteContactMessageFromFirestore } from '../services/portfolioService';
import { formatBytes } from '../utils/videoCompressor';
import MediaLibrary from '../components/gallery/MediaLibrary';
import SEO from '../components/common/SEO';
import { soundFx } from '../utils/audioEffects';
import { 
  Plus, 
  Trash2, 
  Edit, 
  ArrowUp, 
  ArrowDown, 
  Upload as UploadIcon, 
  Check, 
  ArrowLeft, 
  X, 
  FileImage, 
  RefreshCw, 
  Video, 
  Sparkles, 
  Lock, 
  GripVertical,
  Play
} from 'lucide-react';

export default function Dashboard() {
  const { 
    albums, 
    videos = [],
    loading, 
    error, 
    addAlbum, 
    updateAlbum, 
    deleteAlbum, 
    reorderAlbums,
    addVideo,
    updateVideo,
    deleteVideo,
    reorderVideos,
    resetToDefaultData 
  } = useGallery();

  const navigate = useNavigate();

  // Authentication check on mount
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return sessionStorage.getItem('wildlens_authenticated') === 'true';
  });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
    }
  }, [isAuthenticated, navigate]);

  // Section Tab State ('albums' vs 'videos' vs 'inquiries' vs 'library')
  const [activeTab, setActiveTab] = useState('albums');

  // Inquiries / Messages State
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const loadContactMessages = async () => {
    setLoadingMessages(true);
    const msgs = await fetchContactMessagesFromFirestore();
    setMessages(msgs);
    setLoadingMessages(false);
  };

  useEffect(() => {
    loadContactMessages();
  }, []);

  const handleDeleteMessage = async (msgId) => {
    if (!window.confirm('Delete this inquiry message?')) return;
    try {
      soundFx.playClick();
      await deleteContactMessageFromFirestore(msgId);
      setMessages(prev => prev.filter(m => m.id !== msgId));
    } catch (err) {
      alert('Failed to delete message: ' + err.message);
    }
  };

  // Drag and drop state for albums, videos, and photos
  const isDraggingRef = useRef(false);
  const [draggedAlbumIndex, setDraggedAlbumIndex] = useState(null);
  const [dragOverAlbumIndex, setDragOverAlbumIndex] = useState(null);

  const [draggedVideoIndex, setDraggedVideoIndex] = useState(null);
  const [dragOverVideoIndex, setDragOverVideoIndex] = useState(null);

  const [draggedPhotoIndex, setDraggedPhotoIndex] = useState(null);
  const [dragOverPhotoIndex, setDragOverPhotoIndex] = useState(null);

  const handleAlbumDrop = async (sourceIdx, targetIdx) => {
    if (sourceIdx === null || targetIdx === null || sourceIdx === targetIdx) return;
    soundFx.playClick();
    const updated = [...albums];
    const [moved] = updated.splice(sourceIdx, 1);
    updated.splice(targetIdx, 0, moved);
    setDraggedAlbumIndex(null);
    setDragOverAlbumIndex(null);
    try {
      await reorderAlbums(updated);
    } catch (err) {
      console.error("Failed to reorder albums via drag:", err);
    }
  };

  const handleVideoDrop = async (sourceIdx, targetIdx) => {
    if (sourceIdx === null || targetIdx === null || sourceIdx === targetIdx) return;
    soundFx.playClick();
    const updated = [...videos];
    const [moved] = updated.splice(sourceIdx, 1);
    updated.splice(targetIdx, 0, moved);
    setDraggedVideoIndex(null);
    setDragOverVideoIndex(null);
    try {
      await reorderVideos(updated);
    } catch (err) {
      console.error("Failed to reorder videos via drag:", err);
    }
  };

  const handlePhotoDrop = (sourceIdx, targetIdx) => {
    if (sourceIdx === null || targetIdx === null || sourceIdx === targetIdx) return;
    soundFx.playClick();
    const updated = [...photos];
    const [moved] = updated.splice(sourceIdx, 1);
    updated.splice(targetIdx, 0, moved);
    setDraggedPhotoIndex(null);
    setDragOverPhotoIndex(null);
    setPhotos(updated);
  };

  // Dashboard / Album Editor States
  const [isEditing, setIsEditing] = useState(false);
  const [editAlbumId, setEditAlbumId] = useState(null);

  // Video Editor States
  const [isEditingVideo, setIsEditingVideo] = useState(false);
  const [editVideoId, setEditVideoId] = useState(null);
  const [vTitle, setVTitle] = useState('');
  const [vVideoUrl, setVVideoUrl] = useState('');
  const [vVideoUploading, setVVideoUploading] = useState(false);
  const [vVideoProgress, setVVideoProgress] = useState(null);
  const [vVideoUploadError, setVVideoUploadError] = useState('');
  const [vOriginalSize, setVOriginalSize] = useState(0);
  const [vCompressedSize, setVCompressedSize] = useState(0);
  const [vCompressionRatio, setVCompressionRatio] = useState(0);
  const [vYoutubeUrl, setVYoutubeUrl] = useState('');
  const [vInstagramUrl, setVInstagramUrl] = useState('');
  const [vThumbnail, setVThumbnail] = useState('');
  const [vThumbnailUploading, setVThumbnailUploading] = useState(false);
  const [vThumbnailUploadError, setVThumbnailUploadError] = useState('');
  const [vGenre, setVGenre] = useState('');
  const [vYear, setVYear] = useState('');
  const [vDescription, setVDescription] = useState('');
  const [vSaving, setVSaving] = useState(false);
  const [vFormError, setVFormError] = useState('');
  
  // Album Form States
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('');
  const [genre, setGenre] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [photos, setPhotos] = useState([]);

  // Form local status
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const [photoUploadingIndex, setPhotoUploadingIndex] = useState(null);
  const [coverUploadError, setCoverUploadError] = useState('');
  const [photoUploadErrors, setPhotoUploadErrors] = useState({});

  const handleLogout = () => {
    soundFx.playClick();
    sessionStorage.removeItem('wildlens_authenticated');
    setIsAuthenticated(false);
    navigate('/login');
  };

  // Open editor to create new album
  const handleCreateNew = () => {
    soundFx.playClick();
    setEditAlbumId(null);
    setTitle('');
    setYear(new Date().getFullYear().toString());
    setGenre('wildlife');
    setDescription('');
    setCoverImage('');
    setPhotos([]);
    setFormError('');
    setIsEditing(true);
  };

  // Open editor to modify album
  const handleEditClick = (album) => {
    soundFx.playClick();
    setEditAlbumId(album.id);
    setTitle(album.title || '');
    setYear(album.year || '');
    setGenre(album.genre || '');
    setDescription(album.description || '');
    setCoverImage(album.image || '');
    setPhotos(album.photos ? JSON.parse(JSON.stringify(album.photos)) : []);
    setFormError('');
    setIsEditing(true);
  };

  // Generate clean slug IDs for uploads
  const getAlbumId = () => {
    const base = (title || 'untitled')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return `${base}-${year || '2026'}`;
  };

  const getPhotoId = (photo, index) => {
    const name = photo.name || `photo-${index + 1}`;
    return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  };

  // Upload cover image
  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCoverUploading(true);
    setCoverUploadError('');
    try {
      const albumId = getAlbumId();
      const uploadUrl = await uploadImage(file, `albums/${albumId}`, 'cover');
      setCoverImage(uploadUrl);
    } catch (err) {
      console.error(err);
      setCoverUploadError('Upload failed: ' + (err.message || err.toString()));
    } finally {
      setCoverUploading(false);
    }
  };

  // Upload individual story photo
  const handlePhotoUpload = async (e, index) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoUploadingIndex(index);
    setPhotoUploadErrors(prev => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    try {
      const albumId = getAlbumId();
      const photoId = getPhotoId(photos[index] || { name: '' }, index);
      const uploadUrl = await uploadImage(file, `albums/${albumId}/photos`, photoId);
      const updatedPhotos = [...photos];
      updatedPhotos[index].url = uploadUrl;
      setPhotos(updatedPhotos);
    } catch (err) {
      console.error(err);
      setPhotoUploadErrors(prev => ({
        ...prev,
        [index]: 'Upload failed: ' + (err.message || err.toString())
      }));
    } finally {
      setPhotoUploadingIndex(null);
    }
  };

  const handleAddPhoto = () => {
    soundFx.playClick();
    setPhotos([...photos, { name: '', url: '', description: '' }]);
  };

  const handleRemovePhoto = (index) => {
    soundFx.playClick();
    setPhotos(photos.filter((_, idx) => idx !== index));
  };

  const handlePhotoChange = (index, field, value) => {
    const updatedPhotos = [...photos];
    updatedPhotos[index][field] = value;
    setPhotos(updatedPhotos);
  };

  const handleMovePhoto = (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === photos.length - 1) return;

    soundFx.playClick();
    const newPhotos = [...photos];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const temp = newPhotos[index];
    newPhotos[index] = newPhotos[targetIndex];
    newPhotos[targetIndex] = temp;
    setPhotos(newPhotos);
  };

  // Album Save Action
  const handleSaveAlbum = async (e) => {
    e.preventDefault();
    if (!title.trim() || !year.trim() || !genre.trim() || !coverImage.trim() || !description.trim()) {
      setFormError('All main story fields are required.');
      return;
    }

    for (let i = 0; i < photos.length; i++) {
      if (!photos[i].name.trim() || !photos[i].url.trim()) {
        setFormError(`Photo #${i + 1} requires a name and image source.`);
        return;
      }
    }

    setIsSaving(true);
    setFormError('');
    try {
      const albumData = {
        title: title.trim(),
        year: year.trim(),
        genre: genre.trim(),
        image: coverImage.trim(),
        description: description.trim(),
        photos: photos.map(p => ({
          name: p.name.trim(),
          url: p.url.trim(),
          description: p.description?.trim() || ''
        }))
      };

      if (editAlbumId) {
        await updateAlbum(editAlbumId, albumData);
      } else {
        await addAlbum(albumData);
      }
      soundFx.playClick();
      setIsEditing(false);
    } catch (err) {
      console.error(err);
      setFormError('Failed to save story: ' + (err.message || err.toString()));
    } finally {
      setIsSaving(false);
    }
  };

  const handleMoveAlbum = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === albums.length - 1) return;

    soundFx.playClick();
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const reorderedList = [...albums];
    const temp = reorderedList[index];
    reorderedList[index] = reorderedList[targetIndex];
    reorderedList[targetIndex] = temp;

    try {
      await reorderAlbums(reorderedList);
    } catch (err) {
      alert("Failed to update story sequence.");
    }
  };

  const handleDeleteClick = async (albumId, albumTitle) => {
    if (window.confirm(`Delete the story "${albumTitle}"?`)) {
      try {
        soundFx.playClick();
        await deleteAlbum(albumId);
      } catch (err) {
        alert("Failed to delete story.");
      }
    }
  };

  // Reset database back to default seed
  const handleResetData = async () => {
    if (window.confirm("Seed default portfolio data to cloud database?")) {
      try {
        soundFx.playClick();
        await resetToDefaultData();
        alert("Database seeded successfully.");
      } catch (err) {
        alert("Reset failed: " + err.message);
      }
    }
  };

  // --- VIDEO HANDLERS ---
  const handleCreateNewVideo = () => {
    soundFx.playClick();
    setEditVideoId(null);
    setVTitle('');
    setVVideoUrl('');
    setVYoutubeUrl('');
    setVInstagramUrl('');
    setVThumbnail('');
    setVGenre('wildlife');
    setVYear(new Date().getFullYear().toString());
    setVDescription('');
    setVOriginalSize(0);
    setVCompressedSize(0);
    setVCompressionRatio(0);
    setVFormError('');
    setIsEditingVideo(true);
  };

  const handleEditVideoClick = (vid) => {
    soundFx.playClick();
    setEditVideoId(vid.id);
    setVTitle(vid.title || '');
    setVVideoUrl(vid.videoUrl || '');
    setVYoutubeUrl(vid.youtubeUrl || '');
    setVInstagramUrl(vid.instagramUrl || '');
    setVThumbnail(vid.thumbnail || '');
    setVGenre(vid.genre || '');
    setVYear(vid.year || '');
    setVDescription(vid.description || '');
    setVOriginalSize(vid.originalSize || 0);
    setVCompressedSize(vid.compressedSize || 0);
    setVCompressionRatio(vid.compressionRatio || 0);
    setVFormError('');
    setIsEditingVideo(true);
  };

  const handleCustomThumbnailUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setVThumbnailUploading(true);
    setVThumbnailUploadError('');
    try {
      const vidSlug = (vTitle || 'film').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
      const uploadUrl = await uploadImage(file, `videos/${vidSlug}`, 'custom-thumb');
      setVThumbnail(uploadUrl);
    } catch (err) {
      console.error(err);
      setVThumbnailUploadError('Thumbnail upload failed: ' + (err.message || err.toString()));
    } finally {
      setVThumbnailUploading(false);
    }
  };

  const handleDirectVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setVVideoUploading(true);
    setVVideoUploadError('');
    setVVideoProgress({ phase: 'compressing', percent: 0 });

    try {
      const vidSlug = (vTitle || 'film').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
      const uploadUrl = await uploadVideo(
        file,
        `videos/${vidSlug}`,
        'stream_720p',
        (progress) => {
          setVVideoProgress(progress);
        }
      );

      setVVideoUrl(uploadUrl);
      if (file.size) setVOriginalSize(file.size);
      if (uploadUrl) {
        setVCompressedSize(file.size);
      }
    } catch (err) {
      console.error(err);
      setVVideoUploadError('Video processing failed: ' + (err.message || err.toString()));
    } finally {
      setVVideoUploading(false);
      setVVideoProgress(null);
    }
  };

  const handleSaveVideo = async (e) => {
    e.preventDefault();
    if (!vTitle.trim()) {
      setVFormError('Title is required.');
      return;
    }
    if (!vVideoUrl.trim() && !vYoutubeUrl.trim() && !vInstagramUrl.trim()) {
      setVFormError('Please provide a direct video, YouTube URL, or Instagram link.');
      return;
    }

    setVSaving(true);
    setVFormError('');
    try {
      const videoData = {
        title: vTitle.trim(),
        videoUrl: vVideoUrl.trim(),
        youtubeUrl: vYoutubeUrl.trim(),
        instagramUrl: vInstagramUrl.trim(),
        thumbnail: vThumbnail.trim(),
        genre: vGenre.trim() || 'wildlife',
        year: vYear.trim() || new Date().getFullYear().toString(),
        description: vDescription.trim(),
        originalSize: vOriginalSize,
        compressedSize: vCompressedSize,
        compressionRatio: vCompressionRatio
      };

      if (editVideoId) {
        await updateVideo(editVideoId, videoData);
      } else {
        await addVideo(videoData);
      }
      soundFx.playClick();
      setIsEditingVideo(false);
    } catch (err) {
      console.error(err);
      setVFormError('Failed to save film: ' + (err.message || err.toString()));
    } finally {
      setVSaving(false);
    }
  };

  const handleDeleteVideoClick = async (videoId, videoTitle) => {
    if (window.confirm(`Delete the film "${videoTitle}"?`)) {
      try {
        soundFx.playClick();
        await deleteVideo(videoId);
      } catch (err) {
        alert("Failed to delete film.");
      }
    }
  };

  const handleMoveVideo = async (index, direction) => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === videos.length - 1) return;

    soundFx.playClick();
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    const reorderedList = [...videos];
    const temp = reorderedList[index];
    reorderedList[index] = reorderedList[targetIndex];
    reorderedList[targetIndex] = temp;

    try {
      await reorderVideos(reorderedList);
    } catch (err) {
      alert("Failed to update film sequence.");
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  if (loading && albums.length === 0 && videos.length === 0) {
    return (
      <div className="w-full h-screen bg-[#000000] text-white flex flex-col justify-center items-center select-none">
        <RefreshCw className="w-5 h-5 animate-spin text-white/40 mb-3" />
        <span className="text-xs font-medium lowercase text-white/40 tracking-tight">syncing studio...</span>
      </div>
    );
  }

  const tabs = [
    { id: 'albums', label: `works (${albums.length})` },
    { id: 'videos', label: `films (${videos.length})` },
    { id: 'library', label: 'storage' },
    { id: 'inquiries', label: `inquiries (${messages.length})` }
  ];

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden pt-24 md:pt-28 pb-36 px-4 sm:px-8 md:px-12 lg:px-16 overscroll-contain bg-[#000000] text-white selection:bg-white selection:text-black">
      <SEO 
        title="studio | omkar jois" 
        description="Portfolio & Media Content Management System." 
        path="/upload" 
      />

      {/* Atmospheric Ambient Lighting */}
      <div className="fixed top-0 left-1/3 w-[800px] h-[400px] bg-white/[0.015] rounded-full blur-[160px] pointer-events-none -z-10" />
      <div className="fixed bottom-0 right-1/4 w-[600px] h-[350px] bg-white/[0.01] rounded-full blur-[140px] pointer-events-none -z-10" />

      <div className="w-full max-w-[1700px] mx-auto space-y-8">
        
        {/* NAVBAR-MATCHING PILL NAVIGATION BAR (ZERO BORDERS) */}
        <div className="flex items-center justify-between flex-wrap gap-4 pb-2">
          {/* Section Selector Pills */}
          <div className="flex flex-wrap items-center gap-2 p-1 bg-white/[0.04] backdrop-blur-2xl rounded-full">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    soundFx.playClick();
                    setActiveTab(tab.id);
                    setIsEditing(false);
                    setIsEditingVideo(false);
                    if (tab.id === 'inquiries') loadContactMessages();
                  }}
                  className={`relative px-5 h-10 rounded-full text-xs sm:text-sm font-semibold tracking-tight lowercase transition-all duration-300 flex items-center gap-2 cursor-pointer ${
                    isActive 
                      ? 'bg-white text-black shadow-lg scale-100' 
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <span>{tab.label}</span>
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-black block" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Action Pills */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleResetData}
              title="Seed default data to cloud database"
              className="h-10 px-4 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-white/60 hover:text-white text-xs sm:text-sm font-semibold lowercase tracking-tight transition-all duration-300 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>reseed</span>
            </button>

            <button
              onClick={() => {
                soundFx.playClick();
                navigate('/');
              }}
              className="h-10 px-5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] text-white/80 hover:text-white text-xs sm:text-sm font-semibold lowercase tracking-tight transition-all duration-300 flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>website</span>
            </button>

            <button
              onClick={handleLogout}
              className="h-10 px-5 rounded-full bg-white/[0.04] hover:bg-red-500/20 text-white/60 hover:text-red-400 text-xs sm:text-sm font-semibold lowercase tracking-tight transition-all duration-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>lock</span>
            </button>
          </div>
        </div>

        {/* Live Error / Offline Notice */}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-rose-500/10 p-6 rounded-3xl text-xs text-rose-300 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 backdrop-blur-xl"
          >
            <div className="flex items-start gap-3">
              <span className="w-2 h-2 bg-rose-500 rounded-full animate-ping mt-1 shrink-0" />
              <div>
                <span className="font-semibold block text-white text-sm lowercase mb-0.5">database notice</span>
                <span className="text-white/70 font-light">{error}</span>
              </div>
            </div>
            <button
              onClick={handleResetData}
              className="bg-white text-black font-semibold text-xs lowercase px-5 h-9 rounded-full hover:bg-white/90 active:scale-95 transition-all cursor-pointer shrink-0 shadow-lg"
            >
              push initial data to cloud
            </button>
          </motion.div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: MEDIA STORAGE LIBRARY                                   */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'library' && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <MediaLibrary />
          </motion.div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: INQUIRIES & CONTACT MESSAGES                           */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'inquiries' && (
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="space-y-6"
          >
            <div className="flex justify-between items-center">
              <div>
                <span className="text-xs font-semibold lowercase text-white/40 block">client messages</span>
                <h2 className="text-2xl font-medium tracking-tight text-white lowercase">inquiries ({messages.length})</h2>
              </div>
              <button
                onClick={loadContactMessages}
                className="h-10 px-5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-white text-xs sm:text-sm font-semibold lowercase tracking-tight flex items-center gap-2 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMessages ? 'animate-spin' : ''}`} /> refresh
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {messages.length === 0 ? (
                <div className="col-span-full py-24 text-center text-sm font-medium text-white/30 lowercase">
                  no inquiry messages received yet.
                </div>
              ) : (
                messages.map((msg) => (
                  <motion.div 
                    key={msg.id} 
                    layout
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="p-6 sm:p-8 bg-white/[0.03] hover:bg-white/[0.05] rounded-3xl backdrop-blur-xl transition-all duration-300 space-y-4 shadow-xl"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-base font-semibold text-white block lowercase">{msg.name}</span>
                        <a href={`mailto:${msg.email}`} className="text-xs text-white/50 hover:text-white lowercase underline transition-colors">
                          {msg.email}
                        </a>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] text-white/35 font-mono">
                          {msg.createdAt ? new Date(msg.createdAt).toLocaleDateString() : ''}
                        </span>
                        <button
                          onClick={() => handleDeleteMessage(msg.id)}
                          className="w-9 h-9 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-full flex items-center justify-center transition-all cursor-pointer hover:scale-110"
                          title="Delete message"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-white/60 lowercase block">
                        subject: {msg.subject || 'general inquiry'}
                      </span>
                      <div className="text-xs sm:text-sm text-white/80 font-light leading-relaxed whitespace-pre-wrap bg-black/40 p-5 rounded-2xl">
                        {msg.message}
                      </div>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: VIDEOS & FILMS                                         */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'videos' && (
          !isEditingVideo ? (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-xs font-semibold lowercase text-white/40 block">cinema stream</span>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-white lowercase">films ({videos.length})</h2>
                </div>
                <button
                  onClick={handleCreateNewVideo}
                  className="h-10 px-6 rounded-full bg-white text-black font-semibold text-xs sm:text-sm lowercase tracking-tight hover:bg-white/90 active:scale-95 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-black" /> add film
                </button>
              </div>

              {/* FLUID RESPONSIVE VIDEO CARDS GRID (NO BORDERS) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {videos.length === 0 ? (
                  <div className="col-span-full py-28 text-center text-sm font-medium text-white/30 lowercase">
                    no films in catalog. click "add film" to start.
                  </div>
                ) : (
                  videos.map((vid, idx) => {
                    const youtubeId = extractYoutubeId(vid.youtubeUrl) || vid.youtubeId;
                    const thumb = (youtubeId && youtubeId !== 'dQw4w9WgXcQ') 
                      ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` 
                      : (vid.thumbnail && !vid.thumbnail.includes('dQw4w9WgXcQ') ? vid.thumbnail : '');

                    return (
                      <motion.div 
                        key={vid.id} 
                        layout
                        draggable={true}
                        onDragStart={(e) => {
                          isDraggingRef.current = true;
                          setDraggedVideoIndex(idx);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDragEnter={() => setDragOverVideoIndex(idx)}
                        onDragEnd={() => {
                          setTimeout(() => { isDraggingRef.current = false; }, 60);
                          setDraggedVideoIndex(null);
                          setDragOverVideoIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleVideoDrop(draggedVideoIndex, idx);
                        }}
                        onClick={() => {
                          if (!isDraggingRef.current) {
                            handleEditVideoClick(vid);
                          }
                        }}
                        className={`group relative rounded-3xl p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 flex flex-col justify-between cursor-pointer shadow-2xl ${
                          draggedVideoIndex === idx 
                            ? 'opacity-25 scale-95 bg-white/[0.02]' 
                            : dragOverVideoIndex === idx 
                            ? 'bg-white/[0.12] -translate-y-2 shadow-[0_20px_40px_rgba(255,255,255,0.12)]' 
                            : 'bg-white/[0.03] hover:bg-white/[0.07] hover:-translate-y-1.5'
                        }`}
                      >
                        <div>
                          {/* Media Thumbnail Viewport */}
                          <div className="w-full aspect-[16/10] bg-neutral-950 rounded-2xl overflow-hidden relative mb-4">
                            {thumb ? (
                              <img 
                                src={thumb} 
                                alt={vid.title} 
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out" 
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-white/20 bg-black/60">
                                <Video className="w-8 h-8" />
                              </div>
                            )}

                            {/* Floating Top Drag Handle & Sequence Badge */}
                            <div className="absolute top-3 left-3 flex items-center gap-2">
                              <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white/80 lowercase">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                            </div>

                            <div 
                              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white/40 group-hover:text-white cursor-grab active:cursor-grabbing hover:bg-black/90 transition-all"
                              title="Drag to reorder"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <GripVertical className="w-4 h-4" />
                            </div>
                          </div>

                          {/* Film Meta details */}
                          <div className="space-y-2">
                            <h3 className="text-lg font-semibold tracking-tight text-white group-hover:text-white transition-colors lowercase truncate">
                              {vid.title}
                            </h3>
                            
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-3 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/70 lowercase">
                                {vid.genre || 'wildlife'}
                              </span>
                              <span className="px-3 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/50 lowercase">
                                {vid.year || '2026'}
                              </span>
                              {vid.videoUrl && (
                                <span className="px-3 py-0.5 rounded-full bg-emerald-500/20 text-[11px] font-medium text-emerald-300 lowercase">
                                  720p hd
                                </span>
                              )}
                              {vid.youtubeUrl && (
                                <span className="px-3 py-0.5 rounded-full bg-red-500/20 text-[11px] font-medium text-red-300 lowercase">
                                  youtube
                                </span>
                              )}
                              {vid.instagramUrl && (
                                <span className="px-3 py-0.5 rounded-full bg-pink-500/20 text-[11px] font-medium text-pink-300 lowercase">
                                  instagram
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Card Footer Actions */}
                        <div className="flex items-center justify-between pt-5 mt-4 border-t border-white/[0.04]">
                          <div className="flex items-center gap-1">
                            <button
                              disabled={idx === 0}
                              onClick={(e) => { e.stopPropagation(); handleMoveVideo(idx, 'up'); }}
                              className={`w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-all cursor-pointer ${idx === 0 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                              title="Move Up"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              disabled={idx === videos.length - 1}
                              onClick={(e) => { e.stopPropagation(); handleMoveVideo(idx, 'down'); }}
                              className={`w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-all cursor-pointer ${idx === videos.length - 1 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                              title="Move Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={(e) => { e.stopPropagation(); handleEditVideoClick(vid); }}
                              className="px-3.5 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-xs font-semibold lowercase text-white transition-all cursor-pointer"
                            >
                              edit
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDeleteVideoClick(vid.id, vid.title); }}
                              className="w-8 h-8 rounded-full bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition-all cursor-pointer"
                              title="Delete film"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </motion.div>
          ) : (
            /* ULTRA-WIDE FILM EDITOR MODAL (NO BORDERS) */
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-[1500px] mx-auto bg-neutral-950/95 backdrop-blur-3xl rounded-[2.5rem] p-6 sm:p-10 md:p-14 shadow-[0_30px_100px_rgba(0,0,0,0.9)] relative"
            >
              <div className="flex justify-between items-center pb-6 mb-8">
                <div>
                  <span className="text-xs font-semibold lowercase text-white/40 block">film studio</span>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-white lowercase">
                    {editVideoId ? `edit film: ${vTitle}` : 'create new film'}
                  </h2>
                </div>
                <button
                  onClick={() => setIsEditingVideo(false)}
                  className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/70 hover:text-white transition-all hover:scale-110 cursor-pointer"
                  title="Close editor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveVideo} className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Left Metadata Inputs */}
                  <div className="lg:col-span-2 space-y-6">
                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">film title</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Spirit of the Rainforest"
                        value={vTitle}
                        onChange={(e) => setVTitle(e.target.value)}
                        className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-4 text-sm text-white placeholder-white/20 outline-none transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold lowercase text-white/50 mb-2">year</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 2026"
                          value={vYear}
                          onChange={(e) => setVYear(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-3.5 text-sm text-white placeholder-white/20 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold lowercase text-white/50 mb-2">genre</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. wildlife cinema"
                          value={vGenre}
                          onChange={(e) => setVGenre(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-3.5 text-sm text-white placeholder-white/20 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">film narrative</label>
                      <textarea
                        rows={4}
                        placeholder="Describe the filming expedition, behind-the-scenes conditions, habitat, wildlife details..."
                        value={vDescription}
                        onChange={(e) => setVDescription(e.target.value)}
                        className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-4 text-sm text-white placeholder-white/20 outline-none transition-all resize-y leading-relaxed font-light"
                      />
                    </div>
                  </div>

                  {/* Right Thumbnail & Upload Details */}
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">preview thumbnail</label>
                      <div className="w-full aspect-[16/10] bg-black/60 rounded-2xl overflow-hidden flex items-center justify-center relative mb-3">
                        {vThumbnail ? (
                          <img src={vThumbnail} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-4 text-white/20">
                            <Video className="w-8 h-8 mx-auto mb-2" />
                            <span className="text-xs lowercase">custom thumbnail</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="paste thumbnail url"
                          value={vThumbnail.startsWith('data:') ? '' : vThumbnail}
                          onChange={(e) => setVThumbnail(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/20 outline-none transition-all"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          id="custom-thumb-upload"
                          onChange={handleCustomThumbnailUpload}
                          className="hidden"
                        />
                        <label
                          htmlFor="custom-thumb-upload"
                          className="w-full bg-white/[0.05] hover:bg-white/[0.1] py-2.5 rounded-xl text-xs font-semibold lowercase flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          {vThumbnailUploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UploadIcon className="w-3.5 h-3.5" />}
                          upload thumbnail image
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Direct Video / Social Links */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                  <div className="p-6 bg-white/[0.02] rounded-3xl space-y-4">
                    <span className="text-xs font-semibold lowercase text-white/60 block">720p hd direct stream</span>
                    <input
                      type="file"
                      accept="video/*"
                      id="video-direct-upload"
                      onChange={handleDirectVideoUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="video-direct-upload"
                      className="w-full py-5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] text-xs sm:text-sm font-semibold lowercase flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      {vVideoUploading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-white" />
                          <span>{vVideoProgress?.phase || 'uploading video...'}</span>
                        </>
                      ) : (
                        <>
                          <UploadIcon className="w-4 h-4" />
                          <span>choose video file to upload</span>
                        </>
                      )}
                    </label>
                    <input
                      type="text"
                      placeholder="or paste direct .mp4 url"
                      value={vVideoUrl}
                      onChange={(e) => setVVideoUrl(e.target.value)}
                      className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-3 text-xs text-white placeholder-white/20 outline-none transition-all"
                    />
                  </div>

                  <div className="p-6 bg-white/[0.02] rounded-3xl space-y-4">
                    <span className="text-xs font-semibold lowercase text-white/60 block">youtube & instagram links</span>
                    <input
                      type="text"
                      placeholder="youtube video or shorts url"
                      value={vYoutubeUrl}
                      onChange={(e) => setVYoutubeUrl(e.target.value)}
                      className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-3 text-xs text-white placeholder-white/20 outline-none transition-all"
                    />
                    <input
                      type="text"
                      placeholder="instagram reel or video url"
                      value={vInstagramUrl}
                      onChange={(e) => setVInstagramUrl(e.target.value)}
                      className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-3 text-xs text-white placeholder-white/20 outline-none transition-all"
                    />
                  </div>
                </div>

                {vFormError && (
                  <div className="bg-rose-500/10 p-4 rounded-2xl text-xs text-rose-300">
                    {vFormError}
                  </div>
                )}

                {/* Form Actions */}
                <div className="flex justify-end gap-3 pt-6">
                  <button
                    type="button"
                    onClick={() => setIsEditingVideo(false)}
                    className="px-6 h-11 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-xs sm:text-sm font-semibold lowercase text-white/80 hover:text-white transition-all cursor-pointer"
                  >
                    cancel
                  </button>
                  <button
                    type="submit"
                    disabled={vSaving || vVideoUploading}
                    className="px-8 h-11 rounded-full bg-white text-black font-semibold text-xs sm:text-sm lowercase tracking-tight hover:bg-white/90 active:scale-95 shadow-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {vSaving ? <RefreshCw className="w-4 h-4 animate-spin text-black" /> : <Check className="w-4 h-4 text-black" />}
                    <span>{vSaving ? 'saving film...' : 'save film'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 4: PHOTO STORIES / WORKS                                  */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'albums' && (
          !isEditing ? (
            <motion.div 
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-xs font-semibold lowercase text-white/40 block">curated portfolios</span>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-white lowercase">stories ({albums.length})</h2>
                </div>
                <button
                  onClick={handleCreateNew}
                  className="h-10 px-6 rounded-full bg-white text-black font-semibold text-xs sm:text-sm lowercase tracking-tight hover:bg-white/90 active:scale-95 transition-all shadow-lg flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-black" /> create story
                </button>
              </div>

              {/* FLUID RESPONSIVE STORY CARDS GRID (NO BORDERS) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {albums.length === 0 ? (
                  <div className="col-span-full py-28 text-center text-sm font-medium text-white/30 lowercase">
                    no story albums in database. click "create story" to begin.
                  </div>
                ) : (
                  albums.map((album, idx) => (
                    <motion.div 
                      key={album.id} 
                      layout
                      draggable={true}
                      onDragStart={(e) => {
                        isDraggingRef.current = true;
                        setDraggedAlbumIndex(idx);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                      }}
                      onDragEnter={() => setDragOverAlbumIndex(idx)}
                      onDragEnd={() => {
                        setTimeout(() => { isDraggingRef.current = false; }, 60);
                        setDraggedAlbumIndex(null);
                        setDragOverAlbumIndex(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleAlbumDrop(draggedAlbumIndex, idx);
                      }}
                      onClick={() => {
                        if (!isDraggingRef.current) {
                          handleEditClick(album);
                        }
                      }}
                      className={`group relative rounded-3xl p-4 sm:p-5 backdrop-blur-2xl transition-all duration-300 flex flex-col justify-between cursor-pointer shadow-2xl ${
                        draggedAlbumIndex === idx 
                          ? 'opacity-25 scale-95 bg-white/[0.02]' 
                          : dragOverAlbumIndex === idx 
                          ? 'bg-white/[0.12] -translate-y-2 shadow-[0_20px_40px_rgba(255,255,255,0.12)]' 
                          : 'bg-white/[0.03] hover:bg-white/[0.07] hover:-translate-y-1.5'
                      }`}
                    >
                      <div>
                        {/* Cover Image Container */}
                        <div className="w-full aspect-[4/3] bg-neutral-950 rounded-2xl overflow-hidden relative mb-4">
                          <img 
                            src={album.image} 
                            alt={album.title} 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-out"
                          />

                          {/* Floating Top Drag Handle & Sequence Badge */}
                          <div className="absolute top-3 left-3 flex items-center gap-2">
                            <span className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-semibold text-white/80 lowercase">
                              #{String(idx + 1).padStart(2, '0')}
                            </span>
                          </div>

                          <div 
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center text-white/40 group-hover:text-white cursor-grab active:cursor-grabbing hover:bg-black/90 transition-all"
                            title="Drag to reorder"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>
                        </div>

                        {/* Story Meta */}
                        <div className="space-y-2">
                          <h3 className="text-lg font-semibold tracking-tight text-white group-hover:text-white transition-colors lowercase truncate">
                            {album.title}
                          </h3>
                          
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-3 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/70 lowercase">
                              {album.genre}
                            </span>
                            <span className="px-3 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/50 lowercase">
                              {album.year}
                            </span>
                            <span className="px-3 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-white/50 lowercase">
                              {album.photos?.length || 0} photos
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex items-center justify-between pt-5 mt-4 border-t border-white/[0.04]">
                        <div className="flex items-center gap-1">
                          <button
                            disabled={idx === 0}
                            onClick={(e) => { e.stopPropagation(); handleMoveAlbum(idx, 'up'); }}
                            className={`w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-all cursor-pointer ${idx === 0 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={idx === albums.length - 1}
                            onClick={(e) => { e.stopPropagation(); handleMoveAlbum(idx, 'down'); }}
                            className={`w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-all cursor-pointer ${idx === albums.length - 1 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleEditClick(album); }}
                            className="px-3.5 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.15] text-xs font-semibold lowercase text-white transition-all cursor-pointer"
                          >
                            edit
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); handleDeleteClick(album.id, album.title); }}
                            className="w-8 h-8 rounded-full bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition-all cursor-pointer"
                            title="Delete story"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          ) : (
            /* ULTRA-WIDE STORY EDITOR MODAL (NO BORDERS) */
            <motion.div 
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              className="w-full max-w-[1500px] mx-auto bg-neutral-950/95 backdrop-blur-3xl rounded-[2.5rem] p-6 sm:p-10 md:p-14 shadow-[0_30px_100px_rgba(0,0,0,0.9)] relative"
            >
              <div className="flex justify-between items-center pb-6 mb-8">
                <div>
                  <span className="text-xs font-semibold lowercase text-white/40 block">story editor</span>
                  <h2 className="text-2xl sm:text-3xl font-medium tracking-tight text-white lowercase">
                    {editAlbumId ? `edit story: ${title}` : 'create new story'}
                  </h2>
                </div>
                <button
                  onClick={() => setIsEditing(false)}
                  className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/70 hover:text-white transition-all hover:scale-110 cursor-pointer"
                  title="Close editor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveAlbum} className="space-y-8">
                {/* Metadata Section */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  <div className="lg:col-span-2 space-y-6">
                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">story title</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ladakh - Land of High Passes"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-4 text-sm text-white placeholder-white/20 outline-none transition-all"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold lowercase text-white/50 mb-2">year</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 2026"
                          value={year}
                          onChange={(e) => setYear(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-3.5 text-sm text-white placeholder-white/20 outline-none transition-all"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold lowercase text-white/50 mb-2">genre / category</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. wildlife, Himalayas"
                          value={genre}
                          onChange={(e) => setGenre(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-3.5 text-sm text-white placeholder-white/20 outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">expedition & story narrative</label>
                      <textarea
                        required
                        rows={4}
                        placeholder="Describe the journey, animal behaviors, high-altitude context..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-2xl px-5 py-4 text-sm text-white placeholder-white/20 outline-none transition-all resize-y leading-relaxed font-light"
                      />
                    </div>
                  </div>

                  {/* Cover Image Selection */}
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-semibold lowercase text-white/50 mb-2">cover image</label>
                      <div className="w-full aspect-[4/3] bg-black/60 rounded-2xl overflow-hidden flex items-center justify-center relative mb-3">
                        {coverImage ? (
                          <img src={coverImage} alt="Cover Preview" className="w-full h-full object-cover" />
                        ) : (
                          <div className="text-center p-4 text-white/20">
                            <FileImage className="w-8 h-8 mx-auto mb-2" />
                            <span className="text-xs lowercase">cover image</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <input
                          type="text"
                          placeholder="paste cover image url"
                          value={coverImage.startsWith('data:') ? '' : coverImage}
                          onChange={(e) => setCoverImage(e.target.value)}
                          className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/20 outline-none transition-all"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          id="cover-upload-file"
                          onChange={handleCoverUpload}
                          className="hidden"
                        />
                        <label
                          htmlFor="cover-upload-file"
                          className="w-full bg-white/[0.05] hover:bg-white/[0.1] py-2.5 rounded-xl text-xs font-semibold lowercase flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          {coverUploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <UploadIcon className="w-3.5 h-3.5" />}
                          upload cover image
                        </label>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Photos Sequence Form (No Borders) */}
                <div className="pt-6 space-y-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="text-xs font-semibold lowercase text-white/40 block">curated sequence</span>
                      <h3 className="text-xl font-medium tracking-tight text-white lowercase">photographs in story ({photos.length})</h3>
                    </div>
                  </div>

                  {photos.length === 0 ? (
                    <div className="py-16 bg-white/[0.02] rounded-3xl text-center text-sm font-medium text-white/30 lowercase">
                      no photographs added to this story yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {photos.map((photo, idx) => (
                        <div 
                          key={idx}
                          draggable={true}
                          onDragStart={(e) => {
                            isDraggingRef.current = true;
                            setDraggedPhotoIndex(idx);
                            e.dataTransfer.effectAllowed = 'move';
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                          }}
                          onDragEnter={() => setDragOverPhotoIndex(idx)}
                          onDragEnd={() => {
                            setTimeout(() => { isDraggingRef.current = false; }, 60);
                            setDraggedPhotoIndex(null);
                            setDragOverPhotoIndex(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handlePhotoDrop(draggedPhotoIndex, idx);
                          }}
                          className={`p-5 rounded-3xl flex flex-col sm:flex-row gap-5 relative group transition-all duration-300 shadow-lg ${
                            draggedPhotoIndex === idx 
                              ? 'opacity-25 scale-95 bg-white/[0.02]' 
                              : dragOverPhotoIndex === idx 
                              ? 'bg-white/[0.12] -translate-y-1 shadow-2xl' 
                              : 'bg-white/[0.03] hover:bg-white/[0.06]'
                          }`}
                        >
                          {/* Drag Grip Handle */}
                          <div 
                            className="hidden sm:flex items-center justify-center p-1 text-white/20 group-hover:text-white/60 cursor-grab active:cursor-grabbing hover:bg-white/5 rounded-lg transition-colors shrink-0"
                            title="Drag to reorder photograph"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <GripVertical className="w-4 h-4" />
                          </div>

                          {/* Photo Thumbnail */}
                          <div className="w-full sm:w-36 flex flex-col justify-between shrink-0">
                            <div className="aspect-[4/3] bg-black/60 rounded-2xl overflow-hidden relative">
                              {photo.url ? (
                                <img src={photo.url} alt="Photo preview" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex flex-col justify-center items-center text-center p-2 text-white/20">
                                  <FileImage className="w-6 h-6 mb-1" />
                                  <span className="text-[9px] lowercase">photo #{idx + 1}</span>
                                </div>
                              )}
                            </div>

                            <div className="mt-2.5 space-y-2">
                              <input
                                type="text"
                                placeholder="image url"
                                value={photo.url.startsWith('data:') ? '' : photo.url}
                                onChange={(e) => handlePhotoChange(idx, 'url', e.target.value)}
                                className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-3 py-1.5 text-[11px] text-white placeholder-white/20 outline-none transition-colors"
                              />
                              <input
                                type="file"
                                accept="image/*"
                                id={`photo-file-upload-${idx}`}
                                onChange={(e) => handlePhotoUpload(e, idx)}
                                className="hidden"
                              />
                              <label
                                htmlFor={`photo-file-upload-${idx}`}
                                className="w-full bg-white/[0.05] hover:bg-white/[0.1] py-2 rounded-xl text-[11px] font-semibold lowercase flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                              >
                                {photoUploadingIndex === idx ? <RefreshCw className="w-3 h-3 animate-spin" /> : <UploadIcon className="w-3 h-3" />}
                                upload file
                              </label>
                            </div>
                          </div>

                          {/* Photo Fields */}
                          <div className="flex-1 space-y-3">
                            <div className="flex justify-between items-start gap-4">
                              <div className="flex-1">
                                <label className="block text-[11px] font-semibold lowercase text-white/50 mb-1">caption / title</label>
                                <input
                                  type="text"
                                  required
                                  placeholder="e.g. Solitary Hunt at Dawn"
                                  value={photo.name}
                                  onChange={(e) => handlePhotoChange(idx, 'name', e.target.value)}
                                  className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2 text-xs text-white placeholder-white/25 outline-none transition-colors"
                                />
                              </div>

                              <span className="text-white/40 text-xs font-semibold lowercase pt-5">
                                #{String(idx + 1).padStart(2, '0')}
                              </span>
                            </div>

                            <div>
                              <label className="block text-[11px] font-semibold lowercase text-white/50 mb-1">backstory / camera notes</label>
                              <textarea
                                rows={2}
                                placeholder="Camera setup, lighting, location notes..."
                                value={photo.description}
                                onChange={(e) => handlePhotoChange(idx, 'description', e.target.value)}
                                className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2 text-xs text-white placeholder-white/25 outline-none transition-colors resize-y leading-relaxed font-light"
                              />
                            </div>

                            <div className="flex justify-between items-center pt-2">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMovePhoto(idx, 'up')}
                                  className={`w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-colors cursor-pointer ${idx === 0 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                                  title="Move photo up"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === photos.length - 1}
                                  onClick={() => handleMovePhoto(idx, 'down')}
                                  className={`w-7 h-7 rounded-full bg-white/[0.05] hover:bg-white/[0.12] flex items-center justify-center transition-colors cursor-pointer ${idx === photos.length - 1 ? 'opacity-20 cursor-not-allowed' : 'text-white'}`}
                                  title="Move photo down"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(idx)}
                                className="w-8 h-8 rounded-full bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition-all cursor-pointer"
                                title="Delete photograph"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add Photograph Button at Bottom */}
                  <div>
                    <button
                      type="button"
                      onClick={handleAddPhoto}
                      className="w-full py-5 bg-white/[0.04] hover:bg-white/[0.08] rounded-3xl text-sm font-semibold lowercase text-white/80 hover:text-white flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg"
                    >
                      <Plus className="w-4 h-4 text-white" /> add photograph
                    </button>
                  </div>
                </div>

                {formError && (
                  <div className="bg-rose-500/10 p-4 rounded-2xl text-xs text-rose-300">
                    {formError}
                  </div>
                )}

                {/* Form Actions */}
                <div className="flex justify-end gap-3 pt-6">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-6 h-11 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-xs sm:text-sm font-semibold lowercase text-white/80 hover:text-white transition-all cursor-pointer"
                  >
                    cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || coverUploading || photoUploadingIndex !== null}
                    className="px-8 h-11 rounded-full bg-white text-black font-semibold text-xs sm:text-sm lowercase tracking-tight hover:bg-white/90 active:scale-95 shadow-xl flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? <RefreshCw className="w-4 h-4 animate-spin text-black" /> : <Check className="w-4 h-4 text-black" />}
                    <span>{isSaving ? 'saving story...' : 'save story'}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          )
        )}

      </div>
    </div>
  );
}
