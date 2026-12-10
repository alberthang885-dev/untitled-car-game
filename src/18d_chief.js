// ---------------------------------------------------------------------------
// THE CHIEF (v2.6.3). From wanted 15 the chief of police takes over the radio
// (his portrait: 23_hud.js WHO.chief). At wanted 35 he comes after you himself
// in the CHIMERA MONSTROSITY (15h_chimera.js): two machine guns, a cannon, rocket
// pods, chainsaws and rocket boosters. Wreck it and he just brings it back.
// Reach wanted 40 and he gives up: he pulls up, hands you the keys, and the
// truck is yours (achievement 'chimera', 23c_achievements.js).
// Story maps (Nubthong's places, the moon, the Switch) keep their own voices.
// ---------------------------------------------------------------------------
G.Chief = (() => {
  const C = { unit: null, said: 0, respawnT: 0, scene: null };
  const story = () => G.MAP === 'thai' || G.MAP === 'moon' || G.MAP === 'nswitch';
  C.onRadio = () => !story() && G.Police.level >= 15;
  const GOLD = '#ffd24a';
  const LINES = [
    [15, 'THIS IS THE CHIEF.', "I'M TAKING OVER THIS FREQUENCY"],
    [20, 'YOU THINK THIS IS A GAME?', 'EVERY UNIT IN THE COUNTY IS ON YOU'],
    [25, 'I MISSED LUNCH FOR THIS.', 'NOBODY MAKES ME MISS LUNCH'],
    [30, 'FINE. YOU WANT A WAR?', 'SOMEBODY GET MY TRUCK OUT OF THE GARAGE'],
    [35, "THAT'S IT. I'M COMING.", "I'LL CHASE YOU DOWN PERSONALLY"],
    [37, 'HOLD STILL!', 'THIS TRUCK COST MORE THAN YOUR HOUSE'],
    [39, 'HOW ARE YOU STILL DRIVING?!', 'NOBODY HAS EVER GOT THIS FAR'],
  ];
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  C.reset = function () { C.unit = null; C.said = 0; C.respawnT = 0; C.busy = false; };
  // the 'wanted' event: radio lines, and the hand-over at 40
  C.onWanted = function (lv) {
    if (story() || G.Game.state !== 'play' || (G.Tutorial && G.Tutorial.active)) return;
    if (lv < C.said) C.said = 0;
    if (lv >= 40) { C.said = 40; if (!C.busy) C.handOver(); return; }
    let say = null; for (const L of LINES) if (lv >= L[0] && C.said < L[0]) say = L; // only the newest line (a jump of several levels used to queue them all)
    if (say) { C.said = say[0]; setTimeout(() => G.HUD.comic && G.Game.state === 'play' && G.HUD.comic(say[1], say[2], GOLD, 4200, 'chief'), 900); }
  };

  // ---- the boss truck: a police unit of type 'chief' (18a_police.js spawns, steers and collides it)
  function spawn(player) {
    const u = G.Police.trySpawn(player, 'chief'); if (!u) return null;
    u.boss = true; u.mg = { t: 2, burst: 0, n: 0 }; u.cannonT = 4; u.podT = 6; u.pod = 0; u.sawT = 0;
    G.HUD.toast && G.HUD.toast("THE CHIEF'S TRUCK IS COMING");
    return u;
  }
  C.update = function (dt, player) {
    const P = G.Police, W = P.wanted();
    if (C.unit && !P.units.includes(C.unit)) C.unit = null;
    const want = !story() && W >= 35 && !C.busy && G.Game.state === 'play';
    if (!want) { if (C.unit && !C.busy && (W < 35 || story())) { C.unit.dmg.wrecked = true; C.unit.deadT = 99; } return; }
    if (C.unit && C.unit.dmg.wrecked) { // wrecked: an achievement, and he comes back in a while
      if (!C.unit.wreckSeen) { C.unit.wreckSeen = true; C.respawnT = 25; G.Achievements && G.Achievements.unlock('chiefwreck'); { const c = G.Save.data.cnt; c.chief = (c.chief || 0) + 1; G.Save.save(); if (c.chief >= 3) G.Achievements && G.Achievements.unlock('chief3'); } G.HUD.comic && G.HUD.comic('MY TRUCK!', "I'M GETTING ANOTHER ONE", GOLD, 3800, 'chief'); }
      C.unit = null;
    }
    C.respawnT -= dt;
    if (!C.unit && C.respawnT <= 0) { C.unit = spawn(player); C.respawnT = 3; }
    const u = C.unit; if (!u) return;
    const vc = u.vc, d = Math.hypot(vc.pos.x - player.pos.x, vc.pos.z - player.pos.z);
    if (d > 330 && !G.CameraRig.inView(vc.pos.x, 1, vc.pos.z)) { G.Police.removeUnit(u); C.unit = null; C.respawnT = 2; return; } // lost him: he takes a short cut
    weapons(u, player, dt, d);
  };

  // ---- his arsenal, all aimed at you
  function weapons(u, player, dt, d) {
    const spec = u.v.spec || {}, vc = u.vc, S = G.Specials, p = player.pos;
    if (spec.chains) for (const c of spec.chains) { c.t += dt * (6 + vc.speed * 0.5); G.VehicleFactory.chainStep(c, c.t); }
    if (!spec.guns || !S || !S.aimGun) return;
    const tgt = { x: p.x, y: p.y + 0.7, z: p.z }, shot = from => G.World.segmentHit(from.x, from.y, from.z, tgt.x, tgt.y, tgt.z, 0.5) >= 1;
    const dm = player.dmgModel;
    u.mg.t -= dt; u.cannonT -= dt; u.podT -= dt;
    for (const g of spec.guns) {
      const err = S.aimGun(g, vc, p.x, p.z, g.kind === 'mg' ? 4 : 1.6, dt);
      if (g.kind === 'mg' && u.mg.t <= 0 && d < 70 && err < 0.25) { // bursts from both roof guns
        g.fireT -= dt; if (g.fireT > 0) continue; g.fireT = 0.09;
        const m = S.muzzleOf(g); if (!shot(m)) continue;
        const miss = Math.min(0.85, 0.35 + player.speed * 0.012), hx = tgt.x + G.rand.range(-1, 1) * (1 + miss * 3), hz = tgt.z + G.rand.range(-1, 1) * (1 + miss * 3);
        S.tracer(m, { x: hx, y: tgt.y, z: hz }); G.FX.impactSparks(hx, tgt.y, hz, 0, 1, 3);
        if (Math.random() > miss && dm) dm.hurt(0.0045);
        if (G.Audio && G.Audio.pop && Math.random() < 0.35) G.Audio.pop();
        if (++u.mg.n > 26) { u.mg.n = 0; u.mg.t = G.rand.range(2.2, 3.4); }
      }
      if (g.kind === 'cannon' && u.cannonT <= 0 && d > 14 && d < 110 && err < 0.12) {
        const m = S.muzzleOf(g); if (!shot(m)) { u.cannonT = 0.5; continue; }
        G.Threats.fire(m.x, m.y, m.z, 'shell', 2.2); u.cannonT = G.rand.range(6, 8);
        G.FX.impactSparks(m.x, m.y, m.z, 0, 1, 8);
      }
      if (g.kind === 'rocket' && u.podT <= 0 && d > 18 && d < 130 && err < 0.4) {
        const m = S.muzzleOf(g); if (!shot(m)) continue;
        G.Threats.fire(m.x, m.y, m.z, 'rocket', 2.0);
        if (++u.pod >= 6) { u.pod = 0; u.podT = G.rand.range(9, 12); } else u.podT = 0.28; // a volley of six, alternating pods
      }
    }
    // chainsaws: anything right in front of the truck gets cut
    const fx = Math.sin(vc.heading), fz = Math.cos(vc.heading), bx = vc.pos.x + fx * (vc.hl + 1.6), bz = vc.pos.z + fz * (vc.hl + 1.6);
    if (Math.hypot(p.x - bx, p.z - bz) < 2.8 && Math.abs(p.y - vc.pos.y) < 2) {
      u.sawT -= dt; if (dm) dm.hurt(0.09 * dt);
      if (u.sawT <= 0) { u.sawT = 0.07; G.FX.impactSparks(bx, vc.pos.y + 0.8, bz, -fx, -fz, 6); G.CameraRig && G.CameraRig.shake && G.CameraRig.shake(0.12); }
    }
  }

  // ---- wanted 40: he gives up and hands over the keys
  C.handOver = function () {
    const Gm = G.Game, Pl = G.Player, vc = Pl.vc; if (!vc || Gm.state !== 'play') return;
    const first = !(G.Achievements && G.Achievements.has('chimera'));
    const Po = G.Police; for (const u of Po.units.slice()) Po.removeUnit(u); G.Threats.reset(); G.Traps && G.Traps.reset(); Po.calm = true; C.unit = null; C.busy = true; // everyone stands down; the level stays on screen
    if (!first) { G.HUD.comic && G.HUD.comic('YOU AGAIN?!', 'KEEP THE TRUCK. JUST LEAVE MY TOWN', GOLD, 4200, 'chief'); setTimeout(() => { C.busy = false; }, 30000); return; }
    const scene = Gm.scene, def = G.Vehicles.get('chimera');
    const v = G.VehicleFactory.build(def, { paint: def.paint, livery: 'none', accent: def.accent }, { detail: 1, interior: false, uniqueLights: true });
    v.root.remove(v.blob); scene.add(v.root); C.truck = v;
    // put you on the road, facing down the lane with the most room: he drives up that lane to meet you
    const ln = G.City.nearestLane(vc.pos.x, vc.pos.z), L = (ln.edge && ln.edge.L) || 100, ahead = L - (ln.s || 0), behind = ln.s || 0;
    const hd = ahead >= behind ? ln.heading : ln.heading + Math.PI, room = Math.max(ahead, behind);
    vc.reset(ln.x, G.World.groundHeight(ln.x, ln.z, vc.pos.y + 5, 60), ln.z, hd); vc.vel.set(0, 0, 0); Pl.visual.root.position.copy(vc.pos); Pl.visual.root.rotation.set(0, hd, 0, 'YXZ');
    const base = vc.pos.clone(), fx = Math.sin(hd), fz = Math.cos(hd), far = M.clamp(room - 6, 30, 60);
    const from = V3(base.x + fx * far, 0, base.z + fz * far), to = V3(base.x + fx * 13, 0, base.z + fz * 13), face = hd + Math.PI;
    // the keys: a gold ring and a blade that arc from the cab to your car
    const keys = new THREE.Group(), gold = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    keys.add(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 6, 14), gold)); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.03), gold); b.position.y = -0.42; keys.add(b); }
    keys.scale.setScalar(1.6); keys.visible = false; scene.add(keys);
    Gm.state = 'cine'; Pl.enabled = false; vc.vel.set(0, 0, 0);
    G.HUD.comic && G.HUD.comic('ALL UNITS, STAND DOWN.', 'I NEED A WORD WITH THIS ONE', GOLD, 4200, 'chief');
    let t = 0, asked = false; const cam = G.CameraRig.cam, cab = V3();
    G.Cine = dt => {
      t += dt;
      vc.vel.set(0, 0, 0); Pl.visual.root.position.copy(vc.pos);
      const k = M.clamp01(t / 3.6), e = 1 - Math.pow(1 - k, 3), x = M.lerp(from.x, to.x, e), z = M.lerp(from.z, to.z, e);
      v.root.position.set(x, G.World.groundHeight(x, z, base.y + 4), z); v.root.rotation.set(t < 3.6 ? -0.03 * (1 - k) : 0, face, 0, 'YXZ');
      const spd = 42 * (1 - k) * (1 - k); for (const w of v.wheels) if (w.spin) w.spin.rotation.x += spd / (def.body.wheelR || 0.7) * dt;
      v.plume && (v.plume.group.visible = t < 2.2); // boosters on as he arrives, off as he brakes
      if (v.lights.police) { const f = Math.sin(t * 13) > 0; v.lights.police[0].color.setRGB(1, 0.1, 0.1).multiplyScalar(f ? 7 : 0.4); v.lights.police[1].color.setRGB(0.15, 0.3, 1).multiplyScalar(f ? 0.4 : 7); }
      if (v.spec.chains) for (const c of v.spec.chains) { c.t += dt * 6 * (1 - k); G.VehicleFactory.chainStep(c, c.t); }
      if (v.spec.guns) for (const g of v.spec.guns) g.yaw.rotation.y = M.damp(g.yaw.rotation.y, t > 4 ? Math.sin(t * 0.7 + g.muzzle[2]) * 0.3 : 0, 2, dt); // the guns look away: he's done
      // the key toss
      const kt = (t - 5.2) / 1.1;
      if (kt > 0 && kt < 1) {
        v.root.updateMatrixWorld(true); cab.set(0.9, 3.2, 1.6).applyMatrix4(v.root.matrixWorld);
        keys.visible = true; keys.position.set(M.lerp(cab.x, vc.pos.x, kt), M.lerp(cab.y, vc.pos.y + 1.4, kt) + Math.sin(kt * Math.PI) * 3.2, M.lerp(cab.z, vc.pos.z, kt));
        keys.rotation.set(kt * 9, kt * 4, 0);
      } else if (kt >= 1 && keys.visible) { keys.visible = false; G.FX.impactSparks(vc.pos.x, vc.pos.y + 1.4, vc.pos.z, 0, 1, 14); G.Audio && G.Audio.cash && G.Audio.cash(); }
      // camera: down the road behind your car, drifting a little to the side, looking at the truck (the road is the one clear line)
      const sw = Math.sin(t * 0.35) * 0.22, back = 11 - Math.min(t, 6) * 0.4, ca = hd + Math.PI + sw;
      cam.position.set(base.x + Math.sin(ca) * back, base.y + 3.4 + Math.min(t, 6) * 0.25, base.z + Math.cos(ca) * back); cam.up.set(0, 1, 0);
      cam.lookAt(M.lerp(base.x, v.root.position.x, 0.6), base.y + 2.2, M.lerp(base.z, v.root.position.z, 0.6)); cam.updateMatrixWorld();
      if (t > 6.6 && !asked) { asked = true; talk(); }
    };
    function talk() {
      G.Thai.say({ who: 'chief', name: 'THE CHIEF', frame: '#d8261e', car: true, carId: 'chimera', carName: 'CHIMERA MONSTROSITY', carSub: 'Slow, nearly unbreakable, and armed with everything.',
        text: '"Forty. FORTY. Thirty years on the force and nobody ever got to forty.<br>I\'m too old for this. You want my truck so bad? Take it. Here are the keys.<br>Now please... just leave my town alone."',
        btn: 'TAKE THE KEYS', done: () => {
          G.Cine = null; scene.remove(v.root); scene.remove(keys);
          Gm.state = 'play'; Pl.enabled = true; Gm.last = performance.now();
          G.Achievements && G.Achievements.unlock('chimera');
          G.Player.setCar('chimera'); // he means it: you drive off in it
          G.Police.clear(); G.Police.calm = false; C.said = 0; C.busy = false; // the chase is over: the wanted level drops to zero
        } });
    }
  };
  G.events.on('wanted', e => C.onWanted(e.level));
  return C;
})();
