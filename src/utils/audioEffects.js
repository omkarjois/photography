// Web Audio API high-fidelity micro-interaction sound synthesizer with deep acoustics
class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastHoverTime = 0;
    this.lastClickTime = 0;
    this.hasUserInteracted = false;

    // Listen for any user gesture to safely unlock audio context
    if (typeof window !== 'undefined') {
      const unlockAudio = () => {
        this.hasUserInteracted = true;
        this.unlock();
        window.removeEventListener('click', unlockAudio, { capture: true });
        window.removeEventListener('pointerdown', unlockAudio, { capture: true });
        window.removeEventListener('touchstart', unlockAudio, { capture: true });
        window.removeEventListener('keydown', unlockAudio, { capture: true });
      };

      window.addEventListener('click', unlockAudio, { capture: true, once: false });
      window.addEventListener('pointerdown', unlockAudio, { capture: true, once: false });
      window.addEventListener('touchstart', unlockAudio, { capture: true, once: false });
      window.addEventListener('keydown', unlockAudio, { capture: true, once: false });
    }
  }

  unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch (e) {}
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch (e) {}
      }
    }
    if (this.ctx && this.ctx.state === 'suspended' && this.hasUserInteracted) {
      this.ctx.resume().catch(() => {});
    }
  }

  // Deep, warm tactile mechanical thud on hover (like a heavy camera dial or wooden gear notch)
  playHover() {
    if (this.muted) return;
    if (!this.hasUserInteracted) return; // Prevent autoplay violation before user clicks
    const nowMs = Date.now();
    if (nowMs - this.lastHoverTime < 50) return;
    this.lastHoverTime = nowMs;

    try {
      this.init();
      if (!this.ctx || this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      
      // Lowpass filter for deep, warm low-end acoustic response
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, now);

      // Deep primary resonant oscillator
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      // Deep frequency sweep from 180Hz down to 60Hz
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.055);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

      // Sub-bass warmth pulse
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();

      subOsc.type = 'triangle';
      subOsc.frequency.setValueAtTime(95, now);
      subOsc.frequency.exponentialRampToValueAtTime(35, now + 0.045);

      subGain.gain.setValueAtTime(0.06, now);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      subOsc.connect(subGain);

      gain.connect(filter);
      subGain.connect(filter);
      filter.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.055);

      subOsc.start(now);
      subOsc.stop(now + 0.045);
    } catch (e) {
      // AudioContext policy safe fallback
    }
  }

  // Deep, rich mechanical camera shutter snap on click
  playClick() {
    if (this.muted) return;
    this.hasUserInteracted = true;
    const nowMs = Date.now();
    if (nowMs - this.lastClickTime < 35) return; // Prevent double-trigger from nested/capture events
    this.lastClickTime = nowMs;

    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(450, now);

      // Deep mechanical mirror lift
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(160, now);
      osc1.frequency.exponentialRampToValueAtTime(42, now + 0.07);

      gain1.gain.setValueAtTime(0.12, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

      // Secondary tactile curtain release
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(260, now + 0.025);
      osc2.frequency.exponentialRampToValueAtTime(70, now + 0.085);

      gain2.gain.setValueAtTime(0.08, now + 0.025);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

      osc1.connect(gain1);
      osc2.connect(gain2);

      gain1.connect(filter);
      gain2.connect(filter);
      filter.connect(this.ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.07);

      osc2.start(now + 0.025);
      osc2.stop(now + 0.085);
    } catch (e) {
      // AudioContext policy safe fallback
    }
  }

  // Soft atmospheric transition sound
  playTransition() {
    if (this.muted) return;
    try {
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.14);

      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.14);
    } catch (e) {
      // AudioContext policy safe fallback
    }
  }
}

export const soundFx = new AudioManager();
