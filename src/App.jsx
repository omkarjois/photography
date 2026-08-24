import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Navbar from './components/layout/Navbar';
import ScrollToTop from './components/layout/ScrollToTop';
import BackgroundMusic from './components/common/BackgroundMusic';
import PageTransitionOverlay from './components/common/PageTransitionOverlay';
import { PageTransitionProvider, usePageTransition } from './context/PageTransitionContext';
import Home from './pages/Home';
import Videos from './pages/Videos';
import AboutContact from './pages/AboutContact';
import AlbumStory from './pages/AlbumStory';
import Login from './pages/Login';
import Dashboard from './pages/Admin/Dashboard';
import { soundFx } from './utils/audioEffects';

function AppLayout() {
  const location = useLocation();
  const { isContentHidden } = usePageTransition();
  const isFilmsPage = location.pathname === '/films' || location.pathname === '/videos';
  const isStoryPage = location.pathname.startsWith('/portfolio/');

  return (
    <div className={`fixed inset-0 w-full h-full h-[100dvh] font-sans selection:bg-white selection:text-black overflow-hidden select-none transition-colors duration-700 ${isFilmsPage ? 'bg-[#fbfbfb] text-black' : 'bg-black text-gray-100'}`}>
      {/* Global Multi-Stage Page Transition Overlay (Pulsing & Exploding Circles) */}
      <PageTransitionOverlay />

      {/* Synchronized Global Content Wrapper (Navbar, Page Content, Audio Button) */}
      <motion.div 
        animate={{
          opacity: isContentHidden ? 0 : 1,
        }}
        transition={{
          duration: isContentHidden ? 2.0 : 1.4,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={`relative z-20 w-full h-full h-[100dvh] flex flex-col justify-between ${isStoryPage ? 'overflow-y-auto' : 'overflow-hidden'}`}
      >
        <Navbar />
        <main className={`relative z-10 flex-1 w-full h-full ${isStoryPage ? 'overflow-y-auto' : 'overflow-hidden'}`}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/portfolio" element={<Home />} />
            <Route path="/portfolio/:albumId" element={<AlbumStory />} />
            <Route path="/films" element={<Videos />} />
            <Route path="/videos" element={<Videos />} />
            <Route path="/about" element={<AboutContact />} />
            <Route path="/contact" element={<AboutContact />} />
            <Route path="/login" element={<Login />} />
            <Route path="/upload" element={<Dashboard />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </main>
        
        {/* Global Persistent Ambient Background Music Controller */}
        <BackgroundMusic />
      </motion.div>
    </div>
  );
}

export default function App() {
  // Global tactile click feedback for any user interaction across the entire app
  useEffect(() => {
    const handleGlobalClick = (e) => {
      soundFx.playClick();
    };

    window.addEventListener('click', handleGlobalClick, { capture: true });
    return () => window.removeEventListener('click', handleGlobalClick, { capture: true });
  }, []);

  return (
    <Router>
      <PageTransitionProvider>
        <ScrollToTop />
        <AppLayout />
      </PageTransitionProvider>
    </Router>
  );
}
