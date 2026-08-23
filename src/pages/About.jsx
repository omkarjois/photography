import React from 'react';
import profileImg from '../assets/Omkar.jpg';
import SEO from '../components/common/SEO';

export default function About() {
  return (
    <div className="relative w-full min-h-screen text-white flex flex-col justify-end overflow-hidden animate-[fadeIn_0.8s_ease-out] bg-[#050505]">
      <SEO 
        title="About Omkar Jois | Wildlife Photographer" 
        description="Learn more about Omkar Jois, a wildlife and landscape photographer documenting nature and expeditions across 15+ countries." 
        path="/about" 
      />

      {/* Dynamic Background Gradients: Heavily blurred version of the image */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none bg-[#050505]">
        <img
          src={profileImg}
          alt=""
          className="w-full h-full object-cover blur-[120px] opacity-60 scale-125 transform"
        />
        <div className="absolute inset-0 bg-[#050505]/60" />
      </div>

      {/* Hero Image properly masked to blend flawlessly */}
      <div className="absolute inset-0 flex items-center justify-center z-0 pointer-events-none mt-12">
        <div className="relative w-[100vw] h-[100vh]">
          <img
            src={profileImg}
            alt="Omkar Jois"
            className="w-full h-full object-cover object-top md:object-center opacity-90"
            style={{
              maskImage: 'radial-gradient(ellipse at center, black 75%, transparent 90%)',
              WebkitMaskImage: 'radial-gradient(ellipse at center, black 10%, transparent 90%)'
            }}
          />
        </div>
      </div>

      {/* Content Overlay with Upward Dark Gradient */}
      <div className="relative z-10 w-full mt-auto">
        <div className="w-full pt-64 pb-12 md:pb-20 px-6 md:px-12 lg:px-24 bg-gradient-to-t from-[#050505] via-[#050505]/75 to-transparent flex items-center justify-center">
          <div className="max-w-3xl text-center">
            <span className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase block mb-3">
              The Artist & Photographer
            </span>

            <p className="text-white/90 text-sm md:text-base lg:text-lg leading-relaxed mb-8 font-light drop-shadow-md max-w-2xl mx-auto">
              I am not great with words. That's why I take photos. For over a decade, I have been traversing the deepest jungles and the most arid landscapes to document the raw, unfiltered essence of the natural world. My work is less about capturing an animal and more about capturing a moment—a fleeting interaction, the dramatic play of light, or the silent gaze of the wild.
            </p>

            {/* Stats Section */}
            <div className="flex gap-8 md:gap-16 justify-center border-t border-white/10 pt-8 max-w-lg mx-auto">
              <div>
                <h4 className="text-3xl md:text-5xl font-light tracking-tight mb-1 text-white">10+</h4>
                <p className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase">Years Exp</p>
              </div>
              <div>
                <h4 className="text-3xl md:text-5xl font-light tracking-tight mb-1 text-white">15</h4>
                <p className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase">Countries</p>
              </div>
              <div>
                <h4 className="text-3xl md:text-5xl font-light tracking-tight mb-1 text-white">3</h4>
                <p className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase">Awards</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}






