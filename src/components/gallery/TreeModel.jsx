import React, { useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/**
 * Easily adjustable tree placement parameters.
 * Fine-tune these variables to adjust the tree's position, rotation, and size.
 */
export const TREE_CONFIG = {
  // Base position in 3D world space: [X, Y, Z]
  position: [0, -6, 0],

  // Rotation in DEGREES: [X pitch, Y yaw, Z roll] (e.g., [0, 90, 0] or [0, 180, 0])
  rotation: [0, 90, 0],

  // Overall scale (can be a uniform number or [x, y, z])
  scale: 3.5,

  // Speed and direction of Y-axis rotation per scroll unit (in radians)
  rotationSpeedY: 0,

  // Slower vertical travel ratio so the tree ascends and descends gracefully
  verticalScrollFactor: 0.12,
};

/**
 * Dedicated TreeModel component loaded from /public/3d_models/tree.glb
 * Moves vertically up/down and rotates around the Y-axis in sync with the spiral scroll
 */
export default function TreeModel({
  position = TREE_CONFIG.position,
  rotation = TREE_CONFIG.rotation,
  scale = TREE_CONFIG.scale,
  scrollPosRef,
  spacing = 0.50,
  rotationSpeedY = TREE_CONFIG.rotationSpeedY ?? -0.10,
  verticalScrollFactor = TREE_CONFIG.verticalScrollFactor ?? 0.12,
  ...props
}) {
  const groupRef = useRef();
  const { scene } = useGLTF('/3d_models/tree.glb');

  // Convert rotation angles from DEGREES to RADIANS for Three.js
  const rotationInRadians = useMemo(() => {
    const [rx = 0, ry = 0, rz = 0] = Array.isArray(rotation) ? rotation : [0, 0, 0];
    return [
      (rx * Math.PI) / 180,
      (ry * Math.PI) / 180,
      (rz * Math.PI) / 180,
    ];
  }, [rotation]);

  // Clone scene so multiple instances or hot-reloads remain isolated
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        // Enable natural lighting
        if (child.material) {
          child.material.toneMapped = false;
        }
      }
    });
    return clone;
  }, [scene]);

  const uniformScale = typeof scale === 'number' ? [scale, scale, scale] : scale;
  const baseY = Array.isArray(position) ? position[1] : TREE_CONFIG.position[1];
  const posX = Array.isArray(position) ? position[0] : TREE_CONFIG.position[0];
  const posZ = Array.isArray(position) ? position[2] : TREE_CONFIG.position[2];

  const baseRotX = rotationInRadians[0];
  const baseRotY = rotationInRadians[1];
  const baseRotZ = rotationInRadians[2];

  // Move the tree up/down and rotate around Y-axis in sync with the spiral scroll position
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (scrollPosRef) {
      const currentScroll = scrollPosRef.current || 0;

      // Slower vertical travel ratio so the tree ascends and descends very subtly
      const targetY = baseY + currentScroll * spacing * verticalScrollFactor;
      groupRef.current.position.y = THREE.MathUtils.lerp(
        groupRef.current.position.y,
        targetY,
        Math.min(1, delta * 6)
      );

      // Smoothly rotate the tree on the Y axis as user scrolls up and down
      const targetRotY = baseRotY + currentScroll * rotationSpeedY;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY,
        Math.min(1, delta * 6)
      );
    }
  });

  return (
    <group
      ref={groupRef}
      position={[posX, baseY, posZ]}
      rotation={[baseRotX, baseRotY, baseRotZ]}
      scale={uniformScale}
      {...props}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

// Preload the GLTF asset so it streams immediately on load
useGLTF.preload('/3d_models/tree.glb');
