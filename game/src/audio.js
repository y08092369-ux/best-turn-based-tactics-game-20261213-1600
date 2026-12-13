// Synthesized sound: no audio files, just oscillators and filtered noise.
// A low war-drum-and-strings pad loops under the battle; every action has
// its own short voice so a turn can be followed with eyes half closed.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return true;
  }

  tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.15, freq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
  }

  select() { this.tone(660, 0.07, 'triangle', 0.1, 880); }
  move() { this.noise(0.09, 0.05, 500); this.tone(220, 0.08, 'sine', 0.05, 180); }
  swing(ranged) {
    if (ranged) { this.noise(0.16, 0.1, 2400); this.tone(1200, 0.14, 'sawtooth', 0.04, 500); }
    else this.noise(0.12, 0.12, 1400);
  }
  hit(crit) {
    this.noise(0.14, 0.2, 700);
    this.tone(crit ? 160 : 110, 0.2, 'square', 0.14, 55);
    if (crit) this.tone(990, 0.25, 'triangle', 0.12, 1480, 0.03);
  }
  miss() { this.noise(0.18, 0.07, 3000); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.1, null, i * 0.07)); }
  fire() { this.noise(0.4, 0.18, 420); this.tone(90, 0.4, 'sawtooth', 0.1, 45); }
  shield() { this.tone(392, 0.25, 'triangle', 0.12); this.tone(587, 0.3, 'triangle', 0.1, null, 0.06); }
  poison() { this.tone(740, 0.3, 'sine', 0.09, 370); }
  levelup() { [440, 554, 659, 880].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.12, null, i * 0.09)); }
  death() { this.tone(196, 0.5, 'sawtooth', 0.1, 65); this.noise(0.35, 0.1, 300); }
  victory() { [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.14, null, i * 0.13)); }
  defeat() { [330, 262, 220, 165].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, null, i * 0.16)); }
  turn() { this.tone(494, 0.12, 'triangle', 0.09, 659); }

  // A slow minor-key loop: root-fifth pad with a soft drum on the beat.
  startMusic() {
    if (this.musicTimer || !this.ensure()) return;
    const roots = [110, 87.3, 130.8, 98];
    const tick = () => {
      if (!this.muted) {
        const root = roots[Math.floor(this.step / 4) % roots.length];
        if (this.step % 4 === 0) {
          this.tone(root, 1.9, 'triangle', 0.055);
          this.tone(root * 1.5, 1.9, 'sine', 0.04);
          this.tone(root * 2.02, 1.9, 'sine', 0.022);
        }
        if (this.step % 2 === 0) this.tone(72, 0.16, 'sine', 0.1, 48);
        const melody = [440, 0, 523, 0, 659, 587, 523, 0];
        const note = melody[this.step % melody.length];
        if (note && this.step % 8 >= 4) this.tone(note, 0.4, 'sine', 0.028);
      }
      this.step += 1;
    };
    tick();
    this.musicTimer = setInterval(tick, 480);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
