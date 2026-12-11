// Âm thanh tối thiểu cho greybox M1: tổng hợp bằng WebAudio, không file.
// Phase 4 sẽ thay bằng catalog đầy đủ (07-asset-list.md §7–8).

export function createSfx() {
  let ctx = null, master = null, rotorGain = null, windGain = null, alarmTimer = null;

  function noiseBuffer(seconds = 2) {
    const b = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function loopNoise(freq, q, gain) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(); src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(master); src.start();
    return { g, f };
  }

  return {
    /** Gọi trong một user gesture (click START). */
    start() {
      if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.6; master.connect(ctx.destination);
      // rotor: noise băng hẹp + hum 92 Hz
      const r = loopNoise(180, 1.2, 0.0);
      rotorGain = r.g;
      const hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 92;
      const hf = ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 300;
      const hg = ctx.createGain(); hg.gain.value = 0.0;
      hum.connect(hf).connect(hg).connect(master); hum.start();
      this._hum = hg;
      windGain = loopNoise(500, 0.4, 0.0).g;
    },
    /** level 0..1 — B4 to hơn. */
    setRotor(level) {
      if (!ctx) return;
      rotorGain.gain.setTargetAtTime(0.10 * level, ctx.currentTime, 0.3);
      this._hum.gain.setTargetAtTime(0.025 * level, ctx.currentTime, 0.3);
    },
    setWind(level) { if (ctx) windGain.gain.setTargetAtTime(0.05 * level, ctx.currentTime, 0.5); },
    beep(freq = 880, dur = 0.08, type = 'square', vol = 0.08, when = 0) {
      if (!ctx) return;
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
    },
    sweep(f0, f1, dur, vol = 0.05) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
    },
    /** M1.4: tiếng chụp ảnh — 2 cú click noise ngắn (màn trập) */
    shutter() {
      if (!ctx) return;
      const buf = noiseBuffer(0.05);
      for (const [when, vol] of [[0, 0.22], [0.07, 0.14]]) {
        const t = ctx.currentTime + when;
        const s = ctx.createBufferSource(); s.buffer = buf;
        const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
        const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
        s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.05);
      }
    },
    /** Pause menu: dừng toàn bộ âm thanh (kể cả loop rotor/gió) mà không mất trạng thái. */
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    ui() { this.beep(1200, 0.05, 'square', 0.05); },
    tick(fast) { this.beep(fast ? 1400 : 1000, 0.03, 'square', fast ? 0.07 : 0.04); },
    anomaly() { this.beep(660, 0.12, 'square', 0.07); this.beep(990, 0.12, 'square', 0.07, 0.16); },
    lock() { for (let i = 0; i < 3; i++) this.beep(1760, 0.06, 'sine', 0.08, i * 0.09); },
    hotspot() { this.beep(523, 0.2, 'triangle', 0.1); this.beep(784, 0.3, 'triangle', 0.1, 0.22); },
    /** M1.5: phát hiện vết nứt — beep trầm + âm lock */
    defect() { this.beep(220, 0.35, 'sawtooth', 0.07); for (let i = 0; i < 3; i++) this.beep(1760, 0.06, 'sine', 0.08, 0.4 + i * 0.09); },
    remind() { this.beep(880, 0.06, 'sine', 0.04); },
    /** M1.6: khói che mục tiêu — noise trầm bùng lên rồi tắt */
    smoke() {
      if (!ctx) return;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = noiseBuffer(0.9);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.8);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + 0.9);
    },
    /** M1.6: mất khoá mục tiêu */
    lost() { this.beep(520, 0.12, 'square', 0.06); this.beep(330, 0.2, 'square', 0.06, 0.14); },
    /** M1.6: thả tracking bug — click chip + 2 nốt cao */
    bug() { this.beep(2400, 0.045, 'sine', 0.07); this.beep(1800, 0.05, 'sine', 0.06, 0.06); },
    alarm(on) {
      if (!ctx) return;
      clearInterval(alarmTimer); alarmTimer = null;
      if (on) {
        let hi = false;
        const fire = () => { hi = !hi; this.beep(hi ? 880 : 660, 0.24, 'square', 0.06); };
        fire(); alarmTimer = setInterval(fire, 260);
      }
    },
  };
}
