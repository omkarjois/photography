import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Navbar from './components/layout/Navbar';
import ScrollToTop from './components/layout/ScrollToTop';
import BackgroundMusic from './components/common/BackgroundMusic';
import TransitionLayout from './components/layout/TransitionLayout';
import MouseFollower from './components/common/MouseFollower';
import Home from './pages/Home';
import Videos from './pages/Videos';
import AboutContact from './pages/AboutContact';
import AlbumStory from './pages/AlbumStory';
import Login from './pages/Login';
import Dashboard from './pages/Admin/Dashboard';
import { soundFx } from './utils/audioEffects';

function AppLayout() {
  const location = useLocation();
  const isFilmsPage = false; // location.pathname === '/films' || location.pathname === '/videos';
  const isStoryPage = location.pathname.startsWith('/portfolio/');
  const [isTransitionActive, setIsTransitionActive] = React.useState(false);
  const prevPathRef = React.useRef(location.pathname);

  // Immediately fade out chrome (menu, navbar, audio) the instant route changes to a DIFFERENT route
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      setIsTransitionActive(true);
    }
  }, [location.pathname]);

  // Listen to transition completion event
  useEffect(() => {
    const handleTransitionToggle = (e) => {
      setIsTransitionActive(!!e.detail?.active);
    };
    window.addEventListener('page-transition-toggle', handleTransitionToggle);
    return () => window.removeEventListener('page-transition-toggle', handleTransitionToggle);
  }, []);

  return (
    <div className={`fixed inset-0 w-full h-full h-[100dvh] font-sans selection:bg-white selection:text-black overflow-hidden select-none bg-black text-gray-100`}>
      {/* Minimalist 8px White Circle Mouse Follower (200ms lag) */}
      <MouseFollower />

      {/* Synchronized Global Content Wrapper (Navbar, Page Content, Audio Button) */}
      <div className="relative z-20 w-full h-full h-[100dvh] flex flex-col justify-between overflow-hidden bg-transparent">

        <Navbar />


        <main className="relative z-10 flex-1 w-full max-w-[100vw] h-full overflow-hidden bg-transparent">
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<TransitionLayout><Home /></TransitionLayout>} />
              <Route path="/portfolio" element={<TransitionLayout><Home /></TransitionLayout>} />
              <Route path="/portfolio/:albumId" element={<TransitionLayout><AlbumStory /></TransitionLayout>} />
              <Route path="/films" element={<TransitionLayout><Videos /></TransitionLayout>} />
              <Route path="/videos" element={<TransitionLayout><Videos /></TransitionLayout>} />
              <Route path="/about" element={<TransitionLayout><AboutContact /></TransitionLayout>} />
              <Route path="/contact" element={<TransitionLayout><AboutContact /></TransitionLayout>} />
              <Route path="/login" element={<TransitionLayout><Login /></TransitionLayout>} />
              <Route path="/upload" element={<TransitionLayout><Dashboard /></TransitionLayout>} />
              <Route path="*" element={<TransitionLayout><Home /></TransitionLayout>} />
            </Routes>
          </AnimatePresence>
        </main>
        
        {/* Global Persistent Ambient Background Music Controller */}
        <motion.div
          animate={{
            opacity: isTransitionActive ? 0 : 1,
            y: isTransitionActive ? 6 : 0,
          }}
          transition={{
            duration: isTransitionActive ? 0.2 : 0.8,
            ease: [0.16, 1, 0.3, 1],
          }}
          className={isTransitionActive ? 'pointer-events-none' : 'pointer-events-auto'}
        >
          <BackgroundMusic />
        </motion.div>
      </div>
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
      <ScrollToTop />
      <AppLayout />
    </Router>
  );
}
