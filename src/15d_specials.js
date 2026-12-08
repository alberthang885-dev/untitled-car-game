// ---------------------------------------------------------------------------
// SPECIAL CARS — hand-made oddballs with a built-in gimmick (def.special, run
// by 17c_specials.js): a meter taxi, a school bus that shrugs off traffic, a
// tank and a turret pickup that shoot police, a saw car, an armoured cash van
// that leaks money, rocket and pogo goofballs, and the SPECIAL red buggy you
// get for completing every map (never sold, never in a case).
// ---------------------------------------------------------------------------
(() => {
  const V = G.Vehicles, B = id => JSON.parse(JSON.stringify(V.get(id).body));
  const S = (id, d) => V.add(id, Object.assign({ special: null }, d));

  S('farecab', { name: 'FARE GAME', maker: 'METRO', cls: 'TAXI', price: 11000, paint: '#18191c', accent: '#f5c518', special: 'meter',
    desc: 'A black cab that never switched the meter off. Pays you for every kilometre you drive, passengers optional.',
    body: Object.assign(B('cab'), { L: 4.6, W: 1.9, clear: 0.18, top: [[0, 0.98], [0.14, 1.06], [0.26, 1.6], [0.36, 1.66], [0.64, 1.66], [0.72, 1.08], [0.86, 1.02], [1, 0.84]], ws: [0.64, 0.72], rw: [0.14, 0.26], side: [0.27, 0.63], belt: [1.04, 1.02] }),
    parts: { head: 'round', tail: 'square', taxiSign: true, exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#333333' },
    stats: { topSpeed: 60, accel: 10.5, brake: 27, grip: 12, turn: 2.1, drift: 0.7, driftGrip: 1.7, driftAngle: 0.48, nitro: 4.5, nitroAccel: 9.5, mass: 1650, drive: 'RWD' },
    sound: { cyl: 4, base: 0.8, rough: 0.7, whine: 0.04 } });

  S('schoolbus', { name: "SCHOOL'S OUT", maker: 'HAULMARK', cls: 'BUS', price: 22000, paint: '#f2b51c', accent: '#151515', special: 'ram', ram: 0.2,
    desc: 'Seats 48, stops for nobody. Traffic bounces off it like it owes the bus money: crashes into cars barely scratch it.',
    body: Object.assign(B('t_bus'), { L: 9.0, W: 2.42, WB: 5.0, wheelZ: -0.55, track: 1.0, wheelR: 0.5, clear: 0.32,
      top: [[0, 2.9], [0.015, 3.0], [0.79, 3.0], [0.81, 2.9], [0.83, 1.72], [0.87, 1.64], [1, 1.5]], belt: [1.75, 1.7], ws: [0.795, 0.832], rw: [0.005, 0.012], side: [0.03, 0.78], bumper: [0.5, 0.5] }),
    parts: { head: 'round', tail: 'square', exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#333333', busStripes: true, stopSign: true, tint: true },
    stats: { topSpeed: 46, accel: 6.5, brake: 18, grip: 10.5, turn: 1.35, drift: 0.3, driftGrip: 2.2, driftAngle: 0.3, nitro: 5, nitroAccel: 7, mass: 9000, drive: 'RWD', armor: 2.2 },
    sound: { cyl: 6, base: 0.55, rough: 0.9, whine: 0.02 } });

  S('bankjob', { name: 'BANK JOB', maker: 'HAULMARK', cls: 'ARMOURED', price: 38000, paint: '#4f5a64', accent: '#d8b030', special: 'cash',
    desc: 'Armoured cash van. Very hard to break, and every big hit shakes a few banknotes loose. Into your pocket, obviously.',
    body: Object.assign(B('brick'), { L: 5.6, W: 2.1, clear: 0.26, wheelR: 0.4, wheelW: 0.3, side: [0.74, 0.79], rw: [0.01, 0.015] }),
    parts: { head: 'square', tail: 'square', exhaust: 'single', mirrors: true, rims: 'steel', caliper: '#333333', bullbar: true, plates: true, mudflaps: true, armourSlits: true },
    stats: { topSpeed: 52, accel: 8, brake: 22, grip: 11, turn: 1.6, drift: 0.4, driftGrip: 2, driftAngle: 0.36, nitro: 5, nitroAccel: 9, mass: 5200, drive: 'AWD', armor: 2.6 },
    sound: { cyl: 8, base: 0.6, rough: 0.8, whine: 0.04 } });

  S('bunker', { name: 'THE BUNKER', maker: 'IRONSIDE', cls: 'ARMOURED', price: 33000, paint: '#22262b', accent: '#e8e8e4', special: 'ram', ram: 0.45,
    desc: 'Riot-spec SUV with steel plate where the comfort used to be. Rams traffic, shrugs off bullets, drinks fuel.',
    body: Object.assign(B('t_suv'), { L: 5.0, W: 2.08, clear: 0.32, wheelR: 0.42, wheelW: 0.32, track: 0.9, side: [0.1, 0.56] }),
    parts: { head: 'bar', tail: 'square', exhaust: 'twinSide', mirrors: true, rims: 'offroad', tire: 'mud', caliper: '#333333', bullbar: true, plates: true, cage: true, lightpod: true },
    stats: { topSpeed: 60, accel: 10, brake: 25, grip: 12, turn: 1.75, drift: 0.45, driftGrip: 1.9, driftAngle: 0.4, nitro: 5, nitroAccel: 10, mass: 3400, drive: 'AWD', armor: 2.3 },
    sound: { cyl: 8, base: 0.7, rough: 0.7, whine: 0.06 } });

  S('buzzkill', { name: 'BUZZKILL', maker: 'KUROGANE', cls: 'WEAPON', price: 42000, paint: '#d8343c', accent: '#151515', special: 'saw',
    desc: 'A hot hatch with two industrial saw blades where the bumper should be. Ram police and they come apart. You mostly don\'t.',
    body: Object.assign(B('comet'), { L: 4.2, W: 1.96, track: 0.84, wheelW: 0.3, flare: 0.07 }),
    parts: { head: 'slim', tail: 'split', exhaust: 'center', mirrors: true, rims: 'mesh', caliper: '#e8b020', saw: true, skirts: true },
    stats: { topSpeed: 66, accel: 12.5, brake: 30, grip: 14, turn: 2.3, drift: 0.6, driftGrip: 1.8, driftAngle: 0.44, nitro: 4.5, nitroAccel: 9.5, mass: 1500, drive: 'AWD', armor: 1.5 },
    sound: { cyl: 4, base: 1.2, rough: 0.6, whine: 0.25 } });

  S('pewpew', { name: 'PEW PEW', maker: 'IRONSIDE', cls: 'WEAPON', price: 55000, paint: '#6b6a3e', accent: '#1a1a1a', special: 'turret',
    desc: 'A pickup with a remote turret bolted in the bed. It picks its own targets (anything with a siren) and it is not shy.',
    body: Object.assign(B('halfpipe'), { clear: 0.36, wheelR: 0.42 }),
    parts: { head: 'square', tail: 'square', exhaust: 'twinSide', mirrors: true, rims: 'offroad', tire: 'mud', caliper: '#333333', bullbar: true, turret: true, lightpod: true },
    stats: { topSpeed: 60, accel: 10.5, brake: 25, grip: 12, turn: 1.85, drift: 0.55, driftGrip: 1.9, driftAngle: 0.44, nitro: 5, nitroAccel: 10, mass: 2500, drive: 'AWD', armor: 1.5 },
    sound: { cyl: 8, base: 0.75, rough: 0.65, whine: 0.05 } });

  S('tank', { name: 'SIR TANKS-A-LOT', maker: 'IRONSIDE', cls: 'TANK', price: 75000, paint: '#56613f', accent: '#2e3524', special: 'cannon', ram: 0.15,
    desc: 'Army surplus, road legal in no country. Slow, nearly unbreakable, and the turret lobs shells at the nearest police car by itself.',
    body: { L: 6.4, W: 3.0, clear: 0.42, WB: 4.1, wheelZ: 0, track: 1.18, wheelR: 0.46, wheelW: 0.55,
      top: [[0, 1.3], [0.05, 1.5], [0.86, 1.5], [1, 1.02]], belt: [1.3, 1.3], tumble: 0.97, plan: [0.02, 0.06], flare: 0, bumper: [0.62, 0.62], crown: 0.01, ws: [0.9, 0.905], rw: [0, 0.002], side: null, bPillar: 0 },
    parts: { head: 'square', tail: 'square', exhaust: 'none', mirrors: false, rims: 'steel', caliper: '#333333', tracks: true, cannon: true },
    stats: { topSpeed: 38, accel: 6, brake: 22, grip: 16, turn: 1.45, drift: 0.2, driftGrip: 2.4, driftAngle: 0.25, nitro: 3, nitroAccel: 6, mass: 14000, drive: 'AWD', armor: 3.4 },
    sound: { cyl: 12, base: 0.45, rough: 1, whine: 0.12 } });

  S('rocketroller', { name: 'ROCKET ROLLER', maker: 'ORBITA', cls: 'GOOF', price: 28000, paint: '#f4f4f0', accent: '#ff5a1f', special: 'rockets',
    desc: 'A shopping trolley with two surplus rocket engines strapped on. The nitro refills almost as fast as you burn it.',
    body: Object.assign(B('tinytim'), { wheelR: 0.3 }),
    parts: { head: 'round', tail: 'square', exhaust: 'none', mirrors: true, rims: 'steel', caliper: '#555555', bigRockets: true, booster: '#ff8a3a' },
    stats: { topSpeed: 58, accel: 10, brake: 26, grip: 13, turn: 2.4, drift: 0.65, driftGrip: 1.9, driftAngle: 0.46, nitro: 6, nitroAccel: 16, mass: 900, drive: 'FWD', nitroRegen: 0.9 },
    sound: { cyl: 3, base: 1.35, rough: 0.6, whine: 0.2 } });

  S('boing', { name: 'BOING BOING', maker: 'POMME', cls: 'GOOF', price: 19000, paint: '#f07ab0', accent: '#f4f4f0', special: 'bouncy',
    desc: 'Pogo-stick suspension. Jumps twice as high, recovers twice as fast and lands like a beach ball.',
    body: Object.assign(B('comet'), { clear: 0.34, wheelR: 0.36 }),
    parts: { head: 'round', tail: 'quadRound', exhaust: 'single', mirrors: true, rims: 'deep', caliper: '#36e6ff', springs: true },
    stats: { topSpeed: 58, accel: 11, brake: 27, grip: 12.5, turn: 2.2, drift: 0.6, driftGrip: 1.8, driftAngle: 0.45, nitro: 4, nitroAccel: 9, mass: 1100, drive: 'AWD', susp: 1.4 },
    sound: { cyl: 4, base: 1.25, rough: 0.5, whine: 0.1 } });

  S('redbuggy', { name: "LIL' RED BUGGY", maker: 'TYKE & CO', cls: 'TODDLER', price: 0, paint: '#d8202a', accent: '#f2c230', special: 'toddler', rarity: 'unique', event: 'special',
    desc: 'SPECIAL rarity. Trash stats. Powered by tiny feet and pure confidence. Not obtainable right now.',
    body: { L: 2.1, W: 1.3, clear: 0.1, WB: 1.3, wheelZ: 0, track: 0.56, wheelR: 0.2, wheelW: 0.15,
      top: [[0, 0.8], [0.06, 1.46], [0.68, 1.5], [0.76, 0.86], [1, 0.72]], belt: [0.86, 0.82], tumble: 0.9, plan: [0.1, 0.22], flare: 0.04, bumper: [0.24, 0.22], crown: 0.08, ws: [0.68, 0.76], rw: [0.06, 0.16], side: [0.18, 0.62], bPillar: 0 },
    parts: { head: 'round', tail: 'quadRound', exhaust: 'none', mirrors: false, rims: 'steel', caliper: '#f2c230', cozy: true, rimTint: '#f2c230' },
    stats: { topSpeed: 27, accel: 5, brake: 16, grip: 9, turn: 2.8, drift: 0.9, driftGrip: 1.5, driftAngle: 0.5, nitro: 2, nitroAccel: 5, mass: 380, drive: 'RWD', armor: 0.7 },
    sound: { cyl: 1, base: 1.8, rough: 0.3, whine: 0.3 } });

  // MYTHIC sits above Legendary (only def.rarity === 'mythic' cars, only from Exotic and Mythic cases);
  // UNIQUE is outside the ladder (can't be sold): never in cases, only given out (the Lil' Red Buggy, the Swanmobile)
  G.RARITY.push({ id: 'mythic', name: 'Mythic', color: '#ff2a2a', max: -Infinity }, { id: 'unique', name: 'Unique', color: '#ff5fc8', max: -Infinity });
  const byPrice = G.rarityOf;
  // collection numbers: every collectible car gets a fixed #1, #2... in the order it was added to the game
  let nums = null;
  G.collection = () => G.Vehicles.all(d => !d.traffic);
  G.carNum = def => { if (!nums) { nums = new Map(); G.collection().forEach((d, i) => nums.set(d.id, i + 1)); } return def ? nums.get(def.id) || 0 : 0; };
  G.completion = () => { const P = G.Save.data.player, all = G.collection(), have = new Set(P.owned.map(id => (G.Save.defOf(id) || {}).id)); const got = all.filter(d => have.has(d.id)).length; return { got, total: all.length, pct: Math.floor(got / all.length * 100) }; };
  G.rarityOf = def => def && def.rarity ? G.RARITY.find(r => r.id === def.rarity) : byPrice(def || {});
})();
