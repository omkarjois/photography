import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';
import { getInitialPortfolioData, extractYoutubeId } from '../../services/portfolioService';
import { preloadSpiralTexture } from '../gallery/SpiralShowcase';
import { preloadAllVideosInParallel } from '../../utils/videoPreloader';

export default function SplashScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [showLogo, setShowLogo] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const isDataLoadedRef = useRef(false);
  const isAllLoadedRef = useRef(false);
  const realProgressRef = useRef(0);
  const totalAssetsRef = useRef(0);
  const loadedAssetsRef = useRef(0);

  const handleEnter = useCallback(() => {
    soundFx.playClick();
    window.dispatchEvent(new CustomEvent('set-bg-music', { detail: { play: true } }));
    window.dispatchEvent(new CustomEvent('splash-toggle', { detail: { active: false } }));
    setIsExiting(true);

    setTimeout(() => {
      if (onComplete) onComplete();
    }, 700);
  }, [onComplete]);

  // Keyboard shortcut to enter with Enter or Spacebar once logo appears
  useEffect(() => {
    if (!showLogo) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showLogo, handleEnter]);

  // Comprehensive Data and Image asset preloading with real progress tracking
  useEffect(() => {
    let isCancelled = false;

    // Core home page visual & audio assets
    const coreUrls = [
      '/images/logo.png',
      '/images/Omkar.jpg',
      '/audio/ambient.mp3'
    ];

    const updateProgress = () => {
      if (isCancelled) return;
      const total = totalAssetsRef.current || 1;
      const loaded = loadedAssetsRef.current;
      const imageFraction = Math.min(1, loaded / total);

      // 20% allocated for data download, remaining 80% for images
      const calculated = Math.min(100, Math.round(20 + imageFraction * 80));
      realProgressRef.current = Math.max(realProgressRef.current, calculated);

      if (loaded >= total && isDataLoadedRef.current) {
        realProgressRef.current = 100;
        isAllLoadedRef.current = true;
      }
    };

    const preloadStandardImage = (rawUrl) => {
      if (!rawUrl) return Promise.resolve();
      let url = rawUrl;
      if (url.includes('firebasestorage.googleapis.com')) {
        url = `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=90`;
      }

      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        let settled = false;

        const onDone = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!isCancelled) {
            loadedAssetsRef.current += 1;
            updateProgress();
          }
          resolve();
        };

        // Safety timeout so slow external CDNs never trap the user
        const timer = setTimeout(onDone, 10000);

        img.onload = onDone;
        img.onerror = onDone;
        img.src = url;
      });
    };

    const preloadSpiralItem = (url) => {
      if (!url) return Promise.resolve();
      return new Promise((resolve) => {
        let settled = false;
        const onDone = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (!isCancelled) {
            loadedAssetsRef.current += 1;
            updateProgress();
          }
          resolve();
        };

        const timer = setTimeout(onDone, 10000);

        preloadSpiralTexture(url)
          .then(onDone)
          .catch(onDone);
      });
    };

    // Subtle initial progress animation during data handshake (0 -> 18%)
    let dataTimer = setInterval(() => {
      if (isCancelled || isDataLoadedRef.current) {
        clearInterval(dataTimer);
        return;
      }
      if (realProgressRef.current < 18) {
        realProgressRef.current += 1;
      }
    }, 40);

    // 1. Fetch live data for both Home (albums) and Films (videos)
    getInitialPortfolioData()
      .then(([cloudAlbums, cloudVideos]) => {
        if (isCancelled) return;
        clearInterval(dataTimer);
        isDataLoadedRef.current = true;
        realProgressRef.current = Math.max(realProgressRef.current, 20);

        const albumUrls = [];
        const spiralUrls = [];
        const filmUrls = [];

        // Collect all Home page album images and WebGL textures
        if (cloudAlbums && cloudAlbums.length > 0) {
          cloudAlbums.forEach((album) => {
            const spiralUrl = album.image || album.coverImage || album.photos?.[0]?.url;
            if (spiralUrl) spiralUrls.push(spiralUrl);

            // Any secondary photos in albums (if needed)
            if (album.photos && Array.isArray(album.photos)) {
              album.photos.slice(1, 3).forEach((p) => {
                if (p.url && p.url !== spiralUrl) albumUrls.push(p.url);
              });
            }
          });
        }

        // Collect all Films page video images
        if (cloudVideos && cloudVideos.length > 0) {
          cloudVideos.forEach((video) => {
            if (video.image) filmUrls.push(video.image);
            if (video.thumbnail) filmUrls.push(video.thumbnail);
            if (video.thumbnailUrl) filmUrls.push(video.thumbnailUrl);
            if (video.coverImage) filmUrls.push(video.coverImage);

            const ytId = extractYoutubeId(video.youtubeUrl) || (video.youtubeId ? extractYoutubeId(video.youtubeId) || video.youtubeId : '');
            if (ytId) {
              filmUrls.push(`https://img.youtube.com/vi/${ytId}/hqdefault.jpg`);
            }
          });

          // Kick off non-blocking background video streaming
          preloadAllVideosInParallel(cloudVideos);
        }

        const uniqueSpiralUrls = Array.from(new Set(spiralUrls.filter(Boolean)));
        const uniqueStandardUrls = Array.from(
          new Set([...coreUrls, ...albumUrls, ...filmUrls].filter((u) => Boolean(u && !uniqueSpiralUrls.includes(u))))
        );

        totalAssetsRef.current = uniqueStandardUrls.length + uniqueSpiralUrls.length;

        if (totalAssetsRef.current === 0) {
          realProgressRef.current = 100;
          isAllLoadedRef.current = true;
          return;
        }

        // Load all standard images and 3D WebGL textures in parallel
        const standardPromises = uniqueStandardUrls.map(preloadStandardImage);
        const spiralPromises = uniqueSpiralUrls.map(preloadSpiralItem);

        Promise.all([...standardPromises, ...spiralPromises]).then(() => {
          if (!isCancelled) {
            realProgressRef.current = 100;
            isAllLoadedRef.current = true;
          }
        });
      })
      .catch((err) => {
        console.warn('Splash asset fetch error:', err);
        if (!isCancelled) {
          clearInterval(dataTimer);
          isDataLoadedRef.current = true;
          realProgressRef.current = 100;
          isAllLoadedRef.current = true;
        }
      });

    // 2. Smooth ticker animation loop for fluid progress bar
    let displayedVal = 0;
    const tickerInterval = setInterval(() => {
      if (isCancelled) return;

      const target = realProgressRef.current;

      if (displayedVal < target) {
        const diff = target - displayedVal;
        const step = Math.max(1, Math.ceil(diff * 0.18));
        displayedVal = Math.min(target, displayedVal + step);
        setProgress(displayedVal);
      }

      // Strictly show Enter button only when ALL data and ALL images are downloaded and bar hits 100
      if (isAllLoadedRef.current && realProgressRef.current >= 100 && displayedVal >= 100) {
        clearInterval(tickerInterval);
        setProgress(100);
        setTimeout(() => {
          if (!isCancelled) {
            setShowLogo(true);
          }
        }, 140);
      }
    }, 24);

    return () => {
      isCancelled = true;
      clearInterval(dataTimer);
      clearInterval(tickerInterval);
    };
  }, []);

  // Broadcast splash screen active state
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('splash-toggle', { detail: { active: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent('splash-toggle', { detail: { active: false } }));
    };
  }, []);

  return (
    <motion.div
      key="splash-screen-container"
      initial={{ opacity: 1 }}
      animate={isExiting ? { 
        opacity: 0, 
        scale: 1.01, 
        filter: 'blur(8px)',
        transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } 
      } : { 
        opacity: 1, 
        scale: 1, 
        filter: 'blur(0px)' 
      }}
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center text-white pointer-events-auto select-none overflow-hidden p-8 sm:p-12 md:p-16 lg:p-20 font-sans"
    >
      {/* Center: Main Horizontal Progress Bar -> Morphs into Logo with Enter button */}
      <div className="w-full flex flex-col items-center justify-center relative min-h-[220px]">
        <AnimatePresence mode="wait">
          {!showLogo ? (
            <motion.div
              key="loader-bar"
              initial={{ opacity: 1, scale: 1 }}
              exit={{ 
                opacity: 0, 
                scale: 0.7,
                filter: 'blur(6px)',
                transition: { duration: 0.35, ease: 'easeInOut' } 
              }}
              className="w-full max-w-[280px] sm:max-w-xs md:max-w-sm"
            >
              <div className="relative w-full h-2 sm:h-2.5 md:h-3 bg-white/[0.12] rounded-full overflow-hidden p-[1px]">
                <motion.div
                  className="h-full bg-white rounded-full shadow-[0_0_20px_rgba(255,255,255,0.9)]"
                  initial={{ width: '0%' }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.15, ease: 'easeOut' }}
                />
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="loader-logo-container"
              initial={{ opacity: 0, scale: 0.7, filter: 'blur(10px)' }}
              animate={{ 
                opacity: 1, 
                scale: [0.75, 1.05, 1.0], 
                filter: 'blur(0px)' 
              }}
              transition={{ 
                duration: 0.65, 
                ease: [0.16, 1, 0.3, 1] 
              }}
              className="relative flex flex-col items-center justify-center"
            >
              {/* Clean Logo without back glow */}
              <img
                src="/images/logo.png"
                alt="Logo"
                className="w-48 h-48 sm:w-48 sm:h-48 md:w-72 md:h-72 object-contain select-none pointer-events-none"
              />

              {/* Enter Button below the logo */}
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                onClick={handleEnter}
                className="sm:mt-2 px-9 py-2.5 sm:px-11 sm:py-3 rounded-full bg-white text-black text-xs sm:text-sm font-semibold tracking-tight lowercase hover:bg-white/90 transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer shadow-2xl border-none"
              >
                enter
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
