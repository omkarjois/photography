import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

export default function MobileAlbumShowcase({ albums, onViewAlbum }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1); // 1 for next, -1 for prev
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  const activeAlbum = albums[currentIndex];

  const handleNext = () => {
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % albums.length);
  };

  const handlePrev = () => {
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + albums.length) % albums.length);
  };

  const handleSelectIndex = (index) => {
    if (index === currentIndex) return;
    setDirection(index > currentIndex ? 1 : -1);
    setCurrentIndex(index);
  };

  // Touch handlers for swipe left/right
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    const minSwipeDistance = 50;

    if (distance > minSwipeDistance) {
      handleNext();
    } else if (distance < -minSwipeDistance) {
      handlePrev();
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Variants for background crossfade & text animations
  const slideVariants = {
    initial: (dir) => ({
      opacity: 0,
      x: dir > 0 ? 40 : -40,
    }),
    animate: {
      opacity: 1,
      x: 0,
      transition: { duration: 0.4, ease: [0.19, 1, 0.22, 1] }
    },
    exit: (dir) => ({
      opacity: 0,
      x: dir > 0 ? -40 : 40,
      transition: { duration: 0.3 }
    })
  };

  if (!activeAlbum) return null;

  return (
    <div
      className="relative w-full h-screen bg-black text-white overflow-hidden flex flex-col justify-between pt-24 pb-8 px-6 touch-pan-y"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background Image with AnimatePresence */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={activeAlbum.id}
            custom={direction}
            variants={slideVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${activeAlbum.image})` }}
          />
        </AnimatePresence>

        {/* Gradient overlays for contrast protection */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-black/30 pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-36 bg-gradient-to-b from-black/80 to-transparent pointer-events-none" />
      </div>

      {/* Content Container */}
      <div className="relative z-10 flex flex-col justify-between h-full pt-4">
        {/* Top Album Number & Year */}
        <div className="flex justify-between items-start">
          <div>
            <span className="text-4xl font-bold tracking-tighter text-white opacity-95">
              {activeAlbum.number}
            </span>
            <span className="text-xs text-white/60 tracking-widest ml-3">
              [{activeAlbum.year}]
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrev}
              className="p-2 border border-white/20 rounded-full bg-black/30 backdrop-blur-md active:scale-95 transition-all text-white/80"
              aria-label="Previous album"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNext}
              className="p-2 border border-white/20 rounded-full bg-black/30 backdrop-blur-md active:scale-95 transition-all text-white/80"
              aria-label="Next album"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Bottom Details Section */}
        <AnimatePresence initial={false} custom={direction} mode="wait">
          <motion.div
            key={activeAlbum.id}
            custom={direction}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex flex-col gap-4 mb-14"
          >
            <div>
              <p className="text-[10px] font-semibold tracking-[0.25em] text-white/60 uppercase mb-1">
                {activeAlbum.genre}
              </p>
              <h2 className="text-3xl font-bold text-white tracking-tight leading-tight mb-2">
                {activeAlbum.title}
              </h2>
            </div>

            <p className="text-xs text-white/80 leading-relaxed font-light line-clamp-4">
              {activeAlbum.description}
            </p>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onViewAlbum(activeAlbum.id);
              }}
              className="text-[10px] font-bold uppercase tracking-[0.2em] text-white border border-white/30 px-5 py-3 hover:bg-white hover:text-black transition-colors w-fit flex gap-4 items-center mt-1 bg-black/40 backdrop-blur-sm rounded-none"
            >
              Explore Story
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        </AnimatePresence>

        {/* Bottom Quick-Nav Indicator Bar */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-between items-center z-20 pt-2 border-t border-white/10">
          <div className="flex gap-2">
            {albums.map((album, idx) => (
              <button
                key={album.id}
                onClick={() => handleSelectIndex(idx)}
                className={`text-[10px] font-bold px-2 py-1 rounded transition-all ${
                  idx === currentIndex
                    ? 'bg-white text-black'
                    : 'text-white/40 hover:text-white/80 bg-white/5'
                }`}
              >
                {album.number}
              </button>
            ))}
          </div>

          <div className="text-[10px] font-bold tracking-widest text-white/60">
            {activeAlbum.number} <span className="opacity-40">/ 0{albums.length}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
