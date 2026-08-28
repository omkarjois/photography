import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

import { cn } from "../../utils/helpers";

export function WordRotate({
  words,
  text,
  children,
  duration = 2500,
  autoRotate = false,
  isTriggered,
  as: Component = "span",
  motionProps = {
    initial: { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -14 },
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
  },
  className,
  wrapperClassName,
  ...props
}) {
  const wordList = words || (text ? [text] : (typeof children === "string" ? [children] : []));
  const [index, setIndex] = useState(0);
  const [keyCounter, setKeyCounter] = useState(0);

  // Auto rotation if enabled with interval
  useEffect(() => {
    if (!autoRotate || wordList.length <= 1) return;
    const interval = setInterval(() => {
      setIndex((prevIndex) => (prevIndex + 1) % wordList.length);
      setKeyCounter((prev) => prev + 1);
    }, duration);

    return () => clearInterval(interval);
  }, [wordList, duration, autoRotate]);

  // Trigger rotation on hover / isTriggered state change
  useEffect(() => {
    if (isTriggered !== undefined) {
      if (wordList.length === 2) {
        setIndex(isTriggered ? 1 : 0);
      } else if (isTriggered) {
        setIndex((prevIndex) => (wordList.length > 1 ? (prevIndex + 1) % wordList.length : 0));
      }
      setKeyCounter((prev) => prev + 1);
    }
  }, [isTriggered, wordList.length]);


  if (wordList.length === 0) return null;
  const currentWord = wordList[index % wordList.length];

  return (
    <div className={cn("overflow-hidden inline-block leading-normal", wrapperClassName)}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${currentWord}-${keyCounter}`}
          {...motionProps}
        >
          <Component className={cn("block", className)} {...props}>
            {currentWord}
          </Component>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default WordRotate;
