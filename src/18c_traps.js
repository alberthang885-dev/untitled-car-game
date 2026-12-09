// ---------------------------------------------------------------------------
// POLICE TRAPS (v2.6.3) — the police plan ahead now:
//  * Spike strips (wanted 2+): laid across the road ahead of you. Drive over
//    one and your tyres are shredded: you lose speed at once and the car
//    wobbles and drags for a few seconds.
//  * Roadblocks (wanted 3+): two cruisers parked across the road ahead with
//    barriers between them. Barriers stop you dead unless you hit them fast
//    (then they burst apart and you lose some speed); the cruisers wake up and
//    join the chase when you get close or go past. Go around, or go through.
// Called from Police.update / Police.fixedStep (18a_police.js).
// ---------------------------------------------------------------------------
G.Traps = (() => {
  const T = { list: [], spikeT: 0, blockT: 0, spiked: 0 };
  const C = G.City;
  let matStrip, matSpike, matBarA, matBarB, geoSpike, geoBar;
  function mats() {
    if (matStrip) return;
    matStrip = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.8 });
    matSpike = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, roughness: 0.35, metalness: 0.6 });
    matBarA = new THREE.MeshStandardMaterial({ color: 0xe8401c, roughness: 0.6 });
    matBarB = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.6 });
    geoSpike = new THREE.ConeGeometry(0.07, 0.22, 5);
    geoBar = new THREE.BoxGeometry(1, 1, 1);
  }
  // a road point ahead of the player, on the way they are driving
  function ahead(player, d0, d1) {
    const sp = Math.hypot(player.vel.x, player.vel.z); if (sp < 8) return null;
    const fx = player.vel.x / sp, fz = player.vel.z / sp, px = player.pos.x, pz = player.pos.z;
    const pool = G.Traffic.nearEdges(px, pz);
    let best = null, bs = -1e9;
    for (let k = 0; k < 60; k++) {
      const e = pool[Math.floor(Math.random() * pool.length)]; if (!e || e.L < 24 || e.bridge) continue;
      const s = G.rand.range(10, e.L - 10), x = e.x0 + e.ux * s, z = e.z0 + e.uz * s, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
      if (d < d0 || d > d1) continue;
      const along = (dx * fx + dz * fz) / d; if (along < 0.93) continue; // straight down the road you're on
      const roadAlign = Math.abs(e.ux * fx + e.uz * fz); if (roadAlign < 0.85) continue;
      const sc = along * 2 + roadAlign - (G.CameraRig.inView(x, 1, z) ? 0.3 : 0);
      if (sc > bs) { bs = sc; best = { e, s, x, z }; }
    }
    return best;
  }
  const gy = (x, z) => G.World.groundHeight(x, z, 40, 60);

  function spikeStrip(player) {
    const a = ahead(player, 95, 175); if (!a) return false;
    mats();
    const { e, x, z } = a, y = gy(x, z), W = C.HR * 2 - 0.6, g = new THREE.Group();
    g.position.set(x, y + 0.03, z); g.rotation.y = Math.atan2(e.ux, e.uz);
    const base = new THREE.Mesh(geoBar, matStrip); base.scale.set(W, 0.06, 0.7); g.add(base);
    const n = 44, im = new THREE.InstancedMesh(geoSpike, matSpike, n), m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m.makeTranslation(-W / 2 + (i + 0.5) * W / n, 0.13, (i % 2 ? 0.18 : -0.18)); im.setMatrixAt(i, m); }
    g.add(im); G.Police.scene.add(g);
    T.list.push({ kind: 'spike', g, x, z, ux: e.ux, uz: e.uz, hw: W / 2, hd: 0.9, t: 0, used: false });
    return true;
  }
  function roadblock(player) {
    const a = ahead(player, 140, 230); if (!a) return false;
    mats();
    const { e, x, z } = a, y = gy(x, z), rx = e.uz, rz = -e.ux, across = Math.atan2(rx, rz); // rx,rz: across the road
    const g = new THREE.Group(); G.Police.scene.add(g);
    const bars = [];
    const bar = (off, w) => {
      const bx = x + rx * off, bz = z + rz * off, b = new THREE.Group(); b.position.set(bx, gy(bx, bz), bz); b.rotation.y = across;
      for (let k = 0; k < 2; k++) { const p = new THREE.Mesh(geoBar, k ? matBarB : matBarA); p.scale.set(w, 0.28, 0.25); p.position.y = 0.45 + k * 0.32; b.add(p); }
      for (const s of [-1, 1]) { const leg = new THREE.Mesh(geoBar, matStrip); leg.scale.set(0.12, 0.9, 0.6); leg.position.set(s * (w / 2 - 0.15), 0.45, 0); b.add(leg); }
      g.add(b); bars.push({ m: b, x: bx, z: bz, hw: w / 2, hd: 0.45, up: true, vy: 0, spin: 0 });
    };
    bar(0, 2.2); bar(-(C.HR - 0.7), 1.3); bar(C.HR - 0.7, 1.3);
    const units = [];
    for (const off of [-3.6, 3.6]) {
      const ux = x + rx * off, uz = z + rz * off, u = G.Police.spawnUnit(ux, uz, across + (off > 0 ? Math.PI : 0), 0, 'police');
      u.parked = true; u.block = { ux: e.ux * Math.sign(e.ux * player.vel.x + e.uz * player.vel.z || 1), uz: e.uz * Math.sign(e.ux * player.vel.x + e.uz * player.vel.z || 1) }; u.vc.mass = u.vc.s.mass * 3; units.push(u);
    }
    T.list.push({ kind: 'block', g, x, z, ux: e.ux, uz: e.uz, bars, units, t: 0 });
    G.HUD && G.HUD.toast && G.HUD.toast('ROADBLOCK AHEAD');
    return true;
  }
  function remove(tr) { G.Police.scene.remove(tr.g); T.list.splice(T.list.indexOf(tr), 1); }

  T.update = function (dt, player, W) {
    if (!G.Police.scene) return;
    if (W <= 0 || G.Game.state !== 'play' || (G.Tutorial && G.Tutorial.active) || G.NSwitch && G.NSwitch.on) { if (T.list.length && W <= 0) T.reset(); return; }
    T.spikeT -= dt; T.blockT -= dt;
    if (W >= 2 && T.spikeT <= 0) T.spikeT = spikeStrip(player) ? Math.max(6, 16 - W * 0.6) : 1.5;
    if (W >= 3 && T.blockT <= 0) T.blockT = roadblock(player) ? Math.max(9, 24 - W * 0.8) : 2;
    for (const tr of T.list.slice()) {
      tr.t += dt;
      const d = Math.hypot(tr.x - player.pos.x, tr.z - player.pos.z);
      if (tr.kind === 'block') for (const b of tr.bars) if (!b.up) { b.vy -= 18 * dt; b.m.position.y += b.vy * dt; b.m.position.x += b.dx * dt; b.m.position.z += b.dz * dt; b.m.rotation.x += b.spin * dt; if (b.m.position.y < -5) b.m.visible = false; }
      if (d > 360 || tr.t > 90) remove(tr);
    }
  };
  // contact, run every physics step after the player has moved
  T.fixed = function (dt, player) {
    const P = G.Player;
    if (T.spiked > 0) { // shredded tyres: drag and wobble
      T.spiked -= dt; const k = 1 - 0.42 * dt; player.vel.x *= k; player.vel.z *= k;
      if (player.grounded && player.speed > 4) player.yawRate += (Math.random() - 0.5) * 9 * dt;
    }
    for (const tr of T.list) {
      const dx = player.pos.x - tr.x, dz = player.pos.z - tr.z, along = dx * tr.ux + dz * tr.uz, lat = dx * tr.uz - dz * tr.ux;
      if (tr.kind === 'spike') {
        if (!tr.used && player.grounded && Math.abs(along) < tr.hd + player.hl * 0.6 && Math.abs(lat) < tr.hw) {
          tr.used = true; T.spiked = 4.5; player.vel.x *= 0.55; player.vel.z *= 0.55;
          P.dmg && P.dmg.hurt && P.dmg.hurt(0.06); // shredded tyres cost a little health too
          G.Audio && G.Audio.pop && (G.Audio.pop(), setTimeout(() => G.Audio.pop(), 90), setTimeout(() => G.Audio.pop(), 170));
          G.HUD && G.HUD.big && G.HUD.big('SPIKED!', '#ff5a64');
        }
      } else for (const b of tr.bars) {
        if (!b.up) continue;
        const bx = player.pos.x - b.x, bz = player.pos.z - b.z, ba = bx * tr.ux + bz * tr.uz, bl = bx * tr.uz - bz * tr.ux;
        if (Math.abs(ba) > b.hd + player.hl * 0.85 || Math.abs(bl) > b.hw + player.hw || player.pos.y - gy(b.x, b.z) > 1.6) continue;
        const vin = player.vel.x * tr.ux + player.vel.z * tr.uz, sp = Math.abs(vin);
        if (sp > 21) { // through it: it bursts apart, you lose a chunk of speed
          b.up = false; b.vy = 7; b.dx = player.vel.x * 0.6 + (Math.random() - 0.5) * 6; b.dz = player.vel.z * 0.6 + (Math.random() - 0.5) * 6; b.spin = (Math.random() - 0.5) * 10;
          player.vel.x *= 0.68; player.vel.z *= 0.68;
          G.events.emit('impact', { strength: sp * 0.5, x: b.x, y: player.pos.y + 0.6, z: b.z, nx: -tr.ux, nz: -tr.uz, self: player });
        } else if (vin * ba < 0) { // too slow: it's a wall
          const push = (b.hd + player.hl * 0.85 - Math.abs(ba)) * Math.sign(ba);
          player.pos.x += tr.ux * push; player.pos.z += tr.uz * push;
          player.vel.x -= tr.ux * vin * 1.2; player.vel.z -= tr.uz * vin * 1.2;
          if (sp > 4) G.events.emit('impact', { strength: sp, x: b.x, y: player.pos.y + 0.6, z: b.z, nx: -Math.sign(vin) * tr.ux, nz: -Math.sign(vin) * tr.uz, self: player });
        }
      }
    }
  };
  T.reset = function () { for (const tr of T.list.slice()) remove(tr); T.spiked = 0; T.spikeT = 4; T.blockT = 8; };
  return T;
})();
