// ---------------------------------------------------------------------------
// RAGDOLLS — a killed pedestrian becomes a 15-point Verlet ragdoll with stick
// constraints (spine, shoulders, hips, elbows, knees) and limb meshes in the
// person's own clothes. The impact sweeps the legs faster than the head, so
// bodies fold over bonnets and tumble; they collide with the ground and
// walls, can be hit again, leave blood where they land, and fade later.
// ---------------------------------------------------------------------------
G.Ragdoll = (() => {
  const R = { pool: [], active: [], MAX: 14 };
  // rest pose (person facing +z)
  const POSE = [[0, 1.64, 0.01], [0, 1.46, 0], [0.2, 1.42, 0], [-0.2, 1.42, 0], [0.24, 1.15, 0], [-0.24, 1.15, 0], [0.25, 0.88, 0.02], [-0.25, 0.88, 0.02],
    [0, 0.97, 0], [0.095, 0.93, 0], [-0.095, 0.93, 0], [0.095, 0.5, 0.01], [-0.095, 0.5, 0.01], [0.095, 0.07, 0.02], [-0.095, 0.07, 0.02]];
  const HEAD = 0, NECK = 1, LS = 2, RS = 3, LE = 4, RE = 5, LH = 6, RH = 7, PEL = 8, LHIP = 9, RHIP = 10, LK = 11, RK = 12, LF = 13, RF = 14;
  const STICKS = [[HEAD, NECK], [HEAD, LS], [HEAD, RS], [NECK, LS], [NECK, RS], [LS, RS], [LS, LE], [LE, LH], [RS, RE], [RE, RH], [NECK, PEL], [LS, PEL], [RS, PEL],
    [LS, LHIP], [RS, RHIP], [LS, RHIP], [RS, LHIP], [PEL, LHIP], [PEL, RHIP], [LHIP, RHIP], [LHIP, LK], [LK, LF], [RHIP, RK], [RK, RF]];
  // joint limits: pairs that may not come closer than frac x their rest distance (knees, hips, elbows, spine)
  const MINS = [[LHIP, LF, 0.72], [RHIP, RF, 0.72], [NECK, LK, 0.7], [NECK, RK, 0.7], [NECK, LF, 0.62], [NECK, RF, 0.62], [LS, LH, 0.5], [RS, RH, 0.5], [HEAD, PEL, 0.86], [LK, RK, 0.6], [LF, RF, 0.5]];
  const RADIUS = [0.11, 0.06, 0.06, 0.06, 0.05, 0.05, 0.05, 0.05, 0.1, 0.07, 0.07, 0.06, 0.06, 0.06, 0.06];
  const up = new THREE.Vector3(0, 1, 0), tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), Mx = new THREE.Matrix4();

  function makeDoll() {
    const mats = { shirt: new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true }), pants: new THREE.MeshStandardMaterial({ roughness: 0.82, flatShading: true }),
      skin: new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), hair: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), shoe: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.7 }) };
    const g = new THREE.Group(); g.visible = false;
    const cyl = (r0, r1, mat) => { const geo = new THREE.CylinderGeometry(r1, r0, 1, 7); const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
    const d = {
      g, mats,
      head: new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mats.skin),
      hair: new THREE.Mesh(new THREE.SphereGeometry(0.117, 10, 5, 0, TAU, 0, Math.PI * 0.55), mats.hair),
      torso: new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.shirt),
      hips: new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats.pants),
      segs: [[LS, LE, cyl(0.056, 0.048, mats.shirt)], [RS, RE, cyl(0.056, 0.048, mats.shirt)], [LE, LH, cyl(0.044, 0.036, mats.skin)], [RE, RH, cyl(0.044, 0.036, mats.skin)],
        [LHIP, LK, cyl(0.085, 0.068, mats.pants)], [RHIP, RK, cyl(0.085, 0.068, mats.pants)], [LK, LF, cyl(0.063, 0.052, mats.pants)], [RK, RF, cyl(0.063, 0.052, mats.pants)]],
      feet: [new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.26), mats.shoe), new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.26), mats.shoe)],
      p: new Float32Array(45), q: new Float32Array(45), rest: new Float32Array(STICKS.length), mins: new Float32Array(MINS.length),
    };
    d.head.add(d.hair); d.hair.position.y = 0.02;
    for (const m of [d.head, d.torso, d.hips, ...d.feet]) { m.castShadow = true; g.add(m); }
    R.scene.add(g);
    return d;
  }

  R.init = function (scene) { R.scene = scene; for (let i = 0; i < R.MAX; i++) R.pool.push(makeDoll()); };

  R.spawn = function (ped, vx, vz, sp, hitY = 0.6) {
    let d = R.pool.pop();
    if (!d) { d = R.active.shift(); }
    const L = ped.look;
    d.mats.shirt.color.set(L.coat ? L.jacket : L.shirt); d.mats.pants.color.set(L.pants); d.mats.skin.color.set(L.skin); d.mats.hair.color.set(L.hair);
    d.hair.visible = !L.cap || true;
    const c = Math.cos(ped.heading), s = Math.sin(ped.heading), sc = ped.scale || 1;
    const dt = 1 / 90, lift = 2.2 + sp * 0.11;
    for (let i = 0; i < 15; i++) {
      const [lx, ly, lz] = POSE[i];
      const wx = ped.x + (lx * c + lz * s) * sc, wy = ped.y + ly * sc, wz = ped.z + (-lx * s + lz * c) * sc;
      const k = 1.05 - 0.5 * M.clamp01((ly - hitY) / 1.2);
      const jx = G.rand.range(-0.8, 0.8), jz = G.rand.range(-0.8, 0.8);
      const ivx = vx * k + jx, ivy = lift * (0.75 + 0.5 * ly / 1.7) + G.rand.range(-0.5, 0.5), ivz = vz * k + jz;
      d.p[i * 3] = wx; d.p[i * 3 + 1] = wy; d.p[i * 3 + 2] = wz;
      d.q[i * 3] = wx - ivx * dt; d.q[i * 3 + 1] = wy - ivy * dt; d.q[i * 3 + 2] = wz - ivz * dt;
    }
    STICKS.forEach(([a, b], i) => { d.rest[i] = Math.hypot(POSE[a][0] - POSE[b][0], POSE[a][1] - POSE[b][1], POSE[a][2] - POSE[b][2]) * sc; });
    MINS.forEach(([a, b, fr], i) => { d.mins[i] = Math.hypot(POSE[a][0] - POSE[b][0], POSE[a][1] - POSE[b][1], POSE[a][2] - POSE[b][2]) * sc * fr; });
    d.still = 0; d.sleep = false; d.life = 0; d.pooled = false; d.landed = false; d.g.visible = true; d.g.position.set(0, 0, 0);
    R.active.push(d);
    return d;
  };

  function simulate(d, dt) {
    const p = d.p, q = d.q, g = -G.GRAVITY * dt * dt;
    let motion = 0;
    for (let i = 0; i < 15; i++) {
      const o = i * 3;
      const vx = (p[o] - q[o]) * 0.995, vy = (p[o + 1] - q[o + 1]) * 0.995, vz = (p[o + 2] - q[o + 2]) * 0.995;
      q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
      p[o] += vx; p[o + 1] += vy + g; p[o + 2] += vz;
      motion = Math.max(motion, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
    }
    for (let it = 0; it < 8; it++) {
      for (let k = 0; k < STICKS.length; k++) {
        const a = STICKS[k][0] * 3, b = STICKS[k][1] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = (len - d.rest[k]) / len * 0.5;
        p[a] += dx * diff; p[a + 1] += dy * diff; p[a + 2] += dz * diff; p[b] -= dx * diff; p[b + 1] -= dy * diff; p[b + 2] -= dz * diff;
      }
      for (let k = 0; k < MINS.length; k++) {
        const a = MINS[k][0] * 3, b = MINS[k][1] * 3;
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; if (len >= d.mins[k]) continue;
        const diff = (len - d.mins[k]) / len * 0.5;
        p[a] += dx * diff; p[a + 1] += dy * diff; p[a + 2] += dz * diff; p[b] -= dx * diff; p[b + 1] -= dy * diff; p[b + 2] -= dz * diff;
      }
      for (let i = 0; i < 15; i++) {
        const o = i * 3, r = RADIUS[i];
        const gh = G.World.groundHeight(p[o], p[o + 2], p[o + 1] + 0.4) + r;
        if (p[o + 1] < gh) {
          if (!d.landed && i === PEL && (q[o + 1] - p[o + 1]) > 0.05) { d.landed = true; G.FX.bloodPool(p[o], p[o + 1], p[o + 2]); }
          p[o + 1] = gh;
          q[o] = p[o] - (p[o] - q[o]) * 0.55; q[o + 2] = p[o + 2] - (p[o + 2] - q[o + 2]) * 0.55;
        }
      }
    }
    // walls: step back out of buildings
    for (let i = 0; i < 15; i++) {
      const o = i * 3;
      for (const s of G.World.query(p[o], p[o + 2], 0)) if (G.World.contains(s, p[o], p[o + 2]) && G.World.topAt(s, p[o], p[o + 2]) > p[o + 1] + 0.1 && s.y0 < p[o + 1]) { p[o] = q[o]; p[o + 2] = q[o + 2]; break; }
    }
    if (motion < 0.004) d.still += dt; else d.still = 0;
    if (d.still > 1.2) d.sleep = true;
    if (!d.landed && motion > 0.15 && Math.random() < 0.3) G.FX.alpha.emit({ x: p[PEL * 3], y: p[PEL * 3 + 1], z: p[PEL * 3 + 2], vx: 0, vy: -1, vz: 0, life: 0.6, size: 0.1, size1: 0.05, c0: [0.45, 0.02, 0.02, 1], c1: [0.3, 0.01, 0.01, 0.5], frame: 2, grav: 14 });
  }

  function place(d) {
    const p = d.p, P = (i, v) => v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    // limbs
    for (const [a, b, m] of d.segs) {
      P(a, tA); P(b, tB); tC.subVectors(tB, tA); const len = tC.length() || 1e-3;
      m.position.addVectors(tA, tB).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(up, tC.divideScalar(len)); m.scale.set(1, len, 1);
    }
    // torso + hips from a basis
    const basis = (top, bot, l, r, mesh, w, h, dd) => {
      P(top, tA); P(bot, tB); const yAx = tC.subVectors(tA, tB).normalize();
      const xAx = new THREE.Vector3(p[l * 3] - p[r * 3], p[l * 3 + 1] - p[r * 3 + 1], p[l * 3 + 2] - p[r * 3 + 2]);
      xAx.addScaledVector(yAx, -xAx.dot(yAx)).normalize();
      const zAx = new THREE.Vector3().crossVectors(xAx, yAx);
      Mx.makeBasis(xAx, yAx, zAx); mesh.quaternion.setFromRotationMatrix(Mx);
      mesh.position.addVectors(tA, tB).multiplyScalar(0.5); mesh.scale.set(w, Math.max(0.05, tA.distanceTo(tB)) * h, dd);
    };
    basis(NECK, PEL, LS, RS, d.torso, 0.38, 1.0, 0.21);
    basis(PEL, LK, LHIP, RHIP, d.hips, 0.32, 0.36, 0.2);
    d.hips.position.copy(P(PEL, tA)).addScaledVector(tC.subVectors(P(LK, tB), tA).normalize(), 0.05);
    // head looks along the neck
    P(HEAD, tA); P(NECK, tB); d.head.position.copy(tA); d.head.quaternion.setFromUnitVectors(up, tC.subVectors(tA, tB).normalize());
    // feet follow the shins
    [[LK, LF, d.feet[0]], [RK, RF, d.feet[1]]].forEach(([k, f, m]) => { P(f, tA); P(k, tB); m.position.copy(tA); m.quaternion.setFromUnitVectors(up, tC.subVectors(tB, tA).normalize()); });
  }

  R.update = function (dt, player) {
    const sub = Math.min(3, Math.ceil(dt / (1 / 90))), h = dt / sub;
    for (let k = R.active.length - 1; k >= 0; k--) {
      const d = R.active[k];
      d.life += dt;
      // the player's car can sweep a body again
      if (player && player.speed > 3) {
        const ca = Math.cos(player.heading), sa = Math.sin(player.heading);
        for (let i = 0; i < 15; i++) {
          const o = i * 3, dx = d.p[o] - player.pos.x, dz = d.p[o + 2] - player.pos.z;
          if (Math.abs(d.p[o + 1] - player.pos.y - 0.6) > 1.2) continue;
          const lx = dx * ca - dz * sa, lz = dx * sa + dz * ca;
          if (Math.abs(lx) < player.hw + 0.15 && Math.abs(lz) < player.hl + 0.15) {
            d.q[o] = d.p[o] - player.vel.x * h * 1.05; d.q[o + 2] = d.p[o + 2] - player.vel.z * h * 1.05; d.q[o + 1] = d.p[o + 1] - (1.5 + player.speed * 0.06) * h;
            d.sleep = false; d.still = 0;
          }
        }
      }
      if (!d.sleep) { for (let s = 0; s < sub; s++) simulate(d, h); place(d); }
      if (d.life > 50) { d.g.position.y -= dt * 0.3; if (d.life > 54) { d.g.visible = false; R.active.splice(k, 1); R.pool.push(d); } }
    }
  };
  return R;
})();
