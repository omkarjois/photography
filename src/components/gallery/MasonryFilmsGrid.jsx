import { useMemo, useRef, useState, useEffect } from 'react';
import { soundFx } from '../../utils/audioEffects';
import { preloadAllVideosInParallel, preloadVideo, globalVideoBlobCache } from '../../utils/videoPreloader';
import { extractYoutubeId } from '../../services/portfolioService';
import WordRotate from '../ui/word-rotate';

const InstagramIcon = ({ className = "w-4 h-4" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const YoutubeIcon = ({ className = "w-4 h-4" }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

/**
 * Distribute and interleave horizontal (YouTube) and vertical (Instagram Reels)
 * videos into an aesthetically pleasing, balanced column layout.
 */
function distributeAndInterleave(items, numCols = 3) {
  if (!items || items.length === 0) return Array.from({ length: numCols }, () => []);

  // Classify video items by orientation
  const verticals = [];
  const horizontals = [];

  items.forEach((item) => {
    const ytId = extractYoutubeId(item.youtubeUrl) || item.youtubeId;
    const isInstaOnly = !!item.instagramUrl && !ytId;
    const isVertical = item.aspectRatio === 'vertical' || item.aspectRatio === '9:16' || isInstaOnly;
    if (isVertical) {
      verticals.push({ ...item, isVertical: true });
    } else {
      horizontals.push({ ...item, isVertical: false });
    }
  });

  const columns = Array.from({ length: numCols }, () => []);
  const colHeights = Array(numCols).fill(0);

  // Interleave queue: alternating horizontal and vertical cards
  const interleavedList = [];
  const maxLen = Math.max(verticals.length, horizontals.length);
  for (let i = 0; i < maxLen; i++) {
    if (i % 2 === 0) {
      if (verticals[i]) interleavedList.push(verticals[i]);
      if (horizontals[i]) interleavedList.push(horizontals[i]);
    } else {
      if (horizontals[i]) interleavedList.push(horizontals[i]);
      if (verticals[i]) interleavedList.push(verticals[i]);
    }
  }

  verticals.slice(maxLen).forEach(v => interleavedList.push(v));
  horizontals.slice(maxLen).forEach(h => interleavedList.push(h));

  const finalList = interleavedList.length > 0 ? interleavedList : items;

  // Place each card in the shortest column for balance
  finalList.forEach((item) => {
    let minColIdx = 0;
    let minHeight = colHeights[0];
    for (let c = 1; c < numCols; c++) {
      if (colHeights[c] < minHeight) {
        minHeight = colHeights[c];
        minColIdx = c;
      }
    }

    columns[minColIdx].push(item);
    colHeights[minColIdx] += item.isVertical ? 1.77 : 0.56;
  });

  return columns;
}

export default function MasonryFilmsGrid({ videos, onSelectVideo, isPaused = false }) {
  const containerRef = useRef(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const velocityRef = useRef(0);
  const touchStartYRef = useRef(0);

  useEffect(() => {
    const handleResize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 2 columns on mobile/tablet (< 1024px), 4 columns on desktop (>= 1024px)
  const numColumns = isDesktop ? 4 : 2;

  const columns = useMemo(() => {
    return distributeAndInterleave(videos, numColumns);
  }, [videos, numColumns]);

  // Preload all videos in parallel on grid mount
  useEffect(() => {
    if (videos && videos.length > 0) {
      preloadAllVideosInParallel(videos);
    }
  }, [videos]);

  // Global user wheel and touch listeners for interactive scroll acceleration
  useEffect(() => {
    const handleWheel = (e) => {
      velocityRef.current += (e.deltaY + (e.deltaX || 0)) * 0.16;
    };

    const handleTouchStart = (e) => {
      if (e.touches.length > 0) {
        touchStartYRef.current = e.touches[0].clientY;
      }
    };

    const handleTouchMove = (e) => {
      if (e.touches.length > 0) {
        const currentY = e.touches[0].clientY;
        const delta = touchStartYRef.current - currentY;
        touchStartYRef.current = currentY;
        velocityRef.current += delta * 0.35;
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  // Centralized smooth velocity decay loop
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isPaused) {
        // Organic exponential velocity decay independent of framerate
        velocityRef.current *= Math.pow(0.92, dt * 60);
        if (Math.abs(velocityRef.current) < 0.001) velocityRef.current = 0;
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isPaused]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 w-full h-full h-[100dvh] bg-black px-0 pt-0 pb-0 select-none overflow-hidden touch-none"
    >
      {/* 2-Column on Mobile/Tablet, 4-Column on Desktop with Alternating Speeds */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 md:gap-7 lg:gap-9 w-full h-full">
        {columns.map((colItems, colIdx) => (
          <InfiniteColumnTrack
            key={colIdx}
            colIdx={colIdx}
            items={colItems}
            onSelectVideo={onSelectVideo}
            isPaused={isPaused}
            velocityRef={velocityRef}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * High-Performance Infinite Loop Column Track with Subpixel-Accurate Modulo
 */
function InfiniteColumnTrack({ colIdx, items, onSelectVideo, isPaused, velocityRef }) {
  const trackRef = useRef(null);
  const firstItemRef = useRef(null);
  const secondSetStartRef = useRef(null);
  const posRef = useRef(0);
  const loopDistanceRef = useRef(0);

  // Speed multiplier: Columns 1 & 3 at base speed, Columns 2 & 4 at matching faster speed
  const isFasterCol = colIdx % 2 === 1;
  const speedMultiplier = isFasterCol ? 1.55 : 0.9;
  const baseDriftSpeed = 0.22; // gentle, elegant downward drift

  // Repeat items 4 times in a single continuous flat list
  const repeatCount = 4;
  const flatItems = useMemo(() => {
    if (!items || items.length === 0) return [];
    let list = [];
    for (let i = 0; i < repeatCount; i++) {
      list.push(...items.map((item, idx) => ({ ...item, _repeatBatch: i, _origIdx: idx })));
    }
    return list;
  }, [items]);

  // Measure exact pixel distance between Batch 0 start and Batch 1 start (including all exact gaps)
  useEffect(() => {
    const measure = () => {
      if (firstItemRef.current && secondSetStartRef.current) {
        const dist = secondSetStartRef.current.offsetTop - firstItemRef.current.offsetTop;
        if (dist > 0) {
          loopDistanceRef.current = dist;
        }
      }
    };

    measure();

    const observer = new ResizeObserver(measure);
    if (trackRef.current) observer.observe(trackRef.current);
    window.addEventListener('resize', measure);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [items]);

  // 60FPS / 120FPS Direct RAF transform loop with delta time
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isPaused && trackRef.current) {
        const frameDelta = (baseDriftSpeed * speedMultiplier * dt * 60) + (velocityRef.current * (isFasterCol ? 1.15 : 0.85) * dt * 60);
        posRef.current += frameDelta;

        const loopDist = loopDistanceRef.current;
        if (loopDist > 0) {
          // Wrap modulo exact loop distance so there is zero pixel jump or glitch
          posRef.current = ((posRef.current % loopDist) + loopDist) % loopDist;
        }

        trackRef.current.style.transform = `translate3d(0, -${posRef.current}px, 0)`;
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isPaused, speedMultiplier, isFasterCol, velocityRef]);

  if (items.length === 0) return <div className="w-full h-full" />;

  return (
    <div className="relative w-full h-full overflow-hidden">
      <div
        ref={trackRef}
        className="flex flex-col gap-3 sm:gap-5 md:gap-7 lg:gap-9 w-full will-change-transform"
      >
        {flatItems.map((video, idx) => {
          const isFirstItem = idx === 0;
          const isSecondSetStart = idx === items.length;

          return (
            <div
              key={`${video._repeatBatch}-${video.id || video._origIdx}`}
              ref={isFirstItem ? firstItemRef : isSecondSetStart ? secondSetStartRef : null}
              className="w-full shrink-0"
            >
              <FilmCard
                video={video}
                onSelect={() => onSelectVideo(video)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Minimalist Full-Bleed Film Card in Inverted Light Theme with 3D Flip Title
 */
function FilmCard({ video, onSelect }) {
  const [isHovered, setIsHovered] = useState(false);
  const [blobSrc, setBlobSrc] = useState(() => {
    if (!video.videoUrl) return null;
    return globalVideoBlobCache.get(video.videoUrl) || null;
  });
  const videoRef = useRef(null);
  const ytId = extractYoutubeId(video.youtubeUrl) || video.youtubeId;
  const isYoutube = !!ytId && ytId.trim() !== '';
  const isInstagram = !!video.instagramUrl && (!isYoutube || video.instagramUrl.trim() !== '');
  const thumbUrl = video.image || video.thumbnail || video.thumbnailUrl || video.coverImage || '';

  const rawTitle = video.title || '';
  const displayTitle = rawTitle.length > 30 ? `${rawTitle.slice(0, 30)}...` : rawTitle;

  const videoSrc = blobSrc || video.videoUrl || '';

  // Resolve cached preloaded blob URL if completed asynchronously
  useEffect(() => {
    if (!video.videoUrl) return;
    let isMounted = true;

    preloadVideo(video.videoUrl).then((cached) => {
      if (isMounted && cached) {
        setBlobSrc(cached);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [video.videoUrl]);

  // Handle video hover playback without any player UI
  useEffect(() => {
    const el = videoRef.current;
    if (!el || !videoSrc) return;

    if (isHovered) {
      el.currentTime = 0;
      const playPromise = el.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          // Autoplay was interrupted or prevented
        });
      }
    } else {
      el.pause();
    }
  }, [isHovered, videoSrc]);

  return (
    <div
      role="button"
      tabIndex={0}
      data-cursor="pointer"
      onClick={() => {
        soundFx.playClick();
        onSelect();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          soundFx.playClick();
          onSelect();
        }
      }}
      onMouseEnter={() => {
        setIsHovered(true);
        soundFx.playHover();
        window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: true } }));
      }}
      onMouseLeave={() => {
        setIsHovered(false);
        window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: false } }));
      }}
      className="group relative w-full overflow-hidden bg-black cursor-pointer shrink-0 rounded-xl sm:rounded-2xl transition-all duration-300 pointer-events-auto"
    >
      {/* Base Image (Establishes natural aspect ratio & dimensions) */}
      {thumbUrl ? (
        <img
          src={thumbUrl}
          alt={displayTitle || 'Film preview'}
          className={`w-full h-auto block object-contain transition-all duration-500 ease-out ${
            videoSrc && isHovered ? 'opacity-0 scale-[1.03]' : 'opacity-100 group-hover:scale-[1.05]'
          }`}
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[16/9] bg-neutral-900 flex items-center justify-center text-white/30 font-mono text-xs">
          NO THUMBNAIL
        </div>
      )}

      {/* Hover Video Layer (Direct playback, zero controls/UI, fills exact aspect ratio) */}
      {videoSrc && (
        <video
          ref={videoRef}
          src={videoSrc}
          muted
          playsInline
          loop
          preload="auto"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ease-out pointer-events-none ${
            isHovered ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* TOP RIGHT: Clean White Platform Icon */}
      <div className="absolute top-4 right-4 z-20 pointer-events-none text-white drop-shadow-md">
        {isInstagram ? (
          <InstagramIcon className="w-4 h-4 text-white" />
        ) : isYoutube ? (
          <YoutubeIcon className="w-4 h-4 text-white" />
        ) : null}
      </div>

      {/* BOTTOM: Video Title in ALL CAPS White with Word Rotate on hover */}
      <div className="absolute bottom-0 inset-x-0 p-3.5 sm:p-4 z-20 flex flex-col justify-end text-left pointer-events-none">
        <WordRotate
          as="h3"
          words={[
            displayTitle,
            <span key="hover-title" className="inline-flex items-center gap-1.5 leading-none">
              <svg
                className="w-3.5 h-3.5 inline-block shrink-0 -translate-y-[0.5px]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="7" y1="17" x2="17" y2="7" />
                <polyline points="7 7 17 7 17 17" />
              </svg>
              <span>{displayTitle}</span>
            </span>
          ]}
          isTriggered={isHovered}
          wrapperClassName="w-full"
          className="text-xs sm:text-[13px] font-sans font-medium tracking-tight uppercase text-white/95 leading-snug line-clamp-1"
        />
      </div>
    </div>
  );

}


