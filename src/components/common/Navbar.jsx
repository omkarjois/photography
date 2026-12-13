import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { soundFx } from '../../utils/audioEffects';
import WordRotate from '../ui/word-rotate';

// Clean inline SVGs for social action buttons
const InstagramIcon = () => (
  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
  </svg>
);

const XTwitterIcon = () => (
  <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const YoutubeIcon = () => (
  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

const WhatsAppIcon = () => (
  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
  </svg>
);

export default function Navbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isLogoHovered, setIsLogoHovered] = useState(false);
  const [isMenuBtnHovered, setIsMenuBtnHovered] = useState(false);
  const [isSplashActive, setIsSplashActive] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (window.location.pathname !== '/') return false;
    return sessionStorage.getItem('has_entered_wildlens') !== 'true';
  });

  const [isPageTransitionActive, setIsPageTransitionActive] = useState(false);


  useEffect(() => {
    if (location.pathname !== '/') {
      setIsSplashActive(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleLightboxToggle = (e) => {
      setIsLightboxOpen(!!e.detail?.open);
    };
    const handleSplashToggle = (e) => {
      setIsSplashActive(!!e.detail?.active);
    };
    const handleTransitionToggle = (e) => {
      setIsPageTransitionActive(!!e.detail?.active);
    };

    window.addEventListener('lightbox-toggle', handleLightboxToggle);
    window.addEventListener('splash-toggle', handleSplashToggle);
    window.addEventListener('page-transition-toggle', handleTransitionToggle);

    return () => {
      window.removeEventListener('lightbox-toggle', handleLightboxToggle);
      window.removeEventListener('splash-toggle', handleSplashToggle);
      window.removeEventListener('page-transition-toggle', handleTransitionToggle);
    };
  }, []);

  // Broadcast menu open state so background audio controls hide during open menu
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('menu-toggle', { detail: { open: isMenuOpen } }));
    return () => {
      window.dispatchEvent(new CustomEvent('menu-toggle', { detail: { open: false } }));
    };
  }, [isMenuOpen]);

  const menuItems = [
    { label: 'works', path: '/' },
    { label: 'films', path: '/films' },
    { label: 'about', path: '/about' },
  ];

  const handleNavigate = (path) => {
    soundFx.playClick();
    const isCurrent = location.pathname === path ||
      (path === '/' && (location.pathname === '/portfolio' || location.pathname === '/')) ||
      ((path === '/films' || path === '/videos') && (location.pathname === '/films' || location.pathname === '/videos')) ||
      ((path === '/about' || path === '/contact') && (location.pathname === '/about' || location.pathname === '/contact'));

    if (isCurrent) {
      setIsMenuOpen(false);
      return;
    }

    // Play forward swoosh immediately on the click as reverse fly-through begins
    soundFx.playReverseFlyThrough();
    setIsMenuOpen(false);
    setIsPageTransitionActive(true);
    window.dispatchEvent(new CustomEvent('page-transition-toggle', { detail: { active: true } }));
    navigate(path);
  };

  const getPageIndicator = () => {
    const p = location.pathname;
    if (p === '/' || p === '/portfolio') return 'portfolio •';
    if (p.startsWith('/portfolio/')) return 'story •';
    if (p === '/films' || p === '/videos') return 'films •';
    if (p === '/about' || p === '/contact') return 'contact •';
    return 'menu •';
  };
  const pageIndicator = getPageIndicator();
  const isFilmsPage = false; // location.pathname === '/films' || location.pathname === '/videos';
  const isVisible = !isSplashActive && !isLightboxOpen && !isPageTransitionActive;

  return (
    <>
      {/* Persistent Top Navigation Bar with Smooth Cinematic Fade In / Out */}
      <motion.nav
        initial={{ opacity: 0, y: -8 }}
        animate={{
          opacity: isVisible ? 1 : 0,
          y: isVisible ? 0 : -8,
        }}
        transition={{
          duration: isVisible ? 0.85 : 0.3,
          ease: [0.16, 1, 0.3, 1],
        }}
        style={{
          pointerEvents: 'none',
          visibility: isVisible ? 'visible' : 'hidden',
        }}
        className={`fixed top-0 left-0 w-full z-40 px-5 pt-[max(1.25rem,calc(env(safe-area-inset-top)+0.5rem))] pb-6 md:px-10 flex justify-between items-center select-none ${
          isVisible ? 'pointer-events-none' : 'pointer-events-none invisible'
        }`}
      >

        {/* Top Left Logo / Photographer Mark Pill */}
        <button
          data-cursor="navbar"
          onClick={() => {
            if (!isVisible) return;
            soundFx.playClick();
            if (location.pathname === '/' || location.pathname === '/portfolio') {
              setIsMenuOpen(false);
              return;
            }
            soundFx.playReverseFlyThrough();
            setIsMenuOpen(false);
            setIsPageTransitionActive(true);
            window.dispatchEvent(new CustomEvent('page-transition-toggle', { detail: { active: true } }));
            navigate('/');
          }}
          onMouseEnter={() => {
            if (!isVisible) return;
            setIsLogoHovered(true);
            soundFx.playHover();
          }}
          onMouseLeave={() => {
            setIsLogoHovered(false);
          }}
          style={{ pointerEvents: isVisible ? 'auto' : 'none' }}
          className={`h-9 sm:h-10 rounded-full flex items-center gap-2 transition-all duration-300 hover:scale-110 cursor-pointer border-none group bg-transparent text-white drop-shadow-md pl-0 pr-1 sm:pr-5 ${
            isVisible ? 'pointer-events-auto' : 'pointer-events-none invisible'
          }`}
        >
          <img src="/images/logo.png" alt="Logo" className={`w-8 h-8 sm:w-10 sm:h-10 object-contain opacity-100 transition-transform group-hover:scale-110 ${isFilmsPage ? '' : 'brightness-125'}`} />
          <div className="hidden sm:block">
            <WordRotate
              as="span"
              words={['omkar jois']}
              isTriggered={isLogoHovered}
              className={`text-sm md:text-md font-semibold tracking-tight transition-colors lowercase leading-none ${isFilmsPage ? 'text-black' : 'text-white/95 group-hover:text-white'}`}
            />
          </div>
        </button>

        {/* Top Right "menu •" Pill Button */}
        <button
          data-cursor="navbar"
          onClick={() => {
            if (!isVisible) return;
            soundFx.playClick();
            setIsMenuOpen(true);
          }}
          onMouseEnter={() => {
            if (!isVisible) return;
            setIsMenuBtnHovered(true);
            soundFx.playHover();
          }}
          onMouseLeave={() => {
            setIsMenuBtnHovered(false);
          }}
          style={{ pointerEvents: isVisible ? 'auto' : 'none' }}
          className={`px-3.5 sm:px-5 h-9 sm:h-10 rounded-full flex items-center gap-1 sm:gap-1.5 transition-all duration-300 hover:scale-110 cursor-pointer border-none group shadow-lg ${
            isVisible ? 'pointer-events-auto' : 'pointer-events-none invisible'
          } ${isFilmsPage
            ? 'bg-black text-white hover:bg-black/90'
            : 'bg-white text-black hover:bg-white/90'
            }`}
          aria-label="Open Navigation Menu"
        >
          <WordRotate
            as="span"
            words={['menu']}
            isTriggered={isMenuBtnHovered}
            className={`text-xs sm:text-sm md:text-md font-semibold tracking-tight lowercase leading-none ${isFilmsPage ? 'text-white' : 'text-black'}`}
          />
          <span className={`w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full block group-hover:scale-140 group-hover:translate-x-1 transition-transform ${isFilmsPage ? 'bg-white' : 'bg-black'}`} />
        </button>
      </motion.nav>



      {/* Slide-Out White Menu Sheet Modal */}
      <AnimatePresence>
        {isMenuOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-end pointer-events-auto">
            {/* Subtle Translucent Backdrop Overlay */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.35 }}
              onClick={() => {
                soundFx.playClick();
                setIsMenuOpen(false);
              }}
              className="absolute inset-0 bg-black/35 backdrop-blur-[3px] cursor-pointer"
            />

            {/* Dynamic Viewport (100dvh) Safe-Area Aware Menu Container */}
            <motion.div
              data-cursor="navbar"
              initial={{ x: '100%', opacity: 0.8, scale: 0.96 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              exit={{ x: '100%', opacity: 0, scale: 1 }}
              transition={{ type: 'spring', damping: 28, stiffness: 280 }}
              className={`relative z-10 w-[calc(100vw-2rem)] sm:w-[420px] md:w-[460px] h-[calc(100dvh-2rem)] sm:h-[calc(100dvh-2.5rem)] max-h-[100dvh] my-auto m-6 sm:mr-8 rounded-[2rem] md:rounded-[2.5rem] shadow-[0_30px_90px_rgba(0,0,0,0.6)] flex flex-col justify-between p-6 sm:p-9 md:p-11 pb-[max(1.5rem,calc(env(safe-area-inset-bottom)+1rem))] pt-[max(1.5rem,calc(env(safe-area-inset-top)+0.75rem))] overflow-y-auto select-none ${isFilmsPage
                ? 'bg-black text-white border border-white/20'
                : 'bg-white text-black border border-white/60'
                }`}

            >
              {/* Top Header: "close" + Circle (X) Button */}
              <div className="w-full flex items-center justify-end">
                <button
                  onClick={() => {
                    soundFx.playClick();
                    setIsMenuOpen(false);
                  }}
                  className="flex items-center gap-2 group cursor-pointer border-none bg-transparent"
                  aria-label="Close Menu"
                >
                  <span className={`text-xs sm:text-sm font-semibold tracking-tight lowercase group-hover:opacity-70 transition-opacity ${isFilmsPage ? 'text-white' : 'text-black'
                    }`}>
                    close
                  </span>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform shadow-md ${isFilmsPage ? 'bg-white text-black' : 'bg-black text-white'
                    }`}>
                    <X className="w-4 h-4 stroke-[2.5]" />
                  </div>
                </button>
              </div>

              {/* Middle: Big Bold Lowercase Navigation Links */}
              <div className="flex flex-col gap-2 sm:gap-3 my-auto py-6">
                {menuItems.map((item, idx) => {
                  const isActive = location.pathname === item.path || (item.label === 'contact' && location.pathname === '/about');
                  return (
                    <motion.div
                      key={item.label}
                      initial={{ opacity: 0, x: 25 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.08 + idx * 0.06, duration: 0.35, ease: 'easeOut' }}
                    >
                      <button
                        onClick={() => handleNavigate(item.path)}
                        onMouseEnter={() => soundFx.playHover()}
                        className="group flex items-center text-left cursor-pointer border-none bg-transparent py-1 w-full relative"
                      >
                        <span className={`absolute left-0 top-1/2 -translate-y-1/2 -translate-x-4 w-3 h-3 rounded-full opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 ${isFilmsPage ? 'bg-white' : 'bg-black'
                          }`} />
                        <span className={`text-4xl sm:text-3xl md:text-4xl font-medium tracking-tight lowercase leading-[1.12] transition-all duration-300 group-hover:translate-x-6 ${isActive
                          ? (isFilmsPage ? 'text-white' : 'text-black')
                          : (isFilmsPage ? 'text-white/70 group-hover:text-white' : 'text-black/80 group-hover:text-black')
                          }`}>
                          {item.label}
                        </span>
                      </button>
                    </motion.div>
                  );
                })}
              </div>

              {/* Bottom Footer: Email + Social Icon Buttons */}
              <div className={`w-full flex flex-col gap-5 pt-6 border-t ${isFilmsPage ? 'border-white/15' : 'border-black/10'
                }`}>
                {/* Email Address */}
                <a
                  href="mailto:omkarjois2003@gmail.com"
                  className={`text-xs sm:text-sm font-semibold transition-colors lowercase tracking-tight w-max ${isFilmsPage ? 'text-white/80 hover:text-white' : 'text-black/80 hover:text-black'
                    }`}
                >
                  omkarjois2003@gmail.com
                </a>

                {/* Social Icon Filled Circles */}
                <div className="flex items-center gap-2.5">
                  <a
                    href="https://www.instagram.com/omkarjoisphotography/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm ${isFilmsPage ? 'bg-white text-black' : 'bg-black text-white'
                      }`}
                    aria-label="Instagram"
                  >
                    <InstagramIcon />
                  </a>

                  <a
                    href="https://www.youtube.com/@omkarjois1554"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm ${isFilmsPage ? 'bg-white text-black' : 'bg-black text-white'
                      }`}
                    aria-label="YouTube"
                  >
                    <YoutubeIcon />
                  </a>

                  <a
                    href="https://wa.me/918088202741"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm ${isFilmsPage ? 'bg-white text-black' : 'bg-black text-white'
                      }`}
                    aria-label="WhatsApp"
                  >
                    <WhatsAppIcon />
                  </a>

                  <a
                    href="https://twitter.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 transition-transform shadow-sm ${isFilmsPage ? 'bg-white text-black' : 'bg-black text-white'
                      }`}
                    aria-label="X / Twitter"
                  >
                    <XTwitterIcon />
                  </a>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
