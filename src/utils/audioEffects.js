// Web Audio API high-fidelity micro-interaction sound synthesizer with deep acoustics
class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastHoverTime = 0;
    this.lastClickTime = 0;
    this.hasUserInteracted = false;
    this.swooshForwardBuffer = null;
    this.swooshReverseBuffer = null;
    this.isSwooshLoading = false;

    // Listen for any user gesture to safely unlock audio context and warm audio assets
    if (typeof window !== 'undefined') {
      const unlockAudio = () => {
        this.hasUserInteracted = true;
        this.unlock();
        this.loadSwooshAudio();
        window.removeEventListener('click', unlockAudio, { capture: true });
        window.removeEventListener('pointerdown', unlockAudio, { capture: true });
        window.removeEventListener('pointermove', unlockAudio, { capture: true });
        window.removeEventListener('mousemove', unlockAudio, { capture: true });
        window.removeEventListener('touchstart', unlockAudio, { capture: true });
        window.removeEventListener('keydown', unlockAudio, { capture: true });
      };

      window.addEventListener('click', unlockAudio, { capture: true, once: false });
      window.addEventListener('pointerdown', unlockAudio, { capture: true, once: false });
      window.addEventListener('pointermove', unlockAudio, { capture: true, once: false });
      window.addEventListener('mousemove', unlockAudio, { capture: true, once: false });
      window.addEventListener('touchstart', unlockAudio, { capture: true, once: false });
      window.addEventListener('keydown', unlockAudio, { capture: true, once: false });


      // Audio context and assets will warm on first user gesture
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

  // Preload and decode swoosh_deep.mp3 into forward and reversed PCM AudioBuffers with zero leading latency
  async loadSwooshAudio() {
    if (this.swooshForwardBuffer || this.isSwooshLoading || typeof window === 'undefined') return;
    this.isSwooshLoading = true;

    try {
      this.init();
      const response = await fetch('/audio/swoosh_deep.mp3');
      const arrayBuffer = await response.arrayBuffer();

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const ctx = this.ctx || (AudioCtx ? new AudioCtx() : null);
      if (!ctx) return;

      const rawBuffer = await ctx.decodeAudioData(arrayBuffer);

      // Detect and trim leading dead air / silence threshold for instant acoustic impact
      const channel0 = rawBuffer.getChannelData(0);
      let startIndex = 0;
      for (let i = 0; i < channel0.length; i++) {
        if (Math.abs(channel0[i]) > 0.002) {
          // Found attack transient - keep 10ms pre-roll to prevent pop
          startIndex = Math.max(0, i - Math.floor(rawBuffer.sampleRate * 0.01));
          break;
        }
      }

      const trimmedLength = rawBuffer.length - startIndex;
      const numChannels = rawBuffer.numberOfChannels;
      const trimmedBuffer = ctx.createBuffer(
        numChannels,
        trimmedLength,
        rawBuffer.sampleRate
      );

      for (let c = 0; c < numChannels; c++) {
        const src = rawBuffer.getChannelData(c);
        const dest = trimmedBuffer.getChannelData(c);
        for (let i = 0; i < trimmedLength; i++) {
          dest[i] = src[startIndex + i];
        }
      }

      this.swooshForwardBuffer = trimmedBuffer;

      // Generate reversed audio buffer from trimmed buffer
      const reversed = ctx.createBuffer(
        numChannels,
        trimmedLength,
        rawBuffer.sampleRate
      );

      for (let c = 0; c < numChannels; c++) {
        const src = trimmedBuffer.getChannelData(c);
        const dest = reversed.getChannelData(c);
        for (let i = 0, j = trimmedLength - 1; i < trimmedLength; i++, j--) {
          dest[i] = src[j];
        }
      }

      this.swooshReverseBuffer = reversed;
    } catch (e) {
      console.warn('Swoosh audio buffer load:', e);
    } finally {
      this.isSwooshLoading = false;
    }
  }

  // Play audio buffer through Web Audio gain node
  playBuffer(buffer, volume = 0.65) {
    if (this.muted) return;
    this.init();
    if (!this.ctx || !buffer) return;

    try {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(volume, this.ctx.currentTime);

      source.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(0);
    } catch (e) {
      // AudioContext safe fallback
    }
  }

  // Instant forward swoosh played during the reverse fly-through (pull-back exit into 150px circle)
  playReverseFlyThrough(volume = 0.65) {
    if (this.muted) return;
    const nowMs = Date.now();
    if (this.lastReverseSwooshTime && nowMs - this.lastReverseSwooshTime < 350) return;
    this.lastReverseSwooshTime = nowMs;

    if (this.swooshForwardBuffer) {
      this.playBuffer(this.swooshForwardBuffer, volume);
    } else {
      try {
        const audio = new Audio('/audio/swoosh_deep.mp3');
        audio.volume = volume;
        audio.play().catch(() => {});
      } catch (e) {}
      this.loadSwooshAudio();
    }
  }

  // Reversed swoosh played during the forward fly-through (explosion expansion into new page)
  playFlyThrough(volume = 0.65) {
    if (this.muted) return;
    if (this.swooshReverseBuffer) {
      this.playBuffer(this.swooshReverseBuffer, volume);
    } else {
      this.loadSwooshAudio().then(() => {
        if (this.swooshReverseBuffer) {
          this.playBuffer(this.swooshReverseBuffer, volume);
        }
      });
    }
  }

  // Soft, rich acoustic haptic tick on hover
  playHover() {
    if (this.muted) return;
    this.unlock();
    const nowMs = Date.now();
    if (nowMs - this.lastHoverTime < 40) return;
    this.lastHoverTime = nowMs;

    try {
      this.init();
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      const now = this.ctx.currentTime;
      
      // Resonant bandpass filter for an elegant, crisp micro-interaction tone
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(520, now);
      filter.Q.setValueAtTime(2.5, now);

      // Low-mid warm acoustic tick
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.045);

      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

      osc.connect(gain);
      gain.connect(filter);
      filter.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.045);
    } catch (e) {
      // AudioContext policy safe fallback
    }
  }


  // Crisp, bright, high-pitched mechanical camera trigger / glass snap on click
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

      // Highpass + Peak filter for a clean, sparkling high-pitched tactile click
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(700, now);

      const peakFilter = this.ctx.createBiquadFilter();
      peakFilter.type = 'peaking';
      peakFilter.frequency.setValueAtTime(1850, now);
      peakFilter.gain.setValueAtTime(4.0, now);

      // High-pitched primary transient (1850Hz -> 920Hz)
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();

      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(1850, now);
      osc1.frequency.exponentialRampToValueAtTime(920, now + 0.032);

      gain1.gain.setValueAtTime(0.09, now);
      gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

      // High harmonic precision ping (2600Hz -> 1400Hz)
      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();

      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(2600, now + 0.002);
      osc2.frequency.exponentialRampToValueAtTime(1400, now + 0.024);

      gain2.gain.setValueAtTime(0.065, now + 0.002);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

      osc1.connect(gain1);
      osc2.connect(gain2);

      gain1.connect(filter);
      gain2.connect(filter);
      filter.connect(peakFilter);
      peakFilter.connect(this.ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.032);

      osc2.start(now + 0.002);
      osc2.stop(now + 0.024);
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
