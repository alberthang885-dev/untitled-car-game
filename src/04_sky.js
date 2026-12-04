// ---------------------------------------------------------------------------
// SKY & TIME OF DAY — keyframed atmosphere (sun, sky gradient, clouds, stars,
// moon, fog, grading), a procedural sky dome, sun/moon lighting with a
// player-following shadow frustum, and a PMREM environment for reflections.
// ---------------------------------------------------------------------------
G.SKY_GLSL = /* glsl */`
  uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uZenith; uniform vec3 uHorizon; uniform vec3 uGround;
  uniform float uCloud; uniform vec3 uCloudColor; uniform vec3 uCloudShade; uniform float uStars; uniform float uSkyTime;
  uniform vec3 uMoonDir; uniform float uNight; uniform vec3 uGlow; uniform float uSunSize; uniform float uHaze; uniform vec3 uBand; uniform float uBandA;
  float sh21(vec2 p){ p = fract(p*vec2(233.34, 851.73)); p += dot(p, p+23.45); return fract(p.x*p.y); }
  float sn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(sh21(i), sh21(i+vec2(1,0)), u.x), mix(sh21(i+vec2(0,1)), sh21(i+vec2(1,1)), u.x), u.y); }
  float sfbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a*sn(p); p = p*2.07 + vec2(1.7, 9.2); a *= 0.5; } return s; }
  vec3 skyColor(vec3 d, float withDiscs){
    float y = d.y;
    float h = clamp(y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.42));
    col = mix(col, uHorizon * 1.08, exp(-max(y, 0.0) * 18.0) * uHaze);
    // sunset: a soft pink band above the orange horizon (background only, the scene light stays neutral)
    col = mix(col, uBand, uBandA * exp(-pow((h - 0.15) / 0.12, 2.0)));
    float sd = max(dot(d, uSunDir), 0.0);
    float sunUp = smoothstep(-0.12, 0.05, uSunDir.y);
    col += uSunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.55 + pow(sd, 600.0) * 2.0) * sunUp;
    if (y > 0.0) {
      vec2 cp = d.xz / (y + 0.12) * 0.9 + vec2(uSkyTime * 0.006, uSkyTime * 0.002);
      float n = sfbm(cp * 1.6);
      float cov = smoothstep(1.0 - uCloud, 1.0 - uCloud + 0.32, n);
      float lit = 0.55 + 0.45 * pow(sd, 3.0);
      vec3 cc = mix(uCloudShade, uCloudColor, clamp((n - 0.35) * 1.8, 0.0, 1.0)) * lit;
      cc += uSunColor * pow(sd, 12.0) * 0.6 * (1.0 - cov * 0.5) * sunUp;
      col = mix(col, cc, cov * smoothstep(0.0, 0.18, y) * 0.92);
      if (uStars > 0.0) {
        vec3 sp = d * 380.0; vec3 id = floor(sp);
        float st = sh21(id.xy + id.z * 7.13);
        float tw = 0.6 + 0.4 * sin(uSkyTime * 3.0 + st * 60.0);
        float star = step(0.9965, st) * smoothstep(0.5, 0.0, length(fract(sp) - 0.5)) * tw;
        col += vec3(0.85, 0.9, 1.0) * star * uStars * 2.4 * (1.0 - cov) * smoothstep(0.02, 0.25, y);
      }
    }
    if (withDiscs > 0.5) {
      col += uSunColor * smoothstep(1.0 - uSunSize * 1.15, 1.0 - uSunSize, sd) * 26.0 * sunUp * (1.0 - smoothstep(0.0, -0.03, y));
      float md = max(dot(d, uMoonDir), 0.0);
      float moon = smoothstep(0.99955, 0.99968, md);
      col += vec3(0.85, 0.9, 1.0) * (moon * 7.0 + pow(md, 300.0) * 0.4) * uNight;
    }
    col += uGlow * exp(-abs(y) * 9.0) * uNight;
    if (y < 0.0) col = mix(col, uGround, smoothstep(0.0, -0.08, y));
    return col;
  }`;

G.Sky = (() => {
  const C = THREE.Color;
  // Keyframes over the 24h clock. Values are linear-ish HDR, tuned for ACES.
  const K = [
    { h: 0.0, zen: '#0b1224', hor: '#27314c', gnd: '#0c0f16', fog: '#1d2539', fogD: 0.0015, sun: '#aebce0', sunI: 0.45, hemiS: '#5a688e', hemiG: '#2a2620', hemiI: 0.75, exp: 1.12, cloud: 0.3, cc: '#4a5470', cs: '#1a2034', stars: 0.6, lights: 1, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#f2f4ff'], bloomT: 1.1 },
    { h: 4.8, zen: '#121a32', hor: '#323a58', gnd: '#0e1118', fog: '#262c44', fogD: 0.0014, sun: '#aebce0', sunI: 0.4, hemiS: '#5e6a90', hemiG: '#2a2620', hemiI: 0.75, exp: 1.1, cloud: 0.32, cc: '#525a78', cs: '#20263a', stars: 0.4, lights: 1, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#f2f4ff'], bloomT: 1.1 },
    { h: 6.0, zen: '#5a6f9a', hor: '#e6c2ae', gnd: '#3a3438', fog: '#cbb8b0', fogD: 0.0011, sun: '#ffd4b0', sunI: 1.8, hemiS: '#a8b6d4', hemiG: '#5a4e48', hemiI: 0.95, exp: 1.0, cloud: 0.36, cc: '#ffe8dc', cs: '#8a8298', stars: 0.05, lights: 0.45, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#fff8f2'], bloomT: 1.3 },
    { h: 7.6, zen: '#6c96cc', hor: '#e2e0da', gnd: '#46423c', fog: '#d6dadc', fogD: 0.0009, sun: '#fff0dc', sunI: 2.5, hemiS: '#b8cce6', hemiG: '#6a6458', hemiI: 1.0, exp: 0.98, cloud: 0.36, cc: '#ffffff', cs: '#aab2c2', stars: 0, lights: 0, glow: '#000000', grade: [1.0, 1.0, '#000000', '#ffffff'], bloomT: 1.5 },
    { h: 12.5, zen: '#5f92d6', hor: '#d2e2f0', gnd: '#4a4740', fog: '#cfdde8', fogD: 0.0008, sun: '#fff8ee', sunI: 2.9, hemiS: '#bcd2f0', hemiG: '#706a5e', hemiI: 1.05, exp: 0.94, cloud: 0.34, cc: '#ffffff', cs: '#b4bece', stars: 0, lights: 0, glow: '#000000', grade: [1.0, 1.0, '#000000', '#ffffff'], bloomT: 1.6 },
    { h: 16.6, zen: '#5f8fcc', hor: '#dcdad2', gnd: '#4a4640', fog: '#dcc8b8', fogD: 0.0009, sun: '#ffe8cc', sunI: 2.8, hemiS: '#b8c8e2', hemiG: '#6a6254', hemiI: 1.05, exp: 0.95, cloud: 0.36, cc: '#ffffff', cs: '#b2b6c2', stars: 0, lights: 0, glow: '#000000', grade: [1.0, 1.0, '#000000', '#ffffff'], bloomT: 1.6 },
    { h: 17.0, zen: '#4f6aa8', hor: '#f4a468', gnd: '#3a3436', fog: '#dcb8a4', fogD: 0.0011, sun: '#ffd0a0', sunI: 3.1, hemiS: '#b4bccc', hemiG: '#64564c', hemiI: 0.95, exp: 1.06, cloud: 0.52, cc: '#ffd2bc', cs: '#8c7e98', stars: 0, lights: 0.12, glow: '#000000', grade: [1.06, 1.05, '#000000', '#fff4ea'], bloomT: 1.6 },
    { h: 18.3, zen: '#1d1240', hor: '#ff9a5a', gnd: '#2a1a30', fog: '#9a4a78', fogD: 0.0018, sun: '#ffa868', sunI: 2.2, hemiS: '#8f78d8', hemiG: '#3a2238', hemiI: 1.15, exp: 1.08, cloud: 0.42, cc: '#ffb0c8', cs: '#4a2a68', stars: 0.25, lights: 0.9, glow: '#ff7a6a', grade: [1.12, 1.08, '#180a28', '#fff2f6'], bloomT: 0.9 },
    { h: 19.4, zen: '#2c3664', hor: '#b08c9c', gnd: '#1c1820', fog: '#5c5a74', fogD: 0.0013, sun: '#ffa088', sunI: 0.8, hemiS: '#6e74a2', hemiG: '#2e2428', hemiI: 0.82, exp: 1.08, cloud: 0.38, cc: '#b08098', cs: '#3a3048', stars: 0.25, lights: 0.85, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#f8f2ff'], bloomT: 1.15 },
    { h: 20.6, zen: '#0f1628', hor: '#2a3450', gnd: '#0c0f16', fog: '#1f283c', fogD: 0.0015, sun: '#aebce0', sunI: 0.45, hemiS: '#5a688e', hemiG: '#2a2620', hemiI: 0.75, exp: 1.12, cloud: 0.3, cc: '#4a5470', cs: '#1a2034', stars: 0.6, lights: 1, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#f2f4ff'], bloomT: 1.1 },
    { h: 24.0, zen: '#0b1224', hor: '#27314c', gnd: '#0c0f16', fog: '#1d2539', fogD: 0.0015, sun: '#aebce0', sunI: 0.45, hemiS: '#5a688e', hemiG: '#2a2620', hemiI: 0.75, exp: 1.12, cloud: 0.3, cc: '#4a5470', cs: '#1a2034', stars: 0.6, lights: 1, glow: '#b08068', grade: [1.0, 1.0, '#000000', '#f2f4ff'], bloomT: 1.1 },
  ];
  for (const k of K) for (const p of ['zen', 'hor', 'gnd', 'fog', 'sun', 'hemiS', 'hemiG', 'cc', 'cs', 'glow']) k[p] = new C(k[p]);
  for (const k of K) { k.lift = new C(k.grade[2]); k.gain = new C(k.grade[3]); }

  const PRESET_HOURS = { fixed: 17.0 }; // golden hour: pink/orange sky, low warm sun

  const S = {
    hour: 17.0, mode: 'fixed', speed: 0, // game hours per real second in cycle mode
    cur: {}, sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(),
    lightDir: new THREE.Vector3(), night: 0, lights: 0,
    envDirty: true, lastEnvHour: -99, envRT: null,
  };

  function sunDirFor(hour, out) {
    const a = ((hour - 6) / 12) * Math.PI; // 0 at 6am (east), PI at 6pm (west)
    // east is +X (sunrise over the lake), sun arcs through the south (+Z)
    out.set(Math.cos(a), Math.sin(a) * 0.86, 0.32 + 0.12 * Math.sin(a));
    return out.normalize();
  }

  S.evaluate = function (hour) {
    hour = ((hour % 24) + 24) % 24;
    let i = 0; while (i < K.length - 2 && K[i + 1].h <= hour) i++;
    const a = K[i], b = K[i + 1];
    const t = M.smoothstep(0, 1, (hour - a.h) / (b.h - a.h));
    const c = S.cur;
    for (const p of ['zen', 'hor', 'gnd', 'fog', 'sun', 'hemiS', 'hemiG', 'cc', 'cs', 'glow', 'lift', 'gain']) {
      if (!c[p]) c[p] = new C(); c[p].copy(a[p]).lerp(b[p], t);
    }
    for (const p of ['fogD', 'sunI', 'hemiI', 'exp', 'cloud', 'stars', 'lights', 'bloomT']) c[p] = M.lerp(a[p], b[p], t);
    c.sat = M.lerp(a.grade[0], b.grade[0], t); c.con = M.lerp(a.grade[1], b.grade[1], t);
    sunDirFor(hour, S.sunDir);
    S.moonDir.set(-0.45, 0.62, -0.64).normalize();
    S.night = M.smoothstep(0.02, -0.12, S.sunDir.y);
    S.lights = c.lights;
    // directional light follows the sun by day, the moon by night
    if (S.sunDir.y > -0.02) S.lightDir.copy(S.sunDir); else S.lightDir.copy(S.moonDir);
    if (S.lightDir.y < 0.36) { S.lightDir.y = 0.36; S.lightDir.normalize(); } // art call: a low golden sun would leave ground shadows paper-thin, so the light sits a touch higher than the disc
    return c;
  };

  // ---- sky dome ----
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3() }, uSunColor: { value: new C() }, uZenith: { value: new C() }, uHorizon: { value: new C() },
      uGround: { value: new C() }, uCloud: { value: 0.4 }, uCloudColor: { value: new C() }, uCloudShade: { value: new C() },
      uStars: { value: 0 }, uSkyTime: { value: 0 }, uMoonDir: { value: new THREE.Vector3() }, uNight: { value: 0 }, uGlow: { value: new C() },
      uSunSize: { value: 0.00045 }, uHaze: { value: 0.55 }, uBand: { value: new C('#df93aa') }, uBandA: { value: 0 },
    },
    vertexShader: /* glsl */`varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: G.SKY_GLSL + /* glsl */`varying vec3 vDir; void main(){ gl_FragColor = vec4(skyColor(normalize(vDir), 0.0), 1.0); }`, // the sun is a low-poly mesh now
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  S.uniforms = skyMat.uniforms;
  S.material = skyMat;

  S.init = function (scene) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(4500, 48, 24), skyMat);
    dome.frustumCulled = false; dome.renderOrder = -1000;
    S.dome = dome; scene.add(dome);

    S.fog = new THREE.Fog(0x9aa8c0, 300, 720); // linear: clear air close by, solid haze at the streaming edge (~680 m)
    scene.fog = S.fog;

    S.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
    scene.add(S.hemi);
    // low-poly sun: a faceted ball with a halo, far out along the sun direction
    S.sunMesh = new THREE.Group();
    const sb = new THREE.Mesh(new THREE.IcosahedronGeometry(70, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.3, 1.3), fog: false }));
    const halo = new THREE.Mesh(new THREE.CircleGeometry(150, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.7, 0.3), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.z = -20; S.sunMesh.add(sb, halo); S.sunMesh.renderOrder = -999; scene.add(S.sunMesh);
    // low-poly cloud clusters drifting high over the city
    S.clouds = new THREE.Group(); const cm = new THREE.MeshLambertMaterial({ color: 0x8a7a76, emissive: 0xe8d4cc, flatShading: true, fog: false }) /* mostly self-lit: no dark undersides */, crng = new G.RNG(31);
    for (let k = 0; k < 34; k++) {
      const a = crng.range(0, TAU), d = crng.range(500, 1700), cl = new THREE.Group();
      cl.position.set(Math.cos(a) * d, crng.range(230, 400), Math.sin(a) * d);
      for (let q = 0, n = crng.int(3, 6); q < n; q++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(crng.range(36, 72), 0), cm); m.position.set(q * crng.range(40, 60) - n * 25, crng.range(-8, 14), crng.range(-24, 24)); m.scale.y = 0.42; m.rotation.set(crng.range(0, 3), crng.range(0, 3), 0); cl.add(m); }
      S.clouds.add(cl);
    }
    scene.add(S.clouds);
    S.sun = new THREE.DirectionalLight(0xffffff, 3);
    S.sun.castShadow = true;
    const sc = S.sun.shadow.camera; sc.left = -95; sc.right = 95; sc.top = 95; sc.bottom = -95; sc.near = 1; sc.far = 700;
    S.sun.shadow.bias = -0.0006; S.sun.shadow.normalBias = 0.06;
    S.sun.shadow.mapSize.set(2048, 2048);
    sc.layers.enable(2); // props / pedestrians live on layer 2 (skipped by reflections) but still cast shadows
    scene.add(S.sun); scene.add(S.sun.target);
    S.applyShadowSize();
    G.events.on('settings', () => S.applyShadowSize());

    // environment scene for PMREM (sky + distant skyline silhouettes)
    S.envScene = new THREE.Scene();
    const envDome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat);
    S.envScene.add(envDome);
    const skyline = new THREE.Group();
    const bmat = new THREE.MeshBasicMaterial({ color: 0x0a0d14 });
    S.envWinMat = new THREE.MeshBasicMaterial({ color: 0xffc070 });
    const rng = new G.RNG(77);
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * TAU + rng.range(-0.03, 0.03);
      const h = rng.range(3, 16), w = rng.range(4, 9);
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h * 2, w), bmat);
      b.position.set(Math.cos(a) * 80, -h * 0.4 + h * 0.5, Math.sin(a) * 80); b.lookAt(0, b.position.y, 0);
      skyline.add(b);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 1.2), S.envWinMat);
      win.position.copy(b.position).multiplyScalar(0.94); win.position.y = b.position.y + 0.2; win.lookAt(0, win.position.y, 0);
      skyline.add(win);
    }
    S.envScene.add(skyline);
    S.pmrem = new THREE.PMREMGenerator(G.Render.renderer);
    S.pmrem.compileEquirectangularShader();
  };

  S.applyShadowSize = function () {
    const n = G.Settings.shadowSize();
    if (!S.sun) return;
    S.sun.castShadow = n > 0 && G.Save.settings.shadows;
    if (n > 0 && S.sun.shadow.mapSize.x !== n) {
      S.sun.shadow.mapSize.set(n, n);
      if (S.sun.shadow.map) { S.sun.shadow.map.dispose(); S.sun.shadow.map = null; }
    }
  };

  S.setMode = function () { S.mode = 'fixed'; S.hour = PRESET_HOURS.fixed; S.envDirty = true; };
  S.presetHours = PRESET_HOURS;

  const WARM = new C('#ffb070'), COOL = new C('#86a8ff'), BOUNCE = new C('#7a5a48');
  S.update = function (dt, focus) {
    if (S.mode === 'cycle') S.hour = (S.hour + dt * S.speed) % 24;
    const c = S.evaluate(S.hour);
    const u = skyMat.uniforms;
    u.uSunDir.value.copy(S.sunDir); u.uSunColor.value.copy(c.sun).multiplyScalar(1.0);
    u.uZenith.value.copy(c.zen); u.uHorizon.value.copy(c.hor); u.uGround.value.copy(c.gnd);
    u.uCloud.value = c.cloud; u.uCloudColor.value.copy(c.cc); u.uCloudShade.value.copy(c.cs);
    u.uStars.value = c.stars; u.uSkyTime.value = G.realTime; u.uMoonDir.value.copy(S.moonDir);
    u.uNight.value = S.night; u.uGlow.value.copy(c.glow).multiplyScalar(0.18);
    u.uBandA.value = M.clamp01(1 - Math.abs(S.hour - 17.1) / 1.4) * 0.62;
    const cine = G.Save.settings.gfx !== 'lite';
    S.fog.color.copy(c.fog); { const k = M.clamp01((c.fogD - 0.0008) / 0.001); S.fog.near = (cine ? 380 : 260) - k * 160; S.fog.far = 700 - k * 120; } // cinematic: clearer air; the city edge always vanishes in haze
    S.hemi.color.copy(c.hemiS); S.hemi.groundColor.copy(c.hemiG); S.hemi.intensity = c.hemiI;
    S.sun.color.copy(c.sun); S.sun.intensity = c.sunI;
    if (cine) { // coloured light: warm sun, cool blue sky fill -> light, bluish shadows
      S.sun.color.lerp(WARM, 0.35); S.sun.intensity *= 1.1;
      S.hemi.color.lerp(COOL, 0.3); S.hemi.groundColor.lerp(BOUNCE, 0.4); S.hemi.intensity *= 1.15;
    }
    if (S.sunMesh) { // low-poly sun + clouds ride along with the camera
      const cam = G.CameraRig && G.CameraRig.cam; if (cam) {
        S.sunMesh.position.copy(cam.position).addScaledVector(S.sunDir, 2200); S.sunMesh.rotation.y += dt * 0.05; S.sunMesh.lookAt(cam.position);
        S.clouds.position.set(cam.position.x, 0, cam.position.z); S.clouds.rotation.y += dt * 0.004;
      }
    }
    // shadow frustum follows the focus point, snapped to texels to stop shimmering
    if (focus) {
      const size = 190, tex = size / S.sun.shadow.mapSize.x;
      const fx = Math.round(focus.x / tex) * tex, fz = Math.round(focus.z / tex) * tex;
      S.sun.target.position.set(fx, 0, fz);
      S.sun.position.set(fx + S.lightDir.x * 320, S.lightDir.y * 320, fz + S.lightDir.z * 320);
      S.sun.target.updateMatrixWorld();
    }
    // grading
    const fx = G.Render.fx;
    fx.exposure = c.exp; fx.saturation = c.sat; fx.contrast = c.con;
    fx.lift.set(c.lift.r * 0.6, c.lift.g * 0.6, c.lift.b * 0.6); fx.gain.set(c.gain.r, c.gain.g, c.gain.b);
    fx.bloomThreshold = c.bloomT;
    G.Materials && G.Materials.setTimeOfDay(S, c);
    if (Math.abs(S.hour - S.lastEnvHour) > 0.2 || S.envDirty) S.updateEnv();
  };

  S.updateEnv = function () {
    S.envDirty = false; S.lastEnvHour = S.hour;
    S.envWinMat.color.setRGB(1.0, 0.62, 0.3).multiplyScalar(0.05 + S.lights * 1.6);
    const old = S.envRT;
    const stars = skyMat.uniforms.uStars.value; skyMat.uniforms.uStars.value = 0;
    S.envRT = S.pmrem.fromScene(S.envScene, 0.02, 0.1, 200);
    skyMat.uniforms.uStars.value = stars;
    G.events.emit('envmap', S.envRT.texture);
    if (old) old.dispose();
  };

  return S;
})();
