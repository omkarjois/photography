import React, { useRef, useState, useEffect } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { MousePointerClick, RotateCcw } from 'lucide-react';
import profileImg from '../../assets/Omkar.jpg';
import { soundFx } from '../../utils/audioEffects';

/**
 * 3D Interactive Slab Card Wrapper with local center-axis tilt physics
 */
function SlabCard({ children, isRevealed, revealedX, zIndex, onClick, isFront = false }) {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);
  const [sheenPos, setSheenPos] = useState({ x: 50, y: 50 });

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { stiffness: 280, damping: 22, mass: 0.6 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  // Smooth rotation on its own center axis
  const rotateX = useTransform(smoothY, [-180, 180], [14, -14]);
  const rotateY = useTransform(smoothX, [-180, 180], [-14, 14]);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const xFromCenter = e.clientX - (rect.left + rect.width / 2);
    const yFromCenter = e.clientY - (rect.top + rect.height / 2);

    mouseX.set(xFromCenter);
    mouseY.set(yFromCenter);

    const xPercent = ((e.clientX - rect.left) / rect.width) * 100;
    const yPercent = ((e.clientY - rect.top) / rect.height) * 100;
    setSheenPos({ x: xPercent, y: yPercent });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    mouseX.set(0);
    mouseY.set(0);
    setSheenPos({ x: 50, y: 50 });
  };

  return (
    <motion.div
      ref={cardRef}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX,
        rotateY,
        transformStyle: 'preserve-3d',
      }}
      animate={{
        x: isRevealed ? revealedX : 0,
        scale: isRevealed ? 0.96 : isHovered ? 1.03 : 1.0,
        opacity: (!isRevealed && !isFront) ? 0 : 1,
        pointerEvents: (!isRevealed && !isFront) ? 'none' : 'auto',
        zIndex,
      }}
      transition={{
        type: 'spring',
        stiffness: 240,
        damping: 24,
        mass: 0.7,
      }}
      className="absolute inset-0 w-full h-full rounded-[2.2rem] bg-[#0c0d10]/95 p-3.5 shadow-[0_30px_90px_rgba(0,0,0,0.98),0_0_70px_rgba(255,255,255,0.12)] border-[3px] border-white/30 cursor-pointer backdrop-blur-2xl flex flex-col justify-between overflow-hidden group/card hover:border-white/50 transition-colors"
    >
      {typeof children === 'function' ? children({ sheenPos, isHovered }) : children}
    </motion.div>
  );
}

export default function GradedCardSlab() {
  const [isRevealed, setIsRevealed] = useState(false);
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  // Track responsive screen size
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleToggle = () => {
    soundFx.playClick();
    setIsRevealed((prev) => !prev);
  };

  return (
    <div className="relative w-full max-w-6xl mx-auto flex flex-col items-center justify-center select-none touch-none [perspective:1800px]">
      {/* ---------------------------------------------------- */}
      {/* 1. MOBILE MODE: Single Card that Flips 180° In Place */}
      {/* ---------------------------------------------------- */}
      {isMobile ? (
        <div className="relative flex flex-col items-center justify-center py-4">
          <motion.div
            onClick={handleToggle}
            animate={{
              rotateY: isRevealed ? 180 : 0,
              scale: isRevealed ? 0.98 : 1,
            }}
            transition={{
              type: 'spring',
              stiffness: 260,
              damping: 26,
              mass: 0.8,
            }}
            style={{
              transformStyle: 'preserve-3d',
            }}
            className="relative w-[280px] sm:w-[320px] aspect-[1/1.62] cursor-pointer"
          >
            {/* Front Face */}
            <div
              style={{ backfaceVisibility: 'hidden' }}
              className="absolute inset-0 w-full h-full rounded-[2rem] bg-[#0c0d10]/95 p-3 shadow-[0_25px_80px_rgba(0,0,0,0.98),0_0_70px_rgba(255,255,255,0.12)] border-[3px] border-white/30 backdrop-blur-2xl flex flex-col justify-between overflow-hidden"
            >
              <FrontCardContent sheenPos={{ x: 50, y: 50 }} isHovered={false} isRevealed={isRevealed} isMobile={true} />
            </div>

            {/* Back Face (Rotated 180deg) */}
            <div
              style={{
                backfaceVisibility: 'hidden',
                transform: 'rotateY(180deg)',
              }}
              className="absolute inset-0 w-full h-full rounded-[2rem] bg-[#0c0d10]/95 p-3 shadow-[0_25px_80px_rgba(0,0,0,0.98),0_0_70px_rgba(255,255,255,0.12)] border-[3px] border-white/30 backdrop-blur-2xl flex flex-col justify-between overflow-hidden"
            >
              <BackCardContent sheenPos={{ x: 50, y: 50 }} isHovered={false} isMobile={true} />
            </div>
          </motion.div>

          {/* Mobile Flip Hint / Reset Button */}
          <button
            onClick={handleToggle}
            className="mt-5 px-4 py-2 rounded-full bg-white/10 active:bg-white/20 border border-white/20 text-white text-xs font-mono flex items-center gap-2 cursor-pointer backdrop-blur-md shadow-lg transition-all"
          >
            <RotateCcw className={`w-3.5 h-3.5 transition-transform duration-500 ${isRevealed ? 'rotate-180' : ''}`} />
            <span>{isRevealed ? 'Tap to view photo' : 'Tap to read bio'}</span>
          </button>
        </div>
      ) : (
        /* ----------------------------------------------------------------- */
        /* 2. DESKTOP / TABLET MODE: Exact Center & Clean Spacing            */
        /* ----------------------------------------------------------------- */
        <div className="relative w-full flex items-center justify-center min-h-[580px] md:min-h-[640px]">
          {/* Symmetrical Center Anchor Stage */}
          <div className="relative w-[300px] md:w-[330px] lg:w-[340px] aspect-[1/1.62] flex items-center justify-center [perspective:1800px]">
            {/* FRONT CARD */}
            <SlabCard
              isRevealed={isRevealed}
              revealedX={-188}
              zIndex={isRevealed ? 20 : 30}
              onClick={handleToggle}
              isFront={true}
            >
              {({ sheenPos, isHovered }) => (
                <FrontCardContent
                  sheenPos={sheenPos}
                  isHovered={isHovered}
                  isRevealed={isRevealed}
                  isMobile={false}
                />
              )}
            </SlabCard>

            {/* BACK CARD */}
            <SlabCard
              isRevealed={isRevealed}
              revealedX={188}
              zIndex={20}
              onClick={handleToggle}
              isFront={false}
            >
              {({ sheenPos, isHovered }) => (
                <BackCardContent
                  sheenPos={sheenPos}
                  isHovered={isHovered}
                  isMobile={false}
                />
              )}
            </SlabCard>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Front Card Face Content (Minimalist Portrait Photo, Sleek Header & Signature)
 */
function FrontCardContent({ sheenPos, isHovered, isRevealed, isMobile }) {
  return (
    <>
      {/* Holographic Lucite Casing Bevel & Chromatic Edge Sheen */}
      <div
        className="absolute inset-0 rounded-[1.9rem] pointer-events-none transition-opacity duration-300 z-30"
        style={{
          background: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.04) 45%, transparent 70%)`,
          boxShadow: 'inset 0 0 20px rgba(255,255,255,0.15), inset 0 2px 5px rgba(255,255,255,0.3)',
          opacity: isHovered ? 1 : 0.6,
        }}
      />

      {/* Rainbow Refractor Foil Glint Overlay */}
      <div
        className="absolute inset-0 rounded-[1.9rem] pointer-events-none opacity-25 mix-blend-color-dodge transition-all duration-300 z-20"
        style={{
          background: `linear-gradient(${sheenPos.x * 2.5}deg, transparent 20%, rgba(255,0,128,0.35) 35%, rgba(0,255,255,0.45) 50%, rgba(255,255,0,0.35) 65%, transparent 80%)`,
        }}
      />

      {/* TOP COMPARTMENT: Minimalist Graded Header */}
      <div className="relative z-10 w-full bg-[#121318] border border-white/10 rounded-xl sm:rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-inner">
        <div>
          <span className="text-[9px] sm:text-[10px] font-mono tracking-widest text-white/90 uppercase font-semibold block">
            OMKAR JOIS
          </span>
          <span className="text-[7.5px] sm:text-[8px] font-mono text-white/50 uppercase tracking-wider block">
            WILDLIFE ARCHIVE
          </span>
        </div>

        <div className="px-2.5 py-1 rounded-md bg-white/5 border border-white/15">
          <span className="text-[9px] sm:text-[10px] font-mono text-white font-bold tracking-wider">
            NO. 01
          </span>
        </div>
      </div>

      {/* BOTTOM COMPARTMENT: Chrome Refractor Hologram Card Frame */}
      <div className="relative z-10 w-full flex-1 mt-2.5 rounded-xl sm:rounded-2xl overflow-hidden p-1.5 sm:p-2 bg-gradient-to-br from-cyan-400/25 via-purple-500/20 to-pink-500/25 border border-white/20 shadow-2xl flex flex-col justify-between">
        {/* Inner Foil Texture Sparkle */}
        <div
          className="absolute inset-0 opacity-35 mix-blend-overlay pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(255,255,255,0.75) 0%, transparent 60%)`,
          }}
        />

        {/* Card Inner Bezel */}
        <div className="relative w-full h-full rounded-lg sm:rounded-xl overflow-hidden border-[1.5px] border-white/70 bg-[#050608] flex flex-col justify-between shadow-inner">
          {/* Background Portrait Image */}
          <div className="absolute inset-0 z-0 bg-black">
            <img
              src={profileImg}
              alt="Omkar Jois"
              className="w-full h-full object-cover object-top opacity-95 contrast-115 saturate-95"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
          </div>

          {/* Minimalist Top Watermark */}
          <div className="relative z-10 pt-3 px-3.5 pointer-events-none">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tighter text-white/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.8)] font-sans uppercase">
              OMKAR
            </h2>
          </div>

          {/* Center Area: Handwritten Style Signature Overlay */}
          <div className="relative z-10 flex-1 flex items-center justify-center pointer-events-none px-4">
            <svg viewBox="0 0 200 70" className="w-36 sm:w-44 text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] opacity-90 stroke-white fill-none stroke-2">
              <path d="M 20 45 Q 35 15 50 40 T 70 30 Q 85 10 100 45 T 130 35 Q 160 20 185 45" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M 40 55 Q 80 58 160 52" strokeLinecap="round" />
            </svg>
          </div>

          {/* CENTERED CLICK / TAP SUGGESTION ICON (Shown when not revealed) */}
          <AnimatePresence>
            {!isRevealed && (
              <motion.div
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.3 }}
                className="absolute inset-0 z-30 flex flex-col items-center justify-center pointer-events-none pb-4"
              >
                <div className="relative flex items-center justify-center">
                  <motion.div
                    animate={{
                      scale: [1, 1.8, 2.4],
                      opacity: [0.8, 0.3, 0],
                    }}
                    transition={{
                      duration: 2.0,
                      repeat: Infinity,
                      ease: 'easeOut',
                    }}
                    className="absolute w-12 h-12 rounded-full border border-white/70"
                  />
                  <motion.div
                    animate={{
                      scale: isHovered ? 1.15 : [1, 0.92, 1],
                    }}
                    transition={{
                      scale: isHovered ? { duration: 0.2 } : { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
                    }}
                    className="relative z-10 w-12 h-12 rounded-full bg-black/75 backdrop-blur-xl border border-white flex items-center justify-center shadow-[0_0_25px_rgba(255,255,255,0.5)]"
                  >
                    <MousePointerClick className="w-5 h-5 text-white stroke-[2.2]" />
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Clean Minimalist Bottom Bar */}
          <div className="relative z-10 p-3 flex items-center justify-between text-white/90">
            <span className="text-[9px] sm:text-[10px] font-mono tracking-wider font-semibold">
              Wildlife Filmmaker and Photographer
            </span>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Back Card Face Content (Minimalist Narrative Bio & Field Stats)
 */
function BackCardContent({ sheenPos, isHovered, isMobile }) {
  return (
    <>
      {/* Holographic Lucite Casing Bevel & Chromatic Edge Sheen */}
      <div
        className="absolute inset-0 rounded-[1.9rem] pointer-events-none transition-opacity duration-300 z-30"
        style={{
          background: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(255,255,255,0.25) 0%, rgba(255,255,255,0.04) 45%, transparent 70%)`,
          boxShadow: 'inset 0 0 20px rgba(255,255,255,0.15), inset 0 2px 5px rgba(255,255,255,0.3)',
          opacity: isHovered ? 1 : 0.6,
        }}
      />

      {/* Rainbow Refractor Foil Glint Overlay */}
      <div
        className="absolute inset-0 rounded-[1.9rem] pointer-events-none opacity-20 mix-blend-color-dodge transition-all duration-300 z-20"
        style={{
          background: `linear-gradient(${180 - sheenPos.x * 2.5}deg, transparent 20%, rgba(0,255,255,0.35) 35%, rgba(255,0,128,0.45) 50%, rgba(255,255,0,0.35) 65%, transparent 80%)`,
        }}
      />

      {/* TOP COMPARTMENT: Minimalist Authentication Header */}
      <div className="relative z-10 w-full bg-[#121318] border border-white/10 rounded-xl sm:rounded-2xl px-4 py-2.5 flex items-center justify-between shadow-inner">
        <div>
          <span className="text-[9px] sm:text-[10px] font-mono tracking-widest text-white/90 uppercase font-semibold block">
            ABOUT
          </span>
        </div>

        <div className="px-2.5 py-1 rounded-md bg-white/5 border border-white/15">
          <span className="text-[9px] sm:text-[10px] font-mono text-white font-bold tracking-wider">
            BIO
          </span>
        </div>
      </div>

      {/* BOTTOM COMPARTMENT: Chrome Refractor Back Card Frame containing Narrative Description */}
      <div className="relative z-10 w-full flex-1 mt-2.5 rounded-xl sm:rounded-2xl overflow-hidden p-1.5 sm:p-2 bg-gradient-to-br from-purple-500/20 via-cyan-400/20 to-emerald-500/20 border border-white/20 shadow-2xl flex flex-col justify-between">
        {/* Inner Foil Sparkle */}
        <div
          className="absolute inset-0 opacity-30 mix-blend-overlay pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at ${100 - sheenPos.x}% ${100 - sheenPos.y}%, rgba(255,255,255,0.65) 0%, transparent 60%)`,
          }}
        />

        {/* Card Inner Bezel */}
        <div className="relative w-full h-full rounded-lg sm:rounded-xl overflow-hidden border-[1.5px] border-white/70 bg-[#08090d] flex flex-col justify-between p-4 sm:p-5 text-left shadow-inner">
          
          {/* Header Title & Subtitle */}
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
              Omkar Jois
            </h2>
            <p className="text-[9px] sm:text-[10px] font-mono text-white/60 uppercase tracking-wider mt-0.5">
              Wildlife & Nature Photographer
            </p>
          </div>

          {/* Quote Block */}
          <div className="border-l-2 border-white/40 pl-3 py-1 my-1">
            <p className="text-xs sm:text-[13px] font-normal italic text-white/95 leading-relaxed">
              "I am not great with words. That's why I take photos."
            </p>
          </div>

          {/* Narrative Description */}
          <div className="space-y-2 text-[11px] sm:text-xs font-light text-white/80 leading-relaxed">
            <p>
              For over a decade, I have been traversing remote frontiers, high-altitude Himalayan ranges, and dense rainforests documenting the raw, unfiltered essence of the natural world.
            </p>
            <p className="text-white/65">
              My work is about capturing fleeting interactions, dramatic natural light, and the silent spirit of the wild.
            </p>
          </div>

          {/* Career Stats Grid */}
          <div className="grid grid-cols-3 gap-2 py-2.5 px-3 border-t border-b border-white/10 bg-white/[0.02] rounded-lg">
            <div className="text-center">
              <span className="text-sm sm:text-base font-bold font-mono text-white block">10+</span>
              <span className="text-[7.5px] font-mono text-white/50 uppercase">Years</span>
            </div>
            <div className="text-center">
              <span className="text-sm sm:text-base font-bold font-mono text-white block">15</span>
              <span className="text-[7.5px] font-mono text-white/50 uppercase">Countries</span>
            </div>
            <div className="text-center">
              <span className="text-sm sm:text-base font-bold font-mono text-white block">4600M</span>
              <span className="text-[7.5px] font-mono text-white/50 uppercase">Elevation</span>
            </div>
          </div>

          {/* Footer Card Verification Stamp */}
          <div className="flex items-center justify-between text-[8px] sm:text-[9px] font-mono text-white/40 pt-1">
            <span>FINE ART ARCHIVE</span>
            <span className="text-white/60">EDITION 01/01</span>
          </div>

        </div>
      </div>
    </>
  );
}


