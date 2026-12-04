// ---------------------------------------------------------------------------
// CAR THUMBNAILS — renders a car model to a small PNG (data URL) with its own
// tiny offscreen renderer, for the case-opening reel. Cached per model+paint.
// ---------------------------------------------------------------------------
G.CarThumb = (() => {
  let R = null, scene, cam;
  const cache = new Map();
  function setup() {
    const cv = document.createElement('canvas'); cv.width = 248; cv.height = 140;
    R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.setPixelRatio(1); R.setSize(248, 140, false); R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
    scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3428, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(4, 7, 5); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x9fc0ff, 1.2); rim.position.set(-5, 3, -4); scene.add(rim);
    cam = new THREE.PerspectiveCamera(28, 248 / 140, 0.1, 100);
  }
  return function (id, paint, accent) {
    const key = id + paint + accent; if (cache.has(key)) return cache.get(key);
    const def = G.Vehicles.get(id); if (!def) return '';
    try {
      if (!R) setup();
      const v = G.VehicleFactory.build(def, { paint: paint || def.paint, accent: accent || def.accent }, { detail: 0.6, interior: false, clearGlass: false });
      v.root.remove(v.blob); v.root.rotation.y = -0.55; scene.add(v.root);
      const b = def.body, L = Math.max(b.L, 2.4), H = (b.top ? Math.max(...b.top.map(t => t[1])) : 1.4);
      const d = Math.max(L * 1.08, H * 2.3) + 0.6;
      cam.position.set(d * 0.62, H * 0.6 + d * 0.32, d * 0.78); cam.lookAt(0, H * 0.42, 0);
      R.setClearColor(0x000000, 0); R.render(scene, cam);
      const url = R.domElement.toDataURL('image/png');
      scene.remove(v.root); // geometries may be shared caches: never dispose them here
      cache.set(key, url); return url;
    } catch (e) { console.warn('thumb', e); return ''; }
  };
})();
