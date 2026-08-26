import React from "react";
import { motion } from "framer-motion";
import { cn } from "../../lib/utils";

/**
 * Magic UI - BlurIn Word Component
 */
export function BlurIn({
  word,
  className,
  variant,
  duration = 0.5,
}) {
  const defaultVariants = {
    hidden: { filter: "blur(10px)", opacity: 0, y: 4 },
    visible: { filter: "blur(0px)", opacity: 1, y: 0 },
  };
  const combinedVariants = variant || defaultVariants;

  return (
    <motion.span
      initial="hidden"
      animate="visible"
      transition={{ duration, ease: [0.25, 0.4, 0.25, 1] }}
      variants={combinedVariants}
      className={cn("inline-block", className)}
    >
      {word}
    </motion.span>
  );
}

/**
 * Magic UI - BlurInByCharacter Component
 * Staggers each letter with a soft optical blur-in and translation
 */
export function BlurInByCharacter({
  text = "",
  className,
  delay = 0.035,
  duration = 0.4,
}) {
  const letters = Array.from(text);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: delay,
        delayChildren: 0.02,
      },
    },
  };

  const letterVariants = {
    hidden: {
      opacity: 0,
      filter: "blur(10px)",
      y: 6,
    },
    visible: {
      opacity: 1,
      filter: "blur(0px)",
      y: 0,
      transition: {
        duration,
        ease: [0.22, 1, 0.36, 1],
      },
    },
  };

  return (
    <motion.span
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={cn("inline-flex flex-wrap items-center", className)}
    >
      {letters.map((char, index) => (
        <motion.span
          key={`${char}-${index}`}
          variants={letterVariants}
          className="inline-block whitespace-pre"
        >
          {char}
        </motion.span>
      ))}
    </motion.span>
  );
}

export default BlurInByCharacter;
