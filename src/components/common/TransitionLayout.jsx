import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { soundFx } from '../../utils/audioEffects';

// Global session flag: initial website landing should not show transition overlay over the splash screen
let isInitialLanding = true;

const TransitionLayout = ({ children }) => {
  const [isLanding] = useState(isInitialLanding);

  useEffect(() => {
    if (isLanding) {
      isInitialLanding = false;
      return;
    }

    // Hide Navbar, Menu, and Audio button during the transition
    window.dispatchEvent(new CustomEvent('page-transition-toggle', { detail: { active: true } }));
    // Ensure the 3D scene renders in the background during the transition
    window.dispatchEvent(new CustomEvent('resume-3d'));

    // Play reversed swoosh audio exactly when the circle begins expanding into the fly-through (at 2.2s)
    const flyThroughSoundTimer = setTimeout(() => {
      soundFx.playFlyThrough();
    }, 2200);

    // Re-reveal Menu and Audio controls once the explosion and delayed fade-out complete
    const timer = setTimeout(() => {
      window.dispatchEvent(new CustomEvent('page-transition-toggle', { detail: { active: false } }));
    }, 4400);

    return () => {
      clearTimeout(flyThroughSoundTimer);
      clearTimeout(timer);
      window.dispatchEvent(new CustomEvent('page-transition-toggle', { detail: { active: true } }));
      // Pause 3D rendering only when leaving the page entirely to save memory during the black screen
      window.dispatchEvent(new CustomEvent('pause-3d'));
    };
  }, [isLanding]);

  if (isLanding) {
    return (
      <motion.div
        className="w-full h-full"
        exit={{ opacity: [1, 1], transition: { duration: 1.2 } }}
        onAnimationStart={(def) => {
          if (def === 'exit') {
            soundFx.playReverseFlyThrough();
          }
        }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <>
      <motion.div
        className="w-full h-full"
        // Hold the old page mounted for exactly 1.2s during the exit choreography
        exit={{ opacity: [1, 1], transition: { duration: 1.2 } }}
        onAnimationStart={(def) => {
          if (def === 'exit') {
            soundFx.playReverseFlyThrough();
          }
        }}
      >
        {children}
      </motion.div>

      {/* OVERLAYS: Massive z-index, fixed 100vw/100vh to cover everything including Navbar */}
      <div className="fixed top-0 left-0 w-[100vw] h-[100vh] z-[99999] pointer-events-none">
        
        {/* Layer 2: Black Core (Reveals black circle dot through cutout) */}
        <motion.div
          className="absolute inset-0 bg-black pointer-events-none"
          initial={{ opacity: 1 }}
          animate={{
            opacity: [1, 1, 0, 0],
          }}
          transition={{
            duration: 4.6,
            // Holds solid black through the entire explosion expansion, fading out only at the very end
            times: [0, 0.86, 0.98, 1],
            ease: "easeInOut"
          }}
          exit={{
            opacity: [0, 0, 1],
            transition: { 
              duration: 1.2, 
              times: [0, 0.5, 1], 
              ease: "easeInOut" 
            }
          }}
        />

        {/* Layer 2.5: Brand Logo inside the Black Circle */}
        <motion.div
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{
            // Pulses with the 150px circle (0 to 0.48), then fades out immediately as circle starts expanding (0.48 to 0.54)
            opacity: [1, 1, 1, 1, 1, 0, 0],
            scale: [1.0, 1.10, 0.947, 1.067, 1.0, 1.3, 1.5],
          }}
          transition={{
            duration: 4.6,
            times: [0, 0.12, 0.24, 0.36, 0.48, 0.54, 1],
            ease: ["easeInOut", "easeInOut", "easeInOut", "easeInOut", "easeOut", "easeOut"]
          }}
          exit={{
            // Stays completely invisible until the reverse zoom reaches 150px size
            opacity: [0, 0, 1],
            scale: [0.7, 0.7, 1.0],
            transition: {
              duration: 1.2,
              times: [0, 0.90, 1],
              ease: "easeOut"
            }
          }}
        >
          <img
            src="/images/logo.png"
            alt="Logo"
            className="w-[102px] h-[102px] md:w-[114px] md:h-[114px] object-contain brightness-125 select-none drop-shadow-[0_0_20px_rgba(255,255,255,0.5)]"
          />
        </motion.div>

        {/* Layer 3: White Curtain with Circular Knockout Stencil Mask */}
        <motion.div
          className="absolute inset-0 bg-white pointer-events-none"
          style={{
            WebkitMaskImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='49.5' fill='black'/%3E%3C/svg%3E\"), linear-gradient(#fff, #fff)",
            WebkitMaskPosition: "center, center",
            WebkitMaskRepeat: "no-repeat, no-repeat",
            WebkitMaskComposite: "xor",
            maskImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='49.5' fill='black'/%3E%3C/svg%3E\"), linear-gradient(#fff, #fff)",
            maskPosition: "center, center",
            maskRepeat: "no-repeat, no-repeat",
            maskComposite: "exclude",
            willChange: "mask-size, -webkit-mask-size",
          }}
          initial={{
            opacity: 1,
            WebkitMaskSize: "150px 150px, 100% 100%",
            maskSize: "150px 150px, 100% 100%"
          }}
          animate={{
            // Idle state: 150px Circle pulses smoothly between 142px and 165px, then launches explosion to 7500px
            WebkitMaskSize: [
              "150px 150px, 100% 100%",
              "165px 165px, 100% 100%",
              "142px 142px, 100% 100%",
              "160px 160px, 100% 100%",
              "150px 150px, 100% 100%",
              "7500px 7500px, 100% 100%"
            ],
            maskSize: [
              "150px 150px, 100% 100%",
              "165px 165px, 100% 100%",
              "142px 142px, 100% 100%",
              "160px 160px, 100% 100%",
              "150px 150px, 100% 100%",
              "7500px 7500px, 100% 100%"
            ],
            opacity: [1, 1, 1, 0],
          }}
          transition={{
            WebkitMaskSize: {
              duration: 4.6,
              times: [0, 0.12, 0.24, 0.36, 0.48, 1], // Idle pulse from 0 to 2.2s, then massive explosion
              ease: ["easeInOut", "easeInOut", "easeInOut", "easeInOut", [0.75, 0, 1, 1]]
            },
            maskSize: {
              duration: 4.6,
              times: [0, 0.12, 0.24, 0.36, 0.48, 1],
              ease: ["easeInOut", "easeInOut", "easeInOut", "easeInOut", [0.75, 0, 1, 1]]
            },
            opacity: {
              duration: 4.6,
              times: [0, 0.48, 0.98, 1],
              ease: "linear"
            }
          }}
          exit={{
            opacity: 1,
            // Reverse Fly-Through: Camera pulls backward out of the current page into the 150px circle
            WebkitMaskSize: ["7500px 7500px, 100% 100%", "150px 150px, 100% 100%"],
            maskSize: ["7500px 7500px, 100% 100%", "150px 150px, 100% 100%"],
            transition: {
              duration: 1.2,
              ease: [0.16, 1, 0.3, 1] // Smooth cinematic deceleration pull-back
            }
          }}
        />

      </div>
    </>
  );
};

export default TransitionLayout;
