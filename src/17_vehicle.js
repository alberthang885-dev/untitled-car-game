// ---------------------------------------------------------------------------
// VEHICLE CONTROLLER — designed arcade handling at 120 Hz:
//  * grip mode: yaw rate from steering (speed-shaped), velocity lags heading
//    with a finite lateral grip so the car carries a natural slip angle;
//  * drift mode: handbrake / brake-flick / power-over entry, the car holds a
//    target slip angle steered by the player while the tyres slowly pull the
//    velocity round; most of the scrubbed speed is carried;
//  * air: ballistic with air drag, pitch/yaw/roll control, trajectory nosing,
//    graded landings (clean / hard / crash);
//  * suspension, squat, dive and body roll are visual springs.
// The same controller will drive police/AI cars in Stage 2 (input is data).
// ---------------------------------------------------------------------------
G.GRAVITY = 15; // floatier than real life: big air is the point
G.VehicleController = class VehicleController {
  constructor(def) {
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0, nitro: 0, airRoll: 0 };
    this.setDef(def); this.reset(0, 0, 0, 0);
  }
  setDef(def, stats) {
    this.def = def; this.s = stats || def.stats; const b = def.body;
    this.hw = b.W / 2 * 0.96; this.hl = b.L / 2 * 0.96; this.mass = this.s.mass;
    this.nitroMax = this.s.nitro; this.nitro = this.nitroMax;
    this.gears = this.s.ev ? [1.05] : [0.27, 0.43, 0.59, 0.74, 0.88, 1.06];
  }
  reset(x, y, z, heading) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.heading = heading; this.yawRate = 0;
    this.grounded = true; this.airTime = 0; this.pitch = 0; this.roll = 0; this.pitchRate = 0; this.rollRate = 0;
    this.gPitch = 0; this.gRoll = 0; this.visPitch = 0; this.visPitchV = 0; this.visRoll = 0; this.visRollV = 0; this.heave = 0; this.heaveV = 0;
    this.susp = [0, 0, 0, 0]; this.spin = 0; this.steer = 0; this.steerVis = 0;
    this.drifting = false; this.driftDir = 0; this.driftTime = 0; this.driftScore = 0; this.straightT = 0; this.airDashed = false; this.slip = 0; this.spinOut = 0; this.prevVelAng = heading;
    this.nitroActive = false; this.rpm = 900; this.gear = 1; this.shift = 0; this.surface = 'road';
    this.longAcc = 0; this.latAcc = 0; this.vy = 0; this.airYaw = 0; this.airPitchAcc = 0; this.airRollAcc = 0;
    this.impact = 0; this.scrape = 0; this.contactPt = null; this.inWater = false; this.landed = 0; this.wheelspin = 0; this.lastStepUp = 0;
    this.rev = 0;
  }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }
  get fwdSpeed() { return this.vel.x * Math.sin(this.heading) + this.vel.z * Math.cos(this.heading); }

  step(dt) {
    const s = this.s, inp = this.input, W = G.World;
    // steering smoothing: full lock in ~0.1 s, back to centre faster still (was 3.6/s in: turns started late)
    const back = Math.sign(inp.steer) !== Math.sign(this.steer) || Math.abs(inp.steer) < Math.abs(this.steer);
    this.steer = M.approach(this.steer, inp.steer, (back ? 14 : 10) * dt);
    // nitro
    const wantN = inp.nitro > 0.5 && this.nitro > 0.02 && !this.inWater;
    if (wantN && !this.nitroActive) G.events.emit('nitro', { on: true });
    if (!wantN && this.nitroActive) G.events.emit('nitro', { on: false });
    this.nitroActive = wantN;
    if (wantN) this.nitro = Math.max(0, this.nitro - dt); else this.nitro = Math.min(this.nitroMax, this.nitro + dt * (s.nitroRegen || 0.12));
    const top = s.topSpeed * (this.nitroActive ? 1.22 : 1) * (this.dmg ? 1 - 0.14 * this.dmg.missingCount : 1);

    if (this.flipped && this.grounded) this.flippedStep(dt);
    else if (this.grounded) this.groundStep(dt, top); else this.airStep(dt);

    // horizontal move
    this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
    // world collisions
    this.collide(dt);
    // vertical / ground follow
    this.verticalStep(dt);
    // gearbox / rpm (audio + HUD)
    this.updateRpm(dt, inp);
    this.spin += this.fwdSpeed / this.def.body.wheelR * dt + (this.wheelspin * 40 * dt);
  }

  // upside down / on a side: you have to JUMP (Q) to get back over - steering no longer rolls it
  flippedStep(dt) {
    const inp = this.input, k = Math.exp(-3 * dt);
    this.vel.x *= k; this.vel.z *= k; this.yawRate *= k; this.flipT += dt;
    const dir = 0;
    if (dir) this.flipRoll -= dir * 4.2 * dt;
    this.flipRoll = M.wrap(this.flipRoll);
    if (Math.abs(this.flipRoll) < 0.15) { this.flipped = false; this.flipRoll = 0; this.heaveV += 2.5; G.events.emit('righted', { self: this }); }
  }

  groundStep(dt, top) {
    const s = this.s, inp = this.input;
    let h = this.heading;
    const fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    let vF = this.vel.x * fx + this.vel.z * fz, vR = this.vel.x * rx + this.vel.z * rz;
    const surfGrip = { grass: 0.72, dirt: 0.8, sand: 0.66, wood: 0.95, snow: 0.8, ice: 0.42 }[this.surface] || 1;
    const offroad = s.offroad ? 0.15 : 0;
    const gripMul = Math.min(1, surfGrip + (surfGrip < 1 ? offroad : 0));
    const prevVF = vF;
    const pf = this.dmg ? this.dmg.powerFactor() : 1;
    // ---- longitudinal
    let acc = 0; this.wheelspin = 0;
    if (inp.throttle > 0) {
      if (vF < -0.6) acc += s.brake * inp.throttle;
      else {
        const r = M.clamp(vF / top, 0, 1.2);
        const curve = s.ev ? (1 - Math.pow(r, 3) * 0.9) : (0.72 + 0.28 * Math.sin(Math.min(1, r * 2.4) * Math.PI * 0.5)) * (1 - Math.pow(r, 2.4));
        acc += s.accel * inp.throttle * Math.max(0, curve) * (this.shift > 0 ? 0.45 : 1) * (surfGrip < 1 ? 0.85 : 1) * pf;
        if (vF < 9 && inp.throttle > 0.9 && !s.ev) this.wheelspin = (1 - vF / 9) * (s.drive === 'RWD' ? 1 : 0.5);
      }
      if (this.nitroActive) acc += s.nitroAccel * (vF < top ? 1 : 0.2) * pf;
    }
    if (inp.brake > 0) {
      if (vF > 0.8) acc -= s.brake * inp.brake;
      else if (vF > -16) acc -= 9 * inp.brake;
    }
    if (!inp.throttle && !inp.brake) acc -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, this.drifting ? 6 + Math.abs(vF) * 0.12 : 12 + Math.abs(vF) * 0.3); // let go of W and the car pulls up (~1.5 s from 90 km/h); drifts keep their old, gentle coast
    if (inp.handbrake) acc -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, this.drifting ? 1.2 : 7.5);
    acc -= 0.00035 * vF * Math.abs(vF);
    if (surfGrip < 1) acc -= Math.sign(vF) * Math.min(Math.abs(vF) / dt, Math.abs(vF) * 0.08);
    vF += acc * dt;
    if (vF > top) vF = M.damp(vF, top, 1.5, dt);
    this.longAcc = (vF - prevVF) / dt;
    // ---- steering / yaw
    const spd = Math.abs(vF);
    const lowF = M.clamp01(spd / 4.5), highF = 1 - 0.62 * M.clamp01(spd / 60); // same reference for every car: equal turn-in at equal speed
    const dirSign = vF >= -0.3 ? 1 : -1;
    const velAng = Math.atan2(this.vel.x, this.vel.z);
    const sp = Math.hypot(this.vel.x, this.vel.z);
    const velRot = sp > 2 ? M.wrap(velAng - this.prevVelAng) / dt : 0;
    this.prevVelAng = velAng;
    const delta = sp > 2 ? M.wrap(h - velAng) : 0;
    this.slip = delta;
    // drift entry
    if (!this.drifting && !this.spinOut && sp > 7 && dirSign > 0) {
      const st = Math.abs(this.steer);
      let enter = false;
      if (inp.handbrake && st > 0.12) enter = true;
      else if (inp.brake > 0.5 && st > 0.8 && vF > 22 && s.drift > 0.5) enter = true;
      else if (s.drive === 'RWD' && inp.throttle > 0.9 && st > 0.85 && vF > 9 && vF < 30 && s.drift > 0.75) enter = true;
      else if (Math.abs(delta) > 0.45 && st > 0.45 && Math.sign(-delta) === Math.sign(this.steer)) enter = true;
      if (enter) {
        this.drifting = true; this.driftDir = Math.sign(this.steer) || 1; this.driftTime = 0; this.driftScore = 0; this.straightT = 0;
        this.yawRate += -this.driftDir * (0.9 + s.drift * 0.9);
        G.events.emit('driftStart', {});
      }
    }
    let grip;
    if (this.drifting) {
      this.driftTime += dt;
      // only a real slide counts: meaningful slip angle at speed; straight for 0.45 s = the drift is over (even with Space or throttle held)
      if (Math.abs(delta) > 0.2 && sp > 10) { this.driftScore += dt; this.straightT = 0; } else this.straightT += dt;
      const sd = this.steer * this.driftDir;
      const mag = M.clamp(s.driftAngle * (1 + 0.85 * sd) * (inp.throttle > 0.2 || inp.handbrake ? 1 : 0.6) + (inp.handbrake ? 0.08 : 0), 0.05, 1.05);
      // let go of the steering but stay on the throttle: the drift holds; let go of both: it straightens
      const released = !inp.handbrake && Math.abs(inp.steer) < 0.1 && inp.throttle < 0.3;
      const coast = !inp.handbrake && Math.abs(inp.steer) < 0.1 && !released;
      const target = released ? 0 : -this.driftDir * mag * (coast ? 0.75 : 1);
      const err = M.wrap(target - delta);
      const yawT = err * (released ? 7.5 : 6.5) + velRot;
      this.yawRate = M.damp(this.yawRate, M.clamp(yawT, -3.6, 3.6), 9, dt);
      grip = s.driftGrip * (1 + Math.max(0, -sd) * 0.6) * gripMul * (inp.handbrake ? 0.75 : 1) * (inp.throttle > 0.2 ? 1 : 1.35);
      // exit conditions
      if ((!inp.handbrake && Math.abs(delta) < (released ? 0.22 : 0.12) && this.driftTime > 0.35) || sp < 6.5 || this.straightT > 0.45) this.endDrift(false);
      else if (Math.abs(delta) > 2.4) { this.endDrift(true); this.spinOut = 1.2; }
    } else if (this.spinOut > 0) {
      this.spinOut -= dt; grip = 1.2;
      this.yawRate = M.damp(this.yawRate, 0, 1.2, dt);
      if (sp < 4) this.spinOut = 0;
    } else {
      const yawT = (-this.steer * s.turn * (surfGrip < 1 ? 0.9 : 1) + (this.dmg ? this.dmg.pull * 1.2 : 0)) * lowF * highF * dirSign;
      this.yawRate = M.damp(this.yawRate, yawT, (Math.abs(inp.steer) < 0.05 ? 20 : 18) * gripMul, dt);
      grip = s.grip * gripMul * (this.dmg ? 1 - 0.18 * this.dmg.missingCount : 1);
    }
    this.heading = h = h + this.yawRate * dt;
    // lateral grip: scrub lateral velocity, carry part of it forward
    const nvR = vR * Math.exp(-grip * dt);
    const lost = Math.abs(vR) - Math.abs(nvR);
    vF += Math.sign(vF || 1) * lost * (this.drifting ? 0.72 : 0.5); // drifts keep their speed
    if (this.drifting && vF > top) vF = top; // ...but never gain past top speed
    if (vF > top * 1.02) vF = top * 1.02;
    vR = nvR;
    this.latAcc = this.yawRate * vF;
    this.vel.x = fx * vF + rx * vR; this.vel.z = fz * vF + rz * vR;
    this.airTime = 0; this.airDashed = false;
  }
  endDrift(spun) {
    if (!this.drifting) return;
    this.drifting = false;
    G.events.emit('driftEnd', { time: this.driftScore || 0, spun, self: this }); // time = seconds of REAL sliding (slip > 11 deg at speed), not time since entry
  }

  airStep(dt) {
    const inp = this.input;
    this.airTime += dt;
    this.vel.y -= G.GRAVITY * dt;
    const dr = 1 - 0.06 * dt; this.vel.x *= dr; this.vel.z *= dr;
    // rocket boosters work in the air too: nitro holds you up and pushes you forward
    // (v2.6.3b) the moon can't be flown forever: after 2.5 s up, nitro stops lifting and the pull grows to double gravity by 5 s.
    // Balloons and the Swan's wings are timed abilities and keep working.
    const moonLong = G.MAP === 'moon' && this.airTime > 2.5 && !(G.Player && G.Player.vc === this && G.Player.bal && G.Player.bal.t > 0);
    if (moonLong) this.vel.y -= G.GRAVITY * Math.min(1, (this.airTime - 2.5) * 0.4) * dt;
    if (this.nitroActive && !moonLong) { this.vel.y += Math.min(9, G.GRAVITY * 0.6) * dt; // v2.6.3: nitro lift is always weaker than gravity (on the moon it used to beat it, so you could hover forever)
      this.vel.x += Math.sin(this.heading) * 6 * dt; this.vel.z += Math.cos(this.heading) * 6 * dt; }
    // air control (arcade): W/S push along the heading, A/D slide the car sideways, so tractor beams and rocket launches can be escaped (not while Space+W/S is pitching)
    { const hb = inp.handbrake ? 0.15 : 1, f = (inp.throttle - inp.brake) * hb, sd = inp.steer * hb, sh = Math.sin(this.heading), ch = Math.cos(this.heading);
      this.vel.x += (sh * f * 13 - ch * sd * 9) * dt; this.vel.z += (ch * f * 13 + sh * sd * 9) * dt;
      const hs = Math.hypot(this.vel.x, this.vel.z), cap = Math.max(this.s.topSpeed * 1.25, 34); if (hs > cap && (f || sd)) { const k = Math.max(cap / hs, 1 - 6 * dt); this.vel.x *= k; this.vel.z *= k; } }
    // controls: steer = yaw spin, Space + W/S = pitch (no barrel rolls)
    const letGo = Math.abs(inp.steer) < 0.05; // let go of A/D (or Space): the spin stops instead of coasting round
    this.airYaw = M.damp(this.airYaw, -this.steer * 3.4, letGo ? 10 : 3, dt);
    this.yawRate = M.damp(this.yawRate, this.airYaw, letGo ? 8 : 2.2, dt);
    this.heading += this.yawRate * dt;
    // flips are deliberate: W/S pitch only while Space (handbrake) is held, otherwise the car levels along its arc
    // (holding the throttle over a jump used to flip the car into a crash landing)
    const pIn = inp.handbrake ? inp.brake - inp.throttle : 0;
    const hs = Math.hypot(this.vel.x, this.vel.z), traj = Math.atan2(this.vel.y, Math.max(hs, 1)) * 0.65;
    if (Math.abs(pIn) > 0.1) { this.pitchRate += pIn * 7 * dt; this.flipDir = Math.sign(this.pitchRate) || this.flipDir || 1; this.flipTarget = null; }
    else if (this.flipHold) { // Space released mid-flip: keep turning the SAME way to the next upright angle (it used to spin you back)
      if (this.flipTarget == null) { const u = (this.pitch - traj) / (Math.PI * 2), d = this.flipDir || Math.sign(this.pitchRate) || 1;
        this.flipTarget = traj + Math.PI * 2 * (d > 0 ? Math.ceil(u - 0.08) : Math.floor(u + 0.08)); }
      const err = this.flipTarget - this.pitch, want = M.clamp(err * 5, -5, 5);
      this.pitchRate = M.damp(this.pitchRate, want, 8, dt);
      if (Math.abs(err) < 0.06) { this.pitch = traj + M.wrap(this.pitch - traj); this.flipHold = false; this.flipTarget = null; }
    }
    else {
      this.pitchRate += (traj - this.pitch) * 3 * dt - this.pitchRate * 1.5 * dt;
    }
    if (Math.abs(pIn) > 0.1 && Math.abs(this.pitchRate) > 0.4) this.flipHold = true;
    this.pitchRate = M.clamp(this.pitchRate, -5, 5);
    this.pitch += this.pitchRate * dt;
    this.rollRate += (-this.roll * 0.7 - this.rollRate * 0.9) * dt; // gentle: a big tumble can still land you on the roof
    this.rollRate = M.clamp(this.rollRate, -6, 6);
    this.roll += this.rollRate * dt;
    this.airPitchAcc += Math.abs(this.pitchRate * dt); this.airRollAcc += Math.abs(this.rollRate * dt);
  }

  // leave the ground with an upward kick (curbs, low obstacles, props); same state reset as a ramp takeoff
  launch(vy, roll = 0) {
    if (!this.grounded) { this.vel.y = Math.max(this.vel.y, vy); return; }
    this.grounded = false; this.vel.y = vy; this.vy = 0; this.airTime = 0;
    this.pitch = this.gPitch; this.roll = this.gRoll; this.pitchRate = -0.25; this.rollRate = roll; this.flipHold = false; this.flipTarget = null;
    this.airPitchAcc = 0; this.airRollAcc = 0; this.airYaw = this.yawRate; this.airStartHeading = this.heading; this.airSpin = 0;
    if (this.drifting) this.endDrift(false);
    G.events.emit('takeoff', { speed: this.speed, vy, kick: true, self: this });
  }

  collide(dt) {
    const W = G.World;
    const body = this._body || (this._body = { x: 0, z: 0, y: 0, heading: 0, hw: 0, hl: 0, h: 1.3 });
    body.x = this.pos.x; body.z = this.pos.z; body.y = this.pos.y; body.heading = this.heading; body.hw = this.hw; body.hl = this.hl;
    if (G.Props && G.Props.breakThrough) { const bb = this._bb || (this._bb = {}); bb.x = this.pos.x; bb.z = this.pos.z; bb.y = this.pos.y; bb.heading = this.heading; bb.hw = this.hw; bb.hl = this.hl; bb.vx = this.vel.x; bb.vz = this.vel.z; if (G.Props.breakThrough(bb, this === (G.Player && G.Player.vc) ? 'player' : 'npc')) { this.vel.x = bb.vx; this.vel.z = bb.vz; } }
    const cs = W.collideBody(body);
    this.impact = 0; this.scrape = 0;
    if (cs.count) {
      this.pos.x = body.x; this.pos.z = body.z;
      for (let i = 0; i < cs.count; i++) {
        const c = cs[i];
        const vn = this.vel.x * c.nx + this.vel.z * c.nz;
        const top = c.solid.kind === 'ramp' ? W.topAt(c.solid, this.pos.x, this.pos.z) : W.topAt(c.solid, c.px, c.pz), rise = top - this.pos.y;
        if (vn < -7 && this.grounded && rise < 1.35 && !c.solid.noLaunch) {
          // low or angled obstacle at speed: ride up and over it instead of stopping dead
          this.vel.x -= 0.55 * vn * c.nx; this.vel.z -= 0.55 * vn * c.nz;
          this.pos.y = Math.max(this.pos.y, top - W.STEP + 0.04);
          this.launch(Math.min(3 + (-vn) * 0.3 + rise * 2.5, 11.5), G.rand.range(-0.25, 0.25));
          this.impact = Math.max(this.impact, -vn * 0.45);
          this.contactPt = this.contactPt || new THREE.Vector3(); this.contactPt.set(c.px, this.pos.y + 0.45, c.pz); this.contactN = [c.nx, c.nz];
          continue;
        }
        if (vn < 0) {
          const e = 0.22;
          this.vel.x -= (1 + e) * vn * c.nx; this.vel.z -= (1 + e) * vn * c.nz;
          const tx = -c.nz, tz = c.nx, vt = this.vel.x * tx + this.vel.z * tz;
          const fr = Math.max(0, 1 - 0.18 * (-vn) / (Math.abs(vt) + 1));
          const vn2 = this.vel.x * c.nx + this.vel.z * c.nz;
          this.vel.x = c.nx * vn2 + tx * vt * fr;
          this.vel.z = c.nz * vn2 + tz * vt * fr;
          const rx = c.px - this.pos.x, rz = c.pz - this.pos.z;
          const torque = (rx * c.nz - rz * c.nx) * (-vn);
          this.yawRate += M.clamp(torque * 0.06, -2.5, 2.5);
          this.impact = Math.max(this.impact, -vn);
          if (-vn > 9 && this.drifting) this.endDrift(true);
        }
        const tx = -c.nz, tz = c.nx; this.scrape = Math.max(this.scrape, Math.abs(this.vel.x * tx + this.vel.z * tz));
        this.contactPt = this.contactPt || new THREE.Vector3();
        this.contactPt.set(c.px, this.pos.y + 0.45, c.pz); this.contactN = [c.nx, c.nz];
      }
      if (this.impact > 2.5) G.events.emit('impact', { strength: this.impact, x: this.contactPt.x, y: this.contactPt.y, z: this.contactPt.z, nx: this.contactN[0], nz: this.contactN[1], self: this });
    }
    // props
    if (G.Props) {
      const pb = this._pb || (this._pb = {});
      pb.x = this.pos.x; pb.z = this.pos.z; pb.y = this.pos.y; pb.heading = this.heading; pb.hw = this.hw; pb.hl = this.hl; pb.vx = this.vel.x; pb.vz = this.vel.z; pb.mass = this.mass;
      if (G.Props.collideBody(pb, 'player')) {
        this.vel.x = pb.vx; this.vel.z = pb.vz;
        const sp = Math.hypot(this.vel.x, this.vel.z);
        if (this.grounded && pb.hitMass >= 25 && sp > 11) this.launch(Math.min(1.8 + sp * 0.1 + pb.hitH * 1.4, 7.5), G.rand.range(-0.5, 0.5)); // solid street furniture bucks the car up
      }
    }
    if (G.Traffic) G.Traffic.collideVehicle(this);
  }

  verticalStep(dt) {
    const W = G.World;
    const prevY = this.pos.y;
    const h = W.groundHeight(this.pos.x, this.pos.z, this.pos.y + 0.3);
    this.surface = W.lastType;
    const smooth = W.lastSmooth;
    if (this.grounded) {
      const dy = h - this.pos.y;
      const predicted = this.vy * dt - 0.5 * G.GRAVITY * dt * dt;
      if (dy < -0.3 || (smooth && dy < predicted - 0.03) || (!smooth && this.lastSmooth && dy < predicted - 0.03)) {
        // leave the ground: keep the slope's vertical velocity
        this.grounded = false; this.vel.y = this.vy; this.airTime = 0;
        this.pitch = this.gPitch; this.roll = this.gRoll; this.pitchRate = this.vy > 2 ? -0.25 : 0; this.rollRate = 0; this.flipHold = false; this.flipTarget = null;
        this.airPitchAcc = 0; this.airRollAcc = 0; this.airYaw = this.yawRate; this.airStartHeading = this.heading;
        this.airSpin = 0;
        if (this.drifting) this.endDrift(false);
        G.events.emit('takeoff', { speed: this.speed, vy: this.vy });
      } else {
        if (smooth) { this.vy = M.clamp(dy / dt, -30, 30); if (dy > 0.4) { this.heaveV -= dy * 4; this.vy = 0; } } // a sheer edge (side of a ramp) is a step, not a slope: it used to fire the car up at vy 30
        else { if (dy > 0.06) { this.heaveV -= dy * 6; this.lastStepUp = dy; } this.vy = 0; }
        this.pos.y = h; this.vel.y = 0;
        // kerbs and steps hit at speed kick the car into the air
        if (!smooth && dy > 0.08) { const sp = Math.hypot(this.vel.x, this.vel.z), fx = this.vel.x / (sp || 1), fz = this.vel.z / (sp || 1); if (sp > 13 && !W.query(this.pos.x + fx * 12, this.pos.z + fz * 12, 12).some(s => s.kind === 'ramp' && !s.noCollide)) this.launch(Math.min(2.2 + sp * 0.13 + dy * 6, 8.5), G.rand.range(-0.12, 0.12)); }
      }
      this.lastSmooth = smooth;
    } else {
      this.pos.y += this.vel.y * dt;
      this.airSpin += this.yawRate * dt;
      if (this.pos.y <= h && (this.vel.y <= 0 || h - this.pos.y > 0.12)) { // (v2.6.6) flying up into a slope (a crater wall) lands you on it instead of passing inside
        // landing
        const impactV = -this.vel.y;
        this.pos.y = h; this.grounded = true; this.lastSmooth = smooth;
        const airP = this.pitch, airR = this.roll;
        this.computeGroundTilt(true);
        const mis = Math.abs(M.wrap(airP - this.gPitch)) + Math.abs(M.wrap(airR - this.gRoll));
        this.visPitch = M.clamp(M.wrap(airP - this.gPitch), -0.6, 0.6) * 0.7; this.visRoll = -M.clamp(M.wrap(airR - this.gRoll), -0.6, 0.6) * 0.7;
        // keep the velocity component along a slope
        this.vy = smooth ? 0 : 0;
        const airT = this.airTime;
        let grade = 'clean';
        if (mis > 1.15) {
          grade = 'crash';
          // landed on the roof or a side: stay there until rolled back with A/D
          const rErr = M.wrap(airR - this.gRoll), pErr = M.wrap(airP - this.gPitch);
          if (Math.abs(rErr) > 1.25 || Math.abs(pErr) > 1.6) { this.flipped = true; this.flipRoll = Math.abs(rErr) > 1.25 ? rErr : Math.PI; this.flipT = 0; this.visPitch = 0; }
          this.vel.x *= 0.35; this.vel.z *= 0.35; this.yawRate *= 0.3; this.spinOut = 0.6;
        } else if (impactV > 17) { grade = 'hard'; this.vel.x *= 0.9; this.vel.z *= 0.9; }
        // velocity now follows the heading partially (arcade landing)
        const sp = Math.hypot(this.vel.x, this.vel.z), va = Math.atan2(this.vel.x, this.vel.z);
        const d = M.wrap(this.heading - va);
        if (Math.abs(d) < 1.2 && grade !== 'crash') { const na = va + d * 0.5; this.vel.x = Math.sin(na) * sp; this.vel.z = Math.cos(na) * sp; }
        // a landing bleeds speed (more after longer air), so the car is controllable straight away
        if (airT > 0.35 && grade !== 'crash') { const k = 1 - 0.45 * M.clamp01((airT - 0.35) / 0.9); this.vel.x *= k; this.vel.z *= k; }
        this.vel.y = 0;
        this.heaveV -= Math.min(impactV, 25) * 0.11;
        this.landed = impactV;
        G.events.emit('land', { airTime: airT, impact: impactV, grade, mis, spin: this.airSpin || 0, flips: this.airPitchAcc, rolls: this.airRollAcc, self: this });
        this.airTime = 0;
      }
    }
    // water
    const wy = G.City.WATER_Y;
    if (!this.inWater && this.pos.y < wy - 0.2 && this.surface === 'water') {
      this.inWater = true; G.events.emit('splash', { x: this.pos.x, y: wy, z: this.pos.z, speed: this.speed, self: this });
    }
    if (this.inWater) { this.vel.multiplyScalar(1 - Math.min(1, 2.5 * dt)); if (this.grounded) this.vel.y = 0; }
    if (this.grounded) this.computeGroundTilt();
    if (this.flipped) this.roll = this.gRoll + this.flipRoll;
  }

  computeGroundTilt(now) {
    const W = G.World, b = this.def.body, h = this.heading;
    const fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    const a = b.WB / 2, t = b.track, y = this.pos.y + 0.4, px = this.pos.x, pz = this.pos.z;
    const hF = W.groundHeight(px + fx * a, pz + fz * a, y), hB = W.groundHeight(px - fx * a, pz - fz * a, y);
    const hR = W.groundHeight(px + rx * t, pz + rz * t, y), hL = W.groundHeight(px - rx * t, pz - rz * t, y);
    const tp = Math.atan2(hF - hB, 2 * a), tr = Math.atan2(hR - hL, 2 * t);
    // ignore curb steps for tilt (they are bumps, not slopes)
    const k = now ? 1 : 1 / 120;
    const tpT = Math.abs(hF - hB) < 0.25 && !W.lastSmooth ? 0 : tp, trT = Math.abs(hR - hL) < 0.25 && !W.lastSmooth ? 0 : tr;
    this.gPitch = now ? tpT : M.damp(this.gPitch, tpT, 18, k);
    this.gRoll = now ? trT : M.damp(this.gRoll, trT, 18, k);
    this.pitch = this.gPitch; this.roll = this.gRoll;
    this.wheelGround = [hF, hB, hR, hL];
  }

  updateRpm(dt, inp) {
    const s = this.s, v = Math.abs(this.fwdSpeed), top = s.topSpeed;
    const idle = 900, red = s.ev ? 12000 : 7600;
    if (this.shift > 0) this.shift -= dt;
    const g = this.gears;
    let gi = this.gear - 1;
    const ratio = v / (top * g[gi]);
    if (!s.ev) {
      if (ratio > 0.94 && gi < g.length - 1 && inp.throttle > 0.1) { this.gear++; this.shift = 0.16; G.events.emit('shift', { up: true }); }
      else if (gi > 0 && v < top * g[gi - 1] * 0.62) { this.gear--; this.shift = 0.08; G.events.emit('shift', { up: false }); }
    }
    gi = this.gear - 1;
    let target = idle + (red - idle) * M.clamp01(v / (top * g[gi]));
    if (!this.grounded || this.wheelspin > 0.2 || (this.drifting && inp.throttle > 0.3)) target = Math.max(target, idle + (red - idle) * (0.62 + inp.throttle * 0.3));
    if (v < 1 && inp.throttle > 0.1) target = idle + (red - idle) * 0.55 * inp.throttle;
    this.rpm = M.damp(this.rpm, Math.min(red * 1.02, target), this.shift > 0 ? 25 : 10, dt);
    this.redline = red;
  }

  // ---- visuals
  applyVisual(v, dt) {
    const b = this.def.body;
    // springs for body lean
    const pitchT = this.longAcc * 0.0065 * (b.L < 6 ? 1 : 0.4);
    const rollT = M.clamp(this.latAcc * 0.0055, -0.09, 0.09) * (this.s.susp || 1);
    [this.visPitch, this.visPitchV] = M.spring(this.visPitch, this.visPitchV, this.grounded ? pitchT : 0, 9, dt);
    [this.visRoll, this.visRollV] = M.spring(this.visRoll, this.visRollV, this.grounded ? rollT : 0, 8, dt);
    [this.heave, this.heaveV] = M.spring(this.heave, this.heaveV, this.grounded ? 0 : -0.05, 11 / (this.s.susp || 1), dt);
    this.heave = M.clamp(this.heave, -0.22 * (this.s.susp || 1), 0.15);
    const r = v.root;
    r.position.copy(this.pos);
    if (this.flipped) r.position.y += (1 - Math.cos(this.flipRoll)) * 0.62; // rest on the roof, not through the road
    r.rotation.set(-this.pitch, this.heading, -this.roll, 'YXZ');
    let sagX = 0, sagZ = 0, sagY = 0;
    const dm = this.dmg;
    if (dm) dm.missing.forEach((m, i) => { if (!m) return; const w = v.wheels[i]; sagX += w.front ? 0.07 : -0.07; sagZ += -0.07 * w.side; sagY -= 0.1; });
    v.chassis.rotation.set(-this.visPitch + sagX, 0, this.visRoll + sagZ);
    v.chassis.position.y = this.heave + sagY + (v.ride || 0);
    // wheels
    const maxSteer = M.lerp(0.55, 0.16, M.clamp01(this.speed / 60));
    this.steerVis = M.damp(this.steerVis, this.drifting ? -this.slip * 0.8 + this.steer * 0.2 : this.steer * maxSteer, 14, dt);
    for (let i = 0; i < v.wheels.length; i++) {
      const w = v.wheels[i];
      if (dm && dm.missing[i]) continue;
      w.spin.rotation.x = this.spin;
      w.pivot.rotation.y = (w.front ? -this.steerVis : 0) + (dm ? dm.bent[i] * 0.5 : 0);
      w.pivot.rotation.z = dm ? dm.bent[i] : 0;
      let off = this.grounded ? M.clamp(-this.heave * 0.6, -0.1, 0.12) : -0.12 * (this.s.susp || 1);
      w.pivot.position.y = w.baseY + off;
    }
    // lights
    const braking = this.input.brake > 0.1 && this.fwdSpeed > 0.5;
    const L = G.Sky.lights;
    v.lights.tail.color.setRGB(1, 0.08, 0.05).multiplyScalar(braking ? 4 : 1 + L * 2);
    v.lights.head.color.setRGB(1, 0.98, 0.92).multiplyScalar(1.6 + L * 4);
    if (v.lights.taxi) v.lights.taxi.material = G.Materials.lamp;
    if (v.plume) {
      const u = v.plume.mat.uniforms;
      u.uI.value = M.damp(u.uI.value, this.nitroActive ? 1 : 0, this.nitroActive ? 14 : 8, dt); u.uT.value = G.realTime;
      v.plume.group.visible = u.uI.value > 0.02;
      v.plume.group.scale.set(1, 1, 0.75 + u.uI.value * 0.45 + Math.sin(G.realTime * 37) * 0.05);
      v.ringGlow = u.uI.value;
    }
  }
};

// ---------------------------------------------------------------------------
// PLAYER — owns the player's vehicle, input mapping, respawn and effects.
// ---------------------------------------------------------------------------
G.Player = (() => {
  const P = { vc: null, visual: null, def: null, waterT: 0, safe: null, safeT: 0, enabled: false, odo: 0 };
  const tmpV = new THREE.Vector3();

  P.setCar = function (id) {
    if (!G.Save.data.player.cars[id] && !G.Vehicles.get(id)) id = G.Save.data.player.owned[0] || 'comet';
    const def = G.Save.defOf(id) || G.Vehicles.get('comet');
    const cfg = G.Save.carConfig(id);
    P.carId = id; P.deadSent = false;
    if (P.visual) { P.scene.remove(P.visual.root); P.scene.remove(P.visual.blob); }
    P.def = def;
    const parts = G.Mods.partsFor(def, cfg);
    P.visual = G.VehicleFactory.build(def, { paint: cfg.paint, livery: G.Mods.liveryFor(cfg), accent: cfg.accent, sheet: cfg.sheet, golden: cfg.golden }, { detail: 1, uniqueLights: true, uniquePaint: true, clearGlass: true, parts });
    G.Damage.wear(P.visual, G.conditionOf(cfg).wear, id.length * 97 + (cfg.float || 0) * 1e4);
    P.visual.root.traverse(o => { if (o.isMesh) o.castShadow = o.material !== G.Materials.glassClear && !(o.material && o.material.transparent); });
    P.visual.root.remove(P.visual.blob); P.scene.add(P.visual.blob);
    P.scene.add(P.visual.root);
    const stats = G.Mods.statsFor(def, cfg);
    if (!P.vc) { P.vc = new G.VehicleController(def); P.vc.setDef(def, stats); } else { const p = P.vc.pos.clone(), h = P.vc.heading; P.vc.setDef(def, stats); P.vc.reset(p.x, p.y, p.z, h); }
    P.dmg = new G.Damage.Model(P.visual, P.vc, { armor: stats.armor || 1, durability: 6 }); // the player soaks far more than anyone else (6, was 4: user call)
    P.vc.dmg = P.dmg; P.vc.dmgModel = P.dmg; P.wreckT = 0;
    P.dmg.secondLife = !!parts.secondLife; P.moneyCharm = !!parts.moneyCharm; P.bal = def.special === 'swan' ? { dur: 12, full: 10, t: 0, cd: 0, grp: null, wings: true, open: 0 } : { dur: +parts.balloons || 0, t: 0, cd: 0, grp: null }; // charm + balloon mods (the Swanmobile has swan wings instead)
    P.vc.smokeRGB = parts.smoke ? new THREE.Color(parts.smoke).toArray() : null; P.vc.flameColor = parts.flames ? new THREE.Color(parts.flames) : null;
    G.Save.data.player.selectedCar = id; G.Save.save();
    G.events.emit('carChanged', def);
  };
  P.init = function (scene) {
    P.scene = scene;
    // headlight spot (always present so light count never changes)
    P.spot = new THREE.SpotLight(0xfff2dd, 0, 90, 0.5, 0.55, 1.4);
    P.spot.castShadow = false; scene.add(P.spot); scene.add(P.spot.target);
    P.rocketLight = new THREE.PointLight(0x7ab8ff, 0, 22, 2); scene.add(P.rocketLight);
  };
  P.spawn = function (x, z, heading) {
    const y = G.World.groundHeight(x, z, 100, 200);
    P.vc.reset(x, y, z, heading);
    P.safe = { x, z, heading, y };
  };
  P.repair = function () { const vis = P.visual.root.visible; P.setCar(P.carId || P.def.id); P.visual.root.visible = vis; P.visual.blob.visible = vis; };
  // stuck? put the car back on the nearest road — no repair, no free escape button
  // JUMP (F): a hop that also flips you back onto your wheels or pops you out of wherever you're wedged
  P.jump = function () {
    const vc = P.vc; if (!vc || !P.enabled || P.dmg.wrecked) return;
    if (G.AntiGrav.active) { if (G.AntiGrav.jump && (P.jumpCd || 0) <= G.time) { P.jumpCd = G.time + 0.5; G.AntiGrav.jump(); } return; } // wall-ride (Zone: Purple): jump off the surface
    if ((P.jumpCd || 0) > G.time) return;
    const bj = P.def && P.def.special === 'bouncy' ? 1.45 : 1, jcd = bj > 1 ? 0.55 : 1.1; // pogo car: higher hops, faster recovery
    const wedged = !vc.grounded && vc.speed < 1 && Math.abs(vc.vel.y) < 1;
    if (!vc.grounded && !wedged && !vc.flipped) { // one AIR DASH per airtime: burst in the steered direction + a small upward kick (cooldown shared with jump)
      if (vc.airDashed || vc.airTime < 0.25) return;
      vc.airDashed = true; P.jumpCd = G.time + jcd;
      const i = vc.input; let f = i.throttle - i.brake; if (Math.abs(f) < 0.1 && Math.abs(i.steer) < 0.1) f = 1;
      const sh = Math.sin(vc.heading), ch = Math.cos(vc.heading); let dx = sh * f - ch * i.steer, dz = ch * f + sh * i.steer; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
      vc.vel.x += dx * 13; vc.vel.z += dz * 13; vc.vel.y = Math.max(vc.vel.y, 0) + 4.5;
      G.FX && G.FX.add && G.FX.add.emit && [0, 1, 2, 3, 4, 5].forEach(k => { const a = k / 6 * TAU; G.FX.add.emit({ x: vc.pos.x - dx * 1.2 + Math.cos(a) * 0.5, y: vc.pos.y + 0.3, z: vc.pos.z - dz * 1.2 + Math.sin(a) * 0.5, vx: -dx * 5 + Math.cos(a) * 2, vy: 0.5, vz: -dz * 5 + Math.sin(a) * 2, life: 0.35, size: 0.5, c0: [0.7, 0.9, 1.4, 1], c1: [0.3, 0.5, 1, 0], frame: 2, grav: 0 }); });
      G.Audio && G.Audio.jump && G.Audio.jump(); G.events.emit('airDash', { self: vc }); return;
    }
    P.jumpCd = G.time + jcd;
    const fx = Math.sin(vc.heading), fz = Math.cos(vc.heading);
    if (vc.flipped) { // pop up and roll back over in the air
      const r = vc.gRoll + vc.flipRoll; vc.flipped = false; vc.flipRoll = 0; vc.flipT = 0;
      vc.grounded = true; vc.launch(9, 0); vc.roll = r; vc.rollRate = 0; vc.pitch = vc.gPitch; P.rightT = 1.1;
    } else if (wedged) { vc.pos.y += 1.2; vc.vel.y = 9; vc.vel.x -= fx * 3; vc.vel.z -= fz * 3; }
    else { const stuck = vc.speed < 2; vc.launch((stuck ? 10.5 : 8) * bj, 0); if (stuck) { vc.vel.x += fx * 2; vc.vel.z += fz * 2; } }
    P.stuckT = 0;
    G.FX && G.FX.add && G.FX.add.emit && [0, 1, 2, 3, 4, 5].forEach(k => { const a = k / 6 * TAU; G.FX.alpha.emit({ x: vc.pos.x + Math.cos(a) * 1.4, y: vc.pos.y + 0.1, z: vc.pos.z + Math.sin(a) * 1.4, vx: Math.cos(a) * 3, vy: 0.6, vz: Math.sin(a) * 3, life: 0.6, size: 0.6, size1: 1.8, c0: [0.8, 0.78, 0.74, 0.5], c1: [0.6, 0.6, 0.6, 0], frame: 0, grav: -0.2 }); });
    G.Audio && G.Audio.jump && G.Audio.jump();
    G.events.emit('jump', { self: vc });
  };
  // BALLOONS (E): a few coloured balloons lift the car (~6 s), you drift and steer gently, then they pop and you fall; recharge ~20 s
  P.inflate = function () {
    const b = P.bal, vc = P.vc; if (!b || !b.dur || b.t > 0 || b.cd > 0 || !P.enabled || P.dmg.wrecked || vc.flipped || vc.inWater) return false;
    b.t = b.dur; b.cd = 0;
    if (b.wings) { vc.launch(7, 0); G.Audio && G.Audio.jump && G.Audio.jump(); G.HUD && G.HUD.toast && G.HUD.toast('SWAN WINGS!'); G.events.emit('balloons', { on: true, wings: true }); return true; }
    if (vc.grounded) vc.launch(4.5, 0);
    const g = new THREE.Group(), cols = [0xff4a5a, 0xffd84a, 0x4ac8ff, 0x7aff8a, 0xff7ad8], hb = vc.def.body, top = (hb.belt ? hb.belt[1] : 1.2) + 0.3;
    cols.forEach((c, k) => { const a = k / cols.length * TAU, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.9, h = 3.4 + (k % 3) * 0.5;
      const bm = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), new THREE.MeshLambertMaterial({ color: c, flatShading: true })); bm.scale.y = 1.2; bm.position.set(x * 1.4, top + h, z * 1.4); g.add(bm);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, h, 3), new THREE.MeshBasicMaterial({ color: 0xeeeeee })); st.position.set(x * 0.7, top + h / 2, z * 0.7); st.lookAt(bm.position); st.rotateX(Math.PI / 2); g.add(st); });
    P.visual.root.add(g); b.grp = g;
    G.Audio && G.Audio.jump && G.Audio.jump(); G.HUD && G.HUD.toast && G.HUD.toast('BALLOONS!'); G.events.emit('balloons', { on: true });
    return true;
  };
  P.popBalloons = function () {
    const b = P.bal; if (b && b.wings && b.t > 0) { b.t = 0; b.cd = b.full; G.events.emit('balloons', { on: false, wings: true }); return; }
    if (!b || !b.grp) return; const vc = P.vc;
    b.grp.traverse(o => { if (o.isMesh && o.geometry.type === 'IcosahedronGeometry') { const w = o.getWorldPosition(new THREE.Vector3()); G.FX && G.FX.add && G.FX.add.emit && G.FX.add.emit({ x: w.x, y: w.y, z: w.z, vx: G.rand.range(-3, 3), vy: G.rand.range(0, 3), vz: G.rand.range(-3, 3), life: 0.4, size: 0.9, size1: 0.2, c0: [3, 2.4, 1.2, 1], c1: [1, 0.4, 0.1, 0], frame: 2, grav: 0 }); } if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    b.grp.parent && b.grp.parent.remove(b.grp); b.grp = null; b.t = 0; b.cd = (b.dur >= 9 ? 16 : 20); G.Audio && G.Audio.pop && G.Audio.pop(); G.events.emit('balloons', { on: false });
  };
  P.balloonStep = function (dt) {
    const b = P.bal, vc = P.vc; if (!b || !b.dur) return;
    if (G.Input && G.Input.pressed && G.Input.pressed('balloon')) P.inflate();
    if (b.cd > 0) { b.cd -= dt; if (b.cd <= 0 && G.HUD && G.HUD.toast) G.HUD.toast(b.wings ? 'WINGS READY' : 'BALLOONS READY'); }
    if (b.wings) { // fold / spread / flap the wings
      b.open = M.damp(b.open, b.t > 0 ? 1 : 0, 5, dt);
      const W = P.visual && P.visual.spec && P.visual.spec.swanWings, fl = Math.sin(G.realTime * 7) * 0.45;
      if (W) W.forEach((g, i) => { const s = i ? 1 : -1; g.rotation.z = s * (0.5 * (1 - b.open) + b.open * (0.05 + fl)); g.scale.x = 0.38 + 0.62 * b.open; });
    }
    if (b.t <= 0) return;
    b.t -= dt;
    if (b.wings) { // SWAN WINGS (E): 12 s of real flight. Holds you up, carries you forward faster than you drive, W climbs, S dives, A/D turn
      if (b.t <= 0 || P.dmg.wrecked || vc.inWater) { b.t = 0; b.cd = b.full; G.events.emit('balloons', { on: false, wings: true }); return; }
      if (vc.flipped) { vc.flipped = false; vc.flipRoll = 0; }
      if (vc.grounded) vc.launch(5, 0);
      const inp = G.Input.state, fwd = Math.max(vc.s.topSpeed * 1.15, 32), sh = Math.sin(vc.heading), ch = Math.cos(vc.heading);
      const vy = 1.2 + 6 * (inp.throttle || 0) - 7 * (inp.brake || 0);
      vc.vel.y += (G.GRAVITY + (vy - vc.vel.y) * 2.2) * dt;
      const k = 1 - Math.exp(-1.1 * dt); vc.vel.x += (sh * fwd - vc.vel.x) * k; vc.vel.z += (ch * fwd - vc.vel.z) * k;
      vc.airTime = Math.min(vc.airTime, 0.6); // a flight is not a jump: no airtime cash farming
      return;
    }
    if (b.t <= 0 || P.dmg.wrecked || vc.flipped || vc.inWater) { P.popBalloons(); return; }
    if (vc.grounded) vc.launch(3.5, 0);
    else { vc.vel.y += (G.GRAVITY + (3.4 - vc.vel.y) * 2.5) * dt; const k = Math.exp(-0.35 * dt); vc.vel.x *= k; vc.vel.z *= k; } // cancel gravity, ease toward a slow rise, bleed speed so you drift
    if (b.grp) { const sw = Math.sin(G.realTime * 2.3) * 0.06, w = b.t < 1 ? 1 + Math.sin(G.realTime * 40) * 0.08 : 1; b.grp.rotation.set(sw, 0, -sw * 0.8); b.grp.scale.setScalar(w); }
  };
  P.unstick = function () {
    const n = G.City.nearestLane(P.safe ? P.safe.x : P.vc.pos.x, P.safe ? P.safe.z : P.vc.pos.z);
    P.vc.reset(n.x, G.World.groundHeight(n.x, n.z, 100, 200), n.z, n.heading);
    P.waterT = 0; P.stuckT = 0; P.vc.flipped = false; P.vc.flipRoll = 0; if (P.trail) P.trail.length = 0;
    G.HUD && G.HUD.toast && G.HUD.toast('BACK ON THE ROAD');
  };
  P.respawn = function () {
    P.deadSent = false;
    P.repair();
    const n = G.City.nearestLane(P.safe ? P.safe.x : P.vc.pos.x, P.safe ? P.safe.z : P.vc.pos.z);
    const y = G.World.groundHeight(n.x, n.z, 100, 200);
    P.vc.reset(n.x, y, n.z, n.heading);
    P.waterT = 0;
    G.events.emit('respawn', {});
  };
  P.fixedStep = function (dt) {
    const vc = P.vc, inp = G.Input.state;
    // jump-to-right assist: steer the roll (and pitch) back to level while airborne, no overshoot
    if (P.rightT > 0) { P.rightT -= dt; if (vc.grounded) P.rightT = 0; else { const er = M.wrap(vc.roll), ep = M.wrap(vc.pitch); vc.rollRate = M.clamp(-er * 9, -9, 9); vc.pitchRate = M.clamp(-ep * 6, -6, 6); } }
    if (P.enabled && !P.dmg.wrecked) {
      vc.input.throttle = inp.throttle; vc.input.brake = inp.brake; vc.input.steer = inp.steer; vc.input.handbrake = inp.handbrake;
      vc.input.nitro = inp.nitro; vc.input.airRoll = inp.airRoll;
    } else { const fwd = vc.vel.x * Math.sin(vc.heading) + vc.vel.z * Math.cos(vc.heading); vc.input.throttle = 0; vc.input.brake = fwd > 1 ? 0.3 : 0; vc.input.steer = 0; vc.input.handbrake = fwd > 1 ? 0 : 1; vc.input.nitro = 0; } // locked (countdowns, menus): slow down, but never creep into reverse
    if (G.AntiGrav.step(dt)) return; // Zone: Purple gravity shift
    P.balloonStep(dt);
    vc.step(dt);
  };
  P.update = function (dt) {
    const vc = P.vc, v = P.visual;
    vc.applyVisual(v, dt);
    G.AntiGrav.visual(v);
    v.chassis.updateMatrixWorld(true);
    P.dmg.update(dt);
    if (P.dmg.wrecked) { P.wreckT += dt; if (P.wreckT > 2.6 && !P.deadSent) { P.deadSent = true; G.Save.data.stats.wrecks++; G.events.emit('playerDead', {}); } }
    // blob shadow on the ground under the car
    const gh = G.World.groundHeight(vc.pos.x, vc.pos.z, vc.pos.y + 0.5);
    v.blob.position.set(vc.pos.x, gh + 0.03, vc.pos.z); v.blob.rotation.set(-Math.PI / 2, 0, vc.heading);
    v.blobMat.opacity = 0.7 * M.clamp01(1 - (vc.pos.y - gh) / 6);
    if (v.glow) v.glow.material.opacity = 0.5 + G.Sky.lights * 0.5;
    // headlights spot at night
    const L = G.Sky.lights;
    P.spot.intensity = L > 0.05 ? L * 900 : 0;
    const fx = Math.sin(vc.heading), fz = Math.cos(vc.heading);
    P.spot.position.set(vc.pos.x + fx * 2.2, vc.pos.y + 0.9, vc.pos.z + fz * 2.2);
    P.spot.target.position.set(vc.pos.x + fx * 22, vc.pos.y - 1.2, vc.pos.z + fz * 22);
    if (v.plume) { const k = v.plume.mat.uniforms.uI.value; P.rocketLight.intensity = k * 16; P.rocketLight.color.copy(v.plume.mat.uniforms.uCol.value); P.rocketLight.position.set(vc.pos.x - fx * (vc.hl + 2.6), vc.pos.y + 0.35, vc.pos.z - fz * (vc.hl + 2.6)); }
    // safe position tracking / water respawn
    P.safeT -= dt;
    if (vc.grounded && !vc.inWater && G.World.lastType !== 'water' && P.safeT <= 0 && vc.speed > 2) { P.safe = { x: vc.pos.x, z: vc.pos.z, heading: vc.heading }; P.safeT = 1; }
    if (vc.inWater) { P.waterT += dt; if (P.waterT > 1.8) P.unstick(); }
    if (vc.pos.y < -40) P.unstick();
    // automatic unstick: wheels spinning without going anywhere, or wedged in the air on something
    if (!P.dmg.wrecked) {
      // last resort only for a physically wedged car: it can't move forwards OR backwards, or it is
      // hung up in the air on something. Nose against a wall? Reverse. That never resets you.
      if (vc.speed > 2.5) P.dirMask = 0;
      P.dirMask = (P.dirMask || 0) | (vc.input.throttle > 0.5 ? 1 : 0) | (vc.input.brake > 0.5 ? 2 : 0);
      const wedged = (P.dirMask === 3 && vc.speed < 1 && !vc.flipped) || (!vc.grounded && vc.speed < 1 && Math.abs(vc.vel.y) < 1);
      if (wedged) P.stuckT = (P.stuckT || 0) + dt; else P.stuckT = Math.max(0, (P.stuckT || 0) - dt * 2);
      if (P.stuckT > 6) { P.stuckT = 0; P.dirMask = 0; P.unstick(); }
      if (vc.flipped && vc.flipT > 9) P.unstick();
      if (vc.flipped && !P.flipHint) { P.flipHint = true; G.HUD && G.HUD.toast && G.HUD.toast('PRESS Q TO JUMP BACK OVER'); } else if (!vc.flipped) P.flipHint = false;
    }
    // stats
    if (P.enabled) {
      const st = G.Save.data.stats; P.odo += vc.speed * dt;
      st.topSpeed = Math.max(st.topSpeed, vc.speed);
      if (P.odo > 100) { st.distance += P.odo; P.odo = 0; }
    }
    G.FX && G.FX.vehicleEffects(vc, v, dt, true);
    G.Specials && G.Specials.update(dt);
  };
  return P;
})();
