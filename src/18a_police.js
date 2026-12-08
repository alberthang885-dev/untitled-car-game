// ---------------------------------------------------------------------------
// POLICE — wanted level (heat), pursuit units built on the same vehicle
// controller and damage model as the player, grid-routed chase AI with
// line-of-sight ramming, flashing light bars, sirens and escape (BUSTED was removed in v2.6).
// ---------------------------------------------------------------------------
G.Police = (() => {
  // WANTED: crimes earn points; each level needs more than the last (5, 12, 21, 32, 45, 60 ...).
  // After a level-up the next level is locked for 10 s, so one massacre can't stack levels.
  // The level never drops back by itself: escaping only ends the current wave of pursuit.
  const P = { units: [], level: 0, crimePts: 0, immuneT: 0, calm: false, coolT: 0, bustT: 0, seen: false };
  const C = G.City;
  // the first levels come quickly, even without running anyone over (2, 6, 12, 22 points); from level 5 the old curve
  P.need = n => n <= 0 ? 0 : n * (n + 4) * (n <= 4 ? [0, 0.4, 0.5, 0.57, 0.69][n] : 1);
  // late in a chase everything hurts more: weapons and crashes scale with the wanted level
  P.dmgMul = () => P.level <= 3 ? 1 : 1 + (P.level - 3) * 0.25; // wanted 6: x1.75, 10: x2.75, 15: x4
  // player damage multiplier. 'crash' (walls, props, landings, civilian cars): tough at every level (x0.6 -> x0.8 at wanted 15).
  // anything hostile (police rams, explosions, threats): x0.6 at low wanted, rising to about the old values late (10: x1.3, 15: x1.7, 20: x2.2)
  P.crashMul = src => src === 'crash' ? 0.6 * (1 + Math.max(0, P.level - 5) * 0.03) : 0.6 * (1 + Math.max(0, P.level - 2) * 0.15);
  P.wanted = () => P.level;
  P.crime = function (pts) {
    if (G.Game.state !== 'play' || !(pts > 0) || (G.Tutorial && G.Tutorial.active)) return;
    if (P.level < 4 && pts < 3) pts *= 1.8; // early on, reckless driving alone gets you noticed
    const cap = P.immuneT > 0 ? P.need(P.level + 1) - 0.01 : Infinity;
    P.crimePts = Math.min(cap, P.crimePts + pts);
    if (P.crimePts >= P.need(P.level + 1)) { P.level++; P.crimePts = P.need(P.level); P.immuneT = P.level < 4 ? 4 : 10; P.coolT = 0; P.calm = false; G.events.emit('wanted', { level: P.level }); }
    if (pts >= 0.5) P.calm = false; // a real crime brings a new wave; trickle offences (speeding) do not
  };
  P.addHeat = h => P.crime(h * 5);
  P.clear = function () { P.level = 0; P.crimePts = 0; P.immuneT = 0; P.calm = false; P.coolT = 0; P.bustT = 0; G.events.emit('wanted', { level: 0 }); };

  P.init = function (scene) {
    P.scene = scene; P.def = G.Vehicles.get('police'); P.armyDef = G.Vehicles.get('ironhide') || P.def; P.tankDef = G.Vehicles.get('brick') || P.def;
    G.Threats.init(scene);
    const kills = []; // a burst of kills is worth less and less
    G.events.on('pedKilled', () => { const t = G.realTime; while (kills.length && t - kills[0] > 4) kills.shift(); P.crime(3 * Math.pow(0.5, kills.length)); kills.push(t); });
    G.events.on('copHit', () => P.crime(1.5));
    G.events.on('wrecked', e => { if (e.model.police) P.crime(3); });
    G.events.on('nearMiss', () => P.crime(0.25));
    G.events.on('propHit', e => { if (e.source === 'player') P.crime(0.15); });
    G.events.on('impact', e => { if (e.car && e.self === G.Player.vc && e.strength > 6) P.crime(0.8); });
  };

  function tankBody(v) {
    // a tank shell over a heavy chassis: hide the car body, keep its physics + damage
    v.chassis.traverse(o => { if (o.isMesh) o.visible = false; });
    for (const w of v.wheels || []) if (w.pivot) w.pivot.visible = false;
    const g = new THREE.Group(), olive = new THREE.MeshStandardMaterial({ color: 0x4f5a3a, roughness: 0.75, flatShading: true }), dark = new THREE.MeshStandardMaterial({ color: 0x23261f, roughness: 0.8, flatShading: true });
    const add = (geo, m, x, y, z, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
    add(new THREE.BoxGeometry(3.0, 0.9, 6.2), olive, 0, 0.75, 0); add(new THREE.BoxGeometry(2.6, 0.4, 1.0), olive, 0, 0.6, 3.3);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.7, 0.85, 6.6), dark, s * 1.6, 0.45, 0); for (let k = -3; k <= 3; k++) add(new THREE.CylinderGeometry(0.36, 0.36, 0.72, 10).rotateZ(Math.PI / 2), dark, s * 1.6, 0.38, k * 0.92); }
    const turret = new THREE.Group(); turret.position.set(0, 1.45, -0.3); g.add(turret);
    add(new THREE.BoxGeometry(2.1, 0.75, 2.6), olive, 0, 0.1, 0, turret); add(new THREE.CylinderGeometry(0.12, 0.15, 3.6, 10).rotateX(Math.PI / 2), dark, 0, 0.15, 2.9, turret);
    v.chassis.add(g); return turret;
  }
  function spawnUnit(x, z, heading, speed, type = 'police') {
    const MO = G.MAP === 'moon', def = MO ? G.Vehicles.get(type === 'police' ? 'alienhover' : 'alienheavy') : type === 'army' ? P.armyDef : type === 'tank' ? P.tankDef : P.def;
    const st = Object.assign({}, def.stats); if (type === 'tank') { st.mass = 26000; st.armor = 6; }
    if (MO) { const k = 1 + 0.045 * P.level; st.topSpeed *= k; st.accel *= k; st.armor = (st.armor || 1) * (1 + 0.06 * P.level); } // aliens get stronger with every wanted level
    const vc = new G.VehicleController(def); vc.setDef(def, st);
    vc.reset(x, G.World.groundHeight(x, z, 30, 60), z, heading);
    vc.vel.set(Math.sin(heading) * speed, 0, Math.cos(heading) * speed);
    const look = MO ? { paint: type === 'police' ? '#cfd6dc' : '#7a8288', livery: 'none', accent: '#3dff8a' } : G.MAP === 'purple' ? (type === 'police' ? { paint: '#2a0f3e', livery: 'police', accent: '#e04dff' } : { paint: '#3a2a52', livery: 'camo', accent: '#1a1026' }) : type === 'police' ? { paint: '#f2f2f2', livery: 'police', accent: '#111111' } : { paint: '#56613f', livery: 'camo', accent: '#2e3524' };
    const v = G.VehicleFactory.build(def, look, { detail: 0.6, interior: false, uniqueLights: true });
    v.root.remove(v.blob); P.scene.add(v.root);
    const turret = type === 'tank' ? tankBody(v) : null;
    const dmg = new G.Damage.Model(v, vc, { armor: st.armor || 1 }); dmg.police = true;
    vc.dmg = dmg; vc.dmgModel = dmg;
    const u = { vc, v, dmg, type, turret, fireT: G.rand.range(4, 9), path: null, pathT: 0, pi: 0, stuckT: 0, revT: 0, losT: 0, los: false, deadT: 0 };
    P.units.push(u); return u;
  }
  function removeUnit(u) {
    P.scene.remove(u.v.root);
    u.v.root.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    P.units.splice(P.units.indexOf(u), 1);
  }

  function trySpawn(player, type) {
    const px = player.pos.x, pz = player.pos.z;
    // nearby patrol cars join the chase first
    if (type === 'police') for (const c of G.Traffic.cars) {
      if (c.dead || c.model.id !== 't_police' || c.visual) continue;
      if (Math.hypot(c.x - px, c.z - pz) > 220) continue;
      spawnUnit(c.x, c.z, c.heading, c.speed); G.Traffic.freeCar(c); return;
    }
    for (let k = 0; k < 20; k++) {
      const pool = G.Traffic.nearEdges(px, pz), e = pool[Math.floor(Math.random() * pool.length)];
      if (e.L < 20 || e.bridge) continue;
      const s = G.rand.range(6, e.L - 6), p = C.lanePoint(e, s, 1, { x: 0, z: 0 });
      const d = Math.hypot(p.x - px, p.z - pz);
      if (d < 110 || d > 240 || G.CameraRig.inView(p.x, 1, p.z)) continue;
      spawnUnit(p.x, p.z, Math.atan2(e.ux, e.uz), 12, type); return;
    }
  }

  // low wanted levels: patrol cars are clearly slower than the player; from level 5 they match you, then keep gaining
  function tune(u, player, W) {
    const f = W <= 1 ? 0.7 : W === 2 ? 0.78 : W === 3 ? 0.86 : W === 4 ? 0.94 : Math.min(1.3, 1 + (W - 5) * 0.04);
    const d = P.def.stats, s = u.vc.s;
    if (u.type === 'tank') { s.topSpeed = 15; s.accel = 5; return; }
    s.topSpeed = Math.max(22, (player.s ? player.s.topSpeed : d.topSpeed) * f);
    s.accel = d.accel * Math.min(1.35, 0.72 + 0.07 * W);
  }
  function ai(u, player, dt) {
    const vc = u.vc, p = player.pos, inp = vc.input;
    if (u.dmg.wrecked) { inp.throttle = 0; inp.brake = 1; inp.steer = 0; inp.handbrake = 0; inp.nitro = 0; return; }
    const dx = p.x - vc.pos.x, dz = p.z - vc.pos.z, dist = Math.hypot(dx, dz);
    u.losT -= dt;
    if (u.losT <= 0) { u.losT = 0.3; u.los = dist < 120 && G.World.segmentHit(vc.pos.x, vc.pos.y + 1.2, vc.pos.z, p.x, p.y + 1.2, p.z, 3) >= 1; }
    let tx, tz;
    if (P.wanted() === 0 || P.calm) { // no chase (or this wave gave up): cruise away from the player
      tx = vc.pos.x - dx; tz = vc.pos.z - dz;
    } else if (u.los || dist < 30) {
      const lead = Math.min(1.1, dist / 45); tx = p.x + player.vel.x * lead; tz = p.z + player.vel.z * lead;
    } else {
      u.pathT -= dt;
      if (u.pathT <= 0 || !u.path) { u.pathT = 1; u.path = C.route(C.nearestNode(vc.pos.x, vc.pos.z), C.nearestNode(p.x, p.z)); u.pi = 0; }
      while (u.pi < u.path.length - 1 && Math.hypot(u.path[u.pi].x - vc.pos.x, u.path[u.pi].z - vc.pos.z) < 13) u.pi++;
      const n = u.path[u.pi]; tx = n.x; tz = n.z;
      if (u.pi >= u.path.length - 1 && Math.hypot(n.x - vc.pos.x, n.z - vc.pos.z) < 13) { tx = p.x; tz = p.z; }
    }
    const err = M.wrap(Math.atan2(tx - vc.pos.x, tz - vc.pos.z) - vc.heading);
    const sp = vc.speed;
    let steer = M.clamp(-err * 2.4, -1, 1), throttle = 1, brake = 0, hb = 0, nitro = 0;
    if (Math.abs(err) > 1.4 && sp > 10) { throttle = 0.25; brake = 0.6; }
    if (Math.abs(err) > 0.75 && sp > 15) hb = 1;
    if (!u.los && Math.abs(err) < 0.25 && dist > 90 && P.wanted() >= 4) nitro = 1;
    if (sp < 1.5 && u.revT <= 0) { u.stuckT += dt; if (u.stuckT > 1.2) { u.revT = 1.4; u.stuckT = 0; } } else u.stuckT = Math.max(0, u.stuckT - dt * 0.5);
    if (u.revT > 0) { u.revT -= dt; throttle = 0; brake = 1; steer = -Math.sign(err || 1); hb = 0; nitro = 0; }
    inp.throttle = throttle; inp.brake = brake; inp.steer = steer; inp.handbrake = hb; inp.nitro = nitro;
  }

  // vehicle-vs-vehicle between two controllers
  const ba = { hw: 1, hl: 2 }, bb = { hw: 1, hl: 2 };
  function vcPair(a, b, sa = 1) {
    ba.x = a.pos.x; ba.z = a.pos.z; ba.heading = a.heading; ba.hw = a.hw; ba.hl = a.hl;
    bb.x = b.pos.x; bb.z = b.pos.z; bb.heading = b.heading; bb.hw = b.hw; bb.hl = b.hl;
    if (Math.abs(a.pos.y - b.pos.y) > 2) return 0;
    const hit = G.Traffic.obb(ba, bb); if (!hit) return 0;
    const ma = a.mass, mb = b.mass, tot = ma + mb;
    a.pos.x += hit.nx * hit.depth * mb / tot; a.pos.z += hit.nz * hit.depth * mb / tot;
    b.pos.x -= hit.nx * hit.depth * ma / tot; b.pos.z -= hit.nz * hit.depth * ma / tot;
    const vn = (a.vel.x - b.vel.x) * hit.nx + (a.vel.z - b.vel.z) * hit.nz;
    if (vn >= 0) return 0;
    const j = -1.25 * vn / (1 / ma + 1 / mb);
    a.vel.x += j / ma * hit.nx; a.vel.z += j / ma * hit.nz; b.vel.x -= j / mb * hit.nx; b.vel.z -= j / mb * hit.nz;
    a.yawRate += M.clamp((Math.random() - 0.5) * -vn * 0.08, -1.5, 1.5); b.yawRate += M.clamp((Math.random() - 0.5) * -vn * 0.08, -1.5, 1.5);
    const mx = (a.pos.x + b.pos.x) / 2, mz = (a.pos.z + b.pos.z) / 2;
    if (-vn > 2) {
      G.events.emit('impact', { strength: -vn * Math.min(1.5, 2 * mb / tot) * sa, x: a.pos.x - hit.nx * a.hw, y: a.pos.y + 0.55, z: a.pos.z - hit.nz * a.hw, nx: hit.nx, nz: hit.nz, veh: true, self: a });
      G.events.emit('impact', { strength: -vn * Math.min(1.5, 2 * ma / tot), x: b.pos.x + hit.nx * b.hw, y: b.pos.y + 0.55, z: b.pos.z + hit.nz * b.hw, nx: -hit.nx, nz: -hit.nz, veh: true, self: b });
    }
    return -vn;
  }

  P.vcPair = vcPair;
  P.fixedStep = function (dt, player) {
    for (const u of P.units) u.vc.step(dt);
    // pursuit rams hurt the player far less than other crashes; a tank ram throws you into the air (not again for 3.5 s)
    for (const u of P.units) { const s = vcPair(player, u.vc, u.type === 'tank' ? 0.5 : 0.3); if (s > 6 && player.speed > u.vc.speed) P.crime(0.6); if (s > 6 && u.type === 'tank' && !(u.shoveT > 0)) { player.launch(Math.min(11, 5 + s * 0.4)); u.shoveT = 3.5; } if (u.shoveT > 0) u.shoveT -= dt; }
    for (let i = 0; i < P.units.length; i++) for (let k = i + 1; k < P.units.length; k++) vcPair(P.units[i].vc, P.units[k].vc);
  };

  P.update = function (dt, player) {
    const W = P.wanted();
    // spawn / despawn
    const alive = P.units.filter(u => !u.dmg.wrecked);
    P.spawnT = (P.spawnT || 0) - dt; P.immuneT = Math.max(0, P.immuneT - dt);
    const PU = G.MAP === 'purple' || G.MAP === 'moon'; // the moon is as relentless as Zone: Purple
    if (W > 0 && !P.calm && alive.length < (PU ? Math.min(12, W + 3) : Math.min(9, W + 1)) && P.spawnT <= 0) {
      P.spawnT = PU ? 0.8 : 1.2;
      const nArmy = alive.filter(u => u.type === 'army').length, nTank = alive.filter(u => u.type === 'tank').length;
      trySpawn(player, PU ? (W >= 5 && nTank < Math.min(3, Math.floor((W - 3) / 2)) ? 'tank' : W >= 3 && nArmy < Math.min(6, W - 2) ? 'army' : 'police') : W >= 7 && nTank < Math.min(2, Math.floor((W - 5) / 2)) ? 'tank' : W >= 5 && nArmy < Math.min(4, W - 4) ? 'army' : 'police');
    }
    // reckless driving is a crime too: flat out, or on the pavement
    if (G.Game.state === 'play') { let r = 0; if (player.speed > 38) r += 0.12; if (player.speed > 9 && player.grounded && !C.onRoad(player.pos.x, player.pos.z)) r += 0.45; if (r) P.crime(r * dt); }
    for (const u of P.units.slice()) {
      const d = Math.hypot(u.vc.pos.x - player.pos.x, u.vc.pos.z - player.pos.z);
      if (u.dmg.wrecked) u.deadT += dt;
      if (((W === 0 || P.calm) && d > 120 && !G.CameraRig.inView(u.vc.pos.x, 1, u.vc.pos.z)) || d > 420 || (u.deadT > 25 && !G.CameraRig.inView(u.vc.pos.x, 1, u.vc.pos.z))) removeUnit(u);
    }
    // AI, visuals, lights
    let nearest = 1e9, seen = false, busting = false;
    const flash = Math.sin(G.realTime * 13) > 0;
    for (const u of P.units) {
      tune(u, player, W);
      ai(u, player, dt);
      u.vc.applyVisual(u.v, dt); u.v.chassis.updateMatrixWorld(true);
      u.dmg.update(dt);
      G.FX.vehicleEffects(u.vc, u.v, dt, false);
      if (u.turret && !u.dmg.wrecked) u.turret.rotation.y = M.damp(u.turret.rotation.y, M.wrap(Math.atan2(player.pos.x - u.vc.pos.x, player.pos.z - u.vc.pos.z) - u.vc.heading), 2, dt);
      if (u.v.lights.police) { const on = !u.dmg.wrecked && W > 0 && !P.calm; u.v.lights.police[0].color.setRGB(1, 0.1, 0.1).multiplyScalar(on ? (flash ? 7 : 0.4) : 1); u.v.lights.police[1].color.setRGB(0.15, 0.3, 1).multiplyScalar(on ? (flash ? 0.4 : 7) : 1); }
      if (u.dmg.wrecked) continue;
      const d = Math.hypot(u.vc.pos.x - player.pos.x, u.vc.pos.z - player.pos.z);
      nearest = Math.min(nearest, d);
      if (u.los && d < 110) seen = true;
      if (d < 8 && u.vc.speed < 4) busting = true;
      // bazookas: cops now and then, the army often, tanks fire shells
      u.fireT -= dt;
      if (W > 0 && !P.calm && u.fireT <= 0 && u.los && d > 16 && d < 95) {
        const vp = u.vc.pos; G.Threats.fire(vp.x, vp.y + (u.type === 'tank' ? 2.0 : 1.8), vp.z, u.type === 'tank' ? 'shell' : 'rocket');
        u.fireT = u.type === 'police' ? G.rand.range(10, 16) : u.type === 'army' ? G.rand.range(6.5, 10) : G.rand.range(7, 10);
      }
    }
    G.Threats.update(dt, player, W, P.calm);
    if (G.Threats.seen) seen = true;
    P.seen = seen; P.nearest = nearest;
    // escape & busted
    if (W > 0 && !P.calm) {
      if (seen) { P.coolT = 0; P.waveSeen = true; P.crime(dt * 0.25); } else P.coolT += nearest < 90 ? dt * 0.3 : dt; // cops right behind the corner slow the cool-down; staying in sight slowly raises it
      if (P.coolT > 10) { // escaped: this wave gives up, the level stays, the getaway pays
        P.coolT = 0; P.calm = true;
        if (P.waveSeen) G.events.emit('wanted', { level: W, escaped: true });
        if (P.waveSeen) G.Score.trick('ESCAPED', 60 + 30 * Math.min(W, 20), [{ name: 'GETAWAY', mul: 1.2 }]);
        P.waveSeen = false;
      }
      if (busting && player.speed < 1.6) P.bustT += dt; else P.bustT = Math.max(0, P.bustT - dt * 2);
      if (P.bustT > 2.6) P.bustT = 0; // being boxed in no longer ends the run (v2.6: BUSTED removed)
    }
    G.Audio && G.Audio.siren(W > 0 && !P.calm && P.units.length ? M.clamp01(1 - nearest / 220) : 0, nearest < 25);
  };
  P.reset = function () { P.clear(); for (const u of P.units.slice()) removeUnit(u); G.Threats.reset(); };
  return P;
})();
