// ---------------------------------------------------------------------------
// ACHIEVEMENTS + MAP COMPLETION — ten one-off goals that each pay a cash
// bonus once (saved in data.ach / data.cnt), and map completion: reach wanted
// 10 in one run on a map to complete it. Completing every map unlocks the
// (the Lil' Red Buggy is no longer a reward).
// ---------------------------------------------------------------------------
G.Achievements = (() => {
  const A = {};
  A.LIST = [
    { id: 'tutorial', name: 'Licensed Driver', desc: 'Finish the tutorial', reward: 1000 },
    { id: 'wreck', name: 'Totalled', desc: 'Get your car wrecked', reward: 500 },
    { id: 'wanted5', name: 'Most Wanted', desc: 'Reach wanted level 5', reward: 1500 },
    { id: 'cops10', name: 'Cop Crusher', desc: 'Wreck 10 police vehicles', reward: 2500, goal: 10, cnt: 'cops' },
    { id: 'air5', name: 'Frequent Flyer', desc: 'Stay airborne for 5 seconds in one jump', reward: 1500 },
    { id: 'drift8', name: 'Sideways Forever', desc: 'Hold one drift for 8 seconds', reward: 1500 },
    { id: 'collector', name: 'Car Collector', desc: 'Own 10 cars', reward: 3000, goal: 10 },
    { id: 'map_lakeside', name: 'Lakeside Legend', desc: 'Complete Lakeside (reach wanted 10)', reward: 5000 },
    { id: 'map_purple', name: 'Purple Reign', desc: 'Complete Zone: Purple (reach wanted 10)', reward: 10000 },
    // v2.6
    { id: 'map_moon', name: 'Moonwalker', desc: 'Complete M.O.O.N. (reach wanted 15)', reward: 15000 },
    { id: 'map_winter', name: 'Snow Day', desc: 'Complete Frostbite (reach wanted 10)', reward: 8000 },
    { id: 'map_midnight', name: 'Night Owl', desc: 'Complete Midnight (reach wanted 10)', reward: 8000 },
    { id: 'map_dust', name: 'Tumbleweed', desc: 'Complete Dust Bowl (reach wanted 10)', reward: 8000 },
    { id: 'map_thai', name: 'Bangkok Nights', desc: "Complete Nubthong's Sanctuary (reach wanted 15)", reward: 15000 },
    { id: 'wanted15', name: 'Public Enemy', desc: 'Reach wanted level 15', reward: 8000 },
    { id: 'wanted20', name: 'Untouchable', desc: 'Reach wanted level 20', reward: 20000 },
    { id: 'cops50', name: 'Police Problem', desc: 'Wreck 50 police vehicles', reward: 10000, goal: 50, cnt: 'cops' },
    { id: 'air10', name: 'Low Orbit', desc: 'Stay airborne for 10 seconds in one jump', reward: 5000 },
    { id: 'drift15', name: 'Drift King', desc: 'Hold one drift for 15 seconds', reward: 5000 },
    { id: 'flip3', name: 'Triple Threat', desc: 'Land a triple flip', reward: 4000 },
    { id: 'collector25', name: 'Showroom', desc: 'Own 25 cars', reward: 15000, goal: 25, own: true },
    { id: 'mythical', name: 'Mythical', desc: 'Own a Mythic car', reward: 10000 },
    { id: 'speed300', name: 'Ludicrous Speed', desc: 'Reach 300 km/h', reward: 10000, car: 'u_halo' },
    { id: 'millionaire', name: 'Millionaire', desc: 'Earn $1,000,000 in total', reward: 25000, goal: 1000000, earned: true, car: 'u_goldrush' },
    { id: 'collector50', name: 'Car Museum', desc: 'Own 50 cars', reward: 30000, goal: 50, own: true, car: 'u_museo' },
    { id: 'worldtour', name: 'World Tour', desc: 'Complete all four story maps', reward: 50000, car: 'u_globe' },
    { id: 'switchmaster', name: 'Game Over, Nubthong', desc: "Beat Nubthong at every game on his Switch", reward: 50000 },
  ];
  const D = () => G.Save.data;
  A.has = id => !!(D().ach && D().ach[id]);
  A.progress = a => a.cnt ? Math.min(a.goal, D().cnt[a.cnt] || 0) : (a.id === 'collector' || a.own) ? Math.min(a.goal, D().player.owned.length) : a.earned ? Math.min(a.goal, Math.round(D().stats.earned || 0)) : null;
  A.unlock = function (id) {
    const a = A.LIST.find(x => x.id === id); if (!a || A.has(id)) return false;
    D().ach[id] = Date.now(); G.Save.save();
    G.Economy.add(a.reward, 'ACHIEVEMENT', '#ffd166');
    if (a.car) { const P = D().player; if (!P.owned.includes(a.car)) { P.owned.push(a.car); G.Save.carConfig(a.car); } G.Save.save(); setTimeout(() => G.HUD && G.HUD.toast && G.HUD.toast('UNIQUE CAR: ' + G.Vehicles.get(a.car).name + ' is in your garage'), 1500); }
    A.pop(a);
    G.Audio && G.Audio.cash && G.Audio.cash();
    G.events.emit('achievement', a); return true;
  };
  A.pop = function (a) {
    let el = document.getElementById('achpop'); if (!el) { el = document.createElement('div'); el.id = 'achpop'; document.body.appendChild(el); }
    el.innerHTML = '<small>ACHIEVEMENT UNLOCKED</small><b>' + a.name + '</b><span>' + a.desc + ' &middot; +$' + a.reward.toLocaleString() + (a.car ? ' + ' + G.Vehicles.get(a.car).name : '') + '</span>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(A._t); A._t = setTimeout(() => el.classList.remove('show'), 4500);
  };
  const live = () => G.Game && G.Game.state === 'play';
  // a map is complete once you hit wanted 10 on it
  A.completeMap = function (id) {
    const d = D(); if (d.mapsDone[id]) return;
    d.mapsDone[id] = Date.now(); G.Save.save();
    G.HUD && G.HUD.big && G.HUD.big((G.MAPS[id] || {}).name.toUpperCase() + ' COMPLETE', '#ffd166');
    G.events.emit('mapComplete', { id });
    A.unlock('map_' + id);
  };
  A.init = function () {
    const on = (n, f) => G.events.on(n, f);
    on('wrecked', e => {
      if (!live()) return;
      if (e.model === G.Player.dmg) A.unlock('wreck');
      else if (e.model && e.model.police) { const c = D().cnt; c.cops = (c.cops || 0) + 1; G.Save.save(); if (c.cops >= 10) A.unlock('cops10'); if (c.cops >= 50) A.unlock('cops50'); }
    });
    on('wanted', e => { if (!live() || (G.Tutorial && G.Tutorial.active)) return; if (e.level >= 5) A.unlock('wanted5'); if (e.level >= 15) A.unlock('wanted15'); if (e.level >= 20) A.unlock('wanted20'); if (e.level >= ((G.MAPS[G.MAP] || {}).done || 10)) A.completeMap(G.MAP); if (e.level >= 15 && G.MAP === 'lakeside' && !D().reached15) { D().reached15 = true; G.Save.save(); if (!(D().unlocked || {}).thai) G.HUD && G.HUD.comic && G.HUD.comic('PLANE TICKET!', 'A RANDOM LOCATION AWAITS · MAP SELECT', '#ffd166', 4200, 'cop'); } });
    on('land', e => { if (!live() || e.self !== G.Player.vc) return; if (e.airTime >= 5) A.unlock('air5'); if (e.airTime >= 10 && G.MAP !== 'moon') A.unlock('air10'); if (e.grade !== 'crash' && e.flips >= TAU * 0.92 * 3) A.unlock('flip3'); });
    on('driftEnd', e => { if (live() && e.self === G.Player.vc && e.time >= 8 && !e.spun) A.unlock('drift8'); if (live() && e.self === G.Player.vc && e.time >= 15 && !e.spun) A.unlock('drift15'); });
    on('mapComplete', () => { const m = D().mapsDone; if (['lakeside', 'purple', 'moon', 'thai'].every(k => m[k])) A.unlock('worldtour'); });
    setInterval(() => {
      const P = D().player, n = P.owned.length;
      if (n >= 10) A.unlock('collector'); if (n >= 25) A.unlock('collector25'); if (n >= 50) A.unlock('collector50');
      if (P.owned.some(id => { const d = G.Save.defOf(id); return d && d.rarity === 'mythic'; })) A.unlock('mythical');
      if ((D().stats.earned || 0) >= 1000000) A.unlock('millionaire');
      const m = D().mapsDone; if (['lakeside', 'purple', 'moon', 'thai'].every(k => m[k])) A.unlock('worldtour');
    }, 3000);
    setInterval(() => { if (live() && G.Player.vc && G.Player.vc.speed * 3.6 >= 300) A.unlock('speed300'); }, 250);
  };
  return A;
})();
