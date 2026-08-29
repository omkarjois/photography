import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';
import { fetchAlbumsFromFirestore } from '../../services/portfolioService';

export default function SplashScreen({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [showLogo, setShowLogo] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const totalAssetsRef = useRef(0);
  const loadedAssetsRef = useRef(0);
  const minProgressRef = useRef(0);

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

  // Background real asset loading + progress smoothing
  useEffect(() => {
    let isCancelled = false;

    // Collect all critical image URLs to preload
    const criticalUrls = [
      '/images/logo.png',
      '/audio/ambient.mp3'
    ];

    const preloadImage = (rawUrl) => {
      if (!rawUrl) return Promise.resolve();
      let url = rawUrl;
      if (url.includes('firebasestorage.googleapis.com')) {
        url = `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=90`;
      }

      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const onFinish = () => {
          if (!isCancelled) {
            loadedAssetsRef.current += 1;
            updateRealProgress();
          }
          resolve();
        };
        img.onload = onFinish;
        img.onerror = onFinish;
        img.src = url;
      });
    };

    const updateRealProgress = () => {
      const total = totalAssetsRef.current || 1;
      const loaded = loadedAssetsRef.current;
      const rawPct = Math.min(100, Math.round((loaded / total) * 100));
      minProgressRef.current = Math.max(minProgressRef.current, rawPct);
    };

    // 1. Fetch albums and kick off parallel asset preloading
    fetchAlbumsFromFirestore()
      .then((cloudAlbums) => {
        if (isCancelled) return;
        const albumUrls = [];

        if (cloudAlbums && cloudAlbums.length > 0) {
          cloudAlbums.forEach((album) => {
            if (album.image) albumUrls.push(album.image);
            if (album.coverImage) albumUrls.push(album.coverImage);
            if (album.photos && Array.isArray(album.photos)) {
              album.photos.slice(0, 4).forEach((p) => {
                if (p.url) albumUrls.push(p.url);
              });
            }
          });
        }

        const allUrls = Array.from(new Set([...criticalUrls, ...albumUrls]));
        totalAssetsRef.current = allUrls.length;

        // Load all assets in parallel
        Promise.all(allUrls.map(preloadImage)).then(() => {
          if (!isCancelled) {
            minProgressRef.current = 100;
          }
        });
      })
      .catch((err) => {
        console.warn('Splash asset fetch error:', err);
        if (!isCancelled) minProgressRef.current = 100;
      });

    // 2. Smooth ticker animation loop for fluid 0 -> 100 transition
    let currentVal = 0;
    const interval = setInterval(() => {
      if (isCancelled) return;

      const target = Math.max(minProgressRef.current, currentVal + Math.floor(Math.random() * 4) + 1);

      if (currentVal < target && currentVal < 100) {
        currentVal = Math.min(100, currentVal + (target >= 99 ? 2 : 1));
        setProgress(currentVal);
      }

      if (currentVal >= 100) {
        clearInterval(interval);
        setProgress(100);
        setShowLogo(true);
      }
    }, 28);

    return () => {
      isCancelled = true;
      clearInterval(interval);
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
