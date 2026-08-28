import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import RenderController from '../common/RenderController';
import TreeModel from './TreeModel';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';
import { TextAnimate } from '../magicui/text-animate';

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

// Internal Texture Cache for instant synchronous texture lookups
const globalTextureCache = new Map();

async function preloadSpiralTexture(rawUrl) {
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

// Helper to draw clean album title onto canvas texture without any background gradient
function drawCardTitleCanvas(ctx, canvas, title) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Clean lowercase title
  const cleanTitle = (title || '').toLowerCase().trim();
  const displayTitle = cleanTitle.length > 28 ? cleanTitle.substring(0, 26) + '...' : cleanTitle;

  ctx.save();
  ctx.font = '600 44px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'bottom';

  const startX = 54;
  const textY = canvas.height - 44;

  ctx.fillText(displayTitle, startX, textY);
  ctx.restore();
}

// Generate mathematically watertight 3D curved slab geometry (Front face, 3D side edge rim, and back face with smooth rounded corners)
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

  // 2. Concentric Ring Triangulation (M rings from center to outer contour)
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

  // Triangles for Ring 0 -> Ring 1 (Center fan)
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

  // 3. Watertight 3D Rim: Connects Ring M of Front to Ring M of Back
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
  const titleMaterialRef = useRef(null);
  const shadersRef = useRef([]);
  const [hovered, setHovered] = useState(false);
  const { size } = useThree();

  const imageUrl = album.image || album.coverImage || album.photos?.[0]?.url;
  const texture = useSafeTexture(imageUrl);

  // Static canvas texture for album title (appears on hover)
  const titleTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 655;
    const ctx = canvas.getContext('2d');

    drawCardTitleCanvas(ctx, canvas, album.title);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, [album.title]);

  useEffect(() => {
    return () => {
      if (titleTexture) titleTexture.dispose();
    };
  }, [titleTexture]);

  // Responsive scale factor (balanced card size)
  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;
  const scaleFactor = (isMobile ? Math.min(0.68, Math.max(0.55, size.width / 540)) : isTablet ? 0.84 : 1.0) * 0.88;

  // Subdivided 3D curved slab geometries with real physical thickness
  const geometries = useMemo(() => {
    const w = 2.45 * scaleFactor;
    const h = 1.56 * scaleFactor;
    return createCurvedCardGeometries(w, h, scaleFactor, 0.068 * scaleFactor);
  }, [scaleFactor]);

  // Increase turns to expand horizontal angular spacing between adjacent cards
  const turns = 5.2;
  const radius = (isMobile ? 1.95 : isTablet ? 2.50 : 2.92) * (isMobile && size.width < 380 ? 0.9 : 1);
  const spacing = isMobile ? 0.38 : isTablet ? 0.44 : 0.48;
  const count = total > 0 ? total : 1;
  const anglePerItem = (turns * Math.PI * 2) / count;

  // Frame loop: Continuous Helical Position Calculation + Depth Physics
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

    // Linear continuous helical mapping along 3 loops
    const rel = index - currentScroll;
    const angle = rel * anglePerItem;

    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    const y = -rel * spacing;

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

    // Smoothly fade out cards that are far above/below the active viewpoint
    const verticalDist = Math.abs(y);
    const verticalFade = Math.max(0, 1 - Math.pow(Math.min(verticalDist / 4.8, 1), 2.0));

    const targetBlur = hovered ? 0.0 : Math.pow(rawDepth, 1.2) * 1.0;
    const targetFade = hovered ? 1.0 : (1.0 - Math.pow(rawDepth, 1.1) * 0.70) * verticalFade;

    // Title appears directly on hover
    if (titleMaterialRef.current) {
      titleMaterialRef.current.visible = hovered;
      titleMaterialRef.current.opacity = hovered ? 1.0 : 0.0;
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

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.needsUpdate = true;
    }
  }, [texture]);

  const onBeforeCompile = useMemo(() => {
    return (shader) => {
      shader.uniforms.uDepthBlur = { value: 0 };
      shader.uniforms.uDepthFade = { value: 1 };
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
    <group
      ref={meshRef}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        setHoveredAlbum(album);
        soundFx.playHover();
        window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: true } }));
      }}
      onPointerOut={() => {
        setHovered(false);
        setHoveredAlbum(null);
        window.dispatchEvent(new CustomEvent('cursor-hover', { detail: { active: false } }));
      }}
      onClick={(e) => {
        e.stopPropagation();
        soundFx.playClick();
        onSelectAlbum(album.id || album);
      }}
    >
      {/* 1. Front Face (Curved Photo Plane) */}
      <mesh geometry={geometries.frontGeo}>
        <meshBasicMaterial
          key={texture ? `tex-f-${texture.id}` : 'placeholder-f'}
          ref={materialRef}
          map={texture || null}
          color={texture ? '#ffffff' : '#000000'}
          opacity={1.0}
          transparent={false}
          side={THREE.FrontSide}
          toneMapped={false}
          onBeforeCompile={onBeforeCompile}
        />
      </mesh>

      {/* 2. 3D Beveled Edge Rim (Wrapped Photo Border) */}
      <mesh geometry={geometries.rimGeo}>
        <meshBasicMaterial
          key={texture ? `tex-r-${texture.id}` : 'placeholder-r'}
          map={texture || null}
          color={texture ? '#ffffff' : '#000000'}
          side={THREE.DoubleSide}
          toneMapped={false}
          transparent={false}
          opacity={1.0}
          onBeforeCompile={onBeforeCompile}
        />
      </mesh>

      {/* 3. Back Face (Wrapped Photo Backing) */}
      <mesh geometry={geometries.backGeo}>
        <meshBasicMaterial
          key={texture ? `tex-b-${texture.id}` : 'placeholder-b'}
          map={texture || null}
          color={texture ? '#ffffff' : '#000000'}
          side={THREE.FrontSide}
          toneMapped={false}
          transparent={false}
          opacity={1.0}
          onBeforeCompile={onBeforeCompile}
        />
      </mesh>

      {/* 4. 3D Title Overlay Mesh locked to card curvature */}
      <mesh geometry={geometries.frontGeo} position={[0, 0, 0.005]} raycast={() => null}>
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



// 3D Spiral Staircase Cluster across 3 loops
function SpiralCluster({ albums, scrollPosRef, onSelectAlbum, setHoveredAlbum, setCurrentIndex }) {
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : [];
    const validAlbums = source.map((album) => ({
      id: album.id,
      originalId: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      number: album.number,
      description: album.description,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);

    if (validAlbums.length === 0) return [];

    // Construct 3 distinct helical loops of the album dataset
    const items = [];
    for (let loop = 0; loop < 3; loop++) {
      validAlbums.forEach((album, idx) => {
        items.push({
          ...album,
          id: `${album.id}-loop-${loop}`,
          originalId: album.id,
          loopIndex: loop,
          itemIndex: loop * validAlbums.length + idx,
        });
      });
    }
    return items;
  }, [albums]);

  const total = coverItems.length;

  useFrame(() => {
    if (total === 0) return;
    const currentScroll = scrollPosRef.current || 0;
    const clampedIdx = THREE.MathUtils.clamp(Math.round(currentScroll), 0, total - 1);
    setCurrentIndex(clampedIdx);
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

  // 3-loop dataset construction for active album display and total bounds
  const coverItems = useMemo(() => {
    const source = (albums && albums.length > 0) ? albums : [];
    const validAlbums = source.map((album) => ({
      id: album.id,
      originalId: album.id,
      title: album.title,
      genre: album.genre,
      year: album.year,
      number: album.number,
      description: album.description,
      image: album.image || album.coverImage || album.photos?.[0]?.url
    })).filter(item => item.image);

    if (validAlbums.length === 0) return [];

    const items = [];
    for (let loop = 0; loop < 3; loop++) {
      validAlbums.forEach((album, idx) => {
        items.push({
          ...album,
          id: `${album.id}-loop-${loop}`,
          originalId: album.id,
          loopIndex: loop,
          itemIndex: loop * validAlbums.length + idx,
        });
      });
    }
    return items;
  }, [albums]);

  const total = coverItems.length;
  const totalRef = useRef(total);
  totalRef.current = total;

  // Continuous scroll accumulator & velocity capped to the 3 loops
  const scrollPosRef = useRef(0);
  const velocityRef = useRef(0);
  const isDragging = useRef(false);
  const prevPointer = useRef({ x: 0, y: 0 });
  const lastInteractionTime = useRef(Date.now());

  // Frame loop on RAF for continuous momentum physics & boundary capping
  useEffect(() => {
    let animId;
    let lastTime = performance.now();

    const loop = (now) => {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const maxScroll = Math.max(0, totalRef.current - 1);

      const isMobileDevice = typeof window !== 'undefined' && window.innerWidth < 768;
      const friction = isMobileDevice ? 0.91 : 0.88;

      if (!isDragging.current) {
        // Continuous slow auto-scroll upward
        const autoScrollSpeed = 0.08;
        scrollPosRef.current += autoScrollSpeed * delta;

        velocityRef.current *= friction;
        scrollPosRef.current += velocityRef.current;

        // When reaching the end, wrap smoothly to the start so it continuously auto-scrolls
        if (maxScroll > 0) {
          if (scrollPosRef.current >= maxScroll) {
            scrollPosRef.current = scrollPosRef.current % maxScroll;
          } else if (scrollPosRef.current < 0) {
            scrollPosRef.current = THREE.MathUtils.lerp(scrollPosRef.current, 0, 0.22);
            velocityRef.current *= 0.3;
          }
        }
      } else {
        // Resistance when dragging past bounds
        if (scrollPosRef.current < -0.8) {
          scrollPosRef.current = -0.8;
        } else if (scrollPosRef.current > maxScroll + 0.8) {
          scrollPosRef.current = maxScroll + 0.8;
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const containerRef = useRef(null);

  // Wheel listener with boundary resistance
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheelListener = (e) => {
      e.preventDefault();
      lastInteractionTime.current = Date.now();
      const effectiveDelta = (e.deltaY || 0) + (e.deltaX || 0);
      const maxScroll = Math.max(0, totalRef.current - 1);

      // Add resistance if trying to scroll past boundaries
      if (
        (scrollPosRef.current <= 0 && effectiveDelta < 0) ||
        (scrollPosRef.current >= maxScroll && effectiveDelta > 0)
      ) {
        velocityRef.current += effectiveDelta * 0.0001;
      } else {
        velocityRef.current += effectiveDelta * 0.00045;
      }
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

    const combinedDelta = dy + dx;
    const maxScroll = Math.max(0, totalRef.current - 1);

    const isMobileDevice = typeof window !== 'undefined' && (window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches);

    // Faster responsive swipe speed and higher flick momentum on mobile
    const baseDragMultiplier = isMobileDevice ? 0.0058 : 0.0028;
    const baseVelocityMultiplier = isMobileDevice ? 0.0036 : 0.0016;

    // Apply drag resistance when pulled beyond boundaries
    const isPastBounds = scrollPosRef.current < 0 || scrollPosRef.current > maxScroll;
    const dragMultiplier = isPastBounds ? baseDragMultiplier * 0.4 : baseDragMultiplier;

    scrollPosRef.current -= combinedDelta * dragMultiplier;
    velocityRef.current = -combinedDelta * baseVelocityMultiplier;

    prevPointer.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = () => {
    isDragging.current = false;
  };

  const activeAlbum = hoveredAlbum || (coverItems[currentIndex % (coverItems.length || 1)] || coverItems[0]);

  const handleSelectAlbum = (album) => {
    const rawId = typeof album === 'object' ? (album?.originalId || album?.id) : album;
    onSelectAlbum(rawId);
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
          <RenderController />
          {/* Reduced ambient lighting for cinematic depth and contrast */}
          <ambientLight intensity={0.1} />

          {/* Primary Key Light from Top Right (Warm Sunlight) */}
          <directionalLight position={[14, 16, 10]} intensity={3.6} color="#ffe8d6" />

          {/* Subtle Secondary Backfill */}
          <directionalLight position={[-10, 4, -6]} intensity={0.15} color="#b8c6d8" />

          {/* 3D Tree in the center of the helix, moves vertically in sync with scroll */}
          <React.Suspense fallback={null}>
            <TreeModel scrollPosRef={scrollPosRef} spacing={0.48} />
          </React.Suspense>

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
            data-cursor="navbar"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="absolute bottom-10 md:bottom-12 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
          >
            <div
              data-cursor="navbar"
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

              <TextAnimate
                key={activeAlbum.id}
                animation="blurIn"
                by="character"
                as="h3"
                duration={0.35}
                className="text-sm sm:text-base md:text-lg font-semibold text-black tracking-tight lowercase truncate max-w-[200px] sm:max-w-[300px]"
              >
                {activeAlbum.title}
              </TextAnimate>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
