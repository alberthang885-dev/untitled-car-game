// ---------------------------------------------------------------------------
// WALL-RIDE (Zone: Purple only) — drive into any wall and you stick to it.
// The car runs on the face of a building box with its own simple model
// (speed along a forward vector in the face plane, steering turns it about
// the face normal, a little gravity drag when climbing). At an edge it
//   * carries straight on to a coplanar neighbour (row buildings),
//   * turns into a protruding neighbour (concave corner), or
//   * folds round the box (convex corner, the underside of a bridge),
//   * drives off the top onto the roof / off the bottom onto the street.
// Too slow on a wall or ceiling and you fall off; Q jumps off. Hooks into
// G.AntiGrav.step / visual / camera / jump (24e).
// ---------------------------------------------------------------------------
G.WallRide = (() => {
  const R = { on: false, coolT: 0, stallT: 0, dist: 0, blendT: 0 };
  if (G.MAP !== 'purple') return R;
  const A = G.AntiGrav, Wd = G.World, V = () => new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const tmp = V(), tmp2 = V(), X = V(), Mx = new THREE.Matrix4();
  const attachable = s => s && s.kind === 'box' && !s.skyway && !s.dropped && !s.noLaunch && !s.noCollide && s.y1 - s.y0 >= 3.5 && Math.max(s.hx, s.hz) >= 2.5;

  // ---- faces of a (rotated) box: n normal, O centre, u/v in-plane axes with half extents hu/hv
  function face(s, k) {
    const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0), Xa = new THREE.Vector3(c, 0, -sn), Za = new THREE.Vector3(sn, 0, c);
    const hy = (s.y1 - s.y0) / 2, C3 = new THREE.Vector3(s.cx, (s.y0 + s.y1) / 2, s.cz), F = { s, k };
    if (k === 'px' || k === 'nx') { const g = k === 'px' ? 1 : -1; F.n = Xa.clone().multiplyScalar(g); F.O = C3.clone().addScaledVector(Xa, g * s.hx); F.u = Za; F.hu = s.hz; F.v = UP.clone(); F.hv = hy; }
    else if (k === 'pz' || k === 'nz') { const g = k === 'pz' ? 1 : -1; F.n = Za.clone().multiplyScalar(g); F.O = C3.clone().addScaledVector(Za, g * s.hz); F.u = Xa; F.hu = s.hx; F.v = UP.clone(); F.hv = hy; }
    else { const g = k === 'top' ? 1 : -1; F.n = UP.clone().multiplyScalar(g); F.O = new THREE.Vector3(s.cx, k === 'top' ? s.y1 : s.y0, s.cz); F.u = Xa; F.hu = s.hx; F.v = Za; F.hv = s.hz; }
    return F;
  }
  const faceByNormal = (s, n) => ['px', 'nx', 'pz', 'nz', 'top', 'bot'].map(k => face(s, k)).find(F => F.n.dot(n) > 0.95);
  const inside = (s, p, pad = 0) => p.y > s.y0 - pad && p.y < s.y1 + pad && Wd.contains(s, p.x, p.z, pad);
  // which face of s does the segment a -> b enter through? (slab method in the box's local frame)
  function entryFace(s, a, b) {
    const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
    const L = p => [(p.x - s.cx) * c - (p.z - s.cz) * sn, p.y - (s.y0 + s.y1) / 2, (p.x - s.cx) * sn + (p.z - s.cz) * c];
    const la = L(a), lb = L(b), h = [s.hx, (s.y1 - s.y0) / 2, s.hz], keys = [['nx', 'px'], ['bot', 'top'], ['nz', 'pz']];
    let best = -1, key = null;
    for (let i = 0; i < 3; i++) {
      const d = lb[i] - la[i]; if (Math.abs(d) < 1e-6) continue;
      const side = la[i] < -h[i] ? 0 : la[i] > h[i] ? 1 : -1; if (side < 0) continue; // already within this slab
      const t = ((side ? h[i] : -h[i]) - la[i]) / d; if (t > best && t <= 1.0001) { best = t; key = keys[i][side]; }
    }
    return key;
  }
  // first attachable solid the segment a -> b runs into (not counting `skip`)
  function hit(a, b, skip) {
    for (const s of Wd.query(b.x, b.z, 3, [])) {
      if (s === skip || !attachable(s) || !inside(s, b) || inside(s, a)) continue;
      const k = entryFace(s, a, b); if (k) return { s, k };
    }
    return null;
  }

  // ---- state on the surface
  let F = null; const P = V(), Fw = V();
  let v = 0;
  function attach(Fc, point, dir, speed, nPrev) {
    F = Fc; P.copy(point); P.addScaledVector(F.n, -tmp.copy(P).sub(F.O).dot(F.n));
    // the part of the motion that went INTO the surface turns into motion along it, away from where you came from
    Fw.copy(dir).addScaledVector(nPrev, Math.abs(dir.dot(F.n))); Fw.addScaledVector(F.n, -Fw.dot(F.n));
    if (Fw.lengthSq() < 0.01) Fw.copy(F.v); Fw.normalize();
    v = speed;
    if (!R.on) { R.on = true; A.active = true; R.dist = 0; R.stallT = 0; G.events.emit('wallRide', { on: true }); }
  }
  function toNormal(pos, dir, speed, air) {
    const P_ = G.Player, vc = P_.vc; R.on = false; A.active = false; R.coolT = air ? 0.45 : 0.3; F = null;
    vc.pos.copy(pos); vc.vel.copy(dir).multiplyScalar(speed);
    const hz = Math.hypot(dir.x, dir.z); if (hz > 0.15) vc.heading = Math.atan2(dir.x, dir.z);
    vc.yawRate = 0; vc.airTime = 0; vc.flipped = false;
    if (air) { vc.grounded = false; vc.pitch = M.clamp(-Math.asin(M.clamp(dir.y, -1, 1)), -1.2, 1.2) * 0.6; vc.pitchRate = 0; vc.rollRate = 0; P_.rightT = 1.5; }
    else { vc.pos.y = Wd.groundHeight(pos.x, pos.z, pos.y + 1.2); vc.vel.y = 0; vc.grounded = true; vc.pitch = vc.roll = 0; vc.vy = 0; }
    if (false && R.dist > 25) { const pts = Math.min(400, Math.round(R.dist / 10) * 10); try { G.Score.trick('WALL RIDE', pts, [{ name: Math.round(R.dist) + ' M', add: +(Math.min(R.dist, 300) / 150).toFixed(1) }]); } catch (e) {} }
    R.blendT = 0.45; G.events.emit('wallRide', { on: false, dist: R.dist });
  }
  // off the top of a wall onto the roof / off the bottom onto the street
  function exitOver(axis, eOut, nOld, ontoRoof) {
    const d = V().copy(axis).multiplyScalar(Fw.dot(axis));
    d.addScaledVector(ontoRoof ? tmp2.copy(nOld).negate() : nOld, Math.abs(Fw.dot(eOut))); d.y = 0;
    if (d.lengthSq() < 0.01) d.copy(ontoRoof ? nOld : nOld).multiplyScalar(ontoRoof ? -1 : 1); d.y = 0; d.normalize();
    const pos = V().copy(P).addScaledVector(d, 1.2); if (!ontoRoof) pos.addScaledVector(nOld, 0.6);
    if (ontoRoof) { // a wall right behind the roof edge (setback storey, taller neighbour): straight on up it
      const a = V().copy(pos).addScaledVector(UP, 0.8), b = V().copy(a).addScaledVector(d, 5), h = hit(a, b, null);
      if (h && h.k !== 'top' && h.k !== 'bot') { attach(face(h.s, h.k), b, d, v, UP); return; }
    }
    toNormal(pos, d, v, false);
  }
  function edge() {
    const rel = tmp.copy(P).sub(F.O), a = rel.dot(F.u), b = rel.dot(F.v);
    if (Math.abs(a) <= F.hu && Math.abs(b) <= F.hv) return;
    const overV = Math.abs(b) - F.hv > Math.abs(a) - F.hu, eOut = (overV ? F.v : F.u).clone().multiplyScalar(Math.sign(overV ? b : a)), axis = (overV ? F.u : F.v).clone();
    // clamp back onto the edge
    P.addScaledVector(eOut, -(Math.abs(overV ? b : a) - (overV ? F.hv : F.hu)));
    const ahead = V().copy(P).addScaledVector(eOut, 0.7);
    // 1) a coplanar neighbour carries straight on
    for (const s of Wd.query(ahead.x, ahead.z, 3, [])) {
      if (s === F.s || !attachable(s)) continue;
      const G2 = faceByNormal(s, F.n); if (!G2) continue;
      const r2 = V().copy(ahead).sub(G2.O); if (Math.abs(r2.dot(G2.n)) > 0.4 || Math.abs(r2.dot(G2.u)) > G2.hu || Math.abs(r2.dot(G2.v)) > G2.hv) continue;
      F = G2; P.copy(ahead).addScaledVector(F.n, -r2.dot(F.n)); return;
    }
    // 2) a protruding neighbour: turn into it (concave corner)
    const c0 = V().copy(P).addScaledVector(F.n, 0.8), c1 = V().copy(ahead).addScaledVector(F.n, 0.8).addScaledVector(eOut, 0.6), h = hit(c0, c1, F.s);
    if (h) { if (h.k === 'top') { exitOver(axis, eOut, F.n, true); return; } const nOld = F.n.clone(); attach(face(h.s, h.k), c1, Fw.clone(), v, nOld); return; }
    // 3) fold round this box (convex corner)
    if (eOut.y > 0.9) { exitOver(axis, eOut, F.n, true); return; }                 // over the top: onto the roof
    if (eOut.y < -0.9 && F.s.y0 < 1.2) { exitOver(axis, eOut, F.n, false); return; } // down to the street
    const G2 = faceByNormal(F.s, eOut); if (!G2) { fall(); return; }
    const nOld = F.n.clone(), along = Fw.dot(axis), out = Fw.dot(eOut);
    Fw.copy(axis).multiplyScalar(along).addScaledVector(nOld, -out).normalize();
    F = G2; P.addScaledVector(Fw, 0.25);
  }
  function fall(kick = 3) {
    const n = F.n.clone(), d = V().copy(Fw).multiplyScalar(v).addScaledVector(n, kick), sp = d.length();
    toNormal(V().copy(P).addScaledVector(n, 1.0), d.normalize(), sp, true);
  }
  R.jump = function () {
    if (!R.on) return;
    const n = F.n.clone(), d = V().copy(Fw).multiplyScalar(v * 0.9).addScaledVector(n, 11).addScaledVector(UP, 3), sp = d.length();
    toNormal(V().copy(P).addScaledVector(n, 1.2), d.normalize(), sp, true);
    // wall riding pays nothing: you could ride a wall forever
    G.Audio && G.Audio.jump && G.Audio.jump();
  };

  R.step = function (dt) {
    const Pl = G.Player, vc = Pl.vc; if (!vc || !A.ready) return false;
    R.coolT -= dt;
    if (R.on && (vc.pos.distanceToSquared(P) > 9 || G.Game.state !== 'play')) { R.on = false; A.active = false; F = null; R.coolT = 0.3; } // respawned / teleported / left the run
    if (!R.on) {
      if (R.coolT > 0 || Pl.dmg.wrecked || G.Game.state !== 'play' || vc.inWater) return false;
      const sp = vc.vel.length(); if (sp < 6) return false;
      const a = V().copy(vc.pos).addScaledVector(UP, 0.8), dir = V().copy(vc.vel).divideScalar(sp);
      const b = V().copy(a).addScaledVector(dir, (vc.hl || 2.2) + 0.6 + sp * dt * 1.5);
      const h = hit(a, b, null); if (!h || h.k === 'top') return false;
      const Fc = face(h.s, h.k); if (-vc.vel.dot(Fc.n) < 2.5) return false;               // just scraping along it
      if (Fc.k !== 'bot' && h.s.y1 < vc.pos.y + 1.4) return false;                           // a step you can drive up anyway
      attach(Fc, b, dir, sp * 0.94, UP);
      try { G.HUD.toast && R.hints++ < 2 && G.HUD.toast('WALL RIDE! [Q] JUMPS OFF'); } catch (e) {}
    }
    if (Pl.dmg.wrecked) { fall(1); return false; }
    // engine / brakes / nitro, as on the road
    const s = vc.stats || vc.s || {}, inp = vc.input;
    const top = (s.topSpeed || 60) * (vc.nitroActive ? 1.25 : 1), acc = s.accel || 11;
    const wantN = inp.nitro > 0.5 && vc.nitro > 0.02;
    vc.nitroActive = wantN; if (wantN) vc.nitro = Math.max(0, vc.nitro - dt); else vc.nitro = Math.min(vc.nitroMax, vc.nitro + dt * (s.nitroRegen || 0.12));
    v += (inp.throttle * acc * (v < top ? 1 : 0) + (wantN ? (s.nitroAccel || 9) : 0) - inp.brake * (s.brake || 26) * 0.7 - 0.0006 * v * v) * dt;
    v += Fw.dot(UP) * -G.GRAVITY * 0.45 * dt;                                                 // climbing costs speed, diving gains it
    v = M.clamp(v, 0, top * 1.2);
    // steering turns the car about the surface normal
    X.crossVectors(Fw, F.n); Fw.addScaledVector(X, (inp.steer || 0) * Math.min(2.4, 0.7 + v * 0.05) * dt); Fw.addScaledVector(F.n, -Fw.dot(F.n)).normalize();
    // too slow on a wall or the ceiling: gravity wins
    if (F.n.y < 0.7) { R.stallT = v < (F.n.y < -0.7 ? 9 : 5) ? R.stallT + dt : 0; if (R.stallT > 0.5) { fall(); G.HUD.toast && G.HUD.toast('TOO SLOW - YOU FELL OFF'); return false; } }
    // move; run into something sticking out of this surface -> turn onto it
    P.addScaledVector(Fw, v * dt); R.dist += v * dt;
    const c0 = V().copy(P).addScaledVector(F.n, 0.8), c1 = V().copy(c0).addScaledVector(Fw, 2.4), h = hit(c0, c1, F.s);
    if (h) { if (h.k === 'top') exitOver(V().crossVectors(F.n, UP).normalize(), UP, F.n, true); else attach(face(h.s, h.k), c1, Fw.clone(), v, F.n.clone()); }
    if (R.on) edge();
    if (!R.on) return false;
    // write the controller state so the HUD, audio, police and streaming see a sane car
    vc.pos.copy(P); vc.vel.copy(Fw).multiplyScalar(v);
    const hz = Math.hypot(Fw.x, Fw.z); if (hz > 0.2) vc.heading = Math.atan2(Fw.x, Fw.z);
    vc.grounded = true; vc.airTime = 0; vc.flipped = false; vc.yawRate = 0; vc.drifting = false;
    return true;
  };
  // pose the car on the surface (after applyVisual, which only knows yaw / pitch / roll)
  R.visual = function (vis) {
    if (!R.on || !vis || !vis.root) return;
    X.crossVectors(F.n, Fw).normalize(); Mx.makeBasis(X, F.n, Fw);
    vis.root.position.copy(P); vis.root.quaternion.setFromRotationMatrix(Mx); vis.root.updateMatrixWorld(true);
    if (vis.blobMat) vis.blobMat.opacity = 0;
  };
  // chase camera that turns with the surface, then blends back into the normal one
  const camPos = V(), camUp = V().copy(UP), camQ = new THREE.Quaternion(), fq = new THREE.Quaternion(), fp = V();
  let camLive = false;
  R.camera = function (dt) {
    const cam = G.CameraRig.cam;
    if (R.on) {
      const want = V().copy(P).addScaledVector(Fw, -8.5).addScaledVector(F.n, 3.2);
      if (!camLive) { camPos.copy(cam.position); camUp.copy(cam.up); camLive = true; }
      camPos.lerp(want, 1 - Math.exp(-dt * 9)); camUp.lerp(F.n, 1 - Math.exp(-dt * 5)).normalize();
      cam.position.copy(camPos); cam.up.copy(camUp);
      cam.lookAt(P.x + Fw.x * 6 + F.n.x * 1.2, P.y + Fw.y * 6 + F.n.y * 1.2, P.z + Fw.z * 6 + F.n.z * 1.2);
      camQ.copy(cam.quaternion); return;
    }
    if (camLive) { camLive = false; cam.up.set(0, 1, 0); }
    if (R.blendT > 0) { // ease from the last wall view into the normal chase view
      R.blendT -= dt; const k = 1 - Math.max(0, R.blendT) / 0.45, e = k * k * (3 - 2 * k);
      fp.copy(cam.position); fq.copy(cam.quaternion);
      cam.position.lerpVectors(camPos, fp, e); cam.quaternion.slerpQuaternions(camQ, fq, e);
    }
  };
  R.hints = 0;
  // plug into the anti-gravity hooks
  const st = A.step, vi = A.visual, ca = A.camera;
  A.step = dt => R.step(dt) || st(dt);
  A.visual = vis => { vi(vis); R.visual(vis); };
  A.camera = dt => { ca(dt); R.camera(dt); };
  A.jump = R.jump;
  const follow = G.CameraRig.follow; // the normal chase camera must never inherit a sideways up vector
  G.CameraRig.follow = function (vc, dt) { if (!R.on) G.CameraRig.cam.up.set(0, 1, 0); return follow.call(G.CameraRig, vc, dt); };
  return R;
})();
