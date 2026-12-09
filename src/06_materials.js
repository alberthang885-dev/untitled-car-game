// ---------------------------------------------------------------------------
// MATERIALS — shared PBR materials with procedural shader injections:
//   facade   : windows, curtain walls, brick, deco piers, storefronts, lit
//              offices at night — all computed per-pixel, anti-aliased.
//   ground   : asphalt with worn markings, crosswalks, sidewalks, grass,
//              plaza tiles, parking stalls, gravel, planks, sand.
//   water    : planar reflections + sky reflection, glints, shore foam.
//   paint    : clearcoat car paint with procedural liveries.
// ---------------------------------------------------------------------------
G.Materials = (() => {
  // ---- MATTE FINISH (global): patch three's PBR chunks once, before any program compiles.
  // soft wrap diffuse (terminator glows warm), muted direct+env specular, roughness floor => no mirror hot spots anywhere (cars, world, props).
  { const SC = THREE.ShaderChunk, lp = SC.lights_physical_pars_fragment;
    if (lp && !SC._matte) {
      SC.lights_physical_pars_fragment = lp
        .replace('vec3 irradiance = dotNL * directLight.color;', 'float dotW = saturate( ( dot( geometryNormal, directLight.direction ) + 0.45 ) / 1.45 ); vec3 irradiance = directLight.color * ( dotNL + ( dotW - dotNL ) * vec3( 1.0, 0.78, 0.55 ) * 0.9 );')
        .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX(', 'reflectedLight.directSpecular += 0.22 * dotNL * directLight.color * BRDF_GGX(')
        .replace('reflectedLight.indirectSpecular += radiance * singleScattering;', 'reflectedLight.indirectSpecular += 0.3 * radiance * singleScattering;');
      SC.lights_physical_fragment = SC.lights_physical_fragment.replace('material.roughness = max( roughnessFactor, 0.0525 );', 'material.roughness = max( roughnessFactor, 0.66 );');
      SC._matte = 1;
    } }
  const Mt = {};
  const common = { uNight: { value: 0 }, uTime: { value: 0 }, uNoise: { value: null }, uLights: { value: 0 }, uGrey: { value: 0 } };
  Mt.common = common;

  const HASH = /* glsl */`
    float fh(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
    float lineAA(float x, float c, float w){ float d = abs(x - c); float fw = fwidth(x) * 0.75 + 1e-4; return 1.0 - smoothstep(w - fw, w + fw, d); }
    float rectAA(vec2 f, vec4 r){
      vec2 fw = fwidth(f) * 0.75 + 1e-4;
      float x = smoothstep(r.x - fw.x, r.x + fw.x, f.x) * (1.0 - smoothstep(r.y - fw.x, r.y + fw.x, f.x));
      float y = smoothstep(r.z - fw.y, r.z + fw.y, f.y) * (1.0 - smoothstep(r.w - fw.y, r.w + fw.y, f.y));
      return x * y;
    }`;

  // ======================================================== FACADE
  // attributes: uv (metres along wall, metres up), aFac (style, winW, floorH, seed),
  //             aFac2 (groundFloorH, glassTint, lightDensity, accent)
  Mt.facade = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.0 });
  Mt.facade.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, common);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aFac; attribute vec4 aFac2;
        varying vec4 vFac; varying vec4 vFac2; varying vec2 vFUv; varying vec3 vFW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFac = aFac; vFac2 = aFac2; vFUv = uv; vFW = (modelMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; uniform float uTime; uniform sampler2D uNoise; uniform float uLights;
        varying vec4 vFac; varying vec4 vFac2; varying vec2 vFUv; varying vec3 vFW;
        ${HASH}
        vec3 glassTint(float i){
          if (i < 0.5) return vec3(0.30, 0.45, 0.55);
          if (i < 1.5) return vec3(0.25, 0.50, 0.48);
          if (i < 2.5) return vec3(0.55, 0.48, 0.32);
          if (i < 3.5) return vec3(0.22, 0.28, 0.42);
          if (i < 4.5) return vec3(0.42, 0.44, 0.46);
          return vec3(0.18, 0.36, 0.60);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fRough = 0.88; float fMetal = 0.0; vec3 fEmis = vec3(0.0);
        {
          float style = floor(vFac.x + 0.5);
          vec2 uvm = vFUv;
          float seed = floor(vFac.w + 0.5); // integer: interpolated floats made the window hash flicker into stripes
          vec3 wall = diffuseColor.rgb;
          vec4 nz = vec4(0.5);
          float grime = 1.0;
          // streaking below windows / roof edges
          float ao = mix(0.82, 1.0, smoothstep(0.0, 3.5, uvm.y));
          vec3 alb = wall * grime;
          if (style > 0.5 && style < 8.5 && style != 6.0) {
            float winW = vFac.y, flH = vFac.z;
            float groundH = vFac2.x;
            bool lobby = uvm.y < groundH;
            vec2 cell = lobby ? vec2(uvm.x / (winW * 1.6), uvm.y / groundH) : vec2(uvm.x / winW, (uvm.y - groundH) / flH);
            vec2 id = floor(cell); vec2 f = fract(cell);
            float h = fh(id + seed * 13.1);
            float h2 = fh(id * 1.71 + seed * 7.3 + 3.3);
            vec4 r = vec4(0.22, 0.78, 0.28, 0.84); float cover = 0.35;
            float st = lobby ? 5.0 : style;
            if (st == 1.0) { r = vec4(0.03, 0.97, 0.20, 0.97); cover = 0.75; }
            else if (st == 2.0) { r = vec4(0.20, 0.80, 0.30, 0.84); cover = 0.32; }
            else if (st == 3.0) { r = vec4(0.30, 0.70, 0.24, 0.78); cover = 0.22; }
            else if (st == 4.0) { r = vec4(0.33, 0.67, 0.14, 0.90); cover = 0.26; }
            else if (st == 5.0) { r = vec4(0.05, 0.95, 0.06, 0.86); cover = 0.72; }
            else if (st == 7.0) { r = vec4(-0.1, 1.1, 0.38, 0.88); cover = 0.48; }
            float mask = rectAA(f, r);
            if (st == 7.0 || st == 1.0) mask *= 1.0 - lineAA(f.x, 0.0, 0.025) - lineAA(f.x, 1.0, 0.025);
            float px = max(length(fwidth(cell)), 1e-4);
            float far = smoothstep(0.18, 0.55, px);
            mask = mix(mask, cover, far);
            // wall details per style
            if (st == 3.0) { // brick courses + sills
              float bw = 0.24; float row = floor(uvm.y / 0.075);
              float bx = fract((uvm.x + mod(row, 2.0) * bw * 0.5) / bw); float by = fract(uvm.y / 0.075);
              float mortar = max(1.0 - smoothstep(0.0, 0.08, by), 1.0 - smoothstep(0.0, 0.05, bx));
              alb *= mix(1.0, 0.78, mortar * (1.0 - far)) * mix(0.9, 1.1, fh(vec2(floor((uvm.x + mod(row,2.0)*bw*0.5)/bw), row)));
              float sill = rectAA(f, vec4(0.27, 0.73, 0.18, 0.24));
              alb = mix(alb, vec3(0.75, 0.72, 0.66), sill * (1.0 - far));
            } else if (st == 4.0) { // deco piers lighter, spandrels darker
              float pier = 1.0 - rectAA(f, vec4(0.2, 0.8, -1.0, 2.0));
              alb *= mix(0.86, 1.12, pier);
            } else if (st == 1.0) { // spandrel panels
              float sp = 1.0 - rectAA(f, vec4(-1.0, 2.0, 0.2, 2.0));
              alb = mix(alb, glassTint(vFac2.y) * 0.22 + wall * 0.25, sp * (1.0 - far));
            } else if (st == 2.0) {
              alb *= mix(0.92, 1.05, step(0.5, fract(uvm.y / flH * 1.0)));
            }
            // glass
            vec3 tint = glassTint(vFac2.y);
            vec3 glass = mix(tint * 0.32, wall * 0.55, 0.35) * (0.85 + 0.15 * h);
            float blinds = step(0.78, h2) * (lobby ? 0.0 : 1.0);
            glass = mix(glass, vec3(0.55, 0.52, 0.48) * 0.35, blinds * 0.8);
            alb = mix(alb, glass, mask);
            fRough = mix(0.86, mix(0.32 + 0.1 * h, 0.6, blinds), mask);
            fMetal = 0.0; fEmis += tint * 0.07 * mask * (1.0 - blinds); // soft tinted daytime glow, no mirror
            // night lighting
            float floorId = id.y;
            float dens = (lobby ? 0.9 : vFac2.z * 0.75) * (0.35 + 0.65 * uLights);
            float on = step(1.0 - dens, fh(vec2(id.x * 0.37 + floor(id.x / 3.0), floorId) + seed * 3.7));
            float hc = fh(id * 2.31 + seed);
            vec3 lc = hc < 0.6 ? vec3(1.0, 0.82, 0.6) : vec3(0.88, 0.9, 1.0);
            float inten = (lobby ? 1.6 : 0.9 + h * 0.6) * (0.8 + 0.2 * fh(id + 9.0));
            float onFar = mix(on, dens, far);
            fEmis += lc * inten * mask * onFar * uLights * (1.0 - blinds * 0.5);
            // daytime: faint interior visibility through glass
            fEmis += lc * 0.02 * mask * onFar * (1.0 - uLights);
          } else if (style == 6.0) { // corrugated industrial
            float c = 0.5 + 0.5 * sin(uvm.x * 6.2831 * 3.2);
            alb *= mix(0.78, 1.05, c);
            fRough = 0.7; fMetal = 0.1;
            float band = rectAA(vec2(fract(uvm.x / 6.0), uvm.y), vec4(0.1, 0.9, vFac.z - 1.6, vFac.z - 0.6));
            alb = mix(alb, vec3(0.05, 0.07, 0.08), band);
            fEmis += vec3(1.0, 0.8, 0.5) * band * uLights * 0.9 * step(0.45, fh(vec2(floor(uvm.x / 6.0), seed)));
          } else if (style == 9.0) { // light band (crowns)
            vec3 acc = vFac2.w < 0.5 ? vec3(0.3, 0.9, 1.0) : (vFac2.w < 1.5 ? vec3(1.0, 0.55, 0.2) : (vFac2.w < 2.5 ? vec3(1.0, 0.3, 0.6) : vec3(0.9, 0.95, 1.0)));
            alb = vec3(0.08);
            fEmis += acc * (0.15 + uLights * 2.2);
            fRough = 0.4;
          } else if (style == 10.0) { // container ribs
            float c = 0.5 + 0.5 * sin(uvm.x * 6.2831 * 3.5);
            alb *= mix(0.7, 1.05, c) * mix(0.9, 1.05, nz.r);
            fRough = 0.7; fMetal = 0.1;
          } else if (style == 11.0) { // moon regolith: layered dust, darker maria patches, pockmark craters
            vec2 wp = vFW.xz;
            float a1 = texture2D(uNoise, wp * 0.017 + 0.13).r, a2 = texture2D(uNoise, wp * 0.09 + 0.41).g, a3 = texture2D(uNoise, wp * 0.47 + 0.77).b, a4 = texture2D(uNoise, wp * 1.9).a;
            alb *= mix(0.62, 1.08, smoothstep(0.25, 0.75, a1)) * mix(0.84, 1.1, a2) * mix(0.9, 1.07, a3) * mix(0.93, 1.05, a4);
            for (int k = 0; k < 2; k++) {
              float sc = k == 0 ? 4.0 : 1.3; vec2 q = wp / sc + float(k) * 17.3, cell = floor(q), f = fract(q) - 0.5;
              float h = fh(cell); vec2 o = vec2(fh(cell + 3.1), fh(cell + 7.7)) - 0.5; float r = 0.12 + 0.2 * fh(cell + 1.9);
              float d = length(f - o * 0.5) / r;
              if (h > 0.58) alb *= d < 1.0 ? mix(0.66, 0.97, d * d) : 1.0 + 0.14 * exp(-pow((d - 1.12) * 6.0, 2.0));
            }
            fRough = 0.97;
          } else { // plain concrete / roof
            alb *= mix(0.92, 1.06, nz.r);
            fRough = 0.92;
          }
          diffuseColor.rgb = alb * ao;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = fRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = fMetal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += fEmis;')
      // a few base-of-wall pixels come out NaN on D3D/ANGLE; bloom turned them into a glowing strip
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0.0, 50.0);');
  };
  Mt.facade.customProgramCacheKey = () => 'facade2';

  // ======================================================== GROUND
  // attribute aGr: (type, u, v, param)
  Mt.ground = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.9, metalness: 0.0 });
  Mt.ground.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, common);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aGr; varying vec4 vGr; varying vec3 vGW;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGr = aGr; vGW = (modelMatrix * vec4(position, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uNight; uniform float uTime; uniform sampler2D uNoise; uniform float uLights;
        varying vec4 vGr; varying vec3 vGW;
        ${HASH}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gRough = 0.9;
        {
          float type = floor(vGr.x + 0.5);
          float u = vGr.y, v = vGr.z, L = vGr.w;
          vec2 wp = vGW.xz;
          vec4 n1 = texture2D(uNoise, wp * 0.043);
          vec4 n2 = texture2D(uNoise, wp * 0.0071 + 0.31);
          vec4 n3 = texture2D(uNoise, wp * 0.21);
          vec3 col;
          if (type < 1.5 || type == 9.0 || type == 6.0) { // asphalt family
            float tone = mix(0.065, 0.11, n2.b) * mix(0.85, 1.15, n1.g) * mix(0.92, 1.06, n3.r);
            col = vec3(tone * 0.98, tone, tone * 1.04);
            float crack = smoothstep(0.965, 0.995, texture2D(uNoise, wp * 0.06).a) * step(0.5, n2.g);
            col *= 1.0 - crack * 0.5;
            float patchy = smoothstep(0.62, 0.66, n2.r);
            col = mix(col, col * 0.72, patchy * 0.6);
            gRough = 0.82 + 0.1 * n1.r;
            float wear = smoothstep(0.25, 0.75, n1.b) * 0.45 + 0.55;
            float m = 0.0; vec3 mc = vec3(0.86);
            if (type == 0.0 || type == 9.0) {
              // tyre-polished wheel paths
              float tracks = 0.0;
              for (int k = 0; k < 4; k++) { float lc = (float(k) < 2.0 ? ${G.City.LANES[0].toFixed(2)} : ${G.City.LANES[1].toFixed(2)}) * (mod(float(k), 2.0) < 0.5 ? 1.0 : -1.0);
                tracks += exp(-pow(abs(u - lc) - 0.85, 2.0) * 6.0); }
              col *= 1.0 - tracks * 0.12; gRough -= tracks * 0.08;
              float yel = lineAA(u, 0.2, 0.07) + lineAA(u, -0.2, 0.07);
              float dash = (lineAA(u, ${((G.City.LANES[0] + G.City.LANES[1]) / 2).toFixed(2)}, 0.075) + lineAA(u, -${((G.City.LANES[0] + G.City.LANES[1]) / 2).toFixed(2)}, 0.075)) * step(fract(v / 9.0), 0.36);
              float edge = lineAA(u, ${(G.City.HR - 0.45).toFixed(2)}, 0.09) + lineAA(u, -${(G.City.HR - 0.45).toFixed(2)}, 0.09);
              float zebra = 0.0, stopL = 0.0;
              if (type == 0.0) {
                float inCw = (step(0.6, v) * step(v, 3.8) + step(L - 3.8, v) * step(v, L - 0.6));
                zebra = inCw * step(0.5, fract((u + 0.3) / 1.15)) * step(abs(u), ${(G.City.HR - 0.6).toFixed(2)});
                stopL = step(L - 4.7, v) * step(v, L - 4.2) * step(0.25, u) * step(u, ${(G.City.HR - 0.5).toFixed(2)}) + step(4.2, v) * step(v, 4.7) * step(u, -0.25) * step(-${(G.City.HR - 0.5).toFixed(2)}, u);
                dash *= step(5.0, v) * step(v, L - 5.0); yel *= step(4.2, v) * step(v, L - 4.2);
              }
              m = clamp(dash + edge + zebra + stopL, 0.0, 1.0);
              col = mix(col, mc * wear, m * 0.92);
              col = mix(col, vec3(0.92, 0.66, 0.12) * wear, clamp(yel, 0.0, 1.0) * 0.95);
              gRough = mix(gRough, 0.6, max(m, yel));
            } else if (type == 6.0) { // parking stalls
              float rowA = step(1.0, v) * step(v, 6.5), rowB = step(L - 6.5, v) * step(v, L - 1.0);
              float stall = lineAA(fract(u / 2.8) * 2.8, 0.0, 0.06) * (rowA + rowB);
              float cap = (lineAA(v, 1.0, 0.06) + lineAA(v, L - 1.0, 0.06)) * step(-0.0, u);
              m = clamp(stall + cap, 0.0, 1.0);
              col = mix(col, vec3(0.85) * wear, m * 0.9);
            }
            if (type == 1.0) { // intersection: manhole + oil stain
              float mh = 1.0 - smoothstep(0.55, 0.6, length(vec2(u - 3.0, v + 2.5)));
              float rim = mh * (1.0 - (1.0 - smoothstep(0.45, 0.5, length(vec2(u - 3.0, v + 2.5)))));
              col = mix(col, vec3(0.05), mh * 0.8); col += rim * 0.05;
              float oil = (1.0 - smoothstep(0.0, 6.0, length(vec2(u, v)))) * n1.g;
              col *= 1.0 - oil * 0.35; gRough -= oil * 0.25;
            }
          } else if (type == 2.0) { // sidewalk slabs
            vec2 t = wp / 1.6; vec2 ti = floor(t), tf = fract(t);
            float grout = max(1.0 - smoothstep(0.0, 0.035, min(tf.x, 1.0 - tf.x)), 1.0 - smoothstep(0.0, 0.035, min(tf.y, 1.0 - tf.y)));
            float tv = fh(ti);
            col = vec3(0.45, 0.42, 0.37) * mix(0.86, 1.08, tv) * mix(0.88, 1.06, n1.g);
            col *= 1.0 - grout * 0.35 * (1.0 - smoothstep(0.3, 1.0, length(fwidth(t)) * 3.0));
            col *= 1.0 - 0.18 * smoothstep(0.6, 0.9, n2.r);
            gRough = 0.86;
          } else if (type == 3.0) { // curbs
            col = vec3(0.56, 0.55, 0.52) * mix(0.85, 1.05, n3.g); gRough = 0.8;
          } else if (type == 4.0) { // grass
            float g1 = n1.g, g2 = n2.b;
            col = mix(vec3(0.075, 0.16, 0.045), vec3(0.17, 0.27, 0.07), g1);
            col = mix(col, vec3(0.22, 0.22, 0.09), smoothstep(0.6, 0.85, g2) * 0.6);
            col *= mix(0.92, 1.06, step(0.5, fract((wp.x + wp.y * 0.2) / 5.0)));
            col *= mix(0.85, 1.1, n3.r);
            gRough = 0.97;
          } else if (type == 5.0) { // plaza tiles
            vec2 t = wp / 2.4; vec2 ti = floor(t), tf = fract(t);
            float chk = mod(ti.x + ti.y, 2.0);
            col = mix(vec3(0.56, 0.50, 0.42), vec3(0.38, 0.35, 0.32), chk) * mix(0.9, 1.06, n1.g);
            float grout = max(1.0 - smoothstep(0.0, 0.02, min(tf.x, 1.0 - tf.x)), 1.0 - smoothstep(0.0, 0.02, min(tf.y, 1.0 - tf.y)));
            col *= 1.0 - grout * 0.3; gRough = 0.6 + 0.2 * n1.r;
          } else if (type == 7.0) { // gravel / dirt
            col = mix(vec3(0.20, 0.18, 0.15), vec3(0.36, 0.33, 0.28), n3.r) * mix(0.8, 1.1, n1.g);
            col = mix(col, vec3(0.12, 0.11, 0.1), smoothstep(0.65, 0.8, n2.g) * 0.5);
            gRough = 1.0;
          } else if (type == 8.0) { // wooden planks (along u)
            float pl = u / 0.3; float pi = floor(pl); float pf = fract(pl);
            float gap = 1.0 - smoothstep(0.0, 0.08, min(pf, 1.0 - pf));
            float grain = texture2D(uNoise, vec2(v * 0.05 + pi * 0.37, pf * 0.2)).r;
            col = vec3(0.32, 0.22, 0.14) * mix(0.75, 1.15, fh(vec2(pi, floor(v / 4.0 + fh(vec2(pi, 1.0)))))) * mix(0.85, 1.1, grain);
            col *= 1.0 - gap * 0.7; gRough = 0.75;
          } else if (type == 10.0) { // sand
            col = mix(vec3(0.55, 0.48, 0.36), vec3(0.68, 0.61, 0.47), n3.r) * mix(0.9, 1.05, n1.g); gRough = 0.95;
          } else { // 11: rubber/sport track (stunt yard) / default concrete
            col = vec3(0.30, 0.31, 0.33) * mix(0.85, 1.08, n1.g) * mix(0.9, 1.05, n3.r); gRough = 0.75;
          }
          diffuseColor.rgb = col;
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(gRough, 0.04, 1.0);');
  };
  Mt.ground.customProgramCacheKey = () => 'ground1';

  // ======================================================== WATER
  Mt.makeWater = function (shore) {
    const su = G.Sky.uniforms;
    const m = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, su, {
        uWaterNoise: { value: G.Tex.waterNoise }, uReflTex: { value: null }, uTexMat: { value: new THREE.Matrix4() }, uHasRefl: { value: 0 },
        uFogColor: { value: new THREE.Color() }, uFogDensity: { value: 0.001 }, uAmbient: { value: new THREE.Color(1, 1, 1) },
        uDeep: { value: new THREE.Color(0.02, 0.07, 0.09) }, uShallow: { value: new THREE.Color(0.05, 0.18, 0.17) },
        uShoreX: { value: shore.x }, uIsland: { value: new THREE.Vector3(shore.ix, shore.iz, shore.ir) },
        uTime: common.uTime, uLights: common.uLights,
      }),
      vertexShader: /* glsl */`
        uniform mat4 uTexMat; varying vec3 vW; varying vec4 vRC;
        void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vRC = uTexMat * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: G.SKY_GLSL + /* glsl */`
        uniform sampler2D uWaterNoise; uniform sampler2D uReflTex; uniform float uHasRefl;
        uniform vec3 uFogColor; uniform float uFogDensity; uniform vec3 uAmbient; uniform vec3 uDeep; uniform vec3 uShallow;
        uniform float uShoreX; uniform vec3 uIsland; uniform float uTime; uniform float uLights;
        varying vec3 vW; varying vec4 vRC;
        float hgt(vec2 p){
          float t = uTime;
          return texture2D(uWaterNoise, p * 0.011 + vec2(t * 0.008, t * 0.005)).r * 0.55
               + texture2D(uWaterNoise, p * 0.027 - vec2(t * 0.011, t * 0.016)).g * 0.3
               + texture2D(uWaterNoise, p * 0.085 + vec2(t * 0.025, -t * 0.02)).r * 0.15;
        }
        void main(){
          vec2 p = vW.xz;
          float dist = length(cameraPosition - vW);
          float e = 0.35 + dist * 0.004;
          float h0 = hgt(p), hx = hgt(p + vec2(e, 0.0)), hz = hgt(p + vec2(0.0, e));
          float str = 1.6 / (1.0 + dist * 0.0035);
          vec3 N = normalize(vec3(-(hx - h0) / e * str, 1.0, -(hz - h0) / e * str));
          vec3 V = normalize(cameraPosition - vW);
          float ndv = max(dot(N, V), 0.0);
          float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);
          vec3 R = reflect(-V, N); R.y = abs(R.y) + 0.001;
          vec3 refl = skyColor(normalize(R), 0.0);
          if (uHasRefl > 0.5) {
            vec2 ruv = vRC.xy / vRC.w + N.xz * 0.045 * (1.0 / (1.0 + dist * 0.004));
            refl = texture2D(uReflTex, ruv).rgb;
          }
          float shore = min(vW.x - uShoreX, length(p - uIsland.xy) - uIsland.z);
          float sh = 1.0 - smoothstep(0.0, 40.0, shore);
          vec3 body = mix(uDeep, uShallow, sh) * uAmbient;
          vec3 col = mix(body, refl, clamp(fres * 1.05, 0.0, 1.0));
          float sd = max(dot(normalize(reflect(-V, N)), uSunDir), 0.0);
          float sunUp = smoothstep(-0.05, 0.08, uSunDir.y);
          col += uSunColor * (pow(sd, 900.0) * 60.0 + pow(sd, 90.0) * 0.8) * sunUp;
          // night: moon glint
          float md = max(dot(normalize(reflect(-V, N)), uMoonDir), 0.0);
          col += vec3(0.7, 0.8, 1.0) * pow(md, 400.0) * 8.0 * uNight;
          // shore foam
          float fn = texture2D(uWaterNoise, p * 0.09 + vec2(uTime * 0.02, 0.0)).g;
          float foam = (1.0 - smoothstep(0.0, 5.0, shore + sin(uTime * 1.3 + p.y * 0.08) * 1.2)) * smoothstep(0.35, 0.65, fn);
          col = mix(col, vec3(0.82, 0.88, 0.9) * (uAmbient * 0.9 + 0.1), foam * 0.75);
          float fogF = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
          col = mix(col, uFogColor, fogF);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    Mt.water = m;
    return m;
  };

  // ======================================================== VEGETATION (wind sway, instanced)
  Mt.foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, flatShading: true });
  Mt.foliage.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = common.uTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
        #else
          float ph = 0.0;
        #endif
        float sw = max(position.y - 1.2, 0.0);
        transformed.x += sin(uTime * 1.25 + ph) * 0.035 * sw + sin(uTime * 3.1 + ph * 2.0 + position.y) * 0.012 * sw;
        transformed.z += cos(uTime * 1.05 + ph * 1.3) * 0.03 * sw;`);
  };
  Mt.foliage.customProgramCacheKey = () => 'foliage1';
  Mt.bark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  Mt.flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, flatShading: true });
  Mt.flatMetal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 });

  // ======================================================== LIGHTS / EMISSIVE
  Mt.lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.85, 0.6) });
  Mt.lampCool = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.8, 0.9, 1.0) });
  Mt.redBeacon = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.1, 0.05) });
  Mt.pool = new THREE.MeshBasicMaterial({ map: null, color: new THREE.Color(1, 0.7, 0.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  Mt.billboard = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.0, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.2 });
  Mt.sign = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.0, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.5 });
  Mt.bulbs = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.8, 0.5) });

  // ======================================================== CAR PAINT + WRAPS
  Mt.WRAPS = ['none', 'stripes', 'twotone', 'side', 'checker', 'flames', 'camo', 'carbon', 'tiger', 'digital', 'number', 'police', 'sheet', 'vinyl'];
  const paintCache = new Map();
  Mt.paint = function (hex, livery = 'none', accentHex = '#111111', opts = {}) {
    const key = [hex, livery, accentHex, opts.len || 0, opts.belt || 0, opts.sheet ? JSON.stringify(opts.sheet) : ''].join('|');
    if (paintCache.has(key) && !opts.unique) return paintCache.get(key);
    const m = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(hex), metalness: 0.0, roughness: 0.7, clearcoat: 0.0, clearcoatRoughness: 0.6, envMapIntensity: 0.3,
      flatShading: true, // crisp low-poly facets instead of blobby smoothing
      side: THREE.DoubleSide, // the inside of the shell is solid too (no see-through cabin)
    });
    m.userData.uAccent = { value: new THREE.Color(accentHex) };
    m.userData.uLivery = { value: Math.max(0, Mt.WRAPS.indexOf(livery)) };
    m.userData.uBelt = { value: opts.belt || 0.75 };
    m.userData.uLen = { value: opts.len || 4.5 };
    m.userData.uBurn = { value: 0 };
    const sh0 = opts.sheet || { u0: 0, v0: 0, su: 0.2, sv: 0.2, rot: 0 };
    m.userData.uSheet = { value: G.Cases.tex };
    m.userData.uRegion = { value: new THREE.Vector4(sh0.u0, sh0.v0, sh0.su, sh0.sv) };
    m.userData.uSRot = { value: sh0.rot || 0 };
    m.userData.uVinyl = { value: new THREE.Vector4() }; m.userData.uVA = { value: new THREE.Color() }; m.userData.uVC = { value: new THREE.Color() };
    Mt.setVinyl(m, opts.sheet);
    m.onBeforeCompile = (sh) => {
      for (const k of ['uAccent', 'uLivery', 'uBelt', 'uLen', 'uBurn', 'uSheet', 'uRegion', 'uSRot', 'uVinyl', 'uVA', 'uVC']) sh.uniforms[k] = m.userData[k];
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\n varying vec3 vOP; varying vec3 vON;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vOP = position; vON = normal;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uAccent; uniform float uLivery; uniform float uBelt; uniform float uLen; uniform float uBurn; uniform sampler2D uSheet; uniform vec4 uRegion; uniform float uSRot; varying vec3 vOP; varying vec3 vON;
          float lh(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float ln3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); }
          uniform vec4 uVinyl; uniform vec3 uVA; uniform vec3 uVC;
          // NFS-style vinyls: 6 designs, each shaped by a seed; colours come from the wrap's scheme, finish tints the accent
          vec3 vinyl(vec3 c, vec3 P, vec3 N, float sideF, float topF) {
            float st = uVinyl.x, sd = uVinyl.y, fin = uVinyl.z; vec3 A = uVA, B2 = uVC;
            float r1 = lh(vec3(sd, 1.7, 3.1)), r2 = lh(vec3(sd, 5.3, 0.7)), r3 = lh(vec3(sd, 2.9, 8.3));
            float zf = P.z / max(uLen, 1.0), body = max(sideF, topF);
            vec2 S2 = sideF > 0.5 ? vec2(P.z, P.y) : vec2(P.z, P.x);
            if (fin > 2.5) A = 0.55 + 0.45 * cos(6.2831 * (P.z * 0.35 + N.y * 0.5 + N.x * 0.3 + vec3(0.0, 0.33, 0.67)));
            else if (fin > 1.5) A = mix(A, vec3(A.b, A.r, A.g), 0.5 + 0.5 * sin(N.x * 3.0 + N.y * 4.0 + P.z * 1.5));
            else if (fin > 0.5) A = mix(A, vec3(1.0), 0.2 * (0.5 + 0.5 * sin(P.z * 4.0 + N.y * 3.0)));
            if (st < 0.5) { // shards
              float dir = r1 > 0.5 ? 1.0 : -1.0;
              vec2 q = S2 * vec2(2.2 + r2 * 1.6, 3.2); q.x += q.y * (0.4 + r3 * 0.8);
              vec2 cl = floor(q), f = fract(q); float tri = step(f.x, f.y);
              float h = lh(vec3(cl + 11.0, tri + sd));
              float cov = clamp(dir * zf * 1.6 + 0.35 + (r3 - 0.5) * 0.4, 0.0, 1.0);
              float m = step(1.0 - cov, h) * body, e = min(min(f.x, 1.0 - f.y), abs(f.x - f.y));
              c = mix(c, h > 1.0 - cov * 0.35 ? B2 : A, m);
              c = mix(c, mix(B2, vec3(0.03), 0.5), m * (1.0 - step(0.05, e)));
            } else if (st < 1.5) { // speed stripes
              float ax = abs(P.x), w = 0.1 + r1 * 0.12, g = 0.04 + r2 * 0.08;
              c = mix(c, A, topF * step(g, ax) * step(ax, g + w));
              c = mix(c, B2, topF * step(g + w + 0.03, ax) * step(ax, g + w + 0.06));
              float k = 0.3 + r3 * 0.6, d = zf - (r2 - 0.5) * 0.4 + (P.y - uBelt) * k * 0.5, sw = 0.035 + r1 * 0.04;
              c = mix(c, A, sideF * max(step(abs(d), sw), step(abs(d + sw * 2.2), sw * 0.5)));
              c = mix(c, B2, sideF * step(abs(d - sw - 0.02), 0.01));
            } else if (st < 2.5) { // halftone fade
              float dir = r1 > 0.5 ? 1.0 : -1.0;
              float g = clamp(dir * zf * (1.6 + r2) + 0.45 + (r3 - 0.5) * 0.3, 0.0, 1.0);
              vec2 f = fract(S2 * (8.0 + r3 * 4.0)) - 0.5;
              c = mix(c, A, step(length(f), g * 0.78) * body);
              c = mix(c, B2, sideF * step(abs(P.y - (uBelt - 0.1)), 0.015));
            } else if (st < 3.5) { // race livery
              float wv = uBelt - 0.2 + sin(zf * 6.2831 * (0.5 + r1 * 0.6) + r2 * 6.2831) * (0.08 + r3 * 0.08);
              c = mix(c, A, sideF * step(P.y, wv));
              c = mix(c, B2, sideF * step(abs(P.y - wv - 0.03), 0.018));
              float ax = abs(P.x), w = 0.08 + r3 * 0.14;
              c = mix(c, A, topF * step(ax, w)); c = mix(c, B2, topF * step(abs(ax - w - 0.04), 0.018));
              vec2 dq = vec2(P.z - (r1 - 0.5) * uLen * 0.2, P.y - (uBelt - 0.28)); float dd = length(dq);
              c = mix(c, vec3(0.96), sideF * (1.0 - step(0.2, dd)));
              c = mix(c, B2, sideF * step(0.2, dd) * (1.0 - step(0.24, dd)));
              c = mix(c, vec3(0.06), sideF * step(abs(dq.x + dq.y * 0.2), 0.03) * step(abs(dq.y), 0.12));
            } else if (st < 4.5) { // tribal swoosh
              float n = ln3(vec3(P.z * 1.3 + sd * 3.7, P.y * 1.3, 0.5));
              float wv = uBelt - 0.18 + (n - 0.5) * 0.6 + sin(P.z * (2.0 + r1 * 3.0) + r2 * 6.2831) * 0.1;
              float lo = wv - 0.18 - r3 * 0.2 + sin(P.z * 5.0 + r1 * 9.0) * 0.06;
              c = mix(c, A, step(P.y, wv) * step(lo, P.y) * sideF);
              c = mix(c, B2, sideF * max(step(abs(P.y - wv), 0.022), step(abs(P.y - lo), 0.014)));
              c = mix(c, A, topF * step(0.62 - r3 * 0.1, ln3(vec3(P.z * 1.8 + sd, P.x * 2.5, 2.0))));
            } else { // hex tech
              vec2 q = S2 * (5.0 + r2 * 3.0), rr = vec2(1.0, 1.7320508), hh = rr * 0.5;
              vec2 a = mod(q, rr) - hh, b = mod(q - hh, rr) - hh, gg = dot(a, a) < dot(b, b) ? a : b, id = q - gg;
              vec2 ap = abs(gg); float hd = max(dot(ap, vec2(0.5, 0.8660254)), ap.x);
              float dir = r1 > 0.5 ? 1.0 : -1.0;
              float cov = clamp(dir * zf * 1.4 + 0.3 + (uBelt - P.y) * 0.4 * sideF, 0.0, 1.0);
              float h = lh(vec3(floor(id * 4.0) + sd, 5.0));
              c = mix(c, h < cov * 0.3 ? B2 : A, step(h, cov) * body * step(hd, 0.42));
              c = mix(c, mix(A, vec3(0.04), 0.6), body * step(0.46, hd) * step(h, cov + 0.2));
            }
            return c;
          }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          {
            float lv = floor(uLivery + 0.5); vec3 P = vOP; vec3 N = normalize(vON);
            float sideF = step(0.5, abs(N.x)), topF = step(0.45, N.y);
            float fr = P.z / max(uLen, 1.0) + 0.5;
            vec3 base = diffuseColor.rgb, c = base;
            if (lv == 1.0) { float ax = abs(P.x); c = mix(c, uAccent, step(0.09, ax) * step(ax, 0.27) * max(topF, step(0.5, abs(N.z)))); }
            else if (lv == 2.0) { c = mix(c, uAccent, 1.0 - step(uBelt, P.y)); }
            else if (lv == 3.0) { c = mix(c, uAccent, sideF * step(uBelt - 0.24, P.y) * step(P.y, uBelt - 0.1)); }
            else if (lv == 4.0) { vec2 q = floor(P.zy * 5.0); c = mix(c, uAccent, mod(q.x + q.y, 2.0) * sideF * step(P.y, uBelt)); }
            else if (lv == 5.0) {
              float k = sideF > 0.5 ? P.y * 1.6 : abs(P.x);
              float edge = 0.6 + 0.09 * sin(k * 19.0) + 0.05 * sin(k * 43.0 + 1.7) + 0.03 * sin(k * 7.0);
              float fl = fr - edge;
              float m = step(0.0, fl) * max(sideF * step(P.y, uBelt + 0.05), topF);
              vec3 fc = mix(vec3(0.85, 0.12, 0.04), vec3(1.0, 0.82, 0.18), smoothstep(0.02, 0.25, fl));
              fc = mix(vec3(0.05), fc, smoothstep(0.0, 0.015, fl));
              c = mix(c, fc, m);
            }
            else if (lv == 6.0) { float n = ln3(P * 2.6) * 0.65 + ln3(P * 6.3 + 4.0) * 0.35; c = n < 0.45 ? c : (n < 0.6 ? uAccent : mix(uAccent, vec3(0.05), 0.55)); }
            else if (lv == 7.0) { vec2 q = P.xz * 14.0; float w = mod(floor(q.x) + floor(q.y), 2.0); float s2 = fract(w > 0.5 ? q.x : q.y); c = mix(c, vec3(0.05 + 0.06 * s2), topF); }
            else if (lv == 8.0) { float s2 = sin(P.z * 13.0 + ln3(P * 3.5) * 5.0 + P.y * 4.0); c = mix(c, uAccent, smoothstep(0.55, 0.7, s2) * max(sideF, topF)); }
            else if (lv == 9.0) { vec2 q = floor(vec2(P.z, P.y) * 8.0); float h = lh(vec3(q, 3.0)); float band = step(uBelt - 0.55, P.y) * step(P.y, uBelt); c = mix(c, h > 0.66 ? uAccent : (h > 0.4 ? mix(uAccent, base, 0.5) : c), band * sideF); }
            else if (lv == 10.0) {
              float d = length(vec2(P.z, P.y - (uBelt - 0.26)));
              float disk = 1.0 - step(0.25, d), ring = step(0.25, d) * (1.0 - step(0.3, d));
              c = mix(c, vec3(0.95), disk * sideF); c = mix(c, uAccent, ring * sideF);
              c = mix(c, uAccent, disk * sideF * step(abs(P.z), 0.035) * step(abs(P.y - (uBelt - 0.26)), 0.15));
            }
            else if (lv == 11.0) { float lower = 1.0 - step(uBelt - 0.05, P.y); float door = step(abs(P.z), uLen * 0.16); c = mix(vec3(0.94), vec3(0.04), max(lower * (1.0 - door), step(0.5, abs(N.z)) * lower)); }
            else if (lv == 12.0) {
              vec3 an = abs(N); vec2 suv;
              if (an.x >= an.y && an.x >= an.z) suv = vec2(P.z / uLen + 0.5, P.y / 1.8);
              else if (an.y >= an.z) suv = vec2(P.z / uLen + 0.5, P.x / 2.2 + 0.5);
              else suv = vec2(P.x / 2.2 + 0.5, P.y / 1.8);
              float cr = cos(uSRot), sr = sin(uSRot); suv -= 0.5; suv = vec2(suv.x * cr - suv.y * sr, suv.x * sr + suv.y * cr) + 0.5;
              vec4 tx = texture2D(uSheet, uRegion.xy + clamp(suv, 0.0, 1.0) * uRegion.zw);
              c = mix(c, tx.rgb, tx.a);
            }
            else if (lv == 13.0) c = vinyl(c, P, N, sideF, topF);
            c = mix(c, vec3(0.05, 0.045, 0.04), uBurn);
            diffuseColor.rgb = c;
          }`);
    };
    m.customProgramCacheKey = () => 'paint4';
    if (!opts.unique) paintCache.set(key, m);
    return m;
  };
  // vinyl wraps (v2.1): design, seed and finish go to the shader; accent colours come from the wrap's scheme
  Mt.setVinyl = function (m, s) {
    if (!s || s.vy == null || !m.userData.uVinyl) return;
    m.userData.uVinyl.value.set(s.vy, s.seed % 97 + 0.37, s.fin || 0, 0); m.userData.uVA.value.set(s.pa); m.userData.uVC.value.set(s.pc);
    if (s.fin) { m.roughness = 0.45; m.clearcoat = 0.4; m.clearcoatRoughness = 0.3; }
  };
  Mt.setPaint = function (m, hex, livery, accentHex, sheet) {
    Mt.setVinyl(m, sheet);
    if (sheet && sheet.u0 != null) { m.userData.uRegion.value.set(sheet.u0, sheet.v0, sheet.su, sheet.sv); m.userData.uSRot.value = sheet.rot || 0; }
    m.color.set(hex); m.userData.uAccent.value.set(accentHex || '#111111');
    m.userData.uLivery.value = Math.max(0, Mt.WRAPS.indexOf(livery || 'none'));
  };
  Mt.glass = new THREE.MeshPhysicalMaterial({ color: 0x141c24, metalness: 0.0, roughness: 0.6, clearcoat: 0.0, envMapIntensity: 0.3 });
  Mt.glassClear = new THREE.MeshPhysicalMaterial({ color: 0x24323e, metalness: 0.0, roughness: 0.6, transparent: true, opacity: 0.45, envMapIntensity: 0.3, depthWrite: false });
  Mt.chrome = new THREE.MeshStandardMaterial({ color: 0xc4cad2, metalness: 0.35, roughness: 0.6 });
  Mt.trim = new THREE.MeshStandardMaterial({ color: 0x0d0f12, metalness: 0.2, roughness: 0.55 });
  Mt.carbon = new THREE.MeshStandardMaterial({ color: 0x15171b, metalness: 0.15, roughness: 0.6 });
  Mt.rubber = new THREE.MeshStandardMaterial({ color: 0x111113, metalness: 0.0, roughness: 0.92, vertexColors: true });
  Mt.rim = new THREE.MeshStandardMaterial({ color: 0xaeb4bc, metalness: 0.3, roughness: 0.6 });
  Mt.interior = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.8 });
  Mt.headlight = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) });
  Mt.taillight = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.05, 0.03) });
  Mt.indicator = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.5, 0.05) });
  Mt.underglow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.9, 1), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: null });

  // ======================================================== time of day hook
  Mt.setTimeOfDay = function (sky, c) {
    const L = sky.lights;
    common.uLights.value = L; common.uNight.value = sky.night;
    Mt.lamp.color.setRGB(1, 0.85, 0.65).multiplyScalar(0.35 + L * 3.5);
    Mt.lampCool.color.setRGB(0.8, 0.9, 1).multiplyScalar(0.35 + L * 3);
    Mt.pool.color.setRGB(1, 0.75, 0.5).multiplyScalar(L * 0.3);
    Mt.pool.visible = L > 0.02;
    Mt.billboard.emissiveIntensity = 0.12 + L * 1.25;
    Mt.sign.emissiveIntensity = 0.3 + L * 1.6;
    Mt.bulbs.color.setRGB(1, 0.85, 0.6).multiplyScalar(0.25 + L * 4);
    Mt.redBeacon.color.setRGB(1, 0.04, 0.02).multiplyScalar(2 + L * 10);
    Mt.headlight.color.setRGB(1, 0.98, 0.92).multiplyScalar(1.6 + L * 4);
    Mt.taillight.color.setRGB(1, 0.08, 0.05).multiplyScalar(1 + L * 2.5);
    if (Mt.water) {
      Mt.water.uniforms.uFogColor.value.copy(c.fog); Mt.water.uniforms.uFogDensity.value = c.fogD;
      const a = Mt.water.uniforms.uAmbient.value; a.copy(c.hemiS).multiplyScalar(c.hemiI * 0.5).add(new THREE.Color(c.sun).multiplyScalar(Math.max(0, sky.sunDir.y) * c.sunI * 0.12));
    }
  };
  Mt.tick = function (dt) { common.uTime.value = G.time; };
  Mt.init = function () { common.uNoise.value = G.Tex.noise; Mt.pool.map = G.Tex.glow; Mt.underglow.map = G.Tex.glow; Mt.billboard.map = G.Tex.billboards; Mt.billboard.emissiveMap = G.Tex.billboards; Mt.sign.map = G.Tex.signs; Mt.sign.emissiveMap = G.Tex.signs; };
  return Mt;
})();
