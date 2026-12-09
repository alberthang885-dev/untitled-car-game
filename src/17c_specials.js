// ---------------------------------------------------------------------------
// SPECIALS — the built-in gimmicks of the cars in 15d_specials.js:
//   meter   pays cash for distance driven        cash    big hits shake money loose
//   saw     front blades shred police & traffic   turret  auto-aiming machine gun
//   cannon  auto-aiming tank shells               rockets / bouncy / ram: stats + hooks elsewhere
//   chimera all of it at once (v2.6.3): two machine guns, a cannon, homing rocket pods, chainsaws
// Weapons only fire at things hunting you (police units, drones), never at
// bystanders, and the player's own shells never hurt the player.
// ---------------------------------------------------------------------------
G.Specials = (() => {
  const S = { shells: [], tracers: [], fare: 0, fireT: 0, cashT: 0, cool: new Map(), ready: false };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), tmpV = new THREE.Vector3();
  function init() {
    S.scene = G.Player.scene; S.ready = true;
    S.shellGeo = new THREE.SphereGeometry(0.22, 8, 6).scale(1, 1, 2.4);
    S.shellMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });
    S.tracerGeo = new THREE.BoxGeometry(0.05, 0.05, 1).translate(0, 0, 0.5);
    S.tracerMat = new THREE.MeshBasicMaterial({ color: 0xfff0a0, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    G.events.on('damage', e => { // BANK JOB: every real hit spills cash
      if (e.model !== G.Player.dmg || !live() || G.Player.def.special !== 'cash' || e.energy < 5 || S.cashT > 0) return;
      S.cashT = 0.5; const p = G.Player.vc.pos;
      G.Economy.add(Math.round(10 + e.energy * 6), 'CASH SPILL', '#8bd12a');
      for (let i = 0; i < 14; i++) G.FX.alpha.emit({ x: p.x, y: p.y + 1.4, z: p.z, vx: G.rand.range(-4, 4), vy: G.rand.range(2, 6), vz: G.rand.range(-4, 4), life: G.rand.range(1.2, 2), size: 0.35, size1: 0.3, c0: [0.45, 0.85, 0.35, 1], c1: [0.3, 0.6, 0.25, 0.8] });
    });
  }
  const live = () => G.Game && G.Game.state === 'play' && G.Player.enabled;

  // things the guns may shoot: live police units, plus anything G.Threats exposes as a target
  function targets(px, pz, range) {
    const out = [];
    for (const u of G.Police.units) {
      if (u.dmg.wrecked) continue;
      const d = Math.hypot(u.vc.pos.x - px, u.vc.pos.z - pz); if (d > range) continue;
      out.push({ d, x: u.vc.pos.x, y: u.vc.pos.y + 0.8, z: u.vc.pos.z, vx: u.vc.vel.x, vz: u.vc.vel.z, unit: u });
    }
    if (G.Threats.targets) for (const t of G.Threats.targets()) { const d = Math.hypot(t.x - px, t.z - pz); if (d <= range) out.push(Object.assign({ d }, t)); }
    return out.sort((a, b) => a.d - b.d);
  }
  function hurt(t, x, y, z, energy) {
    if (t.unit) { const p = t.unit.vc.pos, dx = p.x - x, dz = p.z - z, l = Math.hypot(dx, dz) || 1; t.unit.dmg.hit(V3(x, y, z), V3(dx / l, 0, dz / l), energy); }
    else if (t.hit) t.hit(energy);
  }
  // aim a turret (yaw group in chassis space) at a world point; returns the remaining angle error
  function aim(spec, tx, tz, rate, dt) {
    const vc = G.Player.vc, want = M.wrap(Math.atan2(tx - vc.pos.x, tz - vc.pos.z) - vc.heading), cur = spec.turret.rotation.y;
    const d = M.wrap(want - cur); spec.turret.rotation.y = cur + M.clamp(d, -rate * dt, rate * dt);
    return Math.abs(d);
  }
  function muzzle(spec) { const m = spec.muzzle; spec.turret.updateWorldMatrix(true, false); return V3(m[0], m[1], m[2]).applyMatrix4(spec.turret.matrixWorld); }
  function clearShot(a, b) { return G.World.segmentHit(a.x, a.y, a.z, b.x, b.y, b.z, 0.5) >= 1; }

  S.update = function (dt) {
    if (!S.ready) { if (!G.Player.scene) return; init(); }
    const P = G.Player, vc = P.vc, def = P.def, spec = (P.visual && P.visual.spec) || {}, sp = def && def.special;
    S.cashT -= dt; S.fireT -= dt;
    updateShells(dt); updateTracers(dt);
    if (!sp || !vc || P.dmg.wrecked) return;
    if (spec.saws) for (const g of spec.saws) g.rotation.x += dt * (12 + vc.speed * 1.5);
    if (spec.spring) { const c = M.clamp(1 + vc.vel.y * 0.04, 0.6, 1.5); spec.spring.scale.y = M.damp(spec.spring.scale.y, vc.grounded ? 1 : c, 10, dt); }
    if (!live()) return;
    if (sp === 'meter' && vc.grounded && vc.speed > 8) { S.fare += vc.speed * dt; if (S.fare >= 250) { S.fare -= 250; G.Economy.add(10, 'FARE', '#f5c518'); } }
    if (spec.chains) for (const c of spec.chains) { c.t += dt * (5 + vc.speed * 0.5); G.VehicleFactory.chainStep(c, c.t); }
    if (sp === 'saw') saw(vc, dt);
    if (sp === 'chimera') { saw(vc, dt, 1.5, 3.1, 55); if (spec.guns) chimeraGuns(spec, vc, dt); }
    if (sp === 'turret' && spec.turret) {
      const t = targets(vc.pos.x, vc.pos.z, 48)[0];
      if (!t) { spec.turret.rotation.y = M.damp(spec.turret.rotation.y, 0, 3, dt); return; }
      const err = aim(spec, t.x, t.z, 5, dt);
      if (err < 0.18 && S.fireT <= 0) {
        S.fireT = 0.11; const m = muzzle(spec);
        if (!clearShot(m, t)) return;
        tracer(m, t); G.FX.impactSparks(t.x + G.rand.range(-0.6, 0.6), t.y, t.z + G.rand.range(-0.6, 0.6), 0, 1, 4);
        if (Math.random() < 0.85) hurt(t, t.x, t.y, t.z, 8.5);
        if (G.Audio && G.Audio.pop && Math.random() < 0.6) G.Audio.pop();
      }
    }
    if (sp === 'cannon' && spec.turret) {
      const t = targets(vc.pos.x, vc.pos.z, 80)[0];
      if (!t) { spec.turret.rotation.y = M.damp(spec.turret.rotation.y, 0, 1, dt); return; }
      const err = aim(spec, t.x, t.z, 1.4, dt);
      if (err < 0.1 && S.fireT <= 0) {
        const m = muzzle(spec); if (!clearShot(m, t)) { S.fireT = 0.4; return; }
        S.fireT = 2.4; fireShell(m, t);
        const a = vc.heading + spec.turret.rotation.y; vc.vel.x -= Math.sin(a) * 1.5; vc.vel.z -= Math.cos(a) * 1.5; // recoil
        G.Audio && G.Audio.rocket && G.Audio.rocket();
        if (G.CameraRig && G.CameraRig.shake) G.CameraRig.shake(0.4);
      }
    }
  };

  // ---- saw: anything just ahead of the bumper gets shredded (police and traffic), with a per-target cooldown
  function saw(vc, dt, reach = 0.6, rad = 2.6, dmg = 40) {
    const fx = Math.sin(vc.heading), fz = Math.cos(vc.heading), bx = vc.pos.x + fx * (vc.hl + reach), bz = vc.pos.z + fz * (vc.hl + reach), now = G.time;
    const cut = (key, x, z, y, apply) => {
      const dx = x - bx, dz = z - bz; if (dx * dx + dz * dz > rad * rad || dx * fx + dz * fz < -1.6) return;
      if ((S.cool.get(key) || 0) > now) return; S.cool.set(key, now + 0.3);
      apply(); G.FX.impactSparks(bx, y, bz, -fx, -fz, 22); G.FX.scrapeSparks && G.FX.scrapeSparks(bx, y, bz, vc.vel.x, vc.vel.z);
      G.Audio && G.Audio.crunch && G.Audio.crunch(0.6); G.events.emit('sawHit', {});
    };
    for (const u of G.Police.units) if (!u.dmg.wrecked) cut(u, u.vc.pos.x, u.vc.pos.z, u.vc.pos.y + 0.6, () => { u.dmg.hit(V3(bx, u.vc.pos.y + 0.6, bz), V3(fx, 0, fz), dmg); u.vc.vel.x += fx * 4; u.vc.vel.z += fz * 4; });
    for (const c of G.Traffic.cars) if (!c.dead && c.state !== 'parked') cut(c, c.x, c.z, (c.y || 0) + 0.6, () => G.Traffic.damageCar(c, V3(bx, (c.y || 0) + 0.6, bz), V3(fx, 0, fz), 35));
    if (S.cool.size > 200) S.cool.clear();
  }

  // ---- guns on a yaw group (the Chimera's turrets and pods; also used by the Chief's truck, 18d_chief.js)
  S.aimGun = function (g, vc, tx, tz, rate, dt) {
    g.yaw.updateWorldMatrix(true, false); const e = g.yaw.matrixWorld.elements, gx = e[12], gz = e[14];
    const want = M.wrap(Math.atan2(tx - gx, tz - gz) - vc.heading), cur = g.yaw.rotation.y, d = M.wrap(want - cur);
    g.yaw.rotation.y = cur + M.clamp(d, -rate * dt, rate * dt); return Math.abs(d);
  };
  S.muzzleOf = function (g) { const m = g.muzzle; g.yaw.updateWorldMatrix(true, false); return V3(m[0], m[1], m[2]).applyMatrix4(g.yaw.matrixWorld); };
  S.tracer = (a, b) => { if (S.ready) tracer(a, b); };
  const RANGE = { mg: 55, cannon: 85, rocket: 110 }, RATE = { mg: 6, cannon: 1.6, rocket: 3 };
  function chimeraGuns(spec, vc, dt) {
    let rk = 0;
    for (const g of spec.guns) {
      g.fireT -= dt;
      const list = targets(vc.pos.x, vc.pos.z, RANGE[g.kind]), t = g.kind === 'rocket' ? list[Math.min(list.length - 1, rk++)] : list[0];
      if (!t) { g.yaw.rotation.y = M.damp(g.yaw.rotation.y, 0, 2, dt); continue; }
      const err = S.aimGun(g, vc, t.x, t.z, RATE[g.kind], dt);
      if (g.fireT > 0 || err > (g.kind === 'mg' ? 0.2 : g.kind === 'cannon' ? 0.1 : 0.35)) continue;
      const m = S.muzzleOf(g);
      if (g.kind === 'mg') { g.fireT = 0.1; if (!clearShot(m, t)) continue; tracer(m, t); G.FX.impactSparks(t.x + G.rand.range(-0.6, 0.6), t.y, t.z + G.rand.range(-0.6, 0.6), 0, 1, 4); if (Math.random() < 0.8) hurt(t, t.x, t.y, t.z, 8.5); if (G.Audio && G.Audio.pop && Math.random() < 0.4) G.Audio.pop(); }
      else if (g.kind === 'cannon') { if (!clearShot(m, t)) { g.fireT = 0.4; continue; } g.fireT = 2.2; fireShell(m, t); G.Audio && G.Audio.rocket && G.Audio.rocket(); G.CameraRig && G.CameraRig.shake && G.CameraRig.shake(0.3); }
      else { g.fireT = 3.4; fireShell(m, t, t.unit); G.Audio && G.Audio.rocket && G.Audio.rocket(); }
    }
  }
  // ---- tank shells: a fast ballistic slug that blows up on whatever it meets (homing: a rocket that chases one unit)
  function fireShell(m, t, homing) {
    const d = Math.hypot(t.x - m.x, t.z - m.z), sp = 75, tt = d / sp;
    const tx = t.x + (t.vx || 0) * tt * 0.8, tz = t.z + (t.vz || 0) * tt * 0.8, ty = t.y;
    const vel = V3(tx - m.x, ty - m.y + 0.5 * 4 * tt * tt, tz - m.z).normalize().multiplyScalar(sp);
    const mesh = new THREE.Mesh(S.shellGeo, homing ? S.rocketMat || (S.rocketMat = new THREE.MeshBasicMaterial({ color: 0xff7a2a })) : S.shellMat); mesh.position.copy(m); S.scene.add(mesh);
    if (homing) vel.multiplyScalar(0.55);
    S.shells.push({ mesh, vel, life: homing ? 4 : 2.5, home: homing || null });
    G.FX.explosion && G.FX.alpha.emit({ x: m.x, y: m.y, z: m.z, vx: vel.x * 0.04, vy: 0.5, vz: vel.z * 0.04, life: 0.9, size: 1.2, size1: 3.5, c0: [0.8, 0.75, 0.65, 0.6], c1: [0.5, 0.5, 0.5, 0] });
  }
  function updateShells(dt) {
    for (let i = S.shells.length - 1; i >= 0; i--) {
      const s = S.shells[i], p = s.mesh.position;
      s.life -= dt;
      if (s.home && !s.home.dmg.wrecked) { const h = s.home.vc.pos, sp = s.vel.length(); tmpV.set(h.x - p.x, h.y + 0.8 - p.y, h.z - p.z).normalize().multiplyScalar(Math.min(70, sp + 40 * dt)); s.vel.lerp(tmpV, Math.min(1, dt * 4)); if (Math.random() < 0.7) G.FX.alpha.emit({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0.4, vz: 0, life: 0.7, size: 0.3, size1: 1.0, c0: [0.85, 0.8, 0.75, 0.5], c1: [0.5, 0.5, 0.5, 0] }); }
      else s.vel.y -= 4 * dt;
      p.addScaledVector(s.vel, dt); s.mesh.lookAt(p.x + s.vel.x, p.y + s.vel.y, p.z + s.vel.z);
      let boom = s.life <= 0 || p.y <= G.World.groundHeight(p.x, p.z, p.y + 0.3) + 0.1;
      if (!boom) for (const t of targets(p.x, p.z, 3)) if (Math.abs(t.y - p.y) < 2.5) { boom = true; break; }
      if (!boom) for (const sd of G.World.query(p.x, p.z, 0.5)) if (!sd.noCollide && G.World.contains(sd, p.x, p.z) && G.World.topAt(sd, p.x, p.z) > p.y && sd.y0 <= p.y) { boom = true; break; }
      if (!boom) continue;
      S.scene.remove(s.mesh); S.shells.splice(i, 1);
      G.FX.explosion(p.x, p.y, p.z, 0.8, 'player');
      for (const t of targets(p.x, p.z, 9)) {
        const k = 1 - t.d / 9; hurt(t, p.x, p.y, p.z, 14 + 34 * k);
        if (t.unit && t.unit.vc.grounded) t.unit.vc.launch(4 + 6 * k, G.rand.range(-0.5, 0.5));
      }
    }
  }
  function tracer(a, b) {
    const m = new THREE.Mesh(S.tracerGeo, S.tracerMat); m.position.copy(a); m.lookAt(b.x, b.y, b.z);
    m.scale.z = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); S.scene.add(m); S.tracers.push({ m, t: 0.06 });
  }
  function updateTracers(dt) { for (let i = S.tracers.length - 1; i >= 0; i--) { const r = S.tracers[i]; r.t -= dt; if (r.t <= 0) { S.scene.remove(r.m); S.tracers.splice(i, 1); } } }
  S.reset = function () { for (const s of S.shells) S.scene.remove(s.mesh); for (const r of S.tracers) S.scene.remove(r.m); S.shells.length = 0; S.tracers.length = 0; S.fare = 0; };
  return S;
})();
