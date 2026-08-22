import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useGallery } from '../hooks/useGallery';
import AlbumPanel from '../components/gallery/AlbumPanel';
import MobileAlbumShowcase from '../components/gallery/MobileAlbumShowcase';
import SplashScreen from '../components/layout/SplashScreen';

export default function Home() {
  const { albums, loading, error } = useGallery();
  const displayAlbums = useMemo(() => albums.slice(0, 4), [albums]);
  const [activeId, setActiveId] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const navigate = useNavigate();

  // Image preloader & splash transition timer
  useEffect(() => {
    if (loading || displayAlbums.length === 0) return;

    // Preload home album images in background
    displayAlbums.forEach((album) => {
      if (album.image) {
        const img = new Image();
        img.src = album.image;
      }
    });

    // Smooth transition from splash to home page
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 1800);

    return () => clearTimeout(timer);
  }, [loading, displayAlbums]);

  const handleViewAlbum = (id) => {
    navigate(`/portfolio/${id}`);
  };

  if (loading) {
    return <SplashScreen />;
  }

  if (error) {
    return (
      <div className="w-full h-screen bg-black flex flex-col justify-center items-center px-6 text-center">
        <div className="text-sm font-bold text-red-500 tracking-wider mb-2">
          ERROR LOADING ARCHIVES
        </div>
        <div className="text-xs text-white/60 max-w-md leading-relaxed mb-6">
          {error}
        </div>
        <button 
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs tracking-widest uppercase transition-all duration-300 rounded cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (displayAlbums.length === 0) {
    return (
      <div className="w-full h-screen bg-black flex flex-col justify-center items-center px-6 text-center">
        <div className="text-sm font-bold text-white/80 tracking-wider mb-2">
          NO ARCHIVES FOUND
        </div>
        <div className="text-xs text-white/50 max-w-md leading-relaxed mb-6">
          The database is connected but contains no collections. Go to the dashboard to seed default data or create a new album.
        </div>
        <button 
          onClick={() => navigate('/login')}
          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-xs tracking-widest uppercase transition-all duration-300 rounded cursor-pointer"
        >
          Go to Admin Dashboard
        </button>
      </div>
    );
  }

  const currentActiveId = activeId && displayAlbums.some(a => a.id === activeId)
    ? activeId
    : displayAlbums[0].id;
  const activeIndex = displayAlbums.findIndex(a => a.id === currentActiveId);

  return (
    <>
      {/* Brand Splash Screen Fade Transition */}
      <AnimatePresence>
        {showSplash && <SplashScreen />}
      </AnimatePresence>

      {/* Mobile View: Dedicated Full-Screen Touch Showcase */}
      <div className="block md:hidden w-full h-screen">
        <MobileAlbumShowcase
          albums={displayAlbums}
          onViewAlbum={handleViewAlbum}
        />
      </div>

      {/* Desktop View: Interactive 4-Column Expanding Accordion */}
      <main className="hidden md:flex w-full h-screen flex-row animate-[fadeIn_1s_ease-out]">
        {displayAlbums.map((album) => (
          <AlbumPanel
            key={album.id}
            album={album}
            isActive={currentActiveId === album.id}
            onClick={() => setActiveId(album.id)}
            onViewAlbum={() => handleViewAlbum(album.id)}
          />
        ))}
        {/* Global Desktop Pagination/Indicator (Bottom Left) */}
        <div className="absolute bottom-6 left-14 z-40 text-xs font-bold tracking-widest mix-blend-difference text-white pointer-events-none">
          {activeIndex + 1 > 0 
            ? `0${activeIndex + 1}`
            : '00'
          }
          <span className="opacity-40"> / 0{displayAlbums.length}</span>
        </div>
      </main>
    </>
  );
}

