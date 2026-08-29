import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';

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
};

/**
 * Dedicated TreeModel component loaded from /public/3d_models/tree.glb
 * Statically grounded and motionless in the center of the helix
 */
export default function TreeModel({
  position = TREE_CONFIG.position,
  rotation = TREE_CONFIG.rotation,
  scale = TREE_CONFIG.scale,
  ...props
}) {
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

  return (
    <group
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
