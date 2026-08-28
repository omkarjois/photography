import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  listAllStorageImages, 
  overwriteStorageImage, 
  deleteStorageImage 
} from '../../services/storage';
import { 
  RefreshCw, 
  Search, 
  Maximize2, 
  Trash2, 
  Sliders, 
  Lock, 
  Unlock, 
  Check, 
  AlertCircle, 
  Folder, 
  HardDrive, 
  ExternalLink,
  Layers,
  ArrowRight,
  Download,
  Image as ImageIcon,
  X
} from 'lucide-react';

// Format bytes into readable format (KB, MB)
function formatBytes(bytes, decimals = 1) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export default function MediaLibrary() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('all');
  
  // Resizer Modal State
  const [activeImage, setActiveImage] = useState(null);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeStatus, setResizeStatus] = useState(null); // { type: 'success' | 'error', message: '' }

  // Load storage images progressively as each item resolves
  const loadImages = async () => {
    setLoading(true);
    setError(null);
    setImages([]);

    try {
      await listAllStorageImages('', (newItem) => {
        setImages((prev) => {
          if (prev.some((item) => item.fullPath === newItem.fullPath)) {
            return prev;
          }
          return [...prev, newItem];
        });
      });
    } catch (err) {
      console.error("Failed to list storage images:", err);
      setError("Failed to load images from Firebase Storage. Please check storage rules and connectivity.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImages();
  }, []);

  // Extract unique folders for filtering
  const folders = useMemo(() => {
    const set = new Set();
    images.forEach(img => {
      const parts = img.fullPath.split('/');
      if (parts.length > 1) {
        set.add(parts[0]);
      } else {
        set.add('root');
      }
    });
    return ['all', ...Array.from(set)];
  }, [images]);

  // Filtered images based on folder and search query
  const filteredImages = useMemo(() => {
    return images.filter(img => {
      const matchesFolder = selectedFolder === 'all' || 
        (selectedFolder === 'root' ? !img.fullPath.includes('/') : img.fullPath.startsWith(`${selectedFolder}/`));
      const matchesSearch = img.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
        img.fullPath.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFolder && matchesSearch;
    });
  }, [images, selectedFolder, searchQuery]);

  // Total storage metrics
  const totalBytes = useMemo(() => {
    return images.reduce((acc, img) => acc + (img.size || 0), 0);
  }, [images]);

  // Delete handler
  const handleDelete = async (img) => {
    if (!window.confirm(`Are you sure you want to permanently delete "${img.name}" from Firebase Storage?`)) return;
    try {
      await deleteStorageImage(img.fullPath);
      setImages(prev => prev.filter(i => i.fullPath !== img.fullPath));
    } catch (err) {
      alert(`Failed to delete image: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in text-white">
      {/* Header bar with metrics, search, and refresh */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-6 backdrop-blur-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-xl font-bold tracking-tight">Storage Media Library</h2>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/10 text-white/80 border border-white/10">
              {images.length} files
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/10 text-white/80 border border-white/10">
              {formatBytes(totalBytes)}
            </span>
            {loading && (
              <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20 animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin" />
                Streaming files...
              </span>
            )}
          </div>
          <p className="text-xs text-white/50 mt-1">
            Browse all uploaded assets in Firebase Storage, customize dimensions, and overwrite images in-place.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
            <input
              type="text"
              placeholder="Search filename or path..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-white/40 focus:outline-none focus:border-white/30"
            />
          </div>

          <button
            onClick={loadImages}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/15 border border-white/10 rounded-xl text-xs font-medium text-white transition-all cursor-pointer disabled:opacity-50"
            title="Refresh storage library"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {/* Folder Filter Tabs */}
      {folders.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {folders.map(folder => (
            <button
              key={folder}
              onClick={() => setSelectedFolder(folder)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                selectedFolder === folder 
                  ? 'bg-white text-black font-semibold shadow-lg' 
                  : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10 border border-white/5'
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              {folder}
            </button>
          ))}
        </div>
      )}

      {/* Main Grid View */}
      {loading && images.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-white/40 gap-3">
          <RefreshCw className="w-8 h-8 animate-spin text-white/60" />
          <p className="text-sm">Connecting to Firebase Storage...</p>
        </div>
      ) : error && images.length === 0 ? (
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6 text-center text-red-300">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-red-400" />
          <p className="text-sm font-semibold">{error}</p>
          <button
            onClick={loadImages}
            className="mt-4 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 rounded-xl text-xs font-medium text-white transition-all cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white/5 border border-white/10 rounded-2xl py-20 text-center text-white/40">
          <ImageIcon className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="text-sm font-medium">No images found matching your search</p>
          <p className="text-xs text-white/30 mt-1">Try selecting another folder or clearing the search box</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {filteredImages.map((img) => (
            <div
              key={img.fullPath}
              className="group relative bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-2xl overflow-hidden transition-all flex flex-col justify-between animate-fade-in"
            >
              {/* Thumbnail Container */}
              <div className="relative aspect-4/3 w-full bg-black/40 overflow-hidden flex items-center justify-center">
                <img
                  src={img.url}
                  alt={img.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                
                {/* Hover overlay with actions */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 backdrop-blur-xs">
                  <button
                    onClick={() => setActiveImage(img)}
                    className="p-2.5 bg-white text-black rounded-xl hover:scale-105 transition-transform shadow-lg cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
                    title="Resize and overwrite"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    Resize
                  </button>
                  
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 bg-white/20 hover:bg-white/30 text-white rounded-xl transition-colors"
                    title="Open original in new tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    onClick={() => handleDelete(img)}
                    className="p-2.5 bg-red-500/20 hover:bg-red-500/40 text-red-300 rounded-xl transition-colors cursor-pointer"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Meta details */}
              <div className="p-3 bg-black/20">
                <p className="text-xs font-semibold text-white/90 truncate" title={img.name}>
                  {img.name}
                </p>
                <div className="flex items-center justify-between mt-1 text-[10px] text-white/40">
                  <span className="truncate max-w-[65%]" title={img.fullPath}>
                    {img.fullPath}
                  </span>
                  <span>{formatBytes(img.size)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Image Resizer Modal */}
      {activeImage && (
        <ImageResizerModal
          image={activeImage}
          allImages={filteredImages}
          onClose={() => {
            setActiveImage(null);
            setResizeStatus(null);
          }}
          onSuccess={(updatedUrl) => {
            // Update image url in state with cache-busting timestamp
            setImages(prev => prev.map(img => 
              img.fullPath === activeImage.fullPath ? { ...img, url: updatedUrl } : img
            ));
          }}
          onSingleItemUpdated={(path, updatedUrl) => {
            setImages(prev => prev.map(img => 
              img.fullPath === path ? { ...img, url: updatedUrl } : img
            ));
          }}
          onBatchSuccess={(updatedMap) => {
            setImages(prev => prev.map(img => {
              if (updatedMap[img.fullPath]) {
                return { ...img, url: updatedMap[img.fullPath] };
              }
              return img;
            }));
          }}
        />
      )}
    </div>
  );
}

/**
 * Image Resizer & Overwriter Modal Component with Batch Processing
 */
function ImageResizerModal({ image, allImages = [], onClose, onSuccess, onSingleItemUpdated, onBatchSuccess }) {
  const [originalDimensions, setOriginalDimensions] = useState(null);
  const [targetWidth, setTargetWidth] = useState(0);
  const [targetHeight, setTargetHeight] = useState(0);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [format, setFormat] = useState('image/webp');
  const [quality, setQuality] = useState(0.85);
  
  const [processing, setProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState(null); // { current: 0, total: 0, currentName: '' }
  const [statusMessage, setStatusMessage] = useState(null);

  const imgRef = useRef(null);

  // Load natural dimensions of original image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = image.url;
    img.onload = () => {
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      setOriginalDimensions({ width: w, height: h });
      setTargetWidth(w);
      setTargetHeight(h);
      imgRef.current = img;
    };
  }, [image.url]);

  // Handle Width change with aspect ratio locking
  const handleWidthChange = (newW) => {
    const val = Math.max(1, parseInt(newW) || 0);
    setTargetWidth(val);
    if (lockAspectRatio && originalDimensions && originalDimensions.width > 0) {
      const ratio = originalDimensions.height / originalDimensions.width;
      setTargetHeight(Math.round(val * ratio));
    }
  };

  // Handle Height change with aspect ratio locking
  const handleHeightChange = (newH) => {
    const val = Math.max(1, parseInt(newH) || 0);
    setTargetHeight(val);
    if (lockAspectRatio && originalDimensions && originalDimensions.height > 0) {
      const ratio = originalDimensions.width / originalDimensions.height;
      setTargetWidth(Math.round(val * ratio));
    }
  };

  // Preset dimension application
  const applyPresetScale = (fraction) => {
    if (!originalDimensions) return;
    const w = Math.round(originalDimensions.width * fraction);
    const h = Math.round(originalDimensions.height * fraction);
    setTargetWidth(w);
    setTargetHeight(h);
  };

  const applyPresetWidth = (fixedWidth) => {
    if (!originalDimensions) return;
    setTargetWidth(fixedWidth);
    const ratio = originalDimensions.height / originalDimensions.width;
    setTargetHeight(Math.round(fixedWidth * ratio));
  };

  // Single Image: Execute client-side resize and push to storage
  const handleResizeAndUpload = async () => {
    if (!imgRef.current || targetWidth <= 0 || targetHeight <= 0) return;
    
    setProcessing(true);
    setStatusMessage({ type: 'info', text: 'Processing high-quality canvas resize...' });

    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext('2d');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(imgRef.current, 0, 0, targetWidth, targetHeight);

      const blob = await new Promise((resolve) => {
        canvas.toBlob((b) => resolve(b), format, quality);
      });

      if (!blob) {
        throw new Error("Canvas to Blob conversion failed.");
      }

      setStatusMessage({ 
        type: 'info', 
        text: `Pushing resized image (${formatBytes(blob.size)}) directly to Firebase Storage...` 
      });

      const updatedUrl = await overwriteStorageImage(image.fullPath, blob, format);

      setStatusMessage({ 
        type: 'success', 
        text: `Successfully overwritten "${image.name}" with new dimensions (${targetWidth}×${targetHeight})!` 
      });

      onSuccess(updatedUrl);

      setTimeout(() => {
        onClose();
      }, 1500);

    } catch (err) {
      console.error("Resize & upload error:", err);
      setStatusMessage({ 
        type: 'error', 
        text: `Failed to overwrite image: ${err.message}` 
      });
    } finally {
      setProcessing(false);
    }
  };

  // Batch: Resize ALL images in the current library/folder to this target size
  const handleBatchResizeAll = async () => {
    if (!allImages || allImages.length === 0 || targetWidth <= 0 || targetHeight <= 0) return;

    const count = allImages.length;
    const formatName = format.replace('image/', '').toUpperCase();
    const confirmed = window.confirm(
      `Are you sure you want to batch resize and overwrite all ${count} images in this view to target size ${targetWidth}×${targetHeight} (${formatName}, quality: ${Math.round(quality * 100)}%)?\n\nThis will permanently update all ${count} files directly in Firebase Storage.`
    );
    if (!confirmed) return;

    setProcessing(true);
    const updatedUrlMap = {};
    let successCount = 0;
    let failedCount = 0;

    for (let i = 0; i < count; i++) {
      const item = allImages[i];
      setBatchProgress({ current: i + 1, total: count, currentName: item.name });
      setStatusMessage({
        type: 'info',
        text: `Resizing image ${i + 1} of ${count}: "${item.name}"...`
      });

      try {
        const loadedImg = await new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`Failed to load ${item.name} into canvas`));
          img.src = item.url;
        });

        // Compute scale ratio from the active configuration
        // Strictly preserve each image's native aspect ratio (NO stretching/distortion)
        const scaleRatio = (originalDimensions && originalDimensions.width > 0)
          ? (targetWidth / originalDimensions.width)
          : (targetWidth / (loadedImg.naturalWidth || 1));

        const w = Math.max(1, Math.round(loadedImg.naturalWidth * scaleRatio));
        const h = Math.max(1, Math.round(loadedImg.naturalHeight * scaleRatio));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(loadedImg, 0, 0, w, h);

        const blob = await new Promise((resolve) => {
          canvas.toBlob((b) => resolve(b), format, quality);
        });

        if (!blob) throw new Error("Blob conversion failed");

        const freshUrl = await overwriteStorageImage(item.fullPath, blob, format);
        updatedUrlMap[item.fullPath] = freshUrl;
        successCount++;

        if (typeof onSingleItemUpdated === 'function') {
          onSingleItemUpdated(item.fullPath, freshUrl);
        }
      } catch (err) {
        console.error(`Error resizing ${item.name}:`, err);
        failedCount++;
      }
    }

    if (typeof onBatchSuccess === 'function') {
      onBatchSuccess(updatedUrlMap);
    }

    setStatusMessage({
      type: failedCount === 0 ? 'success' : 'info',
      text: `Batch complete! ${successCount} images successfully resized & overwritten${failedCount > 0 ? ` (${failedCount} skipped)` : ''}.`
    });

    setBatchProgress(null);
    setProcessing(false);

    setTimeout(() => {
      onClose();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="bg-neutral-900 border border-white/15 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-white/70" />
              Resize & Overwrite Image
            </h3>
            <p className="text-xs text-white/40 mt-0.5 truncate max-w-md" title={image.fullPath}>
              {image.fullPath}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={processing}
            className="p-2 rounded-xl text-white/40 hover:text-white hover:bg-white/10 transition-all cursor-pointer disabled:opacity-30"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Status Alert */}
          {statusMessage && (
            <div className={`p-4 rounded-2xl text-xs flex items-center gap-3 border ${
              statusMessage.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' :
              statusMessage.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-300' :
              'bg-blue-500/10 border-blue-500/30 text-blue-300'
            }`}>
              {statusMessage.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> :
               statusMessage.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> :
               <RefreshCw className="w-4 h-4 animate-spin shrink-0" />}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Prominent Batch Progress Loader Card */}
          {batchProgress && (
            <div className="p-6 bg-emerald-500/10 border border-emerald-500/30 rounded-3xl space-y-4 animate-fade-in shadow-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-emerald-400 animate-spin" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      Batch Resizing & Overwriting Images...
                    </h4>
                    <p className="text-xs text-emerald-300 font-medium">
                      {batchProgress.current} of {batchProgress.total} images completed ({Math.round((batchProgress.current / batchProgress.total) * 100)}%)
                    </p>
                  </div>
                </div>

                <div className="text-right font-mono text-2xl font-bold text-emerald-400">
                  {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-black/60 rounded-full h-3 overflow-hidden border border-emerald-500/30 p-0.5">
                <div 
                  className="bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 h-full transition-all duration-300 rounded-full shadow-[0_0_12px_rgba(52,211,153,0.6)]"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-white/60">
                <span className="truncate max-w-[70%]" title={batchProgress.currentName}>
                  Currently processing: <strong className="text-white font-mono">{batchProgress.currentName}</strong>
                </span>
                <span className="text-white/40">
                  Target: {targetWidth}×{targetHeight}px
                </span>
              </div>
            </div>
          )}

          {/* Grid Layout: Image Preview & Control Panel */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left: Image Preview & Current Info */}
            <div className="space-y-4">
              <div className="aspect-4/3 w-full bg-black/60 rounded-2xl overflow-hidden border border-white/10 flex items-center justify-center p-2">
                <img
                  src={image.url}
                  alt={image.name}
                  className="max-h-full max-w-full object-contain rounded-lg"
                />
              </div>

              <div className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex justify-between text-white/50">
                  <span>Current Size:</span>
                  <span className="font-semibold text-white/80">{formatBytes(image.size)}</span>
                </div>
                <div className="flex justify-between text-white/50">
                  <span>Original Dimensions:</span>
                  <span className="font-semibold text-white/80">
                    {originalDimensions ? `${originalDimensions.width} × ${originalDimensions.height} px` : 'Loading...'}
                  </span>
                </div>
                <div className="flex justify-between text-white/50">
                  <span>Target Dimensions:</span>
                  <span className="font-semibold text-emerald-400">
                    {targetWidth} × {targetHeight} px
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Dimension & Quality Controls */}
            <div className="space-y-5">
              {/* Width & Height Inputs with Aspect Ratio Lock */}
              <div>
                <label className="text-xs uppercase tracking-wider text-white/50 font-semibold block mb-2">
                  Target Dimensions (Pixels)
                </label>
                <div className="grid grid-cols-2 gap-3 items-center">
                  <div>
                    <span className="text-[10px] text-white/40 block mb-1">Width (px)</span>
                    <input
                      type="number"
                      value={targetWidth}
                      onChange={(e) => handleWidthChange(e.target.value)}
                      min="1"
                      disabled={processing}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-white/40 block mb-1">Height (px)</span>
                    <input
                      type="number"
                      value={targetHeight}
                      onChange={(e) => handleHeightChange(e.target.value)}
                      min="1"
                      disabled={processing}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => setLockAspectRatio(!lockAspectRatio)}
                    disabled={processing}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                      lockAspectRatio 
                        ? 'bg-white/15 text-white font-medium border border-white/20' 
                        : 'bg-white/5 text-white/40 border border-white/5'
                    }`}
                  >
                    {lockAspectRatio ? <Lock className="w-3.5 h-3.5 text-emerald-400" /> : <Unlock className="w-3.5 h-3.5 text-white/40" />}
                    Lock Aspect Ratio
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div>
                <label className="text-xs uppercase tracking-wider text-white/50 font-semibold block mb-2">
                  Quick Presets
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => applyPresetScale(1.0)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    100% Original
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetScale(0.75)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    75% Scale
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetScale(0.5)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    50% Scale
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetWidth(1920)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    1920px (FHD)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetWidth(1200)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    1200px (Web)
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetWidth(800)}
                    disabled={processing}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs text-white transition-all cursor-pointer"
                  >
                    800px (Thumb)
                  </button>
                </div>
              </div>

              {/* Format & Quality */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wider text-white/40 block mb-1">
                    Output Format
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    disabled={processing}
                    className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    <option value="image/webp">WebP (High Efficiency)</option>
                    <option value="image/jpeg">JPEG (Standard)</option>
                    <option value="image/png">PNG (Lossless)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px] uppercase tracking-wider text-white/40">
                      Quality
                    </label>
                    <span className="text-xs font-mono text-white/80">{Math.round(quality * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="1.0"
                    step="0.05"
                    value={quality}
                    onChange={(e) => setQuality(parseFloat(e.target.value))}
                    disabled={format === 'image/png' || processing}
                    className="w-full accent-white"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions with Resize All Button */}
        <div className="p-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 bg-black/40">
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="px-4 py-2.5 rounded-xl text-xs font-medium text-white/60 hover:text-white hover:bg-white/10 transition-all cursor-pointer w-full sm:w-auto"
          >
            Cancel
          </button>

          <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap justify-end">
            {/* Batch Resize All Button */}
            <button
              type="button"
              onClick={handleBatchResizeAll}
              disabled={processing || targetWidth <= 0 || targetHeight <= 0 || !allImages || allImages.length === 0}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white font-semibold rounded-xl text-xs transition-all shadow-lg cursor-pointer disabled:opacity-50 w-full sm:w-auto"
              title="Batch resize all images in current view to these target settings"
            >
              <Layers className="w-4 h-4 text-emerald-400" />
              Resize All ({allImages?.length || 0}) to This Size
            </button>

            {/* Single Image Overwrite Button */}
            <button
              type="button"
              onClick={handleResizeAndUpload}
              disabled={processing || targetWidth <= 0 || targetHeight <= 0}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-white text-black font-semibold rounded-xl text-xs hover:bg-white/90 transition-all shadow-xl cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              {processing && !batchProgress ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Overwriting Storage...
                </>
              ) : (
                <>
                  <HardDrive className="w-4 h-4" />
                  Resize This Image
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
