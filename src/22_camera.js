// ---------------------------------------------------------------------------
// CAMERA RIG — spring-follow chase cameras (near / far / hood), drift swing
// toward the direction of travel, speed-scaled FOV and nitro kick, trauma
// shake, wall occlusion pull-in, look-back, and cinematic flyovers for menus.
// ---------------------------------------------------------------------------
G.CameraRig = (() => {
  const R = { mode: 0, trauma: 0, fov: 60, yaw: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), cine: null };
  const cam = R.cam = new THREE.PerspectiveCamera(60, 1, 0.3, 6500);
  cam.layers.enable(2);
  const frustum = new THREE.Frustum(), pm = new THREE.Matrix4(), tmp = new THREE.Vector3();
  R.MODES = ['CHASE', 'FAR CHASE', 'HOOD'];

  R.init = function () {
    R.mode = G.Save.settings.camera || 0;
    G.events.on('resize', ({ w, h }) => { cam.aspect = w / h; cam.updateProjectionMatrix(); });
    cam.aspect = G.Render.w / G.Render.h; cam.updateProjectionMatrix();
  };
  R.cycle = function () { R.mode = (R.mode + 1) % 3; G.Save.settings.camera = R.mode; G.Save.save(); G.HUD && G.HUD.toast('CAMERA · ' + R.MODES[R.mode]); };
  R.shake = function (a) { if (!G.Save.settings.shake) a *= 0.25; R.trauma = Math.min(1, R.trauma + a); };
  R.inView = function (x, y, z) { tmp.set(x, y, z); return frustum.containsPoint(tmp); };
  R.snap = function (vc) { R.yaw = vc.heading; R._snap = true; };

  R.follow = function (vc, dt) {
    const def = vc.def, b = def.body, H = Math.max(...b.top.map(t => t[1]));
    const sp = vc.speed, fwd = vc.fwdSpeed;
    const velAng = Math.atan2(vc.vel.x, vc.vel.z);
    let target = vc.heading;
    if (sp > 3 && fwd > -1) target = vc.heading + M.clamp(M.wrap(velAng - vc.heading), -0.75, 0.75) * 0.55;
    if (G.Input.state.lookBack) target += Math.PI;
    if (R._snap) R.yaw = target;
    else { const ny = M.dampAngle(R.yaw, target, vc.grounded ? 5 : 2.2, dt), lim = (G.Input.state.lookBack ? 30 : 2.6) * dt; R.yaw += M.clamp(M.wrap(ny - R.yaw), -lim, lim); } // capped swing: crashes don't whip the camera round
    const far = R.mode === 1;
    let dist = (far ? 8.8 + b.L * 0.55 : 5.2 + b.L * 0.42) + Math.min(sp, 80) * 0.022;
    let hgt = (far ? 2.9 + H * 0.5 : 1.45 + H * 0.55);
    if (!vc.grounded) { dist += Math.min(2.5, vc.airTime * 2); hgt += Math.min(1.5, vc.airTime); }
    if (vc.nitroActive) dist += 0.6;
    const fx = Math.sin(R.yaw), fz = Math.cos(R.yaw);
    const p = vc.pos;
    const lookY = p.y + 0.75 + H * 0.35;
    let look = tmp.set(p.x + Math.sin(vc.heading) * (1.5 + Math.min(sp, 60) * 0.04), lookY, p.z + Math.cos(vc.heading) * (1.5 + Math.min(sp, 60) * 0.04));
    if (R.mode === 2) {
      const hx = p.x + Math.sin(vc.heading) * (b.L * 0.1), hz = p.z + Math.cos(vc.heading) * (b.L * 0.1);
      R.pos.set(hx, p.y + H * 0.92 + 0.12 + vc.heave, hz); R.base = null;
      R.look.set(p.x + Math.sin(vc.heading) * 30, p.y + H * 0.8 - 1.2 - vc.pitch * 20, p.z + Math.cos(vc.heading) * 30);
    } else {
      const tx = p.x - fx * dist, tz = p.z - fz * dist, ty = p.y + hgt;
      // follow state lives in R.base (occlusion offsets below never feed back into it). The camera's own velocity is
      // low-passed, so a car stopping dead in a crash makes the camera ease in instead of jolting to a halt.
      const B = R.base || (R.base = R.pos.clone()), V = R.bvel || (R.bvel = new THREE.Vector3());
      if (R._snap || !isFinite(B.x)) { B.set(tx, ty, tz); V.set(0, 0, 0); }
      else {
        const nx = M.damp(B.x, tx, 11, dt), nz = M.damp(B.z, tz, 11, dt), ny = M.damp(B.y, ty, vc.grounded ? 7 : 4, dt);
        const k = 1 - Math.exp(-16 * dt);
        V.x += ((nx - B.x) / dt - V.x) * k; V.y += ((ny - B.y) / dt - V.y) * k; V.z += ((nz - B.z) / dt - V.z) * k;
        B.x += V.x * dt; B.y += V.y * dt; B.z += V.z * dt;
      }
      // keep a minimum distance (prevents the car swallowing the lens on big impacts) - soft, then hard
      const dx = B.x - p.x, dz = B.z - p.z, d = Math.hypot(dx, dz) || 1, dmin = dist * 0.72;
      if (d < dmin) { const want = Math.max(d + (dmin - d) * (1 - Math.exp(-10 * dt)), dist * 0.5); B.x = p.x + dx / d * want; B.z = p.z + dz / d * want; const vr = (V.x * dx + V.z * dz) / d; if (vr < 0) { V.x -= dx / d * vr; V.z -= dz / d * vr; } }
      R.pos.copy(B);
      R.look.lerp(look, R._snap ? 1 : 1 - Math.exp(-14 * dt));
      // occlusion
      const t = G.World.segmentHit(R.look.x, R.look.y, R.look.z, R.pos.x, R.pos.y, R.pos.z, 2.5);
      R.occ = M.damp(R.occ == null ? 1 : R.occ, t, t < (R.occ || 1) ? 14 : 3, dt);
      // a wall in the way: ease in a little and rise up to look over it, instead of snapping into the car
      if (R.occ < 0.999) { const k = Math.max(0.45, R.occ); R.pos.x = R.look.x + (R.pos.x - R.look.x) * k; R.pos.z = R.look.z + (R.pos.z - R.look.z) * k; R.pos.y += (1 - R.occ) * 4.5; }
      // backed right up against a wall: the eased pull-in can still leave the lens inside it - stop short of the face (eased fast, so it doesn't jolt)
      const t2 = G.World.segmentHit(R.look.x, R.look.y, R.look.z, R.pos.x, R.pos.y, R.pos.z, 0.6), fT = t2 < 1 ? Math.max(0.15, t2 - 0.08) : 1;
      R.cf = R._snap || R.cf == null ? fT : M.damp(R.cf, fT, fT < R.cf ? 22 : 4, dt);
      if (R.cf < 0.999) { const f = R.cf; R.pos.x = R.look.x + (R.pos.x - R.look.x) * f; R.pos.z = R.look.z + (R.pos.z - R.look.z) * f; R.pos.y += (1 - f) * 2; }
      const gh = G.World.groundHeight(R.pos.x, R.pos.z, R.pos.y + 0.5);
      if (R.pos.y < gh + 0.5) R.pos.y = gh + 0.5;
    }
    R._snap = false;
    // fov
    const fovT = (R.mode === 2 ? 72 : 60) + Math.min(sp, 90) * 0.17 + (vc.nitroActive ? 8 : 0);
    R.fov = M.damp(R.fov, fovT, 3, dt);
    // post fx feed
    const fx_ = G.Render.fx;
    fx_.speed = M.damp(fx_.speed, M.clamp01((sp - 35) / 55) * 0.4 + (vc.nitroActive ? 0.3 : 0), 4, dt);
    fx_.streaks = M.damp(fx_.streaks, vc.nitroActive ? 1 : 0, 6, dt);
    fx_.ca = 0.12 + fx_.speed * 0.3;
    R.apply(dt, sp);
  };

  R.apply = function (dt, sp = 0) {
    R.trauma = Math.max(0, R.trauma - dt * 1.3);
    const sh = R.trauma * R.trauma, t = G.realTime;
    const vib = sp > 45 ? (sp - 45) * 0.0006 : 0;
    cam.position.set(R.pos.x + M.noise1(t * 23 + 1) * sh * 0.5 + M.noise1(t * 60) * vib, R.pos.y + M.noise1(t * 27 + 7) * sh * 0.35 + M.noise1(t * 55 + 3) * vib, R.pos.z + M.noise1(t * 21 + 13) * sh * 0.5);
    cam.lookAt(R.look);
    cam.rotateZ(M.noise1(t * 19 + 21) * sh * 0.05);
    if (Math.abs(cam.fov - R.fov) > 0.01) { cam.fov = R.fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); frustum.setFromProjectionMatrix(pm);
  };

  // ---- cinematic flyovers
  const SHOTS = [
    { a: [560, 8, -200], b: [480, 14, 80], la: [0, 40, 0], lb: [0, 50, 40], dur: 9 },
    { a: [600, 18, 30], b: [440, 22, 20], la: [490, 30, -4], lb: [380, 24, 0], dur: 8 },
    { a: [-280, 3.2, -79], b: [-40, 4.5, -79], la: [100, 14, -84], lb: [200, 20, -84], dur: 8 },
    { orbit: [0, -42], r: 175, h: 90, la: [0, 35, -42], dur: 10 },
    { a: [470, 6, -230], b: [455, 12, -120], la: [399, 30, -150], lb: [399, 28, -150], dur: 8 },
    { a: [-146, 2.5, -200], b: [-146, 4, 100], la: [-146, 6, 300], lb: [-146, 10, 400], dur: 8 },
    { a: [860, 35, 150], b: [820, 28, -120], la: [700, 18, 0], lb: [700, 24, 0], dur: 9 },
  ];
  // a camera point is bad if it sits inside (or skims) a solid, or above the ceiling of the map (Zone: Purple's upside-down city)
  const inSolid = (x, y, z) => {
    for (const s of G.World.query(x, z, 2)) if (!s.noCamera && y > s.y0 - 1.5 && y < G.World.topAt(s, x, z) + 2 && G.World.contains(s, x, z, 2)) return true;
    return false;
  };
  const bad = (x, y, z) => y > (G.MAP === 'purple' ? G.AntiGrav.H / 2 + 2 : Infinity) || inSolid(x, y, z); // Zone: Purple: stay under the upside-down city
  const shotPos = (s, t) => { if (s.orbit) { const a = t * 0.12 + 1.2; return [s.orbit[0] + Math.cos(a) * s.r, s.h + Math.sin(t * 0.3) * 10, s.orbit[1] + Math.sin(a) * s.r]; } const u = M.clamp01(t / s.dur), e = u * u * (3 - 2 * u) * 0.6 + u * 0.4; return [M.lerp(s.a[0], s.b[0], e), M.lerp(s.a[1], s.b[1], e), M.lerp(s.a[2], s.b[2], e)]; };
  const clear = s => { for (let k = 0; k <= 16; k++) { const p = shotPos(s, s.dur * k / 16); if (bad(p[0], p[1], p[2])) return false; } return true; };
  // street-level fallback: glide down a real lane, looking along it
  function laneShot() {
    for (let tries = 0; tries < 30; tries++) {
      const n = G.City.nearestLane(G.rand.range(-600, 600), G.rand.range(-600, 600)), fx = Math.sin(n.heading), fz = Math.cos(n.heading), h0 = G.rand.range(3, 6);
      const gy = G.World.groundHeight(n.x, n.z, 1);
      const s = { a: [n.x, gy + h0, n.z], b: [n.x + fx * 70, gy + h0 + 3, n.z + fz * 70], la: [n.x + fx * 120, gy + h0 + 2, n.z + fz * 120], lb: [n.x + fx * 190, gy + h0 + 6, n.z + fz * 190], dur: 8 };
      if (clear(s)) return s;
    }
    return null;
  }
  function pickShot() {
    if (G.NSwitch && G.NSwitch.on) return G.NSwitch.shot(); // the menu backdrop is one of the stadiums
    const pool = (G.MAP === 'lakeside' ? SHOTS : []).filter(clear); // the hand-placed shots were framed for Lakeside
    if (pool.length && Math.random() < 0.6) return pool[Math.floor(Math.random() * pool.length)];
    return laneShot() || pool[0] || SHOTS[0];
  }
  R.startCinematic = function () { R.cine = { s: pickShot(), t: 0 }; };
  R.stopCinematic = function () { R.cine = null; G.Render.fx.fade = 0; G.Render.fx.letterbox = 0; };
  R.cinematic = function (dt) {
    const c = R.cine; if (!c) return;
    const s = c.s;
    c.t += dt;
    const u = M.clamp01(c.t / s.dur), e = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
    if (s.orbit) {
      const a = c.t * 0.12 + 1.2;
      R.pos.set(s.orbit[0] + Math.cos(a) * s.r, s.h + Math.sin(c.t * 0.3) * 10, s.orbit[1] + Math.sin(a) * s.r);
      R.look.set(...s.la);
    } else {
      R.pos.set(M.lerp(s.a[0], s.b[0], e), M.lerp(s.a[1], s.b[1], e), M.lerp(s.a[2], s.b[2], e));
      R.look.set(M.lerp(s.la[0], s.lb[0], e), M.lerp(s.la[1], s.lb[1], e), M.lerp(s.la[2], s.lb[2], e));
    }
    R.fov = 50;
    const fade = Math.max(M.smoothstep(0.7, 0, c.t), M.smoothstep(s.dur - 0.7, s.dur, c.t));
    G.Render.fx.fade = fade;
    G.Render.fx.speed = 0; G.Render.fx.streaks = 0; G.Render.fx.ca = 0.12;
    // never inside a building, even if the world changed under the shot (streamed blocks): rise above whatever is there
    for (let k = 0; k < 8 && inSolid(R.pos.x, R.pos.y, R.pos.z); k++) R.pos.y += 4;
    if (c.t >= s.dur) { c.s = pickShot(); c.t = 0; }
    R.apply(dt, 0);
  };
  return R;
})();
