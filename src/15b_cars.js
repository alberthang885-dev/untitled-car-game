// ---------------------------------------------------------------------------
// GENERATED CARS — 86 variants built from the 14 hand-made bodies (100 total):
// scaled proportions, different lights/rims/exhausts/scoops, shifted stats,
// price from performance and a unique two-word name. Also rarity tiers
// (used by cases) and the condition grades every owned car carries.
// ---------------------------------------------------------------------------
(() => {
  const V = G.Vehicles;
  const BASES = ['comet', 'cab', 'tinytim', 'wagon', 'brick', 'halfpipe', 'kestrel', 'rally', 'ironhide', 'brawler', 'sunburn', 'heron', 'aurora', 'vanta'];
  const ADJ = ['VELVET', 'NEON', 'RUSTY', 'TURBO', 'MIDNIGHT', 'COPPER', 'ELECTRIC', 'FERAL', 'LUCKY', 'SILENT', 'CRIMSON', 'ATOMIC', 'LAZY', 'FURIOUS', 'PASTEL', 'CHROME', 'COSMIC', 'WILD', 'GOLDEN', 'PHANTOM', 'SNEAKY', 'GRUMPY', 'POLAR', 'SAVAGE'];
  const NOUN = ['MONGOOSE', 'HAMMER', 'COMET', 'BADGER', 'VIPER', 'PIGEON', 'BISCUIT', 'TORPEDO', 'LYNX', 'KETTLE', 'RAVEN', 'BANSHEE', 'MOTH', 'RHINO', 'FERRET', 'GATOR', 'FALCON', 'WALRUS', 'HORNET', 'OTTER', 'GOOSE', 'MEATBALL', 'WASP', 'STALLION'];
  const MAKERS = ['VELTRA', 'METRO', 'POMME', 'DUNMORE', 'HAULMARK', 'IRONSIDE', 'HAYATE', 'CORSA', 'LUMEN', 'KUROGANE', 'MARINELLI', 'ARGENTO', 'ZEPHYR', 'ORBITA', 'NOVA', 'BRISK'];
  const QUIRKS = ['smells faintly of chips', 'previously owned by a magician', 'has never once passed an MOT', 'pulls slightly to the left out of spite', 'comes with a free air freshener', 'was built on a Friday afternoon',
    'is surprisingly good at parking', 'has a glovebox full of parking tickets', 'sounds angrier than it is', 'was a show car for exactly one weekend', 'has a horn that plays the wrong note', 'came second in a race nobody remembers'];
  const rng = new G.RNG(424242);
  const used = new Set(V.all(d => !d.traffic).map(d => d.name));
  const name = () => { for (;;) { const n = rng.pick(ADJ) + ' ' + rng.pick(NOUN); if (!used.has(n)) { used.add(n); return n; } } };
  for (let i = 0; i < 120; i++) { // v2.6: 34 more (was 86)
    const base = V.get(BASES[i % BASES.length]);
    const b = JSON.parse(JSON.stringify(base.body));
    const sL = rng.range(0.93, 1.08), sW = rng.range(0.96, 1.05), sH = rng.range(0.94, 1.06);
    b.L *= sL; b.WB *= sL; b.wheelZ *= sL; b.W *= sW; b.track *= sW;
    b.top = b.top.map(([t, y]) => [t, y * sH]); b.belt = b.belt.map(y => y * sH);
    b.wheelR *= rng.range(0.96, 1.06); b.flare = Math.max(0, (b.flare || 0) + rng.range(-0.02, 0.04));
    b.plan = b.plan.map(v => Math.max(0, v + rng.range(-0.03, 0.05)));
    const p = Object.assign({}, base.parts);
    const offroad = base.parts.rims === 'offroad' || base.parts.rims === 'rally';
    p.head = rng.pick(['slim', 'round', 'popup', 'bar', 'quad', 'square']);
    p.tail = rng.pick(['bar', 'twin', 'split', 'quadRound', 'square']);
    p.rims = offroad ? rng.pick(['offroad', 'rally', 'steel']) : rng.pick(['y5', 'multi', 'deep', 'mesh', 'aero', 'steel', 'steel']);
    if (!(base.stats && base.stats.ev)) p.exhaust = rng.pick(['quad', 'twinSide', 'center', 'single', 'single']);
    if (rng.chance(0.18) && !base.stats.ev) p.hoodScoop = true;
    if (rng.chance(0.22)) p.sideIntake = true;
    if (rng.chance(0.1)) p.roofScoop = true;
    if (rng.chance(0.07)) p.lightpod = true;
    if (rng.chance(0.12)) p.mudflaps = true;
    p.caliper = rng.pick(['#c02020', '#e8b020', '#2080e0', '#555555', '#36e6ff', '#e05010']);
    const st = Object.assign({}, base.stats);
    st.topSpeed *= rng.range(0.9, 1.1); st.accel *= rng.range(0.88, 1.12); st.grip *= rng.range(0.93, 1.07); st.turn *= rng.range(0.95, 1.05);
    st.drift = M.clamp(st.drift + rng.range(-0.15, 0.15), 0.3, 1); st.nitro *= rng.range(0.85, 1.2);
    st.mass = Math.round(st.mass * sL * sW * sH * rng.range(0.95, 1.05));
    if (!st.ev && rng.chance(0.15)) st.drive = rng.pick(['RWD', 'AWD', 'FWD']);
    const r = G.vehicleRatings({}, st);
    const score = r.speed * 0.35 + r.accel * 0.35 + r.handling * 0.2 + r.drift * 0.05 + r.nitro * 0.05;
    const price = Math.max(1500, Math.round((1500 + score * score * 70000) / 500) * 500);
    const maker = rng.pick(MAKERS);
    // ---- look-only variety: own RNG so names/prices/stats (main rng) never shift for saved cars
    const vr = new G.RNG(9000 + i * 7);
    const lum = h => { const c = parseInt(h.slice(1), 16); return (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255; };
    const accents = [['#151515', '#2a2e35', '#c8102e', '#1f4fd1', '#1f9e6a'], ['#f4f4f0', '#f2c230', '#ff5a1f', '#8bd12a', '#1fb6c9']];
    const belt = (b.belt[0] + b.belt[1]) / 2, gh = vr.range(0.9, 1.14);
    b.top = b.top.map(([t, y]) => [t, y > belt + 0.2 ? belt + (y - belt) * gh : y]); // taller / lower greenhouse
    b.clear = Math.max(0.1, b.clear * vr.range(0.85, 1.25)); b.flare = Math.min(0.12, b.flare + vr.range(0, 0.04));
    if (!(base.stats && base.stats.ev) && !base.parts.taxiSign && vr.chance(0.4)) { p.rally = true; p.mudflaps = false; p.lightpod = false; p.tire = p.tire || (vr.chance(0.5) ? 'mud' : p.tire); if (!offroad) p.rims = vr.pick(['rally', 'steel', 'mesh']); } // Art-of-Rally dress: lamp pods, door roundel, flaps
    else if (vr.chance(0.3)) { p.skirts = true; if (vr.chance(0.5)) p.canards = true; }
    if (!p.wing && !p.rally && vr.chance(0.22)) p.wing = vr.pick(['ducktail', 'ducktail', 'gt']);
    if (!p.rally && vr.chance(0.2)) p.splitter = true;
    V.add('g' + String(i).padStart(2, '0'), {
      name: name(), maker, cls: base.cls, price, gen: true,
      paint: rng.pick(G.PAINTS), accent: rng.pick(G.PAINTS),
      desc: `${maker}'s spin on the ${base.cls.toLowerCase()}. This one ${rng.pick(QUIRKS)}.`,
      body: b, parts: p, stats: st, sound: Object.assign({}, base.sound, { base: base.sound.base * rng.range(0.9, 1.12) }),
    });
    { const d = V.get('g' + String(i).padStart(2, '0')); d.accent = vr.pick(accents[lum(d.paint) > 0.5 ? 0 : 1]); } // accent always contrasts the paint
  }

  G.RARITY = [
    { id: 'common', name: 'Common', color: '#9fb2c6', max: 12000 }, // v2.6: Uncommon is gone; its cheaper half became Common, the rest Rare
    { id: 'rare', name: 'Rare', color: '#8c5cff', max: 30000 },
    { id: 'epic', name: 'Epic', color: '#ff4fd8', max: 50000 },
    { id: 'legendary', name: 'Legendary', color: '#ffb020', max: Infinity },
  ];
  G.rarityOf = def => G.RARITY.find(r => (def.price || 0) < r.max);
  // condition grades (from a 0..1 wear float, like skin floats)
  G.CONDITIONS = [
    { id: 'pristine', name: 'Pristine', max: 0.07, mult: 1.04, value: 1.3, wear: 0 },
    { id: 'excellent', name: 'Excellent', max: 0.15, mult: 1.02, value: 1.12, wear: 0.15 },
    { id: 'good', name: 'Good', max: 0.38, mult: 1.0, value: 1.0, wear: 0.32 },
    { id: 'worn', name: 'Worn', max: 0.45, mult: 0.95, value: 0.8, wear: 0.6 },
    { id: 'damaged', name: 'Damaged', max: 1.01, mult: 0.88, value: 0.6, wear: 0.92 },
  ];
  const PERFECT = { id: 'good', name: '', max: 1, mult: 1, value: 1, wear: 0 };
  G.conditionOf = () => PERFECT; // wear was removed: no condition grades, no worn-out looks
  G.conditionFromFloat = (f) => G.CONDITIONS.find(c => f < c.max);
})();
