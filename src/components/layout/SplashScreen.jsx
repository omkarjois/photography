import React from 'react';
import { motion } from 'framer-motion';

export default function SplashScreen() {
  return (
    <motion.div
      key="splash-screen"
      initial={{ opacity: 1 }}
      exit={{ 
        opacity: 0, 
        transition: { duration: 0.8, ease: [0.19, 1, 0.22, 1] } 
      }}
      className="fixed inset-0 z-[100] bg-black flex flex-col justify-center items-center text-white pointer-events-auto select-none"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.9, ease: [0.19, 1, 0.22, 1] }}
        className="flex flex-col items-center text-center px-6"
      >
        <img
          src="/logo.png"
          alt="Omkar Jois Logo"
          className="w-16 h-16 md:w-20 md:h-20 object-contain mb-6"
        />

        <h1 className="text-xs md:text-sm font-light tracking-[0.4em] uppercase text-white/90">
          Omkar Jois Photography
        </h1>
      </motion.div>
    </motion.div>
  );
}
