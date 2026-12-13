import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { fetchAlbumWithPhotos } from '../services/channelService';

export default function AlbumDetailPage() {
  const { albumId } = useParams();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(null);

  useEffect(() => {
    let active = true;
    fetchAlbumWithPhotos(albumId)
      .then((data) => {
        if (active) setAlbum(data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [albumId]);

  useEffect(() => {
    if (activeIndex === null || !album?.photos?.length) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((i) => (i + 1) % album.photos.length);
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => (i - 1 + album.photos.length) % album.photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, album]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-8 w-48 animate-pulse rounded bg-neutral-900" />
      </div>
    );
  }

  if (!album) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h2 className="text-xl font-semibold text-white">Album not found</h2>
        <Link
          to="/albums"
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-medium text-black"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Albums
        </Link>
      </div>
    );
  }

  const photos = album.photos || [];
  const activePhoto = activeIndex !== null ? photos[activeIndex] : null;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <Link
        to="/albums"
        className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        All Albums
      </Link>

      <div className="mt-4 mb-8">
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
          {album.title}
        </h1>
        {album.description && (
          <p className="mt-2 max-w-2xl text-sm text-neutral-400">
            {album.description}
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-neutral-500">
          {album.category && <span>{album.category}</span>}
          {album.location && <span>• {album.location}</span>}
          {album.year && <span>• {album.year}</span>}
          <span>• {photos.length} photos</span>
        </div>
      </div>

      {photos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-800 py-16 text-center text-sm text-neutral-500">
          No photos have been added to this album yet.
        </div>
      ) : (
        <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 space-y-4">
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              onClick={() => setActiveIndex(idx)}
              className="group relative block w-full break-inside-avoid overflow-hidden rounded-xl border border-neutral-800 bg-neutral-900 text-left"
            >
              <img
                src={photo.url}
                alt={photo.title || `Photo ${idx + 1}`}
                loading="lazy"
                className="w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              />
              {(photo.title || photo.caption) && (
                <div className="p-3">
                  {photo.title && (
                    <p className="text-xs font-medium text-neutral-200">{photo.title}</p>
                  )}
                  {photo.caption && (
                    <p className="mt-0.5 text-[11px] text-neutral-500">{photo.caption}</p>
                  )}
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      {activePhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4">
          <button
            onClick={() => setActiveIndex(null)}
            className="absolute right-4 top-4 rounded-full bg-neutral-900/80 p-2 text-white hover:bg-neutral-800"
            aria-label="Close lightbox"
          >
            <X className="h-5 w-5" />
          </button>

          {photos.length > 1 && (
            <>
              <button
                onClick={() =>
                  setActiveIndex((activeIndex - 1 + photos.length) % photos.length)
                }
                className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full bg-neutral-900/80 p-2.5 text-white hover:bg-neutral-800"
                aria-label="Previous photo"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={() => setActiveIndex((activeIndex + 1) % photos.length)}
                className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full bg-neutral-900/80 p-2.5 text-white hover:bg-neutral-800"
                aria-label="Next photo"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}

          <div className="flex max-h-[90vh] max-w-[90vw] flex-col items-center">
            <img
              src={activePhoto.url}
              alt={activePhoto.title || 'Photo'}
              className="max-h-[82vh] max-w-full rounded-lg object-contain"
            />
            {(activePhoto.title || activePhoto.caption) && (
              <div className="mt-3 text-center">
                {activePhoto.title && (
                  <p className="text-sm font-medium text-white">{activePhoto.title}</p>
                )}
                {activePhoto.caption && (
                  <p className="mt-0.5 text-xs text-neutral-400">
                    {activePhoto.caption}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
