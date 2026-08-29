import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGallery } from '../context/useGallery';
import SplashScreen from '../components/common/SplashScreen';
import SEO from '../components/common/SEO';
import SpiralShowcase from '../components/gallery/SpiralShowcase';

import { soundFx } from '../utils/audioEffects';

// Module-level cache to track splash screen completion during the session
let hasSeenSplashSession = false;

export default function Home() {
  const { albums, loading } = useGallery();
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window === 'undefined') return true;
    return !hasSeenSplashSession && sessionStorage.getItem('has_entered_wildlens') !== 'true';
  });
  const navigate = useNavigate();

  const handleSplashComplete = () => {
    hasSeenSplashSession = true;
    try {
      sessionStorage.setItem('has_entered_wildlens', 'true');
    } catch (e) {}
    setShowSplash(false);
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

      {/* Main 3D WebGL Portfolio Spiral Experience */}
      <SpiralShowcase albums={albumSource} onSelectAlbum={handleViewAlbum} />
    </div>
  );
}
