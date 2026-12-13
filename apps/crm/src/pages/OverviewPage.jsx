import React, { useEffect, useState } from 'react';
import { Film, Images, Users, Eye } from 'lucide-react';
import { listVideos, listAlbums, listMembers } from '../services/crmService';

export default function OverviewPage() {
  const [stats, setStats] = useState({
    videos: 0,
    publishedVideos: 0,
    views: 0,
    albums: 0,
    members: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      listVideos().catch(() => []),
      listAlbums().catch(() => []),
      listMembers().catch(() => []),
    ])
      .then(([videos, albums, members]) => {
        setStats({
          videos: videos.length,
          publishedVideos: videos.filter((v) => v.published).length,
          views: videos.reduce((acc, v) => acc + (v.views || 0), 0),
          albums: albums.length,
          members: members.length,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    { label: 'Total Videos', value: stats.videos, sub: `${stats.publishedVideos} published`, icon: Film },
    { label: 'Total Views', value: stats.views, sub: 'Across channel videos', icon: Eye },
    { label: 'Photo Albums', value: stats.albums, sub: 'Curated collections', icon: Images },
    { label: 'Members', value: stats.members, sub: 'Registered accounts', icon: Users },
  ];

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-white">Overview</h1>
      <p className="mt-1 text-sm text-neutral-400">
        Snapshot of your Watch channel and member community.
      </p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, sub, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-neutral-800 bg-neutral-900/50 p-5"
          >
            <div className="flex items-center justify-between text-neutral-400">
              <span className="text-xs font-medium">{label}</span>
              <Icon className="h-4 w-4" />
            </div>
            <div className="mt-3 text-3xl font-semibold tracking-tight text-white">
              {loading ? '—' : value.toLocaleString()}
            </div>
            <p className="mt-1 text-xs text-neutral-500">{sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
