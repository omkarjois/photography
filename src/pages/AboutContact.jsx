import React from 'react';
import GradedCardSlab from '../components/about/GradedCardSlab';
import SEO from '../components/common/SEO';

export default function AboutContact() {
  return (
    <div className="relative w-full min-h-screen bg-transparent text-white pt-24 pb-20 px-6 md:px-12 flex flex-col justify-center items-center overflow-x-hidden select-none">
      <SEO 
        title="About | Omkar Jois Wildlife Photography" 
        description="About wildlife photographer and documentary filmmaker Omkar Jois." 
        path="/about" 
      />

      {/* Top Bar "about •" Label matching Menu Typography */}
      <div className="absolute top-7 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
        <div className="px-5 py-2 rounded-full backdrop-blur-md flex items-center gap-1.5 shadow-lg">
          <span className="text-xs md:text-sm font-semibold tracking-tight text-white/90 lowercase">
            about
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-white block" />
        </div>
      </div>

      {/* CENTERED 3D GRADED CARD SLAB */}
      <div className="relative z-10 w-full flex items-center justify-center py-6">
        <GradedCardSlab />
      </div>
    </div>
  );
}
