// ---------------------------------------------------------------------------
// VEHICLE DEFINITIONS — data-driven bodies (side-profile keypoints, plan
// taper, glass zones), parts and driving stats. Cars start plain: wraps,
// wings, rims etc. are bought as modifications (see 15a_mods.js).
// ---------------------------------------------------------------------------
G.Vehicles = new G.Registry('vehicles');
(() => {
  const V = G.Vehicles;
  const BODY = {
    sedan: { L: 4.7, W: 1.86, clear: 0.15, WB: 2.8, wheelZ: 0, track: 0.8, wheelR: 0.33, wheelW: 0.24,
      top: [[0, 0.98], [0.16, 1.02], [0.3, 1.4], [0.42, 1.46], [0.6, 1.45], [0.7, 1.02], [0.84, 0.98], [1, 0.78]], belt: [0.98, 0.96], tumble: 0.8, plan: [0.06, 0.1], flare: 0.02, bumper: [0.34, 0.3], crown: 0.04, ws: [0.6, 0.7], rw: [0.16, 0.3], side: [0.32, 0.66], bPillar: 0.48 },
    van: { L: 5.3, W: 2.02, clear: 0.2, WB: 3.3, wheelZ: -0.1, track: 0.86, wheelR: 0.36, wheelW: 0.26,
      top: [[0, 1.9], [0.02, 2.2], [0.06, 2.3], [0.74, 2.3], [0.86, 1.4], [0.92, 1.12], [1, 0.95]], belt: [1.2, 1.15], tumble: 0.92, plan: [0.03, 0.08], flare: 0.01, bumper: [0.45, 0.42], crown: 0.02, ws: [0.76, 0.88], rw: [0.01, 0.02], side: [0.66, 0.8], bPillar: 0 },
    pickup: { L: 5.4, W: 2.0, clear: 0.3, WB: 3.3, wheelZ: 0, track: 0.88, wheelR: 0.4, wheelW: 0.3,
      top: [[0, 1.18], [0.3, 1.2], [0.33, 1.84], [0.56, 1.86], [0.66, 1.3], [0.8, 1.26], [1, 1.04]], belt: [1.2, 1.2], tumble: 0.86, plan: [0.03, 0.06], flare: 0.05, bumper: [0.52, 0.5], crown: 0.02, ws: [0.56, 0.66], rw: [0.32, 0.335], side: [0.34, 0.55], bPillar: 0.45 },
  };
  const P = (id, d) => V.add(id, d);
  // stats: topSpeed m/s, accel m/s², brake, grip, turn rad/s, drift ease, driftGrip, driftAngle, nitro s, nitroAccel, mass kg
  P('comet', { name: 'POCKET ROCKET', maker: 'VELTRA', cls: 'HOT HATCH', price: 0, paint: '#f2c230', accent: '#151515',
    desc: 'A shoebox with a jet engine attitude. Short, grippy, all-wheel drive. Your first car.',
    body: { L: 4.05, W: 1.88, clear: 0.13, WB: 2.55, wheelZ: 0, track: 0.8, wheelR: 0.33, wheelW: 0.27,
      top: [[0, 1.0], [0.06, 1.32], [0.18, 1.42], [0.54, 1.43], [0.68, 1.02], [0.8, 0.92], [1, 0.66]], belt: [0.98, 0.9], tumble: 0.76, plan: [0.06, 0.16], flare: 0.04, bumper: [0.3, 0.22], crown: 0.04, ws: [0.54, 0.68], rw: [0.02, 0.18], side: [0.08, 0.64], bPillar: 0.34 },
    parts: { head: 'slim', tail: 'split', exhaust: 'center', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 64, accel: 12.5, brake: 30, grip: 14.5, turn: 2.35, drift: 0.55, driftGrip: 1.9, driftAngle: 0.42, nitro: 4, nitroAccel: 9, mass: 1250, drive: 'AWD' },
    sound: { cyl: 4, base: 1.15, rough: 0.5, whine: 0.1 } });
  P('cab', { name: 'YELLOW MENACE', maker: 'METRO', cls: 'TAXI', price: 0, paint: '#f5c518', accent: '#151515',
    desc: 'Ex-taxi with 600,000 km on the clock and zero respect for pedestrians\' right of way.',
    body: Object.assign({}, BODY.sedan, { L: 4.9, W: 1.92, WB: 2.88, clear: 0.16, wheelW: 0.26, track: 0.82, top: [[0, 0.98], [0.16, 1.02], [0.3, 1.44], [0.42, 1.5], [0.6, 1.49], [0.7, 1.04], [0.84, 1.0], [1, 0.8]], belt: [1.0, 0.98] }),
    parts: { head: 'square', tail: 'square', taxiSign: true, exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#333333' },
    stats: { topSpeed: 58, accel: 10, brake: 26, grip: 11, turn: 2.0, drift: 0.75, driftGrip: 1.6, driftAngle: 0.5, nitro: 4, nitroAccel: 9, mass: 1600, drive: 'RWD' },
    sound: { cyl: 6, base: 0.85, rough: 0.5, whine: 0.05 } });
  P('tinytim', { name: 'TINY TIM', maker: 'POMME', cls: 'CITY CAR', price: 3500, paint: '#7ac4d8', accent: '#f4f4f0',
    desc: 'Fits through gaps that do not exist. Weighs about as much as a sofa. Do not crash it.',
    body: { L: 3.0, W: 1.62, clear: 0.14, WB: 1.95, wheelZ: 0, track: 0.7, wheelR: 0.28, wheelW: 0.2,
      top: [[0, 1.0], [0.05, 1.42], [0.15, 1.5], [0.6, 1.5], [0.76, 1.02], [0.86, 0.92], [1, 0.7]], belt: [0.95, 0.88], tumble: 0.82, plan: [0.06, 0.18], flare: 0.02, bumper: [0.3, 0.26], crown: 0.05, ws: [0.6, 0.76], rw: [0.02, 0.15], side: [0.08, 0.6], bPillar: 0 },
    parts: { head: 'round', tail: 'square', exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 52, accel: 11, brake: 28, grip: 14, turn: 2.6, drift: 0.6, driftGrip: 2, driftAngle: 0.45, nitro: 5, nitroAccel: 10, mass: 820, drive: 'FWD' },
    sound: { cyl: 3, base: 1.3, rough: 0.6, whine: 0.15 } });
  P('wagon', { name: "GRANDMA'S WAGON", maker: 'DUNMORE', cls: 'ESTATE', price: 6000, paint: '#6b8a5a', accent: '#e8e0c8',
    desc: 'Wood-effect dreams and a V8 nobody asked for. Room for the dog, the shopping and a police chase.',
    body: Object.assign({}, BODY.sedan, { L: 5.0, W: 1.9, WB: 2.95, top: [[0, 1.02], [0.03, 1.42], [0.08, 1.47], [0.6, 1.48], [0.7, 1.02], [0.84, 0.98], [1, 0.78]], belt: [1.0, 0.96], ws: [0.6, 0.7], rw: [0.02, 0.07], side: [0.07, 0.66], bPillar: 0.42 }),
    parts: { head: 'square', tail: 'square', exhaust: 'single', mirrors: true, rims: 'steel', rack: true, caliper: '#555555' },
    stats: { topSpeed: 62, accel: 11, brake: 26, grip: 11.5, turn: 1.95, drift: 0.8, driftGrip: 1.55, driftAngle: 0.52, nitro: 5, nitroAccel: 10, mass: 1750, drive: 'RWD' },
    sound: { cyl: 8, base: 0.75, rough: 0.8, whine: 0 } });
  P('brick', { name: 'THE BRICK', maker: 'HAULMARK', cls: 'VAN', price: 7500, paint: '#e8e8e4', accent: '#c43a2a',
    desc: 'A delivery van with a reinforced everything. Slow to get going, impossible to stop.',
    body: BODY.van,
    parts: { head: 'square', tail: 'square', exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#333333' },
    stats: { topSpeed: 50, accel: 8.5, brake: 22, grip: 10.5, turn: 1.6, drift: 0.4, driftGrip: 2, driftAngle: 0.38, nitro: 5, nitroAccel: 9, mass: 2600, drive: 'RWD', armor: 1.4 },
    sound: { cyl: 6, base: 0.7, rough: 0.7, whine: 0.05 } });
  P('halfpipe', { name: 'HALFPIPE', maker: 'IRONSIDE', cls: 'PICKUP', price: 9000, paint: '#a8321e', accent: '#1a1a1a',
    desc: 'Long-bed pickup on chunky tyres. Lands jumps like it was born in the air.',
    body: BODY.pickup,
    parts: { head: 'square', tail: 'square', exhaust: 'single', mirrors: true, rims: 'offroad', tire: 'mud', caliper: '#333333' },
    stats: { topSpeed: 58, accel: 10.5, brake: 25, grip: 12, turn: 1.8, drift: 0.6, driftGrip: 1.8, driftAngle: 0.45, nitro: 5, nitroAccel: 10, mass: 2100, drive: 'AWD', susp: 1.5, armor: 1.2 },
    sound: { cyl: 8, base: 0.65, rough: 0.9, whine: 0 } });
  P('kestrel', { name: 'PAPER CRANE', maker: 'HAYATE', cls: 'DRIFT COUPE', price: 14000, paint: '#f4f4f0', accent: '#d0202a',
    desc: 'Featherweight rear-drive coupe. Breathe on the handbrake and it folds into a perfect slide.',
    body: { L: 4.4, W: 1.86, clear: 0.11, WB: 2.52, wheelZ: -0.02, track: 0.8, wheelR: 0.33, wheelW: 0.28,
      top: [[0, 0.9], [0.12, 0.95], [0.26, 1.16], [0.42, 1.26], [0.56, 1.25], [0.66, 0.92], [0.8, 0.84], [1, 0.62]], belt: [0.9, 0.84], tumble: 0.74, plan: [0.06, 0.14], flare: 0.05, bumper: [0.27, 0.18], crown: 0.04, ws: [0.56, 0.66], rw: [0.12, 0.42], side: [0.28, 0.6], bPillar: 0 },
    parts: { head: 'popup', tail: 'quadRound', exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 74, accel: 12.5, brake: 28, grip: 11.5, turn: 2.2, drift: 1.0, driftGrip: 1.35, driftAngle: 0.6, nitro: 5, nitroAccel: 10, mass: 1220, drive: 'RWD' },
    sound: { cyl: 6, base: 1.05, rough: 0.45, whine: 0.25 } });
  P('rally', { name: 'GRAVEL GOBLIN', maker: 'CORSA', cls: 'RALLY', price: 16000, paint: '#1d5fd6', accent: '#f4f4f4',
    desc: 'Stitch-welded hatch on long-travel dampers. Treats kerbs, ramps and parks as roads.',
    body: { L: 4.15, W: 1.92, clear: 0.2, WB: 2.58, wheelZ: 0, track: 0.82, wheelR: 0.34, wheelW: 0.28,
      top: [[0, 1.06], [0.05, 1.36], [0.2, 1.44], [0.55, 1.45], [0.68, 1.04], [0.8, 0.98], [1, 0.74]], belt: [1.02, 0.96], tumble: 0.76, plan: [0.06, 0.12], flare: 0.08, bumper: [0.38, 0.3], crown: 0.04, ws: [0.55, 0.68], rw: [0.04, 0.2], side: [0.08, 0.64], bPillar: 0.34 },
    parts: { head: 'quad', tail: 'square', roofScoop: true, lightpod: true, mudflaps: true, exhaust: 'single', mirrors: true, rims: 'rally', caliper: '#e05010' },
    stats: { topSpeed: 70, accel: 13.5, brake: 29, grip: 13, turn: 2.3, drift: 0.85, driftGrip: 1.6, driftAngle: 0.52, nitro: 5.5, nitroAccel: 10.5, mass: 1300, drive: 'AWD', susp: 1.35, offroad: true, armor: 1.15 },
    sound: { cyl: 4, base: 1.0, rough: 0.75, whine: 0.2 } });
  P('ironhide', { name: 'THE FRIDGE', maker: 'IRONSIDE', cls: 'OFF-ROAD', price: 18000, paint: '#56643f', accent: '#1a1a1a',
    desc: 'Two and a half tonnes of lifted steel box. Traffic is a suggestion.',
    body: { L: 4.9, W: 2.12, clear: 0.42, WB: 2.95, wheelZ: 0, track: 0.92, wheelR: 0.46, wheelW: 0.38,
      top: [[0, 1.28], [0.04, 1.36], [0.06, 1.88], [0.6, 1.9], [0.7, 1.4], [0.8, 1.36], [1, 1.22]], belt: [1.38, 1.36], tumble: 0.86, plan: [0.04, 0.06], flare: 0.09, bumper: [0.62, 0.6], crown: 0.03, ws: [0.6, 0.7], rw: [0.05, 0.07], side: [0.08, 0.58], bPillar: 0.34 },
    parts: { head: 'round', tail: 'square', bullbar: true, lightbar: true, rack: true, exhaust: 'single', mirrors: true, rims: 'offroad', tire: 'mud', caliper: '#333333', snorkel: true },
    stats: { topSpeed: 60, accel: 11, brake: 26, grip: 12, turn: 1.85, drift: 0.5, driftGrip: 1.9, driftAngle: 0.42, nitro: 6, nitroAccel: 10, mass: 2400, drive: 'AWD', susp: 1.6, armor: 1.5 },
    sound: { cyl: 8, base: 0.6, rough: 1.0, whine: 0.05 } });
  P('brawler', { name: 'GRAVY BOAT', maker: 'IRONSIDE', cls: 'MUSCLE', price: 20000, paint: '#1f4fd1', accent: '#f2f2f2',
    desc: 'Long hood, fastback, supercharged V8. Goes sideways at the mere suggestion of a corner.',
    body: { L: 4.85, W: 2.0, clear: 0.13, WB: 2.85, wheelZ: -0.08, track: 0.86, wheelR: 0.36, wheelW: 0.31, rearWheelW: 0.36,
      top: [[0, 0.9], [0.14, 0.98], [0.3, 1.2], [0.46, 1.3], [0.55, 1.29], [0.63, 0.98], [0.75, 0.94], [1, 0.82]], belt: [0.94, 0.92], tumble: 0.74, plan: [0.05, 0.08], flare: 0.08, bumper: [0.3, 0.25], crown: 0.06, ws: [0.55, 0.63], rw: [0.14, 0.46], side: [0.36, 0.6], bPillar: 0 },
    parts: { head: 'round', tail: 'twin', hoodScoop: true, exhaust: 'twinSide', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 78, accel: 14, brake: 27, grip: 11, turn: 1.95, drift: 0.92, driftGrip: 1.45, driftAngle: 0.55, nitro: 6, nitroAccel: 11, mass: 1650, drive: 'RWD' },
    sound: { cyl: 8, base: 0.7, rough: 0.9, whine: 0.0 } });
  P('sunburn', { name: 'SUNBURN', maker: 'MARINELLI', cls: 'ROADSTER', price: 24000, paint: '#e8542a', accent: '#f2e8d8',
    desc: 'No roof, no regrets. A tiny windscreen and a howling straight-six right behind your ears.',
    body: { L: 4.15, W: 1.86, clear: 0.12, WB: 2.4, wheelZ: -0.05, track: 0.8, wheelR: 0.33, wheelW: 0.27, open: [0.3, 0.56],
      top: [[0, 0.84], [0.12, 0.9], [0.3, 0.93], [0.5, 0.93], [0.56, 1.1], [0.6, 1.13], [0.63, 0.88], [0.8, 0.82], [1, 0.6]], belt: [0.86, 0.82], tumble: 0.8, plan: [0.08, 0.16], flare: 0.06, bumper: [0.28, 0.18], crown: 0.05, ws: [0.555, 0.61], rw: [0, 0.001], side: [0.01, 0.02], bPillar: 0 },
    parts: { head: 'round', tail: 'twin', exhaust: 'twinSide', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 76, accel: 13.5, brake: 30, grip: 13.5, turn: 2.35, drift: 0.8, driftGrip: 1.6, driftAngle: 0.5, nitro: 5, nitroAccel: 10.5, mass: 1080, drive: 'RWD' },
    sound: { cyl: 6, base: 1.0, rough: 0.55, whine: 0.1 } });
  P('heron', { name: 'SILVER HERON', maker: 'ARGENTO', cls: 'GRAND TOURER', price: 32000, paint: '#b8c0c8', accent: '#1a2a4a',
    desc: 'A long-nosed V12 grand tourer. Silky at two hundred, surprisingly rude below fifty.',
    body: { L: 4.8, W: 1.96, clear: 0.12, WB: 2.8, wheelZ: -0.1, track: 0.86, wheelR: 0.35, wheelW: 0.29, rearWheelW: 0.33,
      top: [[0, 0.86], [0.12, 0.95], [0.24, 1.12], [0.36, 1.22], [0.48, 1.2], [0.58, 0.9], [0.75, 0.82], [1, 0.6]], belt: [0.86, 0.78], tumble: 0.72, plan: [0.08, 0.16], flare: 0.05, bumper: [0.28, 0.17], crown: 0.05, ws: [0.48, 0.58], rw: [0.24, 0.36], side: [0.26, 0.55], bPillar: 0 },
    parts: { head: 'slim', tail: 'bar', exhaust: 'quad', mirrors: true, rims: 'steel', caliper: '#555555' },
    stats: { topSpeed: 86, accel: 14.5, brake: 30, grip: 13, turn: 2.0, drift: 0.7, driftGrip: 1.6, driftAngle: 0.48, nitro: 5, nitroAccel: 11, mass: 1700, drive: 'RWD' },
    sound: { cyl: 12, base: 0.85, rough: 0.25, whine: 0.05 } });
  P('aurora', { name: 'HUMMINGBIRD', maker: 'LUMEN', cls: 'ELECTRIC', price: 45000, paint: '#e9eef3', accent: '#36e6ff',
    desc: 'Silent, impossibly quick and slightly smug about it. Instant torque, enormous battery boost.',
    body: { L: 4.6, W: 2.0, clear: 0.1, WB: 2.8, wheelZ: 0, track: 0.87, wheelR: 0.35, wheelW: 0.31,
      top: [[0, 0.78], [0.08, 0.9], [0.26, 1.08], [0.44, 1.14], [0.58, 1.1], [0.72, 0.8], [0.88, 0.66], [1, 0.48]], belt: [0.84, 0.66], tumble: 0.66, plan: [0.14, 0.24], flare: 0.05, bumper: [0.26, 0.16], crown: 0.06, ws: [0.58, 0.72], rw: [0.24, 0.44], side: [0.3, 0.68], bPillar: 0 },
    parts: { head: 'bar', tail: 'bar', exhaust: 'none', mirrors: false, rims: 'aero', caliper: '#36e6ff' },
    stats: { topSpeed: 92, accel: 17, brake: 32, grip: 14, turn: 2.1, drift: 0.45, driftGrip: 1.9, driftAngle: 0.42, nitro: 7, nitroAccel: 10, mass: 1750, drive: 'AWD', ev: true },
    sound: { cyl: 0, base: 1, rough: 0, whine: 1.0, ev: true } });
  P('vanta', { name: 'NIGHTSHADE', maker: 'KUROGANE', cls: 'SUPERCAR', price: 60000, paint: '#2a2e35', accent: '#c8102e',
    desc: 'Mid-engine wedge that looks like a crime. The fastest thing in the city, if you can keep it straight.',
    body: { L: 4.52, W: 2.02, clear: 0.11, WB: 2.7, wheelZ: -0.05, track: 0.88, wheelR: 0.35, wheelW: 0.33, rearWheelW: 0.36,
      top: [[0, 0.86], [0.1, 0.95], [0.3, 1.05], [0.44, 1.13], [0.56, 1.12], [0.7, 0.8], [0.86, 0.68], [1, 0.5]], belt: [0.88, 0.7], tumble: 0.7, plan: [0.1, 0.2], flare: 0.06, bumper: [0.32, 0.18], crown: 0.05, ws: [0.56, 0.7], rw: [0.3, 0.44], side: [0.36, 0.66], bPillar: 0 },
    parts: { head: 'slim', tail: 'bar', diffuser: true, exhaust: 'quad', mirrors: true, sideIntake: true, rims: 'y5', caliper: '#e8b020', midEngine: true },
    stats: { topSpeed: 90, accel: 15.5, brake: 30, grip: 13.5, turn: 2.05, drift: 0.6, driftGrip: 1.7, driftAngle: 0.48, nitro: 5, nitroAccel: 11, mass: 1400, drive: 'AWD' },
    sound: { cyl: 10, base: 0.9, rough: 0.35, whine: 0.05 } });

  // police interceptor (pursuit AI uses the full damageable build)
  V.add('police', { name: 'INTERCEPTOR', maker: 'LCPD', cls: 'POLICE', traffic: true, paint: '#f2f2f2', accent: '#111111',
    body: Object.assign({}, BODY.sedan, { W: 1.9, wheelR: 0.34, wheelW: 0.26 }),
    parts: { head: 'slim', tail: 'square', lightbar: 'police', bullbar: true, mirrors: true, rims: 'steel', exhaust: 'single' },
    stats: { topSpeed: 70, accel: 13, brake: 30, grip: 12.5, turn: 2.0, drift: 0.5, driftGrip: 1.8, driftAngle: 0.45, nitro: 4, nitroAccel: 9, mass: 1750, drive: 'RWD', armor: 1.3 },
    sound: { cyl: 8, base: 0.75, rough: 0.6, whine: 0.05 } });

  // ---------------- traffic models
  const T = (id, d) => V.add(id, Object.assign({ traffic: true, stats: { topSpeed: 40, accel: 6, brake: 20, grip: 10, turn: 1.6, drift: 0, driftGrip: 2, driftAngle: 0.3, nitro: 0, nitroAccel: 0, mass: 1500, drive: 'FWD' } }, d));
  T('t_sedan', { name: 'Sedan', body: BODY.sedan, parts: { head: 'slim', tail: 'square', rims: 'steel' }, colors: ['#d8dce0', '#2a2d33', '#8a1c1c', '#1c3a6a', '#6a6e72', '#f0f0f0', '#3a4a3a', '#7a5a3a'] });
  T('t_hatch', { name: 'Hatch', body: { L: 3.9, W: 1.76, clear: 0.15, WB: 2.48, wheelZ: 0, track: 0.75, wheelR: 0.31, wheelW: 0.22,
    top: [[0, 1.0], [0.06, 1.38], [0.18, 1.46], [0.54, 1.47], [0.68, 1.02], [0.8, 0.94], [1, 0.7]], belt: [1.0, 0.92], tumble: 0.78, plan: [0.06, 0.14], flare: 0.02, bumper: [0.32, 0.26], crown: 0.04, ws: [0.54, 0.68], rw: [0.02, 0.18], side: [0.08, 0.64], bPillar: 0.34 },
    parts: { head: 'slim', tail: 'split', rims: 'steel' }, colors: ['#c43a2a', '#e8e4da', '#3a7ab8', '#2a2d33', '#9ac43a', '#e8a030', '#6a6e72'] });
  T('t_suv', { name: 'SUV', body: { L: 4.75, W: 1.98, clear: 0.26, WB: 2.85, wheelZ: 0, track: 0.86, wheelR: 0.38, wheelW: 0.28,
    top: [[0, 1.1], [0.04, 1.62], [0.1, 1.74], [0.58, 1.76], [0.7, 1.24], [0.82, 1.18], [1, 0.96]], belt: [1.16, 1.12], tumble: 0.82, plan: [0.05, 0.1], flare: 0.04, bumper: [0.48, 0.42], crown: 0.03, ws: [0.58, 0.7], rw: [0.03, 0.1], side: [0.06, 0.66], bPillar: 0.36 },
    parts: { head: 'slim', tail: 'square', rims: 'multi' }, colors: ['#1a1c20', '#e8e8e4', '#4a5058', '#6a2a2a', '#2a3a4a', '#8a8a80'] });
  T('t_van', { name: 'Van', body: BODY.van, parts: { head: 'square', tail: 'square', rims: 'steel' }, colors: ['#f2f2f0', '#e8e8e4', '#2a4a7a', '#c8c8c0', '#a8281e'] });
  T('t_pickup', { name: 'Pickup', body: BODY.pickup, parts: { head: 'square', tail: 'square', rims: 'offroad' }, colors: ['#8a1c1c', '#2a2d33', '#d8d8d4', '#3a5a7a', '#5a5a3a'] });
  T('t_taxi', { name: 'Taxi', body: V.get('cab').body, parts: { head: 'square', tail: 'square', taxiSign: true, rims: 'steel' }, colors: ['#f5c518'] });
  T('t_police', { name: 'Police', body: V.get('police').body, parts: { head: 'slim', tail: 'square', lightbar: 'police', rims: 'steel' }, colors: ['#f2f2f2'] });
  T('t_compact', { name: 'Compact', body: V.get('tinytim').body, parts: { head: 'round', tail: 'square', rims: 'steel' }, colors: ['#7ac4d8', '#f2b8c6', '#e8e4da', '#c8d860', '#ff8a5a'] });
  T('t_bus', { name: 'City Bus', body: { L: 11.5, W: 2.5, clear: 0.3, WB: 6.4, wheelZ: -0.6, track: 1.02, wheelR: 0.5, wheelW: 0.32,
    top: [[0, 3.0], [0.01, 3.15], [0.98, 3.15], [1, 3.0]], belt: [1.25, 1.25], tumble: 0.96, plan: [0.01, 0.02], flare: 0, bumper: [0.45, 0.45], crown: 0.02, ws: [0.97, 1.0], rw: [0, 0.005], side: [0.03, 0.96], bPillar: 0 },
    parts: { head: 'square', tail: 'square', rims: 'steel' }, colors: ['#1f8a5a', '#e04a2a', '#2a5ab0'], stats: { topSpeed: 30, accel: 3, brake: 14, grip: 9, turn: 1.0, drift: 0, driftGrip: 2, driftAngle: 0.2, nitro: 0, nitroAccel: 0, mass: 11000, drive: 'RWD' } });
  T('t_truck', { name: 'Box Truck', body: { L: 7.2, W: 2.3, clear: 0.32, WB: 4.4, wheelZ: -0.4, track: 0.98, wheelR: 0.46, wheelW: 0.3,
    top: [[0, 3.3], [0.66, 3.3], [0.665, 2.4], [0.8, 2.42], [0.88, 1.5], [1, 1.3]], belt: [1.4, 1.4], tumble: 0.95, plan: [0.01, 0.05], flare: 0, bumper: [0.55, 0.55], crown: 0.01, ws: [0.82, 0.88], rw: [0, 0.001], side: [0.68, 0.84], bPillar: 0 },
    parts: { head: 'square', tail: 'square', rims: 'steel' }, colors: ['#f0f0ec', '#d8d8d0', '#2a5a8a', '#c43a2a'], stats: { topSpeed: 34, accel: 3.5, brake: 15, grip: 9, turn: 1.1, drift: 0, driftGrip: 2, driftAngle: 0.2, nitro: 0, nitroAccel: 0, mass: 7000, drive: 'RWD' } });

  G.PAINTS = ['#c8102e', '#ff5a1f', '#f2c230', '#8bd12a', '#1f9e6a', '#1fb6c9', '#1f4fd1', '#5a2bd1', '#d12a9a', '#f4f4f0', '#9aa3ad', '#2a2e35', '#0b0c0e', '#7a5a3a', '#f2b8c6', '#7ac4d8'];
  G.LIVERIES = G.Materials.WRAPS;

  // garage bars: spread over the real range of cars (starters near the bottom, top mythics past 1 = off the end of the bar)
  G.displayRatings = function (def, s) {
    const r = G.vehicleRatings(def, s, true), p = v => Math.max(0.02, v);
    r.speed = p((s.topSpeed * 3.6 - 90) / 190); r.accel = p((s.accel - 5) / 12); r.nitro = p((s.nitro * s.nitroAccel - 15) / 95);
    return r;
  };
  G.vehicleRatings = function (def, s = def.stats, raw = false) { // raw: no 0-1 cap, so stand-out cars can go past the end of the bar
    const c = raw ? v => Math.max(0, v) : M.clamp01;
    return {
      speed: c((s.topSpeed - 45) / 55),
      accel: c((s.accel - 7) / 12),
      handling: c((s.grip * 0.6 + s.turn * 4 - 11) / 7.5),
      drift: c(s.drift),
      nitro: c((s.nitro * s.nitroAccel - 30) / 60),
      armor: c(((s.armor || 1) - 0.8) / 1.4),
    };
  };
})();
