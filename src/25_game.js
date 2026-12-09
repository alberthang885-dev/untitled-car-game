// ---------------------------------------------------------------------------
// GAME — boot sequence, state machine (title / menu / play / pause / garage),
// fixed-timestep simulation, frame orchestration and a debug API.
// ---------------------------------------------------------------------------
G.Game = (() => {
  const Gm = { state: 'boot', acc: 0, STEP: 1 / 120 };
  const C = G.City;
  const menuFocus = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), speed: 0, heading: 0, hw: 1, hl: 2.2, mass: 1400 };

  Gm.boot = async function () {
    const L = G.loading;
    try {
      L.set(0.04, 'Starting engines');
      G.Render.init(document.getElementById('view'));
      G.Input.init();
      await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
      G.Tex.init(); G.Materials.init(); G.Cases.init();
      const scene = Gm.scene = new THREE.Scene();
      G.Sky.init(scene); G.Moon && G.Moon.init && G.Moon.on && G.Moon.init(scene); G.Thai && G.Thai.init && G.Thai.on && G.Thai.init(scene); G.Extra && G.Extra.on && G.Extra.init(scene); G.NSwitch && G.NSwitch.on && G.NSwitch.init(scene);
      L.set(0.12, 'Paving the streets'); await nextFrame();
      const keep = new Set(scene.children); // Nubthong's Switch: everything built from here to the people is the city, and gets hidden (24m_switch.js)
      G.Ground.build(scene);
      L.set(0.3, 'Raising the skyline'); await nextFrame();
      G.CityBlocks.build(scene);
      L.set(0.48, 'Planting trees & wiring the lights'); await nextFrame();
      G.Props.build(scene);
      L.set(0.58, 'Building the bridge'); await nextFrame();
      G.Landmarks.build(scene);
      G.CityBlocks.finish(scene); G.Props.finish(scene); G.Ground.flush(scene);
      G.Stream.init(scene); G.Stream.fill(0, 0); G.Render.applySettings(); // graphics style (shadow type) once the scene exists // the whole neighbourhood exists before the first frame
      L.set(0.7, 'Rolling out the cars'); await nextFrame();
      G.CameraRig.init();
      G.Player.init(scene);
      G.Player.setCar(G.Save.data.player.selectedCar);
      G.Player.visual.root.visible = false; G.Player.visual.blob.visible = false;
      G.Traffic.init(scene);
      L.set(0.8, 'Filling the sidewalks'); await nextFrame();
      G.Peds.init(scene);
      if (G.NSwitch.on) { for (const o of [G.Player.visual.root, G.Player.visual.blob]) keep.add(o); G.NSwitch.hideCity(scene, keep); }
      G.Ragdoll.init(scene);
      G.FX.init(scene);
      G.Police.init(scene);
      G.Economy.init();
      const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
      G.events.on('impact', e => { if (e.self && e.self.dmgModel) e.self.dmgModel.hit(V3(e.x, e.y, e.z), V3(e.nx, 0, e.nz), e.strength * (e.self === G.Player.vc && (e.car || e.veh) ? (G.Player.def.ram || 1) : 1), e.veh ? 'hostile' : 'crash'); });
      G.events.on('land', e => { if (e.self && e.self.dmgModel && e.impact > (e.self === G.Player.vc && G.Player.def.special === 'bouncy' ? 40 : 15)) { const p = e.self.pos; e.self.dmgModel.hit(V3(p.x, p.y + 0.15, p.z), V3(0, 1, 0), (e.impact - 12) * 1.2, 'crash'); } });
      G.events.on('propHit', e => { if (e.source === 'player' && ['lamp', 'hydrant', 'planter', 'mailbox', 'newsbox', 'bench', 'tree', 'signal'].includes(e.type)) { const vc = G.Player.vc, f = V3(Math.sin(vc.heading), 0, Math.cos(vc.heading)); vc.dmgModel.hit(V3(vc.pos.x + f.x * vc.hl, vc.pos.y + 0.5, vc.pos.z + f.z * vc.hl), f.clone().negate(), e.speed * (e.type === 'lamp' ? 0.45 : 0.3), 'crash'); } });
      G.events.on('explosion', e => {
        const vc = G.Player.vc; if (!vc) return;
        if (e.kind === 'player' || G.Threats.blast(e)) return; // bazooka / shell / plasma: little damage, lots of air
        const dx = vc.pos.x - e.x, dz = vc.pos.z - e.z, d = Math.hypot(dx, dz) + 0.01, R = 11 * e.power;
        if (d > R) return;
        const f = (1 - d / R) * 14 * e.power;
        vc.vel.x += dx / d * f; vc.vel.z += dz / d * f; if (vc.grounded) { vc.grounded = false; vc.vel.y = f * 0.5; vc.vy = f * 0.5; }
        vc.dmgModel && vc.dmgModel.hit(V3(e.x, vc.pos.y + 0.4, e.z).lerp(vc.pos, 0.8), V3(dx / d, 0.3, dz / d).normalize(), f * 2.4);
      });
      G.events.on('wrecked', e => { if (e.model === G.Player.dmg && Gm.state === 'play') G.HUD.big('WRECKED', '#ff4d64'); });
      G.events.on('busted', () => {
        if (Gm.state !== 'play') return;
        const fine = Math.min(G.Economy.money, Math.max(200, Math.round(G.Economy.money * 0.1)));
        G.HUD.big('BUSTED', '#5aa0ff');
        G.Player.enabled = false;
        setTimeout(() => fadeThen(() => {
          G.Save.data.player.money -= fine; G.Save.save(); G.events.emit('money', { amount: -fine });
          G.Police.reset();
          const b = G.City.blocks[Math.floor(Math.random() * G.City.blocks.length)];
          const n = G.City.nearestLane(b.cx, b.cz); G.Player.respawn(); G.Player.spawn(n.x, n.z, n.heading); G.CameraRig.snap(G.Player.vc);
          G.Player.enabled = true; G.HUD.toast('FINED $' + fine.toLocaleString());
        }), 1600);
      });
      G.HUD.init(); G.UI.init(); G.Score.init(); G.Style.init(); G.Achievements.init();
      G.events.on('money', e => { if (Gm.run && Gm.runLive && e.amount > 0) Gm.run.earned += e.amount; });
      G.events.on('wanted', e => { if (Gm.run && Gm.runLive) Gm.run.maxW = Math.max(Gm.run.maxW, e.level || 0); });
      G.events.on('land', e => { if (Gm.run && Gm.runLive && e.self === G.Player.vc) Gm.run.bestAir = Math.max(Gm.run.bestAir, e.airTime); });
      G.events.on('playerDead', () => { if (Gm.state === 'play') Gm.gameOver(); });
      G.events.on('wrecked', e => { if (Gm.state !== 'play') return; if (e.model === G.Player.dmg) Gm.punch({ stop: 0.12, slow: 1.4, slowK: 0.25, flash: 0.9, color: [1, 0.55, 0.3], shake: 1.2 }); else if (e.model.police) Gm.punch({ stop: 0.09, flash: 0.35, color: [1, 0.9, 0.6], shake: 0.5 }); });
      G.events.on('land', e => { if (e.self === G.Player.vc && e.grade === 'clean' && e.airTime > 1 && e.mis < 0.3) Gm.punch({ stop: 0.05, shake: 0.35, flash: 0.18, color: [0.6, 1, 0.75] }); });
      G.events.on('pedKilled', () => Gm.punch({ stop: 0.035, shake: 0.15 }));
      G.events.on('wanted', e => { if (e.level > 0 && !e.escaped) Gm.punch({ flash: 0.3, color: [1, 0.3, 0.35], shake: 0.35 }); });
      G.events.on('takeoff', e => { if (e.self === G.Player.vc && e.vy > 15) Gm.punch({ slow: 0.55, slowK: 0.45 }); });
      G.events.on('land', e => { if (e.self === G.Player.vc && e.airTime > 1.2 && e.grade !== 'crash') G.Peds.cheer(e.self.pos.x, e.self.pos.z); });
      G.events.on('envmap', tex => { scene.environment = tex; });
      G.events.on('carChanged', def => G.Audio.setCar(def));
      G.Audio.setCar(G.Player.def);
      G.Sky.setMode();
      G.Sky.update(0, new THREE.Vector3());
      L.set(0.88, 'Compiling shaders'); await nextFrame();
      G.CameraRig.startCinematic(); G.CameraRig.cinematic(0.01);
      menuFocus.pos.copy(G.CameraRig.look);
      G.Traffic.spawnAround(menuFocus.pos.x, menuFocus.pos.z, true);
      G.Render.renderer.compile(scene, G.CameraRig.cam);
      L.set(1, G.MAP === 'purple' ? 'Entering Zone: Purple' : 'Welcome to Lakeside'); await nextFrame();
      Gm.state = 'title';
      G.UI.show('title');
      setTimeout(() => L.done(), 250);
      window.addEventListener('blur', () => { if (Gm.state === 'play') Gm.pause(); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && Gm.state === 'play') Gm.pause(); });
      Gm.last = performance.now();
      requestAnimationFrame(Gm.frame);
    } catch (e) {
      console.error(e);
      const m = document.querySelector('#loading .msg'); if (m) { m.textContent = 'Error: ' + e.message; m.style.color = '#ff4d64'; }
    }
  };

  // ---------------------------------------------------------------- transitions
  function fadeThen(fn) { const f = document.getElementById('fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 80); }, 480); }
  Gm.startFreeRoam = function () {
    fadeThen(() => {
      G.CameraRig.stopCinematic();
      const P = G.Player;
      // always rebuild: mods/paint bought for the car already in use must show up (and a new run starts repaired)
      P.setCar(G.Save.data.player.selectedCar);
      P.visual.root.visible = true; P.visual.blob.visible = true;
      P.spawn(C.rx(1) + 20, C.LANES[1], Math.PI / 2);
      G.Stream.fill(P.vc.pos.x, P.vc.pos.z);
      G.CameraRig.snap(P.vc); G.CameraRig.follow(P.vc, 0.016);
      G.UI.show(null); G.HUD.show(true); G.HUD.hints(true); setTimeout(() => G.HUD.hints(false), 9000);
      P.enabled = true; Gm.state = 'play';
      if (G.NSwitch.on) G.NSwitch.enter();
      Gm.run = { earned: 0, top: 0, bestAir: 0, tricks: 0, maxW: 0, t0: performance.now() }; Gm.runLive = true; G.Score.combo = 0; G.Style.reset();
      G.HUD.started = false; G.HUD.district = null;
      setTimeout(() => { G.HUD.banner(({ purple: 'ZONE: PURPLE', moon: 'M.O.O.N.', thai: "NUBTHONG'S SANCTUARY", winter: 'FROSTBITE', midnight: 'MIDNIGHT', dust: 'DUST BOWL', nswitch: "NUBTHONG'S SWITCH" })[G.MAP] || 'LAKESIDE CITY', ({ purple: '#e04dff', moon: '#6aff8a', thai: '#ffcc33', winter: '#bfe6ff', midnight: '#9a7dff', dust: '#ffc46a' })[G.MAP] || '#36e6ff'); G.HUD.started = true; }, 600);
      G.Audio.unlock();
    });
  };
  Gm.pause = function () { if (Gm.state !== 'play') return; Gm.state = 'pause'; G.Player.enabled = false; G.HUD.show(false); G.UI.show('pause'); };
  Gm.resume = function () { G.UI.show(null); G.HUD.show(true); Gm.state = 'play'; G.Player.enabled = true; Gm.last = performance.now(); };
  // a hit of juice: freeze frames, slow motion, full-screen flash, camera shake
  Gm.punch = function (o) {
    if (Gm.state !== 'play') return;
    if (o.stop) Gm.hitStop = Math.min(0.2, Math.max(Gm.hitStop || 0, o.stop));
    if (o.slow) { Gm.slowT = Math.max(Gm.slowT || 0, o.slow); Gm.slowK = o.slowK || 0.35; }
    const fx = G.Render.fx;
    if (o.flash && o.flash > fx.flashAmt * 0.8) { const c = o.color || [1, 1, 1]; fx.flashColor.set(c[0], c[1], c[2]); fx.flashAmt = Math.max(fx.flashAmt, o.flash); }
    if (o.shake) G.CameraRig.shake(o.shake);
  };
  // the car is destroyed: pay out any running tally, then back to the menu with the run's earnings
  Gm.gameOver = function (noStory) {
    if (!noStory && Gm.state === 'play' && G.Moon && Gm.run && G.Moon.intercept(Gm.run)) { G.Score.flush(); Gm.runLive = false; G.Player.enabled = false; Gm.state = 'cine'; return; } // story: the UFO takes you (24h_moon.js)
    G.Score.flush(); Gm.runLive = false;
    const run = Gm.run || { earned: 0, top: 0, bestAir: 0, tricks: 0, maxW: 0, t0: performance.now() }; run.time = (performance.now() - run.t0) / 1000;
    G.Player.enabled = false;
    fadeThen(() => { G.Police.reset(); Gm.state = 'menu'; G.Player.visual.root.visible = false; G.Player.visual.blob.visible = false; G.HUD.show(false); G.CameraRig.startCinematic(); G.UI.show('gameover', { run }); G.Save.saveNow(); });
  };
  Gm.quitToMenu = function () {
    G.NSwitch.on && G.NSwitch.exitRun();
    G.Score.flush(); Gm.runLive = false;
    fadeThen(() => { G.Police.reset(); Gm.state = 'menu'; G.Player.enabled = false; G.Player.visual.root.visible = false; G.Player.visual.blob.visible = false; G.HUD.show(false); G.CameraRig.startCinematic(); G.UI.show('main'); G.Save.saveNow(); });
  };
  Gm.openGarage = function (from, tab) {
    fadeThen(() => { Gm.garageFrom = from; Gm.prevState = Gm.state; Gm.state = 'garage'; G.HUD.show(false); G.UI.show('garage', { from, tab }); });
  };
  Gm.closeGarage = function (from, selected) {
    fadeThen(() => {
      const P = G.Player;
      // mid-run (from pause) the damage carries over: swapping cars in the garage is not a free repair
      const keep = from === 'pause' && P.dmg ? { hp: P.dmg.health, used: P.dmg.secondUsed } : null;
      P.setCar(G.Save.data.player.selectedCar); P.visual.root.visible = from === 'pause';
      if (keep) { P.dmg.health = Math.min(P.dmg.health, keep.hp); P.dmg.secondUsed = keep.used; const em = keep.used && P.visual && P.visual.chassis.userData.emblem; if (em) em.visible = false; } P.visual.blob.visible = from === 'pause';
      if (from === 'pause') { Gm.state = 'pause'; G.UI.show('pause'); G.CameraRig.snap(P.vc); }
      else if (from === 'freeroam') { Gm.state = 'menu'; G.UI.show('freeroam'); }
      else { Gm.state = 'menu'; G.UI.show('main'); }
    });
  };

  // ---------------------------------------------------------------- frame
  Gm.frame = function (now) {
    requestAnimationFrame(Gm.frame);
    let dt = (now - Gm.last) / 1000; Gm.last = now;
    if (!(dt > 0)) dt = 0.016; dt = Math.min(dt, 0.1);
    G.realTime += dt; G.frame++;
    const In = G.Input; In.update();
    const st = Gm.state, P = G.Player, cam = G.CameraRig.cam;
    try {
      if (st === 'play') {
        if (In.pressed('pause')) { Gm.pause(); In.endFrame(); return; }
        if (In.pressed('camera')) G.CameraRig.cycle();
        if (In.pressed('jump')) G.Player.jump();
        // hit-stop freezes the world for a few frames; slow-mo stretches big moments
        let sdt = dt;
        if (Gm.hitStop > 0) { Gm.hitStop -= dt; sdt = 0.0001; } else if (Gm.slowT > 0) { Gm.slowT -= dt; sdt = dt * M.lerp(1, Gm.slowK, M.clamp01(Gm.slowT / 0.25)); }
        Gm.playTick(sdt);
        worldTick(sdt, P.vc.pos);
        if (Gm.run) Gm.run.top = Math.max(Gm.run.top, P.vc.speed);
        renderWorld(dt);
      } else if (st === 'cine') { // scripted cutscene: G.Cine drives the car and the camera
        G.time += dt;
        if (G.Cine) G.Cine(dt);
        G.FX.update(dt); G.Audio.update(P.vc, dt, false);
        worldTick(dt, P.vc.pos);
        renderWorld(dt);
      } else if (st === 'pause') {
        if (In.pressed('pause') && G.UI.cur === 'pause') G.Game.resume();
        G.Audio.update(P.vc, dt, false);
        G.CameraRig.apply(dt, 0);
        worldTick(0, P.vc.pos);
        renderWorld(dt);
      } else if (st === 'garage') {
        G.Audio.update(P.vc, dt, false);
        G.Sky.update(0, P.vc.pos);
        G.UI.garage.render(dt);
      } else if (st === 'title' || st === 'menu') {
        G.time += dt;
        G.CameraRig.cinematic(dt);
        menuFocus.pos.copy(G.CameraRig.look); menuFocus.pos.y = 0;
        if (!G.NSwitch.on) G.Traffic.update(dt, menuFocus);
        G.Damage.update(dt);
        if (!G.NSwitch.on) G.Peds.update(dt, menuFocus);
        G.Ragdoll.update(dt, menuFocus);
        G.Props.update(dt, menuFocus.pos);
        G.FX.update(dt);
        G.Audio.update(P.vc, dt, false);
        worldTick(dt, G.CameraRig.cam.position);
        renderWorld(dt);
      }
    } catch (e) { console.error(e); }
    In.endFrame();
  };
  Gm.playTick = function (dt) {
    const P = G.Player;
    G.time += dt;
    G.Tutorial && G.Tutorial.update(dt);
    Gm.acc += dt; let n = 0;
    while (Gm.acc >= Gm.STEP && n < 10) { P.fixedStep(Gm.STEP); G.Police.fixedStep(Gm.STEP, P.vc); G.NSwitch.on && G.NSwitch.fixedStep(Gm.STEP); Gm.acc -= Gm.STEP; n++; }
    if (n >= 10) Gm.acc = 0;
    P.update(dt);
    if (!G.NSwitch.on) { G.Traffic.update(dt, P.vc); G.Police.update(dt, P.vc); } // the Switch has no streets, traffic or police
    G.NSwitch.on && G.NSwitch.update(dt);
    G.Damage.update(dt);
    if (!G.NSwitch.on) G.Peds.update(dt, P.vc);
    G.Ragdoll.update(dt, P.vc);
    G.Props.update(dt, P.vc.pos);
    G.FX.update(dt);
    if (G.NSwitch.on && G.NSwitch.menu) G.NSwitch.menuCam(dt); // the console is up: fly round the selected game's stadium
    else { G.CameraRig.follow(P.vc, dt); G.AntiGrav.camera(dt); }
    G.Audio.update(P.vc, dt, true);
    G.HUD.update(dt, P.vc);
    G.Save.data.stats.playTime += dt;
  };
  function worldTick(dt, focus) {
    G.Stream.update(focus.x, focus.z);
    G.Sky.update(dt, focus);
    G.Materials.tick(dt);
    G.Landmarks.tick(dt);
    G.CityBlocks.tick();
  }
  function renderWorld(dt) {
    const cam = G.CameraRig.cam, scene = Gm.scene;
    G.Sky.dome.position.copy(cam.position);
    const r = G.Render.renderer;
    // shadows render once per frame, in whichever pass comes first
    r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true;
    if (!G.NSwitch.on) G.Ground.water.update(scene, cam);
    G.Render.render(scene, cam, dt);
  }

  // ---------------------------------------------------------------- debug / automation API
  G.debug = {
    teleport(x, z, h = 0) { G.Player.spawn(x, z, h); G.CameraRig.snap(G.Player.vc); },
    state: () => Gm.state,
    stats: () => ({ ...G.Render.stats, fps: G.HUD.fps, cars: G.Traffic.count(), peds: G.Peds.list.length, particles: G.FX.alpha.n + G.FX.add.n, debris: G.Props.debris.length }),
    setTime(h) { G.Sky.mode = 'fixed'; G.Sky.hour = h; G.Sky.envDirty = true; },
    // simulate N physics steps with a given input (bypasses the keyboard)
    simulate(input, seconds) {
      const vc = G.Player.vc, steps = Math.round(seconds / Gm.STEP), out = [];
      for (let i = 0; i < steps; i++) { Object.assign(vc.input, input); vc.step(Gm.STEP); if (i % 12 === 0) out.push({ t: +(i * Gm.STEP).toFixed(2), x: +vc.pos.x.toFixed(1), y: +vc.pos.y.toFixed(2), z: +vc.pos.z.toFixed(1), v: +(vc.speed * 3.6).toFixed(0), drift: vc.drifting, air: !vc.grounded, slip: +vc.slip.toFixed(2) }); }
      return out;
    },
    start() { Gm.startFreeRoam(); },
    advance(seconds, input) { const P = G.Player; for (let t = 0; t < seconds; t += 1 / 30) { if (input) Object.assign(G.Input.state, input); Gm.playTick(1 / 30); G.Sky.update(1 / 30, P.vc.pos); } },
  };
  return Gm;
})();

G.Game.boot();
