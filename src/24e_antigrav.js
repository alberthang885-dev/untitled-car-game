// ---------------------------------------------------------------------------
// ANTI-GRAVITY TUBES (Zone: Purple only) — neon tubes laid along straight
// streets. Drive into the mouth and the car locks onto the inside of the tube:
// the track corkscrews up the wall, across the ceiling (upside down) and back
// down to the road. While locked on, the car runs on a simple "rail" model
// (speed along the tube + sideways slide) instead of the normal physics, and
// the camera rolls with it. Lose too much speed on the wall or ceiling and
// gravity wins: you drop off. Police and traffic can't follow you in.
// ---------------------------------------------------------------------------
G.AntiGrav = (() => {
  const A = { active: false, tubes: [] };
  if (G.MAP !== 'purple') { A.step = () => false; A.visual = () => {}; A.camera = () => {}; return A; }
  const C = G.City, R = 9, W = 13, TAU2 = Math.PI * 2;
  const v3 = () => new THREE.Vector3();
  // tube layouts: start point, direction (unit, along a street), length, turns, colour
  const LAYOUT = [
    { x: C.rx(1) + 60, z: C.rz(3), dx: 1, dz: 0, L: 220, turns: 1, col: '#20e0ff', name: 'CORKSCREW' },
    { x: C.rx(3), z: C.rz(0) + 20, dx: 0, dz: 1, L: 300, turns: 2, col: '#ff3ad0', name: 'DOUBLE TWIST' },
    { x: C.rx(0) + 20, z: C.rz(1), dx: 1, dz: 0, L: 230, turns: 1, col: '#b04dff', name: 'BARREL ROLL' },
    { x: C.rx(2) + 20, z: C.rz(5), dx: 1, dz: 0, L: 240, turns: 1, col: '#3dff8a', name: 'UPSIDE DOWN' },
  ];
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function makeTube(d) {
    const t = Object.assign({}, d), y0 = G.World.groundHeight(d.x, d.z, 10, 30) + 0.05;
    t.y0 = y0; t.sx = d.dz; t.sz = -d.dx; // side vector (right of travel): up x dir... any perpendicular works, sign fixed per tube
    t.s0 = 38; t.s1 = d.L - 38;
    // frame at (s, u): returns point P, surface normal N (towards the axis = the car's up) and forward F
    t.theta = s => d.turns * TAU2 * sstep(t.s0, t.s1, s);
    t.at = function (s, u, P, N) {
      const ph = t.theta(s) + u / R, sn = Math.sin(ph), cs = Math.cos(ph);
      const ax = d.x + d.dx * s, az = d.z + d.dz * s, ay = y0 + R; // axis
      // offset from axis = R * (sin(ph) * side - cos(ph) * up)
      P.set(ax + R * sn * t.sx, ay - R * cs, az + R * sn * t.sz);
      N.set(-sn * t.sx, cs, -sn * t.sz);
      return P;
    };
    return t;
  }
  // --------------------------------------------------------------- meshes
  function tubeMesh(t, scene) {
    const g = new THREE.Group(), P = v3(), N = v3(), col = new THREE.Color(t.col);
    // driving band: dark glossy-free surface with a bright grid, built as a strip
    const segS = Math.ceil(t.L / 1.5), segU = 8, pos = [], uv = [], idx = [];
    for (let i = 0; i <= segS; i++) for (let k = 0; k <= segU; k++) {
      const s = i / segS * t.L, u = (k / segU - 0.5) * W; t.at(s, u, P, N);
      pos.push(P.x + N.x * 0.02, P.y + N.y * 0.02, P.z + N.z * 0.02); uv.push(k / segU, s / 6);
    }
    for (let i = 0; i < segS; i++) for (let k = 0; k < segU; k++) { const a = i * (segU + 1) + k, b = a + segU + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128; const c2 = cv.getContext('2d');
    c2.fillStyle = '#0c0814'; c2.fillRect(0, 0, 128, 128); c2.strokeStyle = t.col; c2.lineWidth = 3; c2.globalAlpha = 0.55; c2.strokeRect(0, 0, 128, 128);
    c2.globalAlpha = 1; c2.lineWidth = 6; c2.beginPath(); c2.moveTo(34, 84); c2.lineTo(64, 50); c2.lineTo(94, 84); c2.stroke(); // chevron
    c2.fillStyle = t.col; c2.fillRect(0, 0, 6, 128); c2.fillRect(122, 0, 6, 128);
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
    const band = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.5, 1.5) }));
    band.receiveShadow = false; g.add(band);
    // edge rails
    const glow = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(3) });
    for (const e of [-1, 1]) { const pts = []; for (let i = 0; i <= segS; i++) { t.at(i / segS * t.L, e * W / 2, P, N); pts.push(P.clone().addScaledVector(N, 0.25)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segS, 0.12, 5, false), glow)); }
    // full-circle rings so it reads as a tube, plus a gate at each mouth
    const ringMat = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(2.2), transparent: true, opacity: 0.85 });
    const ringGeo = new THREE.TorusGeometry(R + 0.3, 0.14, 6, 48);
    for (let s = 6; s < t.L - 4; s += 14) { const r = new THREE.Mesh(ringGeo, ringMat); r.position.set(t.x + t.dx * s, t.y0 + R, t.z + t.dz * s); r.lookAt(r.position.x + t.dx, r.position.y, r.position.z + t.dz); g.add(r); }
    for (const s of [0, t.L]) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(R + 0.6, 0.45, 8, 48), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(3.5) }));
      r.position.set(t.x + t.dx * s, t.y0 + R, t.z + t.dz * s); r.lookAt(r.position.x + t.dx, r.position.y, r.position.z + t.dz); g.add(r);
    }
    // a sign over the entrance
    const sc = document.createElement('canvas'); sc.width = 512; sc.height = 96; const s2 = sc.getContext('2d');
    s2.fillStyle = '#0a0612'; s2.fillRect(0, 0, 512, 96); s2.font = '900 54px "Arial Black",sans-serif'; s2.textAlign = 'center'; s2.textBaseline = 'middle'; s2.shadowColor = t.col; s2.shadowBlur = 18; s2.fillStyle = t.col; s2.fillText('ANTI-GRAV ' + t.name, 256, 50); s2.shadowBlur = 0; s2.fillStyle = 'rgba(255,255,255,.8)'; s2.fillText('ANTI-GRAV ' + t.name, 256, 50);
    const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshBasicMaterial({ map: stex, color: new THREE.Color(2, 2, 2), side: THREE.DoubleSide }));
    sign.position.set(t.x - t.dx * 0.5, t.y0 + 2 * R + 2.4, t.z - t.dz * 0.5); sign.lookAt(sign.position.x - t.dx, sign.position.y, sign.position.z - t.dz); g.add(sign);
    scene.add(g); t.g = g;
  }
  A.init = function (scene) { if (A.ready) return; A.ready = true; for (const d of LAYOUT) { const t = makeTube(d); tubeMesh(t, scene); A.tubes.push(t); } };

  // --------------------------------------------------------------- rail physics
  const P = v3(), N = v3(), P2 = v3(), N2 = v3(), F = v3(), X = v3(), Mx = new THREE.Matrix4();
  function frame(t, s, u) { t.at(s, u, P, N); t.at(Math.min(t.L, s + 0.5), u, P2, N2); F.subVectors(P2, P); if (F.lengthSq() < 1e-6) F.set(t.dx, 0, t.dz); F.normalize(); }
  function attach(t, s, u, v) { A.active = true; A.t = t; A.s = s; A.u = u; A.v = v; A.uv = 0; A.camUp = new THREE.Vector3(0, 1, 0); A.camPos = null; G.Player.vc.rail = true; G.HUD && G.HUD.toast && G.HUD.toast('ANTI-GRAVITY ENGAGED'); G.Audio && G.Audio.whoosh && G.Audio.whoosh(); }
  function detach(onRoad) {
    const vc = G.Player.vc, t = A.t; A.active = false; vc.rail = false;
    frame(t, A.s, A.u);
    vc.pos.copy(P); vc.vel.copy(F).multiplyScalar(A.v); X.crossVectors(N, F).normalize(); vc.vel.addScaledVector(X, A.uv);
    vc.heading = Math.atan2(F.x, F.z);
    if (onRoad) { vc.pos.y = G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 2); vc.vel.y = 0; vc.grounded = true; vc.pitch = vc.roll = 0; }
    else { vc.grounded = false; vc.vel.addScaledVector(N, -2); vc.airTime = 0; } // gravity wins: drop off the wall / ceiling
    G.CameraRig.snap(vc);
    if (onRoad && A.v > 10) { G.Economy.add(100, 'ANTI-GRAV', '#e04dff'); try { G.Score.trick('ANTI-GRAV', 100, []); } catch (e) {} }
  }
  A.step = function (dt) {
    const Pl = G.Player, vc = Pl.vc; if (!A.ready || !vc) return false;
    if (!A.active) { // entry: driving into a tube mouth, on the ground, going the right way
      if (!vc.grounded || Pl.dmg.wrecked) return false;
      for (const t of A.tubes) {
        const dx = vc.pos.x - t.x, dz = vc.pos.z - t.z, s = dx * t.dx + dz * t.dz, u = dx * t.sx + dz * t.sz, along = vc.vel.x * t.dx + vc.vel.z * t.dz;
        if (s > 0 && s < 7 && Math.abs(u) < W / 2 - 0.6 && along > 6 && Math.abs(vc.pos.y - t.y0) < 1.5) { attach(t, s, u, along); break; }
      }
      if (!A.active) return false;
    }
    const t = A.t, s = vc.stats || vc.s || {}, inp = vc.input;
    if (Pl.dmg.wrecked) { detach(false); return false; }
    // speed along the tube: engine, brakes, drag, nitro
    const top = (s.topSpeed || 60) * (vc.nitroActive ? 1.25 : 1) * 1.08, acc = (s.accel || 11);
    const wantN = inp.nitro > 0.5 && vc.nitro > 0.02;
    vc.nitroActive = wantN; if (wantN) vc.nitro = Math.max(0, vc.nitro - dt); else vc.nitro = Math.min(vc.nitroMax, vc.nitro + dt * (s.nitroRegen || 0.12));
    A.v += (inp.throttle * acc * (A.v < top ? 1 : 0) + (wantN ? (s.nitroAccel || 9) : 0) - inp.brake * (s.brake || 26) * 0.7 - 0.012 * A.v * A.v * 0.05) * dt;
    A.v = Math.max(0, Math.min(A.v, top * 1.15));
    // sideways: steer slides you across the band; the edges are soft walls
    A.uv = M.damp(A.uv, -inp.steer * Math.min(10, 3 + A.v * 0.25), 4, dt);
    A.u += A.uv * dt; const lim = W / 2 - 1; if (Math.abs(A.u) > lim) { A.u = Math.sign(A.u) * lim; A.uv = 0; A.v *= 1 - 0.6 * dt; }
    A.s += A.v * dt;
    if (A.s >= t.L) { A.s = t.L; detach(true); return false; }
    const th = t.theta(A.s), up = Math.cos(th);
    if (A.v < 7 && up < 0.6) { detach(false); G.HUD && G.HUD.toast && G.HUD.toast('TOO SLOW - GRAVITY WINS'); return false; }
    if (A.v < 1.5 && up > 0.98 && (inp.brake > 0.5 || A.s < 30 || A.s > t.L - 30)) { detach(true); return false; }
    // write the controller state so everything else (HUD, audio, police, camera fallbacks) sees a sane car
    frame(t, A.s, A.u);
    vc.pos.copy(P); vc.vel.copy(F).multiplyScalar(A.v); vc.heading = Math.atan2(F.x, F.z);
    vc.grounded = true; vc.airTime = 0; vc.flipped = false; vc.yawRate = 0;
    return true;
  };
  // pose the car on the surface (after applyVisual, which only knows yaw/pitch/roll)
  A.visual = function (v) {
    if (!A.active) return;
    frame(A.t, A.s, A.u); X.crossVectors(N, F).normalize();
    Mx.makeBasis(X, N, F); v.root.position.copy(P); v.root.quaternion.setFromRotationMatrix(Mx);
    v.root.updateMatrixWorld(true); if (v.blobMat) v.blobMat.opacity = 0;
  };
  // chase camera that rolls with the tube
  A.camera = function (dt) {
    if (!A.active) return;
    const cam = G.CameraRig.cam; frame(A.t, A.s, A.u);
    const want = P.clone().addScaledVector(F, -8.5).addScaledVector(N, 3.2);
    if (!A.camPos) A.camPos = cam.position.clone();
    A.camPos.lerp(want, 1 - Math.exp(-dt * 10)); A.camUp.lerp(N, 1 - Math.exp(-dt * 6)).normalize();
    cam.position.copy(A.camPos); cam.up.copy(A.camUp); cam.lookAt(P.x + F.x * 6 + N.x * 1.2, P.y + F.y * 6 + N.y * 1.2, P.z + F.z * 6 + N.z * 1.2);
    A.camWasActive = true;
  };
  // after leaving a tube, put the camera's up vector back
  const fol = G.CameraRig.follow;
  G.CameraRig.follow = function (vc, dt) { if (A.camWasActive && !A.active) { G.CameraRig.cam.up.set(0, 1, 0); A.camWasActive = false; } return fol.call(G.CameraRig, vc, dt); };
  return A;
})();
