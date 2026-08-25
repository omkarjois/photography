import React, { useRef, useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { useGallery } from '../hooks/useGallery';
import SEO from '../components/common/SEO';

function ImagePanel({ photo, i, totalPanels, scrollYProgress, onClick }) {
  // Approximate the scroll range where this specific panel is visible.
  const trackRange = Math.max(1, totalPanels - 1);
  const start = (i - 1) / trackRange;
  const end = (i + 1) / trackRange;

  // Create a subtle parallax effect: text drifts horizontally relative to the image
  const textX = useTransform(
    scrollYProgress,
    [start, end],
    ["5vw", "-5vw"]
  );

  return (
    <div className="h-screen w-auto flex-shrink-0 relative flex items-center">
      <div 
        className="relative h-[80vh] w-max overflow-hidden shadow-2xl cursor-pointer"
        onClick={() => onClick(photo)}
      >
        {/* Image */}
        {photo.url ? (
          <img
            src={photo.url}
            alt={photo.name}
            className="h-full w-auto max-w-none block object-cover"
          />
        ) : (
          <div className="h-full w-[60vw] bg-neutral-900"></div>
        )}

        {/* Parallax Text Overlay (No gradient background) */}
        <motion.div style={{ x: textX }} className="absolute bottom-6 md:bottom-10 right-6 md:right-10 z-10 max-w-md text-right">
          <h2 className="text-2xl md:text-3xl font-medium tracking-tight lowercase text-white mb-2 drop-shadow-sm">
            {photo.name || 'Wilderness'}
          </h2>
          {photo.description && (
            <p className="text-sm md:text-base font-normal tracking-tight lowercase text-white/80 drop-shadow-sm leading-tight">
              {photo.description}
            </p>
          )}
        </motion.div>
      </div>
    </div>
  );
}

export default function AlbumStory() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const { albums, loading } = useGallery();

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-black text-white flex justify-center items-center">
        <div className="text-[10px] tracking-[0.4em] uppercase text-white/40 animate-pulse font-mono">
          Loading Gallery
        </div>
      </div>
    );
  }

  const album = albums.find(a => a.id === albumId) || albums[0];

  if (!album) {
    return (
      <div className="w-full min-h-screen bg-black text-white flex flex-col justify-center items-center gap-6">
        <p className="text-xs tracking-widest text-white/40 uppercase">Story not found.</p>
        <button
          onClick={() => navigate('/portfolio')}
          className="border border-white/20 px-6 py-3 text-[10px] tracking-widest uppercase hover:bg-white hover:text-black transition-colors"
        >
          Back to Archive
        </button>
      </div>
    );
  }

  return <AlbumStoryContent album={album} navigate={navigate} />;
}

function AlbumStoryContent({ album, navigate }) {
  const containerRef = useRef(null);
  const targetRef = useRef(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const photos = album.photos || [];

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: !!selectedPhoto } }));
    return () => {
      window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: false } }));
    };
  }, [selectedPhoto]);

  // If there are no photos, just have 1 panel to avoid breaking logic
  const totalPanels = Math.max(photos.length, 1);

  // The gallery container needs height to allow vertical scrolling.
  // We allocate 100vh per panel for a 1:1 scrub ratio.
  const containerHeight = `${totalPanels * 100}vh`;

  // Track vertical scroll progress inside the pinned section
  const { scrollYProgress } = useScroll({
    target: targetRef,
    container: containerRef,
    offset: ["start start", "end end"]
  });

  // Translate the entire track horizontally.
  // calc(-100% + 100vw) moves the track so its right edge perfectly aligns with the screen's right edge.
  // We use function interpolation because interpolating between "0%" (one number) 
  // and "calc(-100% + 100vw)" (two numbers) crashes Framer Motion's string matcher.
  const xTransform = useTransform(
    scrollYProgress,
    value => `calc(-${value * 100}% + ${value * 100}vw)`
  );

  return (
    <div ref={containerRef} className="relative bg-black text-white selection:bg-white selection:text-black h-[100dvh] overflow-y-auto w-full no-scrollbar">
      <SEO
        title={`${album.title} | Omkar Jois Wildlife Photography`}
        description={album.description}
        image={album.coverImage || album.image}
        path={`/portfolio/${album.id}`}
      />

      {/* 1. Standard Vertical Scroll Hero Section */}
      <header className="relative w-full h-[100dvh] flex flex-col justify-center px-6 md:px-16 lg:px-24">
        <div className="absolute inset-0 z-0">
          <img
            src={album.image || photos[0]?.url}
            alt={album.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-black/20"></div>
          <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
        </div>

        <div className="relative z-10 max-w-4xl mt-16">
          <h1 className="text-6xl sm:text-7xl md:text-[9vw] font-medium lowercase tracking-tight leading-[0.85] mb-6">
            {album.title}
          </h1>
          <p className="text-lg md:text-xl text-white/80 font-normal tracking-tight lowercase max-w-2xl leading-tight">
            {album.description || "A visual journey into the wild."}
          </p>
        </div>
      </header>

      {/* 2. The Gallery Scroll Mechanism (Pinned Horizontal Track) */}
      <section 
        ref={targetRef} 
        style={{ height: containerHeight }} 
        className="relative bg-black w-full mt-16"
        onWheel={(e) => {
          if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && containerRef.current) {
            containerRef.current.scrollTop += e.deltaX;
          }
        }}
      >

        {/* Pinned viewport wrapper */}
        <div className="sticky top-0 flex h-screen items-center overflow-hidden">

          <motion.div style={{ x: xTransform }} className="flex h-full w-max will-change-transform pr-12 md:pr-24 lg:pr-40 gap-2 md:gap-4 lg:gap-6">

            {/* 3. Image Panels (The Horizontal Track) */}
            {photos.length > 0 ? (
              photos.map((photo, i) => (
                <ImagePanel
                  key={photo.id || i}
                  photo={photo}
                  i={i}
                  totalPanels={totalPanels}
                  scrollYProgress={scrollYProgress}
                  onClick={setSelectedPhoto}
                />
              ))
            ) : (
              <div className="h-screen w-screen flex flex-col justify-center items-center">
                <p className="text-white/50 tracking-widest uppercase text-sm">No photos available</p>
              </div>
            )}

          </motion.div>
        </div>
      </section>


      {/* Lightbox / Fullscreen Image View */}
      <AnimatePresence>
        {selectedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm"
          >
            {/* Top Bar */}
            <div className="absolute top-0 left-0 w-full flex items-center justify-center py-6 md:py-8 z-50 pointer-events-none">
              {/* Top Center Title */}
              <div className="max-w-[60vw] text-center">
                <h3 className="text-white/60 text-sm md:text-base font-light tracking-tight lowercase drop-shadow-md">
                  {selectedPhoto.name || 'Wilderness'}
                </h3>
              </div>

              {/* Top Right Close Button */}
              <button
                onClick={() => setSelectedPhoto(null)}
                className="absolute right-6 md:right-10 z-50 w-8 h-8 md:w-8 md:h-8 rounded-full bg-white flex items-center justify-center hover:scale-105 transition-transform cursor-pointer shadow-md pointer-events-auto"
                aria-label="Close Lightbox"
              >
                <X className="w-4 h-4 md:w-5 md:h-5 text-black" strokeWidth={2.5} />
              </button>
            </div>

            {/* Main Fullscreen Image */}
            <div className="absolute inset-0 flex items-center justify-center px-4 md:px-12 py-20 md:py-24 z-0">
              <motion.img
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                transition={{ duration: 0.4, type: "spring", damping: 25 }}
                src={selectedPhoto.url}
                alt={selectedPhoto.name}
                className="max-w-full max-h-full object-contain drop-shadow-2xl"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
