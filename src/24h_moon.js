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
  G.GRAVITY = 8.8; // low gravity: long floaty jumps over the craters
  const ec = G.Economy.add; G.Economy.add = function (amount, label, color) { return ec.call(G.Economy, amount > 0 && label !== 'SOLD' ? amount * 1.5 : amount, label, color); }; // money is easier up here
  G.Materials.common && (G.Materials.common.uGrey.value = 1);
  { const ob = G.Materials.ground.onBeforeCompile; G.Materials.ground.onBeforeCompile = sh => { ob(sh); sh.uniforms.uGrey = G.Materials.common.uGrey;
    sh.fragmentShader = 'uniform float uGrey;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(l * 1.04, l * 1.03, l), uGrey); }'); };
    G.Materials.ground.customProgramCacheKey = () => 'groundMoon'; }

  // sky: black, stars, a hard white sun, the Earth hanging over the horizon
  const sky = G.Sky, su = sky.update, BLACK = new THREE.Color('#000000'), HOR = new THREE.Color('#0b0d14'), GND = new THREE.Color('#1a1a1c'), FOG = new THREE.Color('#06070b');
  sky.update = function (dt, focus) {
    sky.mode = 'fixed'; sky.hour = 14.5;
    su.call(sky, dt, focus);
    const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(BLACK); u.uHorizon.value.copy(HOR); u.uGround.value.copy(GND); u.uCloud.value = 0; u.uStars.value = 1; u.uNight.value = 1; u.uGlow.value.set(0, 0, 0); u.uBandA.value = 0; }
    sky.fog.color.copy(FOG); sky.fog.near = 260; sky.fog.far = 900;
    sky.hemi.color.set('#b8bcc8'); sky.hemi.groundColor.set('#3a3a40'); sky.hemi.intensity = 0.55;
    sky.sun.color.set('#ffffff'); sky.sun.intensity = 2.6;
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
    MO.earth = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.MeshBasicMaterial({ map: earthTex(), fog: false }));
    MO.earth.rotation.set(0.4, 0.6, 0.2); MO.earth.renderOrder = -998; scene.add(MO.earth);
    if (G.Water && G.Water.mesh && G.Water.mesh.material && G.Water.mesh.material.color) G.Water.mesh.material.color.set('#3a4048');
  };

  // ------------------------------------------------------------ blocks: craters + sparse moon-base modules
  const C = G.City, WAdd = o => G.World.add(o);
  function crater(cx, cz, R, h) { // a ring of rim ramps: up the outside, down the inside, so you can launch over it from either side
    const N = Math.max(10, Math.round(R * 0.9)), Lo = 7, Li = 4, w = (TAU * R / N) * 1.12;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU, ux = Math.cos(a), uz = Math.sin(a), rot = Math.atan2(-ux, -uz);
      G.CityBlocks.addRamp(cx + ux * (R + Lo / 2), cz + uz * (R + Lo / 2), rot, Lo, w, C.CURB, h, 1, k % 2 ? '#8a8a90' : '#7e7e84');
      G.CityBlocks.addRamp(cx + ux * (R - Li / 2), cz + uz * (R - Li / 2), rot, Li, w * 0.9, h, C.CURB, 1, '#5a5a60');
    }
    MO.craters = (MO.craters || 0) + 1;
  }
  function module(ctx, rng, x, z) { // a moon-base cluster: domed habitat, a tall cylinder, an antenna mast
    const fb = ctx.fb, r = rng.range(7, 11);
    fb.facade(0, 3, 3, 1); fb.color('#e4e6ea');
    for (let k = 0; k < 5; k++) { const a0 = (k / 5) * Math.PI / 2, a1 = ((k + 1) / 5) * Math.PI / 2; fb.cyl(x, C.CURB + Math.sin(a0) * r, z, r * Math.cos(a0), Math.sin(a1) * r - Math.sin(a0) * r, 18, true, k === 4 ? 0.01 : r * Math.cos(a1)); }
    WAdd({ kind: 'cyl', cx: x, cz: z, r: r * 0.92, y0: 0, y1: C.CURB + r * 0.85, surf: 'roof' });
    const tx = x + rng.pick([-1, 1]) * (r + 6), tz = z + rng.range(-4, 4), tr = rng.range(3, 4.5), th = rng.range(12, 22);
    fb.color('#cfd3d8'); fb.cyl(tx, C.CURB, tz, tr, th, 14, true); fb.color('#3dff8a'); fb.cyl(tx, C.CURB + th - 1.2, tz, tr + 0.15, 0.5, 14, false);
    WAdd({ kind: 'cyl', cx: tx, cz: tz, r: tr, y0: 0, y1: C.CURB + th, surf: 'roof' });
    fb.color('#9aa0a8'); fb.cyl(x - (tx - x) * 0.6, C.CURB, z + r * 0.7, 0.25, 14, 6, true);
    ctx.beacons && ctx.beacons.push([x - (tx - x) * 0.6, C.CURB + 14.3, z + r * 0.7]);
  }
  MO.fill = function (ctx, b, rng) {
    const lx = C.LXI, lz = C.LZI;
    if (rng.chance(0.45)) module(ctx, rng, b.cx + rng.range(-lx + 20, lx - 20), b.cz + rng.range(-lz + 14, lz - 14));
    else crater(b.cx + rng.range(-lx + 30, lx - 30), b.cz, rng.range(14, Math.min(22, lz - 9)), rng.range(2.4, 3.6));
    if (rng.chance(0.35)) crater(b.cx + (rng.chance(0.5) ? -1 : 1) * (lx - 20), b.cz + rng.range(-6, 6), rng.range(9, 12), rng.range(2, 2.8));
  };
  return MO;
})();
