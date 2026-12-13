import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Upload, X, Images, Eye, EyeOff } from 'lucide-react';
import {
  listAlbums,
  createAlbum,
  updateAlbum,
  deleteAlbum,
  listAlbumPhotos,
  addPhotoToAlbum,
  deletePhotoFromAlbum,
  uploadAsset,
} from '../services/crmService';

const EMPTY_ALBUM = {
  title: '',
  description: '',
  coverUrl: '',
  category: 'Photography',
  location: '',
  year: String(new Date().getFullYear()),
  published: true,
};

export default function AlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ALBUM);
  const [saving, setSaving] = useState(false);
  const [uploadPct, setUploadPct] = useState(null);
  const [error, setError] = useState('');

  // Photo manager drawer
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [photoForm, setPhotoForm] = useState({ title: '', caption: '', url: '' });

  const load = async () => {
    setLoading(true);
    try {
      setAlbums(await listAlbums());
    } catch (err) {
      setError('Failed to load albums.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openManagePhotos = async (album) => {
    setActiveAlbum(album);
    setPhotos([]);
    setPhotoForm({ title: '', caption: '', url: '' });
    try {
      setPhotos(await listAlbumPhotos(album.id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpload = async (e, onUrl, folder) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadPct(0);
    try {
      const url = await uploadAsset(file, folder, setUploadPct);
      onUrl(url);
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploadPct(null);
    }
  };

  const handleCreateAlbum = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      await createAlbum(form);
      setModalOpen(false);
      setForm(EMPTY_ALBUM);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to create album.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (album) => {
    await updateAlbum(album.id, { published: !album.published });
    setAlbums((prev) =>
      prev.map((a) => (a.id === album.id ? { ...a, published: !a.published } : a))
    );
  };

  const handleDeleteAlbum = async (albumId) => {
    if (!window.confirm('Delete this album and all its photos?')) return;
    await deleteAlbum(albumId);
    setAlbums((prev) => prev.filter((a) => a.id !== albumId));
    if (activeAlbum?.id === albumId) setActiveAlbum(null);
  };

  const handleAddPhoto = async (e) => {
    e.preventDefault();
    if (!activeAlbum || !photoForm.url.trim()) return;
    setSaving(true);
    try {
      const created = await addPhotoToAlbum(activeAlbum.id, {
        ...photoForm,
        sequence: photos.length,
      });
      setPhotos((prev) => [...prev, created]);
      setPhotoForm({ title: '', caption: '', url: '' });
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === activeAlbum.id
            ? { ...a, photoCount: (a.photoCount || 0) + 1 }
            : a
        )
      );
    } catch (err) {
      setError(err.message || 'Failed to add photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (!activeAlbum) return;
    await deletePhotoFromAlbum(activeAlbum.id, photoId);
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
    setAlbums((prev) =>
      prev.map((a) =>
        a.id === activeAlbum.id
          ? { ...a, photoCount: Math.max(0, (a.photoCount || 1) - 1) }
          : a
      )
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Photo Albums
          </h1>
          <p className="mt-1 text-sm text-neutral-400">
            Create curated member albums and upload photos.
          </p>
        </div>
        <button
          onClick={() => {
            setForm(EMPTY_ALBUM);
            setError('');
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 transition"
        >
          <Plus className="h-4 w-4" />
          New Album
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-6 text-sm text-neutral-500">Loading albums...</div>
      ) : albums.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-neutral-800 py-16 text-center text-sm text-neutral-500">
          No albums yet. Create your first photo album.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <div
              key={album.id}
              className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900/40"
            >
              <div className="aspect-[16/10] w-full bg-neutral-900">
                {album.coverUrl ? (
                  <img
                    src={album.coverUrl}
                    alt={album.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-700">
                    <Images className="h-8 w-8" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-medium text-white">{album.title}</h3>
                    <p className="text-xs text-neutral-500">
                      {album.photoCount || 0} photos • {album.year || '—'}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      album.published
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-neutral-800 text-neutral-400'
                    }`}
                  >
                    {album.published ? 'Live' : 'Draft'}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <button
                    onClick={() => openManagePhotos(album)}
                    className="flex-1 rounded-lg bg-neutral-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-700 transition"
                  >
                    Manage Photos
                  </button>
                  <button
                    onClick={() => handleTogglePublish(album)}
                    className="rounded-lg border border-neutral-800 p-1.5 text-neutral-400 hover:text-white"
                    title={album.published ? 'Unpublish' : 'Publish'}
                  >
                    {album.published ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDeleteAlbum(album.id)}
                    className="rounded-lg border border-neutral-800 p-1.5 text-neutral-400 hover:border-red-500/40 hover:text-red-300"
                    title="Delete album"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Album Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Create Album</h2>
              <button
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAlbum} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs text-neutral-400">Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-neutral-400">Cover URL</label>
                <div className="flex gap-2">
                  <input
                    value={form.coverUrl}
                    onChange={(e) => setForm({ ...form, coverUrl: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-300 hover:bg-neutral-800">
                    <Upload className="h-3.5 w-3.5" />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUpload(
                          e,
                          (url) => setForm((p) => ({ ...p, coverUrl: url })),
                          'channel/albums'
                        )
                      }
                    />
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  placeholder="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                />
                <input
                  placeholder="Location"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                />
                <input
                  placeholder="Year"
                  value={form.year}
                  onChange={(e) => setForm({ ...form, year: e.target.value })}
                  className="rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
                />
              </div>
              <textarea
                rows={3}
                placeholder="Album description..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2 text-sm text-white outline-none"
              />
              <label className="flex items-center gap-2 text-sm text-neutral-300">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({ ...form, published: e.target.checked })}
                />
                Publish immediately
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-neutral-700 px-4 py-2 text-sm text-neutral-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadPct !== null}
                  className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Album'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Album Photos Modal */}
      {activeAlbum && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-neutral-800 bg-neutral-950 p-6">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {activeAlbum.title} — Photos
                </h2>
                <p className="text-xs text-neutral-400">{photos.length} photos in album</p>
              </div>
              <button
                onClick={() => setActiveAlbum(null)}
                className="text-neutral-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {uploadPct !== null && (
              <div className="mb-4 text-xs text-neutral-400">
                Uploading photo... {uploadPct}%
              </div>
            )}

            <form
              onSubmit={handleAddPhoto}
              className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-neutral-800 bg-neutral-900/40 p-4 sm:grid-cols-4"
            >
              <input
                required
                placeholder="Photo URL"
                value={photoForm.url}
                onChange={(e) => setPhotoForm({ ...photoForm, url: e.target.value })}
                className="sm:col-span-2 rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-white outline-none"
              />
              <input
                placeholder="Title (optional)"
                value={photoForm.title}
                onChange={(e) => setPhotoForm({ ...photoForm, title: e.target.value })}
                className="rounded-lg border border-neutral-800 bg-neutral-950 px-3 py-2 text-xs text-white outline-none"
              />
              <div className="flex gap-2">
                <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-neutral-700 px-2.5 py-2 text-xs text-neutral-300 hover:bg-neutral-800">
                  <Upload className="h-3.5 w-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleUpload(
                        e,
                        (url) => setPhotoForm((p) => ({ ...p, url })),
                        `channel/albums/${activeAlbum.id}`
                      )
                    }
                  />
                </label>
                <button
                  type="submit"
                  disabled={saving || uploadPct !== null}
                  className="flex-1 rounded-lg bg-white px-3 py-2 text-xs font-medium text-black disabled:opacity-50"
                >
                  Add
                </button>
              </div>
            </form>

            {photos.length === 0 ? (
              <p className="py-8 text-center text-sm text-neutral-500">
                No photos yet. Upload or paste a URL above.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo) => (
                  <div
                    key={photo.id}
                    className="group relative overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900"
                  >
                    <img
                      src={photo.url}
                      alt={photo.title || 'Photo'}
                      className="aspect-square w-full object-cover"
                    />
                    <button
                      onClick={() => handleDeletePhoto(photo.id)}
                      className="absolute right-2 top-2 rounded-lg bg-black/75 p-1.5 text-red-300 opacity-0 group-hover:opacity-100 transition"
                      title="Delete photo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
