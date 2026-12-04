// ---------------------------------------------------------------------------
// RENDER — WebGL renderer + HDR post pipeline:
//   scene -> HDR (half float, MSAA) -> mip-chain bloom -> composite
//   composite: Balatro-style CRT (barrel curve, scanlines, aperture mask),
//   chromatic aberration, radial speed blur, bloom, ACES, grade, vignette,
//   nitro streaks, animated film grain, dithering.
// Also renders the rear-view mirror inset and adapts resolution to keep fps.
// ---------------------------------------------------------------------------
G.Render = (() => {
  const FS_VERT = /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const PREFILTER = /* glsl */`
    uniform sampler2D tSrc; uniform vec2 texel; uniform float threshold; uniform float knee;
    varying vec2 vUv;
    void main(){
      // sanitise each tap: a NaN pixel must contribute nothing, not a 60x bloom source
      vec3 s = clamp(texture2D(tSrc, vUv + texel*vec2(-0.5,-0.5)).rgb, 0.0, 60.0) + clamp(texture2D(tSrc, vUv + texel*vec2(0.5,-0.5)).rgb, 0.0, 60.0)
             + clamp(texture2D(tSrc, vUv + texel*vec2(-0.5,0.5)).rgb, 0.0, 60.0) + clamp(texture2D(tSrc, vUv + texel*vec2(0.5,0.5)).rgb, 0.0, 60.0);
      s *= 0.25;
      float br = max(s.r, max(s.g, s.b));
      float rq = clamp(br - threshold + knee, 0.0, 2.0 * knee); rq = rq * rq / (4.0 * knee + 1e-4);
      gl_FragColor = vec4(s * max(rq, br - threshold) / max(br, 1e-4), 1.0);
    }`;
  const DOWN = /* glsl */`
    uniform sampler2D tSrc; uniform vec2 texel; varying vec2 vUv;
    vec3 t(vec2 o){ vec3 v = texture2D(tSrc, vUv + texel * o).rgb; return (any(isnan(v)) || any(isinf(v))) ? vec3(0.0) : clamp(v, 0.0, 60.0); } // one NaN pixel would grow into a black square at 1/8 res
    void main(){
      vec3 a=t(vec2(-2.,2.)), b=t(vec2(0.,2.)), c=t(vec2(2.,2.)), d=t(vec2(-2.,0.)), e=t(vec2(0.,0.)), f=t(vec2(2.,0.));
      vec3 g=t(vec2(-2.,-2.)), h=t(vec2(0.,-2.)), i=t(vec2(2.,-2.)), j=t(vec2(-1.,1.)), k=t(vec2(1.,1.)), l=t(vec2(-1.,-1.)), m=t(vec2(1.,-1.));
      gl_FragColor = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0);
    }`;
  const UP = /* glsl */`
    uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 texel; uniform float spread; varying vec2 vUv;
    vec3 t(vec2 o){ return texture2D(tSrc, vUv + texel * o * spread).rgb; }
    void main(){
      vec3 up = t(vec2(-1.,1.)) + t(vec2(0.,1.))*2. + t(vec2(1.,1.)) + t(vec2(-1.,0.))*2. + t(vec2(0.,0.))*4. + t(vec2(1.,0.))*2. + t(vec2(-1.,-1.)) + t(vec2(0.,-1.))*2. + t(vec2(1.,-1.));
      gl_FragColor = vec4(texture2D(tBase, vUv).rgb + up / 16.0, 1.0);
    }`;
  const COMMON = /* glsl */`
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    const mat3 ACESIn = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777);
    const mat3 ACESOut = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
    vec3 rrt(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
    vec3 aces(vec3 c){ c = ACESIn * c; c = rrt(c); c = ACESOut * c; return clamp(c, 0.0, 1.0); }
    vec3 toSRGB(vec3 c){ return mix(c*12.92, 1.055*pow(c, vec3(1.0/2.4)) - 0.055, step(vec3(0.0031308), c)); }`;
  const COMPOSITE = /* glsl */`
    uniform sampler2D tScene; uniform sampler2D tBloom;
    uniform vec2 res; uniform float time; uniform float exposure; uniform float bloomStrength;
    uniform float grain; uniform float vignette; uniform float ca; uniform float speed; uniform float streaks; uniform float crt;
    uniform float saturation; uniform float contrast; uniform vec3 lift; uniform vec3 gain; uniform vec3 tint;
    uniform vec3 flashColor; uniform float flashAmt; uniform float letterbox; uniform float fade; uniform float green;
    uniform sampler2D tBlur; uniform float cine;
    varying vec2 vUv;
    ${COMMON}
    void main(){
      // CRT barrel curvature
      vec2 cuv = vUv * 2.0 - 1.0;
      cuv *= 1.0 + crt * 0.045 * dot(cuv, cuv);
      vec2 uv = cuv * 0.5 + 0.5;
      float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
      vec2 dir = uv - 0.5;
      float r = length(dir * vec2(res.x/res.y, 1.0));
      float caA = ca * (0.0012 + 0.005 * r * r) + crt * 0.0012;
      vec3 col;
      col.r = texture2D(tScene, uv - dir * caA * 2.0).r;
      col.g = texture2D(tScene, uv).g;
      col.b = texture2D(tScene, uv + dir * caA * 2.0).b;
      if (speed > 0.01) {
        float m = smoothstep(0.15, 0.8, r) * speed;
        vec3 acc = col; float wsum = 1.0;
        for (int i = 1; i <= 7; i++) { float t = float(i) / 7.0; acc += texture2D(tScene, uv - dir * t * m * 0.055).rgb; wsum += 1.0; }
        col = acc / wsum;
      }
      if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
      if (cine > 0.0) { // tilt-shift: the top and bottom of the frame drift out of focus (miniature feel)
        float tilt = smoothstep(0.3, 0.6, abs(uv.y - 0.46)) * (uv.y < 0.46 ? 1.0 : 0.0); // bottom edge only: blurring the sky smeared clouds into dark wedges
        if (tilt > 0.0) col = mix(col, texture2D(tBlur, uv).rgb, tilt * 0.45 * cine);
      }
      { vec3 bl = texture2D(tBloom, uv).rgb; if (!(any(isnan(bl)) || any(isinf(bl)))) col += bl * bloomStrength; }
      col *= tint;
      vec3 hdr = col * exposure;
      col = aces(hdr);
      if (cine > 0.0) col = mix(col, clamp(hdr / (hdr + 0.55) * 1.12, 0.0, 1.0), 0.4 * cine); // softer shoulder, smoother gradients
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.5) * contrast + 0.5;
      col = col * gain + lift * (1.0 - col);
      if (cine > 0.0) { // split toning: cool shadows, warm highlights; lifted, milky blacks
        float lm = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col *= mix(vec3(1.0), mix(vec3(0.93, 0.98, 1.07), vec3(1.06, 1.0, 0.92), smoothstep(0.15, 0.8, lm)), cine);
        col = mix(col, col * 0.985 + 0.006, cine);
      }
      col = clamp(col, 0.0, 1.0);
      col *= 1.0 - vignette * smoothstep(0.35, 1.05, r);
      if (streaks > 0.01) {
        float a = atan(dir.y, dir.x); float id = floor(a * 80.0);
        float s = pow(hash(vec2(id, floor(time * 16.0))), 26.0);
        col += vec3(1.0, 0.85, 0.95) * s * smoothstep(0.4, 0.9, r) * streaks * 0.55;
      }
      col = mix(col, flashColor, flashAmt * (0.7 + 0.3 * smoothstep(0.0, 0.9, r)));
      col = mix(col, vec3(0.1, 1.0, 0.35) * (0.6 + 0.4 * col), green * (0.25 + 0.15 * sin(time * 6.0)));
      col = toSRGB(clamp(col, 0.0, 1.0));
      // scanlines + aperture mask (Balatro-style CRT)
      float sl = 0.5 + 0.5 * sin(uv.y * res.y * 3.14159);
      col *= 1.0 - crt * 0.14 * sl;
      float mask = mod(floor(gl_FragCoord.x), 3.0);
      col *= 1.0 - crt * 0.05 * vec3(mask == 0.0 ? 0.0 : 1.0, mask == 1.0 ? 0.0 : 1.0, mask == 2.0 ? 0.0 : 1.0);
      // animated film grain
      float n = hash(uv * res + fract(time * 13.37) * vec2(97.0, 41.0)) - 0.5;
      float n2 = hash(uv * res * 0.5 + fract(time * 7.1) * vec2(13.0, 71.0)) - 0.5;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col += (n * 0.75 + n2 * 0.5) * grain * 0.16 * (1.0 - lum * 0.5);
      col += (hash(uv * res + 7.0) - 0.5) / 255.0;
      // rounded CRT corners
      vec2 cc = abs(cuv) - (1.0 - 0.06 * crt);
      float corner = 1.0 - smoothstep(0.0, 0.03 * crt + 1e-4, length(max(cc, 0.0)));
      col *= inside * mix(1.0, corner, step(0.01, crt));
      if (vUv.y < letterbox || vUv.y > 1.0 - letterbox) col = vec3(0.0);
      col *= 1.0 - fade;
      gl_FragColor = vec4(col, 1.0);
    }`;
  const MIRROR = /* glsl */`
    uniform sampler2D tScene; uniform float exposure; uniform float saturation; uniform vec3 lift; uniform vec3 gain; varying vec2 vUv;
    ${COMMON}
    void main(){
      vec2 uv = vec2(1.0 - vUv.x, vUv.y);
      vec3 col = aces(texture2D(tScene, uv).rgb * exposure);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722)); col = mix(vec3(l), col, saturation);
      col = col * gain + lift * (1.0 - col);
      vec2 d = abs(vUv - 0.5) * 2.0;
      col *= 1.0 - 0.45 * smoothstep(0.55, 1.0, max(d.x, d.y));
      gl_FragColor = vec4(toSRGB(clamp(col, 0.0, 1.0)), 1.0);
    }`;

  const R = {
    renderer: null, canvas: null, w: 1, h: 1, pr: 1, dyn: 1,
    fx: {
      exposure: 1.0, bloomStrength: 0.4, bloomThreshold: 1.4, bloomKnee: 0.5, bloomSpread: 1.0,
      grain: 0.2, vignette: 0.2, ca: 0.08, speed: 0, streaks: 0,
      saturation: 1.1, contrast: 1.06, lift: new THREE.Vector3(0, 0, 0), gain: new THREE.Vector3(1, 1, 1), tint: new THREE.Vector3(1, 1, 1),
      flashColor: new THREE.Vector3(1, 1, 1), flashAmt: 0, letterbox: 0, fade: 0, green: 0,
    },
    stats: { calls: 0, tris: 0, frameMs: 0, fps: 60 },
    mirrorRect: null,
  };

  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const fsMesh = new THREE.Mesh(fsGeo); fsMesh.frustumCulled = false;
  const fsScene = new THREE.Scene(); fsScene.add(fsMesh);
  const fsCam = new THREE.Camera();
  const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

  let hdrRT = null, down = [], up = [], mirrorRT = null, blur = [];
  const LEVELS = 6;
  const mPre = mat(PREFILTER, { tSrc: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 1 }, knee: { value: 0.5 } });
  const mDown = mat(DOWN, { tSrc: { value: null }, texel: { value: new THREE.Vector2() } });
  const mUp = mat(UP, { tSrc: { value: null }, tBase: { value: null }, texel: { value: new THREE.Vector2() }, spread: { value: 1 } });
  const mComp = mat(COMPOSITE, {
    tScene: { value: null }, tBloom: { value: null }, res: { value: new THREE.Vector2() }, time: { value: 0 },
    exposure: { value: 1 }, bloomStrength: { value: 1 }, grain: { value: 0.5 }, vignette: { value: 0.3 }, ca: { value: 0.3 }, crt: { value: 0 },
    speed: { value: 0 }, streaks: { value: 0 }, saturation: { value: 1 }, contrast: { value: 1 },
    lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, tint: { value: new THREE.Vector3(1, 1, 1) },
    flashColor: { value: new THREE.Vector3(1, 1, 1) }, flashAmt: { value: 0 }, letterbox: { value: 0 }, fade: { value: 0 }, green: { value: 0 },
    tBlur: { value: null }, cine: { value: 0 },
  });
  const mMirror = mat(MIRROR, { tScene: { value: null }, exposure: { value: 1 }, saturation: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) } });
  const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackTex.needsUpdate = true;

  function pass(material, target) { fsMesh.material = material; R.renderer.setRenderTarget(target); R.renderer.render(fsScene, fsCam); }

  function makeTargets() {
    const W = Math.max(2, Math.floor(R.w * R.pr)), H = Math.max(2, Math.floor(R.h * R.pr));
    if (hdrRT) hdrRT.dispose(); down.forEach(t => t.dispose()); up.forEach(t => t.dispose());
    hdrRT = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: G.Settings.msaa(), depthBuffer: true });
    down = []; up = [];
    let w = W >> 1, h = H >> 1;
    for (let i = 0; i < LEVELS; i++) {
      const o = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
      down.push(new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), o)); up.push(new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), o));
      w >>= 1; h >>= 1;
    }
    blur.forEach(t => t.dispose()); blur = [];
    for (let k = 1; k <= 3; k++) blur.push(new THREE.WebGLRenderTarget(Math.max(1, W >> k), Math.max(1, H >> k), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }));
    R.bufferW = W; R.bufferH = H;
    // rear-view mirror rect (CSS px, top-centre)
    const mw = Math.min(460, Math.round(R.w * 0.3)), mh = Math.round(mw * 0.26);
    R.mirrorRect = { x: Math.round((R.w - mw) / 2), y: 10, w: mw, h: mh };
    if (mirrorRT) { mirrorRT.dispose(); mirrorRT = null; } // the mirror is allocated lazily: nothing passes a mirrorCam today, so no idle half-float target + depth
  }
  function retro() { const r = G.Save.settings.retroRes | 0; return r > 0 ? Math.min(1, r / Math.max(1, window.innerHeight)) : 0; }
  // retro mode: a fixed low line count (e.g. 480p) upscaled with hard pixels by the canvas CSS
  function basePr() { const r = retro(); if (r) return r; return Math.min(window.devicePixelRatio || 1, 1.5) * (G.Save.settings.renderScale || 1); }

  R.init = function (canvas) {
    R.canvas = canvas;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.info.autoReset = false;
    R.renderer = renderer;
    R.maxAniso = renderer.capabilities.getMaxAnisotropy();
    window.addEventListener('resize', () => R.resize());
    G.events.on('settings', () => R.applySettings());
    R.resize();
  };
  R.applySettings = function () {
    const s = G.Save.settings;
    const pr = basePr() * (retro() ? 1 : R.dyn), msaa = G.Settings.msaa();
    R.canvas.style.imageRendering = retro() ? 'pixelated' : 'auto';
    if (Math.abs(pr - R.pr) > 1e-3 || !hdrRT || hdrRT.samples !== msaa) { R.pr = pr; R.renderer.setPixelRatio(pr); makeTargets(); }
    R.renderer.shadowMap.enabled = !!s.shadows && G.Settings.shadowSize() > 0;
    // Lite: crisp hard-edged shadows. Cinematic: soft-edged PCF shadows
    const st = s.gfx === 'lite' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // VSM bled light into bright halos round the car and black gradients on ramp sides
    if (R.renderer.shadowMap.type !== st) {
      R.renderer.shadowMap.type = st;
      const sun = G.Sky && G.Sky.sun; if (sun && sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      const sc = G.Game && G.Game.scene; if (sc) sc.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    }
    if (G.Sky && G.Sky.sun) { G.Sky.sun.shadow.radius = s.gfx === 'lite' ? 1 : 4; G.Sky.sun.shadow.blurSamples = 12; }
    R.renderer.shadowMap.needsUpdate = true;
  };
  R.resize = function () {
    R.w = window.innerWidth; R.h = window.innerHeight;
    R.pr = basePr() * (retro() ? 1 : R.dyn);
    R.canvas.style.imageRendering = retro() ? 'pixelated' : 'auto';
    R.renderer.setPixelRatio(R.pr); R.renderer.setSize(R.w, R.h, false);
    makeTargets();
    G.events.emit('resize', { w: R.w, h: R.h });
  };
  // dynamic resolution: keep the frame rate up on weaker machines
  let accT = 0, accN = 0;
  R.adapt = function (dt) {
    if (!G.Save.settings.dynamicRes || document.hidden) return;
    accT += dt; accN++;
    if (accT < 2.5) return;
    const fps = accN / accT; accT = 0; accN = 0;
    let d = R.dyn;
    if (fps < 42 && d > 0.55) d = Math.max(0.55, d - 0.1);
    else if (fps > 57 && d < 1) d = Math.min(1, d + 0.05);
    if (d !== R.dyn) { R.dyn = d; R.applySettings(); }
    R.stats.fps = fps;
  };

  R.render = function (scene, camera, dt, mirrorCam) {
    const r = R.renderer, fx = R.fx, s = G.Save.settings;
    const t0 = performance.now();
    r.info.reset();
    r.setRenderTarget(hdrRT); r.render(scene, camera);
    if (R.extraPass) R.extraPass(r, scene, camera); // Zone: Purple draws the upside-down city overhead into the same buffer
    R.stats.calls = r.info.render.calls; R.stats.tris = r.info.render.triangles;
    let bloomTex = blackTex;
    const cine = s.gfx === 'lite' ? 0 : 1;
    if (cine) { let src = hdrRT; for (const b of blur) { mDown.uniforms.tSrc.value = src.texture; mDown.uniforms.texel.value.set(1 / src.width, 1 / src.height); pass(mDown, b); src = b; } }
    if (s.bloom && cine) {
      mPre.uniforms.tSrc.value = hdrRT.texture; mPre.uniforms.texel.value.set(1 / hdrRT.width, 1 / hdrRT.height);
      mPre.uniforms.threshold.value = fx.bloomThreshold * 0.85; mPre.uniforms.knee.value = fx.bloomKnee;
      pass(mPre, down[0]);
      for (let i = 1; i < LEVELS; i++) { mDown.uniforms.tSrc.value = down[i - 1].texture; mDown.uniforms.texel.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]); }
      let src = down[LEVELS - 1];
      for (let i = LEVELS - 2; i >= 0; i--) { mUp.uniforms.tSrc.value = src.texture; mUp.uniforms.tBase.value = down[i].texture; mUp.uniforms.texel.value.set(1 / src.width, 1 / src.height); mUp.uniforms.spread.value = fx.bloomSpread; pass(mUp, up[i]); src = up[i]; }
      bloomTex = up[0].texture;
    }
    const u = mComp.uniforms;
    u.tScene.value = hdrRT.texture; u.tBloom.value = bloomTex;
    u.res.value.set(R.bufferW, R.bufferH); u.time.value = G.realTime;
    u.exposure.value = fx.exposure; u.bloomStrength.value = fx.bloomStrength * 1.35 / LEVELS;
    u.tBlur.value = blur.length ? blur[blur.length - 1].texture : blackTex; u.cine.value = cine;
    u.grain.value = cine ? fx.grain * (s.grain != null ? s.grain / 0.35 : 1) : 0; u.vignette.value = fx.vignette;
    u.ca.value = fx.ca * (s.ca != null ? s.ca * 2 : 1); u.crt.value = s.crt != null ? s.crt : 0;
    u.speed.value = s.motionFx ? fx.speed : 0; u.streaks.value = s.motionFx ? fx.streaks : 0;
    u.saturation.value = fx.saturation; u.contrast.value = fx.contrast;
    u.lift.value.copy(fx.lift); u.gain.value.copy(fx.gain); u.tint.value.copy(fx.tint);
    u.flashColor.value.copy(fx.flashColor); u.flashAmt.value = fx.flashAmt; u.letterbox.value = fx.letterbox; u.fade.value = fx.fade; u.green.value = fx.green;
    pass(mComp, null);
    // rear-view mirror inset
    if (mirrorCam && s.mirror !== false && R.mirrorRect) {
      if (!mirrorRT) mirrorRT = new THREE.WebGLRenderTarget(Math.max(2, Math.round(R.mirrorRect.w * R.pr)), Math.max(2, Math.round(R.mirrorRect.h * R.pr)), { type: THREE.HalfFloatType, depthBuffer: true });
      r.setRenderTarget(mirrorRT); r.render(scene, mirrorCam);
      const m = mMirror.uniforms; m.tScene.value = mirrorRT.texture; m.exposure.value = fx.exposure; m.saturation.value = fx.saturation; m.lift.value.copy(fx.lift); m.gain.value.copy(fx.gain);
      const mr = R.mirrorRect;
      r.setRenderTarget(null);
      r.setViewport(mr.x, R.h - mr.y - mr.h, mr.w, mr.h); r.setScissor(mr.x, R.h - mr.y - mr.h, mr.w, mr.h); r.setScissorTest(true);
      fsMesh.material = mMirror; r.render(fsScene, fsCam);
      r.setScissorTest(false); r.setViewport(0, 0, R.w, R.h);
    }
    R.stats.frameMs = performance.now() - t0;
  };
  R.renderRaw = function (scene, camera, target) { R.renderer.setRenderTarget(target || null); R.renderer.render(scene, camera); };
  return R;
})();
