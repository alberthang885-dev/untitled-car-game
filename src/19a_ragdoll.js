// ---------------------------------------------------------------------------
// RAGDOLLS — a killed pedestrian becomes a 15-point Verlet ragdoll with stick
// constraints (spine, shoulders, hips, elbows, knees). The body is the very
// same mesh as the animated crowd (Peds.getGeo) cut into rigid bones by part
// id and re-coloured with that person's clothes, hair, shoes and extras. The
// impact sweeps the legs faster than the head, so bodies fold over bonnets and
// tumble; they collide with the ground and walls, can be hit again, leave
// blood where they land, and fade later.
// ---------------------------------------------------------------------------
G.Ragdoll = (() => {
  const R = { pool: [], active: [], MAX: 14 };
  const Pd = G.Peds, D = Pd.D;
  // rest pose (person facing +z) — built from the same body dimensions as the ped mesh (Peds.D)
  const POSE = [[0, D.head, 0.005], [0, D.neck, 0], [D.sx, D.sh, 0], [-D.sx, D.sh, 0], [D.ex, D.el, 0], [-D.ex, D.el, 0], [D.wx, D.wr, 0.015], [-D.wx, D.wr, 0.015],
    [0, 0.93, 0], [D.lx, D.hip, 0], [-D.lx, D.hip, 0], [D.lx, D.knee, 0.01], [-D.lx, D.knee, 0.01], [D.lx, D.ank, 0], [-D.lx, D.ank, 0]];
  const HEAD = 0, NECK = 1, LS = 2, RS = 3, LE = 4, RE = 5, LH = 6, RH = 7, PEL = 8, LHIP = 9, RHIP = 10, LK = 11, RK = 12, LF = 13, RF = 14;
  const STICKS = [[HEAD, NECK], [HEAD, LS], [HEAD, RS], [NECK, LS], [NECK, RS], [LS, RS], [LS, LE], [LE, LH], [RS, RE], [RE, RH], [NECK, PEL], [LS, PEL], [RS, PEL],
    [LS, LHIP], [RS, RHIP], [LS, RHIP], [RS, LHIP], [PEL, LHIP], [PEL, RHIP], [LHIP, RHIP], [LHIP, LK], [LK, LF], [RHIP, RK], [RK, RF]];
  // joint limits: pairs that may not come closer than frac x their rest distance (knees, hips, elbows, spine)
  const MINS = [[LHIP, LF, 0.72], [RHIP, RF, 0.72], [NECK, LK, 0.7], [NECK, RK, 0.7], [NECK, LF, 0.62], [NECK, RF, 0.62], [LS, LH, 0.5], [RS, RH, 0.5], [HEAD, PEL, 0.86], [LK, RK, 0.6], [LF, RF, 0.5]];
  const RADIUS = [0.14, 0.07, 0.1, 0.1, 0.06, 0.06, 0.055, 0.055, 0.12, 0.09, 0.09, 0.07, 0.07, 0.09, 0.09];
  // rigid bones: the body mesh split by part id. limbs follow one segment; torso/pelvis/head follow a frame (top, bottom, left, right joints)
  const BONES = [
    { parts: [0], top: [NECK], bot: [PEL], l: LS, r: RS }, { parts: [1], top: [PEL], bot: [LK, RK], l: LHIP, r: RHIP }, { parts: [2], top: [HEAD], bot: [NECK], l: LS, r: RS },
    { parts: [4], a: LS, b: LE }, { parts: [5], a: LE, b: LH }, { parts: [6], a: RS, b: RE }, { parts: [7], a: RE, b: RH },
    { parts: [8], a: LHIP, b: LK }, { parts: [9, 10], a: LK, b: LF }, { parts: [11], a: RHIP, b: RK }, { parts: [12, 13], a: RK, b: RF }];
  const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3(), Mx = new THREE.Matrix4(), tX = new THREE.Vector3(), tY = new THREE.Vector3(), tZ = new THREE.Vector3(), tQ = new THREE.Quaternion();
  const col3 = [0, 0, 0];

  // bone frame quaternion + origin from a flat joint array
  function frameQ(p, bn, q, org) {
    const av = (ids, k) => { let v = 0; for (const i of ids) v += p[i * 3 + k]; return v / ids.length; };
    tY.set(av(bn.top, 0) - av(bn.bot, 0), av(bn.top, 1) - av(bn.bot, 1), av(bn.top, 2) - av(bn.bot, 2)).normalize();
    tX.set(p[bn.l * 3] - p[bn.r * 3], p[bn.l * 3 + 1] - p[bn.r * 3 + 1], p[bn.l * 3 + 2] - p[bn.r * 3 + 2]); tX.addScaledVector(tY, -tX.dot(tY)).normalize();
    tZ.crossVectors(tX, tY); Mx.makeBasis(tX, tY, tZ); q.setFromRotationMatrix(Mx);
    org.set(av(bn.top, 0), av(bn.top, 1), av(bn.top, 2));
  }
  // split the shared ped geometry into one small geometry per bone, shifted so its origin is the bone joint
  function buildBones() {
    const src = Pd.getGeo(), pos = src.attributes.position.array, cl = src.attributes.color.array, idx = src.index.array, rest = new Float32Array(45);
    POSE.forEach((v, i) => rest.set(v, i * 3));
    R.bones = BONES.map(bn => {
      const org = new THREE.Vector3(), map = new Map(), vp = [], vm = [], vo = [], vq = [], vy = [], tris = [];
      if (bn.top) { bn.q0 = new THREE.Quaternion(); frameQ(rest, bn, bn.q0, org); bn.q0inv = bn.q0.clone().invert(); }
      else { org.set(rest[bn.a * 3], rest[bn.a * 3 + 1], rest[bn.a * 3 + 2]); bn.dir0 = new THREE.Vector3(rest[bn.b * 3] - org.x, rest[bn.b * 3 + 1] - org.y, rest[bn.b * 3 + 2] - org.z).normalize(); }
      for (let t = 0; t < idx.length; t += 3) {
        if (!bn.parts.includes(Math.round(cl[idx[t] * 3]))) continue;
        for (let k = 0; k < 3; k++) {
          const v = idx[t + k];
          if (!map.has(v)) { map.set(v, vm.length); vp.push(pos[v * 3] - org.x, pos[v * 3 + 1] - org.y, pos[v * 3 + 2] - org.z); vq.push(Math.round(cl[v * 3])); vm.push(Math.round(cl[v * 3 + 1])); vo.push(Math.round(cl[v * 3 + 2])); vy.push(pos[v * 3 + 1]); }
          tris.push(map.get(v));
        }
      }
      const bd = new THREE.BufferGeometry(); bd.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3)); bd.computeBoundingSphere();
      return { bn, n: vm.length, posAttr: bd.attributes.position, mat: vm, opt: vo, part: vq, y: vy, tris: Uint16Array.from(tris), bs: bd.boundingSphere };
    });
  }

  function makeDoll() {
    const g = new THREE.Group(); g.visible = false;
    const d = { g, meshes: [], p: new Float32Array(45), q: new Float32Array(45), rest: new Float32Array(STICKS.length), mins: new Float32Array(MINS.length) };
    for (const B of R.bones) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', B.posAttr);
      const ca = new THREE.BufferAttribute(new Float32Array(B.n * 3), 3); ca.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('color', ca);
      const ia = new THREE.BufferAttribute(new Uint16Array(B.tris.length), 1); ia.setUsage(THREE.DynamicDrawUsage); geo.setIndex(ia);
      geo.boundingSphere = B.bs;
      const m = new THREE.Mesh(geo, R.mat); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); d.meshes.push(m);
    }
    R.scene.add(g);
    return d;
  }

  R.init = function (scene) {
    R.scene = scene; R.mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, flatShading: true, vertexColors: true });
    buildBones(); for (let i = 0; i < R.MAX; i++) R.pool.push(makeDoll());
  };

  // bake this person's clothes into the bone meshes (same palette + features as the animated crowd)
  function dress(d, L) {
    const vr = L.var || 0;
    R.bones.forEach((B, k) => {
      const m = d.meshes[k], ca = m.geometry.attributes.color, ia = m.geometry.index, vis = new Uint8Array(B.n);
      for (let v = 0; v < B.n; v++) {
        vis[v] = Pd.partVis(B.opt[v], L, vr) ? 1 : 0; Pd.partCol(B.mat[v], B.part[v], B.y[v], L, vr, col3);
        ca.array[v * 3] = col3[0]; ca.array[v * 3 + 1] = col3[1]; ca.array[v * 3 + 2] = col3[2];
      }
      let c = 0; for (let t = 0; t < B.tris.length; t += 3) if (vis[B.tris[t]]) { ia.array[c++] = B.tris[t]; ia.array[c++] = B.tris[t + 1]; ia.array[c++] = B.tris[t + 2]; }
      m.geometry.setDrawRange(0, c); ca.needsUpdate = true; ia.needsUpdate = true;
    });
  }

  R.spawn = function (ped, vx, vz, sp, hitY = 0.6) {
    let d = R.pool.pop();
    if (!d) { d = R.active.shift(); }
    dress(d, ped.look);
    const c = Math.cos(ped.heading), s = Math.sin(ped.heading), sc = ped.scale || 1, bd = ped.build || 1, sxz = sc * bd;
    for (const m of d.meshes) m.scale.set(sxz, sc, sxz);
    const dt = 1 / 90, lift = 2.2 + sp * 0.11, rp = new Float32Array(45);
    for (let i = 0; i < 15; i++) {
      const [lx, ly, lz] = POSE[i], ax = lx * bd;
      rp[i * 3] = ax * sc; rp[i * 3 + 1] = ly * sc; rp[i * 3 + 2] = lz * sc;
      const wx = ped.x + (ax * c + lz * s) * sc, wy = ped.y + ly * sc, wz = ped.z + (-ax * s + lz * c) * sc;
      const k = 1.05 - 0.5 * M.clamp01((ly - hitY) / 1.2);
      const jx = G.rand.range(-0.8, 0.8), jz = G.rand.range(-0.8, 0.8);
      const ivx = vx * k + jx, ivy = lift * (0.75 + 0.5 * ly / 1.7) + G.rand.range(-0.5, 0.5), ivz = vz * k + jz;
      d.p[i * 3] = wx; d.p[i * 3 + 1] = wy; d.p[i * 3 + 2] = wz;
      d.q[i * 3] = wx - ivx * dt; d.q[i * 3 + 1] = wy - ivy * dt; d.q[i * 3 + 2] = wz - ivz * dt;
    }
    const dist = (a, b) => Math.hypot(rp[a * 3] - rp[b * 3], rp[a * 3 + 1] - rp[b * 3 + 1], rp[a * 3 + 2] - rp[b * 3 + 2]);
    STICKS.forEach(([a, b], i) => { d.rest[i] = dist(a, b); });
    MINS.forEach(([a, b, fr], i) => { d.mins[i] = dist(a, b) * fr; });
    d.still = 0; d.sleep = false; d.life = 0; d.pooled = false; d.landed = false; d.g.visible = true; d.g.position.set(0, 0, 0);
    R.active.push(d);
    place(d);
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

  // rigid bone meshes follow the simulated joints
  function place(d) {
    const p = d.p;
    for (let k = 0; k < R.bones.length; k++) {
      const bn = R.bones[k].bn, m = d.meshes[k];
      if (bn.top) { frameQ(p, bn, tQ, tA); m.position.copy(tA); m.quaternion.copy(tQ).multiply(bn.q0inv); }
      else {
        tA.set(p[bn.a * 3], p[bn.a * 3 + 1], p[bn.a * 3 + 2]); tB.set(p[bn.b * 3], p[bn.b * 3 + 1], p[bn.b * 3 + 2]);
        m.position.copy(tA); m.quaternion.setFromUnitVectors(bn.dir0, tC.subVectors(tB, tA).normalize());
      }
    }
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
