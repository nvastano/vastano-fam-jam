/* Plays the real game code to prove that every level can be finished without being hit,
   that every coin, pizza and heart can be reached, that targets can be hit, and that
   all three Gerald fights can be won.   Run: node doopa/tests/check-levels.js [level ids] */
const { chromium } = require('playwright'), path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html');

// Runs in the page: a time-ordered search over Doopa's possible moves.
function search(i) {
  const D = window.__doopa, S = D.search, F = 10, DT = 1 / 120, def = D.LEVELS[i];
  D.manual = true; D.quiet = true; D.loadLevel(i);
  const L = D.L, base = D.P, K = ['x', 'y', 'vx', 'vy', 'face', 'onGround', 'climbing', 'ride', 'cut', 'coyote', 'buf'], n = K.length;
  const A = [{ right: 1 }, { right: 1, j: 1 }, {}, { left: 1 }, { left: 1, j: 1 }, { j: 1 }, { up: 1 }, { down: 1 }];
  const goals = [...L.coins.map(c => ({ k: 'coin', c, rx: 35, ry: 43 })), ...L.pizzas.map(c => ({ k: 'pizza', c, rx: 38, ry: 46 })), ...L.hearts.map(c => ({ k: 'heart', c, rx: 26, ry: 36 })), ...L.ammo.map(c => ({ k: 'bucket', c: { x: c.x, y: c.y - 20 }, rx: 32, ry: 40 }))];
  let left = goals.length, flagNode = L.flag ? -1 : 0; const P = { ...base }; S.setP(P);
  const st = [K.map(k => P[k])], tm = [0], par = [-1], act = [-1], seen = new Set();
  for (let h = 0; h < st.length && (left > 0 || flagNode < 0) && st.length < 6e6; h++) {
    const s0 = st[h], t0 = tm[h]; st[h] = null;
    for (let a = 0; a < A.length; a++) {
      if (a >= 6 && !s0[6]) { const c = Math.floor((s0[0] + 13) / 40); let ok = 0; for (let r = 0; r < 14; r++) ok |= L.lad[r][c]; if (!ok) continue; }
      for (let q = 0; q < n; q++) P[K[q]] = s0[q]; let t = t0, dead = false, won = false; const m = A[a]; S.poseWorld(t / 120);
      for (let f = 0; f < F && !dead; f++) {
        L.t = t / 120; t++; // same clock as the game: whole steps
        S.stepPlayer({ right: m.right, left: m.left, up: m.up, down: m.down, jump: m.j && f === 0, jumpBtn: m.j && f === 0, jumpHeld: m.j || m.up }, DT);
        if (P.y > 620 || S.onSpikes()) dead = true;
        for (const e of L.walkers) if (S.overlap(P, e)) dead = true; for (const e of L.flyers) if (S.overlap(P, e)) dead = true;
        for (const e of L.shooters) { if (S.overlap(P, e)) dead = true; const z = S.shotOf(e); if (z && S.overlap(P, z)) dead = true; }
        if (!dead && L.flag && S.atFlag()) { won = true; break; }
      }
      if (dead) continue;
      if (won) { if (flagNode < 0) { flagNode = st.length; st.push(null); tm.push(t); par.push(h); act.push(a); } continue; }
      for (const g of goals) if (!g.ok && Math.abs(g.c.x - P.x - 13) < g.rx && Math.abs(g.c.y - P.y - 23) < g.ry) { g.ok = true; left--; }
      const key = [Math.round(P.x / 10), Math.round(P.y / 10), Math.round(P.vx / 100), Math.round(P.vy / 130), P.onGround ? 1 : 0, P.climbing ? 1 : 0, P.ride, L.movers.length + L.walkers.length + L.shooters.length ? Math.floor(t / 90) % 5 : 0].join();
      if (seen.has(key)) continue; seen.add(key); st.push(K.map(k => P[k])); tm.push(t); par.push(h); act.push(a);
    }
  }
  const pathA = []; if (L.flag && flagNode > 0) for (let q = flagNode; par[q] >= 0; q = par[q]) pathA.push(act[q]);
  return { id: def.id, states: tm.length, flag: flagNode >= 0, missed: goals.filter(g => !g.ok).map(g => `${g.k} at tile ${(g.c.x / 40).toFixed(1)},${(g.c.y / 40).toFixed(1)}`), path: pathA.reverse(), secs: L.flag && flagNode > 0 ? tm[flagNode] / 120 : 0 };
}
// Replays the found route through the full game loop, as if keys were pressed.
function replay([i, route]) {
  const D = window.__doopa, k = D.keys, M = [['ArrowRight'], ['ArrowRight', 'Space'], [], ['ArrowLeft'], ['ArrowLeft', 'Space'], ['Space'], ['ArrowUp'], ['ArrowDown']]; D.loadLevel(i);
  for (const a of route) { for (const c in k) k[c] = false; for (const c of M[a]) k[c] = true; if (M[a].includes('Space')) D.press('jump'); for (let f = 0; f < 10 && D.state === 'play'; f++) D.update(1 / 120); }
  for (const c in k) k[c] = false; return { state: D.state, hearts: D.hearts };
}
// Stands a few steps from each target and throws.
function targets(i) {
  const D = window.__doopa; D.loadLevel(i); return D.L.targets.map((t, n) => { let ok = false; for (const back of [3, 4, 5]) { D.loadLevel(i); const q = D.L.targets[n]; D.L.walkers = []; D.L.shooters = []; D.P.x = q.x - back * 40; D.P.y = q.y + q.h - 46; D.P.ammo = 5; D.press('throw'); for (let f = 0; f < 200; f++) D.update(1 / 120); if (q.hit && !q.pizza.hidden) ok = true; } return ok; });
}
// A simple player for each Gerald: only presses buttons, sees only what is on screen.
function fight([i, seed]) {
  let s = seed * 7919 + 1; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const D = window.__doopa, k = D.keys; D.loadLevel(i); let t = 0, wait = 0, low = 9;
  while (D.state === 'play' && t < 180) {
    const P = D.P, L = D.L, g = L.boss, c = P.x + 13, gx = g.x + 48; for (const q in k) k[q] = false;
    const danger = [...L.foes, ...L.waves].find(f => { const d = f.x + f.w / 2 - c, v = f.vx || f.dir * 300; return d * v < 0 && Math.abs(d) < 85 && f.y > 360; });
    if (danger && P.onGround) D.press('jump'); if (danger || P.vy < 0) k.Space = true;
    const rock = L.rocks.find(r => Math.abs(r.x + 17 - c) < 58);
    if (g.kind === 'king') {
      // jump so that Doopa comes down on his head; run from where he is about to land
      const d = gx - c, a = Math.abs(d), to = q => { k[q > 0 ? 'ArrowRight' : 'ArrowLeft'] = true; }; if (!P.onGround) k.Space = true;
      if (g.dead || g.state === 'hurt') { if (a < 260) to(-d); }
      else if (g.state === 'air' || g.state === 'crouch') { const land = g.state === 'air' ? gx + g.vx * Math.max(0, (g.vy < 0 ? -g.vy / 1800 + .5 : .4)) : gx, e = c - land; if (Math.abs(e) < 190) to(land > 700 ? -1 : land < 260 ? 1 : e || 1); }
      else if (!P.onGround) { if (a > 10) to(d); }
      else { const v = g.state === 'walk' ? 80 + (g.max - g.hp) * 20 : 0, best = 140 + v * .56; if (a > best - 45 && a < best + 8) { to(d); D.press('jump'); k.Space = true; } else to(a > best ? d : (c < 120 ? 1 : c > 840 ? -1 : -d)); }
    } else {
      const home = g.kind === 'goalie' ? 470 : 330; if (rock) k[rock.x + 17 > c ? 'ArrowLeft' : 'ArrowRight'] = true; else if (c < home - 25) k.ArrowRight = true; else if (c > home + 25) k.ArrowLeft = true; else if (P.face < 0) k.ArrowRight = true;
      wait -= 1 / 120; if (P.face > 0 && wait <= 0 && P.onGround && (g.kind === 'goalie' ? g.state === 'air' && g.vy < -380 : g.state === 'taunt')) { D.press('throw'); wait = .5; }
    }
    D.update(1 / 120); t += 1 / 120; low = Math.min(low, D.hearts);
  }
  for (const q in k) k[q] = false; return { state: D.state, secs: Math.round(t), low, hp: D.L.boss.hp };
}
(async () => {
  const b = await chromium.launch(), only = process.argv.slice(2), errs = []; let bad = 0;
  const open = async () => { const p = await b.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(URL); return p; };
  const p0 = await open(), list = (await p0.evaluate(() => __doopa.LEVELS.map((l, i) => ({ i, id: l.id, boss: l.boss })))).filter(l => !only.length || only.includes(l.id)), jobs = [...list];
  await Promise.all(Array.from({ length: Math.max(2, require('os').cpus().length) }).map(async () => { const p = await open(); for (let j; (j = jobs.shift());) {
    const r = await p.evaluate(search, j.i); let line = `${r.id.padEnd(10)} prizes ${r.missed.length ? 'MISSED ' + r.missed.join('; ') : 'all reachable'}`; if (r.missed.length) bad++;
    if (!j.boss) { if (!r.flag) { bad++; line += ' | FINISH NOT REACHED'; } else { const q = await p.evaluate(replay, [j.i, r.path]), ok = q.state === 'done' && q.hearts >= 3; if (!ok) bad++; line += ` | finish ${ok ? 'reached unhurt in ' + r.secs.toFixed(0) + 's' : 'REPLAY FAILED ' + JSON.stringify(q)}`; }
      const t = await p.evaluate(targets, j.i); if (t.length) { line += ` | targets ${t.every(Boolean) ? 'hit' : 'MISSED'}`; if (!t.every(Boolean)) bad++; } }
    else { const f = []; for (let s = 1; s <= 8; s++) f.push(await p.evaluate(fight, [j.i, s])); const w = f.filter(q => q.state === 'done'); if (w.length < 5) bad++; line += ` | bot won ${w.length}/8 fights, ${w.map(q => q.secs + 's').join(' ')}${w.length < 8 ? ' (lost with boss hp ' + f.filter(q => q.state !== 'done').map(q => q.hp + ' ' + q.state).join(', ') + ')' : ''}`; }
    console.log(line, `(${r.states} states)`); } }));
  await b.close(); if (errs.length) { bad++; console.log('page errors:', [...new Set(errs)]); } console.log(bad ? `\n${bad} PROBLEM(S)` : '\nAll good.'); process.exit(bad ? 1 : 0);
})();
