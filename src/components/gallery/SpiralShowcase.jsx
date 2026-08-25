import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';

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

// Global Texture Cache for instant synchronous texture lookups
export const globalTextureCache = new Map();

export async function preloadSpiralTexture(rawUrl) {
  if (!rawUrl) return null;
  if (globalTextureCache.has(rawUrl)) return globalTextureCache.get(rawUrl);

  const url = getCORSFriendlyUrl(rawUrl);
  const loader = new THREE.TextureLoader();
  loader.crossOrigin = 'anonymous';

  return new Promise((resolve) => {
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = true;
        tex.needsUpdate = true;
        globalTextureCache.set(rawUrl, tex);
        resolve(tex);
      },
      undefined,
      () => {
        const proxyUrl = `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&output=webp&q=90`;
        loader.load(
          proxyUrl,
          (proxyTex) => {
            proxyTex.colorSpace = THREE.SRGBColorSpace;
            proxyTex.needsUpdate = true;
            globalTextureCache.set(rawUrl, proxyTex);
            resolve(proxyTex);
          },
          undefined,
          () => resolve(null)
        );
      }
    );
  });
}

// Robust texture loader hook with instant cache hit
function useSafeTexture(rawUrl) {
  const [texture, setTexture] = useState(() => {
    if (!rawUrl) return null;
    return globalTextureCache.get(rawUrl) || null;
  });

  useEffect(() => {
    if (!rawUrl) return;
    if (globalTextureCache.has(rawUrl)) {
      setTexture(globalTextureCache.get(rawUrl));
      return;
    }

    preloadSpiralTexture(rawUrl).then((tex) => {
      if (tex) setTexture(tex);
    });
  }, [rawUrl]);

  return texture;
}

// Helper to generate a high-DPI canvas texture with album title overlay
function createTitleCanvasTexture(album) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 655;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Soft atmospheric bottom gradient scrim for legible typography
  const grad = ctx.createLinearGradient(0, canvas.height * 0.35, 0, canvas.height);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Genre / Year metadata tag
  const subtext = `${album.genre || 'Wildlife'} • ${album.year || '2025'}`.toUpperCase();
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.letterSpacing = '3px';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = 8;
  ctx.fillText(subtext, 64, canvas.height - 105);

  // Main Album Title
  ctx.font = '700 48px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.letterSpacing = '0px';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 14;

  let title = (album.title || '').toLowerCase();
  if (title.length > 28) {
    title = title.substring(0, 26) + '...';
  }
  ctx.fillText(title, 64, canvas.height - 52);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// 3D Smoothly Curved Plane Mesh (WebGL subdivided vertex curvature with infinite looping)
function CurvedPlaneMesh({
  album,
  index,
  total,
  scrollPosRef,
  onSelectAlbum,
  setHoveredAlbum,
  isCurrentFocused,
  transitioningAlbumId,
}) {
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const customShaderRef = useRef(null);
  const [hovered, setHovered] = useState(false);
  const { size } = useThree();

  const imageUrl = album.image || album.coverImage || album.photos?.[0]?.url;
  const texture = useSafeTexture(imageUrl);
  const titleTexture = useMemo(() => createTitleCanvasTexture(album), [album.title, album.genre, album.year]);

  useEffect(() => {
    return () => {
      if (titleTexture) titleTexture.dispose();
    };
  }, [titleTexture]);

  // Responsive scale factor (scaled to 0.9x)
  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;
  const scaleFactor = (isMobile ? Math.min(0.68, Math.max(0.55, size.width / 540)) : isTablet ? 0.85 : 1.0) * 0.9;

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

  const turns = total <= 5 ? 1.14 : total <= 8 ? 1.46 : 1.80;
  const radius = (isMobile ? 1.95 : isTablet ? 2.50 : 2.92) * (isMobile && size.width < 380 ? 0.9 : 1);
  const spacing = (isMobile ? 0.40 : isTablet ? 0.46 : 0.50) * (total <= 5 ? 1.05 : 1.0);
  const count = total > 0 ? total : 1;
  const anglePerItem = (turns * Math.PI * 2) / count;

  // Frame loop: Continuous Infinite Looping Helical Position Calculation + Depth Physics
  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const isTransitionTarget = transitioningAlbumId === album.id;
    const isAnyTransitioning = !!transitioningAlbumId;

    if (isTransitionTarget) {
      // Fly forward smoothly toward camera on click
      meshRef.current.position.x = THREE.MathUtils.lerp(meshRef.current.position.x, 0, Math.min(1, delta * 6));
      meshRef.current.position.y = THREE.MathUtils.lerp(meshRef.current.position.y, 0, Math.min(1, delta * 6));
      meshRef.current.position.z = THREE.MathUtils.lerp(meshRef.current.position.z, 5.5, Math.min(1, delta * 5));
      meshRef.current.rotation.x = THREE.MathUtils.lerp(meshRef.current.rotation.x, 0, Math.min(1, delta * 6));
      meshRef.current.rotation.y = THREE.MathUtils.lerp(meshRef.current.rotation.y, 0, Math.min(1, delta * 6));
      meshRef.current.rotation.z = THREE.MathUtils.lerp(meshRef.current.rotation.z, 0, Math.min(1, delta * 6));

      const targetScale = 2.4;
      const currentScale = meshRef.current.scale.x;
      const newScale = THREE.MathUtils.lerp(currentScale, targetScale, Math.min(1, delta * 6));
      meshRef.current.scale.set(newScale, newScale, newScale);
      return;
    }

    if (isAnyTransitioning) {
      // Fade out and shrink other cards
      const currentScale = meshRef.current.scale.x;
      const newScale = THREE.MathUtils.lerp(currentScale, 0.7, Math.min(1, delta * 8));
      meshRef.current.scale.set(newScale, newScale, newScale);
      if (customShaderRef.current?.uniforms?.uDepthFade) {
        customShaderRef.current.uniforms.uDepthFade.value = THREE.MathUtils.lerp(
          customShaderRef.current.uniforms.uDepthFade.value,
          0.0,
          Math.min(1, delta * 8)
        );
      }
      return;
    }

    const currentScroll = scrollPosRef.current || 0;

    // Mathematical continuous modulo wrapping across the helix
    const rel = (((index - currentScroll) % count) + count) % count;
    const norm = rel - count / 2;
    const angle = norm * anglePerItem;

    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    const y = -norm * spacing;

    meshRef.current.position.set(x, y, z);
    meshRef.current.rotation.set(0, angle, 0);

    // Hover & focus scale lerping
    const targetScale = hovered ? 1.12 : isCurrentFocused ? 1.04 : 1.0;
    const currentScale = meshRef.current.scale.x;
    const newScale = THREE.MathUtils.lerp(currentScale, targetScale, Math.min(1, delta * 8));
    meshRef.current.scale.set(newScale, newScale, newScale);

    // Depth-based blur & fading calculations
    const maxZ = radius;
    const minZ = -radius;
    const rawDepth = THREE.MathUtils.clamp((maxZ - z) / (maxZ - minZ), 0, 1);

    const targetBlur = hovered ? 0.0 : Math.pow(rawDepth, 1.2) * 1.0;
    const targetFade = hovered ? 1.0 : 1.0 - Math.pow(rawDepth, 1.1) * 0.70;

    // Front cards fade in title on hover
    const isFront = z > radius * 0.25;
    const targetTitleOpacity = (hovered && isFront) ? 1.0 : 0.0;

    if (customShaderRef.current && customShaderRef.current.uniforms) {
      if (customShaderRef.current.uniforms.uDepthBlur) {
        customShaderRef.current.uniforms.uDepthBlur.value = THREE.MathUtils.lerp(
          customShaderRef.current.uniforms.uDepthBlur.value,
          targetBlur,
          Math.min(1, delta * 10)
        );
      }
      if (customShaderRef.current.uniforms.uDepthFade) {
        customShaderRef.current.uniforms.uDepthFade.value = THREE.MathUtils.lerp(
          customShaderRef.current.uniforms.uDepthFade.value,
          targetFade,
          Math.min(1, delta * 10)
        );
      }
      if (customShaderRef.current.uniforms.uTitleOpacity) {
        customShaderRef.current.uniforms.uTitleOpacity.value = THREE.MathUtils.lerp(
          customShaderRef.current.uniforms.uTitleOpacity.value,
          targetTitleOpacity,
          Math.min(1, delta * 12)
        );
      }
    }
  });

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.needsUpdate = true;
    }
  }, [texture, titleTexture]);

  const onBeforeCompile = useMemo(() => {
    return (shader) => {
      shader.uniforms.uTitleMap = { value: titleTexture || new THREE.Texture() };
      shader.uniforms.uTitleOpacity = { value: 0 };
      shader.uniforms.uDepthBlur = { value: 0 };
      shader.uniforms.uDepthFade = { value: 1 };
      customShaderRef.current = shader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `
        #include <common>
        uniform sampler2D uTitleMap;
        uniform float uTitleOpacity;
        uniform float uDepthBlur;
        uniform float uDepthFade;
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #ifdef USE_MAP
        vec4 sampledDiffuseColor;
        if (uDepthBlur > 0.001) {
          vec2 uv = vMapUv;
          float blur = uDepthBlur * 0.012;
          vec4 col = texture2D(map, uv) * 0.22;
          col += texture2D(map, uv + vec2(-0.707, -0.707) * blur) * 0.095;
          col += texture2D(map, uv + vec2( 0.707, -0.707) * blur) * 0.095;
          col += texture2D(map, uv + vec2(-0.707,  0.707) * blur) * 0.095;
          col += texture2D(map, uv + vec2( 0.707,  0.707) * blur) * 0.095;
          col += texture2D(map, uv + vec2( 0.0, -1.0) * blur) * 0.10;
          col += texture2D(map, uv + vec2( 0.0,  1.0) * blur) * 0.10;
          col += texture2D(map, uv + vec2(-1.0,  0.0) * blur) * 0.10;
          col += texture2D(map, uv + vec2( 1.0,  0.0) * blur) * 0.10;
          sampledDiffuseColor = col;
        } else {
          sampledDiffuseColor = texture2D(map, vMapUv);
        }
        diffuseColor *= sampledDiffuseColor;

        // Overlay title on hover for front-facing cards only
        if (uTitleOpacity > 0.001) {
          vec4 titleTex = texture2D(uTitleMap, vMapUv);
          diffuseColor.rgb = mix(diffuseColor.rgb, titleTex.rgb, titleTex.a * uTitleOpacity);
        }

        diffuseColor.rgb *= mix(0.40, 1.0, uDepthFade);
        diffuseColor.a = 1.0;
        #endif
        `
      );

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
  }, [titleTexture]);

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
        onSelectAlbum(album);
      }}
    >
      <meshBasicMaterial
        key={texture ? `tex-${texture.id}` : 'placeholder'}
        ref={materialRef}
        map={texture || null}
        color={texture ? '#ffffff' : '#000000'}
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
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : [];
    return source.map((album) => ({
      id: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      number: album.number,
      description: album.description,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);
  }, [albums]);

  const total = coverItems.length;

  useFrame(() => {
    if (total === 0) return;
    const currentScroll = scrollPosRef.current || 0;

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

      // Calm, slow ambient cinematic rotation
      if (!isDragging.current) {
        const ambientSpeed = 0.022;
        scrollPosRef.current += ambientSpeed * delta;

        velocityRef.current *= 0.88;
        scrollPosRef.current += velocityRef.current;
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const containerRef = useRef(null);

  // Non-passive wheel listener to allow smooth preventDefault scrolling without browser warning
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheelListener = (e) => {
      e.preventDefault();
      lastInteractionTime.current = Date.now();
      // Support both vertical (deltaY) and horizontal (deltaX) scrolling
      const effectiveDelta = (e.deltaY || 0) + (e.deltaX || 0);
      velocityRef.current += effectiveDelta * 0.0004;
    };

    el.addEventListener('wheel', onWheelListener, { passive: false });
    return () => el.removeEventListener('wheel', onWheelListener);
  }, []);

  // Pointer drag listeners for touch and mouse
  const handlePointerDown = (e) => {
    isDragging.current = true;
    lastInteractionTime.current = Date.now();
    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    lastInteractionTime.current = Date.now();
    const dx = e.clientX - prevPointer.current.x;
    const dy = e.clientY - prevPointer.current.y;

    // Both horizontal and vertical drag gestures drive the spiral rotation
    const combinedDelta = dy + dx;

    scrollPosRef.current -= combinedDelta * 0.0028;
    velocityRef.current = -combinedDelta * 0.0018;

    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isDragging.current = false;
  };

  // Active album to display at bottom
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : [];
    return source.map((album) => ({
      id: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      number: album.number,
      description: album.description,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);
  }, [albums]);

  const activeAlbum = hoveredAlbum || (coverItems[currentIndex % (coverItems.length || 1)] || coverItems[0]);

  const handleSelectAlbum = (album) => {
    onSelectAlbum(album.id);
  };

  return (
    <section
      ref={containerRef}
      id="portfolio"
      className="relative w-full h-full h-[100dvh] bg-transparent select-none overflow-hidden touch-none"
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
            onSelectAlbum={handleSelectAlbum}
            setHoveredAlbum={setHoveredAlbum}
            setCurrentIndex={setCurrentIndex}
          />
        </Canvas>
      </div>

      {/* Dynamic Focus & Hover Raycast Label at Screen Bottom */}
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
              onClick={() => handleSelectAlbum(activeAlbum)}
              className="border border-black/10 bg-white/95 backdrop-blur-xl pl-2 sm:pl-2.5 pr-6 sm:pr-7 py-2 rounded-full flex items-center gap-3.5 shadow-[0_25px_60px_rgba(0,0,0,0.85)] cursor-pointer hover:bg-white hover:scale-[1.02] transition-all group"
            >
              {activeAlbum.image && (
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full sm:rounded-lg overflow-hidden shrink-0 bg-black/10 shadow-sm">
                  <img
                    src={activeAlbum.image}
                    alt={activeAlbum.title}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
              )}

              <h3 className="text-sm sm:text-base md:text-lg font-semibold text-black tracking-tight lowercase truncate max-w-[200px] sm:max-w-[300px]">
                {activeAlbum.title}
              </h3>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
