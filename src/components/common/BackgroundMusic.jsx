import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Volume2, VolumeX } from 'lucide-react';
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

  const isFilmsPage = location.pathname === '/films' || location.pathname === '/videos';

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

    window.addEventListener('lightbox-toggle', handleLightboxToggle);
    window.addEventListener('splash-toggle', handleSplashToggle);
    window.addEventListener('menu-toggle', handleMenuToggle);

    return () => {
      window.removeEventListener('lightbox-toggle', handleLightboxToggle);
      window.removeEventListener('splash-toggle', handleSplashToggle);
      window.removeEventListener('menu-toggle', handleMenuToggle);
    };
  }, []);

  useEffect(() => {
    // Create background audio instance
    const audio = new Audio('/Website_audio.mp3');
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
    <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-50 pointer-events-auto">
      {/* Minimalist Audio Control Circle with Inverted Theme on Films */}
      <button
        onClick={toggleAudio}
        className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-105 cursor-pointer border-none select-none ${
          isFilmsPage
            ? 'bg-black text-white hover:bg-black/90 shadow-[0_10px_30px_rgba(0,0,0,0.15)]'
            : 'bg-white text-black hover:bg-white/90 shadow-[0_10px_30px_rgba(0,0,0,0.85)]'
        }`}
        aria-label={isPlaying && !isMuted ? "Mute Background Audio" : "Play Background Audio"}
        title={isPlaying && !isMuted ? "Mute Audio" : "Play Audio"}
      >
        {isPlaying && !isMuted ? (
          <Volume2 className={`w-5 h-5 stroke-[2.2] ${isFilmsPage ? 'text-white' : 'text-black'}`} />
        ) : (
          <VolumeX className={`w-5 h-5 stroke-[2.2] ${isFilmsPage ? 'text-white' : 'text-black'}`} />
        )}
      </button>
    </div>
  );
}
