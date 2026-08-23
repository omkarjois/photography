import React, { useState, useEffect, useRef } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { soundFx } from '../../utils/audioEffects';

export default function BackgroundMusic() {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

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

    window.addEventListener('set-bg-music', handleSetMusic);

    return () => {
      window.removeEventListener('set-bg-music', handleSetMusic);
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

  return (
    <div className="fixed bottom-6 right-6 md:bottom-8 md:right-8 z-50 pointer-events-auto">
      {/* Minimalist White Background Circle with Black Volume Icon */}
      <button
        onClick={toggleAudio}
        onMouseEnter={() => soundFx.playHover()}
        className="w-11 h-11 md:w-12 md:h-12 rounded-full bg-white text-black hover:bg-white/90 shadow-[0_10px_30px_rgba(0,0,0,0.85)] flex items-center justify-center transition-all duration-300 hover:scale-105 cursor-pointer border-none select-none"
        aria-label={isPlaying && !isMuted ? "Mute Background Audio" : "Play Background Audio"}
        title={isPlaying && !isMuted ? "Mute Audio" : "Play Audio"}
      >
        {isPlaying && !isMuted ? (
          <Volume2 className="w-5 h-5 text-black stroke-[2.2]" />
        ) : (
          <VolumeX className="w-5 h-5 text-black stroke-[2.2]" />
        )}
      </button>
    </div>
  );
}
