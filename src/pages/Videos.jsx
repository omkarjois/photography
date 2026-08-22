import React, { useState } from 'react';
import { Play, ExternalLink, X } from 'lucide-react';
import { useGallery } from '../hooks/useGallery';
import { extractYoutubeId } from '../services/portfolioService';

export default function Videos() {
  const { videos, loading } = useGallery();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const getYoutubeEmbedUrl = (url, id) => {
    const videoId = id || extractYoutubeId(url);
    if (!videoId) return null;
    return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
  };

  const getYoutubeThumbnail = (video) => {
    const videoId = extractYoutubeId(video.youtubeUrl) || video.youtubeId;
    if (videoId && videoId !== 'dQw4w9WgXcQ') {
      return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
    }
    if (video.thumbnail && !video.thumbnail.includes('dQw4w9WgXcQ')) {
      return video.thumbnail;
    }
    return 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1000&auto=format&fit=crop';
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-black text-white flex justify-center items-center">
        <div className="text-[10px] tracking-[0.4em] uppercase text-white/40 animate-pulse">
          Loading Films
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-black text-white pt-32 pb-24 px-6 md:px-12 lg:px-24 animate-[fadeIn_1s_ease-out] overflow-y-auto">
      
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-20 border-b border-white/20 pb-8 gap-6">
        <div>
          <h1 className="text-4xl md:text-6xl font-bold tracking-tighter">THE FILMS</h1>
          <p className="text-[10px] tracking-[0.2em] text-white/50 uppercase mt-2">
            Wildlife & Documentary Cinema
          </p>
        </div>

        <a 
          href="https://www.youtube.com/@omkarjois1554/videos" 
          target="_blank" 
          rel="noopener noreferrer"
          className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] font-semibold text-white/70 hover:text-white border border-white/20 hover:border-white px-5 py-3 transition-colors rounded-none"
        >
          <span>Visit YouTube Channel</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Video Cards Grid */}
      {(!videos || videos.length === 0) ? (
        <div className="py-24 text-center border border-white/10 rounded-lg">
          <p className="text-xs text-white/40 tracking-widest uppercase mb-4">No video films listed yet.</p>
          <a
            href="https://www.youtube.com/@omkarjois1554/videos"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[10px] uppercase tracking-[0.2em] text-white underline opacity-70 hover:opacity-100"
          >
            Check Channel @omkarjois1554
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12 lg:gap-16">
          {videos.map((video) => {
            const videoId = extractYoutubeId(video.youtubeUrl) || video.youtubeId;
            const embedUrl = getYoutubeEmbedUrl(video.youtubeUrl, videoId);
            const thumbnail = getYoutubeThumbnail(video);

            return (
              <div
                key={video.id}
                className="group cursor-pointer flex flex-col"
                onClick={() => embedUrl && setSelectedVideo({ ...video, embedUrl })}
              >
                {/* Video Thumbnail Card */}
                <div className="relative aspect-[16/9] overflow-hidden mb-6 border border-white/10 bg-neutral-900">
                  <img
                    src={thumbnail}
                    alt={video.title}
                    onError={(e) => {
                      if (videoId && e.target.src !== `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`) {
                        e.target.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-all duration-[1200ms] opacity-90 group-hover:opacity-100"
                  />
                  <div className="absolute top-4 right-4 bg-black/80 px-3 py-1 text-[10px] tracking-[0.2em] border border-white/10">
                    {video.year || '2025'}
                  </div>

                  {/* Play Overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-80 group-hover:opacity-100 transition-opacity duration-500 flex items-center justify-center backdrop-blur-[1px]">
                    <div className="w-14 h-14 rounded-full bg-white/10 border border-white/40 flex items-center justify-center group-hover:scale-110 group-hover:bg-white group-hover:text-black transition-all duration-300 shadow-2xl">
                      <Play className="w-6 h-6 fill-current translate-x-0.5" />
                    </div>
                  </div>
                </div>

                {/* Video Meta Info */}
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <p className="text-[10px] font-semibold tracking-[0.2em] text-white/50 mb-1.5 uppercase">
                      {video.genre || 'DOCUMENTARY'}
                    </p>
                    <h3 className="text-xl font-light tracking-tight group-hover:text-white/80 transition-colors leading-snug">
                      {video.title}
                    </h3>
                    {video.description && (
                      <p className="text-xs text-white/60 font-light mt-2 line-clamp-2 leading-relaxed">
                        {video.description}
                      </p>
                    )}
                  </div>
                  <p className="text-2xl font-light text-white/20 select-none">
                    {video.number}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Embedded YouTube Lightbox Modal */}
      {selectedVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 md:p-8 animate-[fadeIn_0.25s_ease-out]"
          onClick={() => setSelectedVideo(null)}
        >
          {/* Header */}
          <div className="w-full relative flex justify-center items-center text-white/70 py-2">
            <span className="text-xs uppercase tracking-[0.2em] font-medium text-white/80 text-center truncate max-w-[70vw]">
              {selectedVideo.title}
            </span>
            <button
              onClick={() => setSelectedVideo(null)}
              className="absolute right-0 p-2 text-white/70 hover:text-white transition-colors cursor-pointer"
              aria-label="Close video player"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Player iFrame Container */}
          <div className="flex-1 flex items-center justify-center w-full my-4">
            <div 
              className="w-full max-w-5xl aspect-[16/9] bg-black border border-white/20 shadow-2xl rounded-sm overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <iframe
                src={selectedVideo.embedUrl}
                title={selectedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
