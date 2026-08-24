import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { useGallery } from '../hooks/useGallery';
import SEO from '../components/common/SEO';

export default function Portfolio() {
  const { albums, loading } = useGallery();
  const navigate = useNavigate();

  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef(null);
  const touchEndX = useRef(null);
  const wheelCooldown = useRef(false);

  const totalAlbums = albums.length;

  const getCircularIndex = (index) => {
    if (totalAlbums === 0) return 0;
    return (index % totalAlbums + totalAlbums) % totalAlbums;
  };

  const handleNext = () => {
    if (totalAlbums === 0) return;
    setActiveIndex((prev) => getCircularIndex(prev + 1));
  };

  const handlePrev = () => {
    if (totalAlbums === 0) return;
    setActiveIndex((prev) => getCircularIndex(prev - 1));
  };

  // Keyboard Navigation (Arrow Left & Right)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [totalAlbums]);

  // Mouse Wheel / Trackpad Scroll Handler for Desktop Carousel
  const handleWheel = (e) => {
    if (wheelCooldown.current || totalAlbums === 0) return;
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) > 10) {
      wheelCooldown.current = true;
      if (delta > 0) {
        handleNext();
      } else {
        handlePrev();
      }
      setTimeout(() => {
        wheelCooldown.current = false;
      }, 260);
    }
  };

  // Touch Swipe Handlers for Desktop/Tablet stage
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchMove = (e) => {
    touchEndX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > 40) handleNext();
    else if (distance < -40) handlePrev();
    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Shortest circular offset distance (-N/2 to +N/2)
  const getCircularOffset = (idx, active, total) => {
    if (total === 0) return 0;
    let diff = (idx - active) % total;
    if (diff < -total / 2) diff += total;
    if (diff > total / 2) diff -= total;
    return diff;
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-[#050505] text-white flex justify-center items-center">
        <div className="text-[10px] tracking-[0.4em] uppercase text-white/40 animate-pulse font-mono">
          Loading Catalogue
        </div>
      </div>
    );
  }

  if (!albums || albums.length === 0) {
    return (
      <div className="w-full min-h-screen bg-[#050505] text-white flex justify-center items-center">
        <p className="text-xs text-white/40 tracking-widest uppercase font-mono">No albums available</p>
      </div>
    );
  }

  const activeAlbum = albums[getCircularIndex(activeIndex)];

  return (
    <div
      className="w-full min-h-screen bg-[#050505] text-white pt-[calc(env(safe-area-inset-top)+5.5rem)] pb-12 px-4 md:px-8 animate-[fadeIn_0.8s_ease-out] overflow-x-hidden overflow-y-auto flex flex-col justify-start md:justify-center relative"
      onWheel={handleWheel}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <SEO 
        title="Portfolio Catalogue | Omkar Jois Photography" 
        description="Explore fine art wildlife and landscape photography collections in an interactive story catalogue." 
        path="/portfolio" 
      />

      {/* Ambient Glow in Background matching current active album */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0 overflow-hidden">
        {activeAlbum?.image && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120vw] h-[120vh]">
            <img
              key={activeAlbum.id}
              src={activeAlbum.image}
              alt=""
              className="w-full h-full object-cover opacity-20 filter blur-[120px] transition-all duration-1000 scale-110"
            />
          </div>
        )}
        <div className="absolute inset-0 bg-[#050505]/85"></div>
      </div>

      {/* 1. Header Section */}
      <div className="relative z-10 flex flex-col items-center text-center mb-6 md:mb-8">
        <h1 className="text-3xl sm:text-5xl md:text-6xl font-light text-white tracking-tight mb-2">
          Stories in Motion.
        </h1>

        <p className="text-xs md:text-sm text-white/50 max-w-lg font-light leading-relaxed">
          <span className="hidden md:inline">Scroll horizontally or click arrow controls to step through story cards.</span>
          <span className="inline md:hidden">Explore fine art wildlife and landscape story collections below.</span>
        </p>
      </div>

      {/* 2. Mobile Mode: Vertical Stack Layout (Visible on screens < md) */}
      <div className="flex md:hidden flex-col gap-6 w-full max-w-lg mx-auto pb-12 relative z-10">
        {albums.map((album) => (
          <div
            key={album.id}
            onClick={() => navigate(`/portfolio/${album.id}`)}
            className="w-full bg-[#111111]/90 backdrop-blur-2xl border border-white/15 p-4 rounded-[24px] shadow-xl cursor-pointer group active:scale-[0.98] transition-transform"
          >
            {/* Cover Image */}
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl mb-4 border border-white/10 bg-black">
              {album.image ? (
                <img
                  src={album.image}
                  alt={album.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-black" />
              )}
              <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md border border-white/15 px-2.5 py-0.5 rounded-full text-[9px] font-mono tracking-widest text-white/90">
                {album.number} // 0{totalAlbums}
              </div>
              <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md border border-white/15 px-2.5 py-0.5 rounded-full text-[9px] font-mono tracking-widest text-white/70">
                {album.year}
              </div>
            </div>

            {/* Meta */}
            <div className="px-1 pb-1">
              <div className="flex justify-between items-start mb-1">
                <div>
                  <span className="text-[9px] font-mono tracking-[0.2em] text-white/50 uppercase block mb-0.5">
                    {album.genre}
                  </span>
                  <h2 className="text-2xl font-light text-white tracking-tight">
                    {album.title}
                  </h2>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/portfolio/${album.id}`);
                  }}
                  className="border border-white/20 bg-white/10 text-white px-3.5 py-1.5 rounded-full text-[9px] font-mono tracking-widest uppercase flex items-center gap-1.5 cursor-pointer mt-1"
                >
                  <span>View</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              <p className="text-xs text-white/60 font-light line-clamp-2 leading-relaxed mt-1">
                {album.description}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* 3. Desktop / Tablet Mode: 3D Animated Circular Stage (Visible on screens >= md) */}
      <div className="hidden md:flex relative z-10 w-full max-w-[1600px] mx-auto items-center justify-center min-h-[55vh] md:min-h-[62vh]">

        {/* Circular Left Arrow Button */}
        <button
          onClick={handlePrev}
          className="absolute left-2 sm:left-4 md:left-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 md:w-14 md:h-14 rounded-full border border-white/20 bg-black/70 backdrop-blur-xl flex items-center justify-center text-white/80 hover:text-black hover:bg-white transition-all duration-300 cursor-pointer shadow-2xl active:scale-95 group"
          aria-label="Previous story"
        >
          <ChevronLeft className="w-5 h-5 md:w-6 md:h-6 group-hover:-translate-x-0.5 transition-transform" />
        </button>

        {/* Circular Right Arrow Button */}
        <button
          onClick={handleNext}
          className="absolute right-2 sm:right-4 md:right-8 top-1/2 -translate-y-1/2 z-40 w-11 h-11 md:w-14 md:h-14 rounded-full border border-white/20 bg-black/70 backdrop-blur-xl flex items-center justify-center text-white/80 hover:text-black hover:bg-white transition-all duration-300 cursor-pointer shadow-2xl active:scale-95 group"
          aria-label="Next story"
        >
          <ChevronRight className="w-5 h-5 md:w-6 md:h-6 group-hover:translate-x-0.5 transition-transform" />
        </button>

        {/* Animated Card Container */}
        <div className="w-full flex items-center justify-center relative overflow-visible h-[480px] sm:h-[520px] md:h-[560px]">
          {albums.map((album, idx) => {
            const offset = getCircularOffset(idx, activeIndex, totalAlbums);
            const isCenter = offset === 0;

            // X translation percents per slot position
            let xPos = "0%";
            let scaleVal = 1;
            let opacityVal = 1;
            let zVal = 30;

            if (offset === 0) {
              xPos = "0%";
              scaleVal = 1;
              opacityVal = 1;
              zVal = 30;
            } else if (offset === -1) {
              xPos = "-52%";
              scaleVal = 0.88;
              opacityVal = 0.82;
              zVal = 20;
            } else if (offset === 1) {
              xPos = "52%";
              scaleVal = 0.88;
              opacityVal = 0.82;
              zVal = 20;
            } else if (offset === -2) {
              xPos = "-100%";
              scaleVal = 0.74;
              opacityVal = 0.45;
              zVal = 10;
            } else if (offset === 2) {
              xPos = "100%";
              scaleVal = 0.74;
              opacityVal = 0.45;
              zVal = 10;
            } else {
              xPos = offset < 0 ? "-160%" : "160%";
              scaleVal = 0.5;
              opacityVal = 0;
              zVal = 0;
            }

            return (
              <motion.div
                key={album.id}
                initial={false}
                animate={{
                  x: xPos,
                  scale: scaleVal,
                  opacity: opacityVal,
                  zIndex: zVal
                }}
                transition={{
                  type: "spring",
                  stiffness: 280,
                  damping: 28,
                  mass: 0.9
                }}
                onClick={() => {
                  if (isCenter) {
                    navigate(`/portfolio/${album.id}`);
                  } else {
                    setActiveIndex(idx);
                  }
                }}
                className="absolute w-full max-w-[92vw] sm:max-w-[78vw] md:max-w-[620px] lg:max-w-[700px] xl:max-w-[760px] bg-[#111111]/90 backdrop-blur-2xl border border-white/20 p-4 sm:p-6 rounded-[28px] md:rounded-[36px] shadow-[0_30px_70px_rgba(0,0,0,0.9)] cursor-pointer group transition-border duration-300 hover:border-white/40"
              >
                {/* Horizontal Cover Image Container - Full Color */}
                <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden rounded-2xl md:rounded-3xl mb-4 sm:mb-5 border border-white/10 bg-black">
                  {album.image ? (
                    <img
                      src={album.image}
                      alt={album.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full bg-black" />
                  )}

                  {/* Top Badge Overlay */}
                  <div className="absolute top-4 left-4 sm:top-5 sm:left-5 bg-black/60 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-[10px] font-mono tracking-widest text-white/90">
                    {album.number} // 0{totalAlbums}
                  </div>

                  <div className="absolute top-4 right-4 sm:top-5 sm:right-5 bg-black/60 backdrop-blur-md border border-white/15 px-3 py-1 rounded-full text-[10px] font-mono tracking-widest text-white/70">
                    {album.year}
                  </div>

                  {/* View Story Hover Overlay */}
                  <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                    <div className="border border-white/80 bg-white/10 backdrop-blur-md px-6 py-3 rounded-full text-xs font-mono tracking-[0.2em] text-white uppercase flex items-center gap-2 group-hover:scale-105 transition-transform">
                      <span>Explore Story</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Card Bottom Meta */}
                <div className="px-2 pb-1">
                  <div className="flex justify-between items-start mb-1">
                    <div>
                      <span className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase block mb-1">
                        {album.genre}
                      </span>
                      <h2 className="text-2xl sm:text-3xl md:text-4xl font-light text-white tracking-tight group-hover:text-white/90 transition-colors">
                        {album.title}
                      </h2>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isCenter) {
                          navigate(`/portfolio/${album.id}`);
                        } else {
                          setActiveIndex(idx);
                        }
                      }}
                      className="border border-white/20 bg-white/5 hover:bg-white hover:text-black text-white px-4 py-2 rounded-full text-[10px] font-mono tracking-widest uppercase transition-all duration-300 flex items-center gap-2 cursor-pointer mt-1"
                    >
                      <span>{isCenter ? 'View' : 'Select'}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-white/60 font-light line-clamp-2 leading-relaxed mt-2">
                    {album.description}
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
