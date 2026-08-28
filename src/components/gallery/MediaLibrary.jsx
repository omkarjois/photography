import React, { useState, useEffect, useRef } from 'react';
import { 
  fetchStorageImages, 
  overwriteStorageImage, 
  deleteStorageImage 
} from '../../services/storage';
import { formatBytes } from '../../utils/videoCompressor';
import { 
  Folder, 
  Image as ImageIcon, 
  Trash2, 
  ExternalLink, 
  RefreshCw, 
  Search, 
  SlidersHorizontal as Sliders, 
  X, 
  Check, 
  AlertCircle, 
  Lock, 
  Unlock,
  Layers,
  HardDrive
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function MediaLibrary() {
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [activeImage, setActiveImage] = useState(null);
  const [resizeStatus, setResizeStatus] = useState(null);

  const loadImages = async () => {
    setLoading(true);
    setError('');
    try {
      const items = await fetchStorageImages();
      setImages(items);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch storage items: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadImages();
  }, []);

  // Filter images by folder category
  const folders = ['all', ...new Set(images.map(img => img.folder).filter(Boolean))];

  const filteredImages = images.filter(img => {
    const matchesFolder = selectedFolder === 'all' || img.folder === selectedFolder;
    const matchesSearch = !searchQuery || 
      img.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      img.fullPath.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFolder && matchesSearch;
  });

  const totalBytes = filteredImages.reduce((acc, img) => acc + (img.size || 0), 0);

  const handleDelete = async (img) => {
    if (!window.confirm(`Delete image "${img.name}" permanently from storage?`)) return;
    try {
      await deleteStorageImage(img.fullPath);
      setImages(prev => prev.filter(i => i.fullPath !== img.fullPath));
    } catch (err) {
      alert(`Failed to delete image: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 text-white">
      {/* Header bar with metrics, search, and refresh */}
      <div className="bg-white/[0.03] backdrop-blur-2xl rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h2 className="text-2xl font-medium tracking-tight lowercase">media storage</h2>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/[0.06] text-white/80 lowercase">
              {images.length} files
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white/[0.06] text-white/80 lowercase">
              {formatBytes(totalBytes)}
            </span>
            {loading && (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/[0.08] text-white/80 animate-pulse lowercase">
                <RefreshCw className="w-3 h-3 animate-spin" />
                streaming files...
              </span>
            )}
          </div>
          <p className="text-xs text-white/40 mt-1.5 font-light lowercase">
            browse all storage assets, customize dimensions, and overwrite in-place.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
            <input
              type="text"
              placeholder="search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black/50 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:bg-black/70 transition-colors"
            />
          </div>

          <button
            onClick={loadImages}
            disabled={loading}
            className="flex items-center gap-2 px-5 h-10 bg-white/[0.06] hover:bg-white/[0.12] rounded-full text-xs font-semibold text-white lowercase transition-all cursor-pointer disabled:opacity-50"
            title="Refresh storage library"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">refresh</span>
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
              className={`flex items-center gap-2 px-4 h-9 rounded-full text-xs font-semibold lowercase tracking-tight transition-all cursor-pointer whitespace-nowrap ${
                selectedFolder === folder 
                  ? 'bg-white text-black shadow-lg scale-100' 
                  : 'bg-white/[0.04] text-white/60 hover:text-white hover:bg-white/[0.08]'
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
        <div className="flex flex-col items-center justify-center py-28 text-white/30 gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-white/50" />
          <p className="text-xs font-medium lowercase">connecting to storage...</p>
        </div>
      ) : error && images.length === 0 ? (
        <div className="bg-rose-500/10 rounded-3xl p-8 text-center text-rose-300">
          <AlertCircle className="w-8 h-8 mx-auto mb-2 text-rose-400" />
          <p className="text-xs font-semibold lowercase">{error}</p>
          <button
            onClick={loadImages}
            className="mt-4 px-5 h-9 bg-white text-black font-semibold rounded-full text-xs lowercase hover:bg-white/90 transition-all cursor-pointer"
          >
            try again
          </button>
        </div>
      ) : filteredImages.length === 0 ? (
        <div className="bg-white/[0.02] rounded-3xl py-24 text-center text-white/30">
          <ImageIcon className="w-8 h-8 mx-auto mb-3 opacity-30" />
          <p className="text-sm font-medium lowercase">no images found</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filteredImages.map((img) => (
            <motion.div
              key={img.fullPath}
              layout
              onClick={() => setActiveImage(img)}
              className="group relative bg-white/[0.03] hover:bg-white/[0.07] rounded-2xl overflow-hidden transition-all duration-300 flex flex-col justify-between cursor-pointer shadow-xl hover:-translate-y-1"
            >
              {/* Thumbnail Container */}
              <div className="relative aspect-[4/3] w-full bg-neutral-950 overflow-hidden flex items-center justify-center">
                <img
                  src={img.url}
                  alt={img.name}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                
                {/* Hover overlay with actions */}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 backdrop-blur-xs">
                  <button
                    onClick={(e) => { e.stopPropagation(); setActiveImage(img); }}
                    className="px-3 h-8 bg-white text-black rounded-full hover:scale-105 transition-transform shadow-lg cursor-pointer flex items-center gap-1.5 text-xs font-semibold lowercase"
                    title="Resize and overwrite"
                  >
                    <Sliders className="w-3 h-3" />
                    resize
                  </button>
                  
                  <a
                    href={img.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="w-8 h-8 bg-white/20 hover:bg-white/30 text-white rounded-full flex items-center justify-center transition-colors"
                    title="Open original in new tab"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <button
                    onClick={(e) => { e.stopPropagation(); handleDelete(img); }}
                    className="w-8 h-8 bg-rose-500/20 hover:bg-rose-500/40 text-rose-300 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                    title="Delete file"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card Meta details */}
              <div className="p-3 bg-black/30">
                <p className="text-xs font-semibold text-white/90 truncate lowercase" title={img.name}>
                  {img.name}
                </p>
                <div className="flex items-center justify-between mt-1 text-[10px] text-white/40">
                  <span className="truncate max-w-[65%]" title={img.fullPath}>
                    {img.folder || 'root'}
                  </span>
                  <span>{formatBytes(img.size)}</span>
                </div>
              </div>
            </motion.div>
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
 * Image Resizer & Overwriter Modal Component with Batch Processing (Zero Borders)
 */
function ImageResizerModal({ image, allImages = [], onClose, onSuccess, onSingleItemUpdated, onBatchSuccess }) {
  const [originalDimensions, setOriginalDimensions] = useState(null);
  const [targetWidth, setTargetWidth] = useState(0);
  const [targetHeight, setTargetHeight] = useState(0);
  const [lockAspectRatio, setLockAspectRatio] = useState(true);
  const [format, setFormat] = useState('image/webp');
  const [quality, setQuality] = useState(0.85);
  
  const [processing, setProcessing] = useState(false);
  const [batchProgress, setBatchProgress] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const imgRef = useRef(null);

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

  const handleWidthChange = (newW) => {
    const val = Math.max(1, parseInt(newW) || 0);
    setTargetWidth(val);
    if (lockAspectRatio && originalDimensions && originalDimensions.width > 0) {
      const ratio = originalDimensions.height / originalDimensions.width;
      setTargetHeight(Math.round(val * ratio));
    }
  };

  const handleHeightChange = (newH) => {
    const val = Math.max(1, parseInt(newH) || 0);
    setTargetHeight(val);
    if (lockAspectRatio && originalDimensions && originalDimensions.height > 0) {
      const ratio = originalDimensions.width / originalDimensions.height;
      setTargetWidth(Math.round(val * ratio));
    }
  };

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

  const handleResizeAndUpload = async () => {
    if (!imgRef.current || targetWidth <= 0 || targetHeight <= 0) return;
    
    setProcessing(true);
    setStatusMessage({ type: 'info', text: 'Processing resize...' });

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
        text: `Pushing image (${formatBytes(blob.size)}) to storage...` 
      });

      const updatedUrl = await overwriteStorageImage(image.fullPath, blob, format);

      setStatusMessage({ 
        type: 'success', 
        text: `Successfully overwritten "${image.name}" (${targetWidth}×${targetHeight})` 
      });

      onSuccess(updatedUrl);

      setTimeout(() => {
        onClose();
      }, 1500);

    } catch (err) {
      console.error("Resize & upload error:", err);
      setStatusMessage({ 
        type: 'error', 
        text: `Failed: ${err.message}` 
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleBatchResizeAll = async () => {
    if (!allImages || allImages.length === 0 || targetWidth <= 0 || targetHeight <= 0) return;

    const count = allImages.length;
    const formatName = format.replace('image/', '').toUpperCase();
    const confirmed = window.confirm(
      `Batch resize and overwrite all ${count} images in this view to ${targetWidth}×${targetHeight} (${formatName})?`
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
        text: `[${i + 1}/${count}] Resizing ${item.name}...`
      });

      try {
        const itemImg = new Image();
        itemImg.crossOrigin = 'anonymous';
        await new Promise((resolve, reject) => {
          itemImg.onload = resolve;
          itemImg.onerror = reject;
          itemImg.src = item.url;
        });

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(itemImg, 0, 0, targetWidth, targetHeight);

        const blob = await new Promise((resolve) => {
          canvas.toBlob((b) => resolve(b), format, quality);
        });

        if (!blob) throw new Error("Blob error");

        const updatedUrl = await overwriteStorageImage(item.fullPath, blob, format);
        updatedUrlMap[item.fullPath] = updatedUrl;
        if (onSingleItemUpdated) {
          onSingleItemUpdated(item.fullPath, updatedUrl);
        }
        successCount++;
      } catch (err) {
        console.error(`Failed on ${item.name}:`, err);
        failedCount++;
      }
    }

    if (onBatchSuccess) {
      onBatchSuccess(updatedUrlMap);
    }

    setStatusMessage({
      type: failedCount === 0 ? 'success' : 'info',
      text: `Batch completed! ${successCount} updated successfully${failedCount > 0 ? `, ${failedCount} failed` : ''}.`
    });

    setBatchProgress(null);
    setProcessing(false);

    setTimeout(() => {
      onClose();
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl">
      <div className="bg-neutral-950/95 backdrop-blur-3xl rounded-[2.5rem] w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-[0_30px_100px_rgba(0,0,0,0.9)]">
        {/* Header */}
        <div className="p-6 md:p-8 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-medium text-white flex items-center gap-2 lowercase">
              <Sliders className="w-4 h-4 text-white/70" />
              resize & overwrite image
            </h3>
            <p className="text-xs text-white/40 mt-1 truncate max-w-md font-mono" title={image.fullPath}>
              {image.fullPath}
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={processing}
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-white/70 hover:text-white transition-all cursor-pointer disabled:opacity-30"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6 flex-1">
          {statusMessage && (
            <div className={`p-4 rounded-2xl text-xs flex items-center gap-3 ${
              statusMessage.type === 'success' ? 'bg-emerald-500/20 text-emerald-300' :
              statusMessage.type === 'error' ? 'bg-rose-500/20 text-rose-300' :
              'bg-white/[0.08] text-white'
            }`}>
              {statusMessage.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> :
               statusMessage.type === 'error' ? <AlertCircle className="w-4 h-4 shrink-0" /> :
               <RefreshCw className="w-4 h-4 animate-spin shrink-0" />}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {batchProgress && (
            <div className="p-6 bg-white/[0.04] rounded-3xl space-y-4 shadow-xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <RefreshCw className="w-5 h-5 text-white animate-spin" />
                  <div>
                    <h4 className="text-sm font-semibold text-white lowercase">
                      batch resizing & overwriting...
                    </h4>
                    <p className="text-xs text-white/60 lowercase">
                      {batchProgress.current} of {batchProgress.total} completed
                    </p>
                  </div>
                </div>

                <div className="font-mono text-xl font-bold text-white">
                  {Math.round((batchProgress.current / batchProgress.total) * 100)}%
                </div>
              </div>

              <div className="w-full bg-black/60 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-white h-full transition-all duration-300 rounded-full"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Image Preview & Control Panel */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="aspect-[4/3] w-full bg-black/60 rounded-2xl overflow-hidden flex items-center justify-center p-2">
                <img
                  src={image.url}
                  alt={image.name}
                  className="max-h-full max-w-full object-contain rounded-xl"
                />
              </div>

              <div className="bg-white/[0.02] rounded-2xl p-4 space-y-2 text-xs">
                <div className="flex justify-between text-white/50">
                  <span className="lowercase">current size:</span>
                  <span className="font-semibold text-white/80">{formatBytes(image.size)}</span>
                </div>
                <div className="flex justify-between text-white/50">
                  <span className="lowercase">original dimensions:</span>
                  <span className="font-semibold text-white/80">
                    {originalDimensions ? `${originalDimensions.width} × ${originalDimensions.height} px` : 'loading...'}
                  </span>
                </div>
                <div className="flex justify-between text-white/50">
                  <span className="lowercase">target dimensions:</span>
                  <span className="font-semibold text-white">
                    {targetWidth} × {targetHeight} px
                  </span>
                </div>
              </div>
            </div>

            {/* Dimension Controls */}
            <div className="space-y-5">
              <div>
                <label className="text-xs lowercase text-white/50 font-semibold block mb-2">
                  target dimensions (px)
                </label>
                <div className="grid grid-cols-2 gap-3 items-center">
                  <div>
                    <span className="text-[10px] text-white/40 block mb-1 lowercase">width</span>
                    <input
                      type="number"
                      value={targetWidth}
                      onChange={(e) => handleWidthChange(e.target.value)}
                      min="1"
                      disabled={processing}
                      className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white outline-none"
                    />
                  </div>

                  <div>
                    <span className="text-[10px] text-white/40 block mb-1 lowercase">height</span>
                    <input
                      type="number"
                      value={targetHeight}
                      onChange={(e) => handleHeightChange(e.target.value)}
                      min="1"
                      disabled={processing}
                      className="w-full bg-white/[0.04] focus:bg-white/[0.08] rounded-xl px-4 py-2.5 text-xs text-white outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => setLockAspectRatio(!lockAspectRatio)}
                    disabled={processing}
                    className={`flex items-center gap-1.5 px-3 h-8 rounded-full text-xs transition-all cursor-pointer lowercase ${
                      lockAspectRatio 
                        ? 'bg-white/[0.12] text-white font-semibold' 
                        : 'bg-white/[0.04] text-white/40'
                    }`}
                  >
                    {lockAspectRatio ? <Lock className="w-3 h-3 text-white" /> : <Unlock className="w-3 h-3 text-white/40" />}
                    lock aspect ratio
                  </button>
                </div>
              </div>

              {/* Quick Presets */}
              <div>
                <label className="text-xs lowercase text-white/50 font-semibold block mb-2">
                  quick presets
                </label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '100% original', fn: () => applyPresetScale(1.0) },
                    { label: '75% scale', fn: () => applyPresetScale(0.75) },
                    { label: '50% scale', fn: () => applyPresetScale(0.5) },
                    { label: '1920px (fhd)', fn: () => applyPresetWidth(1920) },
                    { label: '1200px (web)', fn: () => applyPresetWidth(1200) },
                    { label: '800px (thumb)', fn: () => applyPresetWidth(800) },
                  ].map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={p.fn}
                      disabled={processing}
                      className="px-3 h-7 bg-white/[0.05] hover:bg-white/[0.1] rounded-full text-[11px] text-white/80 lowercase transition-all cursor-pointer"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Format & Quality */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] lowercase text-white/40 block mb-1">
                    output format
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    disabled={processing}
                    className="w-full bg-white/[0.04] rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
                  >
                    <option value="image/webp" className="bg-black">webp (efficient)</option>
                    <option value="image/jpeg" className="bg-black">jpeg (standard)</option>
                    <option value="image/png" className="bg-black">png (lossless)</option>
                  </select>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-[10px] lowercase text-white/40">
                      quality ({Math.round(quality * 100)}%)
                    </label>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="1.0"
                    step="0.05"
                    value={quality}
                    onChange={(e) => setQuality(parseFloat(e.target.value))}
                    disabled={format === 'image/png' || processing}
                    className="w-full accent-white mt-1.5"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-6 md:p-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={processing}
            className="px-5 h-10 rounded-full text-xs font-semibold text-white/60 hover:text-white lowercase transition-all cursor-pointer w-full sm:w-auto"
          >
            cancel
          </button>

          <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap justify-end">
            <button
              type="button"
              onClick={handleBatchResizeAll}
              disabled={processing || targetWidth <= 0 || targetHeight <= 0 || !allImages || allImages.length === 0}
              className="flex items-center justify-center gap-2 px-5 h-10 bg-white/[0.06] hover:bg-white/[0.12] text-white font-semibold rounded-full text-xs lowercase transition-all cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              <Layers className="w-3.5 h-3.5" />
              resize all ({allImages?.length || 0})
            </button>

            <button
              type="button"
              onClick={handleResizeAndUpload}
              disabled={processing || targetWidth <= 0 || targetHeight <= 0}
              className="flex items-center justify-center gap-2 px-6 h-10 bg-white text-black font-semibold rounded-full text-xs lowercase hover:bg-white/90 transition-all shadow-xl cursor-pointer disabled:opacity-50 w-full sm:w-auto"
            >
              {processing && !batchProgress ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  overwriting...
                </>
              ) : (
                <>
                  <HardDrive className="w-3.5 h-3.5" />
                  resize image
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
