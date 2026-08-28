import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';

export default function BackgroundMusic() {
  const location = useLocation();
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isSplashActive, setIsSplashActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (window.location.pathname !== '/') return false;
    return sessionStorage.getItem('has_entered_wildlens') !== 'true';
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPageTransitionActive, setIsPageTransitionActive] = useState(false);

  const isFilmsPage = false; // location.pathname === '/films' || location.pathname === '/videos';

  useEffect(() => {
    const handleLightboxToggle = (e) => {
      setIsLightboxOpen(!!e.detail?.open);
    };
    const handleSplashToggle = (e) => {
      setIsSplashActive(!!e.detail?.active);
    };
    const handleMenuToggle = (e) => {
      setIsMenuOpen(!!e.detail?.open);
    };
    const handleTransitionToggle = (e) => {
      setIsPageTransitionActive(!!e.detail?.active);
    };

    window.addEventListener('lightbox-toggle', handleLightboxToggle);
    window.addEventListener('splash-toggle', handleSplashToggle);
    window.addEventListener('menu-toggle', handleMenuToggle);
    window.addEventListener('page-transition-toggle', handleTransitionToggle);

    return () => {
      window.removeEventListener('lightbox-toggle', handleLightboxToggle);
      window.removeEventListener('splash-toggle', handleSplashToggle);
      window.removeEventListener('menu-toggle', handleMenuToggle);
      window.removeEventListener('page-transition-toggle', handleTransitionToggle);
    };
  }, []);

  useEffect(() => {
    // Create background audio instance
    const audio = new Audio('/audio/Website_audio.mp3');
    audio.loop = true;
    audio.volume = 0.35;
    audio.preload = 'auto';
    audioRef.current = audio;

    // Listen for custom trigger from splash screen or user action
    const handleSetMusic = (e) => {
      const shouldPlay = e.detail?.play;
      if (shouldPlay) {
        audio.play().then(() => {
          setIsPlaying(true);
          setIsMuted(false);
        }).catch((err) => {
          console.warn("Audio autoplay blocked:", err);
        });
      } else {
        audio.pause();
        setIsPlaying(false);
        setIsMuted(true);
      }
    };

    // Auto pause when video opens, and auto restart when video closes
    const handleVideoToggle = (e) => {
      const isVideoOpen = !!e.detail?.open;
      if (isVideoOpen) {
        audio.pause();
        setIsPlaying(false);
      } else {
        // Video closed -> restart background music automatically
        audio.play().then(() => {
          setIsPlaying(true);
          setIsMuted(false);
        }).catch((err) => {
          console.warn("Audio restart after video blocked:", err);
        });
      }
    };

    window.addEventListener('set-bg-music', handleSetMusic);
    window.addEventListener('video-toggle', handleVideoToggle);

    // If user has already entered the site during this session (e.g. page reloaded)
    const hasEntered = typeof window !== 'undefined' && sessionStorage.getItem('has_entered_wildlens') === 'true';
    if (hasEntered) {
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setIsMuted(false);
          })
          .catch(() => {
            // Browser autoplay blocked -> play on first user interaction anywhere
            const startOnInteraction = () => {
              audio.play().then(() => {
                setIsPlaying(true);
                setIsMuted(false);
              }).catch(() => {});
            };
            window.addEventListener('click', startOnInteraction, { once: true, capture: true });
            window.addEventListener('touchstart', startOnInteraction, { once: true, capture: true });
            window.addEventListener('keydown', startOnInteraction, { once: true, capture: true });
          });
      }
    }

    return () => {
      window.removeEventListener('set-bg-music', handleSetMusic);
      window.removeEventListener('video-toggle', handleVideoToggle);
      if (audio) {
        audio.pause();
        audio.src = '';
      }
    };
  }, []);

  const toggleAudio = (e) => {
    e.stopPropagation();
    soundFx.playClick();
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying && !isMuted) {
      audio.pause();
      setIsPlaying(false);
      setIsMuted(true);
    } else {
      audio.play().then(() => {
        setIsPlaying(true);
        setIsMuted(false);
      }).catch((err) => {
        console.warn("Audio playback error:", err);
      });
    }
  };

  if (isSplashActive || isLightboxOpen || isMenuOpen) return null;

  return (
    <div data-cursor="navbar" className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-50 pointer-events-auto">
      {/* Minimalist Audio Control Circle with Inverted Theme on Films */}
      <button
        data-cursor="navbar"
        onClick={toggleAudio}
        className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-105 cursor-pointer border-none select-none ${
          isFilmsPage
            ? 'bg-black text-white hover:bg-black/90'
            : 'bg-white text-black hover:bg-white/90'
        }`}
        aria-label={isPlaying && !isMuted ? "Mute Background Audio" : "Play Background Audio"}
        title={isPlaying && !isMuted ? "Mute Audio" : "Play Audio"}
      >
        <div className="flex items-center justify-center gap-[3px] h-[16px]">
          {[
            { id: 1, h: '10px' },
            { id: 2, h: '16px' },
            { id: 3, h: '12px' },
            { id: 4, h: '16px' },
            { id: 5, h: '10px' }
          ].map((bar, i) => (
            <motion.div
              key={bar.id}
              className={`w-[2.5px] rounded-full ${
                isFilmsPage ? 'bg-white' : 'bg-black'
              }`}
              initial={{ height: '4px' }}
              animate={
                isPlaying && !isMuted
                  ? { height: ['4px', bar.h, '6px', bar.h, '4px'] }
                  : { height: '4px' }
              }
              transition={
                isPlaying && !isMuted
                  ? {
                      duration: 1.2,
                      repeat: Infinity,
                      delay: i * 0.15,
                      ease: 'easeInOut',
                    }
                  : { duration: 0.3 }
              }
            />
          ))}
        </div>
      </button>
    </div>
  );
}
