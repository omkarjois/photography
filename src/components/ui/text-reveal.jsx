import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

import { cn } from "../../utils/helpers";

export const TextReveal = ({
  children,
  text,
  className,
  textClassName,
  as: ElementTag = "div",
  progress: externalProgress,
  containerRef,
  offset = ["start 0.95", "start 0.2"],
  range = [0, 1],
  baseOpacity = 0.25,
  ...props
}) => {
  const sectionRef = useRef(null);

  const { scrollYProgress: internalProgress } = useScroll({
    target: sectionRef,
    ...(containerRef ? { container: containerRef } : {}),
    offset,
  });

  const scrollProgress = externalProgress || internalProgress;
  const rawContent = text || (typeof children === "string" ? children : "");

  if (!rawContent) return null;

  const words = rawContent.split(" ");
  const [rangeStart, rangeEnd] = range;
  const rangeSpan = rangeEnd - rangeStart;

  return (
    <ElementTag
      ref={sectionRef}
      className={cn("relative z-0 text-left", className)}
      {...props}
    >
      <span
        className={cn(
          "inline-flex flex-wrap items-baseline justify-start text-left text-white/20 select-none",
          textClassName
        )}
      >
        {words.map((word, i) => {
          const start = rangeStart + (i / words.length) * rangeSpan;
          const end = rangeStart + ((i + 1) / words.length) * rangeSpan;
          return (
            <Word
              key={i}
              progress={scrollProgress}
              range={[start, end]}
              baseOpacity={baseOpacity}
              isFirst={i === 0}
            >
              {word}
            </Word>
          );
        })}
      </span>
    </ElementTag>
  );
};

const Word = React.memo(({ children, progress, range, baseOpacity = 0.25, isFirst = false }) => {
  const opacity = useTransform(progress, range, [baseOpacity, 1]);
  return (
    <span className={cn("relative inline-block mr-[0.24em] my-[0.04em]", isFirst && "ml-0")}>
      <span className="absolute inset-0 select-none pointer-events-none" style={{ opacity: baseOpacity }}>
        {children}
      </span>
      <motion.span style={{ opacity }} className="relative text-white">
        {children}
      </motion.span>
    </span>
  );
});

Word.displayName = "Word";

export default React.memo(TextReveal);

