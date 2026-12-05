// ---------------------------------------------------------------------------
// FX — GPU-instanced billboard particles (alpha + additive systems with
// velocity-stretched sparks), skid marks, explosions (fireball shells,
// shockwave, flash lights, scorch decals, ember debris), nitro flames,
// tyre smoke, dust, water geysers and splashes.
// ---------------------------------------------------------------------------
G.FX = (() => {
  const FX = {};

  class Particles {
    constructor(scene, cap, additive) {
      this.cap = cap; this.n = 0; this.additive = additive;
      const k = (n) => new Float32Array(cap * n);
      this.pos = k(3); this.vel = k(3); this.life = k(1); this.max = k(1); this.s0 = k(1); this.s1 = k(1); this.c0 = k(4); this.c1 = k(4);
      this.rot = k(1); this.rv = k(1); this.drag = k(1); this.grav = k(1); this.frame = k(1); this.str = k(1); this.ground = k(1);
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const ia = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
      this.aPos = ia(3); this.aVel = ia(3); this.aCol = ia(4); this.aMisc = ia(4); // size, rot, frame, stretch
      g.setAttribute('iPos', this.aPos); g.setAttribute('iVel', this.aVel); g.setAttribute('iCol', this.aCol); g.setAttribute('iMisc', this.aMisc);
      g.instanceCount = 0;
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: G.Tex.particles }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.001 } },
        vertexShader: /* glsl */`
          attribute vec3 iPos; attribute vec3 iVel; attribute vec4 iCol; attribute vec4 iMisc;
          varying vec2 vUv; varying vec4 vCol; varying float vFog;
          void main(){
            vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
            vec2 c = position.xy;
            float r = iMisc.y, cs = cos(r), sn = sin(r);
            vec2 q = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs) * iMisc.x;
            if (iMisc.w > 0.0) {
              vec3 v = (modelViewMatrix * vec4(iVel, 0.0)).xyz;
              float l = length(v.xy);
              vec2 d = l > 1e-4 ? v.xy / l : vec2(0.0, 1.0);
              vec2 cc = vec2(c.x * iMisc.x, c.y * iMisc.x * (1.0 + l * iMisc.w));
              q = vec2(d.y * cc.x + d.x * cc.y, -d.x * cc.x + d.y * cc.y);
            }
            mv.xy += q;
            gl_Position = projectionMatrix * mv;
            float f = iMisc.z;
            vUv = (uv + vec2(mod(f, 2.0), floor(f / 2.0))) * 0.5;
            vCol = iCol; vFog = -mv.z;
          }`,
        fragmentShader: /* glsl */`
          uniform sampler2D map; uniform vec3 fogColor; uniform float fogDensity;
          varying vec2 vUv; varying vec4 vCol; varying float vFog;
          void main(){
            vec4 t = texture2D(map, vUv);
            float fog = 1.0 - exp(-fogDensity * fogDensity * vFog * vFog);
            ${additive ? 'gl_FragColor = vec4(vCol.rgb * t.rgb * t.a * vCol.a * (1.0 - fog), 1.0);' : 'gl_FragColor = vec4(mix(vCol.rgb * t.rgb, fogColor, fog), t.a * vCol.a);'}
          }`,
        transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 30 : 20;
      this.mesh.layers.set(2);
      scene.add(this.mesh); this.geo = g; this.mat = mat;
    }
    emit(o) {
      if (this.n >= this.cap) return;
      const i = this.n++;
      this.pos[i * 3] = o.x; this.pos[i * 3 + 1] = o.y; this.pos[i * 3 + 2] = o.z;
      this.vel[i * 3] = o.vx || 0; this.vel[i * 3 + 1] = o.vy || 0; this.vel[i * 3 + 2] = o.vz || 0;
      this.life[i] = 0; this.max[i] = o.life || 1; this.s0[i] = o.size || 1; this.s1[i] = o.size1 != null ? o.size1 : (o.size || 1);
      const c0 = o.c0 || [1, 1, 1, 1], c1 = o.c1 || [c0[0], c0[1], c0[2], 0];
      for (let k = 0; k < 4; k++) { this.c0[i * 4 + k] = c0[k]; this.c1[i * 4 + k] = c1[k]; }
      this.rot[i] = o.rot != null ? o.rot : Math.random() * TAU; this.rv[i] = o.rv != null ? o.rv : (Math.random() - 0.5) * 1.5;
      this.drag[i] = o.drag || 0; this.grav[i] = o.grav || 0; this.frame[i] = o.frame != null ? o.frame : (Math.random() < 0.5 ? 0 : 1); this.str[i] = o.stretch || 0;
      this.ground[i] = o.ground != null ? o.ground : -999;
    }
    update(dt) {
      let n = this.n;
      for (let i = 0; i < n; i++) {
        this.life[i] += dt;
        if (this.life[i] >= this.max[i]) { n--; this.copy(n, i); i--; continue; }
        const d = Math.max(0, 1 - this.drag[i] * dt);
        this.vel[i * 3] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt; this.vel[i * 3 + 2] *= d;
        this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
        if (this.pos[i * 3 + 1] < this.ground[i]) { this.pos[i * 3 + 1] = this.ground[i]; this.vel[i * 3 + 1] *= -0.35; this.vel[i * 3] *= 0.7; this.vel[i * 3 + 2] *= 0.7; }
        this.rot[i] += this.rv[i] * dt;
      }
      this.n = n;
      const P = this.aPos.array, V = this.aVel.array, Cc = this.aCol.array, Mi = this.aMisc.array;
      for (let i = 0; i < n; i++) {
        const t = this.life[i] / this.max[i];
        P[i * 3] = this.pos[i * 3]; P[i * 3 + 1] = this.pos[i * 3 + 1]; P[i * 3 + 2] = this.pos[i * 3 + 2];
        V[i * 3] = this.vel[i * 3]; V[i * 3 + 1] = this.vel[i * 3 + 1]; V[i * 3 + 2] = this.vel[i * 3 + 2];
        for (let k = 0; k < 4; k++) Cc[i * 4 + k] = this.c0[i * 4 + k] + (this.c1[i * 4 + k] - this.c0[i * 4 + k]) * t;
        const fade = Math.min(1, t * 12); Cc[i * 4 + 3] *= fade;
        Mi[i * 4] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(t); Mi[i * 4 + 1] = this.rot[i]; Mi[i * 4 + 2] = this.frame[i]; Mi[i * 4 + 3] = this.str[i];
      }
      this.geo.instanceCount = n;
      for (const a of [this.aPos, this.aVel, this.aCol, this.aMisc]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
      this.mat.uniforms.fogColor.value.copy(G.Sky.fog.color); this.mat.uniforms.fogDensity.value = 1.3 / G.Sky.fog.far;
    }
    copy(from, to) {
      const f3 = (a) => { a[to * 3] = a[from * 3]; a[to * 3 + 1] = a[from * 3 + 1]; a[to * 3 + 2] = a[from * 3 + 2]; };
      const f4 = (a) => { for (let k = 0; k < 4; k++) a[to * 4 + k] = a[from * 4 + k]; };
      f3(this.pos); f3(this.vel); f4(this.c0); f4(this.c1);
      for (const a of [this.life, this.max, this.s0, this.s1, this.rot, this.rv, this.drag, this.grav, this.frame, this.str, this.ground]) a[to] = a[from];
    }
  }

  // ------------------------------------------------------------ skid marks
  class Skids {
    constructor(scene, cap = 2400) {
      this.cap = cap; this.i = 0;
      const g = new THREE.BufferGeometry();
      this.pos = new Float32Array(cap * 4 * 3); this.bir = new Float32Array(cap * 4); this.alp = new Float32Array(cap * 4);
      const idx = []; for (let k = 0; k < cap; k++) idx.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3);
      g.setIndex(idx);
      this.aPos = new THREE.BufferAttribute(this.pos, 3); this.aBir = new THREE.BufferAttribute(this.bir, 1); this.aAlp = new THREE.BufferAttribute(this.alp, 1);
      for (const a of [this.aPos, this.aBir, this.aAlp]) a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('position', this.aPos); g.setAttribute('aBirth', this.aBir); g.setAttribute('aAlpha', this.aAlp);
      this.mat = new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, fogColor: { value: new THREE.Color() }, fogDensity: { value: 0.001 } },
        vertexShader: 'attribute float aBirth; attribute float aAlpha; uniform float uTime; varying float vA; varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vA = aAlpha * (1.0 - smoothstep(25.0, 60.0, uTime - aBirth)); vF = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 fogColor; uniform float fogDensity; varying float vA; varying float vF; void main(){ float fog = 1.0 - exp(-fogDensity*fogDensity*vF*vF); gl_FragColor = vec4(vec3(0.015), vA * 0.8 * (1.0 - fog)); }',
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.layers.set(2);
      scene.add(this.mesh); this.dirty = false;
    }
    add(a, b, w, alpha, ya, yb) {
      const k = this.i; this.i = (this.i + 1) % this.cap;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
      const P = this.pos, o = k * 12;
      P[o] = a.x + nx; P[o + 1] = ya; P[o + 2] = a.z + nz; P[o + 3] = a.x - nx; P[o + 4] = ya; P[o + 5] = a.z - nz;
      P[o + 6] = b.x - nx; P[o + 7] = yb; P[o + 8] = b.z - nz; P[o + 9] = b.x + nx; P[o + 10] = yb; P[o + 11] = b.z + nz;
      for (let q = 0; q < 4; q++) { this.bir[k * 4 + q] = G.time; this.alp[k * 4 + q] = alpha; }
      this.dirty = true;
    }
    update() {
      this.mat.uniforms.uTime.value = G.time; this.mat.uniforms.fogColor.value.copy(G.Sky.fog.color); this.mat.uniforms.fogDensity.value = 1.3 / G.Sky.fog.far;
      if (this.dirty) { this.aPos.needsUpdate = this.aBir.needsUpdate = this.aAlp.needsUpdate = true; this.dirty = false; }
    }
  }

  // ------------------------------------------------------------ explosion pieces
  function makeShell() {
    const m = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uSeed: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(normalMatrix * normal); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uT; uniform float uSeed; varying vec3 vN; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)) + uSeed) * 43758.5453); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y), mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
        void main(){
          float rim = pow(1.0 - abs(vN.z), 1.5);
          float n = n3(vP * 2.6 + uT * 3.0) * 0.6 + n3(vP * 5.3 - uT * 4.0) * 0.4;
          float heat = clamp(1.2 - uT * 1.6 + n * 0.5 - rim * 0.4, 0.0, 1.0);
          vec3 col = mix(vec3(0.6, 0.08, 0.02), vec3(1.0, 0.55, 0.12), heat);
          col = mix(col, vec3(1.0, 0.95, 0.75), heat * heat);
          float a = (1.0 - smoothstep(0.35, 1.0, uT)) * (0.35 + n * 0.9) * (1.0 - rim * 0.6);
          gl_FragColor = vec4(col * a * 3.2, 1.0);
        }`,
    });
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), m); s.visible = false; s.frustumCulled = false; s.renderOrder = 31; return s;
  }

  FX.init = function (scene) {
    FX.scene = scene;
    FX.alpha = new Particles(scene, 3200, false);
    FX.add = new Particles(scene, 3000, true);
    FX.skids = new Skids(scene);
    FX.shells = []; for (let i = 0; i < 4; i++) { const s = makeShell(); scene.add(s); FX.shells.push({ m: s, t: 9 }); }
    const ringMat = new THREE.MeshBasicMaterial({ map: G.Tex.glow, color: 0xffb070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    FX.rings = []; for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), ringMat.clone()); r.rotation.x = -Math.PI / 2; r.visible = false; r.renderOrder = 32; scene.add(r); FX.rings.push({ m: r, t: 9 }); }
    FX.lights = []; for (let i = 0; i < 2; i++) { const l = new THREE.PointLight(0xffa050, 0, 80, 1.6); scene.add(l); FX.lights.push({ l, t: 9, peak: 0 }); }
    const scMat = new THREE.MeshBasicMaterial({ map: G.Tex.glow, color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    FX.scorch = []; for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), scMat.clone()); s.rotation.x = -Math.PI / 2; s.visible = false; s.renderOrder = 4; scene.add(s); FX.scorch.push({ m: s, t: 999 }); }
    FX.chunks = []; const cg = new THREE.DodecahedronGeometry(0.22, 0), cm = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.9, emissive: new THREE.Color(1, 0.35, 0.05), emissiveIntensity: 1.5 });
    for (let i = 0; i < 36; i++) { const m = new THREE.Mesh(cg, cm); m.visible = false; m.castShadow = true; scene.add(m); FX.chunks.push({ m, v: new THREE.Vector3(), w: new THREE.Vector3(), t: 9 }); }
    FX.geysers = [];
    FX.wheelLast = [null, null, null, null];
    // blood splat decals
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
    g.fillStyle = '#fff';
    const blob = (x, y, r) => { g.beginPath(); for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU, rr = r * (0.7 + Math.random() * 0.45); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); };
    blob(64, 64, 34); for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, d = 30 + Math.random() * 28; blob(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 3 + Math.random() * 7); }
    const bt = new THREE.CanvasTexture(cv);
    const bm = new THREE.MeshBasicMaterial({ map: bt, color: 0x4a0606, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    FX.splats = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bm.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 4; m.layers.set(2); scene.add(m); FX.splats.push({ m, t: 999, grow: 0, size: 1 }); }
    G.events.on('impact', e => FX.impactSparks(e.x, e.y, e.z, e.nx, e.nz, e.strength));
    G.events.on('carHit', e => FX.impactSparks(e.x, e.y, e.z, 0, 0, e.strength * 0.7));
    G.events.on('splash', e => FX.splash(e.x, e.y, e.z, e.speed));
    G.events.on('land', e => { if (e.impact > 9 && e.self) { const p = e.self.pos; for (let k = 0; k < Math.min(40, e.impact * 2); k++) FX.add.emit({ x: p.x + G.rand.range(-1, 1), y: p.y + 0.15, z: p.z + G.rand.range(-1.8, 1.8), vx: e.self.vel.x * 0.6 + G.rand.range(-6, 6), vy: G.rand.range(1, 5), vz: e.self.vel.z * 0.6 + G.rand.range(-6, 6), life: G.rand.range(0.25, 0.6), size: 0.09, c0: [4, 2.4, 0.9, 1], c1: [3, 0.6, 0.1, 0], frame: 3, stretch: 0.06, grav: 18, ground: p.y }); FX.dustBurst(p.x, p.y, p.z, e.impact); } });
    G.events.on('shift', e => { if (e.up && G.Player.vc && G.Player.vc.rpm > 6000 && G.Player.enabled) FX.backfire(G.Player.visual); });
  };

  // ------------------------------------------------------------ emitters
  FX.impactSparks = function (x, y, z, nx, nz, strength) {
    const n = Math.min(70, 6 + strength * 3.5);
    for (let i = 0; i < n; i++) {
      const sp = G.rand.range(3, 7 + strength * 0.5);
      FX.add.emit({ x, y, z, vx: nx * sp * 0.6 + G.rand.range(-1, 1) * sp, vy: G.rand.range(1, 6), vz: nz * sp * 0.6 + G.rand.range(-1, 1) * sp, life: G.rand.range(0.25, 0.7), size: G.rand.range(0.05, 0.1), c0: [5, 3, 1.2, 1], c1: [3, 0.6, 0.1, 0], frame: 3, stretch: 0.07, grav: 16, drag: 1.2, ground: y - 0.6 });
    }
    if (strength > 8) for (let i = 0; i < 6; i++) FX.alpha.emit({ x, y, z, vx: G.rand.range(-2, 2), vy: G.rand.range(0.5, 2), vz: G.rand.range(-2, 2), life: G.rand.range(0.8, 1.6), size: 0.8, size1: 3.2, c0: [0.5, 0.5, 0.5, 0.35], c1: [0.4, 0.4, 0.4, 0], drag: 1.5 });
    if (strength > 4) { G.CameraRig && G.CameraRig.shake(Math.min(0.9, strength * 0.04)); }
    if (strength > 10) { const fx = G.Render.fx; fx.flashColor.set(1, 1, 1); fx.flashAmt = Math.min(0.25, strength * 0.008); }
  };
  FX.scrapeSparks = function (x, y, z, vx, vz) {
    for (let i = 0; i < 3; i++) FX.add.emit({ x, y, z, vx: vx * 0.5 + G.rand.range(-2, 2), vy: G.rand.range(0.5, 3), vz: vz * 0.5 + G.rand.range(-2, 2), life: G.rand.range(0.2, 0.5), size: 0.06, c0: [5, 3, 1, 1], c1: [3, 0.5, 0.1, 0], frame: 3, stretch: 0.08, grav: 14, ground: y - 0.4 });
  };
  FX.dustBurst = function (x, y, z, k) {
    for (let i = 0; i < 10; i++) FX.alpha.emit({ x: x + G.rand.range(-1.5, 1.5), y: y + 0.2, z: z + G.rand.range(-1.5, 1.5), vx: G.rand.range(-4, 4), vy: G.rand.range(0.2, 1.5), vz: G.rand.range(-4, 4), life: G.rand.range(0.8, 1.6), size: 1, size1: 3.5 + k * 0.1, c0: [0.6, 0.58, 0.55, 0.35], c1: [0.6, 0.58, 0.55, 0], drag: 2 });
  };
  FX.backfire = function (v) {
    if (!v) return;
    v.chassis.updateMatrixWorld(true);
    const pv = new THREE.Vector3();
    for (const e of v.exhausts) {
      pv.set(e[0], e[1], e[2] - 0.1).applyMatrix4(v.chassis.matrixWorld);
      for (let k = 0; k < 8; k++) FX.add.emit({ x: pv.x, y: pv.y, z: pv.z, vx: G.rand.range(-1, 1), vy: G.rand.range(0, 1), vz: G.rand.range(-1, 1), life: 0.12, size: 0.35, size1: 0.1, c0: [5, 2.5, 0.6, 1], c1: [3, 0.5, 0.1, 0], frame: 2 });
    }
    G.Audio && G.Audio.pop();
  };
  FX.splash = function (x, y, z, speed) {
    const n = 60 + Math.min(80, speed * 3);
    for (let i = 0; i < n; i++) {
      const a = G.rand.range(0, TAU), r = G.rand.range(0, 4), up = G.rand.range(4, 9 + speed * 0.3);
      FX.alpha.emit({ x: x + Math.cos(a) * r, y, z: z + Math.sin(a) * r, vx: Math.cos(a) * G.rand.range(1, 5), vy: up, vz: Math.sin(a) * G.rand.range(1, 5), life: G.rand.range(0.8, 1.8), size: 0.6, size1: 2.4, c0: [0.92, 0.96, 1, 0.8], c1: [0.85, 0.92, 1, 0], grav: 14, drag: 0.5 });
    }
    const r = FX.rings.find(q => q.t > 1) || FX.rings[0];
    r.t = 0; r.water = true; r.m.position.set(x, y + 0.05, z); r.m.visible = true; r.m.material.color.setRGB(0.6, 0.75, 0.85);
    G.CameraRig && G.CameraRig.shake(0.4);
  };
  FX.blood = function (x, y, z, vx, vz, k = 1) {
    for (let i = 0; i < 46 * k; i++) FX.alpha.emit({ x: x + G.rand.range(-0.2, 0.2), y: y + G.rand.range(-0.3, 0.3), z: z + G.rand.range(-0.2, 0.2), vx: vx * 0.45 + G.rand.range(-3, 3), vy: G.rand.range(1, 5), vz: vz * 0.45 + G.rand.range(-3, 3), life: G.rand.range(0.5, 1.1), size: G.rand.range(0.08, 0.2), size1: 0.05, c0: [0.45, 0.02, 0.02, 1], c1: [0.3, 0.01, 0.01, 0.6], frame: 2, grav: 16, ground: y - 1.1 });
    for (let i = 0; i < 6 * k; i++) FX.alpha.emit({ x, y, z, vx: vx * 0.2 + G.rand.range(-1, 1), vy: G.rand.range(0.2, 1), vz: vz * 0.2 + G.rand.range(-1, 1), life: G.rand.range(0.5, 0.9), size: 0.4, size1: 1.4, c0: [0.5, 0.05, 0.04, 0.55], c1: [0.4, 0.03, 0.03, 0], drag: 2 });
    // trail of drops on the ground along the impact direction
    const sp = Math.hypot(vx, vz) || 1;
    for (let k2 = 0; k2 < 3; k2++) { const d = 1.5 + k2 * 2.5; FX.splat(x + vx / sp * d + G.rand.range(-0.5, 0.5), z + vz / sp * d + G.rand.range(-0.5, 0.5), 0.6 + Math.random() * 0.6, 0); }
  };
  FX.splat = function (x, z, size, grow) {
    const s = FX.splats.reduce((a, b) => (b.t > a.t ? b : a));
    s.t = 0; s.grow = grow; s.size = size; s.m.visible = true; s.m.rotation.z = Math.random() * TAU;
    s.m.position.set(x, G.World.groundHeight(x, z, 50, 60) + 0.035, z); s.m.scale.setScalar(grow ? size * 0.2 : size); s.m.material.opacity = 0.9;
  };
  FX.bloodPool = function (x, y, z) { FX.splat(x, z, 2.2 + Math.random(), 1); };
  FX.glass = function (x, y, z, vel, n = 26) {
    const vx = vel ? vel.x : 0, vz = vel ? vel.z : 0;
    for (let i = 0; i < n; i++) FX.add.emit({ x: x + G.rand.range(-0.4, 0.4), y: y + G.rand.range(-0.2, 0.3), z: z + G.rand.range(-0.4, 0.4), vx: vx * 0.6 + G.rand.range(-3, 3), vy: G.rand.range(0.5, 4), vz: vz * 0.6 + G.rand.range(-3, 3), life: G.rand.range(0.5, 1.2), size: G.rand.range(0.05, 0.11), c0: [1.6, 1.9, 2.1, 1], c1: [0.8, 1, 1.2, 0], frame: 3, grav: 18, ground: y - 1.2, rv: G.rand.range(-12, 12) });
  };
  FX.geyser = function (x, y, z) { FX.geysers.push({ x, y, z, t: 0, life: 12 }); };

  FX.explosion = function (x, y, z, power = 1, kind) {
    const pw = power;
    // fire
    for (let i = 0; i < 70 * pw; i++) {
      const a = G.rand.range(0, TAU), el = G.rand.range(-0.2, 1.2), s = G.rand.range(3, 11) * pw;
      FX.add.emit({ x: x + G.rand.range(-0.5, 0.5), y: y + G.rand.range(0, 0.8), z: z + G.rand.range(-0.5, 0.5), vx: Math.cos(a) * Math.cos(el) * s, vy: Math.sin(el) * s + 2, vz: Math.sin(a) * Math.cos(el) * s,
        life: G.rand.range(0.45, 1.0), size: G.rand.range(2, 3.8) * pw, size1: G.rand.range(4.5, 8.5) * pw, c0: [6, 3.6, 1.2, 1], c1: [1.2, 0.18, 0.04, 0], drag: 3.2, frame: G.rand.chance(0.5) ? 0 : 1, rv: G.rand.range(-2, 2) });
    }
    // smoke column
    for (let i = 0; i < 16 * pw; i++) { // lighter, cleaner smoke
      FX.alpha.emit({ x: x + G.rand.range(-1.5, 1.5), y: y + G.rand.range(0, 2), z: z + G.rand.range(-1.5, 1.5), vx: G.rand.range(-3, 3), vy: G.rand.range(2, 7) * pw, vz: G.rand.range(-3, 3),
        life: G.rand.range(2.5, 5), size: 2 * pw, size1: G.rand.range(7, 12) * pw, c0: [0.3, 0.28, 0.27, 0.6], c1: [0.42, 0.4, 0.4, 0], drag: 0.9, rv: G.rand.range(-0.6, 0.6) });
    }
    // sparks / embers
    for (let i = 0; i < 120 * pw; i++) {
      const a = G.rand.range(0, TAU), s = G.rand.range(8, 30) * pw;
      FX.add.emit({ x, y: y + 0.5, z, vx: Math.cos(a) * s * G.rand.range(0.3, 1), vy: G.rand.range(4, 18), vz: Math.sin(a) * s * G.rand.range(0.3, 1), life: G.rand.range(0.6, 1.6), size: 0.09, c0: [6, 3, 1, 1], c1: [3, 0.6, 0.1, 0], frame: 3, stretch: 0.05, grav: 16, drag: 0.6, ground: y - 1 });
    }
    // fireball shells
    for (let k = 0; k < 3; k++) {
      const s = FX.shells.find(q => q.t > 1) || FX.shells[k % FX.shells.length];
      s.t = 0; s.pw = pw * 1.5 * (1 - k * 0.22); s.m.visible = true; s.m.position.set(x + G.rand.range(-0.6, 0.6), y + 1 + k * 0.6, z + G.rand.range(-0.6, 0.6)); s.m.material.uniforms.uSeed.value = Math.random() * 100;
    }
    // shockwave
    const r = FX.rings.find(q => q.t > 1) || FX.rings[0]; r.t = 0; r.water = false; r.m.position.set(x, y + 0.2, z); r.m.visible = true; r.m.material.color.setRGB(1, 0.7, 0.4);
    // flash light
    const L = FX.lights.find(q => q.t > 0.8) || FX.lights[0]; L.t = 0; L.peak = 9000 * pw; L.l.position.set(x, y + 2, z);
    // scorch
    const sc = FX.scorch.reduce((a, b) => (b.t > a.t ? b : a)); sc.t = 0; sc.m.visible = true;
    sc.m.position.set(x, G.World.groundHeight(x, z, y + 1) + 0.04, z); sc.m.scale.setScalar(7 * pw); sc.m.material.opacity = 0.85;
    // ember chunks
    for (let i = 0; i < 10 * pw; i++) {
      const c = FX.chunks.find(q => q.t > 3) || FX.chunks[i % FX.chunks.length];
      c.t = 0; c.m.visible = true; c.m.position.set(x, y + 0.6, z);
      const a = G.rand.range(0, TAU), s = G.rand.range(5, 14);
      c.v.set(Math.cos(a) * s, G.rand.range(6, 14), Math.sin(a) * s); c.w.set(G.rand.range(-9, 9), G.rand.range(-9, 9), G.rand.range(-9, 9));
    }
    // world reactions
    const pv = G.Player && G.Player.vc ? G.Player.vc.pos : null, dpl = pv ? Math.hypot(pv.x - x, pv.y - y, pv.z - z) : 90;
    if (G.Game && G.Game.punch) G.Game.punch({ shake: M.clamp(1.9 - dpl / 45, 0.1, 1.2) * Math.max(0.6, pw), flash: M.clamp(0.95 - dpl / 90, 0, 0.8) * Math.min(1, pw + 0.35), color: [1, 0.78, 0.5], stop: dpl < 22 ? 0.06 + 0.05 * pw : 0 });

    G.Props && G.Props.blast(x, y, z, 9 * pw, pw);
    G.events.emit('explosion', { x, y, z, power: pw, kind });
  };

  // ------------------------------------------------------------ per-vehicle effects
  const wp = new THREE.Vector3();
  FX.vehicleEffects = function (vc, v, dt, isPlayer) {
    const b = vc.def.body, h = vc.heading, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(h), rz = Math.sin(h);
    const sp = vc.speed, surf = vc.surface;
    const loose = surf === 'grass' || surf === 'dirt' || surf === 'sand';
    const slip = Math.abs(vc.slip);
    const rearSkid = vc.grounded && ((vc.drifting && sp > 4) || (slip > 0.2 && sp > 6) || vc.wheelspin > 0.25 || (vc.input.handbrake && sp > 3));
    const frontSkid = vc.grounded && vc.input.brake > 0.8 && vc.fwdSpeed > 12;
    const wheels = [[b.track, b.wheelZ + b.WB / 2, true], [-b.track, b.wheelZ + b.WB / 2, true], [b.track, b.wheelZ - b.WB / 2, false], [-b.track, b.wheelZ - b.WB / 2, false]];
    for (let i = 0; i < 4; i++) {
      const [lx, lz, front] = wheels[i];
      const x = vc.pos.x - rx * lx + fx * lz, z = vc.pos.z - rz * lx + fz * lz;
      const skid = front ? frontSkid : rearSkid;
      const intensity = vc.drifting ? 1 : Math.min(1, slip * 2 + vc.wheelspin + (vc.input.handbrake ? 0.6 : 0) + (frontSkid ? 0.7 : 0));
      if (skid && !loose && isPlayer) {
        const y = G.World.groundHeight(x, z, vc.pos.y + 0.4) + 0.02;
        const last = FX.wheelLast[i];
        if (last && Math.hypot(x - last.x, z - last.z) > 0.35) { FX.skids.add(last, { x, z }, b.wheelW * 0.95, M.clamp(intensity, 0.3, 1), last.y, y); FX.wheelLast[i] = { x, z, y }; }
        else if (!last) FX.wheelLast[i] = { x, z, y };
      } else if (isPlayer) FX.wheelLast[i] = null;
      // smoke / dust
      if (!front && (skid || (loose && sp > 6 && vc.grounded))) {
        const rate = loose ? (6 + sp * 0.5) : (vc.drifting ? 30 + sp * 0.6 : 18 * intensity);
        let n = rate * dt; while (n > 0) { if (Math.random() < n) {
          const c = loose ? (surf === 'grass' ? [0.36, 0.38, 0.24] : [0.55, 0.47, 0.36]) : (vc.smokeRGB || [0.88, 0.88, 0.9]);
          FX.alpha.emit({ x: x + G.rand.range(-0.2, 0.2), y: vc.pos.y + 0.25, z: z + G.rand.range(-0.2, 0.2), vx: vc.vel.x * 0.25 + G.rand.range(-1.2, 1.2), vy: G.rand.range(0.4, 1.6), vz: vc.vel.z * 0.25 + G.rand.range(-1.2, 1.2),
            life: G.rand.range(1.4, 2.6), size: 0.7, size1: loose ? 3.2 : 4.6, c0: [c[0], c[1], c[2], loose ? 0.45 : 0.32], c1: [c[0], c[1], c[2], 0], drag: 1.6, rv: G.rand.range(-0.8, 0.8) });
        } n -= 1; }
      }
    }
    // nitro flames
    if (vc.nitroActive && v) {
      v.chassis.updateMatrixWorld(true);
      for (const e of (v.boosters || v.exhausts)) {
        wp.set(e[0], e[1], e[2] - 0.08).applyMatrix4(v.chassis.matrixWorld);
        for (let k = 0; k < 3; k++) {
          const s = G.rand.range(6, 12);
          FX.add.emit({ x: wp.x, y: wp.y, z: wp.z, vx: vc.vel.x - fx * s, vy: G.rand.range(-0.3, 0.5), vz: vc.vel.z - fz * s, life: G.rand.range(0.08, 0.16), size: 0.42, size1: 0.12, c0: [1.4, 2.6, 6, 1], c1: [3, 0.8, 4, 0], frame: 2 });
        }
        FX.add.emit({ x: wp.x, y: wp.y, z: wp.z, vx: vc.vel.x - fx * 3, vy: 0, vz: vc.vel.z - fz * 3, life: 0.05, size: 0.9, size1: 0.5, c0: [2, 3.5, 8, 1], c1: [1, 2, 6, 0], frame: 2 });
      }
    }
    if (vc.dmg && vc.grounded && sp > 3) vc.dmg.missing.forEach((m, i) => { if (!m) return; const [lx, lz] = wheels[i]; const x = vc.pos.x - rx * lx + fx * lz, z = vc.pos.z - rz * lx + fz * lz; FX.scrapeSparks(x, vc.pos.y + 0.1, z, vc.vel.x, vc.vel.z); if (Math.random() < 0.3) FX.scrapeSparks(x, vc.pos.y + 0.1, z, vc.vel.x, vc.vel.z); });
    if (vc.flameColor && v && isPlayer && vc.input.throttle > 0.8 && vc.rpm > 4200 && Math.random() < 0.6) {
      const fc = vc.flameColor;
      for (const e of v.exhausts) { wp.set(e[0], e[1], e[2] - 0.06).applyMatrix4(v.chassis.matrixWorld); FX.add.emit({ x: wp.x, y: wp.y, z: wp.z, vx: vc.vel.x - fx * 4, vy: G.rand.range(0, 0.6), vz: vc.vel.z - fz * 4, life: 0.09, size: 0.32, size1: 0.08, c0: [fc.r * 4, fc.g * 4, fc.b * 4, 1], c1: [fc.r, fc.g * 0.5, fc.b * 0.5, 0], frame: 2 }); }
    }
    // scraping sparks
    if (vc.scrape > 5 && vc.contactPt && isPlayer) FX.scrapeSparks(vc.contactPt.x, vc.contactPt.y, vc.contactPt.z, vc.vel.x, vc.vel.z);
    // water wake
    if (vc.inWater && Math.random() < 0.5) FX.alpha.emit({ x: vc.pos.x + G.rand.range(-1, 1), y: G.City.WATER_Y + 0.2, z: vc.pos.z + G.rand.range(-1, 1), vx: G.rand.range(-1, 1), vy: G.rand.range(1, 3), vz: G.rand.range(-1, 1), life: 1, size: 0.8, size1: 2, c0: [0.9, 0.95, 1, 0.5], c1: [0.9, 0.95, 1, 0], grav: 4 });
  };

  // SECOND LIFE: a gold pillar of light on the car, two shockwaves, a flash and sparkles spiralling up it
  FX.revive = function (vc) {
    if (!FX.pillar) {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 0.62, 0.15), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      FX.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.1, 60, 24, 1, true).translate(0, 30, 0), m); FX.pillar.renderOrder = 33; FX.pillar.frustumCulled = false; FX.scene.add(FX.pillar);
    }
    const p = vc.pos; FX.rev = { vc, t: 0 }; FX.pillar.visible = true; FX.pillar.position.copy(p);
    for (let k = 0; k < 2; k++) { const r = FX.rings.find(q => q.t > 1) || FX.rings[k]; r.t = -k * 0.35; r.water = false; r.m.position.set(p.x, p.y + 0.3, p.z); r.m.visible = true; r.m.material.color.setRGB(1, 0.85, 0.3); r.m.scale.setScalar(1); r.m.material.opacity = 0; }
    const L = FX.lights.find(q => q.t > 0.8) || FX.lights[0]; L.t = 0; L.peak = 2200; L.l.color.setRGB(1, 0.85, 0.4); L.l.position.set(p.x, p.y + 3, p.z);
    for (let i = 0; i < 90; i++) { const a = G.rand.range(0, TAU), s = G.rand.range(4, 16); FX.add.emit({ x: p.x, y: p.y + 0.8, z: p.z, vx: Math.cos(a) * s, vy: G.rand.range(3, 14), vz: Math.sin(a) * s, life: G.rand.range(0.6, 1.4), size: 0.12, c0: [5, 4, 1.2, 1], c1: [3, 1.6, 0.2, 0], frame: 3, stretch: 0.05, grav: 10, drag: 0.8 }); }
  };
  function reviveStep(dt) {
    const R = FX.rev; if (!R) return; R.t += dt; const p = R.vc.pos, D = 1.8;
    if (R.t > D) { FX.pillar.visible = false; FX.rev = null; return; }
    FX.pillar.position.copy(p); FX.pillar.rotation.y += dt * 2; const k = R.t / D;
    FX.pillar.material.opacity = 0.22 * Math.min(1, R.t * 8) * (1 - k * k);
    for (let i = 0; i < 4; i++) { const a = R.t * 9 + i * TAU / 4, r = 2.2 - k; FX.add.emit({ x: p.x + Math.cos(a) * r, y: p.y + 0.3 + R.t * 6, z: p.z + Math.sin(a) * r, vx: 0, vy: G.rand.range(4, 9), vz: 0, life: 0.7, size: 0.35, size1: 0.05, c0: [5, 4, 1.4, 1], c1: [2, 1.2, 0.2, 0], frame: 2, grav: 0 }); }
  }
  FX.update = function (dt) {
    reviveStep(dt);
    for (const g of FX.geysers) {
      g.t += dt; const k = 1 - g.t / g.life;
      for (let i = 0; i < 6; i++) FX.alpha.emit({ x: g.x + G.rand.range(-0.15, 0.15), y: g.y, z: g.z + G.rand.range(-0.15, 0.15), vx: G.rand.range(-1.2, 1.2), vy: G.rand.range(9, 14) * k, vz: G.rand.range(-1.2, 1.2), life: G.rand.range(0.9, 1.5), size: 0.35, size1: 1.6, c0: [0.85, 0.92, 1, 0.7], c1: [0.85, 0.92, 1, 0], grav: 14, ground: g.y - 0.3 });
    }
    FX.geysers = FX.geysers.filter(g => g.t < g.life);
    for (const s of FX.splats) { if (!s.m.visible) continue; s.t += dt; if (s.grow && s.t < 4) s.m.scale.setScalar(s.size * (0.2 + 0.8 * M.smoothstep(0, 4, s.t))); if (s.t > 60) { s.m.material.opacity = 0.9 * (1 - M.smoothstep(60, 75, s.t)); if (s.t > 75) s.m.visible = false; } }
    for (const s of FX.shells) {
      if (s.t > 1) continue; s.t += dt / 0.9;
      s.m.scale.setScalar((1.2 + Math.pow(Math.min(1, s.t * 1.6), 0.5) * 5.5) * s.pw);
      s.m.position.y += dt * 2.5; s.m.material.uniforms.uT.value = s.t;
      if (s.t > 1) s.m.visible = false;
    }
    for (const r of FX.rings) {
      if (r.t > 1) continue; r.t += dt / (r.water ? 1.2 : 0.45); if (r.t < 0) continue; // negative t = a delayed ring
      const sc = r.water ? 1 + r.t * 9 : 1 + r.t * 26; r.m.scale.set(sc, sc, sc); r.m.material.opacity = (1 - r.t) * (r.water ? 0.6 : 1);
      if (r.t > 1) r.m.visible = false;
    }
    for (const L of FX.lights) { L.t += dt; L.l.intensity = L.t < 1 ? L.peak * Math.pow(1 - Math.min(1, L.t / 0.8), 2) : 0; }
    for (const s of FX.scorch) { if (!s.m.visible) continue; s.t += dt; s.m.material.opacity = 0.85 * (1 - M.smoothstep(25, 40, s.t)); if (s.t > 40) s.m.visible = false; }
    for (const c of FX.chunks) {
      if (c.t > 3) continue; c.t += dt;
      c.v.y -= 20 * dt; c.m.position.addScaledVector(c.v, dt); c.m.rotation.x += c.w.x * dt; c.m.rotation.y += c.w.y * dt;
      const gh = G.World.groundHeight(c.m.position.x, c.m.position.z, c.m.position.y + 0.5);
      if (c.m.position.y < gh + 0.15) { c.m.position.y = gh + 0.15; c.v.y *= -0.3; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.6); }
      if (c.t < 1.5 && Math.random() < 0.6) FX.add.emit({ x: c.m.position.x, y: c.m.position.y, z: c.m.position.z, vx: 0, vy: 0.5, vz: 0, life: 0.35, size: 0.25, size1: 0.05, c0: [4, 1.4, 0.3, 1], c1: [1, 0.2, 0.05, 0], frame: 2 });
      if (c.t < 2.2 && Math.random() < 0.25) FX.alpha.emit({ x: c.m.position.x, y: c.m.position.y, z: c.m.position.z, vx: 0, vy: 0.8, vz: 0, life: 1.2, size: 0.3, size1: 1.4, c0: [0.15, 0.14, 0.13, 0.5], c1: [0.2, 0.2, 0.2, 0] });
      if (c.t > 3) c.m.visible = false;
    }
    const fxr = G.Render.fx; fxr.flashAmt = M.damp(fxr.flashAmt, 0, 7, dt);
    FX.alpha.update(dt); FX.add.update(dt); FX.skids.update();
  };
  return FX;
})();
