import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { soundFx } from '../../utils/audioEffects';

export default function FilmRollShowcase({ albums = [], onSelectAlbum }) {
  const containerRef = useRef(null);
  const frameRefs = useRef([]);
  const textOverlayRefs = useRef([]);
  const isScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef(null);
  const normalizeTimerRef = useRef(null);
  const hasUserScrolledRef = useRef(false);
  const autoScrollTimerRef = useRef(null);
  const touchStartY = useRef(0);

  // Valid albums with cover images
  const validAlbums = useMemo(() => {
    return (Array.isArray(albums) ? albums : [])
      .map((album) => ({
        id: album.id,
        originalId: album.id,
        title: album.title || 'untitled',
        genre: album.genre || 'Documentary',
        year: album.year || '2025',
        number: album.number || '01',
        description: album.description || '',
        image: album.image || album.coverImage || album.photos?.[0]?.url || '',
        photosCount: album.photos?.length || 0,
      }))
      .filter((item) => Boolean(item.image));
  }, [albums]);

  const N = validAlbums.length;

  // 3 complete cycles: Set 0 (buffer above), Set 1 (active center), Set 2 (buffer below)
  const loopItems = useMemo(() => {
    if (N === 0) return [];
    const items = [];
    for (let cycle = 0; cycle < 3; cycle++) {
      validAlbums.forEach((album, idx) => {
        items.push({
          ...album,
          virtualId: `${album.id}-loop-${cycle}`,
          albumIndex: idx,
          virtualIndex: cycle * N + idx,
        });
      });
    }
    return items;
  }, [validAlbums, N]);

  // Start centered in Cycle 1 (index N)
  const [virtualIndex, setVirtualIndex] = useState(() => N);
  const virtualIndexRef = useRef(N);
  virtualIndexRef.current = virtualIndex;

  // Natural album index for metadata & tracker
  const activeAlbumIndex = N > 0 ? ((virtualIndex % N) + N) % N : 0;
  const activeAlbum = validAlbums[activeAlbumIndex] || validAlbums[0];

  // Stop auto-scroll permanently when user interacts
  const markUserInteracted = () => {
    if (!hasUserScrolledRef.current) {
      hasUserScrolledRef.current = true;
      if (autoScrollTimerRef.current) {
        clearInterval(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
    }
  };

  // Silently normalize to Cycle 1 to maintain infinite buffer in both directions
  const normalizeCycle = (currentIdx) => {
    if (N === 0) return;
    let normalized = currentIdx;
    if (currentIdx >= 2 * N) {
      normalized = currentIdx - N;
    } else if (currentIdx < N) {
      normalized = currentIdx + N;
    }

    if (normalized !== currentIdx) {
      const container = containerRef.current;
      const targetEl = frameRefs.current[normalized];
      if (targetEl && container) {
        container.style.scrollBehavior = 'auto';
        targetEl.scrollIntoView({ behavior: 'instant', block: 'center' });
        setVirtualIndex(normalized);
        virtualIndexRef.current = normalized;
      }
    }
  };

  // Scroll to a specific slide index smoothly
  const scrollToSlide = (targetIndex, smooth = true) => {
    if (targetIndex < 0 || targetIndex >= loopItems.length) return;
    const targetEl = frameRefs.current[targetIndex];
    if (targetEl && containerRef.current) {
      if (smooth) soundFx.playClick();
      setVirtualIndex(targetIndex);
      virtualIndexRef.current = targetIndex;

      targetEl.scrollIntoView({
        behavior: smooth ? 'smooth' : 'instant',
        block: 'center',
      });

      clearTimeout(normalizeTimerRef.current);
      if (smooth) {
        normalizeTimerRef.current = setTimeout(() => {
          normalizeCycle(targetIndex);
        }, 700);
      } else {
        normalizeCycle(targetIndex);
      }
    }
  };

  // Initial mount: position instantly at start of center cycle
  useEffect(() => {
    if (N === 0) return;
    const centerInitial = () => {
      const initialEl = frameRefs.current[N];
      if (initialEl && containerRef.current) {
        containerRef.current.style.scrollBehavior = 'auto';
        initialEl.scrollIntoView({ behavior: 'instant', block: 'center' });
        setVirtualIndex(N);
        virtualIndexRef.current = N;
      }
    };

    centerInitial();
    const rafId = requestAnimationFrame(centerInitial);
    const timeoutId = setTimeout(centerInitial, 60);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
    };
  }, [N]);

  // Auto-scroll every 5 seconds until user scrolls for the first time
  useEffect(() => {
    if (N === 0) return;

    autoScrollTimerRef.current = setInterval(() => {
      if (hasUserScrolledRef.current) {
        if (autoScrollTimerRef.current) {
          clearInterval(autoScrollTimerRef.current);
          autoScrollTimerRef.current = null;
        }
        return;
      }

      if (!isScrollingRef.current) {
        const next = virtualIndexRef.current + 1;
        isScrollingRef.current = true;
        scrollToSlide(next, true);

        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
          isScrollingRef.current = false;
        }, 720);
      }
    }, 5000);

    return () => {
      if (autoScrollTimerRef.current) {
        clearInterval(autoScrollTimerRef.current);
        autoScrollTimerRef.current = null;
      }
    };
  }, [N]);

  // Wheel listener: automatically advances exactly 1 roll per gesture
  useEffect(() => {
    const el = containerRef.current;
    if (!el || N === 0) return;

    let wheelAccumulator = 0;
    let resetTimer = null;

    const handleWheel = (e) => {
      e.preventDefault();
      markUserInteracted();

      if (isScrollingRef.current) return;

      wheelAccumulator += e.deltaY;
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        wheelAccumulator = 0;
      }, 150);

      // Threshold for intentional gesture
      if (Math.abs(wheelAccumulator) >= 20) {
        const direction = wheelAccumulator > 0 ? 1 : -1;
        wheelAccumulator = 0;

        const nextIdx = virtualIndexRef.current + direction;
        isScrollingRef.current = true;
        scrollToSlide(nextIdx, true);

        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
          isScrollingRef.current = false;
        }, 720);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', markUserInteracted, { passive: true });
    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', markUserInteracted);
      clearTimeout(resetTimer);
      clearTimeout(scrollTimeoutRef.current);
      clearTimeout(normalizeTimerRef.current);
    };
  }, [N, loopItems.length]);

  // Touch swipe gestures for mobile & tablet
  const handleTouchStart = (e) => {
    markUserInteracted();
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e) => {
    if (isScrollingRef.current || N === 0) return;
    markUserInteracted();
    const touchEndY = e.changedTouches[0].clientY;
    const diff = touchStartY.current - touchEndY;

    if (Math.abs(diff) >= 35) {
      const direction = diff > 0 ? 1 : -1;
      const nextIdx = virtualIndexRef.current + direction;
      isScrollingRef.current = true;
      scrollToSlide(nextIdx, true);

      clearTimeout(scrollTimeoutRef.current);
      scrollTimeoutRef.current = setTimeout(() => {
        isScrollingRef.current = false;
      }, 720);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (isScrollingRef.current || N === 0) return;

      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        markUserInteracted();
        const next = virtualIndexRef.current + 1;
        isScrollingRef.current = true;
        scrollToSlide(next, true);
        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
          isScrollingRef.current = false;
        }, 720);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        markUserInteracted();
        const prev = virtualIndexRef.current - 1;
        isScrollingRef.current = true;
        scrollToSlide(prev, true);
        clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
          isScrollingRef.current = false;
        }, 720);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [N]);

  // Track active slide via IntersectionObserver as backup sync
  useEffect(() => {
    const container = containerRef.current;
    if (!container || loopItems.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const index = Number(entry.target.getAttribute('data-index'));
            if (!isNaN(index) && index !== virtualIndexRef.current && !isScrollingRef.current) {
              setVirtualIndex(index);
              virtualIndexRef.current = index;
              soundFx.playHover();
            }
          }
        });
      },
      {
        root: container,
        threshold: 0.55,
      }
    );

    frameRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [loopItems]);

  // Real-time 2x parallax scroll effect on the metadata text overlay
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId = null;

    const updateParallax = () => {
      const containerRect = container.getBoundingClientRect();
      const containerCenterY = containerRect.top + containerRect.height / 2;

      frameRefs.current.forEach((frameEl, idx) => {
        const textOverlayEl = textOverlayRefs.current[idx];
        if (!frameEl || !textOverlayEl) return;

        const frameRect = frameEl.getBoundingClientRect();
        const cardCenterY = frameRect.top + frameRect.height / 2;
        const deltaY = cardCenterY - containerCenterY;

        if (Math.abs(deltaY) < containerRect.height * 1.5) {
          // 2x scroll speed relative to card:
          // In viewport coordinates, card is at deltaY, text is at 2 * deltaY.
          // Local offset inside card = (2 * deltaY) - deltaY = 1.0 * deltaY.
          const parallaxY = deltaY * 1.0;
          textOverlayEl.style.transform = `translate3d(0, ${parallaxY.toFixed(2)}px, 0)`;
        } else {
          textOverlayEl.style.transform = 'translate3d(0, 0, 0)';
        }
      });
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        updateParallax();
      });
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    updateParallax();
    const initialRaf = requestAnimationFrame(updateParallax);

    return () => {
      container.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
      cancelAnimationFrame(initialRaf);
    };
  }, [loopItems]);

  if (validAlbums.length === 0) {
    return (
      <div className="w-full h-full h-[100dvh] flex items-center justify-center bg-[#070707] text-white/50 font-mono text-sm">
        No albums found in archive.
      </div>
    );
  }

  return (
    <div className="relative w-full h-full h-[100dvh] bg-[#070707] text-white overflow-hidden select-none font-sans">

      {/* Main Vertical Film Roll Container with Continuous Inter-Film Peeking */}
      <div
        ref={containerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="w-full h-full h-[100dvh] overflow-y-scroll overflow-x-hidden relative scrollbar-none flex flex-col items-center gap-5 sm:gap-6 md:gap-7 py-[11vh]"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
        }}
      >
        {loopItems.map((album, index) => {
          const isCurrent = index === virtualIndex;

          return (
            <div
              key={album.virtualId}
              ref={(el) => (frameRefs.current[index] = el)}
              data-index={index}
              className="w-full flex justify-center snap-center shrink-0"
            >
              {/* 35mm Celluloid Projector Aperture Frame (Widescreen Cinema with Peeking Spacing - No Border) */}
              <div
                onClick={() => {
                  if (!isCurrent) {
                    markUserInteracted();
                    scrollToSlide(index);
                  }
                }}
                className={`w-[92vw] sm:w-[94vw] max-w-[1680px] h-[72vh] sm:h-[74vh] md:h-[76vh] lg:h-[78vh] relative rounded-[2.2rem] sm:rounded-[2.8rem] md:rounded-[3.2rem] overflow-hidden bg-black transition-all duration-700 ease-out cursor-pointer group shrink-0 ${
                  isCurrent
                    ? 'scale-100 opacity-100 shadow-[0_25px_90px_rgba(0,0,0,0.95)]'
                    : 'scale-[0.98] opacity-80 sm:opacity-85 hover:opacity-100'
                }`}
              >
                {/* 1. Full Bleed High-Resolution Photograph with Smooth Bloom */}
                <motion.img
                  src={album.image}
                  alt={album.title}
                  loading={Math.abs(index - virtualIndex) <= 2 ? 'eager' : 'lazy'}
                  animate={
                    isCurrent
                      ? { scale: 1.0, filter: 'brightness(0.95) contrast(1.05)' }
                      : { scale: 1.02, filter: 'brightness(0.85) contrast(1.0)' }
                  }
                  transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-1000 ease-out"
                />

                {/* 1b. Authentic 35mm Celluloid Film Grain Texture Overlay */}
                <div
                  className="absolute inset-0 pointer-events-none z-[5] mix-blend-overlay opacity-25 group-hover:scale-105 transition-transform duration-1000 ease-out"
                  style={{
                    backgroundImage: `url('/images/film-grain.png')`,
                    backgroundRepeat: 'repeat',
                    backgroundSize: '220px 220px',
                  }}
                  aria-hidden="true"
                />

                {/* 2. Deep Cinematic Vignette & Aperture Gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/75 pointer-events-none z-10" />
                <div className="absolute inset-0 shadow-[inset_0_0_90px_rgba(0,0,0,0.85)] pointer-events-none z-10" />

                {/* 3. Embedded Metadata Overlay with Animated Entrance & 2x Parallax */}
                <div
                  ref={(el) => (textOverlayRefs.current[index] = el)}
                  style={{ willChange: 'transform' }}
                  className="absolute inset-0 p-5 sm:p-8 md:p-10 lg:p-12 z-20 flex flex-col justify-between pointer-events-none"
                >
                  {/* Top Row: Year & Series Tag (Animated) */}
                  <div className="flex items-start justify-between w-full">
                    {/* Top Row: Year & Series Tag (Animated with Slower Fade-Out) */}
                    <motion.div
                      initial={false}
                      animate={
                        isCurrent
                          ? { opacity: 1, y: 0, filter: 'blur(0px)' }
                          : { opacity: 0, y: -16, filter: 'blur(1.5px)' }
                      }
                      transition={{
                        duration: isCurrent ? 0.55 : 1.4,
                        delay: isCurrent ? 0.12 : 0.15,
                        ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                      }}
                      className="flex flex-col"
                    >
                      <motion.span
                        animate={isCurrent ? { opacity: 1, y: 0 } : { opacity: 0, y: -8 }}
                        transition={{
                          duration: isCurrent ? 0.45 : 1.4,
                          delay: isCurrent ? 0.1 : 0.15,
                          ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                        }}
                        className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight text-white font-sans"
                      >
                        {album.year}
                      </motion.span>
                      <motion.span
                        animate={isCurrent ? { opacity: 1, x: 0 } : { opacity: 0, x: -8 }}
                        transition={{
                          duration: isCurrent ? 0.45 : 1.4,
                          delay: isCurrent ? 0.18 : 0.15,
                          ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                        }}
                        className="text-[10px] sm:text-xs tracking-wider uppercase text-white/70 font-mono mt-1 max-w-[220px] leading-snug"
                      >
                        SERIES {album.number} • EXPEDITION ARCHIVE
                      </motion.span>
                    </motion.div>
                  </div>

                  {/* Bottom Row: Title & Monospace Credits Table (Left) & Explore CTA (Right) */}
                  <div className="flex items-end justify-between w-full gap-4">
                    {/* Bottom Left: Category, Huge Title & Credits Grid */}
                    <div className="flex flex-col max-w-2xl">
                      {/* Genre / Category Tag */}
                      <motion.span
                        initial={false}
                        animate={
                          isCurrent
                            ? { opacity: 1, y: 0, letterSpacing: '0.3em' }
                            : { opacity: 0, y: 10, letterSpacing: '0.36em' }
                        }
                        transition={{
                          duration: isCurrent ? 0.5 : 1.4,
                          delay: isCurrent ? 0.15 : 0.12,
                          ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                        }}
                        className="text-[10px] sm:text-xs font-mono uppercase text-white/70 mb-1.5 block"
                      >
                        {album.genre || 'DOCUMENTARY'}
                      </motion.span>

                      {/* Massive Album Title */}
                      <motion.h2
                        initial={false}
                        animate={
                          isCurrent
                            ? { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
                            : { opacity: 0, y: 22, scale: 0.98, filter: 'blur(1.5px)' }
                        }
                        transition={{
                          duration: isCurrent ? 0.65 : 1.5,
                          delay: isCurrent ? 0.22 : 0.15,
                          ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                        }}
                        className="text-2xl sm:text-4xl md:text-5xl lg:text-6xl font-black uppercase tracking-tight text-white leading-none mb-3 sm:mb-4 font-sans drop-shadow-lg"
                      >
                        {album.title}
                      </motion.h2>

                      {/* Monospace Cinema Credits Grid with Staggered Entrance & Slower Exit */}
                      <motion.div
                        initial={false}
                        animate={
                          isCurrent
                            ? { opacity: 1, y: 0 }
                            : { opacity: 0, y: 14 }
                        }
                        transition={{
                          duration: isCurrent ? 0.55 : 1.4,
                          delay: isCurrent ? 0.32 : 0.15,
                          ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                        }}
                        className="border-t border-b border-white/20 py-2.5 flex flex-col gap-1.5 font-mono text-[10px] sm:text-xs uppercase tracking-wider text-white/70 w-full max-w-[280px] sm:max-w-[340px]"
                      >
                        <div className="flex items-center justify-between gap-6 border-b border-white/10 pb-1.5">
                          <span className="text-white/40 shrink-0">DIRECTOR</span>
                          <span className="text-white font-medium text-right shrink-0">OMKAR JOIS</span>
                        </div>
                        <div className="flex items-center justify-between gap-6 border-b border-white/10 pb-1.5">
                          <span className="text-white/40 shrink-0">YEAR</span>
                          <span className="text-white font-medium text-right">{album.year}</span>
                        </div>
                        <div className="flex items-center justify-between gap-6 border-b border-white/10 pb-1.5">
                          <span className="text-white/40 shrink-0">CATEGORY</span>
                          <span className="text-white font-medium text-right truncate min-w-0">{album.genre}</span>
                        </div>
                        <div className="flex items-center justify-between gap-6 pt-0.5">
                          <span className="text-white/40 shrink-0">SERIES</span>
                          <span className="text-white font-medium text-right">№ {album.number}</span>
                        </div>
                      </motion.div>
                    </div>

                    {/* Bottom Right: Explore Button with Slower Fade-Out */}
                    <motion.div
                      initial={false}
                      animate={
                        isCurrent
                          ? { opacity: 1, scale: 1, x: 0 }
                          : { opacity: 0, scale: 0.94, x: 10 }
                      }
                      transition={{
                        duration: isCurrent ? 0.5 : 1.3,
                        delay: isCurrent ? 0.35 : 0.1,
                        ease: isCurrent ? [0.16, 1, 0.3, 1] : [0.25, 0.1, 0.25, 1],
                      }}
                      className="pointer-events-auto shrink-0 mb-1"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          markUserInteracted();
                          soundFx.playClick();
                          onSelectAlbum(album.originalId || album.id);
                        }}
                        className="group/btn relative border border-white/35 hover:border-white bg-black/45 hover:bg-white text-white hover:text-black transition-all duration-300 px-5 sm:px-7 py-2.5 sm:py-3 rounded-full font-mono text-xs uppercase tracking-[0.2em] flex items-center gap-3 backdrop-blur-xl cursor-pointer shadow-[0_10px_30px_rgba(0,0,0,0.6)] hover:scale-105 active:scale-95"
                      >
                        <span className="font-semibold">EXPLORE</span>
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-300 group-hover/btn:translate-x-1" />
                      </button>
                    </motion.div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
