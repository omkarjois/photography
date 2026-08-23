import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';
import { portfolioData } from '../../data/portfolioData';

// Helper to ensure Firebase Storage and external URLs have CORS headers for WebGL
function getCORSFriendlyUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  // Route Firebase Storage URLs through high-speed CORS WebP proxy
  if (url.includes('firebasestorage.googleapis.com')) {
    return `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=90`;
  }
  return url;
}

// Robust texture loader hook with CORS bypass
function useSafeTexture(rawUrl) {
  const [texture, setTexture] = useState(null);

  useEffect(() => {
    if (!rawUrl) return;
    let isMounted = true;
    const url = getCORSFriendlyUrl(rawUrl);

    const loader = new THREE.TextureLoader();
    loader.crossOrigin = 'anonymous';
    loader.load(
      url,
      (tex) => {
        if (!isMounted) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        setTexture(tex);
      },
      undefined,
      (err) => {
        console.warn('Direct load failed, trying proxy for', rawUrl, err);
        if (!url.includes('wsrv.nl')) {
          const proxyUrl = `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&output=webp&q=90`;
          loader.load(proxyUrl, (proxyTex) => {
            if (!isMounted) return;
            proxyTex.colorSpace = THREE.SRGBColorSpace;
            proxyTex.needsUpdate = true;
            setTexture(proxyTex);
          });
        }
      }
    );

    return () => {
      isMounted = false;
    };
  }, [rawUrl]);

  return texture;
}

// 3D Smoothly Curved Plane Mesh (WebGL subdivided vertex curvature with infinite looping)
function CurvedPlaneMesh({ album, index, total, scrollPosRef, onSelectAlbum, setHoveredAlbum, isCurrentFocused }) {
  const meshRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const { size } = useThree();
  
  const imageUrl = album.image || album.coverImage || album.photos?.[0]?.url;
  const texture = useSafeTexture(imageUrl);

  // Responsive scale factor: mobile = 0.65, tablet = 0.85, desktop = 1.0
  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;
  const scaleFactor = isMobile ? Math.min(0.68, Math.max(0.55, size.width / 540)) : isTablet ? 0.85 : 1.0;

  // Subdivided continuous plane geometry with physical organic curvature scaled for viewport
  const geometry = useMemo(() => {
    const w = 2.5 * scaleFactor;
    const h = 1.6 * scaleFactor;
    const geo = new THREE.PlaneGeometry(w, h, 32, 32);
    const pos = geo.attributes.position;
    // Apply smooth parabolic cylindrical curvature along X-axis
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = -Math.pow(Math.abs(x) / (w / 2), 1.8) * (0.15 * scaleFactor);
      pos.setZ(i, z);
    }
    geo.computeVertexNormals();
    return geo;
  }, [scaleFactor]);

  const turns = total <= 5 ? 1.0 : total <= 8 ? 1.4 : 1.8;
  const radius = (isMobile ? 2.1 : isTablet ? 2.8 : 3.3) * (isMobile && size.width < 380 ? 0.9 : 1);
  const spacing = (isMobile ? 0.68 : isTablet ? 0.78 : 0.9) * (total <= 5 ? 1.15 : 1.0);
  const count = total > 0 ? total : 1;
  const anglePerItem = (turns * Math.PI * 2) / count;

  // Frame loop: Continuous Infinite Looping Helical Position Calculation
  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const currentScroll = scrollPosRef.current || 0;
    
    // Mathematical continuous modulo wrapping across the helix
    const rel = (((index - currentScroll) % count) + count) % count;
    const norm = rel - count / 2;
    const angle = norm * anglePerItem;

    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    // Descend staircase as scroll progresses
    const y = -norm * spacing;

    meshRef.current.position.set(x, y, z);
    meshRef.current.rotation.set(0, angle, 0);

    // Hover & focus scale lerping without heap allocations
    const targetScale = hovered ? 1.12 : isCurrentFocused ? 1.04 : 1.0;
    const currentScale = meshRef.current.scale.x;
    const newScale = THREE.MathUtils.lerp(currentScale, targetScale, Math.min(1, delta * 8));
    meshRef.current.scale.set(newScale, newScale, newScale);
  });

  const materialRef = useRef(null);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.needsUpdate = true;
    }
  }, [texture]);

  const onBeforeCompile = useMemo(() => {
    return (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        #include <dithering_fragment>
        #ifdef USE_MAP
        vec2 uvNorm = abs(vMapUv - vec2(0.5)) * 2.0;
        vec2 cornerDist = max(uvNorm - vec2(0.93, 0.89), vec2(0.0)) / vec2(0.07, 0.11);
        if (length(cornerDist) > 1.0) discard;
        #endif
        `
      );
    };
  }, []);

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        setHoveredAlbum(album);
        soundFx.playHover();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        setHoveredAlbum(null);
        document.body.style.cursor = 'auto';
      }}
      onClick={(e) => {
        e.stopPropagation();
        soundFx.playClick();
        onSelectAlbum(album.id);
      }}
    >
      <meshBasicMaterial
        key={texture ? `tex-${texture.id}` : 'placeholder'}
        ref={materialRef}
        map={texture || null}
        color={texture ? '#ffffff' : '#121212'}
        side={THREE.DoubleSide}
        toneMapped={false}
        transparent={true}
        onBeforeCompile={onBeforeCompile}
      />
    </mesh>
  );
}

// 3D Infinite Spiral Staircase Cluster with ambient autoplay & scroll physics
function SpiralCluster({ albums, scrollPosRef, onSelectAlbum, setHoveredAlbum, setCurrentIndex }) {
  // Construct unique items for all portfolio albums directly without duplication
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : portfolioData;
    return source.map((album) => ({
      id: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);
  }, [albums]);

  const total = coverItems.length;

  // Frame loop: Active focus raycasting
  useFrame(() => {
    if (total === 0) return;
    const currentScroll = scrollPosRef.current || 0;
    
    // Find item closest to camera focus (norm ≈ 0)
    let minDiff = Infinity;
    let closestIdx = 0;

    for (let i = 0; i < total; i++) {
      const rel = (((i - currentScroll) % total) + total) % total;
      const diff = Math.abs(rel - total / 2);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    }

    setCurrentIndex(closestIdx);
  });

  return (
    <group>
      {coverItems.map((album, index) => (
        <CurvedPlaneMesh
          key={album.id}
          album={album}
          index={index}
          total={total}
          scrollPosRef={scrollPosRef}
          onSelectAlbum={onSelectAlbum}
          setHoveredAlbum={setHoveredAlbum}
          isCurrentFocused={false}
        />
      ))}
    </group>
  );
}

export default function SpiralShowcase({ albums, onSelectAlbum }) {
  const [hoveredAlbum, setHoveredAlbum] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Infinite scroll continuous accumulator & velocity
  const scrollPosRef = useRef(0);
  const velocityRef = useRef(0);
  const isDragging = useRef(false);
  const prevPointer = useRef({ x: 0, y: 0 });
  const lastInteractionTime = useRef(Date.now());

  // Frame loop on RAF for continuous ambient descent + momentum physics
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Smooth, slow ambient downward descent pace when user is not actively dragging
      if (!isDragging.current) {
        // Reduced from 0.18 to 0.06 for calm, slow cinematic rotation
        const ambientSpeed = 0.06;
        scrollPosRef.current += ambientSpeed * delta;

        // Apply friction to user velocity impulse
        velocityRef.current *= 0.92;
        scrollPosRef.current += velocityRef.current;
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Mouse wheel scroll listener for infinite traversal
  const handleWheel = (e) => {
    e.preventDefault();
    lastInteractionTime.current = Date.now();
    // Scrolling down increases scroll position (descends staircase)
    velocityRef.current += e.deltaY * 0.0018;
  };

  // Pointer drag listeners for touch and mouse
  const handlePointerDown = (e) => {
    isDragging.current = true;
    lastInteractionTime.current = Date.now();
    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    lastInteractionTime.current = Date.now();
    const dy = e.clientY - prevPointer.current.y;
    
    // Dragging up advances down the staircase
    scrollPosRef.current -= dy * 0.008;
    velocityRef.current = -dy * 0.005;

    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isDragging.current = false;
  };

  // Active album to display at bottom
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : portfolioData;
    const items = source.map((album) => ({
      id: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);
    return items;
  }, [albums]);

  const activeAlbum = hoveredAlbum || (coverItems[currentIndex % (coverItems.length || 1)] || coverItems[0]);

  return (
    <section 
      id="portfolio" 
      className="relative w-full h-screen bg-transparent select-none overflow-hidden"
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* R3F WebGL Canvas with transparent background */}
      <div className="w-full h-full cursor-grab active:cursor-grabbing">
        <Canvas
          camera={{ position: [0, 0, 7.8], fov: 44 }}
          gl={{ antialias: true, alpha: true }}
        >
          <ambientLight intensity={1.5} />
          <SpiralCluster
            albums={albums}
            scrollPosRef={scrollPosRef}
            onSelectAlbum={onSelectAlbum}
            setHoveredAlbum={setHoveredAlbum}
            setCurrentIndex={setCurrentIndex}
          />
        </Canvas>
      </div>

      {/* Dynamic Focus & Hover Raycast Label at Screen Bottom - White Pill with Square Image & Typography */}
      <AnimatePresence mode="wait">
        {activeAlbum && (
          <motion.div
            key={activeAlbum.id}
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="absolute bottom-10 md:bottom-12 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          >
            <div 
              onMouseEnter={() => soundFx.playHover()}
              onClick={() => {
                soundFx.playClick();
                onSelectAlbum(activeAlbum.id);
              }}
              className="border border-black/10 bg-white/95 backdrop-blur-xl pl-2 sm:pl-2.5 pr-6 sm:pr-7 py-2 rounded-full flex items-center gap-3.5 shadow-[0_25px_60px_rgba(0,0,0,0.85)] cursor-pointer hover:bg-white hover:scale-[1.02] transition-all group"
            >
              {/* Square thumbnail of album image */}
              {activeAlbum.image && (
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full sm:rounded-lg overflow-hidden shrink-0 bg-black/10 shadow-sm">
                  <img 
                    src={activeAlbum.image} 
                    alt={activeAlbum.title} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
              )}

              <h3 className="text-sm sm:text-base md:text-lg font-semibold text-black tracking-tight truncate max-w-[200px] sm:max-w-[300px]">
                {activeAlbum.title}
              </h3>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </section>
  );
}
