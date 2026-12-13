import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Eye, Film } from 'lucide-react';
import { fetchPublishedVideos } from '../services/channelService';
import { formatDate, formatDuration } from '@shared/firebase';

export default function HomePage({ searchQuery }) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    let active = true;
    fetchPublishedVideos()
      .then((data) => {
        if (active) setVideos(data);
      })
      .catch((err) => {
        console.error(err);
        if (active) setError(err?.message || 'Could not load videos.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(['All']);
    videos.forEach((v) => {
      if (v.category) set.add(v.category);
    });
    return Array.from(set);
  }, [videos]);

  const filteredVideos = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return videos.filter((v) => {
      const catOk = selectedCategory === 'All' || v.category === selectedCategory;
      const searchOk =
        !q ||
        v.title?.toLowerCase().includes(q) ||
        v.description?.toLowerCase().includes(q) ||
        v.category?.toLowerCase().includes(q) ||
        (v.tags || []).some((t) => t.toLowerCase().includes(q));
      return catOk && searchOk;
    });
  }, [videos, selectedCategory, searchQuery]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {categories.length > 1 && (
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                selectedCategory === cat
                  ? 'bg-white text-black'
                  : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800 border border-neutral-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="animate-pulse">
              <div className="aspect-video w-full rounded-xl bg-neutral-900" />
              <div className="mt-3 h-4 w-3/4 rounded bg-neutral-900" />
              <div className="mt-2 h-3 w-1/2 rounded bg-neutral-900" />
            </div>
          ))}
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-800 py-24 text-center">
          <Film className="mb-3 h-10 w-10 text-neutral-600" />
          <h2 className="text-lg font-medium text-neutral-200">No videos yet</h2>
          <p className="mt-1 max-w-sm text-sm text-neutral-500">
            {searchQuery
              ? 'No videos match your search. Try another keyword.'
              : 'Publish videos from your CRM dashboard to see them here.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {filteredVideos.map((video) => (
            <Link key={video.id} to={`/watch/${video.id}`} className="group block">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-neutral-900 border border-neutral-800/70">
                {video.thumbnailUrl ? (
                  <img
                    src={video.thumbnailUrl}
                    alt={video.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-neutral-700">
                    <Play className="h-10 w-10" />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/20 flex items-center justify-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-black opacity-0 scale-90 transition group-hover:opacity-100 group-hover:scale-100 shadow-lg">
                    <Play className="h-5 w-5 fill-current ml-0.5" />
                  </span>
                </div>
                {video.duration && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
                    {formatDuration(video.duration)}
                  </span>
                )}
              </div>

              <div className="mt-3">
                <h3 className="line-clamp-2 text-sm font-medium text-neutral-100 group-hover:text-white">
                  {video.title}
                </h3>
                <div className="mt-1.5 flex items-center gap-2 text-xs text-neutral-400">
                  {video.category && (
                    <span className="rounded bg-neutral-900 px-1.5 py-0.5 text-[11px] text-neutral-300 border border-neutral-800">
                      {video.category}
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <Eye className="h-3 w-3" />
                    {video.views || 0}
                  </span>
                  {video.createdAt && <span>• {formatDate(video.createdAt)}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
