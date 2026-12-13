import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import RenderController from '../common/RenderController';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';
import { TextAnimate } from '../ui/text-animate';

// Fixed angular pitch: exactly PI/4 (45 degrees = 8 cards per 360-degree rotation)
// This guarantees that adjacent cards NEVER collide or drift apart regardless of album count
const ANGLE_STEP = Math.PI / 4;

// Multi-source candidate URLs for CORS-enabled WebGL textures
function getCandidateUrls(rawUrl) {
  if (!rawUrl) return [];
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:') || rawUrl.startsWith('/')) {
    return [rawUrl];
  }
  const encoded = encodeURIComponent(rawUrl.trim());
  return [
    `https://wsrv.nl/?url=${encoded}&output=webp&q=88`,
    `https://images.weserv.nl/?url=${encoded}&output=webp&q=88`,
    rawUrl.trim(),
  ];
}

// Concurrency pool to prevent socket exhaustion and proxy 429/504 errors
const MAX_CONCURRENT_TEXTURE_LOADS = 5;
let activeLoads = 0;
const textureQueue = [];

function pumpTextureQueue() {
  while (activeLoads < MAX_CONCURRENT_TEXTURE_LOADS && textureQueue.length > 0) {
    const nextTask = textureQueue.shift();
    activeLoads++;
    nextTask().finally(() => {
      activeLoads--;
      pumpTextureQueue();
    });
  }
}

function enqueueTextureLoad(task) {
  return new Promise((resolve, reject) => {
    textureQueue.push(() => task().then(resolve, reject));
    pumpTextureQueue();
  });
}

function loadSingleImage(url, timeoutMs = 9000) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      img.onload = null;
      img.onerror = null;
      resolve(null);
    }, timeoutMs);

    const onComplete = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        resolve(null);
      }
    };

    img.onload = onComplete;
    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(null);
    };

    img.src = url;

    if (img.complete && img.naturalWidth > 0) {
      onComplete();
    }
  });
}

// Internal Texture Cache for instant synchronous texture lookups
export const globalTextureCache = new Map();
const inFlightTexturePromises = new Map();

export async function preloadSpiralTexture(rawUrl) {
  if (!rawUrl) return null;
  if (globalTextureCache.has(rawUrl)) return globalTextureCache.get(rawUrl);
  if (inFlightTexturePromises.has(rawUrl)) return inFlightTexturePromises.get(rawUrl);

  const promise = enqueueTextureLoad(async () => {
    if (globalTextureCache.has(rawUrl)) return globalTextureCache.get(rawUrl);

    const candidates = getCandidateUrls(rawUrl);
    let loadedImg = null;

    for (const url of candidates) {
      loadedImg = await loadSingleImage(url);
      if (loadedImg) break;
    }

    if (!loadedImg) {
      return null;
    }

    try {
      const tex = new THREE.Texture(loadedImg);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      globalTextureCache.set(rawUrl, tex);
      return tex;
    } catch (e) {
      console.warn('Failed to construct THREE.Texture:', e);
      return null;
    }
  }).finally(() => {
    inFlightTexturePromises.delete(rawUrl);
  });

  inFlightTexturePromises.set(rawUrl, promise);
  return promise;
}

// Robust texture loader hook with instant cache hit and auto-retry
function useSafeTexture(rawUrl) {
  const [texture, setTexture] = useState(() => {
    if (!rawUrl) return null;
    return globalTextureCache.get(rawUrl) || null;
  });

  useEffect(() => {
    if (!rawUrl) return;
    let isMounted = true;

    if (globalTextureCache.has(rawUrl)) {
      setTexture(globalTextureCache.get(rawUrl));
      return;
    }

    let retryTimer = null;
    const attemptLoad = (attempt = 0) => {
      preloadSpiralTexture(rawUrl).then((tex) => {
        if (!isMounted) return;
        if (tex) {
          setTexture(tex);
        } else if (attempt < 3) {
          retryTimer = setTimeout(() => {
            if (isMounted) attemptLoad(attempt + 1);
          }, 1200 * (attempt + 1));
        }
      });
    };

    attemptLoad();

    return () => {
      isMounted = false;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [rawUrl]);

  return texture;
}

// Cached Title Textures Map so all instances of an album share 1 canvas texture instead of recreating
const globalTitleTextureCache = new Map();

function getOrCreateTitleTexture(title) {
  if (!title || typeof document === 'undefined') return null;
  const cleanTitle = (title || '').toLowerCase().trim();
  if (globalTitleTextureCache.has(cleanTitle)) {
    return globalTitleTextureCache.get(cleanTitle);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 328;
  const ctx = canvas.getContext('2d');
  drawCardTitleCanvas(ctx, canvas, cleanTitle);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;

  globalTitleTextureCache.set(cleanTitle, tex);
  return tex;
}

// Helper to draw clean album title onto canvas texture without any background gradient
function drawCardTitleCanvas(ctx, canvas, title) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cleanTitle = (title || '').toLowerCase().trim();
  const displayTitle = cleanTitle.length > 28 ? cleanTitle.substring(0, 26) + '...' : cleanTitle;

  ctx.save();
  ctx.font = '600 24px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  ctx.textBaseline = 'bottom';

  const startX = 28;
  const textY = canvas.height - 24;

  ctx.fillText(displayTitle, startX, textY);
  ctx.restore();
}

// Generate mathematically watertight 3D curved slab geometry
function createCurvedCardGeometries(w, h, scaleFactor, thickness = 0.068 * scaleFactor) {
  const halfW = w / 2;
  const halfH = h / 2;
  const r = 0.08 * scaleFactor;

  // 1. Build continuous 2D perimeter contour of the rounded rectangle
  const stepsStraight = 10;
  const stepsCorner = 8;
  const contour = [];

  // Top-Right corner (from angle 0 to pi/2)
  for (let k = 0; k <= stepsCorner; k++) {
    const angle = (k / stepsCorner) * (Math.PI / 2);
    contour.push({
      x: halfW - r + r * Math.cos(angle),
      y: halfH - r + r * Math.sin(angle),
    });
  }

  // Top Edge (from Top-Right to Top-Left)
  for (let k = 1; k <= stepsStraight; k++) {
    const t = k / (stepsStraight + 1);
    contour.push({
      x: (halfW - r) * (1 - t) + (-halfW + r) * t,
      y: halfH,
    });
  }

  // Top-Left corner (from pi/2 to pi)
  for (let k = 0; k <= stepsCorner; k++) {
    const angle = Math.PI / 2 + (k / stepsCorner) * (Math.PI / 2);
    contour.push({
      x: -halfW + r + r * Math.cos(angle),
      y: halfH - r + r * Math.sin(angle),
    });
  }

  // Left Edge (from Top-Left to Bottom-Left)
  for (let k = 1; k <= stepsStraight; k++) {
    const t = k / (stepsStraight + 1);
    contour.push({
      x: -halfW,
      y: (halfH - r) * (1 - t) + (-halfH + r) * t,
    });
  }

  // Bottom-Left corner (from pi to 3pi/2)
  for (let k = 0; k <= stepsCorner; k++) {
    const angle = Math.PI + (k / stepsCorner) * (Math.PI / 2);
    contour.push({
      x: -halfW + r + r * Math.cos(angle),
      y: -halfH + r + r * Math.sin(angle),
    });
  }

  // Bottom Edge (from Bottom-Left to Bottom-Right)
  for (let k = 1; k <= stepsStraight; k++) {
    const t = k / (stepsStraight + 1);
    contour.push({
      x: (-halfW + r) * (1 - t) + (halfW - r) * t,
      y: -halfH,
    });
  }

  // Bottom-Right corner (from 3pi/2 to 2pi)
  for (let k = 0; k <= stepsCorner; k++) {
    const angle = (3 * Math.PI) / 2 + (k / stepsCorner) * (Math.PI / 2);
    contour.push({
      x: halfW - r + r * Math.cos(angle),
      y: -halfH + r + r * Math.sin(angle),
    });
  }

  // Right Edge (from Bottom-Right to Top-Right)
  for (let k = 1; k <= stepsStraight; k++) {
    const t = k / (stepsStraight + 1);
    contour.push({
      x: halfW,
      y: (-halfH + r) * (1 - t) + (halfH - r) * t,
    });
  }

  const N = contour.length;

  function getZ(x) {
    return -Math.pow(Math.abs(x) / halfW, 1.8) * (0.15 * scaleFactor);
  }

  // 2. Concentric Ring Triangulation
  const M = 14;
  const frontPositions = [];
  const frontUvs = [];
  const frontIndices = [];

  const backPositions = [];
  const backUvs = [];
  const backIndices = [];

  // Ring 0: Center vertex
  frontPositions.push(0, 0, 0);
  frontUvs.push(0.5, 0.5);

  backPositions.push(0, 0, -thickness);
  backUvs.push(0.5, 0.5);

  // Rings 1 to M
  for (let m = 1; m <= M; m++) {
    const s = m / M;
    for (let k = 0; k < N; k++) {
      const x = s * contour[k].x;
      const y = s * contour[k].y;
      const zCurved = getZ(x);
      const u = (x + halfW) / w;
      const v = (y + halfH) / h;

      frontPositions.push(x, y, zCurved);
      frontUvs.push(u, v);

      backPositions.push(x, y, zCurved - thickness);
      backUvs.push(1.0 - u, v);
    }
  }

  // Triangles for Ring 0 -> Ring 1
  for (let k = 0; k < N; k++) {
    const v1 = 1 + k;
    const v2 = 1 + ((k + 1) % N);
    frontIndices.push(0, v1, v2);
    backIndices.push(0, v2, v1);
  }

  // Triangles for Ring m -> Ring m + 1
  for (let m = 1; m < M; m++) {
    const ringCurr = 1 + (m - 1) * N;
    const ringNext = 1 + m * N;
    for (let k = 0; k < N; k++) {
      const kNext = (k + 1) % N;
      const a = ringCurr + k;
      const b = ringCurr + kNext;
      const c = ringNext + kNext;
      const d = ringNext + k;

      frontIndices.push(a, d, c, a, c, b);
      backIndices.push(a, c, d, a, b, c);
    }
  }

  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute('position', new THREE.Float32BufferAttribute(frontPositions, 3));
  frontGeo.setAttribute('uv', new THREE.Float32BufferAttribute(frontUvs, 2));
  frontGeo.setIndex(frontIndices);
  frontGeo.computeVertexNormals();

  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute('position', new THREE.Float32BufferAttribute(backPositions, 3));
  backGeo.setAttribute('uv', new THREE.Float32BufferAttribute(backUvs, 2));
  backGeo.setIndex(backIndices);
  backGeo.computeVertexNormals();

  // 3. Watertight 3D Rim
  const rimPositions = [];
  const rimUvs = [];

  for (let k = 0; k < N; k++) {
    const kNext = (k + 1) % N;
    const p0 = contour[k];
    const p1 = contour[kNext];

    const z0 = getZ(p0.x);
    const z1 = getZ(p1.x);

    const u0 = (p0.x + halfW) / w;
    const v0 = (p0.y + halfH) / h;
    const u1 = (p1.x + halfW) / w;
    const v1 = (p1.y + halfH) / h;

    rimPositions.push(p0.x, p0.y, z0, p1.x, p1.y, z1, p1.x, p1.y, z1 - thickness);
    rimPositions.push(p0.x, p0.y, z0, p1.x, p1.y, z1 - thickness, p0.x, p0.y, z0 - thickness);

    rimUvs.push(u0, v0, u1, v1, u1, v1);
    rimUvs.push(u0, v0, u1, v1, u0, v0);
  }

  const rimGeo = new THREE.BufferGeometry();
  rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPositions, 3));
  rimGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rimUvs, 2));
  rimGeo.computeVertexNormals();

  return { frontGeo, backGeo, rimGeo };
}

// 3D Smoothly Curved Plane Mesh (WebGL subdivided vertex curvature with infinite looping)
function CurvedPlaneMesh({
  album,
  virtualIndex,
  totalItems,
  scrollPosRef,
  hasDraggedRef,
  onSelectAlbum,
  setHoveredAlbum,
  spacing,
  geometries,
  radius,
}) {
  const meshRef = useRef(null);
  const frontMatRef = useRef(null);
  const rimMatRef = useRef(null);
  const backMatRef = useRef(null);
  const titleMaterialRef = useRef(null);
  const shadersRef = useRef([]);
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);
  const titleOpacityRef = useRef(0);
  const liftRef = useRef(0);
  const isInteractiveRef = useRef(true);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  const imageUrl = album.image || album.coverImage || album.photos?.[0]?.url;
  const texture = useSafeTexture(imageUrl);

  // Cached, shared canvas texture for album title (reused across virtual card duplicates)
  const titleTexture = useMemo(() => {
    return getOrCreateTitleTexture(album.title);
  }, [album.title]);

  // Frame loop: Continuous Helical Position Calculation + Depth Physics + Smooth Hover Lerps
  useFrame((_, delta) => {
    if (!meshRef.current) return;

    const currentScroll = scrollPosRef.current || 0;

    // Seamless continuous helical wrap centered around currentScroll
    const M = totalItems || 60;
    const halfM = M / 2;
    const rawDiff = virtualIndex - currentScroll;
    const rel = ((((rawDiff + halfM) % M) + M) % M) - halfM;
    const angle = rel * ANGLE_STEP;

    const y = -rel * spacing;

    // Viewport frustum culling: skip rendering cards that are far off-screen vertically
    const verticalDist = Math.abs(y);
    if (verticalDist > 7.2) {
      meshRef.current.visible = false;
      return;
    }
    meshRef.current.visible = true;

    // Determine if card is facing towards the camera in the active front hemisphere
    // cos(angle) > 0.05 guarantees the card is in front of the central axis facing the viewer
    const isFrontFacing = Math.cos(angle) > 0.05 && verticalDist < 3.8;
    isInteractiveRef.current = isFrontFacing;

    // If card rotated away or culled while hovered, cleanly reset hover
    if (!isFrontFacing && hoveredRef.current) {
      setHovered(false);
      hoveredRef.current = false;
      setHoveredAlbum((curr) => (curr?.id === album.id ? null : curr));
      window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: false } }));
    }

    const isCurrentlyHovered = hoveredRef.current && !hasDraggedRef?.current;

    // Depth-of-Field: blur and darken cards as they move into the background
    const targetBlur = isCurrentlyHovered ? 0 : Math.min(1.0, Math.pow(Math.max(0, 1.0 - Math.cos(angle)), 1.2) * 1.5);
    const targetFade = Math.max(0.40, Math.pow(Math.max(0, Math.cos(angle)), 0.6));

    // Smooth hover displacement & spring animation
    const targetLift = isCurrentlyHovered ? 0.38 : 0;
    liftRef.current = THREE.MathUtils.lerp(liftRef.current, targetLift, Math.min(1, delta * 12));

    const effectiveRadius = radius + liftRef.current;
    const x = Math.sin(angle) * effectiveRadius;
    const z = Math.cos(angle) * effectiveRadius;

    meshRef.current.position.set(x, y, z);
    meshRef.current.rotation.set(0, angle, 0);

    // Title overlay smooth fade on hover
    const targetOpacity = isCurrentlyHovered ? 1.0 : 0.0;
    titleOpacityRef.current = THREE.MathUtils.lerp(
      titleOpacityRef.current,
      targetOpacity,
      Math.min(1, delta * 14)
    );

    if (titleMaterialRef.current) {
      titleMaterialRef.current.opacity = titleOpacityRef.current;
      titleMaterialRef.current.visible = titleOpacityRef.current > 0.005;
    }

    if (shadersRef.current.length > 0) {
      shadersRef.current.forEach((shader) => {
        if (shader.uniforms?.uDepthBlur) {
          shader.uniforms.uDepthBlur.value = THREE.MathUtils.lerp(
            shader.uniforms.uDepthBlur.value,
            targetBlur,
            Math.min(1, delta * 10)
          );
        }
        if (shader.uniforms?.uDepthFade) {
          shader.uniforms.uDepthFade.value = THREE.MathUtils.lerp(
            shader.uniforms.uDepthFade.value,
            targetFade,
            Math.min(1, delta * 10)
          );
        }
      });
    }
  });

  // Ensure all 3 materials update synchronously when texture is resolved
  useEffect(() => {
    [frontMatRef.current, rimMatRef.current, backMatRef.current].forEach((mat) => {
      if (mat) {
        mat.map = texture || null;
        mat.color.set(texture ? '#ffffff' : '#262626');
        mat.needsUpdate = true;
      }
    });
  }, [texture]);

  const customProgramCacheKey = useMemo(() => {
    return () => `spiral-${album.id}-${virtualIndex}`;
  }, [album.id, virtualIndex]);

  const onBeforeCompile = useMemo(() => {
    return (shader) => {
      shader.uniforms.uDepthBlur = { value: 0 };
      shader.uniforms.uDepthFade = { value: 1 };
      shadersRef.current = shadersRef.current.filter((s) => s !== shader);
      shadersRef.current.push(shader);

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `
        #include <common>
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

        diffuseColor.rgb *= mix(0.40, 1.0, uDepthFade);
        #endif
        `
      );
    };
  }, []);

  return (
    <group ref={meshRef}>
      {/* 1. Front Face (Curved Photo Plane) - SOLE HIT TARGET FOR POINTER RAYCASTS */}
      <mesh
        geometry={geometries.frontGeo}
        onPointerEnter={(e) => {
          e.stopPropagation();
          if (hasDraggedRef?.current) return;
          if (!isInteractiveRef.current) return;
          if (!hoveredRef.current) {
            soundFx.playHover();
            window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: true } }));
          }
          setHovered(true);
          hoveredRef.current = true;
          setHoveredAlbum(album);
        }}
        onPointerLeave={(e) => {
          e.stopPropagation();
          if (hoveredRef.current) {
            window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: false } }));
          }
          setHovered(false);
          hoveredRef.current = false;
          setHoveredAlbum((curr) => (curr?.id === album.id ? null : curr));
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (hasDraggedRef?.current) return;
          soundFx.playClick();
          const targetId = album.originalId || album.id;
          if (targetId) {
            onSelectAlbum(targetId);
          }
        }}
      >
        <meshBasicMaterial
          ref={frontMatRef}
          map={texture || null}
          color={texture ? '#ffffff' : '#262626'}
          opacity={1.0}
          transparent={false}
          side={THREE.FrontSide}
          toneMapped={false}
          onBeforeCompile={onBeforeCompile}
          customProgramCacheKey={customProgramCacheKey}
        />
      </mesh>

      {/* 2. 3D Beveled Edge Rim (Wrapped Photo Border) - No Raycasting */}
      <mesh geometry={geometries.rimGeo} raycast={() => null}>
        <meshBasicMaterial
          ref={rimMatRef}
          map={texture || null}
          color={texture ? '#ffffff' : '#1a1a1a'}
          side={THREE.DoubleSide}
          toneMapped={false}
          transparent={false}
          opacity={1.0}
          onBeforeCompile={onBeforeCompile}
          customProgramCacheKey={customProgramCacheKey}
        />
      </mesh>

      {/* 3. Back Face (Wrapped Photo Backing) - No Raycasting */}
      <mesh geometry={geometries.backGeo} raycast={() => null}>
        <meshBasicMaterial
          ref={backMatRef}
          map={texture || null}
          color={texture ? '#ffffff' : '#1a1a1a'}
          side={THREE.FrontSide}
          toneMapped={false}
          transparent={false}
          opacity={1.0}
          onBeforeCompile={onBeforeCompile}
          customProgramCacheKey={customProgramCacheKey}
        />
      </mesh>

      {/* 4. 3D Title Overlay Mesh locked to card curvature - No Raycasting */}
      <mesh geometry={geometries.frontGeo} position={[0, 0, 0.008]} raycast={() => null}>
        <meshBasicMaterial
          ref={titleMaterialRef}
          map={titleTexture}
          transparent={true}
          opacity={0}
          depthWrite={false}
          side={THREE.FrontSide}
          toneMapped={false}
          onBeforeCompile={onBeforeCompile}
        />
      </mesh>
    </group>
  );
}

// 3D Spiral Staircase Cluster across continuous infinite buffer
function SpiralCluster({
  coverItems,
  validAlbums,
  scrollPosRef,
  hasDraggedRef,
  onSelectAlbum,
  setHoveredAlbum,
  setCurrentIndex,
  spacing,
}) {
  const { size } = useThree();
  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;
  const scaleFactor = (isMobile ? Math.min(0.68, Math.max(0.55, size.width / 540)) : isTablet ? 0.84 : 1.0) * 0.88;
  const radius = (isMobile ? 2.15 : isTablet ? 2.70 : 3.20) * (isMobile && size.width < 380 ? 0.9 : 1);

  // Pre-generate the 3 shared geometries ONCE for all cards
  const geometries = useMemo(() => {
    const w = 2.45 * scaleFactor;
    const h = 1.56 * scaleFactor;
    return createCurvedCardGeometries(w, h, scaleFactor, 0.068 * scaleFactor);
  }, [scaleFactor]);

  const lastIndexRef = useRef(-1);

  useFrame(() => {
    if (validAlbums.length === 0) return;
    const currentScroll = scrollPosRef.current || 0;
    // Map current scroll position modulo validAlbums.length cleanly to the centered active album
    const naturalIndex = ((Math.round(currentScroll) % validAlbums.length) + validAlbums.length) % validAlbums.length;
    if (lastIndexRef.current !== naturalIndex) {
      lastIndexRef.current = naturalIndex;
      setCurrentIndex(naturalIndex);
    }
  });

  return (
    <group>
      {coverItems.map((item) => (
        <CurvedPlaneMesh
          key={item.virtualKey}
          album={item}
          virtualIndex={item.virtualIndex}
          totalItems={coverItems.length}
          scrollPosRef={scrollPosRef}
          hasDraggedRef={hasDraggedRef}
          onSelectAlbum={onSelectAlbum}
          setHoveredAlbum={setHoveredAlbum}
          spacing={spacing}
          geometries={geometries}
          radius={radius}
        />
      ))}
    </group>
  );
}

export default function SpiralShowcase({ albums, onSelectAlbum }) {
  const [hoveredAlbum, setHoveredAlbum] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Filter valid albums with images
  const validAlbums = useMemo(() => {
    const source = (Array.isArray(albums) && albums.length > 0) ? albums : [];
    return source
      .map((album) => ({
        id: album.id,
        originalId: album.id,
        title: album.title || 'untitled',
        genre: album.genre || 'portfolio',
        year: album.year || '',
        number: album.number || '',
        description: album.description || '',
        image: album.image || album.coverImage || album.photos?.[0]?.url || '',
      }))
      .filter((item) => Boolean(item.image));
  }, [albums]);

  const N = validAlbums.length;

  // Dynamically build virtual helical buffer so any number of albums (from 1 to 100+) fills the spiral view
  const coverItems = useMemo(() => {
    if (N === 0) return [];
    // Ensure we have at least ~56 cards in 3D space so that total / 2 >= 28.
    // At |rel| >= 28, verticalDist is >= 10.6 units, well beyond the 7.2 culling threshold.
    // This guarantees wrapping is completely off-screen and 100% invisible.
    const minCards = 56;
    const repeatCount = Math.max(2, Math.ceil(minCards / N));
    const items = [];
    for (let r = 0; r < repeatCount; r++) {
      validAlbums.forEach((album, idx) => {
        items.push({
          ...album,
          virtualKey: `${album.id}-inst-${r}`,
          virtualIndex: r * N + idx,
          albumIndex: idx,
        });
      });
    }
    return items;
  }, [validAlbums, N]);

  const total = coverItems.length;

  // Responsive vertical spacing
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const isTablet = typeof window !== 'undefined' && window.innerWidth >= 640 && window.innerWidth < 1024;
  const verticalSpacing = isMobile ? 0.38 : isTablet ? 0.44 : 0.48;

  // Continuous scroll accumulator & velocity
  const scrollPosRef = useRef(0);
  const velocityRef = useRef(0);
  const isDragging = useRef(false);
  const hasDraggedRef = useRef(false);
  const pointerDownPos = useRef({ x: 0, y: 0 });
  const prevPointer = useRef({ x: 0, y: 0 });
  const lastInteractionTime = useRef(Date.now());

  // RAF loop for smooth momentum physics & seamless infinite wrap-around
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const isMobileDevice = typeof window !== 'undefined' && window.innerWidth < 768;
      const friction = isMobileDevice ? 0.91 : 0.88;

      if (!isDragging.current) {
        // Continuous slow auto-scroll upward
        const autoScrollSpeed = 0.08;
        scrollPosRef.current += autoScrollSpeed * delta;

        velocityRef.current *= friction;
        scrollPosRef.current += velocityRef.current;
      }

      // Continuous infinite wrapping of scroll accumulator within [0, total)
      if (total > 0) {
        while (scrollPosRef.current >= total) {
          scrollPosRef.current -= total;
        }
        while (scrollPosRef.current < 0) {
          scrollPosRef.current += total;
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [N, total]);

  const containerRef = useRef(null);

  // Wheel listener
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheelListener = (e) => {
      e.preventDefault();
      lastInteractionTime.current = Date.now();
      const effectiveDelta = (e.deltaY || 0) + (e.deltaX || 0);
      velocityRef.current += effectiveDelta * 0.00045;
    };

    el.addEventListener('wheel', onWheelListener, { passive: false });
    return () => el.removeEventListener('wheel', onWheelListener);
  }, []);

  // Pointer drag listeners for touch and mouse
  const handlePointerDown = (e) => {
    isDragging.current = true;
    hasDraggedRef.current = false;
    lastInteractionTime.current = Date.now();
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    const totalDist = Math.hypot(e.clientX - pointerDownPos.current.x, e.clientY - pointerDownPos.current.y);
    if (totalDist > 6) {
      hasDraggedRef.current = true;
    }

    lastInteractionTime.current = Date.now();
    const dx = e.clientX - prevPointer.current.x;
    const dy = e.clientY - prevPointer.current.y;
    const combinedDelta = dy + dx;

    const isMobileDevice = typeof window !== 'undefined' && (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);
    const dragMultiplier = isMobileDevice ? 0.0058 : 0.0028;
    const baseVelocityMultiplier = isMobileDevice ? 0.0036 : 0.0016;

    scrollPosRef.current -= combinedDelta * dragMultiplier;
    velocityRef.current = -combinedDelta * baseVelocityMultiplier;

    // Continuous infinite wrapping of scroll accumulator within [0, total)
    if (total > 0) {
      while (scrollPosRef.current >= total) {
        scrollPosRef.current -= total;
      }
      while (scrollPosRef.current < 0) {
        scrollPosRef.current += total;
      }
    }

    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isDragging.current = false;
    setTimeout(() => {
      hasDraggedRef.current = false;
    }, 60);
  };

  // Currently focused or hovered album
  const activeAlbum = hoveredAlbum || (validAlbums[currentIndex] || validAlbums[0]);

  const handleSelectAlbum = (album) => {
    const rawId = typeof album === 'object' ? (album?.originalId || album?.id) : album;
    const cleanId = rawId ? String(rawId).split('-inst-')[0].split('-loop-')[0].split('-dup-')[0] : '';
    onSelectAlbum(cleanId || rawId);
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
          camera={{ position: [0, 0, 8.1], fov: 44 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          onCreated={({ gl }) => {
            const canvasEl = gl.domElement;
            if (canvasEl) {
              canvasEl.addEventListener('webglcontextlost', (event) => {
                event.preventDefault();
                console.warn('WebGL context lost. Handling restore...');
              });
              canvasEl.addEventListener('webglcontextrestored', () => {
                console.log('WebGL context restored.');
                globalTextureCache.forEach((tex) => {
                  if (tex) tex.needsUpdate = true;
                });
                globalTitleTextureCache.forEach((tex) => {
                  if (tex) tex.needsUpdate = true;
                });
              });
            }
          }}
        >
          <RenderController />
          {/* Reduced ambient lighting for cinematic depth and contrast */}
          <ambientLight intensity={0.1} />

          {/* Primary Key Light from Top Right (Warm Sunlight) */}
          <directionalLight position={[14, 16, 10]} intensity={3.6} color="#ffe8d6" />

          {/* Subtle Secondary Backfill */}
          <directionalLight position={[-10, 4, -6]} intensity={0.15} color="#b8c6d8" />

          <SpiralCluster
            coverItems={coverItems}
            validAlbums={validAlbums}
            scrollPosRef={scrollPosRef}
            hasDraggedRef={hasDraggedRef}
            onSelectAlbum={handleSelectAlbum}
            setHoveredAlbum={setHoveredAlbum}
            setCurrentIndex={setCurrentIndex}
            spacing={verticalSpacing}
          />
        </Canvas>
      </div>

      {/* Dynamic Focus & Hover Raycast Label at Screen Bottom */}
      {activeAlbum && (
        <div className="absolute bottom-10 md:bottom-12 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <div
            data-cursor="navbar"
            onMouseEnter={() => soundFx.playHover()}
            onClick={() => handleSelectAlbum(activeAlbum)}
            className="border border-black/10 bg-white/95 backdrop-blur-xl pl-2 sm:pl-2.5 pr-6 sm:pr-7 py-2 rounded-full flex items-center gap-3.5 shadow-[0_25px_60px_rgba(0,0,0,0.85)] cursor-pointer hover:bg-white hover:scale-[1.02] transition-all group"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full sm:rounded-lg overflow-hidden shrink-0 bg-black/10 shadow-sm relative">
              <AnimatePresence mode="wait">
                {activeAlbum.image && (
                  <motion.img
                    key={activeAlbum.id || activeAlbum.title}
                    src={activeAlbum.image}
                    alt={activeAlbum.title}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2 }}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300 absolute inset-0"
                  />
                )}
              </AnimatePresence>
            </div>

            <TextAnimate
              key={activeAlbum.id || activeAlbum.title}
              animation="blurIn"
              by="character"
              as="h3"
              duration={0.3}
              className="text-sm sm:text-base md:text-lg font-semibold text-black tracking-tight lowercase truncate max-w-[200px] sm:max-w-[300px]"
            >
              {activeAlbum.title}
            </TextAnimate>
          </div>
        </div>
      )}
    </section>
  );
}
