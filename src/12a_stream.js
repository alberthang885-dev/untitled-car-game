// ---------------------------------------------------------------------------
// STREAM — the endless city. Beyond the hand-built core, blocks are generated
// on demand around the player (west, north and south; the lake and hills stay
// to the east) and dropped again far behind. Each streamed block builds its own
// roads, sidewalks, buildings (rooftop blocks, stunt parks and humps included),
// trees, collision solids, road-graph nodes/edges and a pedestrian loop, using
// the same generators as the core city.
// ---------------------------------------------------------------------------
G.Stream = (() => {
  const S = { pieces: new Set(), blocks: new Map(), loadR: 680, unloadR: 880, edgeKeys: new Map(), knocked: new Map(), on: true, scene: null, cool: 0 };
  const C = G.City;
  const key = (i, j) => i + ',' + j;
  // core-city pieces already exist; streamed blocks only build what is missing
  const core = {
    block: (i, j) => i >= 0 && i < C.NX && j >= 0 && j < C.NZ,
    I: (i, j) => i >= 0 && i <= C.NX && j >= 0 && j <= C.NZ,
    X: (i, j) => i >= 0 && i < C.NX && j >= 0 && j <= C.NZ,
    Z: (i, j) => i >= 0 && i <= C.NX && j >= 0 && j < C.NZ,
  };
  // any block clear of the lake (the city wraps around it) and not part of the core
  const clear = new Map();
  S.allowed = (bi, bj) => {
    if (core.block(bi, bj)) return false;
    const k = key(bi, bj); if (clear.has(k)) return clear.get(k);
    let ok = true;
    if (!C.LAND && bi >= C.NX - 1) for (const fx of [-0.15, 0.5, 1.15]) for (const fz of [-0.15, 0.5, 1.15]) {
      const x = C.rx(bi) + fx * C.BX, z = C.rz(bj) + fz * C.BZ;
      if (x > C.XMAX - 5 && Math.abs(z) <= C.WALL_S + 20) ok = false;             // promenade beside the core
      if (x > C.SHORE_X - 40 && G.Ground.lakeSD(x, z) < 30) ok = false;           // the lake
    }
    clear.set(k, ok); return ok;
  };

  let beaconGeo, trunkGeo, canopyGeo, trunkMat, canopyMat, rampMat, pondMat;
  S.init = function (scene) {
    if (G.events) G.events.on('propHit', e => { const p = e && e.prop; if (!p || !p.stream) return; for (const b of S.blocks.values()) { const ix = b.allProps ? b.allProps.indexOf(p) : -1; if (ix >= 0) { const k = key(b.bi, b.bj); let st = S.knocked.get(k); if (!st) S.knocked.set(k, st = new Set()); st.add(ix); return; } } });
    S.scene = scene; beaconGeo = new THREE.SphereGeometry(0.45, 6, 4);
    trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 2.6, 6).translate(0, 1.3, 0);
    canopyGeo = new THREE.IcosahedronGeometry(1.7, 0).translate(0, 3.4, 0);
    trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.9, flatShading: true });
    canopyMat = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.85, flatShading: true });
    rampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
    pondMat = new THREE.MeshStandardMaterial({ color: 0x2f6878, roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.85 });
  };

  function addSeg(t, i, j) {
    const k = t + key(i, j); if (S.edgeKeys.has(k)) return S.edgeKeys.get(k);   // already in the road graph (a reloaded block): reuse its edges
    const a = C.ensureNode(i, j), b = t === 'X' ? C.ensureNode(i + 1, j) : C.ensureNode(i, j + 1);
    const es = [C.addEdge(a, b), C.addEdge(b, a)]; S.edgeKeys.set(k, es); return es;
  }

  function trees(list, brk) {
    if (!list.length) return null;
    const g = new THREE.Group(), n = list.length;
    const tm = new THREE.InstancedMesh(trunkGeo, trunkMat, n), cm = new THREE.InstancedMesh(canopyGeo, canopyMat, n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    list.forEach((t, k) => { const solid = G.World.add({ kind: 'cyl', cx: t[0], cz: t[2], r: 0.35 * (t[3] || 1), y0: 0, y1: 6, surf: 'wood', noCamera: true }); v.set(t[0], t[1], t[2]); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k * 1.7); sc.setScalar(t[3] || 1); m.compose(v, q, sc); tm.setMatrixAt(k, m); cm.setMatrixAt(k, m);
      // breakable like the core city's trees: smash through at speed
      const o = { kind: 'tree', x: t[0], y: t[1], z: t[2], rot: 0, scale: t[3] || 1, r: 0.35 * (t[3] || 1) + 0.15, solid, ims: [tm, cm], idx: k, m: m.clone(), parts: [{ geo: trunkGeo, mat: trunkMat }, { geo: canopyGeo, mat: canopyMat }], tid: 'streamtree' };
      brk.push(o); G.Props.addBreak(o); });
    tm.castShadow = cm.castShadow = true; tm.userData.shared = cm.userData.shared = true;
    g.add(tm, cm); return g;
  }

  function generate(bi, bj) {
    const Gd = G.Ground, CB = G.CityBlocks, W = G.World;
    const b = { bi, bj, cx: C.rx(bi) + C.BX / 2, cz: C.rz(bj) + C.BZ / 2, kind: 'normal', district: C.outDistrict(bi, bj), stream: true, pieces: [], segs: [] };
    const rng = new G.RNG(C.seed + bi * 7331 + bj * 1931 + 99991);
    if (rng.chance(0.07)) b.pond = { hx: C.LXI - 12, hz: C.LZI - 9 };
    C.extra.set(key(bi, bj), b);
    Gd.capture = { gb: new G.Geo({ gr: true, uv: false }), fb: new G.Geo({ fac: true }) };
    const solids = [], add0 = W.add;
    W.add = s => { const r = add0.call(W, s); solids.push(r); return r; };
    const lists = ['signs', 'billboards', 'ramps', 'trees', 'props', 'beacons', 'crownLights', 'floods', 'parked', 'fountains'], lens = {};
    for (const k of lists) { if (!CB[k]) CB[k] = []; lens[k] = CB[k].length; }
    const pieces = [];
    try {
      // roads: each block builds its own west/north side; it also builds the far side when nobody else will (the lake)
      const gen = (i, j) => core.block(i, j) || S.allowed(i, j);
      const once = (k, coreHas, fn) => { if (coreHas || S.pieces.has(k)) return false; S.pieces.add(k); b.pieces.push(k); fn(); return true; };
      const I = (i, j) => once('I' + key(i, j), core.I(i, j), () => Gd.inter(i, j));
      const RX = (i, j) => { if (once('X' + key(i, j), core.X(i, j), () => Gd.roadX(i, j))) pieces.push(['X', i, j]); };
      const RZ = (i, j) => { if (once('Z' + key(i, j), core.Z(i, j), () => Gd.roadZ(i, j))) pieces.push(['Z', i, j]); };
      I(bi, bj); RX(bi, bj); RZ(bi, bj);
      if (!gen(bi + 1, bj)) { RZ(bi + 1, bj); I(bi + 1, bj); I(bi + 1, bj + 1); }
      if (!gen(bi, bj + 1)) { RX(bi, bj + 1); I(bi, bj + 1); I(bi + 1, bj + 1); }
      Gd.blockGround(b);
      CB.fillBlock(b, rng);
      for (const [t, i, j] of pieces) if (rng.chance(t === 'X' ? 0.5 : 0.35)) CB.humpSeg(i, j, t === 'X', rng);
      const cap = Gd.capture; Gd.capture = null;
      const grp = new THREE.Group();
      if (!cap.gb.empty) { const m = new THREE.Mesh(cap.gb.build(), G.Materials.ground); m.receiveShadow = true; grp.add(m); }
      if (!cap.fb.empty) { const m = new THREE.Mesh(cap.fb.build(), G.Materials.facade); m.castShadow = true; m.receiveShadow = true; grp.add(m); }
      const got = {}; for (const k of lists) got[k] = CB[k].splice(lens[k]);
      if (got.signs.length) grp.add(CB.signMesh(got.signs));
      if (got.billboards.length) grp.add(CB.billboardMesh(got.billboards));
      if (got.ramps.length) grp.add(CB.rampMesh(got.ramps, rampMat));
      b.brk = []; const tr = trees(got.trees, b.brk); if (tr) grp.add(tr);   // (trees get collision cylinders here, so this must run inside the solid capture)
      if (got.beacons.length) { const bm = new THREE.InstancedMesh(beaconGeo, G.Materials.redBeacon, got.beacons.length), mm = new THREE.Matrix4(); got.beacons.forEach((p, i) => { mm.makeTranslation(p[0], p[1], p[2]); bm.setMatrixAt(i, mm); }); bm.userData.shared = true; grp.add(bm); }
      if (b.pond) { const w = new THREE.Mesh(new THREE.PlaneGeometry(b.pond.hx * 2, b.pond.hz * 2).rotateX(-Math.PI / 2), pondMat); w.position.set(b.cx, -0.45, b.cz); w.receiveShadow = true; grp.add(w); }
      S.scene.add(grp);
      const edges = []; for (const [t, i, j] of pieces) { edges.push(...addSeg(t, i, j)); b.segs.push(t + key(i, j)); }
      G.Props.streamBlock(b, got.props, edges);
      if (b.sp) { b.allProps = b.sp.props; const kn = S.knocked.get(key(bi, bj)); if (kn) b.sp.props = b.allProps.filter((p, ix) => !kn.has(ix)); }   // props knocked on an earlier visit stay gone (generation is deterministic, so the index identifies the prop)
      if (G.Peds.blocks) G.Peds.blocks.push(b);
      b.grp = grp;
    } finally { W.add = add0; Gd.capture = null; }
    b.solids = solids; for (const o of b.brk || []) o.solids = solids;
    S.blocks.set(key(bi, bj), b);
    return b;
  }

  function unload(b) {
    G.Props.streamDrop(b); if (b.brk) G.Props.dropBreaks(b.brk);
    S.scene.remove(b.grp);
    b.grp.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
    G.World.removeMany(b.solids);
    C.extra.delete(key(b.bi, b.bj)); S.blocks.delete(key(b.bi, b.bj));
    for (const k of b.pieces) S.pieces.delete(k);
    // prune this block's road-graph edges/nodes (a reload rebuilds them with fresh ids)
    const dead = []; for (const k of b.segs) { const es = S.edgeKeys.get(k); if (es) { dead.push(...es); S.edgeKeys.delete(k); } }
    if (dead.length) { const set = C.removeEdges(dead); if (G.Traffic && G.Traffic.dropEdges) G.Traffic.dropEdges(set); }
    const pb = G.Peds.blocks, i = pb ? pb.indexOf(b) : -1; if (i >= 0) pb.splice(i, 1);
  }

  // one block per call at most (nearest first) so streaming never hitches badly
  S.update = function (fx, fz) {
    if (!S.on || !S.scene) return;
    for (const b of [...S.blocks.values()]) if (Math.hypot(b.cx - fx, b.cz - fz) > S.unloadR) unload(b);
    // blocks past the haze are fully fogged anyway: don't draw them at all
    const cam = G.CameraRig && G.CameraRig.cam, far = (G.Sky && G.Sky.fog && G.Sky.fog.far || 700) + 90;
    if (cam) for (const b of S.blocks.values()) if (b.grp) b.grp.visible = Math.hypot(b.cx - cam.position.x, b.cz - cam.position.z) < far;
    // same for the core city's static pieces (building/ground chunks, prop and tree tiles), checked a few times a second
    if (cam && (S.coreT = (S.coreT || 0) - 1) <= 0) {
      S.coreT = 8;
      if (!S.coreList) { S.coreList = []; for (const o of S.scene.children) { if (!o.isMesh || o.frustumCulled === false || o.position.lengthSq() > 0) continue; if (!(o.userData.cullTile || o.material === G.Materials.facade || o.material === G.Materials.ground)) continue; const bs = o.isInstancedMesh ? (o.boundingSphere || (o.computeBoundingSphere(), o.boundingSphere)) : (o.geometry.boundingSphere || (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere)); if (bs && bs.radius < 400) S.coreList.push([o, bs]); } }
      for (const [o, bs] of S.coreList) o.visible = Math.hypot(bs.center.x - cam.position.x, bs.center.z - cam.position.z) - bs.radius < far;
    }
    G.Props.streamTick(S.blocks.values(), fx, fz);
    if (--S.cool > 0) return;
    const bi0 = Math.floor((fx - C.X0) / C.BX), bj0 = Math.floor((fz - C.Z0) / C.BZ);
    const rI = Math.ceil(S.loadR / C.BX) + 1, rJ = Math.ceil(S.loadR / C.BZ) + 1;
    let best = null, bd = 1e18;
    for (let bi = bi0 - rI; bi <= bi0 + rI; bi++) for (let bj = bj0 - rJ; bj <= bj0 + rJ; bj++) {
      if (!S.allowed(bi, bj) || S.blocks.has(key(bi, bj))) continue;
      const d = Math.hypot(C.rx(bi) + C.BX / 2 - fx, C.rz(bj) + C.BZ / 2 - fz);
      if (d < S.loadR && d < bd) { bd = d; best = [bi, bj]; }
    }
    if (best) { generate(best[0], best[1]); S.cool = 2; }
  };
  // fill everything in range at once (boot / teleports)
  S.fill = function (fx, fz) { for (let k = 0; k < 200; k++) { const n = S.blocks.size; S.cool = 0; S.update(fx, fz); if (S.blocks.size === n) break; } };
  return S;
})();
