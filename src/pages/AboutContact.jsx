import React from 'react';
import GradedCardSlab from '../components/gallery/GradedCardSlab';
import SEO from '../components/common/SEO';

export default function AboutContact() {
  return (
    <div className="relative w-full h-screen bg-transparent text-white pt-16 pb-4 px-4 md:px-8 flex flex-col justify-center items-center overflow-hidden select-none">
      <SEO 
        title="About | Omkar Jois Wildlife Photography" 
        description="About wildlife photographer and documentary filmmaker Omkar Jois." 
        path="/about" 
      />

      {/* CENTERED 3D GRADED CARD SLAB */}
      <div className="relative z-10 w-full flex-1 flex items-center justify-center">
        <GradedCardSlab />
      </div>
    </div>
  );
}
