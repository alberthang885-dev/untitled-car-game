// ---------------------------------------------------------------------------
// EXTRA MAPS — not part of the story. Each one re-dresses the Lakeside city:
//  * Frostbite : overcast winter, snow on the ground and trees, falling snow
//  * Midnight  : the city locked at 1am, every window and lamp lit
//  * Dust Bowl : a sand-blown ghost town; hazy, few people, little traffic
// Complete each one at wanted 10 like Lakeside.
// ---------------------------------------------------------------------------
G.Extra = (() => {
  const X = { on: ['winter', 'midnight', 'dust'].includes(G.MAP) };
  if (!X.on) return X;
  const sky = G.Sky, su = sky.update, id = G.MAP;
  function tintGround(rgb, amt, key, mat = G.Materials.ground) {
    const ob = mat.onBeforeCompile;
    mat.onBeforeCompile = sh => { ob && ob(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n { float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(' + rgb.join(', ') + ') * (0.55 + l * 0.9), ' + amt + '); }'); };
    mat.customProgramCacheKey = () => 'tint_' + key + (mat === G.Materials.ground ? 'g' : 'f');
  }
  if (id === 'winter') {
    tintGround([0.93, 0.96, 1.0], 0.62, 'snow');
    G.Materials.foliage && tintGround([0.95, 0.97, 1.0], 0.7, 'snow', G.Materials.foliage);
    const FOG = new THREE.Color('#c9d3dc'), Z = new THREE.Color('#8e9aa8'), H = new THREE.Color('#d6dde4');
    sky.update = function (dt, focus) {
      sky.mode = 'fixed'; sky.hour = 13; su.call(sky, dt, focus);
      const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(Z); u.uHorizon.value.copy(H); u.uCloud.value = 1; }
      sky.fog.color.copy(FOG); sky.fog.near = 90; sky.fog.far = 520;
      sky.hemi.color.set('#e8eef6'); sky.hemi.groundColor.set('#9aa4ae'); sky.hemi.intensity = 0.95; sky.sun.intensity = 0.9; sky.sun.color.set('#f2f6ff');
      X.update(dt);
    };
    G.Traffic && (G.Traffic.target = 80);
  } else if (id === 'midnight') {
    sky.update = function (dt, focus) { sky.mode = 'fixed'; sky.hour = 1.0; su.call(sky, dt, focus); };
  } else if (id === 'dust') {
    tintGround([0.86, 0.7, 0.48], 0.7, 'sand');
    G.Materials.foliage && tintGround([0.78, 0.62, 0.36], 0.6, 'sand', G.Materials.foliage);
    const FOG = new THREE.Color('#d9b688'), Z = new THREE.Color('#c79a62'), H = new THREE.Color('#ecc994');
    sky.update = function (dt, focus) {
      sky.mode = 'fixed'; sky.hour = 15.5; su.call(sky, dt, focus);
      const u = sky.material && sky.material.uniforms; if (u) { u.uZenith.value.copy(Z); u.uHorizon.value.copy(H); }
      sky.fog.color.copy(FOG); sky.fog.near = 60; sky.fog.far = 380;
      sky.hemi.color.set('#ffe2b8'); sky.hemi.groundColor.set('#8a6a44'); sky.sun.color.set('#ffd49a');
      X.update(dt);
    };
    G.Traffic && (G.Traffic.target = 36);
  }
  // falling snow / blowing dust: one particle box that follows the camera
  X.init = function (scene) {
    if (id === 'midnight') return;
    const N = id === 'winter' ? 2600 : 1400, R = 60, pos = new Float32Array(N * 3), rng = new G.RNG(5);
    for (let i = 0; i < N; i++) { pos[i * 3] = rng.range(-R, R); pos[i * 3 + 1] = rng.range(0, 30); pos[i * 3 + 2] = rng.range(-R, R); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({ color: id === 'winter' ? 0xffffff : 0xe8c890, size: id === 'winter' ? 0.22 : 0.12, transparent: true, opacity: id === 'winter' ? 0.9 : 0.55, depthWrite: false });
    X.pts = new THREE.Points(g, m); X.pts.frustumCulled = false; scene.add(X.pts); X.R = R;
  };
  X.update = function (dt) {
    const p = X.pts, cam = G.CameraRig && G.CameraRig.cam; if (!p || !cam) return;
    const a = p.geometry.attributes.position, v = a.array, R = X.R, t = G.time || 0;
    const fall = id === 'winter' ? 2.2 : 0.4, wind = id === 'winter' ? 0.8 : 7;
    for (let i = 0; i < v.length; i += 3) {
      v[i] += (wind + Math.sin(t + i) * 0.6) * dt; v[i + 1] -= fall * dt * (0.7 + (i % 7) * 0.08); v[i + 2] += Math.cos(t * 0.7 + i) * 0.4 * dt;
      // wrap around the camera so the cloud never runs out
      const dx = v[i] - cam.position.x, dz = v[i + 2] - cam.position.z;
      if (dx > R) v[i] -= 2 * R; else if (dx < -R) v[i] += 2 * R;
      if (dz > R) v[i + 2] -= 2 * R; else if (dz < -R) v[i + 2] += 2 * R;
      if (v[i + 1] < cam.position.y - 12) v[i + 1] += 34; else if (v[i + 1] > cam.position.y + 22) v[i + 1] -= 34;
    }
    a.needsUpdate = true;
  };
  return X;
})();
