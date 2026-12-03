// ---------------------------------------------------------------------------
// LANDMARKS — Lakeside Bridge superstructure (towers, catenary cables,
// hangers, bulb strings), Arcadia Ferris wheel, Beacon Island lighthouse with
// a rotating beam, the hillside LAKESIDE sign, a radio mast, port cranes,
// marina boats and all railings.
// ---------------------------------------------------------------------------
G.Landmarks = (() => {
  const L = { anim: [] };
  const C = G.City;

  function bridgeStructure(scene) {
    const fb = new G.Geo({}), B = C.BRIDGE, bulbs = [];
    const t1 = B.xr1 + 30, t2 = B.xr2 - 30, mid = (t1 + t2) / 2, half = (t2 - t1) / 2, towersX = [t1, t2], top = 52, D = B.deck + 0.2;
    fb.color('#c8ccd2');
    for (const tx of towersX) {
      for (const s of [-1, 1]) fb.beam([tx, C.LAKE_BED, s * 12.6], [tx, top, s * 12.2], 2.6, 2.2);
      fb.beam([tx, 30, -12.4], [tx, 30, 12.4], 1.6, 2.4); fb.beam([tx, top - 3, -12.3], [tx, top - 3, 12.3], 1.8, 3);
      fb.beam([tx, D - 1.8, -12.6], [tx, D - 1.8, 12.6], 2.2, 2.2);
      for (const s of [-1, 1]) bulbs.push([tx, top + 0.6, s * 12.2]);
    }
    const rise = top - 1 - D - 0.8;
    const cableY = x => x < t1 ? D + 0.8 + rise * Math.pow((x - B.xr1) / 30, 2) : x < t2 ? D + 5 + (top - 1 - D - 5) * Math.pow((x - mid) / half, 2) : D + 0.8 + rise * Math.pow((B.xr2 - x) / 30, 2);
    fb.color('#e6e9ec');
    for (const s of [-1, 1]) {
      const z = s * 12.2;
      let prev = [B.xr1, cableY(B.xr1), z];
      for (let x = B.xr1 + 4; x <= B.xr2; x += 4) {
        const p = [x, cableY(x), z]; fb.beam(prev, p, 0.55); prev = p;
        bulbs.push([x, cableY(x) + 0.45, z]);
        if (x % 8 === 0 && x > B.xr1 + 2 && x < B.xr2 - 2 && Math.abs(x - t1) > 2 && Math.abs(x - t2) > 2) fb.beam([x, D, z], [x, cableY(x), z], 0.14);
      }
    }
    // deck lamp posts (bulb heads) along the walkways
    const lamps = [];
    for (let x = B.x0 + 20; x < B.x1 - 5; x += 28) for (const s of [-1, 1]) {
      const y = G.Ground.bridgeHeight(x) + 0.2, z = s * (B.halfW + 2.2);
      fb.color('#2a2e33'); fb.beam([x, y, z], [x, y + 7.5, z], 0.22); fb.beam([x, y + 7.5, z], [x, y + 7.5, z - s * 1.6], 0.16);
      lamps.push([x, y + 7.35, z - s * 1.6]);
    }
    const m = new THREE.Mesh(fb.build(), G.Materials.flatMetal); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    L.instancedSpheres(scene, bulbs, 0.28, G.Materials.bulbs);
    L.instancedSpheres(scene, lamps, 0.35, G.Materials.lamp);
    G.Props.addPools(lamps.map(p => [p[0], G.Ground.bridgeHeight(p[0]) + 0.25, p[2], 11]));
    for (const tx of towersX) for (const s of [-1, 1]) G.World.add({ kind: 'box', cx: tx, cz: s * 12.6, hx: 1.4, hz: 1.4, y0: C.LAKE_BED, y1: top, surf: 'concrete' });
  }

  L.instancedSpheres = function (scene, pts, r, mat, segs = 6) {
    if (!pts.length) return null;
    const g = new THREE.SphereGeometry(r, segs, Math.max(4, segs - 2));
    const im = new THREE.InstancedMesh(g, mat, pts.length), mm = new THREE.Matrix4();
    pts.forEach((p, i) => { mm.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, mm); });
    im.frustumCulled = false; scene.add(im); return im;
  };

  function ferrisWheel(scene) {
    const P = C.PIER, cx = P.x1 - 24, cz = P.z, hubY = 31, R = 25;
    const st = new G.Geo({});
    st.color('#e8e8ee');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) st.beam([cx + sx * 4.5, C.CURB, cz + sz * 15], [cx + sx * 1.6, hubY, cz], 1.0);
    st.color('#2a2d33'); st.box(cx, C.CURB, cz, 14, 1.2, 34, 0);
    st.color('#d23a5a'); st.cube(cx, hubY, cz, 4.2, 2.2, 2.2);
    const sm = new THREE.Mesh(st.build(), G.Materials.flatMetal); sm.castShadow = true; scene.add(sm);
    G.World.add({ kind: 'box', cx, cz, hx: 7, hz: 17, y0: 0, y1: 1.35, surf: 'metal' });
    // rotating wheel
    const wh = new G.Geo({}), wb = new G.Geo({}), N = 24;
    const pt = (a, r, x) => [x, Math.cos(a) * r, Math.sin(a) * r];
    for (const sx of [-1.3, 1.3]) {
      wh.color('#f2f2f6');
      for (let k = 0; k < N * 2; k++) { const a0 = (k / (N * 2)) * TAU, a1 = ((k + 1) / (N * 2)) * TAU; wh.beam(pt(a0, R, sx), pt(a1, R, sx), 0.45); wh.beam(pt(a0, R * 0.82, sx), pt(a1, R * 0.82, sx), 0.25); }
      for (let k = 0; k < N; k++) { const a = (k / N) * TAU; wh.beam(pt(a, 1.2, sx * 0.6), pt(a, R, sx), 0.22); }
    }
    for (let k = 0; k < N; k++) { const a = (k / N) * TAU; wh.color('#f2f2f6'); wh.beam(pt(a, R, -1.3), pt(a, R, 1.3), 0.25); }
    for (let k = 0; k < N * 4; k++) { const a = (k / (N * 4)) * TAU; for (const sx of [-1.5, 1.5]) { wb.color('#fff'); wb.cube(sx, Math.cos(a) * R, Math.sin(a) * R, 0.3, 0.3, 0.3); } }
    for (let k = 0; k < N; k++) { const a = (k / N) * TAU; for (let t = 0.2; t < 1; t += 0.13) { wb.color('#fff'); wb.cube(1.4, Math.cos(a) * R * t, Math.sin(a) * R * t, 0.22, 0.22, 0.22); } }
    const wheel = new THREE.Group(); wheel.position.set(cx, hubY, cz);
    const wm = new THREE.Mesh(wh.build(), G.Materials.flatMetal); wm.castShadow = true; wheel.add(wm);
    const bulbMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const bm = new THREE.Mesh(wb.build(), bulbMat); wheel.add(bm);
    scene.add(wheel);
    // gondolas
    const gg = new G.Geo({});
    gg.color('#ffffff'); gg.cube(0, -1.6, 0, 2.0, 1.9, 2.0); gg.color('#202a36'); gg.cube(0, -1.3, 0, 2.08, 0.9, 1.6); gg.color('#ffffff'); gg.cube(0, -0.45, 0, 2.3, 0.3, 2.3); gg.color('#888'); gg.beam([0, 0, 0], [0, -0.5, 0], 0.15);
    const gm = new THREE.InstancedMesh(gg.build(), G.Materials.flat, N);
    const cols = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#9b5de5'];
    for (let k = 0; k < N; k++) gm.setColorAt(k, new THREE.Color(cols[k % cols.length]));
    gm.frustumCulled = false; scene.add(gm);
    const mm = new THREE.Matrix4();
    L.anim.push((dt) => {
      const a0 = G.time * 0.06; wheel.rotation.x = a0;
      const night = G.Sky.lights;
      bulbMat.color.setRGB(1, 0.75, 0.45).multiplyScalar(0.3 + night * (5 + Math.sin(G.realTime * 3) * 1.5));
      for (let k = 0; k < N; k++) { const a = a0 + (k / N) * TAU; mm.makeTranslation(cx, hubY + Math.cos(a) * R, cz + Math.sin(a) * R); gm.setMatrixAt(k, mm); }
      gm.instanceMatrix.needsUpdate = true;
    });
    bulbMat.color.setRGB(2, 1.5, 1);
  }

  function lighthouse(scene) {
    const I = C.ISLAND, fb = new G.Geo({}), x = I.x, z = I.z;
    const bands = 7, H = 30;
    for (let k = 0; k < bands; k++) {
      const y0 = C.CURB + (k / bands) * H, y1 = C.CURB + ((k + 1) / bands) * H;
      const r0 = M.lerp(5, 3.2, k / bands), r1 = M.lerp(5, 3.2, (k + 1) / bands);
      fb.color(k % 2 ? '#c0283a' : '#f4f2ee'); fb.cyl(x, y0, z, r0, y1 - y0, 20, true, r1);
    }
    fb.color('#2a2d33'); fb.cyl(x, H + 0.15, z, 4.4, 0.5, 20, true);
    fb.color('#2a2d33'); fb.cyl(x, H + 3.9, z, 2.9, 0.4, 16, true); fb.cone(x, H + 4.3, z, 2.9, 2.6, 16);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; fb.beam([x + Math.cos(a) * 4.2, H + 0.6, z + Math.sin(a) * 4.2], [x + Math.cos(a) * 4.2, H + 1.7, z + Math.sin(a) * 4.2], 0.1); }
    // keeper's cottage
    fb.color('#e9e4d8'); fb.cube(x + 12, C.CURB + 2.2, z + 6, 9, 4.4, 7); fb.color('#7a2a2a'); fb.prism(x + 12, z + 6, 6.3, 4, C.CURB + 4.4, C.CURB + 7, Math.PI / 4, { taper: 0.1 });
    const m = new THREE.Mesh(fb.build(), G.Materials.flat); m.castShadow = true; m.receiveShadow = true; scene.add(m);
    G.World.add({ kind: 'cyl', cx: x, cz: z, r: 5, y0: 0, y1: H + 6, surf: 'concrete' });
    G.World.add({ kind: 'box', cx: x + 12, cz: z + 6, hx: 4.5, hz: 3.5, y0: 0, y1: 7, surf: 'roof' });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16), G.Materials.lampCool); lamp.position.set(x, H + 2.3, z); scene.add(lamp);
    // rotating beams
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uI: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform float uI; varying vec2 vU; void main(){ float a = (1.0 - vU.y); a = pow(a, 1.6) * (0.6 + 0.4 * sin(vU.x * 6.2831)) ; gl_FragColor = vec4(vec3(1.0, 0.95, 0.8) * a * uI, 1.0); }',
    });
    const cone = new THREE.ConeGeometry(9, 260, 24, 1, true); cone.translate(0, -130, 0); cone.rotateZ(Math.PI / 2);
    const beams = new THREE.Group(); beams.position.set(x, H + 2.3, z);
    for (const s of [0, Math.PI]) { const b = new THREE.Mesh(cone, beamMat); b.rotation.y = s; b.frustumCulled = false; beams.add(b); }
    scene.add(beams);
    L.anim.push(() => { beams.rotation.y = G.time * 0.9; beamMat.uniforms.uI.value = 0.02 + G.Sky.lights * 0.22; });
  }

  function hillSign(scene) {
    const text = 'LAKESIDE', cw = 220, chh = 40;
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = chh;
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = '700 38px "Chakra Petch", Arial Black, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.fillText(text, cw / 2, chh / 2 + 2);
    const data = g.getImageData(0, 0, cw, chh).data;
    const px = 0.5, fb = new G.Geo({});
    const baseX = C.WALL_W - 250, baseZ = -40;
    let maxH = 0; for (let k = -60; k <= 60; k += 10) maxH = Math.max(maxH, G.Ground.terrainH(baseX, baseZ + k));
    const y0 = maxH + 2;
    fb.color('#f6f6f2');
    for (let row = 0; row < chh; row++) {
      let run = -1;
      for (let col = 0; col <= cw; col++) {
        const on = col < cw && data[(row * cw + col) * 4 + 3] > 120;
        if (on && run < 0) run = col;
        if (!on && run >= 0) {
          const z0 = baseZ + (run - cw / 2) * px, z1 = baseZ + (col - cw / 2) * px, y = y0 + (chh - row) * px;
          fb.cube(baseX, y, (z0 + z1) / 2, 0.8, px, z1 - z0);
          run = -1;
        }
      }
    }
    fb.color('#5a5a5a');
    for (let k = -50; k <= 50; k += 6) { const h = G.Ground.terrainH(baseX + 1, baseZ + k); fb.beam([baseX + 1, h - 1, baseZ + k], [baseX + 1, y0 + 4, baseZ + k], 0.3); }
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new THREE.Color(1, 0.97, 0.9), emissiveIntensity: 0 });
    const m = new THREE.Mesh(fb.build(), mat); m.castShadow = false; scene.add(m);
    L.anim.push(() => { mat.emissiveIntensity = G.Sky.lights * 0.9; });
  }

  function radioMast(scene) {
    const x = C.ENDLESS ? C.SHORE_X + 320 : C.WALL_W + 60, z = C.ENDLESS ? -1020 : C.WALL_N - 420, h0 = G.Ground.terrainH(x, z) - 1, H = 120, fb = new G.Geo({});
    const legs = [0, 1, 2].map(k => { const a = (k / 3) * TAU; return [Math.cos(a), Math.sin(a)]; });
    const rAt = y => M.lerp(7, 1.2, (y - h0) / H);
    fb.color('#d64a3a');
    for (let y = h0; y < h0 + H; y += 10) {
      const y1 = Math.min(h0 + H, y + 10), r0 = rAt(y), r1 = rAt(y1);
      fb.color(Math.floor((y - h0) / 20) % 2 ? '#e8e8e8' : '#d64a3a');
      for (let k = 0; k < 3; k++) {
        const [ax, az] = legs[k], [bx, bz] = legs[(k + 1) % 3];
        fb.beam([x + ax * r0, y, z + az * r0], [x + ax * r1, y1, z + az * r1], 0.45);
        fb.beam([x + ax * r0, y, z + az * r0], [x + bx * r1, y1, z + bz * r1], 0.2);
      }
    }
    fb.color('#cccccc'); fb.beam([x, h0 + H, z], [x, h0 + H + 22, z], 0.4);
    scene.add(new THREE.Mesh(fb.build(), G.Materials.flatMetal));
    G.CityBlocks.beacons.push([x, h0 + H + 22.5, z], [x, h0 + H * 0.66, z + 0.1], [x, h0 + H * 0.33, z + 0.1]);
  }

  function cranes(scene) {
    const fb = new G.Geo({});
    const list = [[C.PROM_X0 + 17, 205, '#e0b020'], [C.PROM_X0 + 17, 245, '#d0402a']];
    for (const [x, z, c] of list) {
      fb.color(c);
      for (const lx of [-9, 9]) for (const lz of [-6, 6]) fb.beam([x + lx, C.CURB, z + lz], [x + lx, 34, z + lz], 1.1);
      for (const lz of [-6, 6]) { fb.beam([x - 9, 34, z + lz], [x + 9, 34, z + lz], 1.2); fb.beam([x - 9, 12, z + lz], [x + 9, 12, z + lz], 0.8); }
      for (const lx of [-9, 9]) fb.beam([x + lx, 34, z - 6], [x + lx, 34, z + 6], 1.2);
      // boom over the water + backstay
      for (const lz of [-2, 2]) { fb.beam([x - 26, 38, z + lz], [x + 62, 38, z + lz], 1.1); fb.beam([x - 4, 50, z + lz * 0.5], [x + 60, 38.6, z + lz], 0.35); fb.beam([x - 4, 50, z + lz * 0.5], [x - 24, 38.6, z + lz], 0.35); }
      fb.beam([x - 4, 34, z], [x - 4, 50, z], 1.0);
      fb.color('#2a2d33'); fb.cube(x + 20, 36, z, 4, 3, 4); fb.cube(x - 22, 36, z, 6, 5, 5);
      fb.color('#444'); fb.beam([x + 20, 34.5, z], [x + 20, 20, z], 0.08); fb.color('#2a4a6a'); fb.cube(x + 20, 19, z, 12.2, 2.6, 2.5);
      for (const lx of [-9, 9]) for (const lz of [-6, 6]) G.World.add({ kind: 'box', cx: x + lx, cz: z + lz, hx: 0.7, hz: 0.7, y0: 0, y1: 34, surf: 'metal' });
      G.CityBlocks.beacons.push([x + 62, 39.2, z], [x - 4, 50.6, z]);
    }
    const m = new THREE.Mesh(fb.build(), G.Materials.flatMetal); m.castShadow = true; scene.add(m);
  }

  function marina(scene) {
    const Mr = C.MARINA;
    const hull = new G.Geo({});
    // simple lofted hull: pointed bow, flat transom
    const st = [[-4, 1.1], [-2, 1.3], [0, 1.35], [2, 1.15], [3.4, 0.6], [4.2, 0.05]];
    for (let k = 0; k < st.length - 1; k++) {
      const [z0, w0] = st[k], [z1, w1] = st[k + 1];
      for (const s of [-1, 1]) {
        hull.color('#f2f2f0'); hull.quad([s * w0, 0.9, z0], [s * w1, 0.9, z1], [s * w1 * 0.6, -0.4, z1], [s * w0 * 0.6, -0.4, z0], [s, -0.2, 0]);
        hull.color('#1b3a5a'); hull.quad([s * w0 * 0.6, -0.4, z0], [s * w1 * 0.6, -0.4, z1], [0, -0.7, z1], [0, -0.7, z0], [s * 0.4, -1, 0]);
      }
      hull.color('#d8c8a8'); hull.quad([-w0, 0.9, z0], [w0, 0.9, z0], [w1, 0.9, z1], [-w1, 0.9, z1], [0, 1, 0]);
    }
    hull.color('#f2f2f0'); hull.quad([-1.1, 0.9, -4], [1.1, 0.9, -4], [0.66, -0.4, -4], [-0.66, -0.4, -4], [0, 0, -1]);
    hull.color('#ffffff'); hull.cube(0, 1.5, -0.8, 1.8, 1.2, 2.6); hull.color('#1a2430'); hull.cube(0, 1.6, 0.52, 1.6, 0.5, 0.1);
    const sail = new G.Geo({}); sail.color('#e8e8e8'); sail.beam([0, 0.9, 0.8], [0, 12, 0.8], 0.14); sail.beam([0, 2.2, 0.8], [0, 2.2, -3.6], 0.1);
    sail.color('#f8f6f0'); sail.tri([0, 2.3, 0.7], [0, 11.6, 0.75], [0, 2.3, -3.5], [1, 0, 0]); sail.tri([0, 2.3, 0.7], [0, 2.3, -3.5], [0, 11.6, 0.75], [-1, 0, 0]);
    const n = 12, hm = new THREE.InstancedMesh(hull.build(), G.Materials.flat, n), sm = new THREE.InstancedMesh(sail.build(), G.Materials.flat, n);
    const spots = [], rng = new G.RNG(99);
    for (let i = 0; i < n; i++) spots.push({ x: Mr.x0 + 12 + (i % 3) * 16 + rng.range(-1, 1), z: Mr.z0 + 8 + Math.floor(i / 3) * 12 + (i % 2) * 4, rot: Math.PI / 2 + rng.range(-0.1, 0.1), ph: rng.range(0, 10), sail: rng.chance(0.55) });
    hm.frustumCulled = sm.frustumCulled = false; hm.castShadow = true; scene.add(hm); scene.add(sm);
    const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3(0, 0, 0), p = new THREE.Vector3();
    L.anim.push(() => {
      spots.forEach((s, i) => {
        const t = G.time + s.ph;
        e.set(Math.sin(t * 0.9) * 0.04, s.rot, Math.sin(t * 0.7) * 0.06); q.setFromEuler(e);
        p.set(s.x, C.WATER_Y + Math.sin(t * 1.1) * 0.12, s.z);
        mm.compose(p, q, sc); hm.setMatrixAt(i, mm);
        mm.compose(p, q, s.sail ? sc : zero); sm.setMatrixAt(i, mm);
      });
      hm.instanceMatrix.needsUpdate = true; sm.instanceMatrix.needsUpdate = true;
    });
  }

  function railings(scene) {
    const fb = new G.Geo({}); fb.color('#c9ced4');
    for (const r of G.Ground.railings) {
      const [x0, z0, x1, z1] = r, ya = (r[5] != null ? r[5] : r[4]), yb = (r[6] != null ? r[6] : r[4]);
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.5) continue;
      fb.beam([x0, ya + 1.05, z0], [x1, yb + 1.05, z1], 0.09);
      fb.beam([x0, ya + 0.55, z0], [x1, yb + 0.55, z1], 0.05);
      const n = Math.max(1, Math.round(len / 2.2));
      for (let k = 0; k <= n; k++) { const t = k / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = ya + (yb - ya) * t; fb.beam([x, y, z], [x, y + 1.1, z], 0.07); }
    }
    scene.add(new THREE.Mesh(fb.build(), G.Materials.flatMetal));
  }

  L.build = function (scene) {
    if (!C.LAND) { bridgeStructure(scene); ferrisWheel(scene); lighthouse(scene); cranes(scene); marina(scene); railings(scene); }
    if (!C.ENDLESS) { hillSign(scene); radioMast(scene); }
  };
  L.tick = function (dt) { for (const f of L.anim) f(dt); };
  return L;
})();
