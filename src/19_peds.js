// ---------------------------------------------------------------------------
// PEDESTRIANS — one instanced, articulated low-poly human with a face,
// hands, shoes, and per-person variety (long hair, bun, cap, jacket,
// backpack, skirt) selected by instance attributes. Limbs are animated in
// the vertex shader, so a whole crowd is one draw call. People walk the
// sidewalk loops, cross at crosswalks, dive away from fast cars, get bowled
// over at low speed, and die as full ragdolls at high speed (19a_ragdoll).
// ---------------------------------------------------------------------------
G.Peds = (() => {
  const Pd = { list: [], cap: 200 };
  const C = G.City;
  const SKIN = ['#f1c9a5', '#e0ac82', '#c68642', '#8d5524', '#5a3a22', '#ffdbac', '#d9a27a'];
  const HAIR = ['#1a1410', '#3a2414', '#6a4422', '#b88a4a', '#d8c08a', '#8a8a8a', '#a8321e', '#222', '#4a2a1a'];
  const SHIRT = ['#e63946', '#f1faee', '#a8dadc', '#457b9d', '#1d3557', '#2a9d8f', '#e9c46a', '#f4a261', '#264653', '#9b5de5', '#f15bb5', '#fee440', '#00bbf9', '#3a3a3a', '#d8d8d8', '#6a994e', '#ffffff', '#c9ada7'];
  const PANTS = ['#1d3557', '#2b2d42', '#3a3a3a', '#5c4b3a', '#264653', '#6c757d', '#8d99ae', '#14213d', '#a68a64', '#3d405b', '#222222'];
  const JACKET = ['#2b2d42', '#5c4033', '#3a5a40', '#8d0801', '#1d3557', '#6b705c', '#e9c46a', '#111111', '#b5838d'];

  // ---- geometry: colour attribute encodes (bone part, material id, optional flag)
  function humanGeo() {
    const g = new G.Geo({ uv: false });
    const set = (p, m, o = 0) => g.rgb(p, m, o);
    const seg = (a, b, w0, w1, d0, d1) => {
      const [ax, ay, az] = a, [bx, by, bz] = b;
      const P = [[ax - w0, ay, az - d0], [ax + w0, ay, az - d0], [ax + w0, ay, az + d0], [ax - w0, ay, az + d0], [bx - w1, by, bz - d1], [bx + w1, by, bz - d1], [bx + w1, by, bz + d1], [bx - w1, by, bz + d1]];
      const f = (i0, i1, i2, i3, n) => g.quad(P[i0], P[i1], P[i2], P[i3], n);
      f(0, 1, 2, 3, [0, 1, 0]); f(4, 7, 6, 5, [0, -1, 0]); f(0, 4, 5, 1, [0, 0, -1]); f(3, 2, 6, 7, [0, 0, 1]); f(0, 3, 7, 4, [-1, 0, 0]); f(1, 5, 6, 2, [1, 0, 0]);
    };
    const limb = (x0, y0, z0, x1, y1, z1, r0, r1) => { const sides = 7; for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * TAU, a1 = ((i + 1) / sides) * TAU, am = (a0 + a1) / 2;
      g.quad([x0 + Math.cos(a0) * r0, y0, z0 + Math.sin(a0) * r0], [x0 + Math.cos(a1) * r0, y0, z0 + Math.sin(a1) * r0], [x1 + Math.cos(a1) * r1, y1, z1 + Math.sin(a1) * r1], [x1 + Math.cos(a0) * r1, y1, z1 + Math.sin(a0) * r1], [Math.cos(am), 0, Math.sin(am)]);
    } };
    for (const s of [1, -1]) {
      const o = s > 0 ? 0 : 3, oa = s > 0 ? 0 : 2, x = 0.095 * s;
      set(10 + o, 4); g.cube(x, 0.045, 0.045, 0.11, 0.07, 0.27); set(10 + o, 8); g.cube(x, 0.012, 0.045, 0.118, 0.024, 0.285);
      set(9 + o, 1); limb(x, 0.08, -0.005, x, 0.5, 0.01, 0.052, 0.063);
      set(8 + o, 1); limb(x, 0.5, 0.01, x, 0.94, 0, 0.068, 0.088);
      const sx = 0.215 * s, ex = 0.235 * s, wx = 0.245 * s;
      set(4 + oa, 0); limb(sx, 1.43, 0, ex, 1.15, 0, 0.056, 0.047);
      set(4 + oa, 5, 4); limb(sx, 1.44, 0, ex, 1.14, 0, 0.066, 0.056);
      set(5 + oa, 2); limb(ex, 1.15, 0, wx, 0.9, 0.02, 0.043, 0.035);
      set(5 + oa, 5, 4); limb(ex, 1.15, 0, wx * 0.99, 0.96, 0.018, 0.053, 0.046);
      set(5 + oa, 2); g.cube(wx, 0.85, 0.025, 0.055, 0.1, 0.04);
    }
    set(1, 1); seg([0, 1.04, 0], [0, 0.9, 0], 0.165, 0.16, 0.105, 0.1);
    set(1, 6); seg([0, 1.05, 0], [0, 1.02, 0], 0.168, 0.168, 0.108, 0.108);
    set(1, 1, 6); limb(0, 1.02, 0, 0, 0.6, 0, 0.18, 0.27);
    set(0, 0); seg([0, 1.47, 0.005], [0, 1.04, 0], 0.195, 0.16, 0.11, 0.1);
    set(0, 5, 4); seg([0, 1.48, -0.035], [0, 1.0, -0.035], 0.205, 0.17, 0.085, 0.075);
    for (const s of [1, -1]) seg([s * 0.12, 1.48, 0.07], [s * 0.1, 1.0, 0.065], 0.085, 0.07, 0.05, 0.045);
    set(0, 7, 5); g.cube(0, 1.22, -0.17, 0.27, 0.34, 0.12); for (const s of [1, -1]) g.cube(s * 0.11, 1.33, 0.0, 0.04, 0.3, 0.23);
    set(2, 2); limb(0, 1.46, 0, 0, 1.54, 0.005, 0.048, 0.044);
    g.sphere(0, 1.645, 0.005, 0.105, 10, 8, 1.14);
    g.cube(0, 1.63, 0.108, 0.028, 0.045, 0.04); for (const s of [1, -1]) g.cube(s * 0.104, 1.64, 0, 0.022, 0.05, 0.035);
    set(2, 6); for (const s of [1, -1]) g.cube(s * 0.04, 1.665, 0.1, 0.024, 0.018, 0.012); g.cube(0, 1.596, 0.103, 0.042, 0.008, 0.01);
    set(2, 3); for (const s of [1, -1]) g.cube(s * 0.04, 1.69, 0.1, 0.034, 0.01, 0.012);
    set(2, 3, 7); g.sphere(0, 1.675, -0.012, 0.113, 10, 5, 0.85);
    set(2, 3, 1); g.sphere(0, 1.675, -0.012, 0.115, 10, 5, 0.85); g.cube(0, 1.53, -0.075, 0.21, 0.3, 0.06);
    set(2, 3, 2); g.sphere(0, 1.765, -0.07, 0.06, 7, 5);
    set(2, 9, 3); g.cyl(0, 1.7, -0.005, 0.118, 0.075, 12, true, 0.11); g.cube(0, 1.71, 0.11, 0.2, 0.018, 0.11);
    return g.build();
  }

  const ANIM = /* glsl */`
    float ph = aAnim.x, amp = aAnim.y, mode = aAnim.z;
    float part = color.r, matId = color.g, opt = color.b;
    float hipL = sin(ph) * 0.6 * amp, hipR = -hipL;
    float kneeL = -max(0.0, sin(ph + 1.9)) * 1.1 * amp, kneeR = -max(0.0, sin(ph + 1.9 + 3.14159)) * 1.1 * amp;
    float shL = -hipL * 0.85, shR = -hipR * 0.85;
    float elL = -0.25 - 0.35 * amp, elR = -0.25 - 0.35 * amp;
    float bob = abs(sin(ph)) * 0.035 * amp;
    if (mode > 0.5 && mode < 1.5) { hipL = hipR = 0.0; kneeL = kneeR = 0.0; shL = 0.05 * sin(ph * 0.3); shR = -shL; elL = elR = -0.15; bob = 0.0; }
    if (mode > 1.5 && mode < 2.5) { hipL = 0.35 * sin(ph * 3.0); hipR = -hipL; kneeL = kneeR = -0.4; shL = -2.7 + 0.3 * sin(ph * 4.0); shR = -2.7 - 0.3 * sin(ph * 4.0); elL = elR = 0.0; bob = 0.0; }
    if (mode > 3.5) { hipL = hipR = 0.0; kneeL = kneeR = -0.1 * abs(sin(ph * 9.0)); shL = -2.85 + 0.3 * sin(ph * 9.0); shR = -2.85 - 0.3 * sin(ph * 9.0); elL = elR = -0.35; bob = 0.07 * abs(sin(ph * 9.0)); } // cheering
    if (mode > 2.5 && mode < 3.5) { hipL = 0.15; hipR = -0.1; kneeL = -0.3; kneeR = -0.1; shL = -2.9; shR = -0.4; elL = -0.2; elR = -0.6; bob = 0.0; }
    vec3 pivHipL = vec3(0.095, 0.94, 0.0), pivKneeL = vec3(0.095, 0.5, 0.01), pivHipR = vec3(-0.095, 0.94, 0.0), pivKneeR = vec3(-0.095, 0.5, 0.01);
    vec3 pivShL = vec3(0.215, 1.42, 0.0), pivElL = vec3(0.235, 1.15, 0.0), pivShR = vec3(-0.215, 1.42, 0.0), pivElR = vec3(-0.235, 1.15, 0.0);
    float vis = 1.0;
    if (opt > 0.5 && opt < 1.5) vis = aStyle.x; else if (opt > 1.5 && opt < 2.5) vis = aStyle.y; else if (opt > 2.5 && opt < 3.5) vis = aStyle.z;
    else if (opt > 3.5 && opt < 4.5) vis = aStyle.w; else if (opt > 4.5 && opt < 5.5) vis = aStyle2.x; else if (opt > 5.5 && opt < 6.5) vis = aStyle2.y;
    else if (opt > 6.5) vis = 1.0 - max(aStyle.z, aStyle.x);
  `;
  const ROT = /* glsl */`
    vec3 rX(vec3 p, vec3 piv, float a){ p -= piv; float c = cos(a), s = sin(a); return vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c) + piv; }
    vec3 rXn(vec3 n, float a){ float c = cos(a), s = sin(a); return vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c); }
    vec3 limb(vec3 p, float part, float hipL, float kneeL, float hipR, float kneeR, float shL, float elL, float shR, float elR, vec3 pivHipL, vec3 pivKneeL, vec3 pivHipR, vec3 pivKneeR, vec3 pivShL, vec3 pivElL, vec3 pivShR, vec3 pivElR){
      if (part > 8.5 && part < 10.5) p = rX(p, pivKneeL, kneeL);
      if (part > 7.5 && part < 10.5) p = rX(p, pivHipL, hipL);
      if (part > 11.5 && part < 13.5) p = rX(p, pivKneeR, kneeR);
      if (part > 10.5 && part < 13.5) p = rX(p, pivHipR, hipR);
      if (part > 4.5 && part < 5.5) p = rX(p, pivElL, elL);
      if (part > 3.5 && part < 5.5) p = rX(p, pivShL, shL);
      if (part > 6.5 && part < 7.5) p = rX(p, pivElR, elR);
      if (part > 5.5 && part < 7.5) p = rX(p, pivShR, shR);
      return p;
    }
    vec3 limbN(vec3 n, float part, float hipL, float kneeL, float hipR, float kneeR, float shL, float elL, float shR, float elR){
      if (part > 8.5 && part < 10.5) n = rXn(n, kneeL);
      if (part > 7.5 && part < 10.5) n = rXn(n, hipL);
      if (part > 11.5 && part < 13.5) n = rXn(n, kneeR);
      if (part > 10.5 && part < 13.5) n = rXn(n, hipR);
      if (part > 4.5 && part < 5.5) n = rXn(n, elL);
      if (part > 3.5 && part < 5.5) n = rXn(n, shL);
      if (part > 6.5 && part < 7.5) n = rXn(n, elR);
      if (part > 5.5 && part < 7.5) n = rXn(n, shR);
      return n;
    }`;
  const ARGS = 'part, hipL, kneeL, hipR, kneeR, shL, elL, shR, elR, pivHipL, pivKneeL, pivHipR, pivKneeR, pivShL, pivElL, pivShR, pivElR';
  const NARGS = 'part, hipL, kneeL, hipR, kneeR, shL, elL, shR, elR';
  const ATTRS = 'attribute vec3 color; attribute vec4 aAnim; attribute vec4 aStyle; attribute vec4 aStyle2; attribute vec3 aShirt; attribute vec3 aPants; attribute vec3 aSkin; attribute vec3 aHair; attribute vec3 aJacket;';

  function makeMaterial() {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0.0, flatShading: true });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n ${ATTRS}\n varying vec3 vPedCol;\n ${ROT}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n ${ANIM}\n objectNormal = limbN(objectNormal, ${NARGS});`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed = limb(transformed, ${ARGS});
          transformed.y += bob;
          if (vis < 0.5) transformed = vec3(0.0);
          vec3 col = aShirt;
          if (matId > 0.5 && matId < 1.5) col = (aStyle2.y > 0.5 && part > 7.5) ? aSkin : aPants;
          else if (matId > 1.5 && matId < 2.5) col = aSkin;
          else if (matId > 2.5 && matId < 3.5) col = aHair;
          else if (matId > 3.5 && matId < 4.5) col = aPants * 0.3 + 0.04;
          else if (matId > 4.5 && matId < 5.5) col = aJacket;
          else if (matId > 5.5 && matId < 6.5) col = vec3(0.05, 0.04, 0.04);
          else if (matId > 6.5 && matId < 7.5) col = aJacket * 0.6 + 0.05;
          else if (matId > 7.5 && matId < 8.5) col = vec3(0.85);
          else if (matId > 8.5) col = aShirt * 0.7;
          vPedCol = col;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n varying vec3 vPedCol;')
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vPedCol;');
    };
    m.customProgramCacheKey = () => 'ped2';
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    d.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n ${ATTRS}\n ${ROT}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n ${ANIM}\n transformed = limb(transformed, ${ARGS}); transformed.y += bob; if (vis < 0.5) transformed = vec3(0.0);`);
    };
    d.customProgramCacheKey = () => 'pedDepth2';
    return [m, d];
  }

  const ATTR_LIST = [['aAnim', 4], ['aStyle', 4], ['aStyle2', 4], ['aShirt', 3], ['aPants', 3], ['aSkin', 3], ['aHair', 3], ['aJacket', 3]];
  Pd.init = function (scene) {
    const geo = humanGeo();
    const [mat, depth] = makeMaterial();
    const n = Pd.cap;
    for (const [name, k] of ATTR_LIST) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); Pd[name] = a; geo.setAttribute(name, a); }
    const im = new THREE.InstancedMesh(geo, mat, n);
    im.customDepthMaterial = depth; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
    im.layers.set(2);
    scene.add(im); Pd.mesh = im;
    Pd.blocks = C.blocks.filter(b => b.kind !== 'yard');
  };

  const col = new THREE.Color();
  function setLook(p, rng) {
    const r = rng.next();
    p.look = {
      shirt: rng.pick(SHIRT), pants: rng.pick(PANTS), skin: rng.pick(SKIN), hair: rng.pick(HAIR), jacket: rng.pick(JACKET),
      long: r < 0.3 ? 1 : 0, bun: r >= 0.3 && r < 0.4 ? 1 : 0, cap: rng.chance(0.18) ? 1 : 0, coat: rng.chance(0.35) ? 1 : 0,
      bag: rng.chance(0.22) ? 1 : 0, skirt: r < 0.3 && rng.chance(0.45) ? 1 : 0,
    };
    writeLook(p);
  }
  // CODE GREEN: aliens in silver suits walk among the crowd; tractor beams abduct people
  const ALIEN = { shirt: '#b8c0c8', pants: '#9aa2aa', skin: '#7cdc6a', hair: '#7cdc6a', jacket: '#c8d0d8', long: 0, bun: 0, cap: 0, coat: 1, bag: 0, skirt: 0 };
  Pd.makeAlien = p => { p.look = Object.assign({}, ALIEN); p.alien = true; writeLook(p); };
  Pd.alienize = (x, z, r, f) => { for (const p of Pd.list) if (!p.alien && Math.hypot(p.x - x, p.z - z) < r && G.rand.chance(f)) Pd.makeAlien(p); };
  Pd.abduct = (x, z, r, topY) => { for (const p of Pd.list) if (p.state !== 'abduct' && !p.gone && Math.hypot(p.x - x, p.z - z) < r) { p.state = 'abduct'; p.abY = topY; } };
  function writeLook(p) {
    const i = p.i, L = p.look;
    col.set(L.shirt).toArray(Pd.aShirt.array, i * 3); col.set(L.pants).toArray(Pd.aPants.array, i * 3);
    col.set(L.skin).toArray(Pd.aSkin.array, i * 3); col.set(L.hair).toArray(Pd.aHair.array, i * 3); col.set(L.jacket).toArray(Pd.aJacket.array, i * 3);
    Pd.aStyle.array.set([L.long, L.bun, L.cap, L.coat], i * 4); Pd.aStyle2.array.set([L.bag, L.skirt, 1, 0], i * 4);
    for (const [name] of ATTR_LIST) if (name !== 'aAnim') Pd[name].needsUpdate = true;
  }
  function loopFor(b, inset) { return C.pedLoop(b, inset); }
  function spawn(fx, fz, initial) {
    const rng = G.rand;
    for (let tries = 0; tries < 30; tries++) {
      const b = Pd.blocks[Math.floor(rng.next() * Pd.blocks.length)];
      if (Math.hypot(b.cx - fx, b.cz - fz) > 230) continue;
      const inset = rng.range(0.7, 2.7), loop = loopFor(b, inset);
      const seg = rng.int(0, 3), len = Math.hypot(loop[(seg + 1) % 4].x - loop[seg].x, loop[(seg + 1) % 4].z - loop[seg].z);
      const p = { b, inset, loop, seg, t: rng.range(0, len), dir: rng.chance(0.5) ? 1 : -1, speed: rng.range(1.1, 1.65), phase: rng.range(0, TAU),
        state: rng.chance(0.12) ? 'idle' : 'walk', timer: rng.range(2, 10), x: 0, z: 0, y: C.CURB, heading: 0, tilt: 0, vx: 0, vy: 0, vz: 0, scale: rng.range(0.9, 1.08), spin: 0 };
      if (p.dir < 0) p.seg = (seg + 1) % 4;
      p.i = Pd.list.length;
      Pd.list.push(p); setLook(p, rng); if (Pd.alienMode && rng.chance(0.35)) Pd.makeAlien(p);
      posOnLoop(p);
      const d = Math.hypot(p.x - fx, p.z - fz); // never pop in on screen: spawn out of the camera's view, or far away
      if (d > 170 || (!initial && (d < 28 || (d < 130 && G.CameraRig.inView(p.x, 1.5, p.z))))) { Pd.list.pop(); continue; }
      return p;
    }
    return null;
  }
  function edgeOf(p) { const a = p.loop[p.seg], b = p.loop[(p.seg + p.dir + 4) % 4]; return [a, b]; }
  function posOnLoop(p) {
    const [a, b] = edgeOf(p); const len = Math.hypot(b.x - a.x, b.z - a.z) || 1, t = Math.min(p.t, len) / len;
    p.bx = a.x + (b.x - a.x) * t; p.bz = a.z + (b.z - a.z) * t; p.heading = Math.atan2(b.x - a.x, b.z - a.z); p.len = len;
    const lat = p.lat || 0; p.x = p.bx + Math.cos(p.heading) * lat + (p.ox || 0); p.z = p.bz - Math.sin(p.heading) * lat + (p.oz || 0);
  }
  // props (lamp posts, trees, hydrants, walls) a person must not walk through
  function blocked(x, z) {
    for (const s of G.World.query(x, z, 0.6)) { if (s.noCollide || s.kind === 'ramp' || s.y0 > 1.8 || s.y1 < C.CURB + 0.3) continue; if (G.World.contains(s, x, z, 0.38)) return true; }
    return false;
  }
  // can a person stand here: on the pavement strip and clear of props
  function walkable(b, x, z, wide) { const m = Math.min(C.HXI - Math.abs(x - b.cx), C.HZI - Math.abs(z - b.cz)); return m > (wide ? -1.3 : 0.3) && m < 3.3 && !blocked(x, z); }
  const AHEAD = [0, 1, 2.2, 3.4];
  const CANDS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.5, -2.5];
  // steer sideways round whatever is on the path ahead (checked a few times a second), drifting back to the line once clear
  function avoid(p, dt) {
    p.chk = (p.chk || 0) - dt;
    if (p.chk <= 0) {
      p.chk = 0.1 + G.rand.next() * 0.06;
      const hx = Math.sin(p.heading), hz = Math.cos(p.heading), px = Math.cos(p.heading), pz = -Math.sin(p.heading); let best = p.latT || 0, bs = 1e9;
      for (let pass = 0; pass < 2 && bs > 1e8; pass++) for (const c of CANDS) { // second pass may step out round a kiosk-sized obstacle
        if (!pass && Math.abs(c) > 1.5) continue;
        let ok = true;
        for (const ah of AHEAD) { const al = Math.min(p.len, p.t + ah * (p.state === 'run' ? 1.8 : 1)); const ax = p.bx + hx * (al - p.t) + px * c, az = p.bz + hz * (al - p.t) + pz * c; if (!walkable(p.b, ax, az, pass)) { ok = false; break; } }
        if (!ok) continue;
        const sc = Math.abs(c - (p.lat || 0)) + Math.abs(c) * 0.6; if (sc < bs) { bs = sc; best = c; }
      }
      p.latT = best;
    }
    { const d = (p.latT || 0) - (p.lat || 0), mx = (p.state === 'run' ? 3.2 : 1.7) * dt; p.lat = (p.lat || 0) + (d > mx ? mx : d < -mx ? -mx : d); }
  }
  function flip(p) { p.lat = -(p.lat || 0); p.latT = -(p.latT || 0); p.seg = (p.seg + p.dir + 4) % 4; p.dir = -p.dir; p.t = Math.max(0, p.len - p.t); posOnLoop(p); }
  function fleeFrom(p, x, z) { if (p.state === 'cross') return; if ((p.x - x) * Math.sin(p.heading) + (p.z - z) * Math.cos(p.heading) < 0) flip(p); p.state = 'run'; p.timer = G.rand.range(4, 8); }

  Pd.roadObstacles = function () {
    const out = Pd._obs || (Pd._obs = []); out.length = 0;
    for (const p of Pd.list) if (p.state === 'cross') out.push({ x: p.x, z: p.z, hw: 0.4, hl: 0.4, state: 'ped', y: p.y });
    return out;
  };

  // killed people leave the crowd and become ragdolls
  Pd.kill = function (p, vx, vz, sp, hitY) {
    if (p.gone) return;
    p.gone = true;
    G.Ragdoll.spawn(p, vx, vz, sp, hitY);
    G.FX.blood(p.x, p.y + 1, p.z, vx, vz, Math.min(1.6, 0.6 + sp / 30));
    G.Save.data.stats.kills++;
    G.events.emit('pedKilled', { x: p.x, y: p.y, z: p.z, speed: sp });
    for (const q of Pd.list) { if (q === p || q.gone) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 32 && (q.state === 'walk' || q.state === 'idle' || q.state === 'wait')) fleeFrom(q, p.x, p.z); }
  };
  Pd.blast = function (x, z, r, power) {
    for (const p of Pd.list) {
      if (p.gone) continue;
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) + 0.01; if (d > r) continue;
      const f = (1 - d / r) * 18 * power;
      Pd.kill(p, dx / d * f, dz / d * f, f + 4, 0.9);
    }
  };
  G.events.on('explosion', e => Pd.blast(e.x, e.z, 10 * e.power, e.power));

  // crowds cheer a big jump that lands near them
  Pd.cheer = function (x, z, r = 45) {
    for (const p of Pd.list) if ((p.state === 'walk' || p.state === 'idle' || p.state === 'wait') && Math.hypot(p.x - x, p.z - z) < r && G.rand.chance(0.8)) { p.state = 'cheer'; p.timer = G.rand.range(2.2, 3.8); p.heading = Math.atan2(x - p.x, z - p.z); p.phase = G.rand.range(0, 6); }
  };
  Pd.update = function (dt, player) {
    const fx = player.pos.x, fz = player.pos.z;
    const target = Math.min(Pd.cap, Math.round(150 * (G.Save.settings.peds || 1)));
    if (!Pd.inited) { Pd.inited = true; for (let k = 0; k < target; k++) spawn(fx, fz, true); }
    for (let k = 0; k < 2 && Pd.list.length < target; k++) spawn(fx, fz, false);
    const vx = player.vel.x, vz = player.vel.z, sp = player.speed;
    for (let i = Pd.list.length - 1; i >= 0; i--) {
      const p = Pd.list[i];
      if (p.gone) { removeAt(i); continue; }
      const dxp = p.x - fx, dzp = p.z - fz, dist = Math.hypot(dxp, dzp);
      if (dist > 180 && !G.CameraRig.inView(p.x, 1, p.z)) { removeAt(i); continue; }
      if ((p.state === 'walk' || p.state === 'idle' || p.state === 'wait' || p.state === 'cross' || p.state === 'run') && dist < 30 && sp > 6 && Math.abs(player.pos.y - p.y) < 2.5) {
        const tc = -(dxp * vx + dzp * vz) / (sp * sp);
        const cx = dxp + vx * tc, cz = dzp + vz * tc, cd = Math.hypot(cx, cz);
        if (tc > -0.1 && tc < 1.1 && cd < player.hw + 1.4 && G.rand.chance(0.85)) {
          const side = (vx * dzp - vz * dxp) > 0 ? 1 : -1;
          const nx = -vz / sp * side, nz = vx / sp * side;
          p.state = 'dive'; p.timer = 0.75; p.vx = -nx * 5.5; p.vz = -nz * 5.5; p.heading = Math.atan2(p.vx, p.vz); p.vy = 2.2;
        }
      }
      if (p.state === 'walk' || p.state === 'idle' || p.state === 'cheer' || p.state === 'wait') { if (dist < 35 && G.Police.wanted() >= 3 && G.rand.chance(dt * 2)) fleeFrom(p, fx, fz); }
      if (p.state !== 'knocked' && p.state !== 'down' && dist < 3.6 && Math.abs(player.pos.y - p.y) < 1.8 && sp > 2) {
        const ca = Math.cos(player.heading), sa = Math.sin(player.heading);
        const lx = dxp * ca - dzp * sa, lz = dxp * sa + dzp * ca;
        if (Math.abs(lx) < player.hw + 0.3 && Math.abs(lz) < player.hl + 0.3) {
          player.vel.x *= 0.97; player.vel.z *= 0.97;
          G.events.emit('pedHit', { x: p.x, y: p.y, z: p.z, speed: sp });
          if (sp > 7) { Pd.kill(p, vx, vz, sp, 0.55); removeAt(i); continue; }
          p.state = 'knocked'; p.timer = 0; p.vx = vx * 0.85 + G.rand.range(-1.5, 1.5); p.vz = vz * 0.85 + G.rand.range(-1.5, 1.5); p.vy = 3 + sp * 0.12; p.spin = G.rand.range(6, 11) * (G.rand.chance(0.5) ? 1 : -1);
        }
      }
      step(p, dt);
      writeInstance(p, i, dt);
    }
    Pd.mesh.count = Pd.list.length;
    Pd.mesh.instanceMatrix.needsUpdate = true; Pd.aAnim.needsUpdate = true;
  };
  function removeAt(i) {
    const last = Pd.list.length - 1;
    if (i !== last) {
      const q = Pd.list[last]; Pd.list[i] = q; q.i = i;
      for (const [name, k] of ATTR_LIST) { const a = Pd[name].array; for (let c = 0; c < k; c++) a[i * k + c] = a[last * k + c]; Pd[name].needsUpdate = true; }
    }
    Pd.list.pop();
  }

  function step(p, dt) {
    switch (p.state) {
      case 'abduct': p.y += 6 * dt; p.tilt += dt * 1.5; p.phase += dt * 5; if (p.y > p.abY) p.gone = true; break;
      case 'cheer': // arms up for a stunt, facing the car
        p.phase += dt; p.timer -= dt; if (p.timer <= 0) { p.state = 'walk'; p.timer = G.rand.range(8, 25); }
        break;
      case 'idle':
        p.phase += dt; p.timer -= dt; if (p.timer <= 0) { p.state = 'walk'; p.timer = G.rand.range(8, 25); }
        break;
      case 'walk': case 'run': {
        const v = p.state === 'run' ? 4.2 : p.speed;
        const lo = p.lat || 0, oh = p.heading, seg0 = p.seg;
        p.t += v * dt; p.phase += dt * v * (p.state === 'run' ? 2.3 : 3.0);
        if (p.state === 'run') { p.timer -= dt; if (p.timer <= 0) p.state = 'walk'; }
        if (p.t >= p.len) {
          p.t -= p.len; p.seg = (p.seg + p.dir + 4) % 4;
          if (G.rand.chance(0.22)) { if (startCross(p)) return; }
          if (G.rand.chance(0.08) && p.state === 'walk') { p.state = 'idle'; p.timer = G.rand.range(2, 7); }
        }
        posOnLoop(p);
        if (p.seg !== seg0 && lo) { p.ox = (p.ox || 0) + (Math.cos(oh) - Math.cos(p.heading)) * lo; p.oz = (p.oz || 0) + (Math.sin(p.heading) - Math.sin(oh)) * lo; } // keep the sidestep continuous round a corner, then let it ease out
        avoid(p, dt); posOnLoop(p);
        if (p.ox) { const k = Math.exp(-2.5 * dt); p.ox *= k; p.oz *= k; if (Math.abs(p.ox) + Math.abs(p.oz) < 0.02) p.ox = p.oz = 0; }
        break;
      }
      case 'wait': { // stand at the kerb until the lights stop the cars
        p.phase += dt; p.wt -= dt;
        if (p.wt <= 0) { p.state = 'walk'; p.t = 0; p.lat = p.latT = 0; posOnLoop(p); break; }
        if (canGo(p)) { p.state = 'cross'; p.ct = 0; }
        break;
      }
      case 'cross': {
        p.ct += p.speed * 1.15 * dt; p.phase += dt * p.speed * 1.15 * 3.0;
        const t = Math.min(1, p.ct / p.clen);
        p.x = p.cx0 + (p.cx1 - p.cx0) * t; p.z = p.cz0 + (p.cz1 - p.cz0) * t; p.y = M.lerp(C.CURB, 0, Math.min(1, Math.min(t, 1 - t) * 6));
        if (t >= 1) { p.b = p.nb; p.loop = loopFor(p.b, p.inset); p.seg = p.nseg; p.t = 0; p.state = 'walk'; p.y = C.CURB; p.lat = p.latT = 0; p.ox = p.oz = 0; posOnLoop(p); }
        break;
      }
      case 'dive':
        p.timer -= dt; { const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; if (blocked(nx, nz)) { p.vx = p.vz = 0; } else { p.x = nx; p.z = nz; } } p.vx *= 1 - 2.5 * dt; p.vz *= 1 - 2.5 * dt;
        p.tilt = M.damp(p.tilt, 1.45, 9, dt); p.phase += dt;
        if (p.timer <= 0) { p.state = 'down'; p.timer = 1.4; }
        break;
      case 'knocked':
        p.timer += dt; p.vy -= 20 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.tilt += p.spin * dt; p.phase += dt * 4;
        { const gh = G.World.groundHeight(p.x, p.z, p.y + 0.5); if (p.y < gh) { p.y = gh; p.vy = Math.abs(p.vy) > 3 ? -p.vy * 0.3 : 0; p.vx *= 0.6; p.vz *= 0.6; p.spin *= 0.5; if (Math.abs(p.vy) < 0.5 && Math.hypot(p.vx, p.vz) < 0.8) { p.state = 'down'; p.timer = 2.6; p.tilt = Math.sin(p.tilt) >= 0 ? 1.5 : -1.5; } } }
        break;
      case 'down':
        p.timer -= dt; p.tilt = M.damp(p.tilt, p.tilt >= 0 ? 1.5 : -1.5, 6, dt);
        if (p.timer <= 0) { p.state = 'getup'; p.timer = 0.7; }
        break;
      case 'getup':
        p.timer -= dt; p.tilt = M.damp(p.tilt, 0, 7, dt);
        if (p.timer <= 0) { p.tilt = 0; rejoin(p); p.state = 'run'; p.timer = 3; }
        break;
    }
  }
  // cross only while the lights hold the cars on that road, and for long enough to get over
  function canGo(p) { if (!p.node) return true; const T = (p.clen || 16) / (p.speed * 1.15) + 1.5; return C.signal(p.node, p.axis, G.time) === 'R' && C.signal(p.node, p.axis, G.time + T) === 'R'; }
  function startCross(p) {
    const corner = p.loop[p.seg];
    const ux = Math.sign(Math.round(corner.x - p.b.cx)), uz = Math.sign(Math.round(corner.z - p.b.cz));
    const alongX = G.rand.chance(0.5);
    const nbx = alongX ? p.b.bi + ux : p.b.bi, nbz = alongX ? p.b.bj : p.b.bj + uz;
    const nb = C.blockAt(C.rx(nbx) + 1, C.rz(nbz) + 1);
    if (!nb || nb.kind === 'yard' || !Pd.blocks.includes(nb)) return false;
    const nl = loopFor(nb, p.inset);
    let best = 0, bd = 1e9; nl.forEach((c, k) => { const d = Math.hypot(c.x - corner.x, c.z - corner.z); if (d < bd) { bd = d; best = k; } });
    if (bd > 40) return false;
    const node = C.nodeAt(ux > 0 ? p.b.bi + 1 : p.b.bi, uz > 0 ? p.b.bj + 1 : p.b.bj);
    p.node = node && node.degree > 2 ? node : null; p.axis = alongX ? 'NS' : 'EW';
    p.state = 'cross'; p.x = corner.x; p.z = corner.z; p.lat = p.latT = 0; p.ox = p.oz = 0; p.cx0 = corner.x; p.cz0 = corner.z; p.cx1 = nl[best].x; p.cz1 = nl[best].z; p.ct = 0; p.clen = bd; p.nb = nb; p.nseg = best;
    p.heading = Math.atan2(p.cx1 - p.cx0, p.cz1 - p.cz0);
    if (p.node && !canGo(p)) { p.state = 'wait'; p.wt = 22; }
    return true;
  }
  function rejoin(p) {
    let best = 0, bd = 1e9;
    for (let s = 0; s < 4; s++) { const a = p.loop[s], b = p.loop[(s + 1) % 4]; const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz; const t = M.clamp01(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2); const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); if (d < bd) { bd = d; best = s; p._t = t * Math.sqrt(l2); } }
    const ox = p.x, oz = p.z; p.dir = 1; p.seg = best; p.t = p._t; p.lat = p.latT = 0; p.ox = p.oz = 0; posOnLoop(p); p.ox = ox - p.x; p.oz = oz - p.z; p.x = ox; p.z = oz; p.y = C.CURB;
  }

  const Mm = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), P = new THREE.Vector3();
  function writeInstance(p, i, dt) {
    if (p.hd === undefined) p.hd = p.heading; else { let d = p.heading - p.hd; d -= TAU * Math.round(d / TAU); p.hd += d * Math.min(1, (p.state === 'dive' ? 25 : 9) * dt); }
    E.set(p.tilt, p.hd, 0, 'YXZ'); Q.setFromEuler(E); S.setScalar(p.scale); P.set(p.x, p.y + Math.abs(Math.sin(p.tilt)) * 0.14, p.z);
    Mm.compose(P, Q, S); Pd.mesh.setMatrixAt(i, Mm);
    const a = Pd.aAnim.array;
    const mode = (p.state === 'idle' || p.state === 'wait') ? 1 : (p.state === 'dive' || p.state === 'knocked' || p.state === 'abduct') ? 2 : (p.state === 'down' || p.state === 'getup') ? 3 : p.state === 'cheer' ? 4 : 0;
    a[i * 4] = p.phase; a[i * 4 + 1] = p.state === 'run' ? 1.4 : mode === 0 ? 1 : 0; a[i * 4 + 2] = mode; a[i * 4 + 3] = 0;
  }
  return Pd;
})();
