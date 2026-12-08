// ---------------------------------------------------------------------------
// EXTRA MAPS — not part of the story. Each one re-dresses the Lakeside city:
//  * Frostbite : overcast winter, snow on the ground and trees, falling snow
//  * Midnight  : the city locked at 1am, every window and lamp lit
//  * Dust Bowl : a sand-blown ghost town; hazy, few people, little traffic
// Each map also grows its own terrain and buildings (see the bottom of this file).
// Complete each one at wanted 10 like Lakeside.
// ---------------------------------------------------------------------------
G.Extra = (() => {
  const X = { on: ['winter', 'midnight', 'dust'].includes(G.MAP) };
  if (!X.on) return X;
  const sky = G.Sky, su = sky.update, id = G.MAP;
  function tintGround(rgb, amt, key, mat = G.Materials.ground) {
    const ob = mat.onBeforeCompile;
    mat.onBeforeCompile = sh => { ob && ob(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(' + rgb.join(', ') + ') * (0.55 + l * 0.9), ' + amt + '); }'); };
    mat.customProgramCacheKey = () => 'tint_' + key + (mat === G.Materials.ground ? 'g' : 'f');
  }
  if (id === 'winter') {
    tintGround([0.93, 0.96, 1.0], 0.62, 'snow');
    G.Materials.foliage && tintGround([0.95, 0.97, 1.0], 0.7, 'snow', G.Materials.foliage);
    const FOG = new THREE.Color('#c9d3dc'), Z = new THREE.Color('#8e9aa8'), H = new THREE.Color('#d6dde4');
    sky.update = function (dt, focus) {
      sky.mode = 'fixed'; sky.hour = 13; su.call(sky, dt, focus);
      const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(Z); u.uHorizon.value.copy(H); u.uCloud.value = 1; }
      sky.fog.color.copy(FOG); sky.fog.near = 90; sky.fog.far = 520;
      sky.hemi.color.set('#e8eef6'); sky.hemi.groundColor.set('#9aa4ae'); sky.hemi.intensity = 0.95; sky.sun.intensity = 0.9; sky.sun.color.set('#f2f6ff');
      X.update(dt);
    };
    G.Traffic && (G.Traffic.target = 80);
  } else if (id === 'midnight') {
    sky.update = function (dt, focus) { sky.mode = 'fixed'; sky.hour = 1.0; su.call(sky, dt, focus); };
  } else if (id === 'dust') {
    tintGround([0.86, 0.7, 0.48], 0.7, 'sand');
    G.Materials.foliage && tintGround([0.78, 0.62, 0.36], 0.6, 'sand', G.Materials.foliage);
    const FOG = new THREE.Color('#d9b688'), Z = new THREE.Color('#c79a62'), H = new THREE.Color('#ecc994');
    sky.update = function (dt, focus) {
      sky.mode = 'fixed'; sky.hour = 15.5; su.call(sky, dt, focus);
      const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(Z); u.uHorizon.value.copy(H); }
      sky.fog.color.copy(FOG); sky.fog.near = 60; sky.fog.far = 380;
      sky.hemi.color.set('#ffe2b8'); sky.hemi.groundColor.set('#8a6a44'); sky.sun.color.set('#ffd49a');
      X.update(dt);
    };
    G.Traffic && (G.Traffic.target = 36);
  }
  // falling snow / blowing dust: one particle box that follows the camera
  X.init = function (scene) {
    if (id === 'midnight') return;
    const N = id === 'winter' ? 2600 : 1400, R = 60, pos = new Float32Array(N * 3), rng = new G.RNG(5);
    for (let i = 0; i < N; i++) { pos[i * 3] = rng.range(-R, R); pos[i * 3 + 1] = rng.range(0, 30); pos[i * 3 + 2] = rng.range(-R, R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: id === 'winter' ? 0xffffff : 0xe8c890, size: id === 'winter' ? 0.22 : 0.12, transparent: true, opacity: id === 'winter' ? 0.9 : 0.55, depthWrite: false });
    X.pts = new THREE.Points(g, m); X.pts.frustumCulled = false; scene.add(X.pts); X.R = R;
  };
  X.update = function (dt) {
    const p = X.pts, cam = G.CameraRig && G.CameraRig.cam; if (!p || !cam) return;
    const a = p.geometry.attributes.position, v = a.array, R = X.R, t = G.time || 0;
    const fall = id === 'winter' ? 2.2 : 0.4, wind = id === 'winter' ? 0.8 : 7;
    for (let i = 0; i < v.length; i += 3) {
      v[i] += (wind + Math.sin(t + i) * 0.6) * dt; v[i + 1] -= fall * dt * (0.7 + (i % 7) * 0.08); v[i + 2] += Math.cos(t * 0.7 + i) * 0.4 * dt;
      // wrap around the camera so the cloud never runs out
      const dx = v[i] - cam.position.x, dz = v[i + 2] - cam.position.z;
      if (dx > R) v[i] -= 2 * R; else if (dx < -R) v[i] += 2 * R;
      if (dz > R) v[i + 2] -= 2 * R; else if (dz < -R) v[i + 2] += 2 * R;
      if (v[i + 1] < cam.position.y - 12) v[i + 1] += 34; else if (v[i + 1] > cam.position.y + 22) v[i + 1] -= 34;
    }
    a.needsUpdate = true;
  };
  // ===================================================================== own terrain + buildings per map
  //  * Frostbite : snow drifts and mounds, frozen ponds, chalets with drivable snowy roofs, a church, ski jumps, pine woods
  //  * Midnight  : two raised neon decks per block (ramps up, a gap to jump between) with glass towers standing on them
  //  * Dust Bowl : rolling sand dunes, red-rock mesas (some with a ramp to the top), a wild-west main street, adobe, cacti
  const C = G.City, CB = () => G.CityBlocks, WAdd = o => G.World.add(o), feats = new Map();
  const dq = (fb, a, b, c, d, n) => fb.quad(a, b, c, d, n);
  function padK(f, x, z) { let k = 1; for (const p of f.pads) { const dx = Math.max(0, Math.abs(x - p.x) - p.hx), dz = Math.max(0, Math.abs(z - p.z) - p.hz); if (dx < 7 && dz < 7) k = Math.min(k, M.smoothstep(0, 7, Math.hypot(dx, dz))); } return k; }
  const inPad = (f, x, z, m) => f.pads.some(p => Math.abs(x - p.x) < p.hx + m && Math.abs(z - p.z) < p.hz + m);
  function featuresOf(b) {
    const k = Math.round(b.cx) + ',' + Math.round(b.cz); let f = feats.get(k); if (f) return f;
    const rng = new G.RNG(Math.abs(Math.round(b.cx) * 7919 + Math.round(b.cz) * 104729) + (id === 'dust' ? 71 : 37)), LX = C.LXI, LZ = C.LZI;
    f = { pads: [], houses: [], slots: [], trees: [], small: [] };
    const pad = (x, z, hx, hz) => { f.pads.push({ x, z, hx, hz }); };
    const midHalf = LZ - 15; // the strip between the two street-front rows
    if (id === 'winter') {
      for (const s of [-1, 1]) for (let x = -LX + 4; x < LX - 10;) { // chalets along both street fronts
        const w = rng.range(9, 13), d = rng.range(8, 10.5);
        if (x + w > LX - 3) break;
        if (rng.chance(0.78)) { const c = { x: b.cx + x + w / 2, z: b.cz + s * (LZ - d / 2 - 1.5), w, d, h: rng.pick([3.4, 3.6, 6.4, 6.8]), s }; f.houses.push(c); pad(c.x, c.z, w / 2 + 1, d / 2 + 1); }
        x += w + rng.range(5, 12);
      }
      const kinds = rng.shuffle ? null : null, opts = ['church', 'pond', 'jump', 'mound', 'woods'];
      for (let i = 0; i < 3; i++) {
        const x = b.cx + (i - 1) * (2 * LX / 3); let kd = opts[Math.floor(rng.next() * opts.length)];
        if (kd === 'church' && f.slots.some(q => q.kind === 'church')) kd = 'woods';
        const q = { kind: kd, x, z: b.cz + rng.range(-3, 3) }; f.slots.push(q);
        if (kd === 'church') pad(q.x, q.z, 13, 8);
        else if (kd === 'pond') { q.rx = rng.range(13, 18); q.rz = rng.range(8, Math.min(12, midHalf - 2)); }
        else if (kd === 'jump') { q.dir = i === 0 ? -1 : i === 2 ? 1 : rng.pick([-1, 1]); q.x = x - q.dir * 4; pad(q.x - q.dir * 6, q.z, 19, 6); }
        else if (kd === 'mound') { q.r = rng.range(11, 15); q.h = rng.range(3.5, 5.2); }
      }
      for (let i = 0; i < 40 && f.trees.length < 22; i++) {
        const x = b.cx + rng.range(-LX + 3, LX - 3), z = b.cz + rng.range(-LZ + 3, LZ - 3);
        if (inPad(f, x, z, 2.5) || f.slots.some(q => (q.kind === 'pond' && Math.hypot((x - q.x) / (q.rx + 3), (z - q.z) / (q.rz + 3)) < 1) || (q.kind === 'mound' && Math.hypot(x - q.x, z - q.z) < q.r * 0.7))) continue;
        f.trees.push([x, z, rng.range(0.8, 1.25)]);
      }
      for (let i = 0; i < 2; i++) if (rng.chance(0.6)) { const x = b.cx + rng.range(-LX + 6, LX - 6), z = b.cz + rng.range(-midHalf, midHalf); if (!inPad(f, x, z, 2)) f.small.push([x, z]); }
    } else { // dust
      const row = rng.chance(0.65) ? rng.pick([-1, 1]) : 0;
      for (const s of [-1, 1]) for (let x = -LX + 3; x < LX - 8;) {
        const main = s === row, w = main ? rng.range(8, 12) : rng.range(9, 14), d = main ? rng.range(11, 14) : rng.range(8, 11);
        if (x + w > LX - 2) break;
        if (main ? rng.chance(0.82) : rng.chance(0.4)) { const c = { x: b.cx + x + w / 2, z: b.cz + s * (LZ - d / 2 - (main ? 0.3 : 3)), w, d, h: main ? rng.range(4.4, 6.4) : rng.range(3.4, 4.2), s, main }; f.houses.push(c); pad(c.x, c.z, w / 2 + 1, d / 2 + 1); }
        x += w + (main ? (rng.chance(0.2) ? 7 : 0.4) : rng.range(8, 16));
      }
      const mi = rng.chance(0.55) ? rng.pick([0, 2]) : -1;
      for (let i = 0; i < 3; i++) {
        const x = b.cx + (i - 1) * (2 * LX / 3), q = { kind: 'dunes', x, z: b.cz };
        if (i === mi) { q.kind = 'mesa'; q.r = rng.range(10, 14); q.climb = rng.chance(0.6); q.h = q.climb ? rng.range(6.5, 8.5) : rng.range(14, 22); q.z = b.cz + rng.range(-3, 3); pad(q.x, q.z, q.r, q.r);
          if (q.climb) { q.dir = i === 0 ? 1 : -1; q.rx = q.x + q.dir * (q.r * 0.93 + 15); pad(q.rx, q.z, 15.5, 4.5); } }
        else if (mi >= 0 && i === 1) q.kind = 'dunes';
        else if (rng.chance(0.5)) { q.kind = rng.pick(['tower', 'mill']); q.z = b.cz + rng.range(-8, 8); pad(q.x, q.z, 3, 3); }
        f.slots.push(q);
      }
      for (let i = 0; i < 40 && f.trees.length < 12; i++) {
        const x = b.cx + rng.range(-LX + 3, LX - 3), z = b.cz + rng.range(-LZ + 3, LZ - 3);
        if (!inPad(f, x, z, 3)) f.trees.push([x, z, rng.range(0.8, 1.3), rng.int(0, 2), rng.range(0, TAU)]);
      }
    }
    feats.set(k, f); return f;
  }
  X._feats = featuresOf;
  function terrH(b, x, z) {
    const f = featuresOf(b), lx = Math.abs(x - b.cx), lz = Math.abs(z - b.cz);
    const edge = M.smoothstep(0, 9, Math.min(C.LXI - lx, C.LZI - lz)); if (edge <= 0) return 0;
    let h;
    if (id === 'winter') {
      h = Math.max(0, (M.fbm2(x / 38, z / 38, 3) - 0.38) * 7) + Math.max(0, M.fbm2(x / 11 + 3, z / 11, 2) - 0.45) * 1.2; // snow drifts
      for (const q of f.slots) {
        if (q.kind === 'mound') { const d = Math.hypot(x - q.x, z - q.z) / q.r; if (d < 1) { const s = 1 - d * d; h = Math.max(h, q.h * s * s); } }
        else if (q.kind === 'pond') { const d = Math.hypot((x - q.x) / q.rx, (z - q.z) / q.rz); if (d < 1.6) h *= M.smoothstep(1, 1.6, d); }
      }
    } else {
      const u = (x * 0.9 + z * 0.43) / 30 + M.fbm2(x / 60, z / 60, 2) * 1.5, p = u - Math.floor(u);
      const prof = p < 0.78 ? Math.pow(p / 0.78, 1.6) : (1 - p) / 0.22; // long windward slope, short slip face
      h = prof * (1 + Math.max(0, M.fbm2(x / 70 + 5, z / 70, 2) - 0.3) * 8) + (M.noise2(x * 0.25, z * 0.25) - 0.5) * 0.25;
    }
    return Math.max(0, h) * edge * padK(f, x, z);
  }
  X._h = terrH;
  const onIce = (b, x, z) => id === 'winter' && featuresOf(b).slots.some(q => q.kind === 'pond' && Math.hypot((x - q.x) / q.rx, (z - q.z) / q.rz) < 1);
  if (id !== 'midnight') {
    const base0 = G.City.base;
    G.City.base = G.World.baseFn = function (x, z) {
      const o = base0(x, z);
      if (o.type === 'concrete' || o.type === 'dirt') { const b = (C.ENDLESS && C.streamCell(x, z)) || C.blockAt(x, z); if (b && !b.pond) { o.h = C.CURB + terrH(b, x, z); o.type = id === 'dust' ? 'sand' : onIce(b, x, z) ? 'ice' : 'snow'; } }
      return o;
    };
  }
  function terrain(fb, b) {
    const cs = 2.6, x0 = b.cx - C.LXI, z0 = b.cz - C.LZI, nx = Math.ceil(2 * C.LXI / cs), nz = Math.ceil(2 * C.LZI / cs), sx = 2 * C.LXI / nx, sz = 2 * C.LZI / nz;
    const H = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H.push(C.CURB + 0.02 + terrH(b, x0 + i * sx, z0 + j * sz));
    const col = new THREE.Color(), snow = id === 'winter';
    fb.facade(0, 3, 3, 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const xa = x0 + i * sx, za = z0 + j * sz, h00 = H[j * (nx + 1) + i], h10 = H[j * (nx + 1) + i + 1], h01 = H[(j + 1) * (nx + 1) + i], h11 = H[(j + 1) * (nx + 1) + i + 1];
      if (h00 + h10 + h01 + h11 < 4 * C.CURB + 0.12) continue;
      for (const t of [[[xa, h00, za], [xa, h01, za + sz], [xa + sx, h10, za]], [[xa + sx, h10, za], [xa, h01, za + sz], [xa + sx, h11, za + sz]]]) {
        const e1 = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], e2 = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, sl = 1 - Math.abs(n[1] / l), r = (M.noise2(t[0][0] * 0.3, t[0][2] * 0.3) - 0.5) * 0.05;
        if (snow) col.setRGB(0.9 - sl * 0.25 + r, 0.93 - sl * 0.2 + r, 0.98 - sl * 0.08 + r);
        else col.setRGB(0.84 - sl * 0.2 + r, 0.66 - sl * 0.18 + r, 0.42 - sl * 0.12 + r);
        fb.color(col); fb.tri(t[0], t[1], t[2], [n[0] / l, n[1] / l, n[2] / l]);
      }
    }
  }
  const hAt = (b, x, z) => C.CURB + terrH(b, x, z);

  // ------------------------------------------------------------ Frostbite pieces
  function gableRoof(fb, x, z, w, d, eave, rise, wallC) { // ridge along x; snow on top, dark wood edges; drivable
    const hx = w / 2, hz = d / 2, o = 0.7, ridge = eave + rise, X0 = x - hx - o, X1 = x + hx + o;
    fb.color(wallC); for (const sx of [-1, 1]) fb.tri([x + sx * hx, eave, z - hz], [x + sx * hx, eave, z + hz], [x + sx * hx, ridge, z], [sx, 0, 0]);
    const nl = Math.hypot(hz + o, rise);
    fb.color('#f4f7fb'); dq(fb, [X0, eave - 0.3, z - hz - o], [X1, eave - 0.3, z - hz - o], [X1, ridge, z], [X0, ridge, z], [0, (hz + o) / nl, -rise / nl]);
    dq(fb, [X0, eave - 0.3, z + hz + o], [X1, eave - 0.3, z + hz + o], [X1, ridge, z], [X0, ridge, z], [0, (hz + o) / nl, rise / nl]);
    fb.color('#3a2a1e'); for (const sz of [-1, 1]) fb.beam([X0, eave - 0.42, z + sz * (hz + o)], [X1, eave - 0.42, z + sz * (hz + o)], 0.22);
    WAdd({ kind: 'box', cx: x, cz: z, hx, hz, rot: 0, y0: 0, y1: eave, surf: 'roof' });
    for (const s of [-1, 1]) WAdd({ kind: 'ramp', cx: x, cz: z + s * (hz + o) / 2, hx: hx + o, hz: (hz + o) / 2, rot: s < 0 ? 0 : Math.PI, hA: eave - 0.3, hB: ridge, y0: 0, curve: 1, surf: 'roof' });
    return ridge;
  }
  function chalet(ctx, rng, c) {
    const fb = ctx.fb, wood = rng.chance(0.55), wallC = wood ? rng.pick(['#6a4a32', '#7a5638', '#5a3e2a', '#8a3a2a']) : rng.pick(['#ece2cc', '#d8c8a8', '#c9d2d8']);
    fb.facade(2, 2.6, 3.2, rng.range(0, 97), 0, rng.int(0, 5), rng.range(0.4, 0.65), rng.int(0, 3)); fb.color(wallC);
    fb.box(c.x, 0.15, c.z, c.w, c.h - 0.15, c.d, 0, { top: false, uvBaseY: 0.15 });
    fb.style(0);
    const ridge = gableRoof(fb, c.x, c.z, c.w, c.d, c.h, c.d * rng.range(0.38, 0.5), wallC);
    fb.color('#5a4a40'); const chx = c.x + rng.range(-c.w / 3, c.w / 3), chz = c.z + rng.range(-1, 1) * c.d / 5; fb.box(chx, c.h, chz, 0.9, ridge - c.h + 0.6, 0.9); fb.color('#f4f7fb'); fb.box(chx, ridge + 0.6, chz, 1.1, 0.18, 1.1);
    fb.color('#3a2418'); const fz = c.z + c.s * (c.d / 2 + 0.05); dq(fb, [c.x - 0.6, 0.15, fz], [c.x + 0.6, 0.15, fz], [c.x + 0.6, 2.4, fz], [c.x - 0.6, 2.4, fz], [0, 0, c.s]);
  }
  function church(ctx, rng, q) {
    const fb = ctx.fb, x = q.x, z = q.z, w = 18, d = 10, h = 7.5, wallC = '#e8e4dc';
    fb.facade(2, 2.2, 7, 11, 0, 1, 0.5, 1); fb.color(wallC); fb.box(x, 0.15, z, w, h - 0.15, d, 0, { top: false, uvBaseY: 0.15 }); fb.style(0);
    gableRoof(fb, x, z, w, d, h, 4.5, wallC);
    const tx = x + (rng.chance(0.5) ? 1 : -1) * (w / 2 + 2.2);
    fb.facade(2, 1.6, 4, 5, 0, 1, 0.3, 1); fb.color(wallC); fb.box(tx, 0.15, z, 4.4, 17, 4.4, 0, { roofColor: '#4a4e56' }); fb.style(0);
    fb.color('#3a4048'); fb.cone(tx, 17.15, z, 3.3, 9, 4, Math.PI / 4); fb.color('#d8b040'); fb.beam([tx, 26, z], [tx, 28.2, z], 0.18); fb.beam([tx - 0.7, 27.4, z], [tx + 0.7, 27.4, z], 0.16);
    WAdd({ kind: 'box', cx: tx, cz: z, hx: 2.2, hz: 2.2, rot: 0, y0: 0, y1: 17.15, surf: 'roof' });
  }
  function pond(fb, b, q) {
    fb.facade(0, 3, 3, 1); fb.color('#bfe2f0');
    const pts = []; for (let i = 0; i < 24; i++) { const a = -i / 24 * TAU; pts.push([q.x + Math.cos(a) * q.rx, C.CURB + 0.05, q.z + Math.sin(a) * q.rz]); }
    fb.poly(pts, [0, 1, 0]);
    fb.color('#e8f6fc'); for (let k = 0; k < 5; k++) { const a = k * 1.3, r = 0.3 + k * 0.1; fb.beam([q.x + Math.cos(a) * q.rx * r, C.CURB + 0.06, q.z + Math.sin(a) * q.rz * r], [q.x + Math.cos(a + 0.9) * q.rx * (r + 0.3), C.CURB + 0.06, q.z + Math.sin(a + 0.9) * q.rz * (r + 0.3)], 0.12, 0.01); }
  }
  function snowman(fb, b, x, z) { const y = hAt(b, x, z) - 0.2; fb.color('#f6f8fb'); fb.sphere(x, y + 0.7, z, 0.8, 8, 6); fb.sphere(x, y + 1.8, z, 0.55, 8, 6); fb.sphere(x, y + 2.6, z, 0.38, 8, 6); fb.color('#e07020'); fb.beam([x, y + 2.6, z + 0.3], [x, y + 2.6, z + 0.75], 0.1, 0.1); fb.color('#202020'); fb.box(x, y + 2.9, z, 0.5, 0.4, 0.5); }
  function fillWinter(ctx, b, rng) {
    const f = featuresOf(b), fb = ctx.fb;
    terrain(fb, b);
    for (const c of f.houses) chalet(ctx, rng, c);
    for (const q of f.slots) {
      if (q.kind === 'church') church(ctx, rng, q);
      else if (q.kind === 'pond') pond(fb, b, q);
      else if (q.kind === 'jump') { CB().addRamp(q.x, q.z, q.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 22, 7, C.CURB, 5.8, 1.7, '#3a7ad9'); X.jumps = (X.jumps || 0) + 1; }
    }
    for (const [x, z, s] of f.trees) CB().trees.push([x, hAt(b, x, z) - 0.1, z, s, 1]);
    for (const [x, z] of f.small) snowman(fb, b, x, z);
    return 0.6;
  }

  // ------------------------------------------------------------ Midnight pieces
  function neon(fb, x0, x1, z0, z1, y, accent) {
    const saved = fb.b.f.slice(), s2 = fb.b.f2.slice(); fb.b.f = [9, 3, 3, saved[3]]; fb.b.f2 = [0, 0, 0, accent];
    fb.color('#111'); fb.box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0 + 0.3, 0.6, z1 - z0 + 0.3, 0, { top: false });
    fb.b.f = saved; fb.b.f2 = s2;
  }
  function deck(ctx, rng, x0, x1, z0, z1, H, accent) {
    const fb = ctx.fb;
    fb.facade(1, 3, 4.6, rng.range(0, 97), 4.2, rng.int(0, 5), 0.7, accent); fb.color(rng.pick(['#2b323b', '#1f2833', '#3a434e']));
    fb.box((x0 + x1) / 2, 0.15, (z0 + z1) / 2, x1 - x0, H - 0.15, z1 - z0, 0, { uvBaseY: 0.15, roofColor: '#2a2c33' });
    WAdd({ kind: 'box', cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, rot: 0, y0: 0, y1: H, surf: 'roof' });
    neon(fb, x0, x1, z0, z1, H - 0.75, accent);
    fb.style(0); fb.color('#f2f2f2'); for (let x = x0 + 6; x < x1 - 4; x += 6) fb.box(x, H, (z0 + z1) / 2, 0.18, 0.02, Math.max(1, z1 - z0 - 8)); // parking bay lines
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) ctx.beacons && ctx.beacons.push([x, H + 0.4, z]);
  }
  function fillMidnight(ctx, b, rng) {
    const H = 5.4, gap = 18, RL = 28, RW = 10, w0 = b.cx - C.LXI, e0 = b.cx + C.LXI, z0 = b.cz - C.LZI, z1 = b.cz + C.LZI, g0 = b.cx - gap / 2, g1 = b.cx + gap / 2, acc = rng.int(0, 3);
    deck(ctx, rng, w0, g0, z0 + RW, z1, H, acc); deck(ctx, rng, w0 + RL, g0, z0, z0 + RW, H, acc);
    deck(ctx, rng, g1, e0, z0, z1 - RW, H, (acc + 1) % 4); deck(ctx, rng, g1, e0 - RL, z1 - RW, z1, H, (acc + 1) % 4);
    CB().addRamp(w0 + RL / 2, z0 + RW / 2, Math.PI / 2, RL, RW - 0.4, C.CURB, H, 1, '#4a4e58');
    CB().addRamp(e0 - RL / 2, z1 - RW / 2, -Math.PI / 2, RL, RW - 0.4, C.CURB, H, 1, '#4a4e58');
    const kz = b.cz + rng.range(-6, 6);
    CB().addRamp(g0 - 4, kz, Math.PI / 2, 8, 6, H, H + 1.8, 1.6, '#ff3fb0'); CB().addRamp(g1 + 4, kz + rng.range(-4, 4), -Math.PI / 2, 8, 6, H, H + 1.8, 1.6, '#3ff0ff');
    // glass towers standing on the decks, clear of the kicker lane
    const types = [G.Buildings.towerSetback, G.Buildings.towerCylinder, G.Buildings.towerTwist, G.Buildings.towerDeco, G.Buildings.towerTaper];
    for (const [xa, xb] of [[w0 + 6, g0 - 14], [g1 + 14, e0 - 6]]) {
      const w = Math.min(xb - xa, rng.range(20, 28)), d = rng.range(16, 22), cx = rng.range(xa + w / 2, xb - w / 2), cz = (rng.chance(0.5) ? 1 : -1) * rng.range(4, C.LZI - RW - d / 2 - 2) + b.cz;
      rng.pick(types)(ctx, { cx, cz, w, d }, rng.range(42, 96), rng);
    }
    for (let k = 0; k < 4; k++) CB().props.push({ type: 'bench', x: b.cx + rng.pick([-1, 1]) * 5, z: b.cz + rng.range(-C.LZI + 4, C.LZI - 4), rot: rng.pick([Math.PI / 2, -Math.PI / 2]) });
    X.decks = (X.decks || 0) + 1;
    return 0.35;
  }

  // ------------------------------------------------------------ Dust Bowl pieces
  function storefront(ctx, rng, c) {
    const fb = ctx.fb, wood = rng.pick(['#8a6a4a', '#a07850', '#6e5640', '#b89a70', '#7a4a3a', '#5a6a70', '#9a8a6a']), face = c.z + c.s * c.d / 2;
    fb.facade(2, 2.4, 3.4, rng.range(0, 97), 0, 2, rng.range(0.15, 0.35), 0); fb.color(wood);
    fb.box(c.x, 0.15, c.z, c.w, c.h - 0.15, c.d, 0, { uvBaseY: 0.15, roofColor: '#5a4a3a' });
    WAdd({ kind: 'box', cx: c.x, cz: c.z, hx: c.w / 2, hz: c.d / 2, rot: 0, y0: 0, y1: c.h, surf: 'wood' });
    fb.style(0); fb.color(wood, 0.85); fb.box(c.x, c.h, face - c.s * 0.2, c.w, rng.range(1.6, 2.8), 0.3); // the false front
    fb.color('#e8dcc0'); fb.box(c.x, c.h + 0.6, face + c.s * 0.0, Math.min(5, c.w - 1.6), 0.9, 0.36);
    ctx.signs.push({ x: c.x, y: 4.6, z: face + c.s * 0.08, nx: 0, nz: c.s, w: Math.min(4.2, c.w - 1.6), idx: rng.int(0, G.Tex.signNames.length - 1) });
    fb.color('#5a4030'); const pz = face + c.s * 2.6;
    for (const sx of [-1, 1]) fb.beam([c.x + sx * (c.w / 2 - 0.4), 0.15, pz], [c.x + sx * (c.w / 2 - 0.4), 3.3, pz], 0.2);
    fb.color('#6a5038'); dq(fb, [c.x - c.w / 2, 3.6, face], [c.x + c.w / 2, 3.6, face], [c.x + c.w / 2, 3.2, pz], [c.x - c.w / 2, 3.2, pz], [0, 0.99, c.s * 0.12]);
    fb.color('#7a5a3e'); fb.box(c.x, 0.15, (face + pz) / 2, c.w, 0.22, 2.6);
  }
  function adobe(ctx, rng, c) {
    const fb = ctx.fb, wallC = rng.pick(['#c98f5e', '#d4a373', '#b97a4e', '#deb887', '#c88a6a']), face = c.z + c.s * c.d / 2;
    fb.facade(2, 3.2, 3.6, rng.range(0, 97), 0, 3, 0.2, 0); fb.color(wallC);
    fb.box(c.x, 0.15, c.z, c.w, c.h - 0.15, c.d, 0, { uvBaseY: 0.15, roofColor: '#b07a50' });
    WAdd({ kind: 'box', cx: c.x, cz: c.z, hx: c.w / 2, hz: c.d / 2, rot: 0, y0: 0, y1: c.h, surf: 'roof' });
    fb.style(0); fb.color(wallC, 0.92); fb.box(c.x, c.h, c.z, c.w, 0.5, c.d, 0, { top: false });
    fb.color('#5a3a22'); for (let x = -c.w / 2 + 1.2; x < c.w / 2 - 0.6; x += 1.6) fb.beam([c.x + x, c.h - 0.6, face - c.s * 0.3], [c.x + x, c.h - 0.6, face + c.s * 0.7], 0.2);
    fb.color('#3a2a1e'); dq(fb, [c.x - 0.6, 0.15, face + c.s * 0.05], [c.x + 0.6, 0.15, face + c.s * 0.05], [c.x + 0.6, 2.3, face + c.s * 0.05], [c.x - 0.6, 2.3, face + c.s * 0.05], [0, 0, c.s]);
  }
  function mesa(ctx, rng, b, q) {
    const fb = ctx.fb, cols = ['#a0522d', '#b8653a', '#8b4a2b', '#c07850', '#9a5a3a'], rot = rng.range(0, TAU), n = Math.ceil(q.h / 2.4);
    fb.facade(0, 3, 3, 1);
    for (let k = 0; k < n; k++) { const y0 = C.CURB + k * q.h / n - (k ? 0 : 1), y1 = C.CURB + (k + 1) * q.h / n, r = q.r * (1 - k * (q.climb ? 0.004 : 0.02)); fb.color(cols[k % cols.length]); fb.prism(q.x, q.z, r, 9, y0, y1, rot + k * 0.05, { top: k === n - 1, roofColor: '#c08a5a' }); }
    WAdd({ kind: 'cyl', cx: q.x, cz: q.z, r: q.r * 0.93, y0: 0, y1: C.CURB + q.h, surf: 'sand' });
    if (q.climb) CB().addRamp(q.rx, q.z, q.dir > 0 ? -Math.PI / 2 : Math.PI / 2, 30, 7, C.CURB, C.CURB + q.h + 0.45, 1, '#8a6a4a');
    for (let k = 0; k < 6; k++) { const a = rng.range(0, TAU), r = q.r + rng.range(1, 4), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (q.climb && Math.abs(z - q.z) < 5 && Math.sign(x - q.x) === -q.dir) continue; const s = rng.range(0.8, 2.2); fb.color(rng.pick(cols)); fb.prism(x, z, s, 6, hAt(b, x, z) - 0.4, hAt(b, x, z) + s * 1.2, a, {}); }
  }
  function waterTower(fb, b, x, z) {
    const y = C.CURB; fb.color('#5a4838'); for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) fb.beam([x + lx * 2.2, y, z + lz * 2.2], [x + lx * 1.6, y + 7, z + lz * 1.6], 0.25);
    fb.beam([x - 2, y + 3.5, z - 2], [x + 2, y + 3.5, z + 2], 0.12); fb.beam([x + 2, y + 3.5, z - 2], [x - 2, y + 3.5, z + 2], 0.12);
    fb.color('#8a6040'); fb.cyl(x, y + 7, z, 2.6, 4, 12, true); fb.color('#5a3a28'); fb.cone(x, y + 11, z, 2.9, 1.8, 12);
    WAdd({ kind: 'cyl', cx: x, cz: z, r: 2.4, y0: 0, y1: y + 11, surf: 'wood' });
  }
  function windmill(fb, b, x, z, rng) {
    const y = C.CURB, a0 = rng.range(0, TAU); fb.color('#6a6a68'); for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) fb.beam([x + lx * 1.6, y, z + lz * 1.6], [x + lx * 0.25, y + 10, z + lz * 0.25], 0.16);
    fb.color('#c8c4b8'); for (let k = 0; k < 14; k++) { const a = a0 + k / 14 * TAU; fb.beam([x, y + 10.3 + Math.sin(a) * 0.4, z + 0.5 + Math.cos(a) * 0.4], [x, y + 10.3 + Math.sin(a) * 2.6, z + 0.5 + Math.cos(a) * 2.6], 0.5, 0.05); }
    fb.color('#8a8478'); fb.beam([x, y + 10.3, z + 0.2], [x, y + 10.3, z - 3], 0.12); fb.box(x, y + 9.5, z - 3, 0.06, 1.6, 2);
    WAdd({ kind: 'cyl', cx: x, cz: z, r: 1.2, y0: 0, y1: y + 10, surf: 'metal' });
  }
  function cactus(fb, b, x, z, s, kind, a) {
    const y = hAt(b, x, z) - 0.2, h = (3 + kind) * s; fb.color('#4f7a3a'); fb.cyl(x, y, z, 0.42 * s, h, 8, true, 0.36 * s);
    for (const side of kind ? [-1, 1] : [1]) { const ax = Math.cos(a) * side, az = Math.sin(a) * side, ah = h * (0.4 + side * 0.08); fb.beam([x, y + ah, z], [x + ax * 1.2 * s, y + ah, z + az * 1.2 * s], 0.5 * s); fb.cyl(x + ax * 1.2 * s, y + ah - 0.2, z + az * 1.2 * s, 0.3 * s, 1.6 * s, 6, true, 0.26 * s); }
    WAdd({ kind: 'cyl', cx: x, cz: z, r: 0.45 * s, y0: 0, y1: y + h, surf: 'wood' });
  }
  function fillDust(ctx, b, rng) {
    const f = featuresOf(b), fb = ctx.fb;
    terrain(fb, b);
    for (const c of f.houses) (c.main ? storefront : adobe)(ctx, rng, c);
    for (const q of f.slots) { if (q.kind === 'mesa') mesa(ctx, rng, b, q); else if (q.kind === 'tower') waterTower(fb, b, q.x, q.z); else if (q.kind === 'mill') windmill(fb, b, q.x, q.z, rng); }
    for (const [x, z, s, k, a] of f.trees) cactus(fb, b, x, z, s, k, a);
    return 0;
  }
  X.fill = function (ctx, b, rng) { return id === 'winter' ? fillWinter(ctx, b, rng) : id === 'midnight' ? fillMidnight(ctx, b, rng) : fillDust(ctx, b, rng); };
  return X;
})();
