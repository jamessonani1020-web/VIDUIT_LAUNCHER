// Web Audio API Synthesizer for Authentic Minecraft Sound FX
// Generates authentic in-engine Minecraft sounds: Block Place, Exp Orb Pickup, Level Up, and Block Break
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastClickTime = 0;
    this.expPitchIndex = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  // Authentic Minecraft Block Place Sound (Wood / Stone block impact crunch & thud)
  playBlockPlace() {
    if (!this.enabled) return;
    const now = performance.now();
    // Debounce rapid multi-triggers within 40ms to keep sounds clean
    if (now - this.lastClickTime < 40) return;
    this.lastClickTime = now;

    setTimeout(() => {
      try {
        this.init();
        if (!this.ctx) return;
        const t = this.ctx.currentTime;

        // 1. Resonant low-end impact thud (body of the block)
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(55, t + 0.08);

        oscGain.gain.setValueAtTime(0.28, t);
        oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

        osc.connect(oscGain);
        oscGain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.085);

        // 2. Texture click / crunch burst (friction of block snapping into place)
        const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
        }

        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1100, t);
        filter.Q.setValueAtTime(2.2, t);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.22, t);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);

        whiteNoise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);

        whiteNoise.start(t);
        whiteNoise.stop(t + 0.036);
      } catch (e) {}
    }, 0);
  }

  // Alias playClick to playBlockPlace so button taps produce the block place sound
  playClick() {
    this.playBlockPlace();
  }

  // Authentic Minecraft Experience Orb Sound (Iconic random.orb chime ding)
  playExpGain() {
    if (!this.enabled) return;
    setTimeout(() => {
      try {
        this.init();
        if (!this.ctx) return;
        const t = this.ctx.currentTime;

        // Pitches cycle slightly higher just like picking up multiple XP orbs in Minecraft
        const basePitches = [740, 784, 830, 880, 932, 988, 1046];
        const pitch = basePitches[this.expPitchIndex % basePitches.length];
        this.expPitchIndex = (this.expPitchIndex + 1) % basePitches.length;

        // Primary bell chime
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(pitch, t);
        osc.frequency.exponentialRampToValueAtTime(pitch * 1.04, t + 0.06);

        gain.gain.setValueAtTime(0.24, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(t);
        osc.stop(t + 0.27);

        // Overtone harmonic sparkle
        const harmonic = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();

        harmonic.type = 'sine';
        harmonic.frequency.setValueAtTime(pitch * 2, t);

        hGain.gain.setValueAtTime(0.08, t);
        hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

        harmonic.connect(hGain);
        hGain.connect(this.ctx.destination);

        harmonic.start(t);
        harmonic.stop(t + 0.17);
      } catch (e) {}
    }, 0);
  }

  // Level up fanfare chime
  playLevelUp() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const startTime = this.ctx.currentTime + idx * 0.08;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.18, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.22);
      });
    } catch (e) {}
  }

  playBlockBreak() {
    if (!this.enabled) return;
    setTimeout(() => {
      try {
        this.init();
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(140, t);
        osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + 0.105);
      } catch (e) {}
    }, 0);
  }

  toggle(enabled) {
    this.enabled = typeof enabled === 'boolean' ? enabled : !this.enabled;
    return this.enabled;
  }
}

window.soundEngine = new SoundEngine();

// Auto-attach block place sound to all button taps & interactive clicks across the launcher
document.addEventListener('click', (e) => {
  const btn = e.target.closest('button, .btn, .btn-skin-action, .btn-upload-action, .btn-skin-tool, .btn-equip-toggle, .btn-inst-action, .sidebar-item, .cape-card, .user-profile-card, .skin-tab-btn, .settings-tab-btn, .inst-tab-link, .loader-pill, .cape-pill, .btn-back-to-launcher, .btn-back-to-home');
  if (btn) {
    window.soundEngine?.playBlockPlace();
  }
}, true);
