// SCRAPWORKS — WebAudio sound engine. No external assets: everything is
// synthesized from oscillators and noise buffers. Loaded as a classic script
// before the ES module bundle, so it publishes a single global: `Audio`.
//
//   Audio.init()        — lazily create the AudioContext (call on first gesture)
//   Audio.blip(freq)    — short UI/spawn chirp
//   Audio.crash(power)  — metallic junk collision, 0..1 intensity
//   Audio.boom()        — low explosion thump with debris sizzle
//   Audio.splash()      — filtered noise burst with a downward sweep
//   Audio.muteToggle()  — flip mute, returns state object
//   Audio.tick(dt)      — per-frame hook (reserved; no-op)
(function (global) {
  'use strict';

  let ctx = null;          // AudioContext, created on first user gesture
  let master = null;       // master gain node
  let noiseBuffer = null;  // 2s of white noise, reused by every noise voice
  let muted = false;
  let unlocked = false;

  const NOISE_SECONDS = 2;

  // --- internals -----------------------------------------------------------

  function makeNoiseBuffer(context) {
    const len = Math.floor(context.sampleRate * NOISE_SECONDS);
    const buffer = context.createBuffer(1, len, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function noiseSource(when) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.start(when);
    return src;
  }

  function env(gainNode, when, attack, decay, peak) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, when);
    g.linearRampToValueAtTime(peak, when + attack);
    g.exponentialRampToValueAtTime(0.0001, when + attack + decay);
  }

  function stopAt(nodes, when) {
    for (const n of nodes) {
      try { n.stop(when); } catch (e) { /* already stopped */ }
    }
  }

  // One short lived metallic clang: a detuned pair of square oscillators
  // through a bandpass that rings down.
  function clang(when, baseFreq, peak, decay) {
    const out = ctx.createGain();
    out.connect(master);

    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 8;
    band.frequency.setValueAtTime(baseFreq * 2, when);
    band.frequency.exponentialRampToValueAtTime(baseFreq * 0.6, when + decay);
    band.connect(out);

    const oscs = [];
    for (let i = 0; i < 2; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = baseFreq * (i === 0 ? 1 : 1.48);
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 1 : 0.4;
      osc.connect(g).connect(band);
      osc.start(when);
      oscs.push(osc);
    }

    env(out, when, 0.004, decay, peak);
    stopAt(oscs, when + decay + 0.05);
  }

  // --- public voices -------------------------------------------------------

  function blip(freq) {
    if (!ctx || muted) return;
    const when = ctx.currentTime;
    const f = typeof freq === 'number' && freq > 0 ? freq : 660;

    const out = ctx.createGain();
    out.connect(master);
    env(out, when, 0.005, 0.09, 0.18);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f, when);
    osc.frequency.exponentialRampToValueAtTime(f * 1.6, when + 0.08);
    osc.connect(out);
    osc.start(when);
    osc.stop(when + 0.14);
  }

  function crash(power) {
    if (!ctx || muted) return;
    const p = Math.min(1, Math.max(0.05, typeof power === 'number' ? power : 0.5));
    const when = ctx.currentTime;

    // A handful of detuned clangs, tighter together as the hit gets harder.
    const hits = 2 + Math.round(p * 3);
    for (let i = 0; i < hits; i++) {
      const t = when + Math.random() * 0.05 * p;
      clang(t, 180 + Math.random() * 900, 0.05 + 0.16 * p, 0.12 + 0.2 * Math.random());
    }

    // Underneath: a burst of filtered noise for the gravel/scrape part.
    const out = ctx.createGain();
    out.connect(master);
    env(out, when, 0.003, 0.22 + 0.25 * p, 0.10 + 0.20 * p);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    hp.connect(out);

    const src = noiseSource(when);
    src.connect(hp);
    stopAt([src], when + 0.55);
  }

  function boom() {
    if (!ctx || muted) return;
    const when = ctx.currentTime;

    // Sub thump: sine sweeping 120 -> 30 Hz.
    const out = ctx.createGain();
    out.connect(master);
    env(out, when, 0.005, 0.7, 0.9);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, when);
    sub.frequency.exponentialRampToValueAtTime(30, when + 0.5);
    sub.connect(out);
    sub.start(when);
    stopAt([sub], when + 0.85);

    // Debris sizzle: lowpassed noise tail.
    const sOut = ctx.createGain();
    sOut.connect(master);
    env(sOut, when + 0.03, 0.02, 0.9, 0.25);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, when);
    lp.frequency.exponentialRampToValueAtTime(220, when + 0.9);
    lp.connect(sOut);

    const src = noiseSource(when + 0.03);
    src.connect(lp);
    stopAt([src], when + 1.1);
  }

  function splash() {
    if (!ctx || muted) return;
    const when = ctx.currentTime;

    // Body: bandpassed noise sweeping down, like water collapsing.
    const out = ctx.createGain();
    out.connect(master);
    env(out, when, 0.01, 0.45, 0.35);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(2600, when);
    bp.frequency.exponentialRampToValueAtTime(320, when + 0.4);
    bp.connect(out);

    const src = noiseSource(when);
    src.connect(bp);
    stopAt([src], when + 0.55);

    // Droplet sparkle: three quick high blips.
    for (let i = 0; i < 3; i++) {
      const t = when + 0.06 + i * 0.05 + Math.random() * 0.02;
      const g = ctx.createGain();
      g.connect(master);
      env(g, t, 0.003, 0.06, 0.06);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 1200 + Math.random() * 1800;
      osc.connect(g);
      osc.start(t);
      osc.stop(t + 0.08);
    }
  }

  function muteToggle() {
    muted = !muted;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.02);
    }
    return { muted };
  }

  function init() {
    if (unlocked) return;
    const AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.8;
    master.connect(ctx.destination);
    noiseBuffer = makeNoiseBuffer(ctx);
    unlocked = true;
    if (ctx.state === 'suspended') ctx.resume();
  }

  // --- exported API --------------------------------------------------------

  const Audio = {
    init,
    blip,
    crash,
    boom,
    splash,
    muteToggle,
    tick: function tick(dt) { /* reserved for future per-frame audio work */ },
    get muted() { return muted; },
  };

  global.Audio = Audio;
})(typeof window !== 'undefined' ? window : this);
