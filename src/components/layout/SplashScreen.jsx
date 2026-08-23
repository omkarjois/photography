import React, { useState, useEffect, useRef } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';

export default function SplashScreen({ onComplete }) {
  const subtitleText = "wildlife · nature";

  const [displayedSubtitle, setDisplayedSubtitle] = useState("");
  const [isTypingDone, setIsTypingDone] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  // Mouse tracking for subtle 3D parallax tilt
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springConfig = { stiffness: 180, damping: 20 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);
  const rotateX = useTransform(smoothY, [-300, 300], [8, -8]);
  const rotateY = useTransform(smoothX, [-300, 300], [-8, 8]);

  const handleMouseMove = (e) => {
    const { innerWidth, innerHeight } = window;
    mouseX.set(e.clientX - innerWidth / 2);
    mouseY.set(e.clientY - innerHeight / 2);
  };

  // Typewriter effect for subtitle with realistic cadence
  useEffect(() => {
    let index = 0;
    const startDelay = setTimeout(() => {
      const interval = setInterval(() => {
        if (index < subtitleText.length) {
          setDisplayedSubtitle(subtitleText.slice(0, index + 1));
          index++;
        } else {
          clearInterval(interval);
          setIsTypingDone(true);
        }
      }, 70);

      return () => clearInterval(interval);
    }, 400);

    return () => clearTimeout(startDelay);
  }, []);

  const handleEnter = () => {
    soundFx.playClick();
    window.dispatchEvent(new CustomEvent('set-bg-music', { detail: { play: true } }));
    setIsExiting(true);
    setTimeout(() => {
      if (onComplete) onComplete();
    }, 650);
  };

  return (
    <motion.div
      key="splash-screen-container"
      onMouseMove={handleMouseMove}
      initial={{ opacity: 1 }}
      animate={isExiting ? { 
        opacity: 0, 
        scale: 1.05, 
        filter: 'blur(12px)',
        transition: { duration: 0.65, ease: [0.16, 1, 0.3, 1] } 
      } : { 
        opacity: 1, 
        scale: 1,
        filter: 'blur(0px)' 
      }}
      className="fixed inset-0 z-[100] bg-[#050505] flex flex-col items-center justify-center text-white pointer-events-auto select-none overflow-hidden px-6 [perspective:1200px]"
    >
      {/* Deep Dark Ambient Background Grid */}
      <div className="absolute inset-0 bg-grid-system pointer-events-none opacity-35" />

      {/* Floating Ambient Atmosphere Luminous Particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {[...Array(16)].map((_, i) => (
          <motion.div
            key={i}
            initial={{
              x: `${(i * 19) % 100}vw`,
              y: `${(i * 29) % 100}vh`,
              opacity: 0.1 + (i % 5) * 0.05,
              scale: 0.6 + (i % 3) * 0.4
            }}
            animate={{
              y: [`${(i * 29) % 100}vh`, `${((i * 29 + 40) % 100)}vh`],
              opacity: [0.1, 0.4, 0.1]
            }}
            transition={{
              duration: 12 + (i % 8) * 3,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
            className="absolute w-1.5 h-1.5 rounded-full bg-white/20 blur-[1px]"
          />
        ))}
      </div>

      {/* Center 3D Interactive Container */}
      <motion.div
        style={{
          rotateX,
          rotateY,
          transformStyle: 'preserve-3d',
        }}
        className="relative z-10 flex flex-col items-center text-center max-w-xl"
      >
        {/* Animated Lens Aperture Reveal for the Logo */}
        <motion.div
          initial={{ opacity: 0, scale: 0.82, filter: 'blur(16px)' }}
          animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex items-center justify-center mb-6"
        >
          {/* Ambient Breathing Backlight Aura */}
          <div className="absolute inset-0 w-44 h-44 sm:w-56 sm:h-56 rounded-full bg-white/[0.04] blur-3xl pointer-events-none animate-pulse" />

          {/* Logo with Natural Subtle Floating Animation */}
          <motion.div
            animate={{
              y: [-4, 4, -4],
            }}
            transition={{
              duration: 4.5,
              repeat: Infinity,
              ease: 'easeInOut'
            }}
            className="w-44 h-44 sm:w-52 sm:h-52 relative flex items-center justify-center"
          >
            <img
              src="/logo.png"
              alt="Omkar Jois Logo"
              className="w-full h-full object-contain mix-blend-screen select-none pointer-events-none drop-shadow-[0_10px_40px_rgba(255,255,255,0.12)]"
            />
          </motion.div>
        </motion.div>

        {/* Typewriting Subtitle: "wildlife · nature" */}
        <div className="min-h-[2.5rem] sm:min-h-[3rem] flex items-center justify-center mb-8">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-white lowercase leading-tight flex items-center"
          >
            {displayedSubtitle}
            {!isTypingDone && (
              <span className="inline-block w-0.5 h-6 sm:h-8 bg-white ml-1.5 animate-pulse align-middle" />
            )}
          </motion.p>
        </div>

        {/* Interactive Entrance Button with Soft Ambient Pulsing Ring */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.95 }}
          animate={isTypingDone ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 16, scale: 0.95 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="relative flex flex-col items-center"
        >
          {/* Subtle Ambient Pulsing Halo */}
          <div className="absolute inset-0 rounded-full bg-white/20 blur-md animate-ping opacity-25 pointer-events-none" />

          <button
            onClick={handleEnter}
            onMouseEnter={() => soundFx.playHover()}
            className="relative z-10 px-8 py-3 rounded-full bg-white text-black hover:bg-white/90 shadow-[0_15px_40px_rgba(0,0,0,0.9),0_0_20px_rgba(255,255,255,0.2)] text-xs sm:text-sm font-semibold tracking-tight lowercase transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer border-none"
          >
            enter with sound
          </button>
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
