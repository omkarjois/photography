import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink } from 'lucide-react';
import { useGallery } from '../hooks/useGallery';
import { extractYoutubeId } from '../services/portfolioService';
import { soundFx } from '../utils/audioEffects';
import MasonryFilmsGrid from '../components/gallery/MasonryFilmsGrid';
import SEO from '../components/common/SEO';

export default function Videos() {
  const { videos, loading } = useGallery();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const filmData = useMemo(() => {
    const list = (videos && videos.length > 0) ? videos : [];
    return list.map((item) => ({
      ...item,
      category: item.category || item.genre || 'Wildlife Cinema',
      image: item.image || item.thumbnail || item.thumbnailUrl || item.coverImage,
    }));
  }, [videos]);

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

  // Hide navbar and volume button when video player is active, pause audio, and restart audio when closed
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: !!selectedVideo } }));
    window.dispatchEvent(new CustomEvent('video-toggle', { detail: { open: !!selectedVideo } }));

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        soundFx.playClick();
        setSelectedVideo(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: false } }));
      window.dispatchEvent(new CustomEvent('video-toggle', { detail: { open: false } }));
    };
  }, [selectedVideo]);

  // Always hide scrollbars on html/body while on the Films page
  useEffect(() => {
    document.documentElement.classList.add('no-scrollbar');
    document.body.classList.add('no-scrollbar');
    return () => {
      document.documentElement.classList.remove('no-scrollbar');
      document.body.classList.remove('no-scrollbar');
    };
  }, []);

  return (
    <div className="relative w-full min-h-screen bg-[#fbfbfb] text-black overflow-x-hidden no-scrollbar select-none">
      <SEO 
        title="The Films | Wildlife & Documentary Cinema" 
        description="Watch short wildlife films and documentary cinema directed by Omkar Jois." 
        path="/films" 
      />

      {/* 2/4-Column Infinite Auto-Scrolling Masonry Parallax Grid */}
      <div className="w-full relative z-10">
        <MasonryFilmsGrid
          videos={filmData}
          onSelectVideo={handleSelectVideo}
          isPaused={!!selectedVideo}
        />
      </div>

      {/* Ultra-Minimal Cinematic Fullscreen Video Player */}
      <AnimatePresence>
        {selectedVideo && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 md:p-10 pointer-events-auto">
            {/* Dark Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              onClick={() => {
                soundFx.playClick();
                setSelectedVideo(null);
              }}
              className="absolute inset-0 bg-black/95 backdrop-blur-2xl cursor-pointer"
            />

            {/* Minimalist Floating Top-Right Close Button (White bg, black X) */}
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ delay: 0.15, duration: 0.25 }}
              onClick={() => {
                soundFx.playClick();
                setSelectedVideo(null);
              }}
              className="fixed top-6 right-6 md:top-8 md:right-8 z-50 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-black flex items-center justify-center transition-all shadow-xl cursor-pointer hover:scale-110 border-none group"
              aria-label="Close video player"
            >
              <X className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.5]" />
            </motion.button>

            {/* Large Cinematic Video Card (Borderless) */}
            <motion.div
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-full max-w-[94vw] lg:max-w-6xl xl:max-w-7xl max-h-[88vh] aspect-[16/9] rounded-2xl overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.95)] border-none bg-black"
              onClick={(e) => e.stopPropagation()}
            >
              <iframe
                src={selectedVideo.embedUrl}
                title={selectedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-none"
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
