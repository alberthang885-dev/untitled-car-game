// ---------------------------------------------------------------------------
// TUTORIAL — first Drive runs a guided lesson: every control is a step that
// waits for you to actually do it (police stay away meanwhile), then a tour
// of the garage tabs. Skippable at any time, replayable from Controls.
// ---------------------------------------------------------------------------
G.Tutorial = (() => {
  const T = { active: false, i: 0 };
  const K = k => `<kbd>${k}</kbd>`;
  const P = () => G.Player, vc = () => G.Player.vc;
  const fwd = v => v.vel.x * Math.sin(v.heading) + v.vel.z * Math.cos(v.heading);
  // each step: title, text, optional setup, ok(dt) -> true when done; info steps continue on Enter / click / timeout
  const DRIVE = [
    { t: 'ACCELERATE', d: `Hold ${K('W')} to drive. Get up to speed!`, ok: () => vc().speed > 14 },
    { t: 'STEER', d: `Steer with ${K('A')} ${K('D')}. Weave between the lanes.`, ok: dt => (T.acc += Math.abs(vc().input.steer) > 0.4 && vc().speed > 4 ? dt : 0) > 1.6 },
    { t: 'BRAKE & REVERSE', d: `${K('S')} brakes. Keep holding it once you stop to reverse.`, ok: () => fwd(vc()) < -2.5 },
    { t: 'DRIFT', d: `Get some speed, steer, then hold ${K('SPACE')} to throw it sideways. Hold the slide!`, ev: 'driftEnd', evOk: e => e.self === vc() && e.time >= 0.5 },
    { t: 'NITRO', d: `Hold ${K('SHIFT')} for nitro. It refills on its own.`, ok: dt => (T.acc += vc().nitroActive ? dt : 0) > 1 },
    { t: 'JUMP', d: `Press ${K('Q')} to jump.`, ok: () => !vc().grounded && (P().jumpCd || 0) > G.time },
    { t: 'AIR CONTROL', d: `Jump, then press ${K('Q')} again in the air to AIR-DASH. ${K('W')}${K('A')}${K('S')}${K('D')} steer you mid-air: that is how you dodge rockets and tractor beams.`, ev: 'airDash', evOk: e => e.self === vc() },
    { t: 'FLIPPED!', d: `You're on your roof. No magic flip-back: press ${K('Q')} to jump back onto your wheels.`, setup: () => { const v = vc(); v.vel.set(0, 0, 0); v.flipped = true; v.flipRoll = Math.PI; v.flipT = 0; }, ok: () => !vc().flipped && vc().grounded },
    { t: 'CAMERA', d: `${K('C')} switches the camera. Hold ${K('B')} to look behind you.`, setup: () => { T.cam = G.CameraRig.mode; }, ok: () => G.CameraRig.mode !== T.cam || G.Input.state.lookBack },
    { t: 'WANTED', info: true, d: 'Crashes, smashed props and flattened pedestrians raise your WANTED level. Police come first, then the army. Reach <b>WANTED 10</b> in one run to complete the map: complete every map for a very special car.' },
    { t: 'MODS & PAUSE', info: true, d: `Some mods add a button: ${K('E')} inflates Balloons to float out of trouble, and the Second Life charm brings you back once per run. ${K('ESC')} pauses. Next: the garage!` },
  ];
  const GARAGE = [
    { tab: 'mine', t: 'MY CARS', d: 'Every car you own lives here. Pick one, then Drive. Special cars have built-in tricks: saws, turrets, rockets, cash spills...' },
    { tab: 'mine', t: 'MODS', d: 'The panel on the right tunes the selected car: Performance (engine, tyres, armour, charms, balloons), Style (wings, wheels) and Paint.' },
    { tab: 'dealer', t: 'USED LOT', d: 'A few second-hand cars for sale. The stock rotates, so check back.' },
    { tab: 'cases', t: 'CASES', d: 'Spend cash to unbox a random car with a random wrap. Rare finishes are worth more if you sell them.' },
    { t: 'ALL SET', d: 'That is everything. Earn cash by driving, drifting, jumping and causing chaos. Back out of the garage and hit Drive!' },
  ];
  let el = null, offs = [];
  function panel() {
    if (!el) {
      el = document.createElement('div'); el.id = 'tut'; document.body.appendChild(el);
      el.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; G.Audio.ui('ok'); if (b.dataset.a === 'skip') T.finish(true); else T.next(); });
    }
    return el;
  }
  function draw(list, garage) {
    const s = list[T.i], n = list.length, e = panel();
    e.className = 'show' + (garage ? ' g' : '');
    e.innerHTML = `<div class="tk">${garage ? 'GARAGE TOUR' : 'TUTORIAL'} · ${T.i + 1}/${n}</div><h3>${s.t}</h3><p>${s.d}</p>
      <div class="tb"><i style="width:${(T.i / n) * 100}%"></i></div>
      <div class="ta">${s.info || garage ? `<button data-a="next">${T.i === n - 1 && garage ? 'FINISH' : 'CONTINUE'} <kbd>ENTER</kbd></button>` : '<span class="wait">do it to continue</span>'}<button data-a="skip" class="sk">SKIP TUTORIAL</button></div>`;
  }
  function onKey(e) {
    if (!T.active) return;
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { const s = (T.mode === 'garage' ? GARAGE : DRIVE)[T.i]; if (T.mode === 'garage' || (s && s.info)) { e.preventDefault(); e.stopPropagation(); T.next(); } }
  }
  function enterStep() {
    const list = T.mode === 'garage' ? GARAGE : DRIVE, s = list[T.i];
    T.acc = 0; T.t = 0; offs.forEach(f => f()); offs = [];
    if (s.setup) s.setup();
    if (s.ev) { const h = e => { if (T.active && s.evOk(e)) T.next(); }; G.events.on(s.ev, h); offs.push(() => G.events.off && G.events.off(s.ev, h)); }
    if (s.tab) { const b = document.querySelector(`.gtabs button[data-t="${s.tab}"]`); if (b && !b.classList.contains('on')) b.click(); }
    draw(list, T.mode === 'garage');
  }
  T.start = function () {
    T.active = true; T.mode = 'drive'; T.i = 0; T.done = false;
    document.addEventListener('keydown', onKey, true);
    G.Game.startFreeRoam();
    setTimeout(() => { if (T.active) enterStep(); }, 700);
  };
  T.next = function () {
    if (!T.active) return;
    const list = T.mode === 'garage' ? GARAGE : DRIVE;
    G.Audio.ui && G.Audio.ui('ok');
    if (T.i < list.length - 1) { T.i++; enterStep(); return; }
    if (T.mode === 'drive') { // on to the garage tour
      T.mode = 'garage'; T.i = 0; panel().className = '';
      G.Score.flush && G.Score.flush(); G.Game.runLive = false; G.Police.reset(); G.Game.state = 'menu'; G.Player.enabled = false;
      G.Game.openGarage('main', 'mine'); setTimeout(() => { if (T.active) enterStep(); }, 900);
      return;
    }
    T.finish(false);
  };
  T.update = function (dt) {
    if (!T.active || T.mode !== 'drive' || G.Game.state !== 'play') return;
    const s = DRIVE[T.i]; if (!s) return;
    T.t += dt;
    if (s.ok && s.ok(dt)) T.next();
    else if (s.info && T.t > 16) T.next();
  };
  T.finish = function (skipped) {
    T.active = false; offs.forEach(f => f()); offs = []; document.removeEventListener('keydown', onKey, true);
    if (el) el.className = '';
    G.Save.data.tutorialDone = true; G.Save.save();
    if (!skipped) G.Achievements.unlock('tutorial');
    else if (G.Game.state === 'play') G.HUD.toast && G.HUD.toast('TUTORIAL SKIPPED · REPLAY IT FROM CONTROLS');
  };
  return T;
})();
