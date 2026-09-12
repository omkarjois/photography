import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useGallery } from '../context/useGallery';
import SplashScreen from '../components/common/SplashScreen';
import SEO from '../components/common/SEO';
import SpiralShowcase from '../components/gallery/SpiralShowcase';
import ExpeditionGlobeView from '../components/gallery/ExpeditionGlobeView';
import WordRotate from '../components/ui/word-rotate';
import { soundFx } from '../utils/audioEffects';

// Module-level cache to track splash screen completion during the session
let hasSeenSplashSession = false;

export default function Home() {
  const { albums, loading } = useGallery();
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !hasSeenSplashSession && sessionStorage.getItem('has_entered_wildlens') !== 'true';
  });
  const [activeMode, setActiveMode] = useState('spiral'); // 'spiral' (default) | 'map'
  const [isSpiralHovered, setIsSpiralHovered] = useState(false);
  const [isMapHovered, setIsMapHovered] = useState(false);
  const navigate = useNavigate();

  const handleSplashComplete = () => {
    hasSeenSplashSession = true;
    try {
      sessionStorage.setItem('has_entered_wildlens', 'true');
    } catch (e) {}
    setShowSplash(false);
  };

  const handleModeChange = (newMode) => {
    if (newMode === activeMode) return;
    soundFx.playClick();
    setActiveMode(newMode);
  };

  const handleViewAlbum = (albumOrId) => {
    soundFx.playReverseFlyThrough();
    const rawId = typeof albumOrId === 'object' ? (albumOrId?.originalId || albumOrId?.id) : albumOrId;
    const cleanId = rawId ? String(rawId).split('-inst-')[0].split('-loop-')[0].split('-dup-')[0] : '';
    if (cleanId) {
      navigate(`/portfolio/${cleanId}`);
    }
  };

  const albumSource = (albums && albums.length > 0) ? albums : [];

  return (
    <div className="w-full h-screen bg-transparent text-white selection:bg-white selection:text-black overflow-hidden relative">
      <SEO 
        title="Omkar Jois | Wildlife & Landscape Photography" 
        description="Fine art wildlife and high-altitude landscape photography by Omkar Jois." 
        path="/" 
      />

      <AnimatePresence>
        {showSplash && (
          <SplashScreen 
            key="splash" 
            onComplete={handleSplashComplete} 
          />
        )}
      </AnimatePresence>

      {/* Top Mode Switcher (Spiral vs Map) */}
      {!showSplash && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="fixed top-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] left-1/2 -translate-x-1/2 z-40 flex items-center pointer-events-auto select-none"
        >
          <div
            data-cursor="navbar"
            className="h-10 bg-black/60 backdrop-blur-xl border border-white/15 p-1 rounded-full flex items-center shadow-[0_4px_25px_rgba(0,0,0,0.6)]"
          >
            {/* Spiral Button */}
            <button
              type="button"
              data-cursor="navbar"
              onClick={() => handleModeChange('spiral')}
              onMouseEnter={() => {
                setIsSpiralHovered(true);
                soundFx.playHover();
              }}
              onMouseLeave={() => {
                setIsSpiralHovered(false);
              }}
              className={`group/btn relative h-full px-4 sm:px-5 rounded-full text-sm font-semibold tracking-tight lowercase flex items-center justify-center gap-1.5 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer border-none ${
                activeMode === 'spiral' ? 'text-black' : 'text-white/60 hover:text-white'
              }`}
              aria-label="Switch to Spiral Mode"
            >
              {activeMode === 'spiral' && (
                <motion.div
                  layoutId="activeModeIndicator"
                  className="absolute inset-0 bg-white rounded-full shadow-md z-0"
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                />
              )}
              <WordRotate
                as="span"
                words={['spiral']}
                isTriggered={isSpiralHovered}
                wrapperClassName="relative z-10"
                className={`text-sm font-semibold tracking-tight lowercase leading-none ${
                  activeMode === 'spiral' ? 'text-black' : 'text-white/70 group-hover/btn:text-white'
                }`}
              />
              {activeMode === 'spiral' && (
                <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-black block transition-transform duration-300 group-hover/btn:scale-140 group-hover/btn:translate-x-0.5" />
              )}
            </button>

            {/* Globe Button */}
            <button
              type="button"
              data-cursor="navbar"
              onClick={() => handleModeChange('map')}
              onMouseEnter={() => {
                setIsMapHovered(true);
                soundFx.playHover();
              }}
              onMouseLeave={() => {
                setIsMapHovered(false);
              }}
              className={`group/btn relative h-full px-4 sm:px-5 rounded-full text-sm font-semibold tracking-tight lowercase flex items-center justify-center gap-1.5 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer border-none ${
                activeMode === 'map' ? 'text-black' : 'text-white/60 hover:text-white'
              }`}
              aria-label="Switch to Globe Mode"
            >
              {activeMode === 'map' && (
                <motion.div
                  layoutId="activeModeIndicator"
                  className="absolute inset-0 bg-white rounded-full shadow-md z-0"
                  transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                />
              )}
              <WordRotate
                as="span"
                words={['globe']}
                isTriggered={isMapHovered}
                wrapperClassName="relative z-10"
                className={`text-sm font-semibold tracking-tight lowercase leading-none ${
                  activeMode === 'map' ? 'text-black' : 'text-white/70 group-hover/btn:text-white'
                }`}
              />
              {activeMode === 'map' && (
                <span className="relative z-10 w-1.5 h-1.5 rounded-full bg-black block transition-transform duration-300 group-hover/btn:scale-140 group-hover/btn:translate-x-0.5" />
              )}
            </button>
          </div>
        </motion.div>
      )}

      {/* Main Experience: Spiral (default) or Globe Map */}
      {activeMode === 'spiral' ? (
        <SpiralShowcase albums={albumSource} onSelectAlbum={handleViewAlbum} />
      ) : (
        <ExpeditionGlobeView albums={albumSource} onSelectAlbum={handleViewAlbum} />
      )}
    </div>
  );
}

