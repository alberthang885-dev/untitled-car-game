// ---------------------------------------------------------------------------
// DAMAGE — soft-body-style crash damage for any vehicle visual:
//  * panels (bumpers, hood, trunk, doors, shell) dent per-vertex around the
//    impact with crumple noise, capped so cars fold rather than explode;
//  * battered panels tear off and tumble away as physics debris;
//  * lights, mirrors, wings, plates, exhausts snap off; glass shatters;
//  * wheels bend (car pulls to one side) and can come off and roll away;
//  * engine health drives smoke -> black smoke -> fire -> explosion -> wreck.
// ---------------------------------------------------------------------------
G.Damage = (() => {
  const D = { debris: [] };
  const inv = new THREE.Matrix4(), P = new THREE.Vector3(), Dir = new THREE.Vector3(), tmp = new THREE.Vector3(), tv = new THREE.Vector3(), ZERO = new THREE.Vector3();
  const hash = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
  const DETACH = { bumperF: 1.0, bumperR: 1.0, hood: 1.4, trunk: 1.4, doorL: 1.6, doorR: 1.6 };

  // ------------------------------------------------------------ debris
  D.spawn = function (obj, vel, ang, opts = {}) {
    obj.updateWorldMatrix(true, false);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    obj.matrixWorld.decompose(p, q, s);
    if (obj.parent) obj.parent.remove(obj);
    obj.position.copy(p); obj.quaternion.copy(q); obj.scale.copy(s);
    obj.visible = true;
    G.Game.scene.add(obj);
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    D.debris.push({ obj, vel: vel.clone(), w: ang.clone(), r: opts.radius || 0.3, life: 0, rest: 0, wheel: !!opts.wheel, dispose: !!opts.dispose });
    if (D.debris.length > 70) removeDebris(D.debris.shift());
  };
  function removeDebris(d) {
    G.Game.scene.remove(d.obj);
    if (d.dispose) d.obj.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  }
  const dq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  D.update = function (dt) {
    for (let i = D.debris.length - 1; i >= 0; i--) {
      const d = D.debris[i], o = d.obj;
      d.life += dt;
      if (d.rest < 2) {
        d.vel.y -= G.GRAVITY * dt;
        const nx = o.position.x + d.vel.x * dt, nz = o.position.z + d.vel.z * dt;
        let blocked = false;
        for (const s of G.World.query(nx, nz, 0)) if (G.World.contains(s, nx, nz) && G.World.topAt(s, nx, nz) > o.position.y + 0.2 && s.y0 < o.position.y + 0.5) { blocked = true; break; }
        if (blocked) { d.vel.x *= -0.3; d.vel.z *= -0.3; d.w.multiplyScalar(0.7); } else { o.position.x = nx; o.position.z = nz; }
        o.position.y += d.vel.y * dt;
        const gh = G.World.groundHeight(o.position.x, o.position.z, o.position.y + 0.5) + d.r * 0.5;
        if (o.position.y < gh) {
          o.position.y = gh;
          if (d.vel.y < -2.5) { d.vel.y *= -0.3; d.vel.x *= 0.8; d.vel.z *= 0.8; d.w.multiplyScalar(0.7); if (d.wheel) G.Audio && G.Audio.thud(0.1); }
          else {
            d.vel.y = 0;
            const fr = d.wheel ? 0.35 : 3.5;
            d.vel.x *= 1 - Math.min(1, fr * dt); d.vel.z *= 1 - Math.min(1, fr * dt);
            if (d.wheel) d.w.crossVectors(up, d.vel).divideScalar(d.r); else d.w.multiplyScalar(1 - Math.min(1, 4 * dt));
          }
        }
        const wl = d.w.length();
        if (wl > 1e-3) { dq.setFromAxisAngle(tmp.copy(d.w).divideScalar(wl), wl * dt); o.quaternion.premultiply(dq); }
        if (d.vel.lengthSq() < 0.04 && o.position.y - gh < 0.05) d.rest += dt; else d.rest = 0;
      }
      if (d.life > 45) { o.scale.multiplyScalar(1 - Math.min(1, dt * 2)); if (o.scale.x < 0.05) { removeDebris(d); D.debris.splice(i, 1); } }
    }
  };
  D.clearAll = function () { for (const d of D.debris) removeDebris(d); D.debris.length = 0; };

  // ------------------------------------------------------------ damage model
  class Model {
    constructor(visual, vc, opts = {}) {
      this.v = visual; this.vc = vc; this.armor = opts.armor || 1; this.dur = opts.durability || 1; this.traffic = !!opts.traffic;
      this.health = 1; this.burning = false; this.burnT = 0; this.wrecked = false; this.cut = 0;
      this.panels = visual.panels.map((p, i) => {
        const pos = p.mesh.geometry.attributes.position;
        return { ...p, orig: pos.array.slice(), dmg: 0, attached: true, id: i };
      });
      // the dark inner shell dents like a panel (it never tears off), and the cabin + wheel wells get shoved inward,
      // so a crushed panel never has the black inside poking out through it
      const shellM = visual.chassis && visual.chassis.getObjectByName('shell');
      if (shellM) this.panels.push({ name: 'shell', kind: 'shell', mesh: shellM, orig: shellM.geometry.attributes.position.array.slice(), dmg: 0, attached: true, id: this.panels.length });
      this.inner = visual.chassis ? visual.chassis.children.filter(o => o.userData.inner).map(o => ({ mesh: o, orig: o.position.clone() })) : [];
      this.parts = visual.parts.filter(m => !m.userData.inner).map(m => {
        const mat = m.material;
        const light = mat === visual.lights.head || mat === visual.lights.tail || (visual.lights.police && visual.lights.police.includes(mat));
        const thr = light ? 4 : mat === G.Materials.chrome ? 11 : mat === G.Materials.carbon ? 7 : 8;
        return { mesh: m, light, thr, attached: true };
      });
      const nW = (visual && visual.wheels && visual.wheels.length) || 4; this.wheelDmg = Array(nW).fill(0); this.bent = Array(nW).fill(0); this.missing = Array(nW).fill(false); // six-wheelers too
      this.pull = 0; this.glassBroken = 0;
      const b = visual.def.body;
      this.engineZ = b.L * 0.32 * (visual.def.parts && visual.def.parts.wing === 'big' ? -1 : 1);
      this.engineY = (b.belt[0] + b.belt[1]) / 2;
    }
    powerFactor() {
      if (this.wrecked) return 0;
      let f = this.health > 0.55 ? 1 : 0.4 + this.health;
      if (this.cut > 0) f *= 0.15;
      return f;
    }
    get missingCount() { return this.missing.filter(Boolean).length; }

    // wp: world point, wn: world direction INTO the car, energy ~ impact speed (m/s)
    hit(wp, wn, energy, src) {
      const e = Math.max(0, energy - 3.5) / this.armor;
      if (e <= 0) return 0;
      if (this.vc) { const r = this.v.root, vc = this.vc; r.position.copy(vc.pos); r.rotation.set(-vc.pitch, vc.heading, -vc.roll, 'YXZ'); }
      this.v.root.updateWorldMatrix(true, true);
      const ch = this.v.chassis;
      inv.copy(ch.matrixWorld).invert();
      P.copy(wp).applyMatrix4(inv); Dir.copy(wn).transformDirection(inv);
      const R = 0.55 + Math.min(1.1, e * 0.045), depth = Math.min(0.42, e * 0.017);
      const vel = this.vc ? this.vc.vel : (this._vel || ZERO);
      for (const pn of this.panels) {
        if (!pn.attached) continue;
        const near = this.deform(pn, R, depth);
        if (!near) continue;
        if (pn.kind === 'glass') { if (e > 6) this.shatter(pn); continue; }
        const thr = DETACH[pn.name];
        if (thr && pn.dmg > thr && e > 8 && Math.random() < 0.7) this.detachPanel(pn, vel, Dir);
      }
      for (const q of this.inner) {
        const m = q.mesh, d = m.position.distanceTo(P), reach = R + 0.35; if (d > reach) continue;
        const f = 1 - d / reach; m.position.addScaledVector(Dir, depth * f * 1.5);
        tv.subVectors(m.position, q.orig); if (tv.length() > 0.6) m.position.copy(q.orig).addScaledVector(tv.normalize(), 0.6);
      }
      for (const pt of this.parts) {
        if (!pt.attached) continue;
        if (pt.mesh.position.distanceTo(P) < R + 0.3 && e > pt.thr) this.detachPart(pt, vel);
      }
      this.v.wheels.forEach((w, i) => {
        if (this.missing[i]) return;
        if (w.pivot.position.distanceTo(P) < 1.0) {
          this.wheelDmg[i] += e;
          this.bent[i] = M.clamp(this.wheelDmg[i] * 0.005, 0, 0.28) * (hash(i + 7) > 0.5 ? 1 : -1);
          if (this.wheelDmg[i] > 42 && e > 13) this.detachWheel(i, vel);
        }
      });
      this.pull = (this.bent[0] - this.bent[1]) * 0.6 + (this.missing[0] ? 0.25 : 0) - (this.missing[1] ? 0.25 : 0);
      const late = G.Player && this === G.Player.dmg && G.Police && G.Police.crashMul ? G.Police.crashMul(src) : 1; // player: tougher overall; walls stay soft, police hits grow with wanted
      this.health = Math.max(0, this.health - (G.time < (this.graceT || 0) ? 0 : e * 0.0075 / this.dur * late)); // 2 s of grace after a Second Life
      if (e > 6) { G.Audio && G.Audio.crunch(Math.min(1, e / 30)); }
      if (this.health <= 0 && !this.burning && !this.tryRevive()) { this.burning = true; this.burnT = 4; }
      G.events.emit('damage', { model: this, energy: e, health: this.health });
      return e;
    }
    deform(pn, R, depth) {
      const geo = pn.mesh.geometry, a = geo.attributes.position.array, o = pn.orig;
      const sk = pn.kind === 'shell' ? 1.3 : 1; // the inner shell gives a little more than the skin, so it stays behind it
      const R2 = R * R, maxD = 0.62 * sk; let hit = 0;
      for (let i = 0; i < a.length; i += 3) {
        const dx = a[i] - P.x, dy = a[i + 1] - P.y, dz = a[i + 2] - P.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2) continue;
        let f = 1 - Math.sqrt(d2) / R; f = f * f * (3 - 2 * f);
        const h = hash(i + pn.id * 977), amt = depth * f * (0.7 + 0.6 * h) * sk;
        a[i] += Dir.x * amt + (hash(i + 1.3) - 0.5) * amt * 0.7;
        a[i + 1] += Dir.y * amt + (hash(i + 2.7) - 0.5) * amt * 0.7 - amt * 0.12;
        a[i + 2] += Dir.z * amt + (hash(i + 4.1) - 0.5) * amt * 0.7;
        const ox = a[i] - o[i], oy = a[i + 1] - o[i + 1], oz = a[i + 2] - o[i + 2], od = Math.hypot(ox, oy, oz);
        if (od > maxD) { const k = maxD / od; a[i] = o[i] + ox * k; a[i + 1] = o[i + 1] + oy * k; a[i + 2] = o[i + 2] + oz * k; }
        if (a[i + 1] < 0.06) a[i + 1] = 0.06;
        hit++;
      }
      if (hit) {
        pn.dmg += depth * Math.min(1, hit / (a.length / 3) * 3) * 4;
        geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
      }
      return hit;
    }
    shatter(pn) {
      pn.attached = false;
      pn.mesh.geometry.computeBoundingBox();
      const c = pn.mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(pn.mesh.matrixWorld);
      pn.mesh.visible = false;
      G.FX && G.FX.glass(c.x, c.y, c.z, this.vc ? this.vc.vel : null);
      G.Audio && G.Audio.glass();
      this.glassBroken++;
    }
    detachPanel(pn, vel, dirLocal) {
      pn.attached = false;
      const geo = pn.mesh.geometry; geo.computeBoundingBox();
      const c = geo.boundingBox.getCenter(new THREE.Vector3());
      geo.translate(-c.x, -c.y, -c.z); pn.mesh.position.add(c);
      const out = tmp.copy(dirLocal).negate().transformDirection(this.v.chassis.matrixWorld);
      const v = new THREE.Vector3(vel.x * 0.75 + out.x * 2 + G.rand.range(-1.5, 1.5), 2 + G.rand.range(0, 3), vel.z * 0.75 + out.z * 2 + G.rand.range(-1.5, 1.5));
      D.spawn(pn.mesh, v, new THREE.Vector3(G.rand.range(-5, 5), G.rand.range(-5, 5), G.rand.range(-5, 5)), { radius: 0.35, dispose: true });
      G.Audio && G.Audio.clank();
    }
    detachPart(pt, vel) {
      pt.attached = false;
      if (pt.light) { const w = tmp.copy(pt.mesh.position).applyMatrix4(this.v.chassis.matrixWorld); G.FX && G.FX.glass(w.x, w.y, w.z, vel, 8); }
      const v = new THREE.Vector3(vel.x * 0.7 + G.rand.range(-2, 2), 1.5 + G.rand.range(0, 3), vel.z * 0.7 + G.rand.range(-2, 2));
      D.spawn(pt.mesh, v, new THREE.Vector3(G.rand.range(-9, 9), G.rand.range(-9, 9), G.rand.range(-9, 9)), { radius: 0.12, dispose: true });
    }
    detachWheel(i, vel) {
      if (this.missing[i]) return;
      this.missing[i] = true;
      const w = this.v.wheels[i];
      const v = new THREE.Vector3(vel.x * 1.05 + G.rand.range(-2, 2), 2.5, vel.z * 1.05 + G.rand.range(-2, 2));
      D.spawn(w.pivot, v, new THREE.Vector3(), { radius: this.v.def.body.wheelR, wheel: true });
      G.Audio && G.Audio.pop(); G.Audio && G.Audio.clank();
      G.events.emit('wheelLost', { model: this, i });
    }
    // straight health loss (weapons): respects the Second Life grace and can wreck you
    hurt(amount) {
      if (this.wrecked || !(amount > 0) || G.time < (this.graceT || 0)) return;
      this.health = Math.max(0, this.health - amount);
      G.events.emit('damage', { model: this, energy: amount * 100, health: this.health });
      if (this.health <= 0 && !this.burning && !this.tryRevive()) { this.burning = true; this.burnT = 4; }
    }
    // SECOND LIFE charm (set by G.Player.setCar): once per run a would-be wreck restores the car instead
    tryRevive() {
      if (!this.secondLife || this.secondUsed || this.wrecked) return false;
      { const em = this.v.chassis && this.v.chassis.userData.emblem; if (em) em.visible = false; } // the mascot is spent
      this.secondUsed = true; this.health = 1; this.burning = false; this.burnT = 0; this.cut = 0; this.pull = 0; this.glassBroken = 0;
      for (const pn of this.panels) {
        pn.dmg = 0;
        if (pn.kind === 'glass') { pn.attached = true; pn.mesh.visible = true; }
        if (!pn.attached) continue;
        const a = pn.mesh.geometry.attributes.position; a.array.set(pn.orig); a.needsUpdate = true; pn.mesh.geometry.computeVertexNormals(); pn.mesh.geometry.computeBoundingSphere();
      }
      for (const q of this.inner) q.mesh.position.copy(q.orig);
      this.wheelDmg = this.wheelDmg.map(() => 0); this.bent = this.bent.map(() => 0);
      if (this.v.paint && this.v.paint.userData.uBurn) this.v.paint.userData.uBurn.value = 0;
      this.graceT = G.time + 2;
      if (this.vc) { const p = this.vc.pos; G.FX && G.FX.dustBurst && G.FX.dustBurst(p.x, p.y, p.z, 2); this.vc.vel.y = Math.max(this.vc.vel.y, 0) + 5; G.FX && G.FX.revive && G.FX.revive(this.vc); }
      G.Game && G.Game.punch && G.Game.punch({ flash: 0.6, color: [1, 0.85, 0.35], shake: 1.1, stop: 0.12, slow: 1.1, slowK: 0.25 });
      G.Audio && G.Audio.cash && G.Audio.cash(); G.HUD && G.HUD.revive && G.HUD.revive();
      G.events.emit('secondLife', { model: this });
      return true;
    }
    destroy() {
      if (this.wrecked) return;
      if (this.tryRevive()) return;
      this.wrecked = true; this.burning = true; this.burnT = 12;
      const p = this.v.root.position;
      G.FX && G.FX.explosion(p.x, p.y + 0.8, p.z, 1.0, 'car');
      this.v.paint.userData.uBurn.value = 0.92;
      for (const pn of this.panels) if (pn.attached && pn.kind === 'glass') this.shatter(pn);
      for (const pt of this.parts) if (pt.attached && pt.light) pt.mesh.visible = false;
      const vel = this.vc ? this.vc.vel : (this._vel || ZERO);
      for (const pn of this.panels) if (pn.attached && DETACH[pn.name] && Math.random() < 0.5) this.detachPanel(pn, vel.clone().add(new THREE.Vector3(0, 6, 0)), new THREE.Vector3(G.rand.range(-1, 1), -1, G.rand.range(-1, 1)).normalize());
      this.health = 0;
      G.events.emit('wrecked', { model: this, traffic: this.traffic });
    }
    update(dt) {
      if (this.cut > 0) this.cut -= dt;
      if (this.health < 0.3 && !this.wrecked && Math.random() < dt * 0.6) { this.cut = 0.25; G.Audio && this.vc && G.Audio.sputter(); }
      const ch = this.v.chassis;
      if (this.wrecked) this.wreckT = (this.wreckT || 0) + dt;
      const smoke = (this.health < 0.45 && !this.wrecked) || (this.wrecked && this.wreckT < 35);
      if (smoke || this.burning) {
        tmp.set(0, this.engineY + 0.1, this.engineZ).applyMatrix4(ch.matrixWorld);
        const vx = this.vc ? this.vc.vel.x * 0.5 : 0, vz = this.vc ? this.vc.vel.z * 0.5 : 0;
        const black = this.health < 0.3 || this.wrecked;
        if (Math.random() < dt * (this.wrecked ? 3 : 2.5 + (1 - this.health) * 6)) G.FX.alpha.emit({ x: tmp.x, y: tmp.y, z: tmp.z, vx, vy: G.rand.range(1.5, 3), vz, life: G.rand.range(1.4, 2.4), size: 0.5, size1: black ? 3.2 : 2.4, c0: black ? [0.12, 0.12, 0.12, 0.45] : [0.8, 0.8, 0.8, 0.28], c1: black ? [0.2, 0.2, 0.2, 0] : [0.85, 0.85, 0.85, 0], drag: 0.8 });
        if (this.burning) {
          for (let k = 0; k < 2; k++) if (Math.random() < dt * 30) G.FX.add.emit({ x: tmp.x + G.rand.range(-0.4, 0.4), y: tmp.y, z: tmp.z + G.rand.range(-0.4, 0.4), vx: vx * 0.6, vy: G.rand.range(1.5, 3.5), vz: vz * 0.6, life: G.rand.range(0.3, 0.6), size: 0.6, size1: 0.2, c0: [5, 2.2, 0.5, 1], c1: [2, 0.3, 0.05, 0], frame: G.rand.chance(0.5) ? 0 : 1 });
          this.burnT -= dt; if (this.burnT <= 0) { if (!this.wrecked) this.destroy(); else this.burning = false; }
        }
      }
    }
  }
  D.Model = Model;
  D.wear = function (visual, wear, seed) {
    if (!(wear > 0)) return;
    const rng = new G.RNG(Math.floor(seed) || 1);
    const paints = visual.panels.filter(p => p.kind === 'paint');
    const n = Math.floor(wear * 8);
    for (let k = 0; k < n; k++) {
      const pn = rng.pick(paints), a = pn.mesh.geometry.attributes.position.array;
      const vi = rng.int(0, a.length / 3 - 1) * 3, cx = a[vi], cy = a[vi + 1], cz = a[vi + 2];
      const dl = Math.hypot(cx, cy - 0.6, cz) || 1, R = 0.25 + rng.next() * 0.25, depth = 0.025 + wear * 0.05;
      for (const p2 of paints) { const b = p2.mesh.geometry.attributes.position.array; let hit = false;
        for (let i = 0; i < b.length; i += 3) { const d = Math.hypot(b[i] - cx, b[i + 1] - cy, b[i + 2] - cz); if (d > R) continue; const f = 1 - d / R; b[i] -= cx / dl * depth * f; b[i + 1] -= (cy - 0.6) / dl * depth * f; b[i + 2] -= cz / dl * depth * f; hit = true; }
        if (hit) { p2.mesh.geometry.attributes.position.needsUpdate = true; p2.mesh.geometry.computeVertexNormals(); } }
    }
    visual.paint.roughness = Math.min(0.9, visual.paint.roughness + wear * 0.35); visual.paint.clearcoat = Math.max(0, visual.paint.clearcoat - wear * 0.6);
  };
  // convenience: route an impact event to a vehicle controller's model
  D.impactOn = function (vc, x, y, z, nx, nz, strength) {
    if (!vc || !vc.dmgModel) return;
    vc.dmgModel.hit(tmp.set(x, y, z).clone(), new THREE.Vector3(nx, 0, nz), strength);
  };
  return D;
})();
