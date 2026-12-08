// ---------------------------------------------------------------------------
// TRAFFIC — lane-following AI on the city lane graph with traffic lights,
// car-following, lane changes around wrecks, U-turns around Beacon Island,
// parked cars, pooled spawning around the player, and rigid-body-lite
// collisions (player impacts send cars spinning, pile-ups chain).
// Rendering is fully instanced: ~6 draw calls per model + 1 for all wheels.
// ---------------------------------------------------------------------------
G.Traffic = (() => {
  const T = { cars: [], models: [], maxMoving: 115, near: 0, wrecks: 0, cidSeq: 0, claims: true };
  const C = G.City;
  const MODEL_IDS = T.MODEL_IDS = [['t_sedan', 28], ['t_hatch', 18], ['t_compact', 12], ['t_suv', 16], ['t_taxi', 10], ['t_van', 8], ['t_pickup', 8], ['t_police', 5], ['t_truck', 4], ['t_bus', 3]];
  const Mm = new THREE.Matrix4(), Mw = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const tp = { x: 0, z: 0, dx: 0, dz: 0 }, tq = { x: 0, z: 0, dx: 0, dz: 0 };

  T.init = function (scene) {
    T.scene = scene;
    const cap = T.maxMoving + G.CityBlocks.parked.length + 4;
    T.cap = cap;
    const paintMat = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.32, envMapIntensity: 1.2 });
    const detailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const [id, w] of MODEL_IDS) {
      const def = G.Vehicles.get(id); const bk = G.VehicleFactory.bake(def);
      const mk = (geo, mat, shadow) => { if (!geo) return null; const im = new THREE.InstancedMesh(geo, mat, cap); im.count = 0; im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = shadow; scene.add(im); return im; };
      const model = {
        id, def, w, bake: bk, k: 0,
        paint: mk(bk.paint, paintMat, true), glass: mk(bk.glass, G.Materials.glass, false), detail: mk(bk.detail, detailMat, true),
        head: mk(bk.head, G.Materials.headlight, false), tail: mk(bk.tail, tailMat, false),
        hw: def.body.W / 2, hl: def.body.L / 2, mass: def.stats.mass,
      };
      if (model.tail) model.tail.setColorAt(0, new THREE.Color(1, 0.05, 0.03));
      if (model.paint) model.paint.setColorAt(0, new THREE.Color(1, 1, 1));
      T.models.push(model);
    }
    T.wheels = new THREE.InstancedMesh(G.VehicleFactory.genericWheel(), G.Materials.rubber, cap * 4);
    T.wheels.frustumCulled = false; T.wheels.castShadow = true; T.wheels.count = 0;
    scene.add(T.wheels);
    // parked cars
    const rng = new G.RNG(1234);
    for (const p of G.CityBlocks.parked) {
      const m = pickModel(rng, true);
      const car = makeCar(m, rng);
      car.state = 'parked'; car.x = p.x; car.z = p.z; car.heading = p.heading; car.y = C.CURB; car.speed = 0;
      T.cars.push(car);
    }
  };

  function pickModel(rng, smallOnly) {
    let tot = 0; for (const m of T.models) if (!smallOnly || m.hl < 3) tot += m.w;
    let r = rng.next() * tot;
    for (const m of T.models) { if (smallOnly && m.hl >= 3) continue; if ((r -= m.w) <= 0) return m; }
    return T.models[0];
  }
  function makeCar(model, rng) {
    let used = 0; for (const c of T.cars) if (!c.dead) used++;
    if (used >= T.cap) return null;
    const cols = model.def.colors || ['#888'];
    const col = new THREE.Color(rng.pick(cols));
    return { model, color: col, x: 0, z: 0, y: 0, heading: 0, pitch: 0, roll: 0, speed: 0, maxSpeed: (model.def.stats.topSpeed * rng.range(0.32, 0.42) + 6) * 0.85,
      state: 'drive', edge: null, lane: 0, s: 0, turn: null, laneOff: 0, laneFrom: 0, laneT: 1, vx: 0, vz: 0, yawRate: 0, spin: 0, brake: 0, timer: 0, blockedT: 0, nearT: 0, hw: model.hw, hl: model.hl, mass: model.mass, honkT: 0, steer: 0, cid: ++T.cidSeq, claim: false, claimT: 0, claimAge: 0, waitT: 0, nextLane: 0 };
  }
  function freeCar(car) {
    car.dead = true;
    if (car.visual) { T.scene.remove(car.visual.root); car.visual.root.traverse(o => { if (o.isMesh && o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); }); car.visual = null; T.wrecks--; }
  }
  T.freeCar = freeCar;
  // a smashed traffic car swaps from instancing to its own deformable mesh
  function makeWreck(car) {
    if (car.visual) return true;
    if (T.wrecks >= 12) return false;
    const def = car.model.def;
    const v = G.VehicleFactory.build(def, { paint: '#' + car.color.getHexString(), livery: 'none' }, { detail: 0, interior: false });
    v.root.remove(v.blob);
    T.scene.add(v.root);
    car.visual = v; car.dmg = new G.Damage.Model(v, null, { traffic: true }); car.dmg._vel = new THREE.Vector3(); car.dmg.police = def.id === 't_police';
    T.wrecks++;
    syncWreck(car, 0);
    return true;
  }
  function syncWreck(car, dt) {
    const v = car.visual;
    v.root.position.set(car.x, car.y, car.z); v.root.rotation.set(-car.pitch, car.heading, car.roll || 0, 'YXZ');
    v.wheels.forEach((w, i) => { if (!car.dmg.missing[i]) { w.spin.rotation.x = car.spin; w.pivot.rotation.z = car.dmg.bent[i]; } });
    v.root.updateMatrixWorld(true);
    car.dmg._vel.set(car.vx || 0, 0, car.vz || 0);
    if (dt > 0) car.dmg.update(dt);
  }
  T.damageCar = function (car, wp, wn, energy) {
    if (!makeWreck(car)) return;
    syncWreck(car, 0);
    car.dmg.hit(wp, wn, energy);
  };
  T.obb = (a, b) => obb(a, b);
  G.events.on('explosion', e => {
    for (const c of T.cars) {
      if (c.dead) continue;
      const dx = c.x - e.x, dz = c.z - e.z, d = Math.hypot(dx, dz) + 0.01;
      if (d > 12 * e.power) continue;
      const f = (1 - d / (12 * e.power)) * 16 * e.power;
      const [vx, vz] = velOf(c);
      toDyn(c, vx + dx / d * f, vz + dz / d * f); c.yawRate += (Math.random() - 0.5) * f * 0.3;
      T.damageCar(c, new THREE.Vector3(c.x - dx / d, c.y + 0.6, c.z - dz / d), new THREE.Vector3(dx / d, 0.2, dz / d).normalize(), f * 2.2);
      if (f > 10 && c.dmg && Math.random() < 0.6) { c.dmg.burning = true; c.dmg.burnT = 3 + Math.random() * 4; }
    }
  });

  function chooseNext(e, rng) {
    const opts = e.b.out.filter(f => f.b !== e.a || e.b.island);
    if (!opts.length) return e.b.out[0];
    const w = opts.map(f => { const cr = e.ux * f.uz - e.uz * f.ux; return Math.abs(cr) < 0.5 ? 0.55 : 0.225; });
    let t = w.reduce((a, b) => a + b, 0), r = rng.next() * t;
    for (let i = 0; i < opts.length; i++) if ((r -= w[i]) <= 0) return opts[i];
    return opts[0];
  }
  function laneFor(e, f, cur) { const cr = e.ux * f.uz - e.uz * f.ux; return cr > 0.5 ? 1 : cr < -0.5 ? 0 : (cur != null ? cur : Math.random() < 0.5 ? 0 : 1); }
  // if the planned turn needs the other lane and we can't get over in time, pick a turn that fits our lane instead
  function replan(car) {
    const e = car.edge, opts = e.b.out.filter(f => (f.b !== e.a || e.b.island) && laneFor(e, f, car.lane) === car.lane);
    if (!opts.length) return;
    car.next = chooseNext({ ux: e.ux, uz: e.uz, a: null, b: { out: opts } }, G.rand); car.nextLane = car.lane;
  }
  // is the target lane free beside/around us? (cars, wrecks, player)
  function laneClear(car, lane) {
    const e = car.edge, off = C.LANES[lane];
    for (const o of nearby(car.x, car.z, 16)) {
      if (o === car || o.dead || o.state === 'parked') continue;
      const lat = (o.x - e.x0) * e.rx + (o.z - e.z0) * e.rz;
      if (Math.abs(lat - off) > (o.hw || 1) + car.hw + 0.5) continue;
      const along = (o.x - car.x) * e.ux + (o.z - car.z) * e.uz, rel = Math.abs(car.speed - (o.speed || 0));
      if (Math.abs(along) < (o.hl || 1) + car.hl + 3 + rel * 1.3 + (along < 0 ? (o.speed || 0) * 0.4 : 0)) return false;
    }
    return true;
  }
  // turn-path conflict test between movements through one intersection (cached sample points)
  const pathCache = new Map();
  function movePts(e, li, f, lo) {
    const k = e.id + '|' + li + '|' + f.id + '|' + lo; let r = pathCache.get(k); if (r) return r;
    const path = C.turnPath(e, li, f, lo), pts = [], n = Math.max(2, Math.ceil(path.L / 1.5)), q = { x: 0, z: 0, dx: 0, dz: 0 };
    for (let i = 0; i <= n; i++) { C.pathPoint(path, path.L * i / n, q); pts.push(q.x, q.z); }
    pathCache.set(k, r = { pts, path }); return r;
  }
  function conflicts(a, b) {
    const A = a.pts, B = b.pts;
    for (let i = 0; i < A.length; i += 2) for (let j = 0; j < B.length; j += 2) { const dx = A[i] - B[j], dz = A[i + 1] - B[j + 1]; if (dx * dx + dz * dz < 9.6) return true; }
    return false;
  }
  T.dbg = { movePts, conflicts };
  // streamed edges were pruned: free cars that still reference them, forget their cached turn paths and near-edge lists
  T.dropEdges = function (dead) {
    for (const c of T.cars) if (!c.dead && ((c.edge && dead.has(c.edge)) || (c.next && dead.has(c.next)) || (c.turn && c.turn.f && dead.has(c.turn.f)))) freeCar(c);
    for (const k of [...pathCache.keys()]) { const id = +k.split('|')[0]; if ([...dead].some(e => e.id === id)) pathCache.delete(k); }
    nearE = nearE.filter(e => !dead.has(e));
  };
  // true if the box ahead is free for us to commit to; claims it as a side effect (a committed car always wins)
  function intersectionFree(car) {
    const e = car.edge, f = car.next; if (!T.claims || car.waitT > 6 || !f || e.b.island || e.b.degree <= 2) return true;
    const mine = movePts(e, car.lane, f, car.nextLane);
    const ex = e.x0 + e.ux * e.L, ez = e.z0 + e.uz * e.L;
    for (const o of nearby(ex, ez, 20)) {
      if (o === car || o.dead || !o.edge || o.edge.b !== e.b || o.state !== 'drive' || !(o.turn || o.claim)) continue;
      if (o.edge === e && o.lane === car.lane) continue; // same lane: follower logic
      const theirs = o.turn ? movePts(o.edge, o.turn.fromLane, o.turn.f, o.turn.lane) : movePts(o.edge, o.lane, o.next, o.nextLane);
      if (!conflicts(mine, theirs)) continue;
      car.why = o.cid + (o.turn ? 't' : 'c'); return false;
    }
    if (car.waitT < 8) { const p = mine.pts, qx = p[p.length - 2], qz = p[p.length - 1]; for (const o of nearby(qx, qz, 9)) { if (o === car || o.dead || o.state === 'parked' || o.isPlayer || (o.speed || 0) > 2.5 || (o.edge === e && !o.turn)) continue; if (Math.hypot(o.x - qx, o.z - qz) < 5 + (o.hl || 1)) { car.why = o.cid + 'x'; return false; } } }
    car.claim = true; car.claimAge = 0; return true;
  }

  function placeOnEdge(car, e, s, lane) {
    car.edge = e; car.s = s; car.lane = lane; car.laneOff = C.LANES[lane]; car.laneT = 1; car.turn = null;
    car.next = chooseNext(e, G.rand); car.nextLane = laneFor(e, car.next, lane); car.claim = false; car.claimT = 0; car.laneFrom = car.laneOff;
    C.lanePoint(e, s, lane, tp); car.x = tp.x; car.z = tp.z; car.heading = Math.atan2(e.ux, e.uz);
    car.y = G.World.groundHeight(car.x, car.z, 30, 60);
  }

  let nearE = [], nearT = -9, nearX = 0, nearZ = 0;
  T.nearEdges = function (fx, fz) {
    if (G.realTime - nearT > 4 || Math.hypot(fx - nearX, fz - nearZ) > 60 || !nearE.length) { // full C.edges scan: rare, edges only grow when streaming
      nearT = G.realTime; nearX = fx; nearZ = fz;
      nearE = C.edges.filter(e => Math.abs(e.x0 + e.ux * e.L / 2 - fx) < 320 && Math.abs(e.z0 + e.uz * e.L / 2 - fz) < 320);
    }
    return nearE.length ? nearE : C.edges;
  };
  T.spawnAround = function (fx, fz, initial) {
    const target = T.target || 96; // fixed for everyone: traffic density is not a setting (it changed how hard the game is)
    let moving = 0; for (const c of T.cars) if (c.state !== 'parked' && !c.dead) moving++;
    let tries = initial ? 400 : 6;
    const cam = G.CameraRig && G.CameraRig.cam;
    while (moving < Math.min(target, T.maxMoving) && tries-- > 0) {
      const pool = T.nearEdges(fx, fz), e = pool[Math.floor(G.rand.next() * pool.length)];
      if (e.L < 12) continue;
      const s = G.rand.range(4, e.L - 6), lane = G.rand.next() < 0.5 ? 0 : 1;
      C.lanePoint(e, s, lane, tp);
      const d = Math.hypot(tp.x - fx, tp.z - fz);
      if (d > 230 || d < (initial ? 20 : 70)) continue;
      if (!initial && cam && G.CameraRig.inView(tp.x, 2, tp.z)) continue;
      let clash = false; for (const c of T.cars) if (!c.dead && Math.abs(c.x - tp.x) < 12 && Math.abs(c.z - tp.z) < 12) { clash = true; break; }
      if (clash) continue;
      const car = makeCar(pickModel(G.rand), G.rand); if (!car) break;
      placeOnEdge(car, e, s, lane); car.speed = car.maxSpeed * 0.7;
      T.cars.push(car); moving++;
    }
  };

  // ---- per-frame AI
  const others = [];
  const GC = 16, grid = new Map(), near = [];
  const gkey = (x, z) => (Math.floor(x / GC) + 512) * 1024 + (Math.floor(z / GC) + 512);
  function buildGrid() {
    for (const a of grid.values()) a.length = 0;
    for (const o of others) { const k = gkey(o.x, o.z); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(o); }
  }
  function nearby(x, z, r) {
    near.length = 0;
    const x0 = Math.floor((x - r) / GC), x1 = Math.floor((x + r) / GC), z0 = Math.floor((z - r) / GC), z1 = Math.floor((z + r) / GC);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = grid.get((i + 512) * 1024 + (j + 512)); if (a) for (const o of a) near.push(o); }
    return near;
  }
  T.update = function (dt, player) {
    const px = player.pos.x, pz = player.pos.z;
    T.spawnTimer = (T.spawnTimer || 0) - dt;
    if (T.spawnTimer <= 0) { T.spawnTimer = 0.25; T.spawnAround(px, pz, false); }
    const time = G.time;
    // obstacle list (cars + player + crossing pedestrians)
    others.length = 0;
    for (const c of T.cars) if (!c.dead) others.push(c);
    const pl = T._pl || (T._pl = { isPlayer: true });
    pl.x = px; pl.z = pz; pl.hl = player.hl; pl.hw = player.hw; pl.speed = player.speed; pl.state = 'player'; pl.y = player.pos.y;
    others.push(pl);
    if (G.Peds) for (const o of G.Peds.roadObstacles()) others.push(o);
    buildGrid();

    for (const car of T.cars) {
      if (car.dead) continue;
      const dx = car.x - px, dz = car.z - pz, dist = Math.hypot(dx, dz);
      car.dist = dist;
      if (car.state === 'drive') { if (dist > 160) { car.lod = (car.lod || 0) + dt; if (car.lod >= 0.12) { drive(car, car.lod, time); car.lod = 0; } } else { if (car.lod) { drive(car, car.lod + dt, time); car.lod = 0; } else drive(car, dt, time); } }
      else if (car.state === 'dyn') dynamic(car, dt);
      else if (car.state === 'crashed') { car.timer += dt; if (car.timer > 5 && recover(car)) continue; car.brake = (Math.sin(G.realTime * 9) > 0) ? 1 : 0; if ((car.timer > 15 && !G.CameraRig.inView(car.x, 1, car.z)) || (car.timer > 25 && dist > 120)) freeCar(car); }
      if (car.state !== 'parked' && dist > 260 && !G.CameraRig.inView(car.x, 1, car.z)) freeCar(car);
      // near misses
      car.nearT -= dt;
      if (car.state === 'drive' && dist < 5.5 && player.speed > 20 && car.nearT <= 0 && !car.touched) {
        const rel = Math.hypot(player.vel.x - Math.sin(car.heading) * car.speed, player.vel.z - Math.cos(car.heading) * car.speed);
        if (rel > 14 && dist > car.hw + player.hw + 0.25) { car.nearT = 4; G.events.emit('nearMiss', { car, rel }); }
      }
    }
    // cleanup
    if (T.cars.some(c => c.dead)) T.cars = T.cars.filter(c => !c.dead);
    // chain collisions between dynamic cars and others
    for (const a of T.cars) {
      if (a.state !== 'dyn' || Math.hypot(a.vx, a.vz) < 3) continue;
      for (const b of T.cars) { if (b === a || b.dead) continue; if (Math.abs(a.x - b.x) > 9 || Math.abs(a.z - b.z) > 9) continue; carCar(a, b); }
    }
    render(dt);
  };

  // an only lightly bumped car shakes it off and rejoins the lane it is lying beside
  function recover(car) {
    const d = car.dmg; if (car.timer < 5 || (car.visual && (d.health < 0.45 || d.burning || d.wrecked || d.missing.some(m => m))) || Math.abs(car.roll || 0) > 0.35) return false;
    car._rt = (car._rt || 0) - 1; if (car._rt > 0) return false; car._rt = 30;
    let best = null, bd = 10;
    for (const e of T.nearEdges(car.x, car.z)) {
      if (e.b.island || e.bridge || Math.abs(e.ux * Math.sin(car.heading) + e.uz * Math.cos(car.heading)) < 0.6) continue;
      const along = (car.x - e.x0) * e.ux + (car.z - e.z0) * e.uz; if (along < 3 || along > e.L - 8) continue;
      const lat = (car.x - e.x0) * e.rx + (car.z - e.z0) * e.rz, fwd = e.ux * Math.sin(car.heading) + e.uz * Math.cos(car.heading);
      for (let l = 0; l < 2; l++) { const dd = Math.abs(lat - C.LANES[l]) + (fwd < 0 ? 99 : 0); if (dd < bd) { bd = dd; best = { e, l, along, lat }; } }
    }
    if (!best) return false;
    // tangled with another wreck: ease apart a little each try instead of both waiting on each other forever
    for (const o of T.cars) if (o !== car && !o.dead && o.state !== 'parked' && Math.abs(o.x - car.x) < 8 && Math.abs(o.z - car.z) < 8 && obb(car, o)) { const dx = car.x - o.x, dz = car.z - o.z, d = Math.hypot(dx, dz) || 1; car.x += dx / d * 0.6; car.z += dz / d * 0.6; car._rt = 0; return false; }
    const e = best.e;
    car.state = 'drive'; car.edge = e; car.s = best.along; car.lane = best.l; car.laneFrom = best.lat; car.laneOff = best.lat; car.laneT = 0; car.turn = null; car.speed = 0; car.vx = car.vz = car.yawRate = 0; car.brake = 0; car.blockedT = 0; car.claim = false; car.waitT = 0;
    car.next = chooseNext(e, G.rand); car.nextLane = laneFor(e, car.next, best.l); if (car.nextLane === best.l) car.laneT = 0;
    return true;
  }
  function signalStop(car) {
    const e = car.edge, toEnd = e.L - car.s;
    if (e.b.island || toEnd > 60) return 1e9;
    const st = C.signal(e.b, e.axis, G.time);
    if (st === 'G') return 1e9;
    if (st === 'Y' && (toEnd < 6 || car.speed * car.speed / (2 * 6) > toEnd)) return 1e9;
    return toEnd - 3.2 - car.hl;
  }

  function drive(car, dt, time) {
    let fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    if (car.turn) { C.pathPoint(car.turn.path, Math.min(car.turn.path.L, car.turn.s + 5), tq); const ax = tq.x - car.x, az = tq.z - car.z, al = Math.hypot(ax, az); if (al > 0.5) { fx = ax / al; fz = az / al; } } // in a turn the leader is along the curve, not straight ahead
    // leader gap
    let gap = 1e9, blockedByWreck = false, blockerPlayer = false, blocker = null;
    const look = 8 + car.speed * 2.2;
    for (const o of nearby(car.x, car.z, look + 6)) {
      if (o === car || o.dead) continue;
      if (car.turn && o.state === 'drive' && !o.turn && o.edge !== car.turn.f) continue; // queued cross traffic at other stop lines is not our leader
      const dx = o.x - car.x, dz = o.z - car.z;
      if (Math.abs(dx) > look + 6 || Math.abs(dz) > look + 6) continue;
      if (o.y != null && Math.abs((o.y || 0) - car.y) > 4) continue;
      const ahead = dx * fx + dz * fz; if (ahead <= 0 || ahead > look) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > (o.hw || 1) + car.hw + 0.35) continue;
      // ignore oncoming cars in their own lanes
      if (o.heading != null && o.state === 'drive' && Math.cos(o.heading - car.heading) < -0.3) continue;
      const g = ahead - car.hl - (o.hl || 0.5);
      if (g < gap) { gap = g; blockedByWreck = o.state === 'crashed' || o.state === 'parked' || o.state === 'dyn'; blockerPlayer = !!o.isPlayer; blocker = o; }
    }
    if (!car.turn) {
      const e = car.edge, toEnd = e.L - car.s, front = toEnd - car.hl, sg = signalStop(car);
      const lead = gap; gap = Math.min(gap, sg);
      if (sg > 1e8 && !car.claim && front < 9 + car.speed * car.speed / 11 && lead > front + 3) {
        if (!intersectionFree(car)) { gap = Math.min(gap, toEnd - 3.2 - car.hl); car.waitT += dt; } else car.waitT = 0;
      } else if (car.claim) { car.claimAge += dt; if (car.claimAge > 6 && car.speed < 0.5) car.claim = false; }
      // get into the lane our next turn needs, when there is room; otherwise change the plan
      if (car.laneT >= 1 && car.lane !== car.nextLane && !e.b.island) {
        if (toEnd > 14 && laneClear(car, car.nextLane)) { car.laneFrom = car.laneOff; car.lane = car.nextLane; car.laneT = 0; car.claim = false; } else if (toEnd < 24) replan(car);
      }
    }
    let vT = car.maxSpeed;
    if (car.turn) vT = Math.min(vT, 8.5);
    if (car.edge && car.edge.bridge) vT = Math.min(vT + 4, 22);
    const stopV = Math.sqrt(Math.max(0, 2 * 4.5 * (gap - 2.2)));
    vT = Math.min(vT, stopV);
    // approaching a turn: slow down near the end of the edge if turning
    if (!car.turn && car.next && Math.abs(car.edge.ux * car.next.ux + car.edge.uz * car.next.uz) < 0.5) {
      const toEnd = car.edge.L - car.s; vT = Math.min(vT, 8.5 + toEnd * 0.5);
    }
    const acc = vT > car.speed ? 2.8 : -11;
    car.speed = M.clamp(car.speed + acc * dt, Math.min(car.speed, vT), Math.max(car.speed, vT));
    if (car.speed < 0) car.speed = 0;
    car.brake = vT < car.speed - 0.3 || car.speed < 0.5 ? 1 : 0;
    // blocked by a wreck: try the other lane
    if (car.speed < 0.6 && gap < 8 && (blockedByWreck || blockerPlayer)) car.blockedT += dt; else car.blockedT = Math.max(0, car.blockedT - dt);
    if (blockerPlayer && car.blockedT > 2.2 && car.honkT <= 0) { car.honkT = 6; G.events.emit('honk', { x: car.x, y: car.y, z: car.z }); }
    car.honkT -= dt;
    if (car.blockedT > 2.5 && !car.turn && car.laneT >= 1 && laneClear(car, 1 - car.lane)) { car.laneFrom = car.laneOff; car.lane = 1 - car.lane; car.laneT = 0; car.blockedT = 0; car.claim = false; replan(car); }
    // a wreck that has blocked traffic for ages and is out of sight just goes away
    if (car.blockedT > 10 && blocker && blocker.state === 'crashed' && !G.CameraRig.inView(blocker.x, 1, blocker.z)) freeCar(blocker);
    // advance
    const ds = car.speed * dt;
    let headingT;
    if (!car.turn) {
      car.s += ds;
      if (car.laneT < 1) { car.laneT = Math.min(1, car.laneT + dt / 2.2); }
      const off = M.lerp(car.laneFrom, C.LANES[car.lane], M.smoothstep(0, 1, car.laneT));
      car.laneOff = off;
      const e = car.edge;
      car.x = e.x0 + e.ux * car.s + e.rx * off; car.z = e.z0 + e.uz * car.s + e.rz * off;
      headingT = Math.atan2(e.ux, e.uz) + (car.laneT < 1 ? -Math.sign(C.LANES[car.lane] - car.laneFrom) * 0.08 : 0);
      if (car.s >= e.L) {
        const f = car.next;
        car.turn = { path: movePts(e, car.lane, f, car.nextLane).path, s: car.s - e.L - ds, f, lane: car.nextLane, fromLane: car.lane }; car.claim = false; car.waitT = 0;
      }
    }
    if (car.turn) {
      const t = car.turn; t.s += ds;
      if (t.s >= t.path.L) {
        const f = t.f, rem = t.s - t.path.L;
        car.edge = f; car.s = rem; car.lane = t.lane; car.laneOff = C.LANES[t.lane]; car.laneFrom = car.laneOff; car.laneT = 1; car.turn = null;
        car.next = chooseNext(f, G.rand); car.nextLane = laneFor(f, car.next, car.lane);
        car.x = f.x0 + f.ux * car.s + f.rx * car.laneOff; car.z = f.z0 + f.uz * car.s + f.rz * car.laneOff;
        headingT = Math.atan2(f.ux, f.uz);
      } else {
        C.pathPoint(t.path, t.s, tp); car.x = tp.x; car.z = tp.z; headingT = Math.atan2(tp.dx, tp.dz);
      }
    }
    const prevH = car.heading;
    car.heading = M.dampAngle(car.heading, headingT, 10, dt);
    car.steer = M.clamp(M.wrap(car.heading - prevH) / Math.max(dt, 1e-3) * 0.35, -0.5, 0.5);
    groundFollow(car, dt);
    car.spin += car.speed / 0.33 * dt;
  }

  function groundFollow(car, dt) {
    if (car.state === 'drive' && car.edge && !car.edge.bridge && !(car.turn && car.edge.b.island)) { car.y = M.damp(car.y, 0, 14, dt); car.pitch = M.damp(car.pitch, 0, 10, dt); return; }
    const h = G.World.groundHeight(car.x, car.z, car.y + 1.2);
    car.y = M.damp(car.y, h, 14, dt);
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading), a = car.hl * 0.6;
    const hf = G.World.groundHeight(car.x + fx * a, car.z + fz * a, car.y + 1.2), hb = G.World.groundHeight(car.x - fx * a, car.z - fz * a, car.y + 1.2);
    const pt = Math.abs(hf - hb) > 0.22 || G.World.lastSmooth ? Math.atan2(hf - hb, 2 * a) : 0;
    car.pitch = M.damp(car.pitch, pt, 10, dt);
  }

  function dynamic(car, dt) {
    const sp = Math.hypot(car.vx, car.vz);
    const dec = Math.min(sp, 7.5 * dt);
    if (sp > 1e-3) { car.vx -= car.vx / sp * dec; car.vz -= car.vz / sp * dec; }
    car.yawRate *= 1 - Math.min(1, 1.8 * dt);
    car.x += car.vx * dt; car.z += car.vz * dt; car.heading += car.yawRate * dt;
    car.roll = M.damp(car.roll, 0, 3, dt);
    const b = car._b || (car._b = { h: 1.4 });
    b.x = car.x; b.z = car.z; b.y = car.y; b.heading = car.heading; b.hw = car.hw; b.hl = car.hl;
    const cs = G.World.collideBody(b);
    if (cs.count) {
      car.x = b.x; car.z = b.z;
      for (let i = 0; i < cs.count; i++) { const c = cs[i]; const vn = car.vx * c.nx + car.vz * c.nz; if (vn < 0) { car.vx -= 1.3 * vn * c.nx; car.vz -= 1.3 * vn * c.nz; } }
    }
    if (G.Props) { const pb = car._pb || (car._pb = {}); Object.assign(pb, { x: car.x, z: car.z, y: car.y, heading: car.heading, hw: car.hw, hl: car.hl, vx: car.vx, vz: car.vz, mass: car.mass }); if (G.Props.collideBody(pb, 'traffic')) { car.vx = pb.vx; car.vz = pb.vz; } }
    groundFollow(car, dt);
    car.speed = Math.hypot(car.vx, car.vz);
    car.spin += car.speed / 0.33 * dt * 0.5;
    car.brake = 1;
    if (car.speed < 0.4 && Math.abs(car.yawRate) < 0.2) { car.state = 'crashed'; car.timer = 0; }
  }

  // ---- collisions
  function obb(a, b) { // returns {nx,nz,depth} pushing a out of b, or null
    const A = [[Math.cos(a.heading), -Math.sin(a.heading)], [Math.sin(a.heading), Math.cos(a.heading)]], hA = [a.hw, a.hl];
    const B = [[Math.cos(b.heading), -Math.sin(b.heading)], [Math.sin(b.heading), Math.cos(b.heading)]], hB = [b.hw, b.hl];
    const dx = b.x - a.x, dz = b.z - a.z; let minO = 1e9, nx = 0, nz = 0;
    for (const ax of [A[0], A[1], B[0], B[1]]) {
      const rA = hA[0] * Math.abs(A[0][0] * ax[0] + A[0][1] * ax[1]) + hA[1] * Math.abs(A[1][0] * ax[0] + A[1][1] * ax[1]);
      const rB = hB[0] * Math.abs(B[0][0] * ax[0] + B[0][1] * ax[1]) + hB[1] * Math.abs(B[1][0] * ax[0] + B[1][1] * ax[1]);
      const d = dx * ax[0] + dz * ax[1], o = rA + rB - Math.abs(d);
      if (o <= 0) return null;
      if (o < minO) { minO = o; const s = d > 0 ? -1 : 1; nx = ax[0] * s; nz = ax[1] * s; }
    }
    return { nx, nz, depth: minO };
  }
  function velOf(c) { return c.state === 'drive' ? [Math.sin(c.heading) * c.speed, Math.cos(c.heading) * c.speed] : c.state === 'dyn' ? [c.vx, c.vz] : [0, 0]; }
  function toDyn(c, vx, vz) { c.state = 'dyn'; c.vx = vx; c.vz = vz; c.touched = true; c.turn = null; }
  function carCar(a, b) {
    const hit = obb(a, b); if (!hit) return;
    const ma = a.mass, mb = b.mass, tot = ma + mb;
    a.x += hit.nx * hit.depth * mb / tot; a.z += hit.nz * hit.depth * mb / tot;
    b.x -= hit.nx * hit.depth * ma / tot; b.z -= hit.nz * hit.depth * ma / tot;
    const [avx, avz] = velOf(a), [bvx, bvz] = velOf(b);
    const vn = (avx - bvx) * hit.nx + (avz - bvz) * hit.nz;
    if (vn >= 0) return;
    const j = -(1.3) * vn / (1 / ma + 1 / mb);
    toDyn(a, avx + j / ma * hit.nx, avz + j / ma * hit.nz); toDyn(b, bvx - j / mb * hit.nx, bvz - j / mb * hit.nz);
    b.yawRate += M.clamp((Math.random() - 0.5) * (-vn) * 0.25, -3, 3);
    if (-vn > 6) {
      G.events.emit('carHit', { x: (a.x + b.x) / 2, y: a.y + 0.6, z: (a.z + b.z) / 2, strength: -vn });
      const pt = new THREE.Vector3((a.x + b.x) / 2, a.y + 0.55, (a.z + b.z) / 2);
      T.damageCar(a, pt, new THREE.Vector3(hit.nx, 0, hit.nz), -vn * 0.9); T.damageCar(b, pt, new THREE.Vector3(-hit.nx, 0, -hit.nz), -vn * 0.9);
    }
  }
  // player (VehicleController) vs traffic
  T.collideVehicle = function (vc) {
    const pa = vc._tb || (vc._tb = {});
    pa.x = vc.pos.x; pa.z = vc.pos.z; pa.heading = vc.heading; pa.hw = vc.hw; pa.hl = vc.hl;
    for (const c of T.cars) {
      if (c.dead || Math.abs(c.x - pa.x) > 10 || Math.abs(c.z - pa.z) > 10 || Math.abs(c.y - vc.pos.y) > 2) continue;
      const hit = obb(pa, c); if (!hit) continue;
      const mp = vc.mass, mt = c.mass, tot = mp + mt;
      vc.pos.x += hit.nx * hit.depth * mt / tot; vc.pos.z += hit.nz * hit.depth * mt / tot; pa.x = vc.pos.x; pa.z = vc.pos.z;
      c.x -= hit.nx * hit.depth * mp / tot; c.z -= hit.nz * hit.depth * mp / tot;
      const [cvx, cvz] = velOf(c);
      const vn = (vc.vel.x - cvx) * hit.nx + (vc.vel.z - cvz) * hit.nz;
      if (vn >= 0) continue;
      const j = -(1.25) * vn / (1 / mp + 1 / mt);
      vc.vel.x += j / mp * hit.nx; vc.vel.z += j / mp * hit.nz;
      toDyn(c, cvx - j / mt * hit.nx, cvz - j / mt * hit.nz);
      const rx = vc.pos.x - c.x, rz = vc.pos.z - c.z;
      c.yawRate += M.clamp((rx * hit.nz - rz * hit.nx) * (-vn) * 0.04, -4, 4);
      vc.yawRate += M.clamp(-(rx * hit.nz - rz * hit.nx) * (-vn) * 0.01, -1.5, 1.5);
      const px = vc.pos.x - hit.nx * vc.hw * 0.9, pz = vc.pos.z - hit.nz * vc.hw * 0.9;
      if (-vn > 2) G.events.emit('impact', { strength: -vn * Math.min(1.5, 2 * mt / tot), x: px, y: vc.pos.y + 0.55, z: pz, nx: hit.nx, nz: hit.nz, car: c, self: vc });
      if (-vn > 4) T.damageCar(c, new THREE.Vector3(px, c.y + 0.55, pz), new THREE.Vector3(-hit.nx, 0, -hit.nz), -vn * Math.min(1.5, 2 * mp / tot));
      if (vc === G.Player.vc && c.model.id === 't_police') G.events.emit('copHit', { car: c, strength: -vn });
      if (vc.drifting && -vn > 8) vc.endDrift(true);
    }
  };

  // ---- rendering
  function render(dt) {
    const L = G.Sky.lights;
    const tailC = new THREE.Color();
    for (const m of T.models) m.k = 0;
    let wi = 0;
    for (const car of T.cars) {
      if (car.dead) continue;
      if (car.visual) { syncWreck(car, dt); continue; }
      const m = car.model;
      car.inst = m.k++;
      if (m.paint) m.paint.setColorAt(car.inst, car.color);
      E.set(-car.pitch, car.heading, car.roll || 0, 'YXZ'); Q.setFromEuler(E); P.set(car.x, car.y, car.z); S.set(1, 1, 1);
      Mm.compose(P, Q, S);
      for (const im of [m.paint, m.glass, m.detail, m.head]) if (im) im.setMatrixAt(car.inst, Mm);
      if (m.tail) {
        m.tail.setMatrixAt(car.inst, Mm);
        const k = car.state === 'parked' ? 0.25 : car.brake ? 7 : 1 + L * 3;
        m.tail.setColorAt(car.inst, tailC.setRGB(1, 0.05, 0.03).multiplyScalar(k));
      }
      if (m.head) m.head.setMatrixAt(car.inst, car.state === 'parked' ? ZERO : Mm);
      const wl = m.bake.wheels;
      for (let k = 0; k < 4; k++) {
        const w = wl[k]; const R = m.def.body.wheelR;
        E.set(car.spin, w.front ? -car.steer : 0, 0, 'YXZ'); Q.setFromEuler(E); P.set(w.x, w.y, w.z); S.set(R * w.side, R, R);
        Mw.compose(P, Q, S); Mw.premultiply(Mm);
        T.wheels.setMatrixAt(wi++, Mw);
      }
    }
    for (const m of T.models) for (const im of [m.paint, m.glass, m.detail, m.head, m.tail]) if (im) { im.count = m.k; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    T.wheels.count = wi; T.wheels.instanceMatrix.needsUpdate = true;
  }
  T.count = () => T.cars.filter(c => !c.dead && c.state !== 'parked').length;
  return T;
})();
