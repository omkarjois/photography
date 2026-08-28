import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';

/**
 * Navbar element selector for buttons, links, and items in the navigation bar
 */
const NAVBAR_SELECTOR = [
  'nav',
  'nav *',
  'header',
  'header *',
  '[data-cursor="navbar"]',
  '[data-cursor="navbar"] *',
  '[data-cursor="small"]',
  '[data-cursor="small"] *',
  '[aria-label="Open Navigation Menu"]',
  '[aria-label="Close Menu"]',
  '[aria-label="Close Lightbox"]',
  '[aria-label="Close video player"]',
  '[aria-label*="Audio"]',
  '[aria-label*="Audio"] *',
  '[aria-label*="audio"]',
  '[aria-label*="audio"] *',
  '[data-lightbox]',
  '[data-lightbox] *',
].join(', ');

/**
 * Clickable / interactive element selector for cards, media, and general buttons
 */
const CLICKABLE_SELECTOR = [
  'a',
  'button',
  '[role="button"]',
  '[role="tab"]',
  '[role="link"]',
  'input',
  'textarea',
  'select',
  'label',
  'summary',
  '.cursor-pointer',
  '[data-cursor="pointer"]',
  '[data-cursor="button"]',
  '[data-cursor="view"]',
  '[data-cursor="media"]',
  'img',
  'video',
  '.group\\/card',
  '[onclick]',
].join(', ');

/**
 * MouseFollower
 * 
 * - Standard native cursor remains locked to the default pointer.
 * - Minimalist 8px white circle lags behind the mouse.
 * - On Admin & Login pages:
 *   - On buttons and clickables: expands to the 16px version with negative inversion and no arrow.
 * - On Main Gallery pages:
 *   - On navbar buttons: grows to 16px with negative inversion and no arrow.
 *   - On cards & media: expands to 64px with negative color inversion and background-inheriting arrow.
 */
export default function MouseFollower() {
  const location = useLocation();
  const isAdminOrLoginPage = 
    location.pathname === '/login' || 
    location.pathname === '/upload' || 
    location.pathname.startsWith('/admin');

  const [cursorMode, setCursorMode] = useState('default'); // 'default' | 'navbar' | 'card'
  const [isTransitionActive, setIsTransitionActive] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isFinePointer, setIsFinePointer] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(pointer: fine) and (min-width: 768px)').matches;
  });

  const cursorRef = useRef(null);
  const hasInitialized = useRef(false);
  const cursorModeRef = useRef('default');
  const isCanvasHoveredRef = useRef(false);
  const isDomHoveredRef = useRef('default');
  const isTransitionActiveRef = useRef(false);
  const isAdminPageRef = useRef(isAdminOrLoginPage);

  useEffect(() => {
    isAdminPageRef.current = isAdminOrLoginPage;
  }, [isAdminOrLoginPage]);

  // Check for desktop/mouse device
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(pointer: fine) and (min-width: 768px)');
    const handleMediaChange = () => {
      setIsFinePointer(mediaQuery.matches);
    };
    handleMediaChange();

    mediaQuery.addEventListener('change', handleMediaChange);
    window.addEventListener('resize', handleMediaChange);
    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('resize', handleMediaChange);
    };
  }, []);

  useEffect(() => {
    if (!isFinePointer) return;
    const cursor = cursorRef.current;
    if (!cursor) return;

    // Listen to custom cursor-hover events from WebGL 3D meshes or components
    const handleCustomHover = (e) => {
      const active = !!e.detail?.active;
      isCanvasHoveredRef.current = active;

      if (isTransitionActiveRef.current) {
        if (cursorModeRef.current !== 'default') {
          cursorModeRef.current = 'default';
          setCursorMode('default');
        }
        return;
      }

      let nextMode = 'default';
      if (isAdminPageRef.current) {
        if (isDomHoveredRef.current === 'navbar' || active) {
          nextMode = 'navbar';
        }
      } else {
        if (isDomHoveredRef.current === 'navbar') {
          nextMode = 'navbar';
        } else if (active || isDomHoveredRef.current === 'card') {
          nextMode = 'card';
        }
      }

      if (nextMode !== cursorModeRef.current) {
        cursorModeRef.current = nextMode;
        setCursorMode(nextMode);
      }
    };

    const handleTransitionToggle = (e) => {
      const active = !!e.detail?.active;
      isTransitionActiveRef.current = active;
      setIsTransitionActive(active);
      if (active) {
        isCanvasHoveredRef.current = false;
        isDomHoveredRef.current = 'default';
        if (cursorModeRef.current !== 'default') {
          cursorModeRef.current = 'default';
          setCursorMode('default');
        }
      }
    };

    window.addEventListener('cursor-hover', handleCustomHover);
    window.addEventListener('page-transition-toggle', handleTransitionToggle);

    const handleMouseMove = (e) => {
      const { clientX, clientY, target } = e;

      if (isTransitionActiveRef.current) {
        if (cursorModeRef.current !== 'default') {
          cursorModeRef.current = 'default';
          setCursorMode('default');
        }
        if (cursor) {
          cursor.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%)`;
        }
        setIsVisible(true);
        return;
      }

      // Check what kind of element is being hovered
      const isNavbar = Boolean(
        target && target instanceof Element && target.closest(NAVBAR_SELECTOR)
      );

      const isDomClickable = Boolean(
        target && target instanceof Element && target.closest(CLICKABLE_SELECTOR)
      );

      let domMode = 'default';
      if (isAdminPageRef.current) {
        // In all admin and login pages, buttons and clickables use the 16px mode
        if (isDomClickable || isNavbar) {
          domMode = 'navbar';
        }
      } else {
        if (isNavbar && isDomClickable) {
          domMode = 'navbar';
        } else if (isDomClickable) {
          domMode = 'card';
        }
      }
      isDomHoveredRef.current = domMode;

      let nextMode = 'default';
      if (isAdminPageRef.current) {
        if (domMode === 'navbar' || isCanvasHoveredRef.current) {
          nextMode = 'navbar';
        }
      } else {
        if (domMode === 'navbar') {
          nextMode = 'navbar';
        } else if (domMode === 'card' || isCanvasHoveredRef.current) {
          nextMode = 'card';
        }
      }

      if (nextMode !== cursorModeRef.current) {
        cursorModeRef.current = nextMode;
        setCursorMode(nextMode);
      }

      if (!hasInitialized.current) {
        cursor.style.transition = 'none';
        cursor.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%)`;
        void cursor.offsetHeight; // Force reflow
        cursor.style.transition = [
          'transform 250ms cubic-bezier(0.16, 0.3, 0.2, 1)',
          'width 200ms cubic-bezier(0.16, 0.4, 0.3, 1)',
          'height 200ms cubic-bezier(0.16, 0.4, 0.3, 1)',
          'opacity 200ms ease',
        ].join(', ');
        hasInitialized.current = true;
      } else {
        cursor.style.transform = `translate3d(${clientX}px, ${clientY}px, 0) translate(-50%, -50%)`;
      }

      setIsVisible(true);
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    const handleMouseEnter = (e) => {
      if (cursor) {
        cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
      }
      setIsVisible(true);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('mouseenter', handleMouseEnter);

    return () => {
      window.removeEventListener('cursor-hover', handleCustomHover);
      window.removeEventListener('page-transition-toggle', handleTransitionToggle);
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('mouseenter', handleMouseEnter);
    };
  }, [isFinePointer]);

  const isCard = !isAdminOrLoginPage && !isTransitionActive && cursorMode === 'card';
  const size = isTransitionActive ? 8 : isCard ? 64 : cursorMode === 'navbar' ? 16 : 8;

  if (!isFinePointer || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={cursorRef}
      className="hidden md:flex fixed top-0 left-0 rounded-full bg-white items-center justify-center pointer-events-none z-[999999] will-change-transform"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        mixBlendMode: 'difference',
        pointerEvents: 'none',
        opacity: isVisible ? 1 : 0,
        transform: 'translate3d(-100px, -100px, 0) translate(-50%, -50%)',
        transition: [
          'transform 400ms cubic-bezier(0.16, 1, 0.3, 1)',
          'width 260ms cubic-bezier(0.16, 1, 0.3, 1)',
          'height 260ms cubic-bezier(0.16, 1, 0.3, 1)',
          'opacity 400ms ease',
        ].join(', '),
      }}
      aria-hidden="true"
    >
      {/* 
        The Arrow Icon uses black stroke inside mix-blend-mode: difference.
        Because |#000000 - background| = background, the arrow directly inherits
        the EXACT pixel color, texture, and image content of the background behind it!
        Only displayed in card mode on non-admin pages.
      */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#000000"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          opacity: isCard ? 1 : 0,
          transform: isCard ? 'scale(1) rotate(0deg)' : 'scale(0.2) rotate(-45deg)',
          transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease',
        }}
      >
        <line x1="7" y1="17" x2="17" y2="7" />
        <polyline points="7 7 17 7 17 17" />
      </svg>
    </div>,
    document.body
  );
}
