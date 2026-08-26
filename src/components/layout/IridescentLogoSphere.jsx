import React, { useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import RenderController from '../common/RenderController';
import * as THREE from 'three';

// 3D Iridescent Logo Sphere Shader / Material Mesh
function SphereMesh({ stage }) {
  const meshRef = useRef(null);
  const ringRef = useRef(null);
  const outerRingsRef = useRef(null);

  // Load logo texture
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load('/logo.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.rotation.y += delta * 0.8;
      meshRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.15;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.5;
      ringRef.current.rotation.x += delta * 0.3;
    }
    if (outerRingsRef.current) {
      outerRingsRef.current.rotation.y -= delta * 0.4;
      outerRingsRef.current.rotation.z += delta * 0.2;
    }
  });

  return (
    <group>
      {/* Central Iridescent Logo Sphere */}
      <mesh ref={meshRef}>
        <sphereGeometry args={[1.5, 64, 64]} />
        <meshPhysicalMaterial
          map={texture}
          roughness={0.12}
          metalness={0.88}
          clearcoat={1.0}
          clearcoatRoughness={0.1}
          iridescence={1.0}
          iridescenceIOR={1.45}
          iridescenceThicknessRange={[100, 450]}
          emissive="#ffffff"
          emissiveIntensity={0.06}
          emissiveMap={texture}
        />
      </mesh>

      {/* Abstract 3D Geometric Orbitals (Prominent during Stage 2 & 3) */}
      <group ref={ringRef}>
        <mesh>
          <torusGeometry args={[2.05, 0.025, 16, 100]} />
          <meshStandardMaterial
            color="#00ffff"
            emissive="#00ffff"
            emissiveIntensity={0.8}
            wireframe={stage === 2}
          />
        </mesh>
      </group>

      <group ref={outerRingsRef}>
        <mesh rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[2.3, 0.015, 16, 100]} />
          <meshStandardMaterial
            color="#ff007f"
            emissive="#ff007f"
            emissiveIntensity={0.8}
            wireframe={stage === 2}
          />
        </mesh>
      </group>

      {/* Ambient and Dynamic Rim Lights */}
      <ambientLight intensity={1.2} />
      <pointLight position={[10, 10, 10]} intensity={2.5} color="#ffffff" />
      <pointLight position={[-10, -10, -10]} intensity={1.8} color="#00ffff" />
      <pointLight position={[0, 5, -5]} intensity={2.0} color="#ff00ff" />
    </group>
  );
}

export default function IridescentLogoSphere({ stage = 3, className = "w-44 h-44 sm:w-56 sm:h-56" }) {
  return (
    <div className={`relative ${className} pointer-events-none select-none flex items-center justify-center`}>
      {/* Outer Shimmering Radial Backlight */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-cyan-500/20 via-fuchsia-500/20 to-amber-500/20 blur-2xl animate-pulse pointer-events-none" />
      
      <Canvas
        camera={{ position: [0, 0, 4.8], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <RenderController />
        <SphereMesh stage={stage} />
      </Canvas>
    </div>
  );
}
