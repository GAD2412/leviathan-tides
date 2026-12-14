// Procedural WebAudio: every sound is synthesised from game events; no audio files are loaded.
export function makeAudio() {
  let ctx = null, master = null, hum = null, humGain = null, muted = false;
  const ensure = () => {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    // low sea bed: filtered noise whose level follows tension
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    hum = ctx.createBufferSource(); hum.buffer = buf; hum.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    humGain = ctx.createGain(); humGain.gain.value = 0.05;
    hum.connect(lp); lp.connect(humGain); humGain.connect(master); hum.start();
    return ctx;
  };
  const tone = (f0, f1, dur, type = 'sine', vol = 0.2, delay = 0) => {
    if (!ensure() || muted) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  };
  const splash = (vol = 0.25, dur = 0.35, f = 1800) => {
    if (!ensure() || muted) return;
    const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.6;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(bp); bp.connect(g); g.connect(master); s.start();
  };
  const on = {
    cast: () => { tone(500, 160, 0.25, 'triangle', 0.08); },
    splash: (e) => splash(e.big ? 0.45 : 0.14, e.big ? 0.8 : 0.3, e.big ? 800 : 1600),
    nibble: () => tone(900, 760, 0.07, 'sine', 0.06),
    bite: () => { tone(1320, 1320, 0.12, 'square', 0.1); tone(1760, 1760, 0.14, 'square', 0.1, 0.13); },
    hook: () => { tone(220, 90, 0.2, 'sawtooth', 0.12); splash(0.2, 0.25, 900); },
    missed: () => tone(300, 140, 0.2, 'triangle', 0.08),
    telegraph: (e) => tone(e.legend ? 110 : 180, e.legend ? 70 : 140, e.legend ? 0.7 : 0.35, 'sawtooth', e.legend ? 0.14 : 0.07),
    leap: (e) => splash(e.big ? 0.5 : 0.28, e.big ? 0.9 : 0.5, e.big ? 700 : 1400),
    armor: () => { tone(900, 400, 0.18, 'square', 0.1); tone(1400, 700, 0.12, 'triangle', 0.08, 0.04); },
    lost: () => { tone(260, 70, 0.55, 'sawtooth', 0.14); },
    exhausted: () => tone(520, 700, 0.2, 'sine', 0.07),
    caught: (e) => {
      const base = e.legend ? 392 : e.entry?.isNew ? 330 : 262;
      [0, 4, 7, e.legend ? 12 : 9].forEach((s, i) => tone(base * 2 ** (s / 12), base * 2 ** (s / 12), e.legend ? 0.7 : 0.35, 'triangle', 0.13, i * (e.legend ? 0.16 : 0.1)));
      if (e.legend) tone(65, 55, 1.6, 'sine', 0.22);
    },
    landing: () => splash(0.14, 0.3, 2200),
    retrieved: () => splash(0.1, 0.18, 2400),
  };
  return {
    unlock: () => { const c = ensure(); if (c && c.state === 'suspended') c.resume(); },
    toggle: () => { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; },
    play(events) { for (const e of events) on[e.type]?.(e); },
    // sea bed swells with real line tension
    tension(r, active) { if (humGain) humGain.gain.value = 0.04 + (active ? r * 0.12 : 0); },
  };
}
