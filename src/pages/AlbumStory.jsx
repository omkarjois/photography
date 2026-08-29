import React, { useRef, useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { useGallery } from '../context/useGallery';
import { soundFx } from '../utils/audioEffects';
import SEO from '../components/common/SEO';
import { TextAnimate } from '../components/ui/text-animate';
import TextReveal from '../components/ui/text-reveal';

const ImagePanel = React.memo(function ImagePanel({ photo, i, totalPanels, scrollYProgress, onClick }) {
  // Determine if photo is vertical (portrait)
  const [isVertical, setIsVertical] = useState(() => {
    if (photo.aspectRatio) return photo.aspectRatio < 1;
    if (photo.width && photo.height) return photo.width < photo.height;
    if (photo.orientation) return photo.orientation === 'portrait' || photo.orientation === 'vertical';
    return false;
  });

  const handleImageLoad = (e) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth && naturalHeight) {
      setIsVertical(naturalWidth < naturalHeight);
    }
  };

  // Approximate the scroll range where this specific panel is visible.
  const trackRange = Math.max(1, totalPanels - 1);
  const start = Math.max(0, (i - 1) / trackRange);
  const end = Math.min(1, (i + 1) / trackRange);

  // Subtle parallax effect: ["0vw", "1vw"] for vertical images and ["0vw", "3vw"] for horizontal images
  const verticalTextX = useTransform(scrollYProgress, [start, end], ["0vw", "1vw"]);
  const horizontalTextX = useTransform(scrollYProgress, [start, end], ["0vw", "3vw"]);
  const textX = isVertical ? verticalTextX : horizontalTextX;

  return (
    <div className="h-screen w-auto flex-shrink-0 relative flex items-center">
      <div
        className="relative h-[80vh] w-max overflow-hidden shadow-2xl cursor-pointer select-none group"
        onClick={() => onClick(photo)}
      >
        {/* Image with async decoding */}
        {photo.url ? (
          <img
            src={photo.url}
            alt={photo.name}
            className="h-full w-auto max-w-none block object-cover transition-transform duration-700 group-hover:scale-[1.02]"
            loading="lazy"
            decoding="async"
            onLoad={handleImageLoad}
          />
        ) : (
          <div className="h-full w-[60vw] bg-neutral-900"></div>
        )}


        {/* Lightweight GPU-accelerated Parallax Text Overlay */}
        <motion.div
          style={{ x: textX }}
          className="absolute bottom-6 md:bottom-10 left-6 md:left-10 z-10 max-w-md text-left pointer-events-none"
        >
          <motion.h2
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="text-2xl md:text-3xl font-medium tracking-tight lowercase text-white mb-2 drop-shadow-md text-left"
          >
            {photo.name || 'Wilderness'}
          </motion.h2>
          {photo.description && (
            <motion.p
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="text-sm md:text-base font-normal tracking-tight lowercase text-white/80 drop-shadow-md leading-tight text-left"
            >
              {photo.description}
            </motion.p>
          )}
        </motion.div>
      </div>
    </div>
  );
});

ImagePanel.displayName = "ImagePanel";

const AlbumStorySection = React.memo(function AlbumStorySection({ album, index, isFirst, containerRef, onSelectPhoto, onVisible }) {
  const sectionRef = useRef(null);
  const headerRef = useRef(null);
  const targetRef = useRef(null);
  const photos = album.photos || [];
  const totalPanels = Math.max(photos.length, 1);
  const containerHeight = `${totalPanels * 100}vh`;

  // Track vertical scroll progress of hero header for timely text reveal
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: headerRef,
    container: containerRef,
    offset: ["start start", "end start"]
  });

  // Track vertical scroll progress inside this specific album's pinned gallery section
  const { scrollYProgress } = useScroll({
    target: targetRef,
    container: containerRef,
    offset: ["start start", "end end"]
  });

  // Smoothly translate the horizontal track from left to right as user scrolls vertically
  const xTransform = useTransform(
    scrollYProgress,
    value => `calc(-${value * 100}% + ${value * 100}vw)`
  );

  // Intersection observer to track which album is currently active on screen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
            onVisible(album);
          }
        });
      },
      { threshold: [0.3, 0.6] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [album, onVisible]);

  return (
    <div
      ref={sectionRef}
      data-album-id={album.id}
      className="relative w-full"
    >
      {/* 1. Fullscreen Hero Section for this Album */}
      <header ref={headerRef} className="relative w-full h-[100dvh] flex flex-col justify-end px-6 md:px-16 lg:px-24 py-16 md:py-24 select-none text-left">
        {/* Background Cover Image with Vignette & Gradient Overlays */}
        <div className="absolute inset-0 z-0">
          <img
            src={album.image || photos[0]?.url}
            alt={album.title}
            className="w-full h-full object-cover"
            loading={isFirst ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={isFirst ? "high" : "low"}
          />
          <div className="absolute inset-0"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/30"></div>
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black"></div>
        </div>

        {/* Hero Title & Description with TextReveal */}
        <div className="relative z-10 max-w-4xl pb-4 text-left">
          <TextReveal
            key={`title-${album.id}`}
            as="h1"
            progress={heroScrollProgress}
            range={[0.02, 0.10]}
            baseOpacity={0.32}
            className="mb-4 md:mb-6 drop-shadow-lg text-left"
            textClassName="text-6xl sm:text-7xl md:text-[8.5vw] font-medium lowercase tracking-tight leading-[0.88] text-white text-left justify-start"
          >
            {album.title}
          </TextReveal>
          <TextReveal
            key={`desc-${album.id}`}
            as="p"
            progress={heroScrollProgress}
            range={[0.10, 0.5]}
            baseOpacity={0.32}
            className="max-w-2xl drop-shadow-md text-left"
            textClassName="text-lg md:text-xl text-white/85 font-normal tracking-tight lowercase leading-tight text-left justify-start"
          >
            {album.description || "A visual journey into the wild."}
          </TextReveal>
        </div>
      </header>

      {/* 2. Pinned Horizontal Gallery Section */}
      <section
        ref={targetRef}
        style={{ height: containerHeight }}
        className="relative bg-transparent w-full"
        onWheel={(e) => {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && containerRef.current) {
            containerRef.current.scrollTop += e.deltaX;
          }
        }}
      >
        {/* Pinned viewport wrapper */}
        <div className="sticky top-0 flex h-screen w-full items-center overflow-hidden touch-pan-y overscroll-x-none">
          <motion.div
            style={{ x: xTransform }}
            className="flex h-full w-max will-change-transform pr-16 md:pr-28 lg:pr-44 gap-3 md:gap-5 lg:gap-7"
          >
            {photos.length > 0 ? (
              photos.map((photo, i) => (
                <ImagePanel
                  key={photo.id || `${album.id}-photo-${i}`}
                  photo={photo}
                  i={i}
                  totalPanels={totalPanels}
                  scrollYProgress={scrollYProgress}
                  onClick={onSelectPhoto}
                />
              ))
            ) : (
              <div className="h-screen w-screen flex flex-col justify-center items-center">
                <p className="text-white/50 tracking-widest uppercase text-sm font-mono">No photos available in this collection</p>
              </div>
            )}
          </motion.div>
        </div>
      </section>
    </div>
  );
});


AlbumStorySection.displayName = "AlbumStorySection";

export default function AlbumStory() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const { albums, loading } = useGallery();
  const containerRef = useRef(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [activeAlbum, setActiveAlbum] = useState(null);

  // Reorder albums so the selected album appears first, followed seamlessly by the next albums in sequence
  const orderedAlbums = useMemo(() => {
    if (!albums || albums.length === 0) return [];
    if (!albumId) return albums;

    const target = decodeURIComponent(albumId).toLowerCase().trim().split('-inst-')[0].split('-loop-')[0].split('-dup-')[0];
    const startIndex = albums.findIndex(a => {
      if (!a) return false;
      const aId = String(a.id || '').toLowerCase().trim();
      const aOrigId = String(a.originalId || '').toLowerCase().trim();
      const aTitle = String(a.title || '').toLowerCase().trim();
      return aId === target || aOrigId === target || aId.startsWith(target) || target.startsWith(aId) || aTitle === target;
    });

    if (startIndex === -1) return albums;
    return [...albums.slice(startIndex), ...albums.slice(0, startIndex)];
  }, [albums, albumId]);

  // Set initial active album
  useEffect(() => {
    if (orderedAlbums.length > 0) {
      setActiveAlbum(orderedAlbums[0]);
    }
  }, [orderedAlbums]);

  // Scroll to top when albumId parameter changes
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [albumId]);

  // Toggle lightbox global event & keyboard Escape listener
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: !!selectedPhoto } }));

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        soundFx.playClick();
        setSelectedPhoto(null);
      }
    };
    if (selectedPhoto) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: false } }));
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedPhoto]);

  // Handle active album changes as user scrolls down the continuous journey
  const handleAlbumVisible = React.useCallback((visibleAlbum) => {
    setActiveAlbum(visibleAlbum);
    if (visibleAlbum && visibleAlbum.id && visibleAlbum.id !== albumId) {
      window.history.replaceState(null, '', `/portfolio/${visibleAlbum.id}`);
    }
  }, [albumId]);

  const handleSelectPhoto = React.useCallback((photo) => {
    setSelectedPhoto(photo);
  }, []);


  if (loading) {
    return (
      <div className="w-full min-h-screen bg-transparent text-white flex justify-center items-center">
        <div className="text-[10px] tracking-[0.4em] uppercase text-white/40 animate-pulse font-mono">
          Loading Gallery Stories
        </div>
      </div>
    );
  }

  if (!albums || albums.length === 0) {
    return (
      <div className="w-full min-h-screen bg-black text-white flex flex-col justify-center items-center gap-6">
        <p className="text-xs tracking-widest text-white/40 uppercase font-mono">Story not found.</p>
        <button
          onClick={() => navigate('/portfolio')}
          className="border border-white/20 px-6 py-3 text-[10px] tracking-widest uppercase hover:bg-white hover:text-black transition-colors"
        >
          Back to Archive
        </button>
      </div>
    );
  }

  const primaryAlbum = activeAlbum || orderedAlbums[0];

  return (
    <div
      ref={containerRef}
      data-cursor="navbar"
      className="relative bg-transparent text-white selection:bg-white selection:text-black h-[100dvh] overflow-y-auto overflow-x-hidden w-full max-w-[100vw] no-scrollbar touch-pan-y overscroll-x-none"
    >
      <SEO
        title={`${primaryAlbum?.title || 'Story'} | Omkar Jois Wildlife Photography`}
        description={primaryAlbum?.description || 'A visual journey into the wild.'}
        image={primaryAlbum?.coverImage || primaryAlbum?.image}
        path={`/portfolio/${primaryAlbum?.id || ''}`}
      />

      {/* Sequential Multi-Album Continuous Story Stream */}
      {orderedAlbums.map((alb, index) => (
        <AlbumStorySection
          key={alb.id || index}
          album={alb}
          index={index}
          isFirst={index === 0}
          containerRef={containerRef}
          onSelectPhoto={handleSelectPhoto}
          onVisible={handleAlbumVisible}
        />
      ))}

      {/* Lightbox / Fullscreen Image View rendered directly to document.body via React Portal */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence mode="wait">
          {selectedPhoto && (
            <motion.div
              key={`lightbox-${selectedPhoto.id || selectedPhoto.name || 'photo'}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              data-cursor="navbar"
              className="fixed inset-0 z-[99990] flex items-center justify-center pointer-events-auto select-none"
            >
              {/* Fullscreen Dark Backdrop (Clicking anywhere closes lightbox) */}
              <div
                className="absolute inset-0 bg-black/95 backdrop-blur-sm cursor-pointer z-[99991]"
                onClick={() => {
                  soundFx.playClick();
                  setSelectedPhoto(null);
                }}
              />

              {/* Top Center Title */}
              <div className="fixed top-6 md:top-8 left-1/2 -translate-x-1/2 z-[99995] max-w-[60vw] text-center pointer-events-none">
                <h3 className="text-white/60 text-sm md:text-base font-light tracking-tight lowercase drop-shadow-md pointer-events-auto">
                  {selectedPhoto.name || 'Wilderness'}
                </h3>
              </div>

              {/* Floating Top-Right Close Button (Direct child, highest z-index) */}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  soundFx.playClick();
                  setSelectedPhoto(null);
                }}
                className="fixed top-6 right-6 md:top-8 md:right-8 z-[99999] w-9 h-9 md:w-10 md:h-10 rounded-full bg-white flex items-center justify-center hover:scale-110 active:scale-90 transition-transform cursor-pointer shadow-2xl pointer-events-auto border-none shrink-0"
                aria-label="Close Lightbox"
              >
                <X className="w-5 h-5 text-black stroke-[2.5] pointer-events-none" />
              </button>

              {/* Main Fullscreen Image */}
              <div
                className="relative z-[99993] max-w-[94vw] max-h-[85vh] flex items-center justify-center pointer-events-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={selectedPhoto.url}
                  alt={selectedPhoto.name}
                  className="max-w-full max-h-[85vh] object-contain drop-shadow-2xl select-none transition-transform duration-200"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
