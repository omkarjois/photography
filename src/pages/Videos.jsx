import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useGallery } from '../context/useGallery';
import { extractYoutubeId } from '../services/portfolioService';
import { soundFx } from '../utils/audioEffects';
import { preloadAllVideosInParallel, globalVideoBlobCache } from '../utils/videoPreloader';
import MasonryFilmsGrid from '../components/gallery/MasonryFilmsGrid';
import SEO from '../components/common/SEO';

export default function Videos() {
  const { videos } = useGallery();
  const [selectedVideo, setSelectedVideo] = useState(null);

  const filmData = useMemo(() => {
    const list = (videos && videos.length > 0) ? videos : [];
    return list.map((item) => ({
      ...item,
      category: item.category || item.genre || 'Wildlife Cinema',
      image: item.image || item.thumbnail || item.thumbnailUrl || item.coverImage,
    }));
  }, [videos]);

  // Preload all videos in parallel immediately when the Films page loads
  useEffect(() => {
    if (filmData && filmData.length > 0) {
      preloadAllVideosInParallel(filmData);
    }
  }, [filmData]);

  const handleSelectVideo = (video) => {
    soundFx.playClick();
    const ytId = extractYoutubeId(video.youtubeUrl) || (video.youtubeId ? extractYoutubeId(video.youtubeId) || video.youtubeId : '');
    const hasYoutube = !!ytId && ytId.trim() !== '';
    const hasInsta = !!video.instagramUrl && video.instagramUrl.trim() !== '';
    const hasVideoUrl = !!video.videoUrl && video.videoUrl.trim() !== '';

    // 1. YouTube video -> open YouTube video player modal in the website
    if (hasYoutube) {
      const embedUrl = `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`;
      setSelectedVideo({ ...video, isDirectVideo: false, embedUrl });
      return;
    }

    // 2. Instagram video/reel -> open the Instagram page
    if (hasInsta) {
      window.open(video.instagramUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // 3. Fallback: direct video file in Firebase if no YouTube/Instagram link
    if (hasVideoUrl) {
      const cachedSrc = globalVideoBlobCache.get(video.videoUrl) || video.videoUrl;
      setSelectedVideo({ ...video, isDirectVideo: true, videoSrc: cachedSrc });
      return;
    }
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
    <div className="relative w-full min-h-screen bg-transparent text-white overflow-x-hidden no-scrollbar select-none">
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
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence mode="wait">
          {selectedVideo && (
            <motion.div
              key={`video-${selectedVideo.id || selectedVideo.title || 'modal'}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              data-cursor="navbar"
              className="fixed inset-0 z-[99990] flex items-center justify-center p-3 sm:p-6 md:p-10 bg-black/95 backdrop-blur-2xl pointer-events-auto select-none"
              onClick={() => {
                soundFx.playClick();
                setSelectedVideo(null);
              }}
            >
              {/* Minimalist Floating Top-Right Close Button (White bg, black X) */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundFx.playClick();
                  setSelectedVideo(null);
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                }}
                className="fixed top-6 right-6 md:top-8 md:right-8 z-[99996] w-9 h-9 md:w-10 md:h-10 rounded-full bg-white text-black flex items-center justify-center transition-all shadow-xl cursor-pointer hover:scale-110 active:scale-95 border-none group pointer-events-auto"
                aria-label="Close video player"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>

              {/* Large Cinematic Video Card (Borderless) */}
              <div
                className="relative z-[99993] w-full max-w-[94vw] lg:max-w-6xl xl:max-w-7xl max-h-[88vh] aspect-[16/9] rounded-2xl overflow-hidden shadow-[0_30px_100px_rgba(0,0,0,0.95)] border-none bg-black pointer-events-auto flex items-center justify-center"
                onClick={(e) => e.stopPropagation()}
              >
                {selectedVideo.isDirectVideo ? (
                  <video
                    src={selectedVideo.videoSrc}
                    controls
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <iframe
                    src={selectedVideo.embedUrl}
                    title={selectedVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="w-full h-full border-none"
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
