// VIDUIT LAUNCHER PC - OFFICIAL WEBSITE SCRIPT
// Interactive Minecraft Web Audio & Real Dev UI Interactions

document.addEventListener('DOMContentLoaded', () => {
  // ==========================================
  // 1. Web Audio API - Authentic Minecraft Audio
  // ==========================================
  let audioCtx = null;

  function initAudioContext() {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  // Authentic Minecraft Block Place Sound (low pitch slide + crunch)
  function playBlockPlace() {
    try {
      initAudioContext();
      if (!audioCtx) return;
      const t = audioCtx.currentTime;

      // 1. Thud oscillator (220Hz down to 55Hz)
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.08);

      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.09);

      // 2. White noise impact crunch
      const bufferSize = audioCtx.sampleRate * 0.06;
      const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.018));
      }

      const whiteNoise = audioCtx.createBufferSource();
      whiteNoise.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, t);
      filter.Q.setValueAtTime(1.8, t);

      const noiseGain = audioCtx.createGain();
      noiseGain.gain.setValueAtTime(0.25, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      whiteNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(audioCtx.destination);
      whiteNoise.start(t);
    } catch (_) {}
  }

  // Authentic Minecraft EXP Orb Pickup Chime (random.orb)
  function playExpGain() {
    try {
      initAudioContext();
      if (!audioCtx) return;
      const t = audioCtx.currentTime;

      const pitches = [523.25, 659.25, 783.99, 1046.5];
      const baseFreq = pitches[Math.floor(Math.random() * pitches.length)];

      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * 0.95, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.05, t + 0.14);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.28, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(t);
      osc.stop(t + 0.35);
    } catch (_) {}
  }

  // Attach sound to interactive buttons
  document.querySelectorAll('a, button, .btn, .faq-question, .mockup-tab-pill').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (el.classList.contains('btn-emerald') || el.closest('.download-card') || el.hasAttribute('download')) {
        playExpGain();
      } else {
        playBlockPlace();
      }
    });
  });

  // ==========================================
  // 2. Mobile Navigation Menu Toggle
  // ==========================================
  const mobileToggle = document.querySelector('.mobile-toggle');
  const navMenu = document.querySelector('.nav-menu');

  mobileToggle?.addEventListener('click', () => {
    navMenu?.classList.toggle('mobile-active');
  });

  // ==========================================
  // 3. Interactive FAQ Accordions
  // ==========================================
  document.querySelectorAll('.faq-question').forEach((question) => {
    question.addEventListener('click', () => {
      const item = question.closest('.faq-item');
      const wasActive = item.classList.contains('active');

      // Close other open accordions in the same list
      document.querySelectorAll('.faq-item.active').forEach((other) => {
        if (other !== item) other.classList.remove('active');
      });

      if (!wasActive) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  });

  // ==========================================
  // 4. One-Click Copy to Clipboard
  // ==========================================
  document.querySelectorAll('.btn-copy').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const targetText = btn.dataset.copyText || btn.previousElementSibling?.textContent || '';
      if (!targetText) return;

      try {
        await navigator.clipboard.writeText(targetText.trim());
        const originalText = btn.textContent;
        btn.textContent = 'Copied!';
        btn.style.color = '#34d399';
        setTimeout(() => {
          btn.textContent = originalText;
          btn.style.color = '';
        }, 2000);
      } catch (_) {
        prompt('Copy command:', targetText);
      }
    });
  });

  // ==========================================
  // 5. Mockup Interactive Tab Switcher
  // ==========================================
  const tabPills = document.querySelectorAll('.mockup-tab-pill');
  const previewImg = document.getElementById('mockup-avatar-display');

  tabPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      tabPills.forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');

      const mode = pill.dataset.mode;
      if (previewImg) {
        if (mode === 'elytra') {
          previewImg.style.filter = 'drop-shadow(0 0 16px rgba(56, 189, 248, 0.6))';
        } else if (mode === 'cape') {
          previewImg.style.filter = 'drop-shadow(0 0 16px rgba(129, 140, 248, 0.6))';
        } else {
          previewImg.style.filter = 'drop-shadow(0 10px 20px rgba(0, 0, 0, 0.6))';
        }
      }
    });
  });
});

