import React from 'react';
import { motion } from 'framer-motion';
import { usePageTransition } from '../../context/PageTransitionContext';

export default function PageTransitionOverlay() {
  const { stage, transitionInfo } = usePageTransition();

  // Keep overlay unmounted during IDLE and FADE_OUT so UI fade out is 100% visible
  if (stage === 'IDLE' || stage === 'FADE_OUT') return null;

  // Base canvas background color (source theme)
  const baseBg = transitionInfo.fromTheme === 'light' ? '#fbfbfb' : '#000000';

  // Target circle/fill color (destination theme)
  const circleColor = transitionInfo.toTheme === 'light' ? '#fbfbfb' : '#000000';

  return (
    <motion.div
      key="transition-overlay-canvas"
      initial={{ opacity: 1 }}
      animate={{ opacity: stage === 'FADE_IN' ? 0 : 1 }}
      transition={{
        duration: 1.4,
        ease: [0.16, 1, 0.3, 1],
      }}
      style={{ backgroundColor: baseBg }}
      className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center overflow-hidden select-none"
    >
      {/* Centered Morphing & Exploding Circle Loader */}
      {(stage === 'PULSING' || stage === 'EXPLODE' || stage === 'FADE_IN') && (
        <motion.div
          key="transition-circle"
          initial={{
            scale: 0,
            opacity: 1,
          }}
          animate={
            stage === 'PULSING'
              ? {
                  // Continuous smooth breathing pulse loop that runs until data is ready
                  scale: [0.92, 1.22, 0.92],
                  opacity: 1,
                }
              : stage === 'EXPLODE' || stage === 'FADE_IN'
              ? {
                  // Massive expansion that visibly floods the entire screen from center out
                  scale: 90,
                  opacity: 1,
                }
              : {}
          }
          transition={
            stage === 'PULSING'
              ? {
                  scale: {
                    repeat: Infinity,
                    duration: 1.0, // 1.0s per complete breathing pulse cycle
                    ease: 'easeInOut',
                  },
                }
              : stage === 'EXPLODE' || stage === 'FADE_IN'
              ? {
                  duration: 0.75,
                  ease: [0.70, 0, 0.30, 1], // Powerful, clearly visible exponential explosion
                }
              : {}
          }
          style={{
            backgroundColor: circleColor,
          }}
          className="w-20 h-20 sm:w-24 sm:h-24 rounded-full origin-center will-change-transform"
        />
      )}
    </motion.div>
  );
}
