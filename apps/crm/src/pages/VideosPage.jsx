import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Eye,
  EyeOff,
  Upload,
  X,
  Film,
  Link as LinkIcon,
  CheckCircle2,
  FolderOpen,
  Sparkles,
} from 'lucide-react';
import {
  listVideos,
  createVideo,
  updateVideo,
  deleteVideo,
  startAssetUpload,
} from '../services/crmService';
import {
  compressVideoForWeb,
  extractBestThumbnail,
  formatBytes,
  formatDurationFromSeconds,
  getVideoMetadata,
} from '@shared/videoOptimizer';

const VIDEO_STORAGE_FOLDER = 'watch-videos';
const THUMB_STORAGE_FOLDER = 'watch-videos/thumbnails';

const QUALITY_PRESETS = [
  { id: '720p', label: '720p Web (Recommended)', maxDimension: 1280, targetBitrate: 2_200_000 },
  { id: '1080p', label: '1080p HD', maxDimension: 1920, targetBitrate: 4_000_000 },
  { id: 'original', label: 'Original (No Compression)', maxDimension: 0, targetBitrate: 0 },
];

const EMPTY_FORM = {
  title: '',
  description: '',
  videoUrl: '',
  storagePath: '',
  thumbnailUrl: '',
  thumbnailStoragePath: '',
  category: 'Documentary',
  duration: '',
  tags: '',
  published: true,
};

export default function VideosPage() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [sourceMode, setSourceMode] = useState('upload'); // 'upload' | 'url'
  const [qualityPreset, setQualityPreset] = useState('720p');
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [pipeline, setPipeline] = useState(null); // { stage, label, pct, detail }
  const [compressionStats, setCompressionStats] = useState(null); // { originalSize, compressedSize, ratio, usedOriginal }
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const activeTaskRef = useRef(null);
  const abortControllerRef = useRef(null);

  const load = async () => {
    setLoading(true);
    try {
      setVideos(await listVideos());
    } catch (err) {
      setError('Failed to load videos.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    return () => {
      activeTaskRef.current?.cancel();
      abortControllerRef.current?.abort();
    };
  }, []);

  const openCreate = () => {
    setEditingId(null);
    setSourceMode('upload');
    setForm(EMPTY_FORM);
    setCompressionStats(null);
    setError('');
    setPipeline(null);
    setModalOpen(true);
  };

  const openEdit = (video) => {
    setEditingId(video.id);
    setSourceMode(video.storagePath ? 'upload' : 'url');
    setForm({
      title: video.title || '',
      description: video.description || '',
      videoUrl: video.videoUrl || '',
      storagePath: video.storagePath || '',
      thumbnailUrl: video.thumbnailUrl || '',
      thumbnailStoragePath: video.thumbnailStoragePath || '',
      category: video.category || 'General',
      duration: video.duration || '',
      tags: (video.tags || []).join(', '),
      published: Boolean(video.published),
    });
    setCompressionStats(null);
    setError('');
    setPipeline(null);
    setModalOpen(true);
  };

  const cancelPipeline = (silent = false) => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    activeTaskRef.current?.cancel();
    activeTaskRef.current = null;
    setPipeline(null);
    if (!silent) setError('Processing cancelled.');
  };

  const closeModal = () => {
    cancelPipeline(true);
    setModalOpen(false);
  };

  const uploadVideoFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Please choose a valid video file (MP4, MOV, WebM, etc.).');
      return;
    }

    setError('');
    setCompressionStats(null);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    // Auto-fill title from filename if empty
    if (!form.title.trim()) {
      const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setForm((prev) => ({ ...prev, title: cleanTitle }));
    }

    try {
      // 1. Metadata + Duration
      setPipeline({
        stage: 'analyze',
        label: 'Analyzing video & picking best thumbnail frame...',
        pct: 10,
        detail: formatBytes(file.size),
      });

      const meta = await getVideoMetadata(file);
      if (meta.durationFormatted) {
        setForm((prev) =>
          prev.duration ? prev : { ...prev, duration: meta.durationFormatted }
        );
      }

      // 2. Auto-pick and upload thumbnail if user hasn't uploaded one yet
      if (!form.thumbnailUrl) {
        const thumbFile = await extractBestThumbnail(file, 1280);
        if (abortController.signal.aborted) return;

        if (thumbFile) {
          setPipeline({
            stage: 'thumbnail',
            label: `Uploading auto-picked thumbnail to ${THUMB_STORAGE_FOLDER}/`,
            pct: 15,
            detail: formatBytes(thumbFile.size),
          });
          const thumbTask = startAssetUpload(
            thumbFile,
            THUMB_STORAGE_FOLDER,
            (info) => {
              setPipeline({
                stage: 'thumbnail',
                label: `Uploading auto-picked thumbnail to ${THUMB_STORAGE_FOLDER}/`,
                pct: info.pct,
                detail: `${formatBytes(info.transferred)} / ${formatBytes(info.total)}`,
              });
            }
          );
          activeTaskRef.current = thumbTask;
          try {
            const thumbRes = await thumbTask.promise;
            setForm((prev) => ({
              ...prev,
              thumbnailUrl: thumbRes.url,
              thumbnailStoragePath: thumbRes.storagePath,
            }));
          } catch (thumbErr) {
            if (thumbErr?.code === 'storage/canceled') return;
            console.warn('Auto thumbnail upload failed:', thumbErr);
          } finally {
            activeTaskRef.current = null;
          }
        }
      }

      if (abortController.signal.aborted) return;

      // 3. Compress full-length video for web
      let fileToUpload = file;
      const preset = QUALITY_PRESETS.find((p) => p.id === qualityPreset);

      if (preset && preset.id !== 'original') {
        setPipeline({
          stage: 'compress',
          label: `Optimizing video (${preset.label})...`,
          pct: 0,
          detail: `Keep this tab open • ${formatBytes(file.size)}`,
        });

        const result = await compressVideoForWeb(file, {
          maxDimension: preset.maxDimension,
          targetBitrate: preset.targetBitrate,
          signal: abortController.signal,
          onProgress: ({ pct, currentTime, duration }) => {
            setPipeline({
              stage: 'compress',
              label: `Optimizing video (${preset.label})...`,
              pct,
              detail: `${formatDurationFromSeconds(currentTime)} / ${formatDurationFromSeconds(duration)}`,
            });
          },
        });

        if (result.aborted || abortController.signal.aborted) return;

        fileToUpload = result.file;
        setCompressionStats({
          originalSize: result.originalSize,
          compressedSize: result.compressedSize,
          ratio: result.compressionRatio,
          usedOriginal: result.usedOriginal,
        });
      }

      // 4. Upload optimized video to Firebase Storage
      setPipeline({
        stage: 'upload',
        label: `Uploading to ${VIDEO_STORAGE_FOLDER}/`,
        pct: 0,
        detail: `0.0 MB / ${formatBytes(fileToUpload.size)}`,
      });

      const videoTask = startAssetUpload(
        fileToUpload,
        VIDEO_STORAGE_FOLDER,
        (info) => {
          setPipeline({
            stage: 'upload',
            label: `Uploading to ${VIDEO_STORAGE_FOLDER}/`,
            pct: info.pct,
            detail: `${formatBytes(info.transferred)} / ${formatBytes(info.total)}`,
          });
        }
      );
      activeTaskRef.current = videoTask;

      const { url, storagePath } = await videoTask.promise;
      setForm((prev) => ({ ...prev, videoUrl: url, storagePath }));
    } catch (err) {
      if (err?.code !== 'storage/canceled' && !abortController.signal.aborted) {
        setError(`Processing failed: ${err.message}`);
      }
    } finally {
      activeTaskRef.current = null;
      abortControllerRef.current = null;
      setPipeline(null);
    }
  };

  const handleVideoInput = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    uploadVideoFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    uploadVideoFile(file);
  };

  const handleThumbUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setPipeline({
      stage: 'thumbnail',
      label: `Uploading thumbnail to ${THUMB_STORAGE_FOLDER}/`,
      pct: 0,
      detail: formatBytes(file.size),
    });
    const task = startAssetUpload(file, THUMB_STORAGE_FOLDER, (info) => {
      setPipeline({
        stage: 'thumbnail',
        label: `Uploading thumbnail to ${THUMB_STORAGE_FOLDER}/`,
        pct: info.pct,
        detail: `${formatBytes(info.transferred)} / ${formatBytes(info.total)}`,
      });
    });
    activeTaskRef.current = task;
    try {
      const { url, storagePath } = await task.promise;
      setForm((prev) => ({
        ...prev,
        thumbnailUrl: url,
        thumbnailStoragePath: storagePath,
      }));
    } catch (err) {
      if (err?.code !== 'storage/canceled') {
        setError(`Thumbnail upload failed: ${err.message}`);
      }
    } finally {
      activeTaskRef.current = null;
      setPipeline(null);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.videoUrl.trim()) {
      setError('Title and a video (uploaded file or URL) are required.');
      return;
    }
    setSaving(true);
    setError('');
    const payload = {
      title: form.title,
      description: form.description,
      videoUrl: form.videoUrl,
      thumbnailUrl: form.thumbnailUrl,
      category: form.category,
      duration: form.duration,
      tags: form.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      published: form.published,
      ...(form.storagePath ? { storagePath: form.storagePath } : {}),
      ...(form.thumbnailStoragePath
        ? { thumbnailStoragePath: form.thumbnailStoragePath }
        : {}),
    };

    try {
      if (editingId) {
        await updateVideo(editingId, payload);
      } else {
        await createVideo(payload);
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to save video.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (video) => {
    await updateVideo(video.id, { published: !video.published });
    setVideos((prev) =>
      prev.map((v) => (v.id === video.id ? { ...v, published: !v.published } : v))
    );
  };

  const handleDelete = async (video) => {
    const msg = video.storagePath
      ? 'Delete this video and remove its file from Firebase Storage?'
      : 'Delete this video permanently?';
    if (!window.confirm(msg)) return;
    await deleteVideo(video);
    setVideos((prev) => prev.filter((v) => v.id !== video.id));
  };

  const isBusy = pipeline !== null;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Videos</h1>
          <p className="mt-1 text-sm text-neutral-400">
            Videos are automatically compressed for web and saved in{' '}
            <code className="rounded bg-neutral-900 px-1.5 py-0.5 text-xs text-neutral-300 border border-neutral-800">
              {VIDEO_STORAGE_FOLDER}/
            </code>{' '}
            with an auto-picked thumbnail.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 transition"
        >
          <Plus className="h-4 w-4" />
          Add Video
        </button>
      </div>

      {error && !modalOpen && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-2xl border border-neutral-800 bg-neutral-900/40">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-neutral-800 text-xs text-neutral-400">
            <tr>
              <th className="px-4 py-3 font-medium">Video</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 font-medium">Source</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Views</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-800/70">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-neutral-500">
                  Loading videos...
                </td>
              </tr>
            ) : videos.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-neutral-500">
                  No videos yet. Click &ldquo;Add Video&rdquo; to upload your first one.
                </td>
              </tr>
            ) : (
              videos.map((video) => (
                <tr key={video.id} className="hover:bg-neutral-900/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                        {video.thumbnailUrl ? (
                          <img
                            src={video.thumbnailUrl}
                            alt={video.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-600">
                            <Film className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-neutral-100 max-w-xs">
                          {video.title}
                        </p>
                        <p className="truncate text-xs text-neutral-500 max-w-xs">
                          {video.duration || '—'}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{video.category || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded bg-neutral-900 px-2 py-0.5 text-[11px] text-neutral-300 border border-neutral-800">
                      {video.storagePath ? (
                        <>
                          <FolderOpen className="h-3 w-3 text-neutral-400" />
                          Storage
                        </>
                      ) : (
                        <>
                          <LinkIcon className="h-3 w-3 text-neutral-400" />
                          URL
                        </>
                      )}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        video.published
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                          : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                      }`}
                    >
                      {video.published ? 'Published' : 'Draft'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-neutral-300">{video.views || 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => togglePublish(video)}
                        title={video.published ? 'Unpublish' : 'Publish'}
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                      >
                        {video.published ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => openEdit(video)}
                        title="Edit"
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-800 hover:text-white"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(video)}
                        title="Delete"
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950 p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingId ? 'Edit Video' : 'Add New Video'}
              </h2>
              <button
                onClick={closeModal}
                className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-900 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            )}

            {pipeline && (
              <div className="mb-4 rounded-xl border border-neutral-800 bg-neutral-900/70 p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-neutral-200">
                  <span className="truncate flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    {pipeline.label}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-neutral-400">
                      {pipeline.detail} ({pipeline.pct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelPipeline(false)}
                      className="text-red-400 hover:text-red-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-800">
                  <div
                    className="h-full bg-white transition-all duration-150"
                    style={{ width: `${pipeline.pct}%` }}
                  />
                </div>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-neutral-400">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Him & Her | Kanakpura 2026"
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                />
              </div>

              {/* Source Mode Tabs */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs text-neutral-400">Video Source *</label>
                  <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setSourceMode('upload')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                        sourceMode === 'upload'
                          ? 'bg-neutral-800 text-white'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <Upload className="h-3 w-3" />
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourceMode('url')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 transition ${
                        sourceMode === 'url'
                          ? 'bg-neutral-800 text-white'
                          : 'text-neutral-400 hover:text-white'
                      }`}
                    >
                      <LinkIcon className="h-3 w-3" />
                      Paste URL
                    </button>
                  </div>
                </div>

                {sourceMode === 'upload' ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-neutral-400">Web Optimization:</span>
                      <select
                        value={qualityPreset}
                        disabled={isBusy}
                        onChange={(e) => setQualityPreset(e.target.value)}
                        className="rounded-lg border border-neutral-800 bg-neutral-900 px-2.5 py-1 text-xs text-neutral-200 outline-none focus:border-neutral-600"
                      >
                        {QUALITY_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                        dragActive
                          ? 'border-white bg-neutral-900'
                          : form.videoUrl && form.storagePath
                          ? 'border-emerald-500/40 bg-emerald-500/5'
                          : 'border-neutral-800 bg-neutral-900/40 hover:border-neutral-600'
                      }`}
                    >
                      {form.videoUrl && form.storagePath ? (
                        <>
                          <CheckCircle2 className="mb-2 h-6 w-6 text-emerald-400" />
                          <p className="text-sm font-medium text-emerald-300">
                            Video optimized &amp; uploaded
                          </p>
                          {compressionStats && !compressionStats.usedOriginal && (
                            <p className="mt-1 text-xs text-emerald-200/80">
                              {formatBytes(compressionStats.originalSize)} →{' '}
                              {formatBytes(compressionStats.compressedSize)} (
                              {compressionStats.ratio}% smaller)
                            </p>
                          )}
                          <p className="mt-1 max-w-full truncate text-[11px] text-neutral-400">
                            {form.storagePath}
                          </p>
                          <span className="mt-2 text-xs text-neutral-300 underline">
                            Click to replace video file
                          </span>
                        </>
                      ) : (
                        <>
                          <Film className="mb-2 h-6 w-6 text-neutral-400" />
                          <p className="text-sm font-medium text-neutral-200">
                            Drop a video file here or click to browse
                          </p>
                          <p className="mt-1 text-xs text-neutral-500">
                            Auto-picks thumbnail, compresses full length, saves to{' '}
                            <code className="text-neutral-300">
                              {VIDEO_STORAGE_FOLDER}/
                            </code>
                          </p>
                        </>
                      )}
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        disabled={isBusy}
                        onChange={handleVideoInput}
                      />
                    </label>
                  </div>
                ) : (
                  <input
                    required
                    value={form.videoUrl}
                    onChange={(e) =>
                      setForm({ ...form, videoUrl: e.target.value, storagePath: '' })
                    }
                    placeholder="https://youtube.com/watch?v=... or https://.../video.mp4"
                    className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs text-neutral-400">
                  Thumbnail (auto-picked on upload, or replace manually)
                </label>
                <div className="flex items-center gap-3">
                  {form.thumbnailUrl && (
                    <img
                      src={form.thumbnailUrl}
                      alt="Thumbnail preview"
                      className="h-12 w-20 shrink-0 rounded-lg border border-neutral-800 object-cover bg-neutral-900"
                    />
                  )}
                  <input
                    value={form.thumbnailUrl}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        thumbnailUrl: e.target.value,
                        thumbnailStoragePath: '',
                      })
                    }
                    placeholder="Auto-generated when video is uploaded..."
                    className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-300 hover:bg-neutral-800">
                    <Upload className="h-3.5 w-3.5" />
                    Replace
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={isBusy}
                      onChange={handleThumbUpload}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-neutral-400">Category</label>
                  <input
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-neutral-400">
                    Duration (auto-detected)
                  </label>
                  <input
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    placeholder="12:34"
                    className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-neutral-400">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-neutral-400">
                  Tags (comma separated)
                </label>
                <input
                  value={form.tags}
                  onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  placeholder="wildlife, behind-the-scenes, 4k"
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none focus:border-neutral-600"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-neutral-300">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({ ...form, published: e.target.checked })}
                  className="rounded border-neutral-700"
                />
                Publish immediately to Watch
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-neutral-700 px-4 py-2 text-sm text-neutral-300 hover:bg-neutral-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || isBusy || !form.videoUrl.trim()}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Video'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
