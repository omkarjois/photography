import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, ArrowLeft, ShieldCheck, KeyRound } from 'lucide-react';
import SEO from '../components/common/SEO';
import { soundFx } from '../utils/audioEffects';

export default function Login() {
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleAuthSubmit = (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Verify against new admin passcode
    if (passcode === 'Omkar2003!') {
      sessionStorage.setItem('wildlens_authenticated', 'true');
      setAuthError('');
      soundFx.playClick();
      setTimeout(() => {
        navigate('/upload');
      }, 150);
    } else {
      setAuthError('Access Denied. Invalid passcode.');
      setPasscode('');
      setIsSubmitting(false);
      soundFx.playHover();
    }
  };

  return (
    <div className="relative w-full min-h-screen bg-[#050505] text-white flex items-center justify-center px-4 md:px-6 overflow-hidden select-none">
      <SEO 
        title="Admin Portal | Omkar Jois Wildlife Photography" 
        description="Admin authentication portal for Omkar Jois Wildlife Photography." 
        path="/login" 
      />

      {/* Atmospheric Background Glow */}
      <div className="absolute w-[500px] h-[500px] bg-white/[0.02] rounded-full blur-[120px] pointer-events-none -top-24 -left-24" />
      <div className="absolute w-[400px] h-[400px] bg-white/[0.015] rounded-full blur-[100px] pointer-events-none -bottom-24 -right-24" />

      <motion.div 
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-md bg-white/[0.03] backdrop-blur-2xl border border-white/10 p-8 md:p-10 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden"
      >
        {/* Subtle top edge specular highlight */}
        <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/30 to-transparent" />

        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/15 flex items-center justify-center mb-5 text-white/80 shadow-inner">
            <Lock className="w-6 h-6 stroke-[1.5]" />
          </div>
          <span className="text-[10px] font-mono tracking-[0.3em] text-white/40 uppercase block mb-1">
            Secure Control
          </span>
          <h1 className="text-xl md:text-2xl font-light tracking-[0.2em] uppercase text-white">
            Admin Portal
          </h1>
          <p className="text-xs text-white/40 tracking-wider mt-1 font-light">
            Portfolio & Media Management
          </p>
        </div>

        <form onSubmit={handleAuthSubmit} className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[10px] font-mono tracking-[0.25em] text-white/50 uppercase font-medium">
                Admin Passcode
              </label>
              <KeyRound className="w-3.5 h-3.5 text-white/30" />
            </div>
            <input
              type="password"
              placeholder="Enter passcode"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              className="w-full bg-black/60 border border-white/15 focus:border-white/40 rounded-xl px-4 py-3.5 text-sm tracking-widest text-white placeholder-white/20 outline-none transition-all duration-300 focus:ring-1 focus:ring-white/20"
              autoFocus
            />
          </div>

          {authError && (
            <motion.div 
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-rose-400 font-light tracking-wide text-center bg-rose-500/10 border border-rose-500/20 py-2.5 px-3 rounded-xl flex items-center justify-center gap-2"
            >
              <span>{authError}</span>
            </motion.div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-white text-black font-semibold text-[11px] tracking-[0.25em] uppercase py-3.5 rounded-xl hover:bg-white/90 active:scale-[0.98] transition-all duration-300 cursor-pointer shadow-[0_0_30px_rgba(255,255,255,0.15)] flex items-center justify-center gap-2 mt-2"
          >
            <ShieldCheck className="w-4 h-4 text-black" />
            Access Dashboard
          </button>
        </form>

        <button 
          onClick={() => {
            soundFx.playClick();
            navigate('/');
          }} 
          className="w-full mt-6 text-center text-[10px] font-mono tracking-[0.25em] uppercase text-white/35 hover:text-white transition-colors duration-300 flex items-center justify-center gap-2 cursor-pointer py-2"
        >
          <ArrowLeft className="w-3 h-3" /> Back to Website
        </button>
      </motion.div>
    </div>
  );
}
