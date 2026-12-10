// ---------------------------------------------------------------------------
// M.O.O.N. — Motor Overdrive Orbital Nightmare (story map).
//  * Unlock: the first time you're wrecked on Lakeside at wanted 10+, a UFO
//    abducts your car and the game asks whether to continue on the moon.
//  * On the moon: low gravity, a black starry sky with the Earth in it, grey
//    regolith, crater rims to jump over, sparse white moon-base modules, and
//    aliens in bullet-shaped hover cars that get stronger every wanted level.
//    Slightly harder than Lakeside, 1.5x money, complete at wanted 15.
// ---------------------------------------------------------------------------
G.Moon = (() => {
  const MO = { on: G.MAP === 'moon' };
  MO.MILESTONES = [
    { lv: 2, line: 'INTRUDER!', sub: 'HOVER PATROLS ARE COMING FOR YOU', color: '#3dff8a', who: 'alien' },
    { lv: 3, line: 'SAUCERS!', sub: 'THEY WILL BEAM YOU UP', color: '#6aff8a', who: 'alien' },
    { lv: 5, line: 'HEAVY HOVERS!', sub: 'ARMOURED UNITS LAUNCHED', color: '#ffa53c', who: 'alien' },
    { lv: 7, line: 'TWO SAUCERS!', sub: 'THE FLEET IS WAKING UP', color: '#20e0ff', who: 'alien' },
    { lv: 10, line: 'ORBITAL NIGHTMARE!', sub: 'EVERY ALIEN ON THE MOON', color: '#ff5a64', who: 'alien' },
    { lv: 12, line: 'THREE SAUCERS!', sub: 'NOWHERE TO HIDE', color: '#e04dff', who: 'alien' },
    { lv: 15, line: 'MOON CONQUERED!', sub: 'THE ALIENS GIVE UP. FOR NOW.', color: '#ffd166', who: 'alien' },
  ];

  // alien hover cars: smooth bullets with glowing pads and no wheels (16_vehicle_mesh p.hover)
  const bullet = { L: 4.9, W: 1.95, clear: 0.32, WB: 2.8, wheelZ: 0, track: 0.84, wheelR: 0.34, wheelW: 0.26,
    top: [[0, 0.78], [0.08, 0.96], [0.26, 1.14], [0.46, 1.2], [0.64, 1.1], [0.8, 0.9], [0.92, 0.72], [1, 0.52]], belt: [0.84, 0.72], tumble: 0.92, plan: [0.3, 0.42], flare: 0, bumper: [0.4, 0.42], crown: 0.14,
    ws: [0.6, 0.82], rw: [0.18, 0.36], side: [0.36, 0.6], bPillar: 0 };
  G.Vehicles.add('alienhover', { name: 'HOVER INTERCEPTOR', maker: 'ZORB', cls: 'ALIEN', traffic: true, paint: '#cfd6dc', accent: '#3dff8a', body: bullet,
    parts: { head: 'bar', tail: 'bar', hover: true, exhaust: 'none', mirrors: false, rims: 'aero' },
    stats: { topSpeed: 74, accel: 14, brake: 30, grip: 13, turn: 2.0, drift: 0.5, driftGrip: 1.8, driftAngle: 0.45, nitro: 4, nitroAccel: 10, mass: 1500, drive: 'AWD', armor: 1.3 },
    sound: { cyl: 2, base: 1.6, rough: 0.1, whine: 0.6 } });
  G.Vehicles.add('alienheavy', { name: 'HOVER ENFORCER', maker: 'ZORB', cls: 'ALIEN', traffic: true, paint: '#7a8288', accent: '#3dff8a', body: Object.assign({}, bullet, { L: 5.6, W: 2.3, WB: 3.2, top: bullet.top.map(([t, y]) => [t, y * 1.18]), belt: [0.98, 0.86] }),
    parts: { head: 'bar', tail: 'bar', hover: true, exhaust: 'none', mirrors: false, rims: 'aero', bullbar: true },
    stats: { topSpeed: 66, accel: 12, brake: 28, grip: 13, turn: 1.8, drift: 0.4, driftGrip: 1.9, driftAngle: 0.4, nitro: 4, nitroAccel: 9, mass: 3200, drive: 'AWD', armor: 2.2 },
    sound: { cyl: 2, base: 1.2, rough: 0.2, whine: 0.5 } });

  // ------------------------------------------------------------ the abduction (Lakeside, wanted 10+)
  MO.intercept = function (run) {
    const d = G.Save.data; d.unlocked = d.unlocked || {};
    if (G.MAP !== 'lakeside' || d.unlocked.moon || (G.Tutorial && G.Tutorial.active) || Math.max(run.maxW || 0, G.Police.level) < 10) return false;
    d.unlocked.moon = Date.now(); G.Save.saveNow();
    abduct();
    return true;
  };
  function abduct() {
    const P = G.Player, vc = P.vc, scene = G.Game.scene, u = G.Threats.ufoMesh();
    const base = vc.pos.clone(), hd = vc.heading; u.g.position.set(base.x + 40, base.y + 70, base.z - 30); u.g.scale.setScalar(1.4); scene.add(u.g);
    G.Police.reset();
    G.HUD.comic && G.HUD.comic('ABDUCTION!', 'THEY CAME BACK FOR YOU', '#6aff8a', 3600, 'alien');
    let t = 0; const cam = G.CameraRig.cam, car = new THREE.Vector3();
    G.Cine = dt => {
      t += dt;
      const hover = new THREE.Vector3(base.x, base.y + 20, base.z);
      if (t < 2.4) u.g.position.lerp(hover, 1 - Math.exp(-2.2 * dt)); else u.g.position.copy(hover);
      u.ring.rotation.y += dt * 3; const beamOn = t > 2.2;
      u.beam.visible = u.core.visible = beamOn; if (beamOn) { u.beam.scale.set(5, 5, 15); u.core.scale.set(1.7, 1.7, 15); }
      const lift = M.clamp01((t - 2.8) / 3.2), e = lift * lift * (3 - 2 * lift);
      vc.pos.set(base.x, base.y + e * 17, base.z); vc.vel.set(0, 0, 0); vc.grounded = false;
      P.visual.root.position.copy(vc.pos); P.visual.root.rotation.set(Math.sin(t * 1.3) * 0.25 * lift, t * 1.6 * lift, Math.cos(t * 1.1) * 0.2 * lift);
      P.visual.root.scale.setScalar(1 - 0.6 * Math.max(0, (lift - 0.75) * 4));
      car.copy(vc.pos); const a = hd + Math.PI + 0.35 - t * 0.09; // behind the car, down the open street, swinging slowly
      cam.position.set(base.x + Math.sin(a) * 32, base.y + 4 + t * 1.2, base.z + Math.cos(a) * 32); cam.up.set(0, 1, 0); cam.lookAt(base.x, base.y + 9 + lift * 5, base.z); cam.updateMatrixWorld();
      if (t > 6.4 && !MO.asked) { MO.asked = true; flash(); setTimeout(() => { G.Cine = null; scene.remove(u.g); P.visual.root.scale.setScalar(1); ask(); }, 600); }
    };
  }
  function flash() {
    const f = document.createElement('div'); f.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;background:#eaffea;opacity:0;transition:opacity .5s';
    document.body.appendChild(f); requestAnimationFrame(() => { f.style.opacity = '1'; }); setTimeout(() => { f.style.transition = 'opacity 1.2s'; f.style.opacity = '0'; setTimeout(() => f.remove(), 1300); }, 700);
  }
  function ask() {
    const el = document.createElement('div'); el.id = 'moonAsk';
    el.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 40%,rgba(20,40,30,.92),rgba(2,4,8,.97));font-family:inherit';
    el.innerHTML = `<div style="max-width:620px;text-align:center;color:#e8f4ea;padding:30px">
      <div class="mtop" style="margin-bottom:18px"></div>
      <div style="font-size:15px;letter-spacing:.18em;color:#8affb0;margin-bottom:10px">YOU HAVE BEEN ABDUCTED</div>
      <div style="font-size:22px;line-height:1.4;margin-bottom:8px">Would you like to continue on the level</div>
      <div class="mname" style="margin:14px 0 6px"></div>
      <div style="font-size:16px;color:#b8c8bc;margin-bottom:26px">Motor Overdrive Orbital Nightmare</div>
      <div style="display:flex;gap:14px;justify-content:center"><button class="btn primary" data-a="yes">YES, TAKE ME TO THE MOON</button><button class="btn" data-a="no">NO</button></div>
      <div style="font-size:12px;color:#7a8a7e;margin-top:16px">M.O.O.N. is now unlocked in Map Select either way.</div></div>`;
    el.querySelector('.mtop').appendChild(G.Pix.canvas(null, 'UFO', 5, '#6aff8a', '#0b0d12'));
    el.querySelector('.mname').appendChild(G.Pix.canvas(null, 'M.O.O.N.', 8, '#ffffff', '#0b0d12', '#9affc0'));
    document.body.appendChild(el);
    const go = yes => { document.removeEventListener('keydown', key, true); el.remove(); G.Audio && G.Audio.ui && G.Audio.ui('ok'); if (yes) G.setMap('moon'); else G.Game.gameOver(true); };
    const key = e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(true); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); go(false); } };
    document.addEventListener('keydown', key, true);
    el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => go(b.dataset.a === 'yes')));
  }
  if (!MO.on) return MO;

  // ------------------------------------------------------------ on the moon
  G.GRAVITY = 11.5; // low gravity, but not so low you can stay up forever (was 8.8 before v2.6.3)
  G.Economy.bonus = 1.5; const ec = G.Economy.add; G.Economy.add = function (amount, label, color) { return ec.call(G.Economy, amount > 0 && label !== 'SOLD' ? amount * 1.5 : amount, label, color); }; // money is easier up here
  G.Materials.common && (G.Materials.common.uGrey.value = 1);
  { const ob = G.Materials.ground.onBeforeCompile; G.Materials.ground.onBeforeCompile = sh => { ob(sh); sh.uniforms.uGrey = G.Materials.common.uGrey;
    sh.fragmentShader = 'uniform float uGrey;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(l * 1.04, l * 1.03, l) * 0.9 / (1.0 + l * 0.5), uGrey); } // highlights pulled down: white pavement glared against the grey regolith'); };
    G.Materials.ground.customProgramCacheKey = () => 'groundMoon'; }

  // sky: black, stars, a hard white sun, the Earth hanging over the horizon
  const sky = G.Sky, su = sky.update, BLACK = new THREE.Color('#000000'), HOR = new THREE.Color('#0b0d14'), GND = new THREE.Color('#1a1a1c'), FOG = new THREE.Color('#06070b');
  sky.update = function (dt, focus) {
    sky.mode = 'fixed'; sky.hour = 14.5;
    su.call(sky, dt, focus);
    const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(BLACK); u.uHorizon.value.copy(HOR); u.uGround.value.copy(GND); u.uCloud.value = 0; u.uStars.value = 1; u.uNight.value = 1; u.uGlow.value.set(0, 0, 0); u.uBandA.value = 0; }
    sky.fog.color.copy(FOG); sky.fog.near = 260; sky.fog.far = 900;
    sky.hemi.color.set('#c2c0ba'); sky.hemi.groundColor.set('#55534e'); sky.hemi.intensity = 0.85; // enough fill that shadows read dark grey, not as black holes in the ground
    sky.sun.color.set('#fffaf0'); sky.sun.intensity = 1.9;
    if (sky.clouds) sky.clouds.visible = false;
    const cam = G.CameraRig && G.CameraRig.cam; if (MO.earth && cam) MO.earth.position.set(cam.position.x - 900, cam.position.y + 380, cam.position.z - 1300);
  };
  function earthTex() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#1f5fbf'; g.fillRect(0, 0, 256, 128);
    const rng = new G.RNG(77); g.fillStyle = '#3a9a4a'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(rng.range(0, 256), rng.range(20, 108), rng.range(8, 30), rng.range(5, 16), rng.range(0, 3), 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rng.range(0, 256), rng.range(0, 128), rng.range(6, 26), rng.range(2, 5), 0, 0, TAU); g.fill(); }
    g.fillStyle = '#f2f6fa'; g.fillRect(0, 0, 256, 8); g.fillRect(0, 120, 256, 8);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  MO.init = function (scene) {
    if (MO.earth) return;
    MO.earth = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.MeshBasicMaterial({ map: earthTex(), fog: false })); flatMat(MO.earth.material);
    setInterval(() => { try { MO.tessPass(scene); } catch (e) { console.warn('moon tess', e); } }, 400); // streamed blocks get cut up as they arrive
    MO.earth.rotation.set(0.4, 0.6, 0.2); MO.earth.renderOrder = -998; scene.add(MO.earth);
    if (G.Water && G.Water.mesh && G.Water.mesh.material && G.Water.mesh.material.color) G.Water.mesh.material.color.set('#3a4048');
  };

  // ------------------------------------------------------------ a small world: the horizon curves away
  // Every standard material bends its vertices down by distance from the camera (world space), so the
  // ground visibly falls away like a small planet. Physics stays flat; only the picture curves.
  MO.CURVE = 1 / (2 * 650); // drop = d^2 / 2R with R = 650 m: a properly small world
  THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
    '#ifndef NO_CURVE\n mvPosition = modelMatrix * mvPosition; { vec2 dd = mvPosition.xz - cameraPosition.xz; mvPosition.y -= dot(dd, dd) * ' + MO.CURVE.toFixed(8) + '; } mvPosition = viewMatrix * mvPosition;\n#else\n mvPosition = modelViewMatrix * mvPosition;\n#endif');
  // (v2.6.3b) the curve bends each vertex, so a long, flat triangle (a whole road, pavement or lot) stayed a straight chord under the
  // bending world: near you the road sank below the terrain, cars on it looked like they floated, and gaps opened at its edges.
  // Every big triangle on this map is cut into pieces no longer than TESS metres, as meshes appear (blocks stream in).
  const TESS = 12; // a 12 m chord sags under 3 cm on this curve: invisible
  function tessellate(src) {
    const g = src.index ? src.toNonIndexed() : src, names = Object.keys(g.attributes), A = {}, out = [];
    for (const n of names) A[n] = { s: g.attributes[n].itemSize, v: Array.from(g.attributes[n].array) };
    const P = A.position.v, mids = new Map();
    const mid = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; let m = mids.get(k); if (m !== undefined) return m;
      m = P.length / 3; for (const n of names) { const { s, v } = A[n]; for (let c = 0; c < s; c++) v.push((v[a * s + c] + v[b * s + c]) / 2); } mids.set(k, m); return m; };
    const len = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
    const tri = (a, b, c, d) => { const ab = len(a, b), bc = len(b, c), ca = len(c, a), m = Math.max(ab, bc, ca);
      if (m <= TESS || d > 12) { out.push(a, b, c); return; }
      if (m === ab) { const x = mid(a, b); tri(a, x, c, d + 1); tri(x, b, c, d + 1); }
      else if (m === bc) { const x = mid(b, c); tri(a, b, x, d + 1); tri(a, x, c, d + 1); }
      else { const x = mid(c, a); tri(a, b, x, d + 1); tri(x, b, c, d + 1); } };
    const groups = g.groups.length ? g.groups : [{ start: 0, count: P.length / 3, materialIndex: 0 }], ng = new THREE.BufferGeometry();
    for (const gr of groups) { const st = out.length; for (let i = gr.start; i < gr.start + gr.count; i += 3) tri(i, i + 1, i + 2, 0); ng.addGroup(st, out.length - st, gr.materialIndex); }
    for (const n of names) ng.setAttribute(n, new THREE.BufferAttribute(new Float32Array(A[n].v), A[n].s, g.attributes[n].normalized));
    ng.setIndex(P.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1));
    if (!src.groups.length) ng.clearGroups();
    ng.computeBoundingSphere(); ng.computeBoundingBox(); ng.userData.mt = 1; return ng;
  }
  const tessDone = new WeakMap();
  function needs(geo) { const p = geo.attributes.position, idx = geo.index, n = idx ? idx.count : p.count;
    for (let i = 0; i < n; i += 3) { const a = idx ? idx.getX(i) : i, b = idx ? idx.getX(i + 1) : i + 1, c = idx ? idx.getX(i + 2) : i + 2;
      for (const [u, v] of [[a, b], [b, c], [c, a]]) if (Math.hypot(p.getX(u) - p.getX(v), p.getY(u) - p.getY(v), p.getZ(u) - p.getZ(v)) > TESS * 1.6) return true; }
    return false; }
  MO.tessPass = function (root) {
    let n = 0;
    root.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.geometry || !o.geometry.attributes.position) return;
      const geo = o.geometry; if (geo.userData.mt) return;
      if (!geo.boundingSphere) geo.computeBoundingSphere(); if (geo.boundingSphere.radius > 450) { geo.userData.mt = 1; return; } // the huge base plane under everything: leave it
      const mats = [].concat(o.material); if (mats.some(m => m.isShaderMaterial || (m.defines && 'NO_CURVE' in m.defines))) { geo.userData.mt = 1; return; }
      let ng = tessDone.get(geo); if (ng === undefined) { ng = needs(geo) ? tessellate(geo) : null; tessDone.set(geo, ng); if (!ng) geo.userData.mt = 1; }
      if (ng) { MO.tessAdded = (MO.tessAdded || 0) + ng.index.count / 3 - (geo.index ? geo.index.count : geo.attributes.position.count) / 3; o.geometry = ng; geo.dispose(); n++; }
    });
    return n;
  };
  const flatMat = m => { m.defines = Object.assign(m.defines || {}, { NO_CURVE: '' }); m.needsUpdate = true; };

  // ------------------------------------------------------------ terrain: bowl craters with raised rims, rolling regolith, boulders
  const C = G.City, WAdd = o => G.World.add(o), feats = new Map();
  function featuresOf(b) { // deterministic per block, shared by the mesh and the physics
    const k = Math.round(b.cx) + ',' + Math.round(b.cz); let f = feats.get(k); if (f) return f;
    const rng = new G.RNG(Math.abs(Math.round(b.cx) * 7919 + Math.round(b.cz) * 104729) + 11), lx = C.LXI, lz = C.LZI;
    f = { craters: [], base: null, rocks: [] };
    if (rng.chance(0.5)) f.base = { x: b.cx + rng.range(-lx + 34, lx - 34), z: b.cz + rng.range(-4, 4), r: 30 };
    const n = f.base ? 1 + (rng.next() < 0.5 ? 1 : 0) : 2 + Math.floor(rng.next() * 3);
    for (let i = 0; i < n + 6; i++) {
      if (f.craters.length >= n) break;
      const R = f.base ? rng.range(7, 12) : rng.range(8, Math.min(24, lz - 6)), x = b.cx + rng.range(-lx + R + 6, lx - R - 6), z = b.cz + rng.range(-lz + R + 5, lz - R - 5);
      if (f.base && Math.hypot(x - f.base.x, z - f.base.z) < f.base.r + R + 8) continue;
      if (f.craters.some(c => Math.hypot(c.x - x, c.z - z) < c.R + R + 4)) continue;
      f.craters.push({ x, z, R, h: R * rng.range(0.24, 0.34), floor: rng.range(0, 0.2) });
    }
    for (let i = 0; i < 14; i++) { const x = b.cx + rng.range(-lx + 4, lx - 4), z = b.cz + rng.range(-lz + 4, lz - 4); if (f.base && Math.hypot(x - f.base.x, z - f.base.z) < f.base.r + 4) continue; f.rocks.push([x, z, rng.range(0.5, 1.6), rng.range(0, TAU)]); }
    feats.set(k, f); return f;
  }
  MO._feats = featuresOf;
  function moonH(b, x, z) {
    const f = featuresOf(b), lx = Math.abs(x - b.cx), lz = Math.abs(z - b.cz);
    const edge = M.smoothstep(0, 9, Math.min(C.LXI - lx, C.LZI - lz)); if (edge <= 0) return 0;
    let h = Math.max(0, (M.fbm2(x / 45, z / 45, 3) - 0.36) * 11) + Math.max(0, M.fbm2(x / 15 + 9, z / 15, 2) - 0.5) * 2.4; // rolling ground
    if (f.base) h *= M.smoothstep(f.base.r, f.base.r + 14, Math.hypot(x - f.base.x, z - f.base.z)); // levelled for the base
    for (const c of f.craters) {
      const d = Math.hypot(x - c.x, z - c.z) / c.R; if (d > 2.4) continue;
      const rim = d < 1 ? c.h * (c.floor + (1 - c.floor) * d * d * d) : c.h * Math.exp(-(((d - 1) * 2.6) ** 2)); // bowl inside, rim falling away outside
      h = d < 1 ? rim : Math.max(h, rim);
    }
    return h * edge;
  }
  // (v2.6.6) the physics ground is the drawn ground: the same 2.6 m grid of triangles. It used to be the exact crater formula, and inside
  // a bowl the drawn triangles sit above that curve, so cars sank into crater floors and walls ("phasing through the craters").
  const CS = 2.6, grids = new Map();
  function gridOf(b) {
    const k = Math.round(b.cx) + ',' + Math.round(b.cz); let g = grids.get(k); if (g) return g;
    const nx = Math.ceil(2 * C.LXI / CS), nz = Math.ceil(2 * C.LZI / CS), sx = 2 * C.LXI / nx, sz = 2 * C.LZI / nz, x0 = b.cx - C.LXI, z0 = b.cz - C.LZI, H = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = moonH(b, x0 + i * sx, z0 + j * sz);
    if (grids.size > 400) grids.delete(grids.keys().next().value); // streamed blocks: keep the newest 400
    g = { nx, nz, sx, sz, x0, z0, H }; grids.set(k, g); return g;
  }
  function gridH(b, x, z) { // height of the drawn triangle under (x, z), split the same way as terrain() below
    const g = gridOf(b), u = M.clamp((x - g.x0) / g.sx, 0, g.nx - 1e-6), v = M.clamp((z - g.z0) / g.sz, 0, g.nz - 1e-6), i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, W = g.nx + 1, H = g.H;
    const h00 = H[j * W + i], h10 = H[j * W + i + 1], h01 = H[(j + 1) * W + i], h11 = H[(j + 1) * W + i + 1];
    return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
  }
  MO._gridH = gridH;
  const base0 = G.City.base;
  G.City.base = G.World.baseFn = function (x, z) {
    const o = base0(x, z);
    if (o.type === 'concrete') { const b = (C.ENDLESS && C.streamCell(x, z)) || C.blockAt(x, z); if (b) { o.h = C.CURB + gridH(b, x, z); o.type = 'dirt'; } }
    return o;
  };
  function terrain(fb, b) {
    const gg = gridOf(b), x0 = gg.x0, z0 = gg.z0, nx = gg.nx, nz = gg.nz, sx = gg.sx, sz = gg.sz;
    const H = Array.from(gg.H, h => C.CURB + 0.06 + h); // 6 cm clear of the lot, so it never shows through
    const col = new THREE.Color();
    // (v2.6.3) one continuous surface over the whole block. It used to be a flat sheet with the bumpy cells laid on top, and the two
    // fought at a distance: black ragged steps and a mottled, wet look all over the regolith.
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const xa = x0 + i * sx, za = z0 + j * sz, h00 = H[j * (nx + 1) + i], h10 = H[j * (nx + 1) + i + 1], h01 = H[(j + 1) * (nx + 1) + i], h11 = H[(j + 1) * (nx + 1) + i + 1];
      for (const t of [[[xa, h00, za], [xa, h01, za + sz], [xa + sx, h10, za]], [[xa + sx, h10, za], [xa, h01, za + sz], [xa + sx, h11, za + sz]]]) {
        const e1 = [t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]], e2 = [t[2][0] - t[0][0], t[2][1] - t[0][1], t[2][2] - t[0][2]];
        const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1;
        const hy = (t[0][1] + t[1][1] + t[2][1]) / 3, g = 0.3 + Math.min(0.1, hy * 0.018) - (1 - Math.abs(n[1] / l)) * 0.26 + (M.noise2(t[0][0] * 0.3, t[0][2] * 0.3) - 0.5) * 0.06;
        fb.color(col.setRGB(g * 1.01, g, g * 0.97)); fb.tri(t[0], t[1], t[2], [n[0] / l, n[1] / l, n[2] / l]);
      }
    }
  }
  function rocks(fb, b) {
    for (const [x, z, s, a] of featuresOf(b).rocks) {
      const y = C.CURB + moonH(b, x, z) - s * 0.3;
      fb.color(s > 1.2 ? '#6a6a70' : '#7c7c82'); fb.prism(x, z, s, 5, y, y + s * 0.9, a, {});
      if (s > 1.1) WAdd({ kind: 'cyl', cx: x, cz: z, r: s * 0.85, y0: 0, y1: y + s * 0.8, surf: 'concrete' });
    }
  }

  // ------------------------------------------------------------ moon base: domes joined by tubes, solar arrays, a landing pad, a dish
  function dome(fb, x, z, r, y = C.CURB) {
    fb.color('#e4e6ea');
    for (let k = 0; k < 6; k++) { const a0 = (k / 6) * Math.PI / 2, a1 = ((k + 1) / 6) * Math.PI / 2; fb.cyl(x, y + Math.sin(a0) * r, z, r * Math.cos(a0), Math.sin(a1) * r - Math.sin(a0) * r, 20, true, k === 5 ? 0.01 : r * Math.cos(a1)); }
    fb.color('#2a3a4a'); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; fb.box(x + Math.cos(a) * r * 0.86, y + r * 0.28, z + Math.sin(a) * r * 0.86, 1.2, 0.7, 0.2, -a + Math.PI / 2); } // window band
    fb.color('#3dff8a'); fb.cyl(x, y + r - 0.2, z, 0.5, 0.5, 8, false);
    WAdd({ kind: 'cyl', cx: x, cz: z, r: r * 0.92, y0: 0, y1: y + r * 0.85, surf: 'roof' });
  }
  function tube(fb, ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), rot = Math.atan2(bx - ax, bz - az), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    fb.color('#d2d6dc'); fb.box(cx, C.CURB, cz, 3.2, 2.8, L, rot); fb.color('#9aa0a8'); for (let s = -L / 2 + 2; s < L / 2; s += 4) fb.box(cx + Math.sin(rot) * s, C.CURB, cz + Math.cos(rot) * s, 3.5, 3.0, 0.4, rot);
    WAdd({ kind: 'box', cx, cz, hx: 1.6, hz: L / 2, rot, y0: 0, y1: C.CURB + 2.8, surf: 'metal' });
  }
  function solar(fb, x, z, rot, n) {
    for (let i = 0; i < n; i++) { const ox = x + Math.cos(rot) * i * 5.2, oz = z - Math.sin(rot) * i * 5.2;
      fb.color('#8a9098'); fb.box(ox, C.CURB, oz, 0.3, 1.6, 0.3, rot);
      fb.color('#1c2c5a'); fb.box(ox, C.CURB + 1.6, oz, 4.6, 0.12, 2.8, rot); fb.color('#c8ccd2'); fb.box(ox, C.CURB + 1.72, oz, 4.6, 0.03, 0.1, rot); }
  }
  function pad(fb, x, z, ctx) {
    fb.color('#4a4a50'); fb.prism(x, z, 11, 8, C.CURB, C.CURB + 0.35, Math.PI / 8, {});
    fb.color('#e8b020'); fb.box(x - 2.2, C.CURB + 0.35, z, 0.9, 0.03, 6); fb.box(x + 2.2, C.CURB + 0.35, z, 0.9, 0.03, 6); fb.box(x, C.CURB + 0.35, z, 3.6, 0.03, 0.9);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + Math.PI / 8; ctx.beacons && ctx.beacons.push([x + Math.cos(a) * 10.4, C.CURB + 0.6, z + Math.sin(a) * 10.4]); }
  }
  function dish(fb, x, z) {
    fb.color('#9aa0a8'); fb.cyl(x, C.CURB, z, 0.4, 7, 8, true); fb.box(x, C.CURB + 7, z, 1.2, 0.8, 1.2);
    fb.color('#e8eaee'); fb.cyl(x, C.CURB + 7.8, z + 0.6, 0.6, 1.6, 16, true, 3.6); fb.color('#9aa0a8'); fb.cyl(x, C.CURB + 8.4, z + 0.6, 0.12, 2.6, 6, true);
    WAdd({ kind: 'cyl', cx: x, cz: z, r: 0.6, y0: 0, y1: C.CURB + 7.5, surf: 'metal' });
  }
  function baseCluster(ctx, rng, B, b) {
    const fb = ctx.fb, x = B.x, z = B.z;
    fb.facade(0, 3, 3, 1);
    const r0 = rng.range(8, 10); dome(fb, x, z, r0);
    const side = rng.pick([-1, 1]), x2 = x + side * (r0 + 13), z2 = z + rng.range(-3, 3), r2 = rng.range(5, 6.5);
    dome(fb, x2, z2, r2); tube(fb, x + side * r0 * 0.9, z, x2 - side * r2 * 0.9, z2);
    // tower
    const tx = x - side * (r0 + 6), tz = z + rng.range(-6, 6), tr = rng.range(2.6, 3.6), th = rng.range(12, 20);
    fb.color('#cfd3d8'); fb.cyl(tx, C.CURB, tz, tr, th, 14, true); fb.color('#3dff8a'); fb.cyl(tx, C.CURB + th - 1.2, tz, tr + 0.15, 0.5, 14, false);
    WAdd({ kind: 'cyl', cx: tx, cz: tz, r: tr, y0: 0, y1: C.CURB + th, surf: 'roof' }); ctx.beacons && ctx.beacons.push([tx, C.CURB + th + 0.3, tz]);
    tube(fb, tx + side * tr * 0.9, tz, x - side * r0 * 0.9, z);
    solar(fb, x - 10, z + (C.LZI - 8) * (rng.chance(0.5) ? 1 : -1), 0, 5);
    const px = x2 + side * 22;
    if (Math.abs(px - b.cx) < C.LXI - 12 && rng.chance(0.7)) pad(fb, px, z2, ctx); else dish(fb, x2 + side * 11, z2 + (z2 > b.cz ? -8 : 8));
  }
  MO.fill = function (ctx, b, rng) {
    const f = featuresOf(b);
    ctx.fb.facade(11, 3, 3, 1); terrain(ctx.fb, b);
    ctx.fb.facade(0, 3, 3, 1); rocks(ctx.fb, b);
    if (f.base) baseCluster(ctx, rng, f.base, b);
    MO.craters = (MO.craters || 0) + f.craters.length;
  };
  return MO;
})();
