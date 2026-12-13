import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Images } from 'lucide-react';
import { fetchPublishedAlbums } from '../services/channelService';

export default function AlbumsPage() {
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchPublishedAlbums()
      .then((data) => {
        if (active) setAlbums(data);
      })
      .catch((err) => {
        console.error(err);
        if (active) setError(err?.message || 'Could not load albums.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Photo Albums
        </h1>
        <p className="mt-1 text-sm text-neutral-400">
          Curated photography collections exclusive to members.
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="aspect-[4/3] animate-pulse rounded-2xl bg-neutral-900" />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-800 py-24 text-center">
          <Images className="mb-3 h-10 w-10 text-neutral-600" />
          <h2 className="text-lg font-medium text-neutral-200">No albums yet</h2>
          <p className="mt-1 text-sm text-neutral-500">
            Create and publish photo albums from your CRM dashboard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <Link
              key={album.id}
              to={`/albums/${album.id}`}
              className="group relative block overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900"
            >
              <div className="aspect-[4/3] w-full overflow-hidden">
                {album.coverUrl ? (
                  <img
                    src={album.coverUrl}
                    alt={album.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-700">
                    <Images className="h-10 w-10" />
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-base font-medium text-white">
                    {album.title}
                  </h3>
                  {album.year && (
                    <span className="shrink-0 text-xs text-neutral-500">
                      {album.year}
                    </span>
                  )}
                </div>
                {album.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-neutral-400">
                    {album.description}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-2 text-xs text-neutral-500">
                  {album.category && (
                    <span className="rounded bg-neutral-800 px-2 py-0.5 text-[11px] text-neutral-300">
                      {album.category}
                    </span>
                  )}
                  <span>{album.photoCount || 0} photos</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
