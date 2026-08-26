import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

export default function RenderController() {
  const { set } = useThree();

  useEffect(() => {
    const handlePause = () => {
      set({ frameloop: 'never' });
    };
    
    const handleResume = () => {
      set({ frameloop: 'always' });
    };

    window.addEventListener('pause-3d', handlePause);
    window.addEventListener('resume-3d', handleResume);

    return () => {
      window.removeEventListener('pause-3d', handlePause);
      window.removeEventListener('resume-3d', handleResume);
    };
  }, [set]);

  return null;
}
