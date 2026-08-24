import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { useGallery } from '../hooks/useGallery';
import { motion, useScroll, useTransform } from 'framer-motion';
import SEO from '../components/common/SEO';
import { soundFx } from '../utils/audioEffects';

// Helper to strictly clamp word count
function limitWords(str, maxWords) {
  if (!str) return '';
  const words = str.trim().split(/\s+/);
  if (words.length <= maxWords) return str;
  return words.slice(0, maxWords).join(' ');
}

// Image entrance reveal (Appears first when scrolled into view)
function ImageReveal({ children, className = "" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.98 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Delayed Text Reveal (Fades in softly AFTER the image has been viewed)
function TextRevealDelayed({ children, className = "" }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.8, delay: 0.45, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Parallax scrolling blur background component
function ParallaxBackground({ src, alt }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"]
  });

  const y = useTransform(scrollYProgress, [0, 1], ["-20%", "20%"]);

  if (!src) return null;
  return (
    <div
      ref={ref}
      className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none opacity-[0.12] filter blur-3xl scale-125"
    >
      <motion.img
        src={src}
        alt={alt}
        style={{ y }}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

// Extract dynamic ambient palette from cover image
function useImageColors(imageUrl) {
  const [colors, setColors] = useState({
    primary: 'rgba(45, 55, 65, 0.4)',
    secondary: 'rgba(30, 40, 45, 0.35)',
    accent: 'rgba(50, 60, 55, 0.3)'
  });

  useEffect(() => {
    if (!imageUrl) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    let url = imageUrl;
    if (url.includes('firebasestorage.googleapis.com')) {
      url = `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&w=120&q=60`;
    }
    img.src = url;

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 40;
        canvas.height = 40;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 40, 40);
        const data = ctx.getImageData(0, 0, 40, 40).data;

        let rTop = 0, gTop = 0, bTop = 0, countTop = 0;
        let rMid = 0, gMid = 0, bMid = 0, countMid = 0;
        let rBot = 0, gBot = 0, bBot = 0, countBot = 0;

        for (let y = 0; y < 40; y++) {
          for (let x = 0; x < 40; x++) {
            const idx = (y * 40 + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];

            if (y < 14) {
              rTop += r; gTop += g; bTop += b; countTop++;
            } else if (y < 28) {
              rMid += r; gMid += g; bMid += b; countMid++;
            } else {
              rBot += r; gBot += g; bBot += b; countBot++;
            }
          }
        }

        const cTop = `rgb(${Math.round(rTop / countTop)}, ${Math.round(gTop / countTop)}, ${Math.round(bTop / countTop)})`;
        const cMid = `rgb(${Math.round(rMid / countMid)}, ${Math.round(gMid / countMid)}, ${Math.round(bMid / countMid)})`;
        const cBot = `rgb(${Math.round(rBot / countBot)}, ${Math.round(gBot / countBot)}, ${Math.round(bBot / countBot)})`;

        setColors({
          primary: cTop,
          secondary: cMid,
          accent: cBot
        });
      } catch (e) {
        // Fallback gracefully
      }
    };
  }, [imageUrl]);

  return colors;
}

// Sticky Portrait Section for handling vertical images with delayed small captions
function StickyPortraitSection({ photo, index, setLightboxIndex, setLightboxOpen, handleImageLoad }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"]
  });

  const imageScale = useTransform(scrollYProgress, [0, 0.5, 1], [0.9, 1, 0.9]);
  const imageOpacity = useTransform(scrollYProgress, [0, 0.15, 0.85, 1], [0, 1, 1, 0]);

  const number = String(index + 1).padStart(2, '0');
  const title = limitWords(photo.name, 5);
  const description = limitWords(photo.description, 30);

  return (
    <div ref={ref} className="relative w-full h-[140vh] flex flex-col md:flex-row my-20 overflow-hidden">
      <ParallaxBackground src={photo.url} alt={photo.name} />

      {/* Sticky Image Side */}
      <div className="w-full md:w-7/12 relative z-10 pointer-events-none">
        <div className="sticky top-0 h-screen flex items-center justify-center p-6 md:p-12 pointer-events-auto">
          <motion.div
            style={{ scale: imageScale, opacity: imageOpacity }}
            className="w-full h-[82vh] relative rounded-none overflow-hidden cursor-zoom-in flex items-center justify-center shadow-2xl bg-black"
            onClick={() => {
              setLightboxIndex(index + 1);
              setLightboxOpen(true);
            }}
          >
            {photo.url ? (
              <img
                src={photo.url}
                alt={photo.name}
                onLoad={(e) => handleImageLoad(photo.url, e.target.naturalWidth, e.target.naturalHeight)}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="w-full h-full bg-black" />
            )}
          </motion.div>
        </div>
      </div>

      {/* Text Side - Appears after looking at image */}
      <div className="w-full md:w-5/12 flex items-center justify-center px-6 md:px-12 pt-[45vh] pb-[45vh] z-20 pointer-events-none">
        <TextRevealDelayed className="relative pl-6 border-l border-white/15 max-w-sm pointer-events-auto">
          <span className="text-[10px] tracking-[0.25em] font-mono text-white/30 uppercase block mb-2">
            Photo {number}
          </span>
          <h3 className="text-lg md:text-xl font-medium tracking-wide text-white/90 mb-3 leading-snug">
            {title}
          </h3>
          <p className="text-xs md:text-sm text-white/50 leading-relaxed font-light">
            {description}
          </p>
        </TextRevealDelayed>
      </div>
    </div>
  );
}

// Hero Section with focus on main cover image and cinematic entrance animation
function HeroSection({ album, setLightboxIndex, setLightboxOpen, handleImageLoad, navigate }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"]
  });

  const opacity = useTransform(scrollYProgress, [0, 0.8, 1], [1, 0.3, 0]);
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);

  return (
    <div ref={ref} className="min-h-[100dvh] w-full relative flex flex-col justify-center items-center overflow-hidden pt-[calc(env(safe-area-inset-top)+5.5rem)] pb-20 md:pt-36 md:pb-16">

      {/* Full Screen Cover Image with cinematic settle */}
      <motion.div
        initial={{ scale: 1.08, opacity: 0.4 }}
        animate={{ scale: 1.0, opacity: 1 }}
        transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
        style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)' }}
        className="absolute inset-0 w-full h-full z-0 cursor-zoom-in bg-black"
        onClick={() => {
          setLightboxIndex(0);
          setLightboxOpen(true);
        }}
      >
        {(album.image || album.photos?.[0]?.url) ? (
          <img
            src={album.image || album.photos[0]?.url}
            alt={album.title}
            onLoad={(e) => handleImageLoad(album.image || album.photos[0]?.url, e.target.naturalWidth, e.target.naturalHeight)}
            className="w-full h-full object-cover grayscale-[0.15] hover:grayscale-0 transition-all duration-1000"
          />
        ) : (
          <div className="w-full h-full bg-black" />
        )}
        <div className="absolute inset-0 bg-black/45"></div>
      </motion.div>

      {/* Minimal Header Content with synchronized cinematic stagger */}
      <motion.div
        style={{ y: textY, opacity }}
        className="relative z-10 w-full px-6 md:px-12 lg:px-24 flex flex-col items-center text-center pointer-events-none"
      >
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.6 }}
          className="mb-3 text-white/50 text-xs tracking-[0.3em] font-mono uppercase flex items-center gap-3"
        >
          <span>{album.number}</span>
          <div className="w-6 h-[1px] bg-white/20"></div>
          <span>{album.year}</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ delay: 0.25, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="text-4xl sm:text-6xl md:text-7xl lg:text-[100px] font-light text-white tracking-tight leading-none mb-4 drop-shadow-2xl"
        >
          {album.title}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.6 }}
          className="text-[11px] text-white/50 uppercase tracking-[0.25em] mb-6 font-medium"
        >
          {album.genre}
        </motion.p>

        <motion.p
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45, duration: 0.6 }}
          className="text-xs md:text-sm text-white/60 font-light max-w-xl leading-relaxed drop-shadow-md"
        >
          {limitWords(album.description, 30)}
        </motion.p>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.6, duration: 0.8 }}
        style={{ opacity }}
        className="absolute bottom-6 md:bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 pointer-events-none"
      >
        <span className="text-[9px] tracking-[0.25em] uppercase text-white/30 font-mono">Scroll for Story</span>
        <div className="w-[1px] h-8 md:h-10 bg-gradient-to-b from-white/30 to-transparent"></div>
      </motion.div>

    </div>
  );
}

export default function AlbumStory() {
  const { albumId } = useParams();
  const navigate = useNavigate();
  const { albums, loading } = useGallery();

  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [aspectRatios, setAspectRatios] = useState({});

  const handleImageLoad = (url, width, height) => {
    setAspectRatios(prev => ({
      ...prev,
      [url]: width / height
    }));
  };

  const currentIdx = albums.findIndex(a => a.id === albumId);
  const album = currentIdx !== -1 ? albums[currentIdx] : albums[0];

  const allImages = album ? [
    { url: album.image, name: album.title, description: album.description },
    ...(album.photos || [])
  ] : [];

  useEffect(() => {
    if (!lightboxOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  useEffect(() => {
    if (lightboxOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [lightboxOpen]);

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-black text-white flex justify-center items-center">
        <div className="text-[10px] tracking-[0.4em] uppercase text-white/40 animate-pulse font-mono">
          Loading Visual Story
        </div>
      </div>
    );
  }

  if (!album) {
    return (
      <div className="w-full min-h-screen bg-[#050505] text-white flex flex-col justify-center items-center gap-6">
        <p className="text-xs tracking-widest text-white/40 uppercase">Story not found.</p>
        <button
          onClick={() => navigate('/portfolio')}
          className="border border-white/20 px-6 py-3 text-[10px] tracking-widest uppercase hover:bg-white hover:text-black transition-colors cursor-pointer"
        >
          Back to Archive
        </button>
      </div>
    );
  }

  const handlePrev = () => {
    if (currentIdx > 0) {
      const prevAlbum = albums[currentIdx - 1];
      navigate(`/portfolio/${prevAlbum.id}`);
    }
  };

  const handleNext = () => {
    if (currentIdx < albums.length - 1) {
      const nextAlbum = albums[currentIdx + 1];
      navigate(`/portfolio/${nextAlbum.id}`);
    }
  };

  // Broadcast fullscreen lightbox state to hide navigation and audio controls
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: lightboxOpen } }));
    return () => {
      window.dispatchEvent(new CustomEvent('lightbox-toggle', { detail: { open: false } }));
    };
  }, [lightboxOpen]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!lightboxOpen) return;
      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowRight') setLightboxIndex((prev) => (prev + 1) % allImages.length);
      if (e.key === 'ArrowLeft') setLightboxIndex((prev) => (prev - 1 + allImages.length) % allImages.length);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, allImages.length]);

  const coverUrl = album ? (album.coverImage || album.image || album.photos?.[0]?.url) : '';
  const dynamicColors = useImageColors(coverUrl);

  return (
    <div className="relative w-full min-h-screen bg-transparent text-white selection:bg-white selection:text-black">
      <SEO
        title={`${album.title} | Omkar Jois Wildlife Photography`}
        description={album.description || `Explore ${album.title} by wildlife photographer Omkar Jois.`}
        image={album.coverImage || album.image}
        path={`/portfolio/${album.id}`}
      />

      {/* 1. Fullscreen Ultra-Blurred Cover Photo Ambient Atmosphere */}
      {coverUrl && (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none opacity-[0.28] filter blur-[90px] scale-125 transform-gpu transition-opacity duration-1000">
          <img
            src={coverUrl}
            alt=""
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* 2. Dynamic Ambient Color Glow Auras matching cover tones */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden transition-all duration-1000">
        <div
          className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-[120vw] h-[75vh] rounded-full filter blur-[140px] opacity-35 transition-colors duration-1000"
          style={{ backgroundColor: dynamicColors.primary }}
        />
        <div
          className="absolute top-[35%] -left-[15%] w-[65vw] h-[65vh] rounded-full filter blur-[160px] opacity-25 transition-colors duration-1000"
          style={{ backgroundColor: dynamicColors.secondary }}
        />
        <div
          className="absolute bottom-[5%] -right-[15%] w-[65vw] h-[65vh] rounded-full filter blur-[160px] opacity-25 transition-colors duration-1000"
          style={{ backgroundColor: dynamicColors.accent }}
        />
      </div>

      {/* 3. Studio Vignette Overlay for rich contrast & readability */}
      <div className="fixed inset-0 pointer-events-none z-0 bg-gradient-to-b from-black/55 via-[#050505]/75 to-[#050505]/95" />
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_15%,_#050505_95%)] opacity-85 pointer-events-none z-0" />

      {/* 4. Background Architectural Grid Pattern */}
      <div className="fixed inset-0 pointer-events-none z-0 opacity-10">
        <div
          className="w-full h-full"
          style={{
            backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.05) 1px, transparent 1px),
                              linear-gradient(to bottom, rgba(255,255,255,0.05) 1px, transparent 1px)`,
            backgroundSize: '4rem 4rem'
          }}
        />
      </div>

      {/* Hero Section */}
      <HeroSection
        album={album}
        setLightboxIndex={setLightboxIndex}
        setLightboxOpen={setLightboxOpen}
        handleImageLoad={handleImageLoad}
        navigate={navigate}
      />

      {/* Main Image Story Flow */}
      <div className="px-4 sm:px-8 md:px-16 lg:px-24 py-16 bg-transparent relative z-10">
        <div className="flex flex-col gap-28 md:gap-40 pb-24 max-w-5xl mx-auto">
          {album.photos && album.photos.length > 0 ? (
            album.photos.map((photo, index) => {
              const number = String(index + 1).padStart(2, '0');
              const title = limitWords(photo.name, 5);
              const description = limitWords(photo.description, 30);

              return (
                <div key={photo.id || index} className="w-full flex flex-col items-center">
                  {/* Main Image Container with Overlay Caption */}
                  <ImageReveal className="w-full flex justify-center">
                    <div
                      onClick={() => {
                        setLightboxIndex(index + 1);
                        setLightboxOpen(true);
                      }}
                      className="group cursor-zoom-in relative rounded-none overflow-hidden shadow-2xl border border-white/10 bg-black/40 flex justify-center items-center max-w-full"
                    >
                      {photo.url ? (
                        <img
                          src={photo.url}
                          alt={title}
                          onLoad={(e) => handleImageLoad(photo.url, e.target.naturalWidth, e.target.naturalHeight)}
                          className="max-h-[80vh] md:max-h-[84vh] w-auto max-w-full object-contain rounded-none transition-transform duration-1000 ease-out group-hover:scale-[1.015]"
                        />
                      ) : (
                        <div className="w-full h-[60vh] bg-black" />
                      )}

                      {/* Text & Description Overlay ON the Image (Fades in softly AFTER image is viewed) */}
                      <TextRevealDelayed className="absolute inset-x-0 bottom-0 pt-20 pb-6 px-6 md:px-10 bg-gradient-to-t from-black/90 via-black/50 to-transparent pointer-events-none flex flex-col justify-end items-start text-left rounded-none">
                        <span className="text-[10px] tracking-[0.25em] font-mono text-white/50 uppercase block mb-1">
                          {number} // {String(album.photos.length).padStart(2, '0')}
                        </span>
                        <h3 className="text-base md:text-lg font-light tracking-wide text-white/95 mb-1 leading-snug">
                          {title}
                        </h3>
                        <p className="text-xs md:text-sm text-white/60 leading-relaxed font-light max-w-xl">
                          {description}
                        </p>
                      </TextRevealDelayed>
                    </div>
                  </ImageReveal>
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 border border-white/10 rounded-2xl bg-[#111111]/40">
              <p className="text-xs text-white/40 tracking-wider font-mono">No photos uploaded for this story yet.</p>
            </div>
          )}
        </div>
      </div>

      {/* Footer Navigation */}
      <div className="px-6 md:px-12 lg:px-24 py-10 border-t border-white/10 flex justify-between items-center text-[10px] tracking-[0.2em] uppercase font-mono relative z-10">
        <button
          onClick={() => navigate('/portfolio')}
          className="flex items-center gap-3 text-white/50 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Archive
        </button>
        <div className="flex gap-6 items-center">
          <button
            disabled={currentIdx === 0}
            onClick={handlePrev}
            className={`cursor-pointer transition-colors ${currentIdx === 0 ? 'text-white/20 cursor-not-allowed' : 'text-white/50 hover:text-white'}`}
          >
            Prev
          </button>
          <span className="text-white/20">/</span>
          <button
            disabled={currentIdx === albums.length - 1}
            onClick={handleNext}
            className={`cursor-pointer transition-colors ${currentIdx === albums.length - 1 ? 'text-white/20 cursor-not-allowed' : 'text-white/50 hover:text-white'}`}
          >
            Next
          </button>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal (Clean View - No Top Menu or Volume Button) */}
      {/* Fullscreen Lightbox Modal (Centered Image with Guaranteed Non-Overlapping Header) */}
      {lightboxOpen && allImages.length > 0 && (
        <div
          className="fixed inset-0 z-[100] bg-black/98 backdrop-blur-2xl flex flex-col justify-between select-none cursor-pointer animate-[fadeIn_0.2s_ease-out]"
          onClick={() => {
            soundFx.playClick();
            setLightboxOpen(false);
          }}
        >
          {/* Top Bar with Centered Title & Close Button */}
          <div className="w-full h-16 sm:h-20 px-6 sm:px-10 flex items-center justify-between relative z-20 flex-shrink-0">
            {/* Left balance spacer */}
            <div className="w-8 h-8 sm:w-9 sm:h-9 opacity-0 pointer-events-none" />

            {/* Centered Subtle Photo Title */}
            <span className="text-xs sm:text-sm font-light tracking-wide text-white/45 lowercase font-sans text-center truncate max-w-[60vw] pointer-events-auto">
              {limitWords(allImages[lightboxIndex]?.name, 5)}
            </span>

            {/* Minimalist Close Button (White bg, black X) */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                soundFx.playClick();
                setLightboxOpen(false);
              }}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-black flex items-center justify-center transition-all shadow-xl cursor-pointer hover:scale-110 border-none group pointer-events-auto"
              aria-label="Close photo view"
            >
              <X className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.5]" />
            </button>
          </div>

          {/* Image Container - Strictly bounded between header and footer spacers */}
          <div className="flex-1 w-full min-h-0 flex items-center justify-center p-2 sm:p-4 md:p-6 pointer-events-none">
            <div
              className="w-full h-full flex items-center justify-center overflow-hidden pointer-events-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {allImages[lightboxIndex]?.url ? (
                <img
                  src={allImages[lightboxIndex]?.url}
                  alt={allImages[lightboxIndex]?.name}
                  className="max-h-full max-w-full object-contain select-none rounded-none shadow-2xl"
                />
              ) : (
                <div className="w-full h-full bg-black" />
              )}
            </div>
          </div>

          {/* Bottom spacer with exact same height as Top Bar to guarantee perfect vertical center */}
          <div className="w-full h-16 sm:h-20 pointer-events-none flex-shrink-0" />
        </div>
      )}
    </div>
  );
}

