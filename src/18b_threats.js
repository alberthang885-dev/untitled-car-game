// ---------------------------------------------------------------------------
// THREATS — what the wanted level escalates into. Bazooka rockets (cops from
// level 1, the army more often, tanks fire shells): they barely scratch the
// car but throw it high into the air. Helicopters circle overhead from level 3
// (a military gunship joins at 6). From level 10 it is CODE GREEN: a mothership
// fills the sky, saucers with alien pilots hunt you, their tractor beams lift
// the car (and abduct pedestrians), and aliens turn up in the crowds.
// ---------------------------------------------------------------------------
G.Threats = (() => {
  const T = { rockets: [], helis: [], ufos: [], strikes: [], wells: [], strikeT: 4, seen: false, codeGreen: false };
  let scene;
  const tmp = new THREE.Vector3(), tq = new THREE.Vector3();

  function bandTex(text, bg, fg) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 32;
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 32);
    G.Pix.draw(g, text, (256 - G.Pix.width(text, 3)) / 2, 5, 3, fg, null);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
  }
  T.init = function (s) {
    scene = s;
    T.rocketGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.8, 8).rotateX(Math.PI / 2);
    T.finGeo = new THREE.BoxGeometry(0.34, 0.02, 0.16);
    T.rocketMat = new THREE.MeshStandardMaterial({ color: 0x4a5040, roughness: 0.5, flatShading: true });
    T.flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.5, 0.45) });
    T.plasmaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 3.2, 0.9) });
    T.ballGeo = new THREE.SphereGeometry(0.14, 8, 6);
    T.beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.0, 0.45), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    T.beamCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 1.6, 0.7), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    T.lightMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.15, 1.0), transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    T.spotMat = new THREE.MeshBasicMaterial({ map: G.Tex.glow, color: new THREE.Color(1.3, 1.25, 1.1), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
    T.discMat = new THREE.MeshBasicMaterial({ color: 0x1a1c20, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
    // unit cone, apex at the origin, opening along +z (stretched to the target each frame)
    T.coneGeo = new THREE.ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
    T.bandPolice = bandTex('POLICE', '#e6e6e0', '#1d2b46'); T.bandArmy = bandTex('ARMY', '#3b442c', '#d8d2b0');
  };

  // ---------------------------------------------------------------- projectiles
  T.fire = function (x, y, z, kind = 'rocket', mul = 0) { // mul: a fixed damage multiplier (the Chief's guns) instead of the wanted-level one
    const vc = G.Player.vc; if (!vc || !scene) return;
    if (!vc.grounded && vc.pos.y - G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 1) > 3) return;   // nobody shoots at a car that is already flying
    const speed = kind === 'shell' ? 62 : kind === 'plasma' ? 34 : 40;
    const d = Math.hypot(vc.pos.x - x, vc.pos.y + 0.6 - y, vc.pos.z - z), t = d / speed;
    const lead = kind === 'plasma' ? 0.6 : 0.85, jit = kind === 'plasma' ? 2.4 : 1.4; // alien plasma is easier to weave through
    tmp.set(vc.pos.x + vc.vel.x * t * lead - x + G.rand.range(-jit, jit), vc.pos.y + 0.5 + vc.vel.y * t * 0.3 - y, vc.pos.z + vc.vel.z * t * lead - z + G.rand.range(-jit, jit));
    tmp.normalize().multiplyScalar(speed);
    const g = new THREE.Group();
    if (kind === 'plasma') { const m = new THREE.Mesh(T.ballGeo, T.plasmaMat); m.scale.setScalar(2.4); g.add(m); }
    else {
      g.add(new THREE.Mesh(T.rocketGeo, T.rocketMat));
      for (const r of [0, Math.PI / 2]) { const f = new THREE.Mesh(T.finGeo, T.rocketMat); f.position.z = -0.32; f.rotation.z = r; g.add(f); }
      const fl = new THREE.Mesh(T.ballGeo, T.flameMat); fl.position.z = -0.48; g.add(fl);
      if (kind === 'shell') g.scale.setScalar(1.4);
    }
    g.position.set(x, y, z); g.lookAt(x + tmp.x, y + tmp.y, z + tmp.z); scene.add(g);
    T.rockets.push({ g, kind, vel: tmp.clone(), life: 4.5, mul });
    G.Audio && G.Audio.rocket && G.Audio.rocket();
  };
  function updateRockets(dt) {
    const vc = G.Player.vc, W = G.World;
    for (let i = T.rockets.length - 1; i >= 0; i--) {
      const r = T.rockets[i], p = r.g.position;
      r.life -= dt; p.addScaledVector(r.vel, dt);
      if (r.kind !== 'plasma') { r.vel.y -= 1.5 * dt; if (Math.random() < 0.85) G.FX.alpha.emit({ x: p.x, y: p.y, z: p.z, vx: G.rand.range(-0.3, 0.3), vy: 0.5, vz: G.rand.range(-0.3, 0.3), life: 1.0, size: 0.3, size1: 1.2, c0: [0.8, 0.78, 0.74, 0.55], c1: [0.6, 0.6, 0.6, 0], frame: 0, grav: -0.4 }); }
      const hitCar = vc && Math.hypot(vc.pos.x - p.x, vc.pos.y + 0.6 - p.y, vc.pos.z - p.z) < 2.3;
      let hitWorld = p.y <= W.groundHeight(p.x, p.z, p.y + 0.2) + 0.05;
      if (!hitWorld) for (const s of W.query(p.x, p.z, 0.6)) if (!s.noCollide && W.contains(s, p.x, p.z) && W.topAt(s, p.x, p.z) > p.y && s.y0 <= p.y) { hitWorld = true; break; }
      if (hitCar || hitWorld || r.life <= 0) {
        T.curMul = r.mul || 0; G.FX.explosion(p.x, p.y, p.z, r.kind === 'shell' ? 0.85 : r.kind === 'plasma' ? 0.45 : 0.55, r.kind); T.curMul = 0;
        scene.remove(r.g); T.rockets.splice(i, 1);
      }
    }
  }
  // what a projectile blast does to the player: a little damage, a lot of air
  T.blast = function (e) {
    const vc = G.Player.vc; if (!vc) return false;
    if (!['rocket', 'shell', 'plasma', 'orbital', 'well'].includes(e.kind)) return false;
    const dx = vc.pos.x - e.x, dz = vc.pos.z - e.z, dy = vc.pos.y - e.y, d = Math.hypot(dx, dz, dy * 0.6) + 0.01, R = e.kind === 'orbital' ? 15 * e.power : e.kind === 'well' ? 12 : e.kind === 'shell' ? 9 : 7;
    if (d > R) return true;
    const k = 1 - d / R, up = (e.kind === 'orbital' ? 14 : e.kind === 'well' ? 20 : e.kind === 'shell' ? 17 : e.kind === 'plasma' ? 7 : 14) * (0.55 + 0.45 * k);
    const lt = T.clk || 0, free = !(T.launchAt > lt - 2.5);   // launch cooldown: a blast right after another still hurts but does not throw the car again (chained launches were what wrecked cruising drivers at L12+)
    vc.vel.x += dx / d * 7 * k * (free ? 1 : 0.4); vc.vel.z += dz / d * 7 * k * (free ? 1 : 0.4);
    if (!free) { /* no extra lift */ } else if (vc.grounded) { vc.pos.y += 0.05; vc.launch(up, G.rand.range(-0.8, 0.8)); T.launchAt = lt; } else vc.vel.y = Math.max(vc.vel.y, up * (vc.pos.y - G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 1) > 4 ? 0.45 : 0.85)), T.launchAt = lt;   // already airborne: a nudge, not another full launch (chains of launches were what wrecked slow cars at L12+)
    // alien weapons actually hurt (they used to land under the damage threshold and did nothing)
    const en = e.kind === 'orbital' ? 7 + 7 * k : e.kind === 'well' ? 7 : e.kind === 'plasma' ? 5.5 + 3 * k : 2.5 + 4 * k;
    vc.dmgModel && vc.dmgModel.hit(new THREE.Vector3(e.x, vc.pos.y + 0.3, e.z).lerp(vc.pos, 0.8), new THREE.Vector3(dx / d, 0.4, dz / d).normalize(), en * (free ? 1 : 0.4));
    // and a real bite out of your health, bigger the higher your wanted level (an orbital hit at wanted 12 takes ~40%)
    const base = { orbital: 0.12, well: 0.08, shell: 0.06, plasma: 0.05, rocket: 0.04 }[e.kind] || 0.04;
    vc.dmgModel && vc.dmgModel.hurt && vc.dmgModel.hurt(base * (0.35 + 0.65 * k) * (T.curMul || (G.Police.dmgMul ? G.Police.dmgMul() : 1)) * (free ? 1 : 0.5));
    return true;
  };

  // ---------------------------------------------------------------- helicopters
  function heliMesh(military) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const fs = { roughness: 0.55, flatShading: true };
    const main = new THREE.MeshStandardMaterial(Object.assign({ color: military ? 0x4b5638 : 0x1d2b46 }, fs));
    const pale = new THREE.MeshStandardMaterial(Object.assign({ color: military ? 0x3b442c : 0xe6e6e0 }, fs));
    const dark = new THREE.MeshStandardMaterial(Object.assign({ color: 0x15171b }, fs));
    const add = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0, par = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; par.add(o); return o; };
    // cabin pod + nose + glass
    add(new THREE.SphereGeometry(1.3, 12, 8).scale(1, 0.82, 1.6), main, 0, 0, 0);
    add(new THREE.SphereGeometry(1.0, 12, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.72, 1.1), G.Materials.glass, 0, 0.02, 1.15, 0.4);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.55, 1.1), G.Materials.glass, s * 1.08, 0.15, 0.1);
    // livery band
    const band = new THREE.MeshBasicMaterial({ map: military ? T.bandArmy : T.bandPolice });
    for (const s of [-1, 1]) { const b = add(new THREE.PlaneGeometry(1.7, 0.22), band, s * 1.27, -0.3, -0.2, 0, s * Math.PI / 2); b.castShadow = false; }
    add(new THREE.BoxGeometry(1.9, 0.45, 1.9), pale, 0, -0.62, -0.25);
    add(new THREE.BoxGeometry(1.1, 0.5, 1.1), main, 0, 0.95, -0.4);                                   // engine housing
    add(new THREE.CylinderGeometry(0.1, 0.42, 5.2, 8).rotateX(Math.PI / 2), main, 0, 0.35, -3.6);     // tapered tail boom
    add(new THREE.BoxGeometry(0.08, 1.3, 0.75), pale, 0, 0.95, -6.0, -0.25);                          // fin
    add(new THREE.BoxGeometry(1.9, 0.05, 0.45), pale, 0, 0.42, -5.2);                                 // stabiliser
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.1, 0.1, 3.3), dark, s * 0.95, -1.32, 0.15); for (const z of [-0.7, 0.9]) add(new THREE.BoxGeometry(0.07, 0.55, 0.07), dark, s * 0.8, -1.02, z, 0, 0, s * 0.3); }
    if (military) for (const s of [-1, 1]) { add(new THREE.BoxGeometry(1.4, 0.08, 0.5), dark, s * 1.45, -0.35, 0.1); add(new THREE.CylinderGeometry(0.24, 0.24, 1.2, 8).rotateX(Math.PI / 2), dark, s * 1.95, -0.5, 0.1); }
    else add(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 10).rotateX(Math.PI / 2), dark, 0.55, -0.9, 1.1);  // searchlight pod
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.45, 8), dark, 0, 1.35, -0.3);
    const rotor = new THREE.Group(); rotor.position.set(0, 1.6, -0.3); body.add(rotor);
    for (const r of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.32, 0.04, 11.5), dark, 0, 0, 0, 0, r, 0, rotor);
    const disc = add(new THREE.CircleGeometry(5.7, 28).rotateX(-Math.PI / 2), T.discMat, 0, 1.58, -0.3); disc.castShadow = false;   // rotor blur
    const tail = new THREE.Group(); tail.position.set(0.14, 1.0, -6.05); body.add(tail);
    for (const r of [0, Math.PI / 2]) add(new THREE.BoxGeometry(0.03, 1.9, 0.14), dark, 0, 0, 0, r, 0, 0, tail);
    const nav = [add(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.2, 0.2) }), -1.0, -0.45, 0.4), add(new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 3, 0.4) }), 1.0, -0.45, 0.4), add(new THREE.SphereGeometry(0.08, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) }), 0, 1.15, -6.3)];
    let bar = null;
    if (!military) bar = [add(new THREE.BoxGeometry(0.3, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0xff2020 }), -0.3, 0.78, 0.6), add(new THREE.BoxGeometry(0.3, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0x2040ff }), 0.3, 0.78, 0.6)];
    const light = new THREE.Mesh(T.coneGeo, T.lightMat); light.position.set(0.55, -1.0, 1.2); body.add(light);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), T.spotMat); spot.renderOrder = 5; scene.add(spot);
    return { g, body, rotor, tail, bar, light, spot, nav };
  }
  function addHeli(military, player) {
    const h = heliMesh(military), a = G.rand.range(0, TAU);
    h.g.position.set(player.pos.x + Math.cos(a) * 220, 70, player.pos.z + Math.sin(a) * 220);
    scene.add(h.g);
    T.helis.push(Object.assign(h, { military, ang: a, fireT: G.rand.range(4, 8), leaving: false, leaveT: 0, vel: new THREE.Vector3(), thwop: 0, bank: 0 }));
  }
  function localTop(x, z) { let t = 0; for (const s of G.World.query(x, z, 18)) t = Math.max(t, s.y1 || 0); return t; }

  // ---------------------------------------------------------------- saucers + mothership
  function alienPilot(par, y) {
    const skin = new THREE.MeshStandardMaterial({ color: 0x7cdc6a, roughness: 0.5, flatShading: true }), eye = new THREE.MeshBasicMaterial({ color: 0x050507 });
    const p = new THREE.Group(); p.position.y = y; par.add(p);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8).scale(1, 1.15, 0.95), skin); head.position.y = 0.9; p.add(head);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6).scale(1.3, 0.75, 0.5), eye); e.position.set(s * 0.32, 0.95, 0.6); e.rotation.z = s * 0.45; p.add(e); }
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.8, 8), skin); torso.position.y = 0.05; p.add(torso);
    return p;
  }
  function ufoMesh() {
    const g = new THREE.Group();
    const hull = new THREE.MeshStandardMaterial({ color: 0x9aa2aa, metalness: 0.6, roughness: 0.35, flatShading: true });
    const add = (geo, m, y, par = g) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; par.add(o); return o; };
    add(new THREE.CylinderGeometry(4.6, 6.4, 0.9, 24), hull, 0);
    add(new THREE.CylinderGeometry(6.4, 3.6, 0.9, 24), hull, -0.9);
    add(new THREE.CylinderGeometry(2.2, 2.6, 0.5, 16), new THREE.MeshStandardMaterial({ color: 0x55606a, metalness: 0.7, roughness: 0.3, flatShading: true }), 0.6);
    const dome = add(new THREE.SphereGeometry(2.4, 16, 8, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a9a5a, transparent: true, opacity: 0.45, roughness: 0.1, metalness: 0.2, emissive: 0x0f3a1c }), 0.8);
    dome.castShadow = false;
    alienPilot(g, 0.85);
    const ring = new THREE.Group(); g.add(ring); const lights = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, o = new THREE.Mesh(T.ballGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 0.7) })); o.position.set(Math.cos(a) * 5.9, -0.45, Math.sin(a) * 5.9); o.scale.setScalar(1.8); ring.add(o); lights.push(o); }
    const under = add(new THREE.CircleGeometry(3.4, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.2, 0.6) }), -1.36); under.castShadow = false;
    const beam = new THREE.Mesh(T.coneGeo, T.beamMat); beam.rotation.x = Math.PI / 2; beam.position.y = -1.3; beam.visible = false; g.add(beam);
    const core = new THREE.Mesh(T.coneGeo, T.beamCore); core.rotation.x = Math.PI / 2; core.position.y = -1.3; core.visible = false; g.add(core);
    return { g, ring, lights, beam, core };
  }
  T.ufoMesh = () => ufoMesh();
  function addUfo(player) {
    const u = ufoMesh(), a = G.rand.range(0, TAU);
    u.g.position.set(player.pos.x + Math.cos(a) * 260, 120, player.pos.z + Math.sin(a) * 260);
    scene.add(u.g);
    T.ufos.push(Object.assign(u, { beamT: 0, beamCd: G.rand.range(3, 6), fireT: G.rand.range(2, 4), leaving: false, leaveT: 0 }));
  }
  function mothership() {
    const g = new THREE.Group(), hull = new THREE.MeshStandardMaterial({ color: 0x4a5258, metalness: 0.5, roughness: 0.5, flatShading: true });
    const a = new THREE.Mesh(new THREE.CylinderGeometry(150, 230, 30, 40), hull); g.add(a);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(230, 120, 26, 40), hull); b.position.y = -28; g.add(b);
    const c = new THREE.Mesh(new THREE.SphereGeometry(90, 24, 10, 0, TAU, 0, Math.PI / 2), hull); c.position.y = 14; g.add(c);
    const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.6, 0.8) }), lights = [];
    for (let k = 0; k < 40; k++) { const t = (k / 40) * TAU, o = new THREE.Mesh(new THREE.SphereGeometry(5, 6, 4), lm); o.position.set(Math.cos(t) * 226, -16, Math.sin(t) * 226); g.add(o); lights.push(o); }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(110, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 0.5) })); glow.position.y = -41.5; g.add(glow);
    g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
    return { g, lights };
  }
  // CODE GREEN: the moment the aliens show up should be unmistakable
  function codeGreen(on, player) {
    if (on === T.codeGreen) return; T.codeGreen = on;
    if (on) {
      if (!T.mother) { T.mother = mothership(); scene.add(T.mother.g); }
      T.mother.g.visible = true; T.mother.g.position.set(player.pos.x + 500, 620, player.pos.z - 700);
      if (!T.cgShown) { T.cgShown = true; G.HUD && G.HUD.comic && G.HUD.comic('CODE GREEN!', 'ALL UNITS - THEY ARE HERE'); } else G.HUD && G.HUD.toast && G.HUD.toast('CODE GREEN');
      G.Game.punch && G.Game.punch({ flash: 0.85, color: [0.4, 1, 0.5], shake: 0.9, stop: 0.1 });
      G.Audio && G.Audio.alien && G.Audio.alien();
    } else if (T.mother) T.mother.g.visible = false;
    if (G.Peds) G.Peds.alienMode = on;
    if (on && G.Peds && G.Peds.alienize) G.Peds.alienize(player.pos.x, player.pos.z, 140, 0.35);
  }

  function remove(list, o) { scene.remove(o.g); if (o.spot) scene.remove(o.spot); list.splice(list.indexOf(o), 1); }

  // ---------------------------------------------------------------- alien attacks from the mothership
  // a shrinking green ring marks the spot (beeping faster), then a beam slams down from orbit
  let ringGeo, discGeo, colGeo;
  function strike(x, z, delay, power) {
    if (!ringGeo) { ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2); discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); colGeo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0); }
    const y = G.World.groundHeight(x, z, 200) + 0.12, R = 15 * power;
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3, 0.7), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    const disc = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.4, 0.4), transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false }));
    const beam = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 4, 2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    for (const m of [ring, disc, beam]) { m.position.set(x, y, z); m.renderOrder = 6; m.frustumCulled = false; scene.add(m); }
    ring.scale.setScalar(R * 1.6); disc.scale.setScalar(R); beam.visible = false;
    T.strikes.push({ x, y, z, R, power, delay, t: 0, beep: 0, fired: false, ring, disc, beam });
  }
  function updateStrikes(dt) {
    for (const st of T.strikes.slice()) {
      st.t += dt;
      if (!st.fired) {
        const k = M.clamp01(st.t / st.delay);
        st.ring.scale.setScalar(st.R * (1.6 - 0.6 * k)); st.ring.rotation.y += dt * 2;
        st.ring.material.opacity = 0.55 + 0.45 * Math.sin(st.t * (8 + 22 * k));
        st.disc.material.opacity = 0.1 + 0.25 * k;
        st.beep -= dt; if (st.beep <= 0) { st.beep = M.lerp(0.4, 0.07, k); const p = G.Player.vc && G.Player.vc.pos; if (p && Math.hypot(p.x - st.x, p.z - st.z) < 90) G.Audio && G.Audio.blip && G.Audio.blip(900 + 600 * k, 0.03); }
        if (st.t >= st.delay) {
          st.fired = true; st.t = 0; st.ring.visible = false; st.beam.visible = true;
          G.FX.explosion(st.x, st.y + 0.5, st.z, 1.1 * st.power + 0.3, 'orbital');
          G.Audio && G.Audio.thump && G.Audio.thump(); G.Audio && G.Audio.alien && G.Audio.alien(0.6);
          const p = G.Player.vc && G.Player.vc.pos, d = p ? Math.hypot(p.x - st.x, p.z - st.z) : 999;
          if (d < 140) G.Game.punch && G.Game.punch({ flash: M.clamp(1 - d / 140, 0.2, 0.9), color: [0.55, 1, 0.65], shake: M.clamp(1.4 - d / 100, 0.3, 1.2), stop: d < 30 ? 0.1 : 0 });
          if (G.Peds && G.Peds.blast) G.Peds.blast(st.x, st.z, st.R, 1.2);
        }
      } else {
        const k = st.t / 0.6; st.beam.material.opacity = Math.max(0, 1 - k) * 0.9; st.beam.scale.set(st.R * 0.35 * (1 + k), 700, st.R * 0.35 * (1 + k));
        st.disc.material.opacity = Math.max(0, 0.5 * (1 - k));
        if (st.t > 0.6) { for (const m of [st.ring, st.disc, st.beam]) { scene.remove(m); m.material.dispose(); } T.strikes.splice(T.strikes.indexOf(st), 1); }
      }
    }
    // gravity wells: an orb lands ahead, drags you in for two seconds, then bursts and flings you skyward
    for (const w of T.wells.slice()) {
      w.t += dt; const p = G.Player.vc, pos = p && p.pos;
      w.m.rotation.y += dt * 3; const sc = 1.6 + Math.sin(w.t * 14) * 0.25 * w.t; w.m.scale.setScalar(sc);
      if (w.t < 2 && pos) {
        const dx = w.x - pos.x, dz = w.z - pos.z, d = Math.hypot(dx, dz) + 0.01;
        if (d < 30) { const f = 26 * (1 - d / 30) * dt; p.vel.x += dx / d * f; p.vel.z += dz / d * f; }
        if (Math.random() < dt * 40) { const a = G.rand.range(0, TAU), r = G.rand.range(8, 20); G.FX.add.emit({ x: w.x + Math.cos(a) * r, y: w.y + G.rand.range(0, 3), z: w.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 1.4, vy: 0, vz: -Math.sin(a) * r * 1.4, life: 0.7, size: 0.2, c0: [1.6, 0.6, 3, 1], c1: [0.6, 0.2, 1.4, 0], frame: 2, grav: 0 }); }
      } else if (w.t >= 2) {
        G.FX.explosion(w.x, w.y, w.z, 1.0, 'well');
        G.Game.punch && G.Game.punch({ flash: 0.5, color: [0.8, 0.5, 1], shake: 0.9 });
        scene.remove(w.m); T.wells.splice(T.wells.indexOf(w), 1);
      }
    }
  }
  function alienAttack(player, W) {
    const p = player.pos, lead = (k) => [p.x + player.vel.x * k, p.z + player.vel.z * k];
    const pick = W >= 14 ? G.rand.pick(['orbital', 'orbital', 'barrage', 'well']) : W >= 12 ? G.rand.pick(['orbital', 'barrage']) : 'orbital';
    if (pick === 'orbital') { const [x, z] = lead(1.8); strike(x + G.rand.range(-4, 4), z + G.rand.range(-4, 4), 2.0, 1); G.HUD && G.HUD.toast && G.HUD.toast('ORBITAL STRIKE INBOUND'); }
    else if (pick === 'barrage') { for (let k = 0; k < 4; k++) { const [x, z] = lead(1.2 + k * 0.7); strike(x + G.rand.range(-6, 6), z + G.rand.range(-6, 6), 1.6 + k * 0.3, 0.6); } G.HUD && G.HUD.toast && G.HUD.toast('ORBITAL BARRAGE'); }
    else {
      const [x, z] = lead(1.5), y = G.World.groundHeight(x, z, 200) + 1.6;
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 0.5, 2.6) })); m.position.set(x, y, z); scene.add(m);
      T.wells.push({ x, y, z, t: 0, m }); G.HUD && G.HUD.toast && G.HUD.toast('GRAVITY WELL');
    }
  }

  // ---------------------------------------------------------------- per frame
  T.update = function (dt, player, W, calm) {
    if (!scene) return;
    T.clk = (T.clk || 0) + dt;
    updateRockets(dt); updateStrikes(dt);
    const chase = W > 0 && !calm;
    announce(W);
    const MO = G.MAP === 'moon', PU = G.MAP === 'purple', wantH = MO ? 0 : chase ? (PU ? (W >= 4 ? 2 : W >= 2 ? 1 : 0) : W >= 6 ? 2 : W >= 3 ? 1 : 0) : 0, wantU = MO ? (chase ? (W >= 12 ? 3 : W >= 7 ? 2 : W >= 3 ? 1 : 0) : 0) : chase ? (PU ? (W >= 9 ? 2 : W >= 6 ? 1 : 0) : W >= 14 ? 3 : W >= 10 ? 2 : 0) : 0; // aliens from wanted 10 (Zone: Purple: saucers from 6, no mothership)
    const activeH = T.helis.filter(h => !h.leaving), activeU = T.ufos.filter(u => !u.leaving);
    if (activeH.length < wantH) addHeli(activeH.length >= 1, player);
    if (activeU.length < wantU) addUfo(player);
    while (activeH.length > wantH) activeH.pop().leaving = true;
    while (activeU.length > wantU) activeU.pop().leaving = true;
    codeGreen(wantU > 0 && G.MAP === 'lakeside', player);
    if (T.codeGreen && T.mother) { T.strikeT -= dt; if (T.strikeT <= 0) { if (player.pos.y - G.World.groundHeight(player.pos.x, player.pos.z, player.pos.y + 1) > 9) T.strikeT = 1.2; else { T.strikeT = W >= 14 ? G.rand.range(6, 9.5) : G.rand.range(8, 12.5); alienAttack(player, W); } } } else T.strikeT = 4;
    const fx = G.Render.fx; fx.green = M.damp(fx.green || 0, T.codeGreen ? 0.4 : 0, 1.5, dt);
    T.seen = false;
    const px = player.pos.x, py = player.pos.y, pz = player.pos.z, t = G.realTime;
    let covered = false; for (const s of G.World.query(px, pz, 1)) if (!s.noCollide && s.y0 > py + 1.5 && s.y0 < py + 12 && G.World.contains(s, px, pz)) { covered = true; break; } // under a roof / bridge: out of sight
    for (const h of T.helis.slice()) {
      h.rotor.rotation.y += dt * 26; h.tail.rotation.x += dt * 40;
      h.ang += dt * 0.32;
      let tx, ty, tz;
      if (h.leaving) { h.leaveT += dt; tx = h.g.position.x + Math.cos(h.ang) * 300; ty = 90; tz = h.g.position.z + Math.sin(h.ang) * 300; if (h.leaveT > 14) { remove(T.helis, h); continue; } }
      else { const r = h.military ? 34 : 28; tx = px + Math.cos(h.ang) * r; tz = pz + Math.sin(h.ang) * r; ty = Math.max(24, localTop(tx, tz) + 12, Math.min(py + 10, 60)) + Math.sin(t * 0.7) * 2; }
      const p = h.g.position;
      if (!h.leaving) ty = Math.max(ty, localTop(p.x + h.vel.x * 1.3, p.z + h.vel.z * 1.3) + 10, localTop(p.x, p.z) + 10); // look ahead so it climbs over towers instead of through them
      h.vel.x = M.damp(h.vel.x, (tx - p.x) * 0.9, 1.4, dt); h.vel.y = M.damp(h.vel.y, (ty - p.y) * 0.8, 1.6, dt); h.vel.z = M.damp(h.vel.z, (tz - p.z) * 0.9, 1.4, dt);
      const hs = Math.hypot(h.vel.x, h.vel.z), cap = h.leaving ? 60 : h.military ? 41 : 37; if (hs > cap) { h.vel.x *= cap / hs; h.vel.z *= cap / hs; } // a flat-out car outruns them, so L3+ can be escaped
      p.addScaledVector(h.vel, dt); p.y = Math.max(p.y, localTop(p.x, p.z) + 5);
      // face the player, pitch into the direction of travel, bank into turns
      const yaw = Math.atan2(px - p.x, pz - p.z), fwd = h.vel.x * Math.sin(yaw) + h.vel.z * Math.cos(yaw), side = h.vel.x * Math.cos(yaw) - h.vel.z * Math.sin(yaw);
      h.bank = M.damp(h.bank, M.clamp(-side * 0.025, -0.45, 0.45), 2, dt);
      h.g.rotation.set(0, yaw, 0); h.body.rotation.set(M.clamp(fwd * 0.012, -0.25, 0.3), 0, h.bank);
      if (h.bar) { const f = Math.sin(t * 12) > 0; h.bar[0].visible = f; h.bar[1].visible = !f; }
      h.nav[2].visible = Math.sin(t * 7) > 0.6;
      const dist = Math.hypot(px - p.x, pz - p.z);
      // searchlight cone + bright spot on the ground around the car
      h.light.visible = h.spot.visible = !h.leaving && dist < 140;
      if (h.light.visible) {
        const gy = G.World.groundHeight(px, pz, py + 1); h.g.updateMatrixWorld(true); h.light.lookAt(px, gy, pz); tmp.set(px, gy, pz); const L = h.light.getWorldPosition(tq).distanceTo(tmp); h.light.scale.set(2.2, 2.2, L); // through the car, onto the road
        h.spot.position.set(px, gy + 0.08, pz);
      }
      // rotor wash kicks up dust when low; rotor thump by distance
      const agl = p.y - G.World.groundHeight(p.x, p.z, p.y);
      if (agl < 30 && Math.random() < dt * 14) { const a = G.rand.range(0, TAU); G.FX.alpha.emit({ x: p.x + Math.cos(a) * 3, y: p.y - agl + 0.3, z: p.z + Math.sin(a) * 3, vx: Math.cos(a) * 7, vy: 0.6, vz: Math.sin(a) * 7, life: 1.2, size: 1.2, size1: 3.5, c0: [0.6, 0.56, 0.52, 0.35], c1: [0.6, 0.56, 0.52, 0], frame: 0, grav: 0 }); }
      h.thwop -= dt; if (h.thwop <= 0) { h.thwop = 0.12; const dd = Math.hypot(px - p.x, py - p.y, pz - p.z); if (dd < 160 && G.Audio && G.Audio.thwop) G.Audio.thwop(M.clamp01(1 - dd / 160)); }
      if (!h.leaving && dist < 120 && !covered) T.seen = true;
      h.fireT -= dt;
      if (!h.leaving && h.fireT <= 0 && dist < 110) { h.fireT = h.military ? G.rand.range(5.5, 8) : G.rand.range(9, 13); T.fire(p.x, p.y - 1.2, p.z, 'rocket'); }
    }
    for (const u of T.ufos.slice()) {
      const p = u.g.position;
      let tx, ty, tz;
      if (u.leaving) { u.leaveT += dt; tx = p.x; ty = p.y + 60; tz = p.z; if (u.leaveT > 6) { remove(T.ufos, u); continue; } }
      else if (u.charge > 0 || u.beamT > 0) { tx = u.fx; tz = u.fz; ty = PU ? 37 : Math.max(34, localTop(tx, tz) + 18); }
      else { const k = T.ufos.indexOf(u); tx = px + player.vel.x * 0.9 + Math.cos(t * 0.4 + k * 2.1) * (k ? 24 : 0); tz = pz + player.vel.z * 0.9 + Math.sin(t * 0.4 + k * 2.1) * (k ? 24 : 0); ty = PU ? 37 : Math.max(34, localTop(tx, tz) + 18); } // ground-anchored: a beam lifts you about 30 m, not forever
      { const ox = p.x, oz = p.z; p.x = M.damp(p.x, tx, u.beamT > 0 ? 2.2 : 0.9, dt); p.z = M.damp(p.z, tz, u.beamT > 0 ? 2.2 : 0.9, dt); const mv = Math.hypot(p.x - ox, p.z - oz) / dt, cap = u.leaving ? 90 : 44; if (mv > cap) { p.x = ox + (p.x - ox) * cap / mv; p.z = oz + (p.z - oz) * cap / mv; } } // fast, but a nitro car can pull away
      p.y = M.damp(p.y, ty + Math.sin(t * 1.7) * 0.8, 1.2, dt);
      u.g.rotation.z = Math.sin(t * 1.3) * 0.06; u.ring.rotation.y -= dt * 2.4;
      u.lights.forEach((l, k) => { l.visible = ((Math.floor(t * 8) + k) % 4) !== 0; });
      if (u.leaving) { u.beam.visible = u.core.visible = false; continue; }
      if (Math.hypot(px - p.x, pz - p.z) < 150 && !covered) T.seen = true;
      // tractor beam: lifts the car high into the air and abducts anyone underneath
      u.beamCd -= dt;
      const high = py - G.World.groundHeight(px, pz, py + 1) > 9; // no beaming a car that is already flying
      if (u.beamCd <= 0 && u.beamT <= 0 && !(u.charge > 0)) { if (high) u.beamCd = 1; else { u.charge = 0.9; u.fx = px + player.vel.x * 1.2; u.fz = pz + player.vel.z * 1.2; u.beamCd = G.rand.range(12, 17) + (T.ufos.length > 2 ? 4 : 0); G.Audio && G.Audio.alien && G.Audio.alien(0.5); } } // telegraph: the saucer parks over the lead spot, then fires
      if (u.charge > 0) { u.charge -= dt; if (u.charge <= 0) u.beamT = 1.7; }
      if (u.charge > 0) { const H0 = p.y - G.World.groundHeight(p.x, p.z, p.y) + 1.2; u.beam.visible = true; u.core.visible = false; u.beam.scale.set(6.5, 6.5, Math.max(4, H0)); }
      else if (u.beamT > 0) {
        u.beamT -= dt;
        const H = p.y - G.World.groundHeight(p.x, p.z, p.y) + 1.2; u.beam.visible = u.core.visible = true; u.beam.scale.set(6.5, 6.5, Math.max(4, H)); u.core.scale.set(2.2, 2.2, Math.max(4, H));
        if (Math.random() < dt * 30) G.FX.add.emit({ x: p.x + G.rand.range(-5, 5), y: p.y - H + 1.5, z: p.z + G.rand.range(-5, 5), vx: 0, vy: G.rand.range(6, 12), vz: 0, life: 1.4, size: 0.18, c0: [0.6, 3, 0.8, 1], c1: [0.2, 1.4, 0.4, 0], frame: 2, grav: 0 });
        if (G.Peds && G.Peds.abduct) G.Peds.abduct(p.x, p.z, 6.5, p.y - 2);
        if (Math.hypot(px - p.x, pz - p.z) < 7 && py < p.y - 3 && !(G.WallRide && G.WallRide.on)) {
          const vc = player;
          if (vc.grounded) { vc.pos.y += 0.05; vc.launch(7, G.rand.range(-0.4, 0.4)); }
          else {
            vc.vel.y = Math.min(vc.vel.y + 30 * dt, 8); vc.vel.x += (p.x - px) * 0.5 * dt; vc.vel.z += (p.z - pz) * 0.5 * dt;
            // you can still fight it: throttle/brake push you along your heading and A/D turns you, so you can steer out of the beam
            const inp = vc.input, push = ((inp.throttle || 0) - (inp.brake || 0)) * 16 * dt;
            vc.vel.x += Math.sin(vc.heading) * push; vc.vel.z += Math.cos(vc.heading) * push;
            vc.heading -= (inp.steer || 0) * 1.8 * dt;
          }
        }
      } else u.beam.visible = u.core.visible = false;
      u.fireT -= dt;
      if (u.fireT <= 0) { if (high) u.fireT = 0.8; else { u.fireT = G.rand.range(5.5, 9); T.fire(p.x, p.y - 1.4, p.z, 'plasma'); } }
    }
    if (T.mother && T.mother.g.visible) { const m = T.mother.g; m.position.x = M.damp(m.position.x, px + 500, 0.05, dt); m.position.z = M.damp(m.position.z, pz - 700, 0.05, dt); m.rotation.y += dt * 0.03; T.mother.lights.forEach((l, k) => { l.visible = ((Math.floor(t * 3) + k) % 5) !== 0; }); }
  };
  // big jumps in the wanted level get a comic panel: who is joining the chase
  const MILESTONES = [
    { lv: 3, line: 'AIR SUPPORT!', sub: 'CHOPPER INBOUND - EYES IN THE SKY', color: '#6aa8ff', who: 'cop' },
    { lv: 5, line: 'SEND THE ARMY!', sub: 'MILITARY UNITS ARE JOINING THE CHASE', color: '#c8d860', who: 'army' },
    { lv: 6, line: 'GUNSHIP UP!', sub: 'HEAVY AIR SUPPORT ON STATION', color: '#ffa53c', who: 'army' },
    { lv: 7, line: 'TANKS ROLLING!', sub: 'ARMOUR DEPLOYED - DO NOT ENGAGE', color: '#ff5a64', who: 'army' },
    { lv: 12, line: 'ORBITAL BARRAGE!', sub: 'THE MOTHERSHIP IS FIRING EVERYTHING', color: '#6aff8a', who: 'army' },
    { lv: 14, line: 'GRAVITY WELLS!', sub: 'THEY ARE BENDING SPACE - KEEP MOVING', color: '#c77dff', who: 'army' },
  ];
  T.annW = 0;
  function announce(W) {
    if (W <= T.annW) return;
    const crossed10 = T.annW < 10 && W >= 10, hit = crossed10 && G.MAP === 'lakeside' ? null : (G.MAP === 'purple' ? G.Purple.MILESTONES : G.MAP === 'moon' ? G.Moon.MILESTONES : G.MAP === 'thai' ? G.Thai.MILESTONES : MILESTONES).filter(m => m.lv > T.annW && m.lv <= W).pop(); T.annW = W; // crossing 10 belongs to the Code Green panel
    if (hit && G.HUD && G.HUD.comic) G.HUD.comic(hit.line, hit.sub, hit.color, 3400, hit.who);
  }
  T.reset = function () {
    T.annW = 0; T.cgShown = false;
    for (const r of T.rockets) scene.remove(r.g); T.rockets.length = 0;
    for (const st of T.strikes) for (const m of [st.ring, st.disc, st.beam]) scene.remove(m); T.strikes.length = 0;
    for (const w of T.wells) scene.remove(w.m); T.wells.length = 0;
    for (const h of T.helis.slice()) remove(T.helis, h);
    for (const u of T.ufos.slice()) remove(T.ufos, u);
    codeGreen(false, G.Player.vc || { pos: new THREE.Vector3() });
    G.Render.fx.green = 0;
  };
  return T;
})();
