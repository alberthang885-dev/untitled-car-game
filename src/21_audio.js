// ---------------------------------------------------------------------------
// AUDIO — fully procedural Web Audio: per-car engine voice (firing-order
// harmonics, crank lope, distortion, load-tracking filter, supercharger or EV
// whine), tyre screech, wind, surface rumble, nitro hiss, and one-shots for
// impacts, scrapes, explosions, splashes, backfires, horns and UI.
// ---------------------------------------------------------------------------
G.Audio = (() => {
  const A = { ctx: null, ready: false };
  A.muted = /[?&]mute(&|=|$)/.test(location.search); // silent test runs: open the game with ?mute
  let noiseBuf, brownBuf;

  A.unlock = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ctx = A.ctx = new AC();
    A.master = ctx.createGain(); A.master.gain.value = A.muted ? 0 : G.Save.settings.volume;
    A.comp = ctx.createDynamicsCompressor(); A.comp.threshold.value = -12; A.comp.knee.value = 8; A.comp.ratio.value = 6; A.comp.attack.value = 0.002; A.comp.release.value = 0.2;
    A.clip = ctx.createWaveShaper(); A.clip.curve = Float32Array.from({ length: 2048 }, (_, i) => { const x = i / 1023.5 - 1, a = Math.abs(x); return Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38)); }); A.master.connect(A.comp); A.comp.connect(A.clip); A.clip.connect(ctx.destination); // soft clip after the compressor: output can never exceed 1.0
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    brownBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const b = brownBuf.getChannelData(0); let last = 0; for (let i = 0; i < b.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }
    buildLoops();
    A.ready = true;
    G.events.on('settings', s => { A.master.gain.setTargetAtTime(A.muted ? 0 : s.volume, ctx.currentTime, 0.05); });
    G.events.on('wrecked', e => { if (G.Player && e.model === G.Player.dmg) A.death(); });
    G.events.on('impact', e => { if (e.self === (G.Player && G.Player.vc)) A.impact(e.strength); });
    G.events.on('carHit', e => A.impact(e.strength * 0.5, A.distGain(e.x, e.z)));
    G.events.on('explosion', e => A.explosion(e.x, e.z, e.power));
    G.events.on('splash', () => A.splash());
    G.events.on('nitro', e => { if (e.on) A.whoosh(); });
    G.events.on('land', e => { if (e.impact > 6) A.thud(Math.min(1, e.impact / 25)); });
    G.events.on('propHit', e => A.propHit(e.type, e.speed));
    G.events.on('pedHit', () => A.thud(0.35));
    G.events.on('honk', e => A.horn(0.5, A.distGain(e.x, e.z) * 0.6));
    G.events.on('shift', e => { if (e.up) A.click(0.04); });
    G.events.on('pedKilled', () => { burst(0.18, 700, 200, 'lowpass', 0.35); tone('sine', 110, 50, 0.18, 0.3); });
    G.events.on('busted', () => A.ui('back'));
    A.loadMusic();
  };

  function noiseSrc(buf = noiseBuf) { const s = A.ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(A.ctx.currentTime + Math.random() * 0.01, Math.random() * 1.5); return s; }
  function gain(v = 0) { const g = A.ctx.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q = 1) { const x = A.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  function shaper(k) { const s = A.ctx.createWaveShaper(); const n = 1024, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } s.curve = c; s.oversample = '2x'; return s; }

  function buildLoops() {
    const ctx = A.ctx;
    // ---- engine
    const E = A.eng = {};
    E.out = gain(0); E.out.connect(A.master);
    E.lp = filt('lowpass', 800, 1.6); E.shape = shaper(2.2); E.lope = gain(1);
    E.o1 = ctx.createOscillator(); E.o1.type = 'sawtooth';
    E.o2 = ctx.createOscillator(); E.o2.type = 'square';
    E.o3 = ctx.createOscillator(); E.o3.type = 'sawtooth';
    E.g1 = gain(0.5); E.g2 = gain(0.3); E.g3 = gain(0.25);
    E.o1.connect(E.g1); E.o2.connect(E.g2); E.o3.connect(E.g3);
    E.mix = gain(1); E.g1.connect(E.mix); E.g2.connect(E.mix); E.g3.connect(E.mix);
    E.mix.connect(E.shape); E.shape.connect(E.lope); E.lope.connect(E.lp); E.body = filt('peaking', 85, 0.9); E.body.gain.value = 6; E.lp.connect(E.body); E.body.connect(E.out); // body: low-end thump so it feels heavy
    E.lfo = ctx.createOscillator(); E.lfo.type = 'sine'; E.lfoG = gain(0); E.lfo.connect(E.lfoG); E.lfoG.connect(E.lope.gain);
    E.whine = ctx.createOscillator(); E.whine.type = 'sine'; E.whineG = gain(0); E.whine.connect(E.whineG); E.whineG.connect(E.out);
    E.whine2 = ctx.createOscillator(); E.whine2.type = 'triangle'; E.whine2G = gain(0); E.whine2.connect(E.whine2G); E.whine2G.connect(E.out);
    E.intake = noiseSrc(); E.intakeF = filt('bandpass', 1400, 1.2); E.intakeG = gain(0); E.intake.connect(E.intakeF); E.intakeF.connect(E.intakeG); E.intakeG.connect(E.out);
    // a richer firing wave for the main voice: strong low harmonics, falling off like a real exhaust pulse
    { const n = 24, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = (k % 2 ? 1 : 0.55) / Math.pow(k, 1.15) * (k === 2 ? 1.4 : 1); E.o2.setPeriodicWave(ctx.createPeriodicWave(re, im)); }
    // exhaust pipe resonance: two formants and a short feedback comb so the note has a "pipe" to it
    E.fA = filt('peaking', 240, 2.2); E.fA.gain.value = 7; E.fB = filt('peaking', 720, 3); E.fB.gain.value = 4;
    E.body.disconnect(); E.body.connect(E.fA); E.fA.connect(E.fB); E.fB.connect(E.out);
    E.comb = ctx.createDelay(0.05); E.comb.delayTime.value = 0.0045; E.combG = gain(0.32); E.fB.connect(E.comb); E.comb.connect(E.combG); E.combG.connect(E.comb); E.combG.connect(E.out);
    // breathing: air pushed in and out once per firing. Noise through bandpasses, its level pulsed by an oscillator at the firing rate
    E.pulse = ctx.createOscillator(); E.pulse.type = 'sine'; E.pulseD = gain(0); E.pulse.connect(E.pulseD);
    E.breathIn = noiseSrc(); E.breathInF = filt('bandpass', 1100, 0.9); E.breathInG = gain(0); E.breathIn.connect(E.breathInF); E.breathInF.connect(E.breathInG); E.breathInG.connect(E.out); E.pulseD.connect(E.breathInG.gain);
    E.breathEx = noiseSrc(brownBuf); E.breathExF = filt('bandpass', 180, 1.1); E.breathExG = gain(0); E.breathEx.connect(E.breathExF); E.breathExF.connect(E.breathExG); E.breathExG.connect(E.out); E.pulseD.connect(E.breathExG.gain);
    // turbo: a spooling whistle that lags behind the throttle
    E.turbo = ctx.createOscillator(); E.turbo.type = 'sine'; E.turboG = gain(0); E.turbo.connect(E.turboG); E.turboG.connect(E.out); E.spool = 0; E.lastThr = 0; E.popT = 0;
    for (const o of [E.o1, E.o2, E.o3, E.lfo, E.whine, E.whine2, E.pulse, E.turbo]) o.start();
    // ---- tyres, wind, surface, scrape, nitro hiss
    const L = A.loop = {};
    const loop = (src, f, g) => { src.connect(f[0]); for (let i = 0; i < f.length - 1; i++) f[i].connect(f[i + 1]); f[f.length - 1].connect(g); g.connect(A.master); return g; };
    L.tireF = filt('bandpass', 1100, 3.5); L.tireF2 = filt('peaking', 2300, 4); L.tireF2.gain.value = 9; L.tire = loop(noiseSrc(), [L.tireF, L.tireF2], gain(0));
    L.windF = filt('lowpass', 600, 0.6); L.wind = loop(noiseSrc(), [L.windF], gain(0));
    L.rumbleF = filt('lowpass', 260, 0.8); L.rumble = loop(noiseSrc(), [L.rumbleF], gain(0));
    L.scrapeF = filt('bandpass', 3200, 2.5); L.scrape = loop(noiseSrc(), [L.scrapeF], gain(0));
    L.hissF = filt('highpass', 2600, 0.7); L.hiss = loop(noiseSrc(), [L.hissF], gain(0));
    L.ambF = filt('lowpass', 220, 0.7); L.amb = loop(noiseSrc(brownBuf), [L.ambF], gain(0.05));
    // horn (player)
    A.hornO1 = ctx.createOscillator(); A.hornO1.type = 'square'; A.hornO1.frequency.value = 415;
    A.hornO2 = ctx.createOscillator(); A.hornO2.type = 'square'; A.hornO2.frequency.value = 523;
    A.hornF = filt('lowpass', 1800, 1); A.hornG = gain(0);
    A.hornO1.connect(A.hornF); A.hornO2.connect(A.hornF); A.hornF.connect(A.hornG); A.hornG.connect(A.master); A.hornO1.start(); A.hornO2.start();
    // police siren voice (wail / yelp via LFO on pitch)
    A.sirenO = ctx.createOscillator(); A.sirenO.type = 'sawtooth'; A.sirenO.frequency.value = 950;
    A.sirenL = ctx.createOscillator(); A.sirenL.frequency.value = 0.45; A.sirenLG = gain(380); A.sirenL.connect(A.sirenLG); A.sirenLG.connect(A.sirenO.frequency);
    A.sirenF = filt('bandpass', 1300, 0.9); A.sirenG = gain(0);
    A.sirenO.connect(A.sirenF); A.sirenF.connect(A.sirenG); A.sirenG.connect(A.master); A.sirenO.start(); A.sirenL.start();
  }

  A.setCar = function (def) { A.profile = def.sound || { cyl: 6, base: 1, rough: 0.5, whine: 0.1 }; };
  A.distGain = function (x, z) { const c = G.CameraRig && G.CameraRig.cam; if (!c) return 0.5; const d = Math.hypot(c.position.x - x, c.position.z - z); return M.clamp(1 - d / 220, 0, 1) ** 1.5; };

  A.update = function (vc, dt, active) {
    if (!A.ready || !vc) return;
    const ctx = A.ctx, t = ctx.currentTime, E = A.eng, L = A.loop, p = A.profile || { cyl: 6, base: 1, rough: 0.5, whine: 0.1 };
    const tc = 0.03;
    const on = active ? 1 : 0;
    const thr = vc.input.throttle, rpm = vc.rpm, sp = vc.speed;
    if (!p.ev) {
      const f = rpm / 60 * Math.max(2, p.cyl) / 2 * p.base;
      E.o1.frequency.setTargetAtTime(f * 0.5, t, tc); E.o2.frequency.setTargetAtTime(f * 0.25, t, tc); E.o3.frequency.setTargetAtTime(f * 1.006, t, tc);
      E.lfo.frequency.setTargetAtTime(rpm / 60 / 2, t, tc);
      E.lfoG.gain.setTargetAtTime(p.rough * 0.35, t, 0.1);
      E.lp.frequency.setTargetAtTime(350 + rpm * 0.32 * (0.45 + thr * 0.75), t, tc);
      E.g1.gain.setTargetAtTime(0.5, t, 0.1); E.g2.gain.setTargetAtTime(0.25 + p.rough * 0.25, t, 0.1); E.g3.gain.setTargetAtTime(0.22, t, 0.1);
      E.out.gain.setTargetAtTime(on * (0.035 + thr * 0.04 + (rpm / 8000) * 0.025), t, 0.05);
      E.whine.frequency.setTargetAtTime(rpm * 0.16, t, tc); E.whineG.gain.setTargetAtTime(on * p.whine * 0.025 * (0.3 + thr), t, 0.05);
      E.whine2G.gain.setTargetAtTime(0, t, 0.1);
      E.intakeF.frequency.setTargetAtTime(900 + rpm * 0.15, t, tc); E.intakeG.gain.setTargetAtTime(on * thr * 0.022, t, 0.05);
      // breathing: pulses at the firing rate, deep exhaust breath always, intake gasp on throttle
      const fire = rpm / 60 * Math.max(2, p.cyl) / 2, load = M.clamp01(thr * 0.8 + rpm / 7600 * 0.3);
      E.pulse.frequency.setTargetAtTime(Math.min(fire, 260), t, tc);
      E.combG.gain.setTargetAtTime(0.22 + p.rough * 0.2, t, 0.2); E.comb.delayTime.setTargetAtTime(M.clamp(0.9 / (90 + rpm * 0.06), 0.002, 0.012), t, 0.05);
      E.fA.frequency.setTargetAtTime(160 + rpm * 0.03, t, tc); E.fB.frequency.setTargetAtTime(520 + rpm * 0.07, t, tc);
      E.breathInF.frequency.setTargetAtTime(600 + rpm * 0.18, t, tc); E.breathInG.gain.setTargetAtTime(on * (0.004 + thr * 0.03), t, 0.04);
      E.breathExF.frequency.setTargetAtTime(110 + rpm * 0.035, t, tc); E.breathExG.gain.setTargetAtTime(on * (0.05 + load * 0.09) * (0.6 + p.rough * 0.6), t, 0.05);
      E.pulseD.gain.setTargetAtTime(on * (0.02 + load * 0.05), t, 0.05);
      // turbo spool (four and six cylinder cars, unless they have a supercharger whine): builds slowly, dumps with a sigh
      const turbo = (p.cyl <= 6 && p.whine < 0.5) ? 1 : 0.25;
      E.spool += ((thr > 0.5 && rpm > 2600 ? 1 : 0) - E.spool) * Math.min(1, dt * (thr > 0.5 ? 1.6 : 6));
      E.turbo.frequency.setTargetAtTime(900 + E.spool * 2400 + rpm * 0.12, t, 0.05); E.turboG.gain.setTargetAtTime(on * turbo * E.spool * E.spool * 0.014, t, 0.05);
      // lift off at speed: blow-off sigh, then a few overrun crackles
      if (active && E.lastThr > 0.6 && thr < 0.15 && rpm > 3600) { if (turbo > 0.5 && E.spool > 0.5) burst(0.42, 2600, 900, 'bandpass', 0.11, 1.4); E.popT = 0.5 + p.rough * 0.5; }
      if (E.popT > 0) { E.popT -= dt; if (active && thr < 0.15 && Math.random() < dt * 9 * (0.4 + p.rough)) { burst(0.05, 900 + Math.random() * 900, 200, 'bandpass', 0.16 + Math.random() * 0.12, 1.2); tone('square', 90 + Math.random() * 50, 50, 0.04, 0.05); } }
      E.lastThr = thr;
      // rev limiter: the note stutters when you hold it at the redline
      if (rpm > 7350 && thr > 0.8) E.out.gain.setValueAtTime(on * 0.02 * (Math.random() < 0.5 ? 0.4 : 1), t);
    } else {
      E.pulseD.gain.setTargetAtTime(0, t, 0.05); E.breathInG.gain.setTargetAtTime(0, t, 0.05); E.breathExG.gain.setTargetAtTime(on * 0.012, t, 0.1); E.turboG.gain.setTargetAtTime(0, t, 0.05); E.combG.gain.setTargetAtTime(0, t, 0.05);
      E.out.gain.setTargetAtTime(on * 0.05, t, 0.05);
      E.g1.gain.setTargetAtTime(0, t, 0.05); E.g2.gain.setTargetAtTime(0, t, 0.05); E.g3.gain.setTargetAtTime(0, t, 0.05); E.lfoG.gain.setTargetAtTime(0, t, 0.05);
      E.whine.frequency.setTargetAtTime(180 + sp * 26, t, tc); E.whineG.gain.setTargetAtTime(on * (0.05 + thr * 0.06), t, 0.05);
      E.whine2.frequency.setTargetAtTime(520 + sp * 61, t, tc); E.whine2G.gain.setTargetAtTime(on * (0.012 + thr * 0.02), t, 0.05);
      E.intakeF.frequency.setTargetAtTime(600 + sp * 20, t, tc); E.intakeG.gain.setTargetAtTime(on * 0.02 * thr, t, 0.05);
    }
    // tyres
    const loose = vc.surface === 'grass' || vc.surface === 'dirt' || vc.surface === 'sand';
    const skid = vc.grounded && !loose ? Math.min(1, (vc.drifting ? 0.75 : 0) + Math.abs(vc.slip) * 1.6 * M.clamp01(sp / 12) + vc.wheelspin * 0.8 + (vc.input.brake > 0.8 && vc.fwdSpeed > 12 ? 0.5 : 0)) : 0;
    L.tire.gain.setTargetAtTime(on * skid * 0.16, t, 0.05);
    L.tireF.frequency.setTargetAtTime(900 + Math.abs(vc.slip) * 500 + sp * 4, t, 0.05);
    L.wind.gain.setTargetAtTime(on * Math.min(0.32, (sp / 85) ** 2 * 0.3 + (vc.grounded ? 0 : 0.04)), t, 0.1);
    L.windF.frequency.setTargetAtTime(350 + sp * 18, t, 0.1);
    L.rumble.gain.setTargetAtTime(on * (loose && vc.grounded ? Math.min(0.25, sp * 0.008) : 0), t, 0.1);
    L.scrape.gain.setTargetAtTime(on * (vc.scrape > 4 ? Math.min(0.22, vc.scrape * 0.012) : 0), t, 0.03);
    L.hiss.gain.setTargetAtTime(on * (vc.nitroActive ? 0.09 : 0), t, 0.06);
    L.amb.gain.setTargetAtTime(0.045, t, 0.5);
    A.hornG.gain.setTargetAtTime(on * (G.Input.state.horn ? 0.07 : 0), t, 0.02);
  };

  let voices = 0; A.voices = () => voices; // live one-shot count (capped so crash spam can't pile up nodes)
  const full = g0 => voices > 56 && g0 < 0.3;
  function burst(dur, f0, f1, type, g0, q = 1, delay = 0) {
    if (full(g0)) return; const ctx = A.ctx, t = ctx.currentTime + delay; voices++;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.onended = () => { voices--; s.disconnect(); g.disconnect(); };
    const f = filt(type, f0, q); f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(g0, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    s.connect(f); f.connect(g); g.connect(A.master); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(type, f0, f1, dur, g0, delay = 0) {
    if (full(g0)) return; const ctx = A.ctx, t = ctx.currentTime + delay; voices++;
    const o = ctx.createOscillator(); o.type = type; o.onended = () => { voices--; o.disconnect(); g.disconnect(); }; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
    const g = gain(0); g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(A.master); o.start(t); o.stop(t + dur + 0.05);
  }
  // heavy low end: a sub sine dropping in pitch plus a saturated mid thump, scaled by v (0..1)
  function boom(v, delay = 0) { tone('sine', 78, 26, 0.5 + v * 0.5, 0.95 * v, delay); tone('sine', 140, 45, 0.3 + v * 0.2, 0.6 * v, delay); tone('triangle', 210, 70, 0.22, 0.25 * v, delay); }
  let lastHit = 0; // rate limit: a scraping pile-up must not fire dozens of full crashes a second
  A.impact = function (s, k = 1) {
    if (!A.ready) return; const v = M.clamp(s / 25, 0.05, 1) * k; const now = A.ctx.currentTime; if (now - lastHit < 0.07 && v < 0.6) return; lastHit = now;
    burst(0.35 + v * 0.5, 900 + s * 90, 100, 'lowpass', 1.0 * v, 0.8); boom(v);
    if (v > 0.5) burst(0.9 + v * 0.6, 1200, 60, 'lowpass', 0.5 * v, 0.7, 0.04); // rumbling debris tail on big hits
    tone('square', 190 + Math.random() * 60, 140, 0.12, 0.06 * v);
    burst(0.18, 3500, 1800, 'bandpass', 0.12 * v, 3, 0.02);
  };
  A.thud = function (v) { if (!A.ready) return; tone('sine', 70, 28, 0.4, 0.9 * v); burst(0.3, 500, 80, 'lowpass', 0.5 * v); };
  A.explosion = function (x, z, pw = 1) {
    if (!A.ready) return; const k = Math.max(0.15, A.distGain(x, z)) * pw;
    burst(2.6, 4000, 50, 'lowpass', 1.2 * k, 0.7); tone('sine', 60, 20, 1.8, 1.1 * k); tone('sine', 110, 30, 0.9, 0.7 * k); tone('sawtooth', 120, 30, 0.6, 0.25 * k);
    burst(0.12, 6000, 2000, 'highpass', 0.4 * k, 0.5);
  };
  A.splash = function () { if (!A.ready) return; burst(1.3, 2500, 400, 'bandpass', 0.45, 0.6); burst(0.5, 600, 120, 'lowpass', 0.4, 0.8); };
  A.pop = function () { if (!A.ready) return; burst(0.09, 1600, 300, 'bandpass', 0.35, 1.2); tone('square', 120, 60, 0.06, 0.08); };
  A.whoosh = function () { if (!A.ready) return; const ctx = A.ctx, t = ctx.currentTime; const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = filt('bandpass', 300, 2); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.45); const g = gain(0); g.gain.linearRampToValueAtTime(0.3, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7); s.connect(f); f.connect(g); g.connect(A.master); s.start(); s.stop(t + 0.8); };
  A.horn = function (dur, k) { if (!A.ready || k < 0.02) return; tone('square', 392, 392, dur, 0.05 * k); tone('square', 494, 494, dur, 0.04 * k); };
  A.click = function (v = 0.05) { if (!A.ready) return; tone('triangle', 1800, 900, 0.04, v); };
  A.ui = function (kind) { if (!A.ready) return; if (kind === 'hover') tone('sine', 1400, 1500, 0.05, 0.03); else if (kind === 'back') tone('triangle', 700, 420, 0.12, 0.06); else { tone('triangle', 900, 1600, 0.09, 0.07); tone('sine', 1800, 2400, 0.12, 0.03, 0.03); } };
  A.propHit = function (type, sp) {
    if (!A.ready) return; const v = M.clamp(sp / 30, 0.15, 1);
    if (type === 'cone') { burst(0.12, 1800, 700, 'bandpass', 0.25 * v, 2); tone('triangle', 420, 260, 0.08, 0.05 * v); }
    else if (type === 'lamp' || type === 'lamp2' || type === 'hydrant' || type === 'newsbox' || type === 'mailbox') { tone('square', 260 + Math.random() * 80, 180, 0.35, 0.07 * v); tone('sine', 820, 760, 0.6, 0.05 * v); burst(0.2, 2400, 600, 'bandpass', 0.2 * v, 1.5); }
    else { burst(0.22, 900, 150, 'lowpass', 0.35 * v); tone('sine', 120, 60, 0.15, 0.2 * v); }
  };
  A.siren = function (level, yelp) {
    if (!A.ready) return; const t = A.ctx.currentTime;
    const dl = (level - (A._sl || 0)) / Math.max(0.016, t - (A._st || t - 0.016)); A._sl = level; A._st = t; // closing speed proxy: level rising = approaching = pitch up
    A.sirenO.detune.setTargetAtTime(M.clamp(dl * 900, -140, 140) * (level > 0.02 ? 1 : 0), t, 0.25);
    A.sirenG.gain.setTargetAtTime(level * level * 0.09 + level * 0.025, t, 0.15);
    A.sirenL.frequency.setTargetAtTime(yelp ? 3.4 : 0.45, t, 0.3);
  };
  A.crunch = function (v) {
    if (!A.ready) return;
    if (A.ctx.currentTime - lastHit < 0.07 && v < 0.6) return; lastHit = A.ctx.currentTime;
    burst(0.4 + v * 0.5, 1800, 140, 'lowpass', 0.9 * v, 0.7);
    burst(0.25, 2600, 900, 'bandpass', 0.3 * v, 4, 0.01);
    for (let k = 0; k < 2 + v * 4; k++) tone('square', 140 + Math.random() * 320, 90 + Math.random() * 60, 0.06 + Math.random() * 0.12, 0.07 * v, Math.random() * 0.12);
    boom(v * 0.9); for (let k = 0; k < 3; k++) tone('sine', 400 + Math.random() * 700, 380 + Math.random() * 300, 0.25 + v * 0.3, 0.04 * v, 0.03 + k * 0.04); // metal ring
  };
  A.glass = function () {
    if (!A.ready) return;
    burst(0.35, 7000, 3000, 'highpass', 0.18, 0.7);
    for (let k = 0; k < 9; k++) tone('sine', 2200 + Math.random() * 3800, 1800 + Math.random() * 2000, 0.05 + Math.random() * 0.15, 0.03, Math.random() * 0.22);
  };
  A.clank = function () { if (!A.ready) return; tone('square', 230, 120, 0.18, 0.06); burst(0.2, 1400, 400, 'bandpass', 0.18, 2); };
  A.sputter = function () { if (!A.ready) return; const g = A.eng.out.gain, t = A.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0.01, t); g.setTargetAtTime(0.1, t + 0.12, 0.05); A.pop(); };
  A.rocket = function () { if (!A.ready) return; tone('sawtooth', 420, 70, 0.55, 0.035); tone('triangle', 900, 200, 0.3, 0.03); };
  A.thwop = function (v = 1) { if (!A.ready) return; tone('sine', 75, 38, 0.09, 0.14 * v); };
  A.alien = function (v = 1) { if (!A.ready) return; tone('sine', 280, 950, 1.3, 0.07 * v); tone('triangle', 640, 190, 1.5, 0.05 * v, 0.25); tone('sine', 120, 60, 1.8, 0.09 * v); };
  // duck the game (music + all effects) for a while so something can be heard over it
  A.duck = function (level, secs) {
    if (!A.ready) return;
    const ctx = A.ctx, t = ctx.currentTime, full = A.muted ? 0 : G.Save.settings.volume;
    A.master.gain.cancelScheduledValues(t); A.master.gain.setTargetAtTime(full * level, t, 0.06); A.master.gain.setTargetAtTime(full, t + secs, 0.4);
    const el = A.music.el; if (el) { A.musicVolume(); el.volume = el.volume * level; clearTimeout(A._duckT); A._duckT = setTimeout(() => A.musicVolume(), secs * 1000); } // from the base volume, so repeat ducks don't compound
  };
  A.unduck = function () { if (!A.ready) return; clearTimeout(A._duckT); const full = A.muted ? 0 : G.Save.settings.volume, t = A.ctx.currentTime; A.master.gain.cancelScheduledValues(t); A.master.gain.setTargetAtTime(full, t, 0.3); A.musicVolume(); };
  // radio voice: the browser's speech voice at full volume, pitched down, wrapped in squelch clicks and
  // a ring-mod buzz, with the game ducked underneath so it cuts through the music and engine
  A.say = function (text) {
    if (A.muted || !window.speechSynthesis) return;
    const vol = G.Save.settings.volume; if (!(vol > 0)) return;
    if (A.ready) { tone('square', 1800, 1700, 0.06, 0.09); tone('sawtooth', 62, 60, 1.2, 0.05, 0.12); tone('square', 1500, 1400, 0.06, 0.08, 1.3); A.duck(0.3, Math.min(12, 0.6 + text.length * 0.08)); }
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.toLowerCase().replace(/!/g, '.'));
      u.pitch = 0.2; u.rate = 0.9; u.volume = 1;
      const v = speechSynthesis.getVoices().find(v => /en[-_](GB|US)/i.test(v.lang) && /male|david|george|mark|daniel/i.test(v.name)) || speechSynthesis.getVoices().find(v => /^en/i.test(v.lang));
      if (v) u.voice = v;
      u.onend = u.onerror = () => A.unduck(); // un-duck exactly when the voice stops
      setTimeout(() => speechSynthesis.speak(u), 120);
    } catch (e) { }
  };
  // your car is wrecked: metal crunch, glass, a deep boom, then a falling 8-bit "game over" sting
  A.death = function () {
    if (!A.ready) return;
    A.duck(0.35, 3.2);
    burst(0.5, 2600, 200, 'lowpass', 0.9, 0.9); tone('square', 160, 55, 0.4, 0.12); boom(1);
    for (let k = 0; k < 6; k++) burst(0.25, 5000 + Math.random() * 3000, 2500, 'bandpass', 0.18, 4, 0.03 + k * 0.05); // glass
    burst(2.4, 3500, 50, 'lowpass', 1.0, 0.7, 0.12); tone('sine', 55, 20, 1.8, 1.0, 0.12); // the fireball
    const notes = [523, 392, 330, 262]; // falling arpeggio
    notes.forEach((f, i) => { tone('square', f, f * 0.985, 0.2, 0.09, 0.85 + i * 0.2); tone('triangle', f / 2, f / 2 * 0.98, 0.22, 0.08, 0.85 + i * 0.2); });
    tone('square', 196, 98, 1.3, 0.1, 1.7); tone('triangle', 98, 49, 1.4, 0.12, 1.7);
  };
  A.jump = function () { if (!A.ready) return; tone('square', 220, 520, 0.14, 0.07); burst(0.25, 900, 200, 'lowpass', 0.3, 0.8); tone('sine', 90, 50, 0.18, 0.3); };
  A.blip = function (f = 880, v = 0.045) { if (!A.ready) return; tone('square', f, f * 1.01, 0.07, v); };
  A.thump = function () { if (!A.ready) return; tone('sine', 150, 45, 0.3, 0.3); tone('square', 220, 110, 0.12, 0.04); };
  A.cash = function () { if (!A.ready) return; tone('sine', 1320, 1320, 0.09, 0.06); tone('sine', 1980, 1980, 0.16, 0.05, 0.07); };

  // ---- music: the player can load their own track (kept in IndexedDB between sessions)
  A.music = { el: null, name: '' };
  function idb() { return new Promise((res, rej) => { try { const r = indexedDB.open('ucg-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } }); }
  async function idbPut(v) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('m', 'readwrite'); tx.objectStore('m').put(v, 'track'); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); }
  async function idbGet() { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('m', 'readonly'); const r = tx.objectStore('m').get('track'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  function playSrc(src, name) {
    if (A.music.el) { A.music.el.pause(); if (A.music.el.src.startsWith('blob:')) URL.revokeObjectURL(A.music.el.src); }
    const el = new Audio(src); el.loop = true; el.preload = 'auto';
    el.addEventListener('ended', () => { el.currentTime = 0; el.play().catch(() => {}); }); // belt and braces for the loop
    A.music.el = el; A.music.name = name || 'Custom track';
    A.musicVolume(); el.play().catch(() => {});
    G.events.emit('musicChanged', A.music);
  }
  function playBlob(blob, name) { playSrc(URL.createObjectURL(blob), name); }
  // the built-in track (embedded at build time from lakeside/music/) plays when no own track is loaded
  const mapTrack = () => (window.UCG_MAP_MUSIC || {})[G.MAP];
  function playBuiltin() { const m = mapTrack(); if (m) return playSrc(m.src, m.name); if (window.UCG_MUSIC) playSrc(window.UCG_MUSIC.src, window.UCG_MUSIC.name); }
  // browsers block audio until the first click/key: retry then
  const kick = () => { if (A.music.el && A.music.el.paused) A.music.el.play().catch(() => {}); };
  addEventListener('pointerdown', kick); addEventListener('keydown', kick);
  A.musicVolume = function () { if (A.music.el) A.music.el.volume = A.muted ? 0 : M.clamp01((G.Save.settings.musicVolume ?? 1) * (0.6 + 0.4 * (G.Save.settings.volume ?? 0.75))); };
  A.loadMusic = async function () { if (mapTrack()) { playBuiltin(); return; } /* a map with its own soundtrack (music/maps/) always plays it */ try { const r = await idbGet(); if (r && r.blob) { playBlob(r.blob, r.name); return; } } catch (e) { /* no storage */ } playBuiltin(); };
  A.setMusicFile = async function (file) { playBlob(file, file.name); try { await idbPut({ blob: file, name: file.name }); } catch (e) { /* session only */ } };
  A.clearMusic = async function () { if (A.music.el) { A.music.el.pause(); A.music.el = null; } A.music.name = ''; try { await idbPut(null); } catch (e) {} playBuiltin(); G.events.emit('musicChanged', A.music); };
  G.events.on('settings', () => A.musicVolume());
  return A;
})();
