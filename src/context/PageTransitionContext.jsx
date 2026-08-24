import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchAlbumsFromFirestore, fetchVideosFromFirestore } from '../services/portfolioService';

const PageTransitionContext = createContext(null);

export function usePageTransition() {
  const context = useContext(PageTransitionContext);
  if (!context) {
    throw new Error('usePageTransition must be used within a PageTransitionProvider');
  }
  return context;
}

import { preloadSpiralTexture } from '../components/gallery/SpiralShowcase';

/**
 * Preload and decode ALL imagery, WebGL textures & fonts for the destination route
 */
async function preloadTargetAssets(targetPath) {
  try {
    const promises = [];

    // Ensure fonts are loaded so canvas textures & headers have 0 layout shift
    if (typeof document !== 'undefined' && document.fonts) {
      promises.push(document.fonts.ready.catch(() => {}));
    }

    if (targetPath === '/films' || targetPath === '/videos') {
      const videos = await fetchVideosFromFirestore();
      if (videos && videos.length > 0) {
        videos.forEach((v) => {
          const src = v.image || v.thumbnail || v.thumbnailUrl || v.coverImage;
          if (src) {
            promises.push(
              new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                  if (img.decode) {
                    img.decode().then(resolve).catch(resolve);
                  } else {
                    resolve();
                  }
                };
                img.onerror = resolve;
                img.src = src;
              })
            );
          }
        });
      }
    } else if (targetPath === '/' || targetPath === '/portfolio') {
      const albums = await fetchAlbumsFromFirestore();
      if (albums && albums.length > 0) {
        albums.forEach((a) => {
          const src = a.coverImage || a.image || a.photos?.[0]?.url;
          if (src) {
            // Preload 2D image decode and WebGL GPU Texture concurrently
            promises.push(preloadSpiralTexture(src));
            promises.push(
              new Promise((resolve) => {
                const img = new Image();
                img.onload = () => {
                  if (img.decode) {
                    img.decode().then(resolve).catch(resolve);
                  } else {
                    resolve();
                  }
                };
                img.onerror = resolve;
                img.src = src;
              })
            );
          }
        });
      }
    }

    if (promises.length > 0) {
      await Promise.all(promises);
    }
  } catch (e) {
    // Non-blocking fallback
  }
}

/**
 * Multi-Stage Page Transition Orchestrator:
 * - 'IDLE': Normal rendering, no overlay active
 * - 'FADE_OUT': Existing UI fades to 0% slowly over 2.0s
 * - 'PULSING': Circle grows to size and pulses for 2 full cycles (2200ms) + full asset preloading
 * - 'EXPLODE': Circle visibly and rapidly explodes to fill the entire screen (750ms)
 * - 'FADE_IN': WebGL & layout warm up behind solid cover (380ms), then new UI smoothly fades in (1400ms)
 */
export function PageTransitionProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();

  const [stage, setStage] = useState('IDLE');
  const [transitionInfo, setTransitionInfo] = useState({
    fromTheme: 'dark', // 'light' | 'dark'
    toTheme: 'dark',   // 'light' | 'dark'
    targetPath: '',
  });

  const isTransitioningRef = useRef(false);

  const getThemeForPath = (path) => {
    const isFilms = path === '/films' || path === '/videos';
    return isFilms ? 'light' : 'dark';
  };

  const navigateWithTransition = useCallback((toPath, asyncLoadFn = null) => {
    // If already at target or currently transitioning, ignore
    if (toPath === location.pathname || isTransitioningRef.current) return;

    const fromTheme = getThemeForPath(location.pathname);
    const toTheme = getThemeForPath(toPath);

    isTransitioningRef.current = true;
    setTransitionInfo({ fromTheme, toTheme, targetPath: toPath });

    // -------------------------------------------------------------
    // PHASE 1: FADE OUT OLD UI SLOWLY (Takes 2.0s / 2000ms)
    // -------------------------------------------------------------
    setStage('FADE_OUT');

    const UI_FADE_OUT_DURATION_MS = 2000;

    setTimeout(() => {
      // -----------------------------------------------------------
      // PHASE 2: CONTINUOUS PULSING (Minimum 2 full cycles / 2000ms)
      // Circle pulses indefinitely until all assets & data are 100% ready
      // -----------------------------------------------------------
      setStage('PULSING');

      const MIN_PULSE_DURATION_MS = 2000; // 2 full 1.0s pulses is the minimum baseline
      const pulseStartTime = Date.now();

      const preloadPromise = Promise.all([
        preloadTargetAssets(toPath),
        asyncLoadFn ? asyncLoadFn() : Promise.resolve(),
      ]);

      preloadPromise
        .catch(() => {})
        .finally(() => {
          const elapsed = Date.now() - pulseStartTime;
          // Guarantee at least 2 full complete pulses as minimum, or continue pulsing if loading takes longer
          const remainingTime = Math.max(0, MIN_PULSE_DURATION_MS - elapsed);

          setTimeout(() => {
            // -------------------------------------------------------
            // PHASE 3: VISIBLE EXPLOSION & FILL VIEWPORT (750ms)
            // Trigger explosion first so circle visibly floods the canvas
            // -------------------------------------------------------
            setStage('EXPLODE');

            const EXPLODE_DURATION_MS = 750;

            setTimeout(() => {
              // At peak expansion (screen 100% filled with solid new background), switch route behind cover
              navigate(toPath);

              // 380ms warm-up buffer: Allows WebGL, shaders, textures & React layout to fully render behind the solid shield
              setTimeout(() => {
                // ---------------------------------------------------
                // PHASE 4: NEW PAGE UI SMOOTHLY FADES IN (1400ms)
                // ---------------------------------------------------
                setStage('FADE_IN');

                setTimeout(() => {
                  // RESET TO IDLE
                  setStage('IDLE');
                  isTransitioningRef.current = false;
                }, 1400);
              }, 380);
            }, EXPLODE_DURATION_MS);
          }, remainingTime);
        });
    }, UI_FADE_OUT_DURATION_MS);
  }, [location.pathname, navigate]);

  return (
    <PageTransitionContext.Provider
      value={{
        stage,
        transitionInfo,
        navigateWithTransition,
        isContentHidden: stage === 'FADE_OUT' || stage === 'PULSING' || stage === 'EXPLODE',
        isFadingIn: stage === 'FADE_IN',
        isIdle: stage === 'IDLE',
      }}
    >
      {children}
    </PageTransitionContext.Provider>
  );
}
