// All sound is synthesised with WebAudio — no files, no network. Audio only
// starts after the player's first key or click, as browsers require.

export class ValleyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  startAmbience() {
    // A slow two-note pad under occasional birdsong, all oscillators.
    const pad = (freq, detune) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      gain.gain.value = 0.016;
      osc.connect(gain).connect(this.master);
      osc.start();
    };
    pad(196, 0);
    pad(294, 4);
    pad(392, -3);
    const chirp = () => {
      if (!this.muted && Math.random() < 0.8) {
        const base = 2100 + Math.random() * 900;
        this.tone(base, 0.14, 'sine', 0.035, base * 1.3);
        this.tone(base * 1.12, 0.11, 'sine', 0.028, base * 0.9, 0.16);
      }
      this.birdTimer = setTimeout(chirp, 2600 + Math.random() * 4200);
    };
    chirp();
  }

  pickup() {
    this.tone(880, 0.22, 'sine', 0.16, 1320);
    this.tone(1760, 0.3, 'sine', 0.08, null, 0.07);
  }

  talk() {
    this.tone(520, 0.09, 'triangle', 0.1, 640);
  }

  questDone() {
    [523, 659, 784, 1046].forEach((freq, i) => this.tone(freq, 0.34, 'triangle', 0.14, null, i * 0.11));
  }

  bell() {
    // Inharmonic partials make a struck bell out of plain sines.
    [196, 294, 415, 587, 784].forEach((freq, i) => {
      this.tone(freq, 3.4 - i * 0.45, 'sine', 0.2 / (i + 1));
    });
    this.tone(98, 4.2, 'sine', 0.16);
  }

  splash() {
    this.tone(300, 0.18, 'sine', 0.06, 140);
  }

  setEngine(running, speedRatio) {
    if (!this.ctx) return;
    if (running && !this.engineOsc) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineOsc.type = 'sawtooth';
      this.engineGain.gain.value = 0.0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
    }
    if (this.engineOsc) {
      const target = running && !this.muted ? 0.028 + speedRatio * 0.03 : 0;
      this.engineGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.12);
      this.engineOsc.frequency.setTargetAtTime(58 + speedRatio * 96, this.ctx.currentTime, 0.12);
    }
  }
}
