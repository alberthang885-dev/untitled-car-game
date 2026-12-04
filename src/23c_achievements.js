// ---------------------------------------------------------------------------
// ACHIEVEMENTS + MAP COMPLETION — ten one-off goals that each pay a cash
// bonus once (saved in data.ach / data.cnt), and map completion: reach wanted
// 10 in one run on a map to complete it. Completing every map unlocks the
// GODLIKE Lil' Red Buggy.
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
    { id: 'buggy', name: 'Toddler Supreme', desc: "Complete every map and unlock the Lil' Red Buggy", reward: 25000 },
  ];
  const D = () => G.Save.data;
  A.has = id => !!(D().ach && D().ach[id]);
  A.progress = a => a.cnt ? Math.min(a.goal, D().cnt[a.cnt] || 0) : a.id === 'collector' ? Math.min(a.goal, D().player.owned.length) : null;
  A.unlock = function (id) {
    const a = A.LIST.find(x => x.id === id); if (!a || A.has(id)) return false;
    D().ach[id] = Date.now(); G.Save.save();
    G.Economy.add(a.reward, 'ACHIEVEMENT', '#ffd166');
    A.pop(a);
    G.Audio && G.Audio.cash && G.Audio.cash();
    G.events.emit('achievement', a); return true;
  };
  A.pop = function (a) {
    let el = document.getElementById('achpop'); if (!el) { el = document.createElement('div'); el.id = 'achpop'; document.body.appendChild(el); }
    el.innerHTML = '<small>ACHIEVEMENT UNLOCKED</small><b>' + a.name + '</b><span>' + a.desc + ' &middot; +$' + a.reward.toLocaleString() + '</span>';
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(A._t); A._t = setTimeout(() => el.classList.remove('show'), 4500);
  };
  const live = () => G.Game && G.Game.state === 'play';
  // a map is complete once you hit wanted 10 on it; all maps done -> the buggy
  A.completeMap = function (id) {
    const d = D(); if (d.mapsDone[id]) return;
    d.mapsDone[id] = Date.now(); G.Save.save();
    G.HUD && G.HUD.big && G.HUD.big((G.MAPS[id] || {}).name.toUpperCase() + ' COMPLETE', '#ffd166');
    G.events.emit('mapComplete', { id });
    A.unlock('map_' + id);
    if (Object.keys(G.MAPS).every(m => d.mapsDone[m]) && !d.player.owned.includes('redbuggy')) {
      d.player.owned.push('redbuggy'); G.Save.save();
      setTimeout(() => { G.HUD && G.HUD.big && G.HUD.big("LIL' RED BUGGY UNLOCKED", '#ff2a2a'); A.unlock('buggy'); }, 3200);
    }
  };
  A.init = function () {
    const on = (n, f) => G.events.on(n, f);
    on('wrecked', e => {
      if (!live()) return;
      if (e.model === G.Player.dmg) A.unlock('wreck');
      else if (e.model && e.model.police) { const c = D().cnt; c.cops = (c.cops || 0) + 1; G.Save.save(); if (c.cops >= 10) A.unlock('cops10'); }
    });
    on('wanted', e => { if (!live() || (G.Tutorial && G.Tutorial.active)) return; if (e.level >= 5) A.unlock('wanted5'); if (e.level >= 10) A.completeMap(G.MAP); });
    on('land', e => { if (live() && e.self === G.Player.vc && e.airTime >= 5) A.unlock('air5'); });
    on('driftEnd', e => { if (live() && e.self === G.Player.vc && e.time >= 8 && !e.spun) A.unlock('drift8'); });
    setInterval(() => { if (D().player.owned.length >= 10) A.unlock('collector'); }, 3000);
  };
  return A;
})();
