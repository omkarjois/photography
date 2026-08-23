import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, X, ExternalLink } from 'lucide-react';
import { useGallery } from '../hooks/useGallery';
import { extractYoutubeId } from '../services/portfolioService';
import { soundFx } from '../utils/audioEffects';
import SEO from '../components/common/SEO';

const InstagramIcon = ({ className = "w-4 h-4" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export default function Videos() {
  const { videos, loading } = useGallery();
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [selectedVideo, setSelectedVideo] = useState(null);

  // Fallback video items
  const defaultVideos = useMemo(() => [
    {
      id: 'film-1',
      title: 'Echoes of the Wild: Panna Expedition',
      genre: 'Wildlife Documentary',
      year: '2025',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      instagramUrl: 'https://www.instagram.com/omkarjoisphotography/',
      thumbnail: 'https://images.unsplash.com/photo-1552084117-56a98a964082?auto=format&fit=crop&q=80&w=1200'
    },
    {
      id: 'film-2',
      title: 'Shadows in the Bamboo Core Zone',
      genre: 'Short Cinema',
      year: '2024',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      instagramUrl: 'https://www.instagram.com/omkarjoisphotography/',
      thumbnail: 'https://images.unsplash.com/photo-1546182990-dffeafbe841d?auto=format&fit=crop&q=80&w=1200'
    },
    {
      id: 'film-3',
      title: 'Himalayan Solitude & High-Altitude Cats',
      genre: 'Expedition Film',
      year: '2024',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      instagramUrl: 'https://www.instagram.com/omkarjoisphotography/',
      thumbnail: 'https://images.unsplash.com/photo-1615038552039-f1fbabffdbfa?auto=format&fit=crop&q=80&w=1200'
    },
    {
      id: 'film-4',
      title: 'Tadoba Lake at Dawn',
      genre: 'Nature Study',
      year: '2023',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnail: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1200'
    },
    {
      id: 'film-5',
      title: 'The Silent Canopy: Western Ghats',
      genre: 'Cinematic Archive',
      year: '2023',
      youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      thumbnail: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=1200'
    }
  ], []);

  const videoList = useMemo(() => {
    return (videos && videos.length > 0) ? videos : defaultVideos;
  }, [videos, defaultVideos]);

  const total = videoList.length;

  const handleSelectVideo = (video) => {
    soundFx.playClick();
    const hasInsta = !!video.instagramUrl && video.instagramUrl.trim() !== '';
    const hasYoutube = !!video.youtubeUrl && extractYoutubeId(video.youtubeUrl) !== '';

    if (hasInsta && !hasYoutube) {
      window.open(video.instagramUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const videoId = extractYoutubeId(video.youtubeUrl) || video.youtubeId || 'dQw4w9WgXcQ';
    const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`;
    setSelectedVideo({ ...video, embedUrl });
  };

  const getVideoThumbnail = (video) => {
    return video.thumbnail || video.thumbnailUrl || video.image || video.coverImage || 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?q=80&w=1200';
  };

  return (
    <div className="relative w-full h-screen bg-transparent text-white overflow-hidden select-none flex flex-col justify-between">
      <SEO
        title="The Films | Wildlife & Documentary Cinema"
        description="Watch short wildlife films and documentary cinema directed by Omkar Jois."
        path="/films"
      />

      {/* Top Bar "films •" Label matching Menu Typography */}
      <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
        <div className="px-5 py-2 rounded-full backdrop-blur-md flex items-center gap-1.5 shadow-lg">
          <span className="text-xs md:text-sm font-semibold tracking-tight text-white/90 lowercase">
            films
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-white block" />
        </div>
      </div>

      {/* Wide Centered Overlapping Stack (Middle Card in Center) */}
      <div className="relative w-full flex-1 flex items-center justify-center overflow-visible [perspective:1400px] [perspective-origin:48%_50%]">
        <div className="relative w-[300px] sm:w-[420px] md:w-[540px] lg:w-[620px] aspect-[16/9] [transform-style:preserve-3d]">
          {videoList.map((video, index) => {
            // Offset from the exact middle of the list so middle card is in the center
            const centerIndex = (total - 1) / 2;
            const offset = index - centerIndex;
            const isHovered = hoveredIndex === index;
            const isInstaOnly = !!video.instagramUrl && (!video.youtubeUrl || !extractYoutubeId(video.youtubeUrl));

            // Horizontal deck spreading constants (Increased gap between cards)
            const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
            const stepX = isMobile ? 115 : 210;
            const stepY = isMobile ? 28 : 46;
            const stepZ = isMobile ? -25 : -40;

            // Base Stack Coordinates
            let targetX = offset * stepX;
            let targetY = offset * stepY;
            let targetZ = offset * stepZ;
            let targetScale = 1;
            let rotateX = 4;
            let rotateY = -18;
            let rotateZ = 2.5;

            // Strict Z-Index Management: Stays strictly behind cards in front of it
            let zIndex = 100 - index;

            // Hover: Slide out gracefully to the right into the gap without jumping in front of previous cards
            if (isHovered) {
              targetX += isMobile ? 120 : 220;
              targetY -= isMobile ? 8 : 16;
              targetScale = 1.05;
              rotateY = -12;
            }

            const thumbnail = getVideoThumbnail(video);

            return (
              <motion.div
                key={video.id}
                initial={false}
                animate={{
                  x: targetX,
                  y: targetY,
                  z: targetZ,
                  scale: targetScale,
                  rotateX: rotateX,
                  rotateY: rotateY,
                  rotateZ: rotateZ,
                  opacity: isHovered ? 1 : 0.8,
                  zIndex: zIndex
                }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 26,
                  mass: 0.75
                }}
                onMouseEnter={() => {
                  setHoveredIndex(index);
                  soundFx.playHover();
                }}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => handleSelectVideo(video)}
                className="absolute inset-0 w-full h-full rounded-2xl md:rounded-3xl cursor-pointer select-none origin-center [transform-style:preserve-3d]"
              >
                {/* 16:9 Borderless Film Card (80% Opacity with Backdrop Blur) */}
                <div className="relative w-full h-full rounded-2xl md:rounded-3xl overflow-hidden bg-black/80 backdrop-blur-xl transition-all duration-300 shadow-[0_25px_70px_rgba(0,0,0,0.9)] group">
                  {/* Thumbnail Image */}
                  <img
                    src={thumbnail}
                    alt={video.title}
                    className="w-full h-full object-cover rounded-2xl md:rounded-3xl pointer-events-none transition-transform duration-700 group-hover:scale-105 opacity-90 group-hover:opacity-100"
                  />

                  {/* Subtle Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent pointer-events-none" />

                  {/* Top-Right Optional Instagram Badge */}
                  {video.instagramUrl && (
                    <a
                      href={video.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      onMouseEnter={() => soundFx.playHover()}
                      className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white/80 hover:text-white hover:bg-white/20 flex items-center justify-center transition-all opacity-0 group-hover:opacity-100 shadow-md"
                      title="View on Instagram"
                    >
                      <InstagramIcon className="w-3.5 h-3.5" />
                    </a>
                  )}

                  {/* Center Action Icon on Hover (Instagram or YouTube Play) */}
                  <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-300 pointer-events-none ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="w-14 h-14 rounded-full bg-white text-black flex items-center justify-center shadow-2xl scale-105 transition-transform">
                      {isInstaOnly ? (
                        <InstagramIcon className="w-6 h-6 stroke-[2.2]" />
                      ) : (
                        <Play className="w-6 h-6 fill-current translate-x-0.5" />
                      )}
                    </div>
                  </div>

                  {/* Bottom Video Metadata */}
                  <div className="absolute inset-x-0 bottom-0 p-5 md:p-7 flex flex-col justify-end pointer-events-none">
                    <span className="text-[10px] font-mono tracking-[0.2em] text-white/70 uppercase block mb-1">
                      {video.genre || (isInstaOnly ? 'Instagram Reel' : 'Wildlife Cinema')} • {video.year || '2025'}
                    </span>
                    <h3 className="text-base sm:text-lg md:text-xl font-light text-white tracking-tight leading-snug drop-shadow-md truncate">
                      {video.title}
                    </h3>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Floating HUD Pill when Hovered at Bottom */}
      <AnimatePresence mode="wait">
        {hoveredIndex !== null && videoList[hoveredIndex] && (
          <motion.div
            key={videoList[hoveredIndex].id}
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="absolute bottom-10 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex items-center gap-3"
          >
            <div
              onClick={() => handleSelectVideo(videoList[hoveredIndex])}
              onMouseEnter={() => soundFx.playHover()}
              className="border border-black/10 bg-white/95 backdrop-blur-xl pl-2.5 pr-6 py-2 rounded-full flex items-center gap-3 shadow-[0_25px_60px_rgba(0,0,0,0.85)] cursor-pointer hover:bg-white hover:scale-[1.02] transition-all group"
            >
              {/* Rounded Square Video Thumbnail */}
              <div className="w-7 h-7 rounded-lg overflow-hidden flex-shrink-0 bg-black/10 shadow-inner">
                <img
                  src={getVideoThumbnail(videoList[hoveredIndex])}
                  alt={videoList[hoveredIndex].title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                />
              </div>

              {/* Video Title Only */}
              <h3 className="text-xs sm:text-sm font-semibold text-black tracking-tight truncate max-w-[260px] sm:max-w-[360px] leading-tight lowercase">
                {videoList[hoveredIndex].title}
              </h3>
            </div>

            {videoList[hoveredIndex].instagramUrl && (
              <a
                href={videoList[hoveredIndex].instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onMouseEnter={() => soundFx.playHover()}
                className="w-12 h-12 rounded-full bg-white/95 backdrop-blur-xl border border-black/10 flex items-center justify-center text-black hover:bg-white hover:scale-105 shadow-[0_25px_60px_rgba(0,0,0,0.85)] transition-all"
                title="Open Instagram Post"
              >
                <InstagramIcon className="w-5 h-5" />
              </a>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Cinematic YouTube Lightbox Modal */}
      <AnimatePresence>
        {selectedVideo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 pointer-events-auto">
            {/* Backdrop Blur Overlay with Smooth Fade */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
              onClick={() => {
                soundFx.playClick();
                setSelectedVideo(null);
              }}
              className="absolute inset-0 bg-black/90 backdrop-blur-xl cursor-pointer"
            />

            {/* Modal Player Card with Spring Expansion */}
            <motion.div
              initial={{ opacity: 0, scale: 0.82, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.85, y: 20 }}
              transition={{ type: 'spring', damping: 26, stiffness: 280 }}
              className="relative z-10 w-full max-w-5xl bg-[#0e0e0e] border border-white/15 rounded-3xl shadow-[0_30px_90px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header Bar */}
              <div className="w-full flex justify-between items-center px-6 py-4 border-b border-white/10 bg-black/40">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/50 block">
                    {selectedVideo.genre || 'Wildlife Cinema'} • {selectedVideo.year || '2025'}
                  </span>
                  <h2 className="text-sm md:text-base font-semibold text-white tracking-tight truncate max-w-[50vw]">
                    {selectedVideo.title}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  {selectedVideo.instagramUrl && (
                    <a
                      href={selectedVideo.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onMouseEnter={() => soundFx.playHover()}
                      className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white hover:text-black text-white text-xs font-mono flex items-center gap-1.5 transition-all"
                    >
                      <InstagramIcon className="w-3.5 h-3.5" />
                      <span>Instagram</span>
                      <ExternalLink className="w-3 h-3 opacity-70" />
                    </a>
                  )}

                  <button
                    onClick={() => {
                      soundFx.playClick();
                      setSelectedVideo(null);
                    }}
                    onMouseEnter={() => soundFx.playHover()}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white hover:text-black text-white flex items-center justify-center transition-all cursor-pointer border-none"
                    aria-label="Close video player"
                  >
                    <X className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </div>

              {/* YouTube Video iFrame */}
              <div className="w-full aspect-[16/9] bg-black">
                <iframe
                  src={selectedVideo.embedUrl}
                  title={selectedVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-none"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
