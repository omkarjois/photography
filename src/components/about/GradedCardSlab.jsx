import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import profileImg from '../../assets/Omkar.jpg';
import { soundFx } from '../../utils/audioEffects';

export default function GradedCardSlab() {
  const cardRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  // Mouse coordinate motion values for 3D perspective tilt
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Spring physics for butter-smooth tilt response
  const springConfig = { stiffness: 240, damping: 22, mass: 0.7 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [-250, 250], [12, -12]);
  const rotateY = useTransform(smoothX, [-250, 250], [-12, 12]);

  // Foil sheen position
  const [sheenPos, setSheenPos] = useState({ x: 50, y: 50 });

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;

    const xFromCenter = e.clientX - (rect.left + width / 2);
    const yFromCenter = e.clientY - (rect.top + height / 2);

    mouseX.set(xFromCenter);
    mouseY.set(yFromCenter);

    const xPercent = ((e.clientX - rect.left) / width) * 100;
    const yPercent = ((e.clientY - rect.top) / height) * 100;
    setSheenPos({ x: xPercent, y: yPercent });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
    soundFx.playHover();
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    mouseX.set(0);
    mouseY.set(0);
    setSheenPos({ x: 50, y: 50 });
  };

  return (
    <div className="w-full flex items-center justify-center py-6 select-none [perspective:1400px]">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        animate={{
          scale: isHovered ? 1.025 : 1.0,
        }}
        transition={{ duration: 0.3 }}
        className="relative w-[340px] sm:w-[440px] md:w-[500px] lg:w-[540px] aspect-[1/1.62] rounded-[2.8rem] bg-[#0c0d10]/95 p-4 sm:p-5 md:p-6 shadow-[0_35px_100px_rgba(0,0,0,0.98),0_0_80px_rgba(255,255,255,0.09)] border-[5px] border-white/20 cursor-grab active:cursor-grabbing backdrop-blur-2xl flex flex-col justify-between overflow-hidden"
      >
        {/* Holographic Lucite Casing Bevel & Chromatic Edge Sheen */}
        <div 
          className="absolute inset-0 rounded-[2.6rem] pointer-events-none transition-opacity duration-300 z-30"
          style={{
            background: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0.06) 45%, transparent 70%)`,
            boxShadow: 'inset 0 0 25px rgba(255,255,255,0.22), inset 0 2px 6px rgba(255,255,255,0.5)',
            opacity: isHovered ? 1 : 0.65,
          }}
        />

        {/* Rainbow Refractor Foil Glint Overlay */}
        <div 
          className="absolute inset-0 rounded-[2.6rem] pointer-events-none opacity-35 mix-blend-color-dodge transition-all duration-300 z-20"
          style={{
            background: `linear-gradient(${sheenPos.x * 2.5}deg, transparent 20%, rgba(255,0,128,0.45) 35%, rgba(0,255,255,0.55) 50%, rgba(255,255,0,0.45) 65%, transparent 80%)`,
          }}
        />

        {/* TOP COMPARTMENT: Graded Label Header */}
        <div className="relative z-10 w-full bg-[#121318] border border-white/15 rounded-2xl md:rounded-3xl p-3 sm:p-4 flex items-center justify-between shadow-inner">
          {/* QR Code Badge */}
          <div className="w-12 h-12 sm:w-16 sm:h-16 bg-white p-1.5 rounded-xl flex items-center justify-center shrink-0 shadow-md">
            <svg viewBox="0 0 24 24" className="w-full h-full text-black fill-current">
              <path d="M2 2h8v8H2V2zm2 2v4h4V4H4zm10-2h8v8h-8V2zm2 2v4h4V4h-4zM2 14h8v8H2v-8zm2 2v4h4v-4H4zm14 2h2v2h-2v-2zm-4-4h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v2h-2v-2zm0 4h2v2h-2v-2zm-4 0h2v2h-2v-2zm4 2h2v2h-2v-2zm-2 0h2v2h-2v-2z" />
            </svg>
          </div>

          {/* Graded Details Typography */}
          <div className="flex-1 px-3 sm:px-5 text-left">
            <div className="flex items-center justify-between">
              <span className="text-[9px] sm:text-[11px] font-mono tracking-widest text-white/90 uppercase font-semibold">
                2024 - 26 EXPEDITIONS
              </span>
            </div>
            <p className="text-[8px] sm:text-[9.5px] font-mono text-white/50 uppercase tracking-wider">
              WILDLIFE ARCHIVE
            </p>
            <p className="text-[11px] sm:text-[13px] font-mono text-white font-bold tracking-tight mt-0.5">
              #01 Omkar Jois
            </p>

            {/* Micro Stats Grid */}
            <div className="grid grid-cols-3 gap-2 mt-1.5 pt-1.5 border-t border-white/10 text-[7.5px] sm:text-[9.5px] font-mono text-white/60 uppercase">
              <div>DAYS: <span className="text-white font-bold">140+</span></div>
              <div>ELEV: <span className="text-white font-bold">4600M</span></div>
              <div>GRADE: <span className="text-white font-bold">GEM 10</span></div>
            </div>
          </div>

          {/* Score Badge */}
          <div className="w-12 h-14 sm:w-16 sm:h-18 bg-white/5 border border-white/15 rounded-xl flex flex-col items-center justify-center shrink-0">
            <span className="text-[8px] sm:text-[9px] font-mono text-white/40 leading-none">GRADE</span>
            <span className="text-2xl sm:text-3xl font-black text-white leading-none font-mono tracking-tighter mt-0.5">
              10
            </span>
          </div>
        </div>

        {/* BOTTOM COMPARTMENT: Chrome Refractor Hologram Card Frame */}
        <div className="relative z-10 w-full flex-1 mt-3 sm:mt-4 rounded-2xl md:rounded-3xl overflow-hidden p-2 sm:p-2.5 md:p-3 bg-gradient-to-br from-cyan-400/40 via-purple-500/30 to-pink-500/40 border border-white/30 shadow-2xl flex flex-col justify-between">
          
          {/* Inner Foil Texture Sparkle */}
          <div 
            className="absolute inset-0 opacity-45 mix-blend-overlay pointer-events-none"
            style={{
              backgroundImage: `radial-gradient(circle at ${sheenPos.x}% ${sheenPos.y}%, rgba(255,255,255,0.85) 0%, transparent 60%)`,
            }}
          />

          {/* Card Inner White Bezel */}
          <div className="relative w-full h-full rounded-xl md:rounded-2xl overflow-hidden border-2 sm:border-[3px] border-white bg-[#050608] flex flex-col justify-between shadow-inner">
            
            {/* Background Portrait Image */}
            <div className="absolute inset-0 z-0">
              <img
                src={profileImg}
                alt="Omkar Jois"
                className="w-full h-full object-cover object-top opacity-90 contrast-125 saturate-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/40" />
              <div className="absolute inset-0 bg-gradient-to-r from-blue-950/40 via-transparent to-purple-950/40 mix-blend-color" />
            </div>

            {/* Stylized Bold Graphic Background Lettering */}
            <div className="relative z-10 pt-5 px-5 pointer-events-none">
              <h2 className="text-5xl sm:text-6xl md:text-7xl font-black tracking-tighter text-white/90 drop-shadow-[0_4px_20px_rgba(0,0,0,0.9)] font-sans uppercase">
                OMKAR
              </h2>
            </div>

            {/* Center Area: Handwritten Style Signature Overlay */}
            <div className="relative z-10 flex-1 flex items-center justify-center pointer-events-none px-6">
              <svg viewBox="0 0 200 70" className="w-56 sm:w-72 md:w-80 text-white drop-shadow-[0_3px_12px_rgba(0,0,0,0.95)] opacity-95 stroke-white fill-none stroke-2">
                <path d="M 20 45 Q 35 15 50 40 T 70 30 Q 85 10 100 45 T 130 35 Q 160 20 185 45" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M 40 55 Q 80 58 160 52" strokeLinecap="round" />
              </svg>
            </div>

            {/* Bottom Card Footer Badge */}
            <div className="relative z-10 m-2.5 sm:m-3 p-2.5 sm:p-3.5 rounded-xl bg-white/95 backdrop-blur-md text-black flex items-center justify-between gap-3 shadow-2xl">
              {/* OJ Monogram Pill */}
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-black text-white font-mono font-bold text-xs sm:text-sm flex items-center justify-center shrink-0">
                OJ
              </div>

              {/* Bio Narrative Mini */}
              <div className="flex-1 text-left">
                <div className="text-[9px] sm:text-[11px] font-bold tracking-tight uppercase leading-tight text-black">
                  Omkar Jois
                </div>
                <p className="text-[7.5px] sm:text-[9px] font-sans text-black/75 leading-snug line-clamp-2">
                  Wildlife photographer & documentary filmmaker capturing high-altitude habitats, big cats, and raw natural ecosystems.
                </p>
              </div>

              {/* Number Stamp */}
              <div className="text-2xl sm:text-3xl font-black font-mono tracking-tighter text-black/90 pl-1">
                01
              </div>
            </div>

          </div>
        </div>
      </motion.div>
    </div>
  );
}
