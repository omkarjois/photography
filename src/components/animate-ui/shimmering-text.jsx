import * as React from 'react';
import { motion } from 'framer-motion';

export function ShimmeringText({
  text = '',
  duration = 1.5,
  transition,
  wave = false,
  color = 'rgba(255, 255, 255, 0.4)',
  shimmeringColor = 'rgba(255, 255, 255, 1)',
  ...props
}) {
  const chars = (text || '').split('');
  return (
    <motion.span
      style={{
        '--shimmering-color': shimmeringColor,
        '--color': color,
        color: 'var(--color)',
        position: 'relative',
        display: 'inline-block',
        perspective: '500px',
      }}
      {...props}
    >
      {chars.map((char, i) => (
        <motion.span
          key={i}
          style={{
            display: 'inline-block',
            whiteSpace: 'pre',
            transformStyle: 'preserve-3d',
          }}
          initial={{
            ...(wave
              ? {
                  scale: 1,
                  rotateY: 0,
                }
              : {}),
            color: 'var(--color)',
          }}
          animate={{
            ...(wave
              ? {
                  x: [0, 5, 0],
                  y: [0, -5, 0],
                  scale: [1, 1.1, 1],
                  rotateY: [0, 15, 0],
                }
              : {}),
            color: ['var(--color)', 'var(--shimmering-color)', 'var(--color)'],
          }}
          transition={{
            duration,
            repeat: Infinity,
            repeatType: 'loop',
            repeatDelay: chars.length * 0.05,
            delay: (i * duration) / Math.max(1, chars.length),
            ease: 'easeInOut',
            ...transition,
          }}
        >
          {char}
        </motion.span>
      ))}
    </motion.span>
  );
}

export default ShimmeringText;
