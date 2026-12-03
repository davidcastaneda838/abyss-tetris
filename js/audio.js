/* ============================================================
   ABYSS TETRIS — audio.js
   Procedural sound engine: every SFX and the deep-sea rendition
   of "Korobeiniki" (public-domain folk melody) are synthesized
   in real time with the Web Audio API. No audio files.
   ============================================================ */
"use strict";

const AudioEngine = (() => {

  let ctx = null;
  let master, sfxGain, musicGain;
  let delayNode, delayFb, delayWet;
  let noiseBuf = null;

  let muted = localStorage.getItem("abyss-tetris-muted") === "1";
  let timer = null;
  let playing = false;
  let step = 0;
  let nextTime = 0;

  /* ---------------- music data ---------------- */

  const TEMPO = 140;                 // BPM
  const STEP = 60 / TEMPO / 2;       // one eighth note, in seconds
  const LOOP_STEPS = 64;             // 8 bars of 4/4, in eighths

  // Tetris Theme A (Korobeiniki): [midi note, duration in beats], 0 = rest
  const MELODY = [
    [76, 1], [71, .5], [72, .5], [74, 1], [72, .5], [71, .5],
    [69, 1], [69, .5], [72, .5], [76, 1], [74, .5], [72, .5],
    [71, 1.5], [72, .5], [74, 1], [76, 1],
    [72, 1], [69, 1], [69, 2],
    [0, .5], [74, 1], [77, .5], [81, 1], [79, .5], [77, .5],
    [76, 1.5], [72, .5], [76, 1], [74, .5], [72, .5],
    [71, 1], [71, .5], [72, .5], [74, 1], [76, 1],
    [72, 1], [69, 1], [69, 2],
  ];

  // bass roots per bar: Em Am Em Am Dm C G Am
  const BAR_ROOTS = [40, 45, 40, 45, 38, 36, 43, 45];

  // flatten the melody into a map: eighth-step -> { n, s }
  const melodyMap = new Map();
  {
    let cur = 0;
    for (const [n, b] of MELODY) {
      const s = b * 2;
      if (n > 0) melodyMap.set(cur, { n, s });
      cur += s;
    }
  }

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------------- engine setup ---------------- */

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return;
    }
    ctx = new (window.AudioContext || window.webkitAudioContext)();

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = 0.9;
    sfxGain.connect(master);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.8;
    musicGain.connect(master);

    // dotted-eighth echo for the lead (the water column's space)
    delayNode = ctx.createDelay(1);
    delayNode.delayTime.value = STEP * 1.5;
    delayFb = ctx.createGain();
    delayFb.gain.value = 0.38;
    delayWet = ctx.createGain();
    delayWet.gain.value = 0.30;
    delayNode.connect(delayFb);
    delayFb.connect(delayNode);
    delayNode.connect(delayWet);
    delayWet.connect(musicGain);

    // shared white-noise buffer (water sounds + noise SFX)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /* ---------------- music voices ---------------- */

  // glassy sea bell: sine fundamental + inharmonic partials, soft attack
  function lead(midi, t, dur) {
    const f = mtof(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.18);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = 3400;

    // fundamental plus three shimmering partials (bell, not synth)
    const PARTIALS = [[1, 0.10], [2.01, 0.05], [3.02, 0.03], [5.03, 0.015]];
    for (const [mult, vol] of PARTIALS) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f * mult;
      const pg = ctx.createGain();
      pg.gain.value = vol;
      o.connect(pg);
      pg.connect(flt);
      o.start(t);
      o.stop(t + dur + 0.2);
    }
    // detuned pair for the shimmer
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = det;
      const dg = ctx.createGain();
      dg.gain.value = 0.05;
      o.connect(dg);
      dg.connect(flt);
      o.start(t);
      o.stop(t + dur + 0.2);
    }

    flt.connect(g);
    g.connect(musicGain);
    g.connect(delayNode);
  }

  // low triangle through a closed filter: the current under the melody
  function bass(midi, t) {
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = mtof(midi);

    const flt = ctx.createBiquadFilter();
    flt.type = "lowpass";
    flt.frequency.value = 620;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + STEP * 0.95);

    o.connect(flt);
    flt.connect(g);
    g.connect(musicGain);
    o.start(t);
    o.stop(t + STEP * 1.05);
  }

  // sonar thump instead of a kick (1 & 3, not four-on-the-floor)
  function sonar(t) {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.38, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g);
    g.connect(musicGain);
    o.start(t);
    o.stop(t + 0.28);
  }

  // bubble: noise burst swept upward through a bandpass
  function bubble(t, vol = 0.16) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(700, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + 0.12);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(bp);
    bp.connect(g);
    g.connect(musicGain);
    src.start(t);
    src.stop(t + 0.16);
  }

  // plankton shimmer on the offbeats
  function shimmer(t) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    src.connect(hp);
    hp.connect(g);
    g.connect(musicGain);
    src.start(t);
    src.stop(t + 0.07);
  }

  /* ---------------- music sequencer ---------------- */

  function schedule() {
    while (nextTime < ctx.currentTime + 0.15) {
      const s = step % LOOP_STEPS;
      const bar = Math.floor(s / 8);

      const m = melodyMap.get(s);
      if (m) lead(m.n, nextTime, m.s * STEP * 0.92);

      // rolling octave bassline
      bass(BAR_ROOTS[bar] + ((s % 2) ? 12 : 0), nextTime);

      if (s % 4 === 0) sonar(nextTime);       // pulse on 1 & 3
      if (s === 2 || s === 6) bubble(nextTime); // bubbles on 2 & 4
      if (s % 2 === 1) shimmer(nextTime);       // offbeat shimmer

      step++;
      nextTime += STEP;
    }
  }

  function startMusic() {
    ensure();
    if (playing) return;
    playing = true;
    nextTime = ctx.currentTime + 0.06;
    timer = setInterval(schedule, 40);
    schedule();
  }

  function stopMusic() {
    playing = false;
    if (timer) { clearInterval(timer); timer = null; }
  }

  /* ---------------- SFX helpers ---------------- */

  function blip(f0, f1, dur, type, vol, when = 0) {
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(f0, 1), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(sfxGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noiseHit(dur, freq, type, vol, when = 0) {
    const t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function arp(midis, gap, dur, type, vol) {
    midis.forEach((m, i) => blip(mtof(m), mtof(m) * 1.02, dur, type, vol, i * gap));
  }

  /* ---------------- SFX bank ---------------- */

  const raw = {
    move()      { blip(190, 150, 0.05, "sine", 0.09); },
    rotate()    { blip(310, 520, 0.08, "sine", 0.15); },
    hold()      { blip(480, 200, 0.12, "triangle", 0.15); },
    hardDrop()  { noiseHit(0.10, 260, "lowpass", 0.45); blip(100, 45, 0.16, "sine", 0.55); },
    lock()      { blip(150, 90, 0.07, "sine", 0.20); noiseHit(0.05, 700, "lowpass", 0.09); },
    lineClear() { blip(240, 1100, 0.24, "sine", 0.24); noiseHit(0.20, 3600, "highpass", 0.12, 0.03); },
    tetris()    { arp([72, 76, 79, 84], 0.08, 0.26, "sine", 0.26); noiseHit(0.45, 4200, "highpass", 0.16, 0.1); },
    tspin()     { blip(880, 440, 0.16, "sine", 0.22); blip(1174, 660, 0.16, "sine", 0.17, 0.06); },
    levelUp()   { arp([64, 67, 71, 76], 0.09, 0.26, "triangle", 0.30); },
    gameOver()  { blip(520, 60, 1.0, "sine", 0.35); blip(260, 45, 1.0, "triangle", 0.18, 0.06); noiseHit(0.8, 500, "lowpass", 0.20, 0.15); },
  };

  // every SFX silently no-ops until the AudioContext exists
  const sfx = {};
  for (const k of Object.keys(raw)) sfx[k] = (...a) => { if (ctx) raw[k](...a); };

  /* ---------------- public API ---------------- */

  return {
    unlock: ensure,
    get muted() { return muted; },
    setMuted(v) {
      muted = v;
      localStorage.setItem("abyss-tetris-muted", v ? "1" : "0");
      if (master) master.gain.value = v ? 0 : 1;
    },
    sfx,
    startMusic,
    stopMusic,
  };
})();
