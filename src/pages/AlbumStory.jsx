import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { useGallery } from '../hooks/useGallery';
import { motion, useScroll, useTransform } from 'framer-motion';
import SEO from '../components/common/SEO';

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
            className="w-full h-[82vh] relative rounded-none overflow-hidden cursor-zoom-in flex items-center justify-center shadow-2xl"
            onClick={() => {
              setLightboxIndex(index + 1);
              setLightboxOpen(true);
            }}
          >
            <img
              src={photo.url}
              alt={photo.name}
              onLoad={(e) => handleImageLoad(photo.url, e.target.naturalWidth, e.target.naturalHeight)}
              className="w-full h-full object-contain"
            />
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

// Hero Section with focus on main cover image
function HeroSection({ album, setLightboxIndex, setLightboxOpen, handleImageLoad }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end start"]
  });

  const opacity = useTransform(scrollYProgress, [0, 0.8, 1], [1, 0.3, 0]);
  const textY = useTransform(scrollYProgress, [0, 1], ["0%", "40%"]);

  return (
    <div ref={ref} className="min-h-[100dvh] w-full relative flex flex-col justify-center items-center overflow-hidden pt-[calc(env(safe-area-inset-top)+5.5rem)] pb-20 md:pt-36 md:pb-16">

      {/* Full Screen Cover Image */}
      <div
        style={{ WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)', maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)' }}
        className="absolute inset-0 w-full h-full z-0 cursor-zoom-in"
        onClick={() => {
          setLightboxIndex(0);
          setLightboxOpen(true);
        }}
      >
        <img
          src={album.image || album.photos[0]?.url}
          alt={album.title}
          onLoad={(e) => handleImageLoad(album.image || album.photos[0]?.url, e.target.naturalWidth, e.target.naturalHeight)}
          className="w-full h-full object-cover grayscale-[0.15] hover:grayscale-0 transition-all duration-1000"
        />
        <div className="absolute inset-0 bg-black/45"></div>
      </div>

      {/* Minimal Header Content */}
      <motion.div
        style={{ y: textY, opacity }}
        className="relative z-10 w-full px-6 md:px-12 lg:px-24 flex flex-col items-center text-center pointer-events-none"
      >
        <div className="mb-3 text-white/50 text-xs tracking-[0.3em] font-mono uppercase flex items-center gap-3">
          <span>{album.number}</span>
          <div className="w-6 h-[1px] bg-white/20"></div>
          <span>{album.year}</span>
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-[100px] font-light text-white tracking-tight leading-none mb-4 drop-shadow-2xl">
          {album.title}
        </h1>

        <p className="text-[11px] text-white/50 uppercase tracking-[0.25em] mb-6 font-medium">
          {album.genre}
        </p>

        <p className="text-xs md:text-sm text-white/60 font-light max-w-xl leading-relaxed drop-shadow-md">
          {limitWords(album.description, 30)}
        </p>
      </motion.div>

      {/* Scroll indicator */}
      <motion.div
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

  return (
    <div className="w-full min-h-screen bg-transparent text-white animate-[fadeIn_1s_ease-out] overflow-x-hidden relative">
      <SEO 
        title={`${album.title} - ${album.genre}`} 
        description={album.description} 
        image={album.image} 
        path={`/portfolio/${album.id}`} 
      />

      {/* Ambient Soft Dynamic Background */}
      <div className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-transparent overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140vw] h-[140vh]">
          <img
            src={album?.image || album?.photos?.[0]?.url}
            alt="ambient base"
            className="w-full h-full object-cover opacity-25 filter blur-[100px] saturate-[1.8] animate-[spin_120s_linear_infinite]"
          />
        </div>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_transparent_10%,_#050505_95%)] opacity-95"></div>
      </div>

      {/* Hero Section */}
      <HeroSection
        album={album}
        setLightboxIndex={setLightboxIndex}
        setLightboxOpen={setLightboxOpen}
        handleImageLoad={handleImageLoad}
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
                      <img
                        src={photo.url}
                        alt={title}
                        onLoad={(e) => handleImageLoad(photo.url, e.target.naturalWidth, e.target.naturalHeight)}
                        className="max-h-[80vh] md:max-h-[84vh] w-auto max-w-full object-contain rounded-none transition-transform duration-1000 ease-out group-hover:scale-[1.015]"
                      />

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

      {/* Lightbox Modal */}
      {lightboxOpen && allImages.length > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-6 animate-[fadeIn_0.2s_ease-out] select-none"
          onClick={() => setLightboxOpen(false)}
        >
          {/* Header */}
          <div className="w-full relative flex justify-center items-center text-white/40 py-1">
            <span className="text-[11px] uppercase tracking-[0.2em] font-light text-white/60 text-center truncate max-w-[70vw]">
              {limitWords(allImages[lightboxIndex]?.name, 5)}
            </span>
            <button
              onClick={() => setLightboxOpen(false)}
              className="absolute right-0 p-2 text-white/70 hover:text-white transition-colors cursor-pointer flex-shrink-0"
              aria-label="Close photo view"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Image Area */}
          <div className="flex-1 flex items-center justify-center relative w-full my-4">
            <div
              className="max-h-[85vh] max-w-[90vw] md:max-h-[85vh] md:max-w-[85vw] flex items-center justify-center overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <img
                src={allImages[lightboxIndex]?.url}
                alt={allImages[lightboxIndex]?.name}
                className="max-h-[85vh] max-w-[90vw] md:max-h-[85vh] md:max-w-[85vw] object-contain select-none rounded-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

