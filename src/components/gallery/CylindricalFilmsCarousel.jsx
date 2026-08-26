import React, { useRef, useState, useMemo, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import RenderController from '../common/RenderController';
import * as THREE from 'three';
import { motion } from 'framer-motion';
import { RotateCcw, Maximize2, Minimize2 } from 'lucide-react';
import { soundFx } from '../../utils/audioEffects';

// Helper to ensure Firebase Storage and external URLs have CORS headers for WebGL
function getCORSFriendlyUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) {
    return url;
  }
  if (url.includes('firebasestorage.googleapis.com')) {
    return `https://wsrv.nl/?url=${encodeURIComponent(url)}&output=webp&q=90`;
  }
  return url;
}

// Texture loader hook with proper color management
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
        console.warn('Direct texture load failed, trying proxy for', rawUrl, err);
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

// Helper to generate a high-DPI canvas texture with subtle, elegant film title overlay
function createTitleCanvasTexture(item) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 655;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Soft subtle bottom gradient scrim strictly for text legibility
  const grad = ctx.createLinearGradient(0, canvas.height * 0.65, 0, canvas.height);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Category / Genre tag (subtle, thin, spaced)
  const subtext = `${item.category || item.genre || 'Wildlife Cinema'} • ${item.year || '2025'}`.toUpperCase();
  ctx.font = '400 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.letterSpacing = '2px';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText(subtext, 56, canvas.height - 84);

  // Main Film Title (thinner, understated light typography)
  ctx.font = '300 32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.letterSpacing = '-0.2px';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;

  let title = item.title || '';
  if (title.length > 36) {
    title = title.substring(0, 34) + '...';
  }
  ctx.fillText(title, 56, canvas.height - 44);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Individual Curved 3D Cylinder Segment Mesh
 * Injects hover title fade-in and smooth rounded corners into MeshBasicMaterial (matching SpiralShowcase)
 */
function CurvedCylinderCard({ item, index, total, radius, cardHeight, thetaLength, rotationYRef, onSelectCard }) {
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const customShaderRef = useRef(null);
  const [hovered, setHovered] = useState(false);

  const imageUrl = item.image || item.thumbnail || item.thumbnailUrl || item.coverImage;
  const texture = useSafeTexture(imageUrl);
  const titleTexture = useMemo(() => createTitleCanvasTexture(item), [item.title, item.category, item.genre, item.year]);

  useEffect(() => {
    return () => {
      if (titleTexture) titleTexture.dispose();
    };
  }, [titleTexture]);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.needsUpdate = true;
    }
  }, [texture, titleTexture]);

  // Cylinder segment geometry: perfectly curved along circle radius
  const geometry = useMemo(() => {
    const geo = new THREE.CylinderGeometry(
      radius,
      radius,
      cardHeight,
      48,
      1,
      true,
      -thetaLength / 2,
      thetaLength
    );
    return geo;
  }, [radius, cardHeight, thetaLength]);

  const baseAngle = (index * 2 * Math.PI) / total;

  // onBeforeCompile injecting uTitleMap, uTitleOpacity, and rounded corner discard
  const onBeforeCompile = useMemo(() => {
    return (shader) => {
      shader.uniforms.uTitleMap = { value: titleTexture || new THREE.Texture() };
      shader.uniforms.uTitleOpacity = { value: 0 };
      customShaderRef.current = shader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `
        #include <common>
        uniform sampler2D uTitleMap;
        uniform float uTitleOpacity;
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D(map, vMapUv);
        diffuseColor *= sampledDiffuseColor;

        // Overlay title texture on hover with smooth fade
        if (uTitleOpacity > 0.001) {
          vec4 titleTex = texture2D(uTitleMap, vMapUv);
          diffuseColor.rgb = mix(diffuseColor.rgb, titleTex.rgb, titleTex.a * uTitleOpacity);
        }
        #endif
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        #include <dithering_fragment>
        #ifdef USE_MAP
        // Subtle rounded rectangle corner clipping (clean modern radius)
        vec2 uvNorm = abs(vMapUv - vec2(0.5)) * 2.0;
        vec2 cornerDist = max(uvNorm - vec2(0.95, 0.92), vec2(0.0)) / vec2(0.05, 0.08);
        if (length(cornerDist) > 1.0) discard;
        #endif
        `
      );
    };
  }, [titleTexture]);

  // Frame loop for rotation, hover scale, and smooth title fade-in
  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const currentRot = rotationYRef.current;
    const currentAngle = baseAngle + currentRot;

    meshRef.current.rotation.y = currentAngle;

    // Smooth 4% subtle scale up on hover
    const targetScale = hovered ? 1.04 : 1.0;
    const currentScale = meshRef.current.scale.x;
    const newScale = THREE.MathUtils.lerp(currentScale, targetScale, Math.min(1, delta * 8));
    meshRef.current.scale.set(newScale, newScale, newScale);

    // Fade in title on hover (matching SpiralShowcase style)
    const targetTitleOpacity = hovered ? 1.0 : 0.0;
    if (customShaderRef.current && customShaderRef.current.uniforms?.uTitleOpacity) {
      customShaderRef.current.uniforms.uTitleOpacity.value = THREE.MathUtils.lerp(
        customShaderRef.current.uniforms.uTitleOpacity.value,
        targetTitleOpacity,
        Math.min(1, delta * 10)
      );
    }

    // Subtle natural lightness modulation without crushing contrast
    if (materialRef.current) {
      const zPos = Math.cos(currentAngle);
      const lightness = THREE.MathUtils.lerp(0.92, 1.0, (zPos + 1.0) / 2.0);
      const hoverBoost = hovered ? 1.06 : 1.0;
      const finalFactor = lightness * hoverBoost;
      materialRef.current.color.setRGB(finalFactor, finalFactor, finalFactor);
    }
  });

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        soundFx.playHover();
      }}
      onPointerOut={() => setHovered(false)}
      onClick={(e) => {
        e.stopPropagation();
        onSelectCard(item);
      }}
    >
      <meshBasicMaterial
        ref={materialRef}
        map={texture}
        side={THREE.DoubleSide}
        transparent={true}
        onBeforeCompile={onBeforeCompile}
      />
    </mesh>
  );
}

/**
 * 3D Scene containing the Cylinder Ring of Cards
 */
function CylinderRingScene({ items, rotationYRef, onSelectVideo }) {
  const { size, camera } = useThree();
  const isMobile = size.width < 640;
  const isTablet = size.width >= 640 && size.width < 1024;

  // Sizing & Radius calibrated: tighter radius and elevated vertical positioning
  const radius = isMobile ? 1.95 : isTablet ? 2.40 : 2.75;
  const cardHeight = isMobile ? 1.05 : isTablet ? 1.25 : 1.40;
  const total = items.length;

  // Segment angle width leaving a clean gap between cards
  const thetaLength = ((2 * Math.PI) / total) * 0.88;

  // Telephoto camera perspective with cylinder raised in viewport
  useEffect(() => {
    const camY = isMobile ? 1.50 : 1.35;
    const camZ = isMobile ? 7.0 : isTablet ? 7.6 : 8.1;
    camera.fov = isMobile ? 35 : 32;
    camera.updateProjectionMatrix();
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, 0.15, 0);
  }, [camera, isMobile, isTablet]);

  return (
    <group position={[0, 0.22, 0]}>
      {items.map((item, index) => (
        <CurvedCylinderCard
          key={item.id || index}
          item={item}
          index={index}
          total={total}
          radius={radius}
          cardHeight={cardHeight}
          thetaLength={thetaLength}
          rotationYRef={rotationYRef}
          onSelectCard={(clickedItem) => {
            soundFx.playClick();
            onSelectVideo(clickedItem);
          }}
        />
      ))}
    </group>
  );
}

/**
 * Main CylindricalFilmsCarousel Component
 * Featuring free continuous smooth scrolling without magnetic snapping
 */
export default function CylindricalFilmsCarousel({ data = [], onSelect, className = "" }) {
  const containerRef = useRef(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const rotationYRef = useRef(0);
  const targetRotationRef = useRef(0);

  // Pad items array to at least 6 items for a full 360° circular loop
  const items = useMemo(() => {
    if (!data || data.length === 0) return [];
    if (data.length >= 6) return data;
    const duplicated = [...data];
    while (duplicated.length < 6) {
      duplicated.push(...data.map((d, i) => ({ ...d, id: `${d.id}-dup-${duplicated.length + i}` })));
    }
    return duplicated.slice(0, Math.max(6, Math.ceil(6 / data.length) * data.length));
  }, [data]);

  // Physics tracking for free continuous smooth scrolling
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const dragStartRot = useRef(0);
  const dragDistance = useRef(0);
  const lastX = useRef(0);
  const lastTime = useRef(0);
  const velocity = useRef(0);
  const isInteracting = useRef(false);

  // Continuous frame loop for silky smooth damping (no snapping)
  useEffect(() => {
    let animId;
    let prevTime = performance.now();

    const animateLoop = (now) => {
      const dt = Math.min(0.1, (now - prevTime) / 1000);
      prevTime = now;

      // Ambient idle drift when not interacting
      if (!isDragging.current && !isInteracting.current) {
        targetRotationRef.current -= 0.05 * dt;
      }

      // Smooth continuous damping without magnetic snapping
      rotationYRef.current = THREE.MathUtils.damp(
        rotationYRef.current,
        targetRotationRef.current,
        10,
        dt
      );

      animId = requestAnimationFrame(animateLoop);
    };

    animId = requestAnimationFrame(animateLoop);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Pointer drag events with natural inertia
  const handlePointerDown = (e) => {
    isDragging.current = true;
    isInteracting.current = true;
    dragStartX.current = e.clientX;
    dragStartRot.current = targetRotationRef.current;
    dragDistance.current = 0;
    lastX.current = e.clientX;
    lastTime.current = Date.now();
    velocity.current = 0;
  };

  const handlePointerMove = (e) => {
    if (!isDragging.current) return;
    const diff = e.clientX - dragStartX.current;
    dragDistance.current = Math.abs(diff);

    const now = Date.now();
    const dt = Math.max(1, now - lastTime.current);
    const dx = e.clientX - lastX.current;
    velocity.current = (dx / dt) * 1000;
    lastX.current = e.clientX;
    lastTime.current = now;

    // Free rotation mapping (1px = 0.0032 rad)
    targetRotationRef.current = dragStartRot.current + diff * 0.0032;
  };

  const handlePointerUp = () => {
    if (!isDragging.current) return;
    isDragging.current = false;

    // Natural physical throw inertia (NO magnetic snapping)
    const throwRot = velocity.current * 0.00045;
    targetRotationRef.current += throwRot;

    setTimeout(() => {
      isInteracting.current = false;
    }, 2000);
  };

  // Continuous smooth mouse wheel / trackpad scrolling
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const handleWheel = (e) => {
      e.preventDefault();
      const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;

      // Smooth continuous scroll increment
      targetRotationRef.current -= delta * 0.0018;
      isInteracting.current = true;

      setTimeout(() => {
        isInteracting.current = false;
      }, 2000);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, []);

  // Reset rotation
  const resetRotation = () => {
    soundFx.playClick();
    targetRotationRef.current = 0;
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    soundFx.playClick();
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  if (!items || items.length === 0) return null;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`relative w-full h-full bg-transparent text-white overflow-hidden select-none flex items-center justify-center cursor-grab active:cursor-grabbing ${className}`}
    >

      {/* WebGL Canvas rendering the Curved 3D Cylinder Ring with true color management */}
      <Canvas
        camera={{
          fov: 32,
          near: 0.1,
          far: 1000,
        }}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        className="w-full h-full"
      >
        <RenderController />
        <CylinderRingScene
          items={items}
          rotationYRef={rotationYRef}
          onSelectVideo={onSelect}
        />
      </Canvas>
    </div>
  );
}
