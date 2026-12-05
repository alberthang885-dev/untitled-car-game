// ---------------------------------------------------------------------------
// ZONE: PURPLE — the HARD map. Same street grid as Lakeside, re-dressed as a
// neon megacity at permanent night: no sky (a dome of towers rises from the
// horizon AND hangs from above), purple haze, blade signs and neon strips on
// every street, and a far nastier response: purple police and army, drones
// that strafe you and pop-up turrets. Saucers (no mothership) from wanted 6. The upside-down city overhead, the skyways
// and the gravity shift live in 24e_antigrav.js. Nothing in this file runs on Lakeside.
// ---------------------------------------------------------------------------
G.Purple = (() => {
  const PU = { on: G.MAP === 'purple', drones: [], turrets: [], cells: new Map() };
  PU.MILESTONES = [
    { lv: 2, line: 'DRONES UP!', sub: 'AERIAL UNITS ARE HUNTING YOU', color: '#e04dff', who: 'purple' },
    { lv: 3, line: 'TURRETS ONLINE!', sub: 'STREET DEFENCES ARE DEPLOYING', color: '#ff3ad0', who: 'purple' },
    { lv: 4, line: 'GUNSHIPS!', sub: 'TWO BIRDS IN THE AIR', color: '#ffa53c', who: 'purple' },
    { lv: 5, line: 'HEAVY ARMOUR!', sub: 'PURPLE ARMY TANKS ROLLING', color: '#ff5a64', who: 'purple' },
    { lv: 6, line: 'UFOS!', sub: 'SAUCERS ARE BEAMING CARS INTO THE SKY', color: '#6aff8a', who: 'purple' },
    { lv: 8, line: 'DRONE SWARM!', sub: 'EVERY DRONE IN THE ZONE IS COMING', color: '#20e0ff', who: 'purple' },
    { lv: 10, line: 'ZONE LOCKDOWN!', sub: 'YOU RUN THIS CITY NOW. SURVIVE.', color: '#ffd166', who: 'purple' },
  ];
  if (!PU.on) return PU;
  const NEON = ['#ff3ad0', '#20e0ff', '#b04dff', '#ffe14a', '#3dff8a', '#ff3a5a', '#ff8a2a', '#7a7cff'];

  // ------------------------------------------------------------------ atmosphere
  const sky = G.Sky, skyUpdate = sky.update, PFOG = new THREE.Color('#2a0f45'), PHEMI = new THREE.Color('#7a4dff'), PGND = new THREE.Color('#ff3ad0');
  sky.update = function (dt, focus) {
    sky.mode = 'fixed'; sky.hour = 23.2;
    skyUpdate.call(sky, dt, focus);
    sky.fog.color.copy(PFOG); sky.fog.near = 90; sky.fog.far = 560;
    sky.hemi.color.copy(PHEMI); sky.hemi.groundColor.copy(PGND); sky.hemi.intensity = 0.4;
    if (sky.sunMesh) sky.sunMesh.visible = false; if (sky.clouds) sky.clouds.visible = false; if (sky.dome) sky.dome.visible = false;
    const fx = G.Render.fx; fx.bloomThreshold = Math.min(fx.bloomThreshold, 0.72); fx.saturation = Math.max(fx.saturation, 1.15);
    if (!PU.dome && G.Game && G.Game.scene) initWorld(G.Game.scene);
    const cam = G.CameraRig && G.CameraRig.cam; if (PU.dome && cam) PU.dome.position.copy(cam.position);
    if (cam) signs(cam.position.x, cam.position.z);
  };

  // a dome of towers in every direction: skyline up from the horizon, an upside-down city hanging from above
  function domeTexture() {
    const W = 2048, H = 1024, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), rng = new G.RNG(777);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0c0418'); bg.addColorStop(0.32, '#2a0c44'); bg.addColorStop(0.5, '#7a1f8f'); bg.addColorStop(0.62, '#2a0c3a'); bg.addColorStop(1, '#08030f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const towers = (base, dir, layers) => {
      for (let L = 0; L < layers; L++) {
        const k = L / (layers - 1), shade = Math.round(18 + (1 - k) * 34), n = 70 + L * 30;
        for (let i = 0; i < n; i++) {
          const w = rng.range(14, 46) * (0.6 + k * 0.6), h = rng.range(60, 300) * (0.5 + k * 0.7), x = rng.range(-20, W);
          const y0 = base, y1 = base - dir * h;
          g.fillStyle = `rgb(${shade + 8},${shade - 6},${shade + 26})`; g.fillRect(x, Math.min(y0, y1), w, Math.abs(h));
          // lit windows
          const col = rng.pick(NEON);
          for (let yy = 6; yy < h - 6; yy += 7) for (let xx = 3; xx < w - 3; xx += 5) if (rng.chance(0.18 + k * 0.12)) { g.fillStyle = rng.chance(0.75) ? (k > 0.5 ? '#ffd9a8' : '#c8a0ff') : col; g.globalAlpha = 0.35 + k * 0.6; g.fillRect(x + xx, base - dir * yy - (dir > 0 ? 2 : 0), 2, 2); }
          g.globalAlpha = 1;
          if (rng.chance(0.35)) { g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 12; g.fillRect(x + w * 0.5 - 1, Math.min(y0, y1), 2, Math.abs(h) * rng.range(0.3, 0.9)); g.shadowBlur = 0; }
          if (rng.chance(0.08)) { g.fillStyle = '#ff2a4a'; g.fillRect(x + w / 2 - 1.5, y1 - dir * 4, 3, 3); }
        }
      }
    };
    towers(H * 0.5 + 6, 1, 4);   // skyline standing on the horizon
    towers(0, -1, 3);            // the city overhead, hanging down
    // hazy glow band + distant beams
    const gl = g.createLinearGradient(0, H * 0.4, 0, H * 0.56); gl.addColorStop(0, 'rgba(255,58,208,0)'); gl.addColorStop(0.7, 'rgba(255,58,208,0.18)'); gl.addColorStop(1, 'rgba(255,58,208,0)');
    g.fillStyle = gl; g.fillRect(0, H * 0.4, W, H * 0.16);
    for (let i = 0; i < 14; i++) { const x = rng.range(0, W); g.strokeStyle = rng.pick(['rgba(32,224,255,0.18)', 'rgba(255,58,208,0.15)']); g.lineWidth = rng.range(3, 8); g.beginPath(); g.moveTo(x, H * 0.5); g.lineTo(x + rng.range(-120, 120), H * 0.12); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
  }

  // ------------------------------------------------------------------ neon sign atlas
  const WORDS = ['HOTEL', 'RAMEN', 'BAR', 'NEON', '24H', 'CLUB', 'MOTEL', 'SUSHI', 'CASH', 'DRINK', 'ZONE', 'NOODLE', 'ARCADE', 'PAWN', 'KARAOKE', 'DINER'];
  const KANA = ['ラーメン', 'ホテル', 'バー', 'カラオケ', 'すし', '酒場', 'ネオン', '電気'];
  let atlas = null; // 16 vertical blade cells (left half) + 16 horizontal wall cells (right half) + a solid dark cell + neon strip cells
  function buildAtlas() {
    const S = 2048, c = document.createElement('canvas'); c.width = S; c.height = S; const g = c.getContext('2d'), rng = new G.RNG(4242);
    g.fillStyle = '#07030c'; g.fillRect(0, 0, S, S);
    const cells = { blade: [], wall: [], strip: [], dark: null };
    // blades: 8 x 2 cells of 128 x 1024 in the left half
    for (let i = 0; i < 16; i++) {
      const x = (i % 8) * 128, y = Math.floor(i / 8) * 1024, col = NEON[i % NEON.length], txt = i < 8 ? KANA[i] : WORDS[i];
      g.fillStyle = '#120818'; g.fillRect(x + 6, y + 6, 116, 1012);
      g.strokeStyle = col; g.lineWidth = 6; g.shadowColor = col; g.shadowBlur = 18; g.strokeRect(x + 14, y + 14, 100, 996);
      const chars = [...txt], fs = Math.min(110, 900 / chars.length);
      g.font = `900 ${fs}px "Yu Gothic","Meiryo","Arial Black",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      chars.forEach((ch, k) => { const cy = y + 512 + (k - (chars.length - 1) / 2) * fs * 1.05; g.fillStyle = col; g.shadowBlur = 26; g.fillText(ch, x + 64, cy); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillText(ch, x + 64, cy); });
      g.shadowBlur = 0; cells.blade.push([x / S, y / S, (x + 128) / S, (y + 1024) / S]);
    }
    // wall signs: 2 x 8 cells of 512 x 128 in the right half, rows 0..1023
    for (let i = 0; i < 16; i++) {
      const x = 1024 + (i % 2) * 512, y = Math.floor(i / 2) * 128, col = NEON[(i + 3) % NEON.length], txt = WORDS[(i * 5) % WORDS.length];
      g.fillStyle = '#100616'; g.fillRect(x + 4, y + 4, 504, 120);
      g.strokeStyle = col; g.lineWidth = 5; g.shadowColor = col; g.shadowBlur = 16; g.strokeRect(x + 12, y + 12, 488, 104);
      g.font = '900 78px "Arial Black",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = col; g.shadowBlur = 24; g.fillText(txt, x + 256, y + 66); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText(txt, x + 256, y + 66);
      cells.wall.push([x / S, y / S, (x + 512) / S, (y + 128) / S]);
    }
    // neon strip colours + dark backing, bottom-right
    NEON.forEach((col, i) => { const x = 1024 + i * 64, y = 1100; g.fillStyle = col; g.fillRect(x, y, 64, 64); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(x + 24, y, 16, 64); cells.strip.push([(x + 8) / S, y / S, (x + 56) / S, (y + 64) / S]); });
    g.fillStyle = '#0d0912'; g.fillRect(1024, 1200, 64, 64); cells.dark = [1030 / S, 1206 / S, 1082 / S, 1258 / S];
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false;
    atlas = { tex, cells, mat: new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(2.2, 2.2, 2.2), fog: true, side: THREE.DoubleSide }) };
  }
  // quad builder (one merged mesh per street segment)
  function Quads() { this.p = []; this.uv = []; this.i = []; }
  Quads.prototype.add = function (a, b, c, d, r) { // corners in order bl, br, tr, tl; r = [u0, v0, u1, v1] with v0 at the top (flipY off)
    const n = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); this.uv.push(r[0], r[3], r[2], r[3], r[2], r[1], r[0], r[1]); this.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  Quads.prototype.mesh = function () {
    if (!this.i.length) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.i);
    g.computeBoundingSphere(); const m = new THREE.Mesh(g, atlas.mat); m.renderOrder = 2; return m;
  };

  // signs for one street segment: probe the facades on both sides, hang blade signs, wall signs and neon strips
  const C = G.City;
  function buildCell(kind, i, j) {
    const W = G.World, rng = new G.RNG(i * 9157 + j * 3571 + (kind === 'z' ? 17 : 91)), q = new Quads(), cl = atlas.cells;
    // segment: kind 'z' = road along z at x = rx(i) from rz(j) to rz(j+1); kind 'x' = road along x at z = rz(j) from rx(i) to rx(i+1)
    const a0 = kind === 'z' ? C.rz(j) + C.HR + 4 : C.rx(i) + C.HR + 4, a1 = kind === 'z' ? C.rz(j + 1) - C.HR - 4 : C.rx(i + 1) - C.HR - 4, line = kind === 'z' ? C.rx(i) : C.rz(j);
    let hits = 0;
    for (const side of [-1, 1]) {
      for (let a = a0; a < a1; a += rng.range(7, 13)) {
        const off0 = C.HR + 1, off1 = C.HR + 26, y = rng.range(5, 9);
        const P = o => kind === 'z' ? [line + side * o, a] : [a, line + side * o];
        const [ax, az] = P(off0), [bx, bz] = P(off1);
        const t = W.segmentHit(ax, y, az, bx, y, bz, 3); if (!(t < 1)) continue;
        hits++;
        const d = off0 + (off1 - off0) * t - 0.08, [wx, wz] = P(d), nx = kind === 'z' ? -side : 0, nz = kind === 'z' ? 0 : -side; // facade point + normal towards the street
        const tx = -nz, tz = nx; // along the facade
        const r = rng.next();
        if (r < 0.45) { // blade sign sticking out of the wall
          const h = rng.range(4, 9), w = rng.range(0.9, 1.4), y0 = rng.range(4, 10), cell = rng.pick(cl.blade);
          const P0 = [wx, y0, wz], P1 = [wx + nx * w, y0, wz + nz * w], P2 = [wx + nx * w, y0 + h, wz + nz * w], P3 = [wx, y0 + h, wz];
          q.add(P0, P1, P2, P3, cell);
          const o = 0.18, Q = p => [p[0] + tx * o, p[1], p[2] + tz * o];
          q.add(Q(P1), Q(P0), Q(P3), Q(P2), cell);
        } else if (r < 0.75) { // flat sign on the wall
          const w = rng.range(5, 9), h = w / 4, y0 = rng.range(3.5, 12), cell = rng.pick(cl.wall), e = 0.06;
          q.add([wx - tx * w / 2 + nx * e, y0, wz - tz * w / 2 + nz * e], [wx + tx * w / 2 + nx * e, y0, wz + tz * w / 2 + nz * e], [wx + tx * w / 2 + nx * e, y0 + h, wz + tz * w / 2 + nz * e], [wx - tx * w / 2 + nx * e, y0 + h, wz - tz * w / 2 + nz * e], cell);
        } else { // vertical neon strip up the facade
          const h = rng.range(8, 26), y0 = rng.range(0.5, 3), cell = rng.pick(cl.strip), e = 0.07, ww = 0.16;
          q.add([wx - tx * ww + nx * e, y0, wz - tz * ww + nz * e], [wx + tx * ww + nx * e, y0, wz + tz * ww + nz * e], [wx + tx * ww + nx * e, y0 + h, wz + tz * ww + nz * e], [wx - tx * ww + nx * e, y0 + h, wz - tz * ww + nz * e], cell);
        }
      }
      // a neon tube along the street at awning height on this side
      if (rng.chance(0.55)) { const cell = rng.pick(cl.strip), y0 = rng.range(3.2, 4.2), o = C.HR + C.SIDE + 0.4, [s0x, s0z] = kind === 'z' ? [line + side * o, a0] : [a0, line + side * o], [s1x, s1z] = kind === 'z' ? [line + side * o, a1] : [a1, line + side * o]; q.add([s0x, y0, s0z], [s1x, y0, s1z], [s1x, y0 + 0.14, s1z], [s0x, y0 + 0.14, s0z], cell); }
    }
    return { mesh: hits ? q.mesh() : null, hits };
  }
  function signs(px, pz) {
    if (!atlas || !PU.scene) return;
    PU.signT = (PU.signT || 0) - 1; if (PU.signT > 0) return; PU.signT = 6; // a few frames apart
    const ci = Math.floor((px - C.X0) / C.BX), cj = Math.floor((pz - C.Z0) / C.BZ);
    let built = 0;
    for (let di = -2; di <= 2 && built < 2; di++) for (let dj = -3; dj <= 3 && built < 2; dj++) for (const kind of ['z', 'x']) {
      const i = ci + di, j = cj + dj, key = kind + i + ',' + j; const c = PU.cells.get(key);
      if (c && (c.mesh || c.tries >= 4)) continue;
      const r = buildCell(kind, i, j);
      if (r.mesh) { PU.scene.add(r.mesh); PU.cells.set(key, { mesh: r.mesh, i, j }); built++; }
      else PU.cells.set(key, { mesh: null, i, j, tries: (c ? c.tries : 0) + 1 });
    }
    for (const [key, c] of PU.cells) if (Math.abs(c.i - ci) > 3 || Math.abs(c.j - cj) > 5) { if (c.mesh) { PU.scene.remove(c.mesh); c.mesh.geometry.dispose(); } PU.cells.delete(key); }
  }

  function initWorld(scene) {
    PU.scene = scene;
    PU.dome = new THREE.Mesh(new THREE.SphereGeometry(2600, 48, 24), new THREE.MeshBasicMaterial({ map: domeTexture(), fog: false, side: THREE.BackSide, depthWrite: false, color: new THREE.Color(1.25, 1.2, 1.35) }));
    PU.dome.renderOrder = -999; PU.dome.frustumCulled = false; scene.add(PU.dome);
    buildAtlas(); G.AntiGrav.init(scene);
    if (G.Materials.facade && G.Materials.facade.color) G.Materials.facade.color.setRGB(0.42, 0.36, 0.55); // darker, cooler walls so the neon carries the scene
    if (G.Threats.plasmaMat) G.Threats.plasmaMat.color.setRGB(2.6, 0.6, 3.2);
  }

  // ------------------------------------------------------------------ drones + pop-up turrets
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const dmat = { body: new THREE.MeshStandardMaterial({ color: 0x241433, roughness: 0.6, metalness: 0.3, flatShading: true }), glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 0.6, 2.6) }), cyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 2.6, 3) }), rotor: new THREE.MeshBasicMaterial({ color: 0x9a8aa8, transparent: true, opacity: 0.45, depthWrite: false }) };
  function droneMesh() {
    const g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = m === dmat.body; g.add(o); return o; };
    add(new THREE.BoxGeometry(1.0, 0.3, 1.0), dmat.body, 0, 0, 0); add(new THREE.SphereGeometry(0.22, 10, 8), dmat.glow, 0, -0.18, 0.3);
    const rotors = [];
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      add(new THREE.BoxGeometry(0.9, 0.08, 0.12), dmat.body, x / 2, 0.05, z / 2).rotation.y = Math.atan2(x, z) + Math.PI / 2;
      rotors.push(add(new THREE.CylinderGeometry(0.45, 0.45, 0.02, 12), dmat.rotor, x, 0.18, z));
      add(new THREE.TorusGeometry(0.46, 0.03, 4, 16).rotateX(Math.PI / 2), dmat.cyan, x, 0.18, z);
    }
    return { g, rotors };
  }
  function turretMesh() {
    const g = new THREE.Group(), head = new THREE.Group(), add = (geo, m, x, y, z, par = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; par.add(o); return o; };
    add(new THREE.CylinderGeometry(1.0, 1.25, 0.9, 8), dmat.body, 0, 0.45, 0); add(new THREE.TorusGeometry(1.05, 0.06, 4, 16).rotateX(Math.PI / 2), dmat.glow, 0, 0.9, 0);
    head.position.y = 1.35; g.add(head);
    add(new THREE.BoxGeometry(1.2, 0.7, 1.3), dmat.body, 0, 0, 0, head); add(new THREE.BoxGeometry(0.5, 0.18, 0.08), dmat.glow, 0, 0.12, 0.66, head);
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.1, 0.12, 1.5, 8).rotateX(Math.PI / 2), dmat.body, s * 0.32, -0.08, 1.2, head);
    return { g, head };
  }
  function boom(x, y, z) { G.FX.explosion(x, y, z, 0.7, 'player'); }
  function award(name) { try { G.Score.trick(name, 150, []); } catch (e) {} G.Economy.add(150, name, '#e04dff'); }
  function wantDrones(W) { return W >= 10 ? 6 : W >= 8 ? 5 : W >= 6 ? 3 : W >= 4 ? 2 : W >= 2 ? 1 : 0; }
  function wantTurrets(W) { return W >= 8 ? 4 : W >= 5 ? 3 : W >= 3 ? 2 : 0; }
  function spawnDrone(player) {
    const a = G.rand.range(0, TAU), x = player.pos.x + Math.cos(a) * 90, z = player.pos.z + Math.sin(a) * 90, m = droneMesh();
    m.g.position.set(x, player.pos.y + 40, z); PU.scene.add(m.g);
    PU.drones.push({ g: m.g, rotors: m.rotors, hp: 1, ang: a, fireT: G.rand.range(2.5, 4.5), r: G.rand.range(13, 20), h: G.rand.range(9, 13), dead: false, vy: 0 });
  }
  function spawnTurret(player) {
    const vc = player, sp = Math.hypot(vc.vel.x, vc.vel.z), fx = sp > 3 ? vc.vel.x / sp : Math.sin(vc.heading), fz = sp > 3 ? vc.vel.z / sp : Math.cos(vc.heading);
    const d = G.rand.range(70, 110), cx = vc.pos.x + fx * d, cz = vc.pos.z + fz * d;
    for (const side of G.rand.chance(0.5) ? [1, -1] : [-1, 1]) for (let o = 7; o <= 15; o += 1) {
      const x = cx - fz * side * o, z = cz + fx * side * o;
      if (C.onRoad(x, z)) continue;
      let blocked = false; for (const s of G.World.query(x, z, 1.6)) if (!s.noCollide && G.World.contains(s, x, z)) { blocked = true; break; } if (blocked) continue;
      const m = turretMesh(), y = G.World.groundHeight(x, z, 30, 60); m.g.position.set(x, y - 2.2, z); PU.scene.add(m.g);
      PU.turrets.push({ g: m.g, head: m.head, x, z, y, rise: 0, hp: 1, fireT: G.rand.range(1.5, 3), life: 30 });
      return;
    }
  }
  function killDrone(d) { if (d.dead) return; d.dead = true; boom(d.g.position.x, d.g.position.y, d.g.position.z); award('DRONE DOWN'); }
  function killTurret(t) { if (t.dead) return; t.dead = true; boom(t.x, t.y + 1.3, t.z); award('TURRET DOWN'); }
  // weapons (17c_specials.js) can shoot these
  G.Threats.targets = function () {
    const out = [];
    for (const d of PU.drones) if (!d.dead) out.push({ x: d.g.position.x, y: d.g.position.y, z: d.g.position.z, hit: e => { d.hp -= e / 30; if (d.hp <= 0) killDrone(d); } });
    for (const t of PU.turrets) if (!t.dead && t.rise > 0.9) out.push({ x: t.x, y: t.y + 1.3, z: t.z, hit: e => { t.hp -= e / 45; if (t.hp <= 0) killTurret(t); } });
    return out;
  };
  const thUpdate = G.Threats.update, thReset = G.Threats.reset;
  G.Threats.update = function (dt, player, W, calm) {
    thUpdate.call(G.Threats, dt, player, W, calm);
    if (!PU.scene) return;
    const chase = W > 0 && !calm, px = player.pos.x, py = player.pos.y, pz = player.pos.z, t = G.realTime;
    // drones
    const liveD = PU.drones.filter(d => !d.dead && !d.leaving);
    if (chase && liveD.length < wantDrones(W) && Math.random() < dt * 0.8) spawnDrone(player);
    if (!chase) for (const d of liveD) d.leaving = true;
    for (const d of PU.drones.slice()) {
      const p = d.g.position;
      for (const r of d.rotors) r.rotation.y += dt * 40;
      if (d.dead) { d.vy -= 20 * dt; p.y += d.vy * dt; d.g.rotation.x += dt * 4; d.g.rotation.z += dt * 3; if (p.y < G.World.groundHeight(p.x, p.z, p.y + 1)) { G.FX.dustBurst(p.x, p.y, p.z, 1); PU.scene.remove(d.g); PU.drones.splice(PU.drones.indexOf(d), 1); } continue; }
      if (d.leaving) { p.y += dt * 14; if (p.y > py + 120) { PU.scene.remove(d.g); PU.drones.splice(PU.drones.indexOf(d), 1); } continue; }
      d.ang += dt * 0.6;
      const tx = px + player.vel.x * 0.6 + Math.cos(d.ang) * d.r, tz = pz + player.vel.z * 0.6 + Math.sin(d.ang) * d.r, ty = Math.max(py + d.h, G.World.groundHeight(tx, tz, py + 40) + 6);
      p.x = M.damp(p.x, tx, 1.6, dt); p.y = M.damp(p.y, ty + Math.sin(t * 2 + d.ang) * 0.6, 1.4, dt); p.z = M.damp(p.z, tz, 1.6, dt);
      d.g.rotation.y = Math.atan2(px - p.x, pz - p.z); d.g.rotation.x = 0.18;
      // the car can swat a drone by jumping into it
      if (Math.hypot(px - p.x, py + 0.6 - p.y, pz - p.z) < 2.2) killDrone(d);
      d.fireT -= dt;
      if (d.fireT <= 0) { d.fireT = G.rand.range(2.8, 4.6) * (W >= 8 ? 0.75 : 1); if (Math.hypot(px - p.x, pz - p.z) < 70) G.Threats.fire(p.x, p.y - 0.3, p.z, 'plasma'); }
    }
    // turrets: rise out of the pavement ahead of you, fire rockets, sink away after a while
    const liveT = PU.turrets.filter(x => !x.dead && x.life > 0);
    if (chase && W >= 3 && liveT.length < wantTurrets(W) && Math.random() < dt * 0.5) spawnTurret(player);
    for (const tu of PU.turrets.slice()) {
      tu.life -= dt;
      const d = Math.hypot(px - tu.x, pz - tu.z);
      if (tu.dead || tu.life <= 0 || d > 260) { tu.rise -= dt * (tu.dead ? 3 : 0.8); if (tu.rise <= 0) { PU.scene.remove(tu.g); PU.turrets.splice(PU.turrets.indexOf(tu), 1); continue; } }
      else tu.rise = Math.min(1, tu.rise + dt * 0.9);
      tu.g.position.y = tu.y - 2.2 + tu.rise * 2.2;
      if (tu.dead) continue;
      tu.head.rotation.y = M.dampAngle(tu.head.rotation.y, Math.atan2(px - tu.x, pz - tu.z), 3, dt);
      if (d < 2.6 && Math.abs(py - tu.y) < 2.5 && player.speed > 6) { killTurret(tu); player.vel.x *= 0.7; player.vel.z *= 0.7; continue; } // ram it
      tu.fireT -= dt;
      if (tu.rise > 0.95 && tu.fireT <= 0 && d < 95) {
        tu.fireT = G.rand.range(2.6, 3.6) * (W >= 8 ? 0.8 : 1);
        const hy = tu.y + 1.4;
        if (G.World.segmentHit(tu.x, hy, tu.z, px, py + 0.8, pz, 0.5) >= 1) G.Threats.fire(tu.x + Math.sin(tu.head.rotation.y) * 1.6, hy, tu.z + Math.cos(tu.head.rotation.y) * 1.6, 'rocket');
      }
    }
  };
  G.Threats.reset = function () {
    thReset.call(G.Threats);
    for (const d of PU.drones) PU.scene && PU.scene.remove(d.g); for (const t of PU.turrets) PU.scene && PU.scene.remove(t.g);
    PU.drones.length = 0; PU.turrets.length = 0;
  };
  return PU;
})();
