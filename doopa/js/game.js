'use strict';
/* Doopa's Coin Quest: input, physics, enemies, bosses, screens. */
const cv = document.getElementById('c'), wrap = document.getElementById('wrap'), touchBox = document.getElementById('touch');
let ctx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let touchUI = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;

/* ------------------------------------------------------------------ state */
let state = 'title', stateT = 0, quiet = false, time = 0, level = 0, L = null, P = null, cam = 0, hearts = 3, banner = 0, sel = 0;
let particles = [], popups = [], shake = 0, flash = 0, stars = 0, newBest = false, buttons = [], excite = 0;
const MAXH = 5, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

let save = { best: {}, muted: false };
try { const s = JSON.parse(localStorage.getItem('doopa-save-v1')); if (s && s.best) save = s; } catch (e) {}
muted = !!save.muted;
function store() { try { localStorage.setItem('doopa-save-v1', JSON.stringify(save)); } catch (e) {} }
function toggleMute() { muted = !muted; save.muted = muted; store(); }

let quality = 1, slow = 0, seenFrames = 0; // lowers the resolution if a device can't keep up
function watchSpeed(ms) { if (state !== 'play' || ms > 250) return; seenFrames++; slow += ms; if (seenFrames < 100) return; if (slow / seenFrames > 25 && quality > .55 && cv.width > VW * .8) { quality *= .8; resize(); } seenFrames = slow = 0; }
function resize() {
  const s = Math.min(wrap.clientWidth / VW, wrap.clientHeight / VH) || .5, dpr = Math.min(devicePixelRatio || 1, 2) * quality;
  cv.style.width = VW * s + 'px'; cv.style.height = VH * s + 'px'; cv.width = Math.round(VW * s * dpr); cv.height = Math.round(VH * s * dpr);
  ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
  const r = clamp(cv.width / VW, .75, 2); if (Math.abs(r - RS) > .05) { RS = r; clearWorldCache(); }
}
addEventListener('resize', resize); resize();

/* ------------------------------------------------------------------ input */
const keys = {}, touch = {}; let jumpEdge = false, jumpBtnEdge = false, throwEdge = false;
const JUMPKEYS = ['Space', 'KeyZ', 'KeyX'], UPKEYS = ['ArrowUp', 'KeyW'], THROWKEYS = ['KeyF', 'KeyC', 'ShiftLeft', 'ShiftRight'];
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code)) e.preventDefault();
  audio();
  if (!e.repeat) {
    if (JUMPKEYS.includes(e.code)) jumpEdge = jumpBtnEdge = true;
    if (UPKEYS.includes(e.code)) jumpEdge = true;
    if (THROWKEYS.includes(e.code)) throwEdge = true;
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyP' || e.code === 'Escape') { if (state === 'map') setState('title'); else togglePause(); }
    if (state === 'map') { const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -5, ArrowDown: 5 }[e.code]; if (d) { sel = clamp(sel + d, 0, LEVELS.length - 1); sfx.tick(); } }
    if (e.code === 'Space' || e.code === 'Enter') advance();
  }
  keys[e.code] = true;
});
addEventListener('keyup', e => { keys[e.code] = false; });
const letGo = () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; if (state === 'play') togglePause(); };
addEventListener('blur', letGo); document.addEventListener('visibilitychange', () => { if (document.hidden) letGo(); });
function input() { const k = keys; return { left: k.ArrowLeft || k.KeyA || touch.left, right: k.ArrowRight || k.KeyD || touch.right, up: k.ArrowUp || k.KeyW || touch.up, down: k.ArrowDown || k.KeyS || touch.down,
  jumpHeld: k.Space || k.KeyZ || k.KeyX || k.ArrowUp || k.KeyW || touch.jump || touch.up, jump: jumpEdge, jumpBtn: jumpBtnEdge, throw: throwEdge }; }
document.querySelectorAll('.btn').forEach(b => { const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); audio(); touch[k] = true; b.classList.add('on'); if (k === 'jump') jumpEdge = jumpBtnEdge = true; if (k === 'up') jumpEdge = true; if (k === 'throw') throwEdge = true; });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { touch[k] = false; b.classList.remove('on'); }); });
document.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => { audio(); if (e.pointerType === 'touch') touchUI = true;
  const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * VW, y = (e.clientY - r.top) / r.height * VH;
  for (const b of buttons) if (x > b.x - 4 && x < b.x + b.w + 4 && y > b.y - 4 && y < b.y + b.h + 4) { b.act(); return; }
  if (state === 'title') advance(); });

/* ----------------------------------------------------------------- screens */
function setState(s) { state = s; stateT = 0; syncTouch(); if (s === 'title' || s === 'map') playSong('sunny'); }
function syncTouch() { touchBox.style.display = touchUI && state === 'play' ? 'block' : 'none'; const t = document.getElementById('bthrow'); t.style.display = L && L.hasAmmo ? 'block' : 'none'; t.textContent = L && L.sport === 'hockey' ? 'SHOOT' : 'THROW'; }
function newPlayer() { const s = L.start, x = s.x * T + 7, y = (s.y + 1) * T - 46;
  return { x, y, w: 26, h: 46, vx: 0, vy: 0, face: 1, onGround: true, climbing: false, ride: -1, cut: true, coyote: 0, buf: 0, inv: 0, run: 0, climbPh: 0, spawn: { x, y }, blink: 2, sq: 0, got: 0, pz: 0, ammo: 0, ammoKind: L.sport === 'hockey' ? 'puck' : 'ball', throwT: 0, cool: 0 }; }
function loadLevel(i) { level = sel = i; L = build(LEVELS[i]); poseWorld(0); P = newPlayer(); hearts = 3; cam = 0; particles = []; popups = []; excite = 0; banner = L.isBoss ? 3.6 : 2.6; getBG(L.th.bg, L.th); setState('play'); jumpEdge = jumpBtnEdge = throwEdge = false; playSong(L.isBoss ? 'boss' : L.th.song); }
function advance() {
  if (stateT < .45) return;
  if (state === 'title') openMap();
  else if (state === 'map') loadLevel(sel);
  else if (state === 'done') { if (level + 1 < LEVELS.length) loadLevel(level + 1); else { setState('win'); sfx.win(); confetti(); } }
  else if (state === 'over') loadLevel(level);
  else if (state === 'win') setState('title');
  else if (state === 'paused') togglePause();
}
function openMap() { L = null; particles = []; const i = LEVELS.findIndex(l => !save.best[l.id]); sel = i < 0 ? sel : i; setState('map'); }
function togglePause() { if (state === 'play') setState('paused'); else if (state === 'paused') { setState('play'); jumpEdge = jumpBtnEdge = throwEdge = false; } }
function finishLevel(x, y) {
  stars = P.got === L.coinTotal ? 3 : P.got >= L.coinTotal * .6 ? 2 : 1;
  const o = save.best[L.id] || { c: 0, p: 0, s: 0 }; newBest = !!save.best[L.id] && (P.got > o.c || P.pz > o.p);
  save.best[L.id] = { c: Math.max(o.c, P.got), p: Math.max(o.p, P.pz), s: Math.max(o.s, stars) }; store();
  setState('done'); excite = 6; if (L.sport === 'hockey') sfx.horn(); if (L.sport === 'baseball') { sfx.bat(); sfx.crowd(); } sfx.win(); burst(x, y, 50, ['#ffd24a', '#ff7aa8', '#7fdcff', '#9cf06a'], 320, 1.3, 6); if (L.isBoss) confetti();
}

/* ----------------------------------------------------------------- effects */
function burst(x, y, n, colors, spd = 160, life = .6, size = 4, shape) { if (quiet) return; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), s = rnd(.3, 1) * spd; particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: rnd(.5, 1) * life, max: life, c: colors[i % colors.length], s: rnd(size * .6, size), g: 500, shape: shape || (i % 3 ? 0 : 1), rot: rnd(0, 6) }); } }
function dust(x, y, n) { if (quiet) return; for (let i = 0; i < n; i++) particles.push({ x: x + rnd(-8, 8), y: y - 3, vx: rnd(-60, 60), vy: rnd(-40, -8), life: rnd(.25, .5), max: .5, c: L.ice ? '#ffffff' : L.th.cap[0], s: rnd(3, 6), g: -20, shape: 2, rot: 0 }); }
function confetti() { if (quiet) return; for (let i = 0; i < 150; i++) particles.push({ x: rnd(0, VW), y: rnd(-340, -10), vx: rnd(-40, 40), vy: rnd(70, 200), life: 7, max: 7, c: ['#f5b800', '#ff5c8a', '#4fc3ff', '#7be04a', '#b07bff', '#ff9a3d'][i % 6], s: rnd(5, 9), g: 0, screen: true, rot: rnd(0, 6), shape: 3 }); }
function pop(str, x, y, col = '#fff', size = 24) { if (!quiet) popups.push({ str, x, y, col, size, t: 0 }); }
function jolt(n) { if (!calm && !quiet) shake = Math.max(shake, n); }
function updateParticles(dt) { for (const p of particles) { p.life -= dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 6; } particles = particles.filter(p => p.life > 0); for (const p of popups) p.t += dt; popups = popups.filter(p => p.t < 1.3); shake = Math.max(0, shake - dt * 22); flash = Math.max(0, flash - dt * 3); excite = Math.max(0, excite - dt); }

/* ----------------------------------------------------------------- physics */
const SPEED = 250, GRAV = 2000, JUMP = 720, CLIMB = 170, SPRING = 1050;
const tileAt = (c, r) => r < 0 || r >= ROWS ? 0 : c < 0 || c >= L.w ? 1 : L.tiles[r][c], solidAt = (c, r) => { const t = tileAt(c, r); return t === 1 || t === 2; };
const ladAt = (x, y) => { const c = Math.floor(x / T), r = Math.floor(y / T); return r >= 0 && r < ROWS && c >= 0 && c < L.w && L.lad[r][c] === 1; };

function poseWorld(t) { // everything that patrols is a pure function of level time
  L.t = t;
  for (const e of L.walkers) if (!e.dead) { const d = (e.off + e.v * t) % (2 * e.len), f = d < e.len; e.x = e.x1 + (f ? d : 2 * e.len - d); e.dir = f ? 1 : -1; }
  for (const e of L.flyers) if (!e.dead) { const a = e.ph + 1.6 * t; e.x = e.cx + Math.sin(a) * e.range; e.y = e.by + Math.sin(2 * a) * e.amp; e.dir = Math.cos(a) >= 0 ? 1 : -1; }
  for (const m of L.movers) { const a = TAU * t / m.period + m.p, k = .5 - .5 * Math.cos(a); m.x = m.bx + m.dx * k; m.y = m.by + m.dy * k; m.vx = m.dx * .5 * Math.sin(a) * TAU / m.period; m.vy = m.dy * .5 * Math.sin(a) * TAU / m.period; }
}
function shotOf(s) { if (s.dead) return null; const a = (L.t + s.p) % s.period, d = a * s.v; if (d > s.reach - 10) return null; const h = s.kind === 'puck' ? 14 : 20, w = s.kind === 'puck' ? 26 : 20; return { x: s.x - 8 - d, y: s.y + s.h - h, w, h, d, fade: Math.min(1, (s.reach - 10 - d) / 40), kind: s.kind }; }

function moveX(dx) { P.x += dx;
  const r0 = Math.floor(P.y / T), r1 = Math.floor((P.y + P.h - .01) / T), c0 = Math.floor(P.x / T), c1 = Math.floor((P.x + P.w - .01) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidAt(c, r)) { if (dx > 0) P.x = c * T - P.w; else if (dx < 0) P.x = (c + 1) * T; P.vx = 0; return; }
  if (P.x + P.w > L.maxX) { P.x = L.maxX - P.w; P.vx = Math.min(0, P.vx); } }
function moveY(dy, rise = 0) {
  const pb = P.y + P.h; let hit = false; P.onGround = false; P.ride = -1; P.y += dy;
  const c0 = Math.floor(P.x / T), c1 = Math.floor((P.x + P.w - .01) / T), r0 = Math.floor(P.y / T), r1 = Math.floor((P.y + P.h - .01) / T);
  outer: for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (solidAt(c, r)) { if (dy > 0) { P.y = r * T - P.h; P.onGround = hit = true; } else if (dy < 0) P.y = (r + 1) * T; P.vy = 0; break outer; }
  if (dy >= 0 && !P.climbing && !hit) {
    const r = Math.floor((P.y + P.h) / T);
    for (let c = c0; c <= c1; c++) if (tileAt(c, r) === 3 && pb <= r * T + .5 && P.y + P.h >= r * T) { P.y = r * T - P.h; P.vy = 0; P.onGround = hit = true; break; }
    if (!hit) L.movers.forEach((m, i) => { if (!hit && P.x + P.w > m.x + 2 && P.x < m.x + m.w - 2 && pb <= m.y + 5 + Math.abs(m.vy) * .02 && P.y + P.h >= m.y) { P.y = m.y - P.h; P.vy = 0; P.onGround = hit = true; P.ride = i; } });
  }
  return hit;
}
function stepPlayer(I, dt) { // moves Doopa; no enemies, prizes or scoring here
  const mv = P.ride >= 0 && P.onGround ? L.movers[P.ride] : null, mx = mv && mv.x, my = mv && mv.y;
  poseWorld(L.t + dt);
  if (mv) { const vx = P.vx; moveX(mv.x - mx); P.vx = vx; P.y += mv.y - my; }
  const cx = P.x + P.w / 2, cy = P.y + P.h / 2, dir = (I.right ? 1 : 0) - (I.left ? 1 : 0); let jump = I.jump;
  if (!P.climbing) { if (I.up && ladAt(cx, cy)) { P.climbing = true; jump = false; } else if (I.down && P.onGround && ladAt(cx, P.y + P.h + 4)) { P.climbing = true; P.y += 10; } if (P.climbing) { P.vx = P.vy = 0; P.ride = -1; } }
  if (P.climbing) {
    P.x += (Math.floor(cx / T) * T + T / 2 - P.w / 2 - P.x) * Math.min(1, dt * 22);
    const dy = ((I.down ? 1 : 0) - (I.up ? 1 : 0)) * CLIMB * dt; P.climbPh += Math.abs(dy) * .2;
    if (dy && moveY(dy) && dy > 0) P.climbing = false;
    const nx = P.x + P.w / 2, ncy = P.y + P.h / 2;
    if (P.climbing && !ladAt(nx, ncy) && !ladAt(nx, P.y + P.h - 8)) { P.climbing = false; if (dy < 0) { P.y = (Math.floor(ncy / T) + 1) * T - P.h; P.vy = 0; P.onGround = true; } }
    if (P.climbing && I.jumpBtn) { P.climbing = false; P.vy = -560; P.cut = true; P.vx = (dir || P.face) * 230; P.face = dir || P.face; sfx.jump(); }
    else if (P.climbing && dir && !I.up && !I.down) { P.climbing = false; P.vx = dir * 160; P.face = dir; }
    return;
  }
  const target = dir * SPEED, ice = L.ice && P.onGround && P.ride < 0; if (dir) P.face = dir;
  const acc = (!P.onGround ? 1600 : ice ? (dir ? 950 : 620) : 2600) * dt;
  if (P.vx < target) P.vx = Math.min(target, P.vx + acc); else if (P.vx > target) P.vx = Math.max(target, P.vx - acc);
  if (!dir && P.onGround && !ice) P.vx *= Math.pow(.8, dt * 60);
  P.coyote = P.onGround ? .1 : P.coyote - dt; P.buf = jump ? .12 : P.buf - dt;
  if (P.buf > 0 && P.coyote > 0) { P.vy = -JUMP; P.cut = true; P.buf = P.coyote = 0; P.onGround = false; P.ride = -1; P.sq = -.16; sfx.jump(); dust(P.x + 13, P.y + P.h, 5); }
  P.vy = Math.min(900, P.vy + GRAV * dt * (P.vy < 0 && P.cut && !I.jumpHeld ? 2.4 : 1));
  const air = !P.onGround, pv = P.vy; moveX(P.vx * dt); moveY(P.vy * dt);
  if (air && P.onGround && pv > 300) { P.sq = Math.min(.24, pv / 3600); dust(P.x + 13, P.y + P.h, 6); }
  for (const s of L.springs) if (P.vy >= 0 && P.x + P.w > s.x + 6 && P.x < s.x + s.w - 6 && P.y + P.h >= s.y - 20 && P.y + P.h <= s.y + 4) { P.vy = -SPRING; P.cut = false; P.onGround = false; P.coyote = 0; P.y = s.y - 20 - P.h; s.squash = .3; P.sq = -.22; sfx.spring(); dust(s.x + 22, s.y - 18, 8); }
  P.run += Math.abs(P.vx) * dt / 20;
}
function onSpikes() { const c0 = Math.floor((P.x + 4) / T), c1 = Math.floor((P.x + P.w - 4) / T), r = Math.floor((P.y + P.h - 6) / T); for (let c = c0; c <= c1; c++) if (r >= 0 && r < ROWS && c >= 0 && c < L.w && L.spk[r][c] && P.y + P.h > r * T + 18) return (c + .5) * T; return 0; }
const near = (z, rx, ry) => Math.abs(z.x - P.x - P.w / 2) < rx && Math.abs(z.y - P.y - P.h / 2) < ry;
const atFlag = () => { const f = L.flag, cx = P.x + P.w / 2; return f && cx > f.x - 8 && cx < f.x + 48 && P.y + P.h > f.y - 130 && P.y < f.y; };

function hurt(kind, fromX) {
  if (P.inv > 0 && kind !== 'fall') return; hearts--; sfx.hurt(); P.inv = 1.8; P.climbing = false; jolt(7); flash = .6; burst(P.x + 13, P.y + 23, 14, ['#ff5c5c', '#ffb0b0', '#ffffff'], 220, .5);
  if (hearts <= 0) { setState('over'); sfx.lose(); return; }
  if (kind === 'fall') { if (L.th.pit) sfx.splash(); P.x = P.spawn.x; P.y = P.spawn.y; P.vx = P.vy = 0; P.ride = -1; cam = clamp(P.x - VW * .4, 0, L.w * T - VW); } else { P.vy = -480; P.cut = false; P.vx = (P.x + 13 < fromX ? -1 : 1) * 220; P.onGround = false; P.ride = -1; }
}
function bonk(e, v = -560) { e.dead = .5; P.vy = v; P.cut = false; P.onGround = false; sfx.stomp(); burst(e.x + e.w / 2, e.y + e.h / 2, 12, ['#ffffff', '#c8a0ff', '#ffe066'], 180, .5); pop('BOP!', e.x + e.w / 2, e.y - 8, '#fff3a0'); }
const stomping = (e, m = 26) => P.vy > 80 && P.y + P.h - e.y < m && !P.climbing;

/* ------------------------------------------------------------ pucks & balls */
function throwOne() {
  const free = L.bossKind === 'goalie' || L.bossKind === 'slugger'; if (P.cool > 0 || P.climbing || !L.hasAmmo) return; if (!free && P.ammo <= 0) { pop('Empty! Find a bucket', P.x + 13, P.y - 24, '#ffd0d0', 18); P.cool = .4; return; }
  if (!free) P.ammo--; P.cool = free ? .45 : .3; P.throwT = .28; const k = P.ammoKind, puck = k === 'puck'; puck ? sfx.puck() : sfx.toss();
  L.shots.push({ kind: k, w: puck ? 24 : 18, h: puck ? 12 : 18, x: P.x + 13 + P.face * 14 - (puck ? 12 : 9), y: puck ? P.y + P.h - 14 : P.y + 4, vx: P.face * (puck ? 600 : 520) + P.vx * .2, vy: puck ? 0 : -230, life: puck ? 2 : 2.4, rot: 0 });
}
function updateShots(dt) {
  for (const s of L.shots) {
    s.life -= dt; s.rot += s.vx * dt * .05; s.x += s.vx * dt; const row = Math.floor((s.y + s.h / 2) / T), lead = s.vx > 0 ? s.x + s.w : s.x;
    if (solidAt(Math.floor(lead / T), row)) { s.x -= s.vx * dt; s.vx *= -.55; burst(lead, s.y, 4, ['#ffffff'], 90, .25, 3); }
    s.vy += (s.kind === 'puck' ? 1800 : 900) * dt; const pb = s.y + s.h; s.y += s.vy * dt; const r = Math.floor((s.y + s.h) / T), c = Math.floor((s.x + s.w / 2) / T);
    if (s.vy > 0 && (solidAt(c, r) || tileAt(c, r) === 3) && pb <= r * T + 6) { s.y = r * T - s.h; s.vy = s.kind === 'puck' || s.vy < 90 ? 0 : -s.vy * .6; if (s.kind === 'puck') s.vx *= Math.pow(.9, dt); }
    if (s.y > VH + 40) s.life = 0;
    const kill = e => { if (e.dead || !overlap(s, e)) return; e.dead = .5; s.life = 0; sfx.stomp(); burst(e.x + e.w / 2, e.y + e.h / 2, 14, ['#ffffff', '#ffe066', '#ffb347'], 200, .5); pop(s.kind === 'puck' ? 'SMACK!' : 'STRIKE!', e.x + e.w / 2, e.y - 10, '#ffe27a'); };
    L.walkers.forEach(kill); L.flyers.forEach(kill); L.shooters.forEach(kill);
    for (const t of L.targets) if (!t.hit && s.life > 0 && overlap(s, t)) { t.hit = 3; s.life = 0; t.pizza.hidden = false; excite = 4; jolt(4); L.sport === 'hockey' ? sfx.horn() : sfx.strike(); pop(L.sport === 'hockey' ? 'GOAL!' : 'BULLSEYE!', t.x + 24, t.y - 26, '#ffe27a', 36); burst(t.x + 24, t.y + 20, 30, ['#ffd24a', '#ffffff', '#ff6b5e'], 280, .9, 5); }
    if (L.boss && s.life > 0) bossShot(L.boss, s);
  }
  L.shots = L.shots.filter(s => s.life > 0);
  for (const f of L.foes) { f.life -= dt; f.x += f.vx * dt; f.vy += f.g * dt; f.y += f.vy * dt; f.rot = (f.rot || 0) + f.vx * dt * .05; if (f.y + f.h > GROUND_Y) { f.y = GROUND_Y - f.h; f.vy = f.kind === 'ball' && f.vy > 120 ? -f.vy * .5 : 0; } if (overlap(P, f)) { f.life = 0; hurt('hit', f.x + f.w / 2); } }
  L.foes = L.foes.filter(f => f.life > 0 && f.x > -40);
}

/* ------------------------------------------------------------------ Gerald */
const BGV = 1800, GROUND_Y = 11 * T, NET_X = 20.7 * T;
function damage(g, str) { g.hp--; g.inv = 1.4; jolt(9); excite = 4; pop(str, g.x + g.w / 2, g.y - 40, '#ffe27a', 40); burst(g.x + g.w / 2, g.y + 20, 22, ['#ffffff', '#c8a0ff', '#ffe066'], 280, .7, 6);
  if (g.hp <= 0) { g.dead = .001; g.state = 'dead'; L.rocks = []; L.waves = []; L.foes = []; } else { g.state = 'hurt'; g.timer = 1.1; } }
function bossShot(g, s) {
  if (g.dead) return; const body = { x: g.x + 8, y: g.y + 6, w: g.w - 16, h: g.h - 6 };
  if (g.kind === 'goalie') { if (s.x + s.w > NET_X + 14 && s.y > GROUND_Y - 100) { s.life = 0; if (g.inv <= 0) { sfx.horn(); L.goalT = 2.5; damage(g, 'GOAL!'); if (!g.dead && g.y + g.h < GROUND_Y - 1) { g.state = 'air'; g.scored = true; } } }
    else if (s.vx > 0 && overlap(s, body)) { s.vx = -s.vx * .45; s.x = body.x - s.w - 1; s.life = Math.min(s.life, .5); sfx.block(); pop('BLOCKED!', g.x + 40, g.y - 20, '#d7c4ff', 22); } }
  else if (g.kind === 'slugger') { if (s.vx > 0 && overlap(s, body)) { if (g.state === 'taunt') { s.life = 0; sfx.strike(); damage(g, 'STRIKE ' + (g.max - g.hp + 1) + '!'); g.fly = 4; } else { s.life = 0; if (g.state !== 'hurt') { g.swingT = .3; sfx.bat(); pop('CRACK!', g.x + 20, g.y - 16, '#ffffff', 24); L.foes.push({ kind: 'ball', x: g.x - 20, y: g.y + 30, w: 20, h: 20, vx: -330, vy: -260, g: 800, life: 4 }); } } } }
  else if (g.inv <= 0 && overlap(s, body)) { s.life = 0; sfx.stomp(); damage(g, s.kind === 'puck' ? 'SLAP SHOT!' : 'FASTBALL!'); if (!g.dead && g.y + g.h < GROUND_Y - 1) { g.state = 'air'; } }
}
function dropAt(x, kind, warn) { L.rocks.push({ x: clamp(x, T, Math.min(L.w * T - T, L.maxX) - 34), y: -40, w: 34, h: 34, warn, vy: 0, kind }); }
function updateBoss(dt) {
  for (const r of L.rocks) { if (r.warn > 0) { r.warn -= dt; continue; } r.vy += 1500 * dt; r.y += r.vy * dt; const hit = overlap(P, r); if (hit || r.y + r.h >= GROUND_Y) { r.gone = true; burst(r.x + 17, Math.min(r.y + 17, GROUND_Y), 10, r.kind === 'rock' ? ['#9a9aa8', '#cfcfda'] : ['#ffffff', '#d7dfea'], 180, .5, 5); if (hit) hurt('hit', r.x + 17); } }
  L.rocks = L.rocks.filter(r => !r.gone);
  for (const w of L.waves) { w.x += w.dir * 300 * dt; w.life -= dt; if (overlap(P, w)) { w.life = 0; hurt('hit', w.x + 15); } } L.waves = L.waves.filter(w => w.life > 0 && w.x > -40 && w.x < L.w * T + 10);
  L.goalT = Math.max(0, (L.goalT || 0) - dt);
  const g = L.boss; if (!g) return; const pcx = P.x + 13, gcx = g.x + g.w / 2, lost = g.max - g.hp; g.inv = Math.max(0, g.inv - dt); g.swingT = Math.max(0, (g.swingT || 0) - dt); g.t += dt; g.timer -= dt;
  if (g.dead > 0) { g.dead += dt; g.y = Math.min(GROUND_Y - g.h, g.y + 500 * dt); if (Math.random() < .5) burst(g.x + rnd(0, g.w), g.y + rnd(0, g.h), 3, ['#ffe066', '#ff7aa8', '#ffffff', '#b07bff'], 240, .8, 6); if (g.dead > 2.3 && !g.done) { g.done = true; finishLevel(gcx, g.y); } return; }
  const land = () => { g.y = GROUND_Y - g.h; g.vy = 0; sfx.thud(); jolt(8); burst(gcx, GROUND_Y, 16, L.ice ? ['#ffffff', '#cdefff'] : ['#e8dcc0', '#ffffff'], 200, .5, 5); };
  if (g.kind === 'king') {
    const lo = T, hi = L.w * T - T - g.w;
    if (g.state === 'guard') { g.state = 'walk'; }
    if (g.state === 'walk') { g.face = pcx > gcx ? 1 : -1; g.x = clamp(g.x + g.face * (80 + lost * 20) * dt, lo, hi);
      if (g.hp <= 3) { g.rockT -= dt; if (g.rockT <= 0) { g.rockT = rnd(1.7, 2.7); dropAt(pcx + rnd(-70, 70), ['rock', 'puck', 'ball'][g.n++ % 3], .9); } }
      if (g.timer <= 0) { g.state = 'crouch'; g.timer = .55; tone(150, .4, 'sawtooth', .05, 60); } }
    else if (g.state === 'crouch') { if (g.timer <= 0) { g.state = 'air'; g.vy = -900; g.vx = clamp(pcx - gcx, -380, 380); g.face = g.vx >= 0 ? 1 : -1; } }
    else if (g.state === 'air') { g.vy += BGV * dt; g.x = clamp(g.x + g.vx * dt, lo, hi); g.y += g.vy * dt; if (g.y >= GROUND_Y - g.h) { land(); g.state = 'stun'; g.timer = 1.1; for (const d of [-1, 1]) L.waves.push({ x: gcx - 15 + d * 25, y: GROUND_Y - 26, w: 30, h: 26, dir: d, life: 2 }); } }
    else if (g.timer <= 0) { g.state = 'walk'; g.timer = Math.max(1, rnd(1.8, 2.8) - lost * .2); }
    if (overlap(P, { x: g.x + 10, y: g.y + 8, w: g.w - 20, h: g.h - 8 })) { if (stomping(g, 38)) { P.vy = -700; P.cut = false; P.onGround = false; if (g.inv <= 0) { sfx.stomp(); damage(g, 'BONK!'); if (!g.dead && g.y + g.h < GROUND_Y - 1) g.state = 'air'; } } else if (g.inv <= 0 && g.state !== 'stun' && g.state !== 'hurt') hurt('hit', gcx); }
    return;
  }
  g.face = -1;
  if (g.kind === 'goalie') {
    if (g.state === 'guard') { g.x = 17.2 * T + (Math.sin(g.t * (1.6 + lost * .3)) * .5 + .5) * 1.6 * T; if (g.timer <= 0) { g.n++; g.state = g.n % 2 ? 'windup' : 'crouch'; g.timer = .5; if (g.state === 'crouch') tone(150, .4, 'sawtooth', .05, 60); } }
    else if (g.state === 'windup') { if (g.timer <= 0) { g.swingT = .3; sfx.puck(); L.foes.push({ kind: 'puck', x: g.x - 26, y: GROUND_Y - 14, w: 26, h: 14, vx: -320 - lost * 20, vy: 0, g: 0, life: 4 }); g.state = 'guard'; g.timer = 1.1; } }
    else if (g.state === 'crouch') { if (g.timer <= 0) { g.state = 'air'; g.vy = -760; g.scored = false; pop('SHOOT NOW!', g.x + 48, g.y - 120, '#9cf06a', 26); } }
    else if (g.state === 'air') { g.vy += 1300 * dt; g.y += g.vy * dt; if (g.y >= GROUND_Y - g.h) { land(); g.state = g.scored ? 'hurt' : 'guard'; g.timer = 1.2; if (g.hp <= 2) for (let i = 0; i < 2; i++) dropAt(pcx - 60 + i * 150, 'puck', .9 + i * .3); } }
    else if (g.timer <= 0) { g.y = GROUND_Y - g.h; g.state = 'guard'; g.timer = 1.1; }
  } else {
    if (g.state === 'guard') { g.x = 18 * T + Math.sin(g.t * 1.4) * 14; if (g.timer <= 0) { g.n++; if (g.n % 3 === 0) { g.state = 'taunt'; g.timer = 2.2 - lost * .2; pop('THROW NOW!', g.x + 48, g.y - 40, '#9cf06a', 26); } else { g.state = 'windup'; g.timer = .5; } } }
    else if (g.state === 'windup') { if (g.timer <= 0) { g.swingT = .3; sfx.bat(); L.foes.push({ kind: 'ball', x: g.x - 24, y: GROUND_Y - 22, w: 20, h: 20, vx: -300 - lost * 25, vy: 0, g: 900, life: 4 }); g.state = 'guard'; g.timer = 1.25; } }
    else if (g.state === 'taunt') { if (g.timer <= 0) { g.state = 'guard'; g.timer = .8; } }
    else if (g.timer <= 0) { g.state = 'guard'; g.timer = 1.6; if (g.fly) { for (let i = 0; i < g.fly; i++) dropAt(pcx - 190 + i * 130, 'ball', .9 + i * .35); g.fly = 0; pop('FLY BALLS!', 380, 200, '#fff', 30); } }
  }
}

/* ------------------------------------------------------------------ update */
function update(dt) {
  time += dt; stateT += dt; banner = Math.max(0, banner - dt); if (state !== 'play') { jumpEdge = jumpBtnEdge = throwEdge = false; updateParticles(dt); return; }
  const I = input(); jumpEdge = jumpBtnEdge = throwEdge = false;
  P.inv = Math.max(0, P.inv - dt); P.blink -= dt; if (P.blink < -.12) P.blink = rnd(1.8, 4); P.sq *= Math.pow(.86, dt * 60); P.throwT = Math.max(0, P.throwT - dt); P.cool -= dt;
  stepPlayer(I, dt); if (I.throw) throwOne();
  if (P.y > ROWS * T + 60) hurt('fall'); const sx = onSpikes(); if (sx) hurt('hit', sx); if (state !== 'play') return;
  for (const c of L.coins) if (!c.got && near(c, 35, 43)) { c.got = true; P.got++; sfx.coin(); burst(c.x, c.y, 8, ['#ffe066', '#fff6b0', '#f5b800'], 120, .45, 4); if (P.got === L.coinTotal) pop('ALL COINS!', c.x, c.y - 30, '#ffe066', 32); }
  for (const z of L.pizzas) if (!z.got && !z.hidden && near(z, 38, 46)) { z.got = true; P.pz++; hearts = Math.min(MAXH, hearts + 1); sfx.pizza(); jolt(3); pop('CHEESE PIZZA!', z.x, z.y - 30, '#ffd23d', 30); burst(z.x, z.y, 26, ['#ffd23d', '#fff1a8', '#ffb347', '#ffffff'], 270, .9, 6); }
  for (const h of L.hearts) if (!h.got && near(h, 26, 36)) { h.got = true; hearts = Math.min(MAXH, hearts + 1); sfx.heart(); pop('+1', h.x, h.y - 20, '#ff9ab4'); burst(h.x, h.y, 10, ['#ff6b8a', '#ffc0cf'], 120, .5); }
  for (const a of L.ammo) { if (a.got) { a.got -= dt; if (a.got <= 0) a.got = 0; } else if (P.ammo < 9 && near({ x: a.x, y: a.y - 20 }, 32, 40)) { if (!L.sport) P.ammoKind = a.x < L.w * T / 2 ? 'puck' : 'ball'; P.ammo = L.sport ? Math.min(9, P.ammo + 5) : 3; a.got = L.sport ? 7 : 10; sfx.ammo(); pop(P.ammoKind === 'puck' ? 'PUCKS!' : 'BASEBALLS!', a.x, a.y - 54, '#ffffff', 26); } }
  for (const k of L.checks) if (!k.on && Math.abs(k.x + T / 2 - P.x - 13) < 30 && P.y + P.h > k.y - 90) { k.on = true; P.spawn = { x: k.x + 7, y: k.y - 46 }; sfx.check(); burst(k.x + 20, k.y - 60, 14, ['#ffd24a', '#ffffff'], 150, .6); pop(L.sport === 'baseball' ? ['1ST BASE!', '2ND BASE!', '3RD BASE!'][Math.min(2, k.n)] : 'CHECKPOINT!', k.x + 20, k.y - 84, '#fff3a0'); }
  for (const s of L.springs) s.squash = Math.max(0, s.squash - dt); for (const t of L.targets) if (t.hit > .01) t.hit = Math.max(.01, t.hit - dt);
  for (const e of [...L.walkers, ...L.flyers, ...L.shooters]) { if (e.dead) { if (e.dead > 0) { e.dead -= dt; if (e.dead <= 0) e.dead = -1; } continue; } if (state === 'play' && overlap(P, e)) { if (stomping(e, e.period ? 30 : 26)) bonk(e); else hurt('hit', e.x + e.w / 2); } }
  for (const s of L.shooters) { const q = shotOf(s); if (q && overlap(P, { x: q.x + 2, y: q.y + 2, w: q.w - 4, h: q.h })) { hurt('hit', q.x + q.w / 2); } const n = Math.floor((L.t + s.p) / s.period); if (!s.dead && n !== s.fired) { s.fired = n; if (Math.abs(s.x - P.x) < 560) s.kind === 'puck' ? sfx.puck() : sfx.toss(); } }
  if (state !== 'play') return; updateShots(dt); if (state !== 'play') return; updateBoss(dt); if (state !== 'play') return;
  if (atFlag()) finishLevel(L.flag.x + 20, L.flag.y - 110);
  cam += (clamp(P.x + 13 - VW * (P.face > 0 ? .38 : .5), 0, L.w * T - VW) - cam) * Math.min(1, dt * 6); updateParticles(dt);
}

/* ----------------------------------------------------------------- drawing */
function text(str, x, y, size, col = '#fff', align = 'center', stroke = 'rgba(20,10,50,.8)', w = .24) { ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.5, size * w); ctx.strokeStyle = stroke; ctx.strokeText(str, x, y); } ctx.fillStyle = col; ctx.fillText(str, x, y); }
function star(x, y, r, on) { starPath(ctx, x, y, r); ctx.fillStyle = on ? lin(ctx, x, y - r, x, y + r, '#fff3a0', '#ffc21f', '#e88d00') : 'rgba(255,255,255,.16)'; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = on ? '#8a5200' : 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1.5, r * .1); ctx.stroke(); }
function panel(x, y, w, h) { ctx.fillStyle = 'rgba(0,0,0,.35)'; rr(ctx, x + 4, y + 8, w, h, 26); ctx.fill(); rr(ctx, x, y, w, h, 26); ctx.fillStyle = lin(ctx, 0, y, 0, y + h, '#3a2f7a', '#1c1748'); ctx.fill(); ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 2; rr(ctx, x + 6, y + 6, w - 12, h - 12, 21); ctx.stroke(); }
function button(x, y, w, h, label, act, main, size = 22) { buttons.push({ x, y, w, h, act }); ctx.fillStyle = main ? '#8a4a00' : '#1a1440'; rr(ctx, x, y + 4, w, h, h / 2); ctx.fill(); ctx.fillStyle = main ? lin(ctx, 0, y, 0, y + h, '#ffe27a', '#ffae1f') : lin(ctx, 0, y, 0, y + h, '#7d74c9', '#5148a0'); rr(ctx, x, y, w, h, h / 2); ctx.fill(); text(label, x + w / 2, y + h / 2 + 1, size, main ? '#4a2300' : '#fff', 'center', null); }
function pill(x, y, w) { ctx.fillStyle = 'rgba(18,12,50,.62)'; rr(ctx, x, y, w, 36, 18); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.5; ctx.stroke(); }

function drawFlag(f) {
  const x = f.x + 20, y = f.y, won = state === 'done';
  if (L.sport === 'hockey') { shadow(x + 14, y, 50); ctx.save(); ctx.translate(x - 22, y); put(ctx, netArt(96, 84)); ctx.restore(); lamp(x + 14, y - 88, won || Math.sin(time * 4) > .6); return; }
  if (L.sport === 'baseball') { ctx.save(); ctx.translate(x, y); poly(ctx, [[-32, -5], [32, -5], [24, 5], [0, 11], [-24, 5]], '#ffffff', '#8c8f9c', 2); ctx.restore(); ctx.fillStyle = '#6e4620'; ctx.fillRect(x + 32, y - 104, 7, 104); board(ctx, x - 26, y - 128, 124, 42, '#1f3a8a', '#fff', 'HOME', 27); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; rr(ctx, x - 26, y - 128, 124, 42, 5); ctx.stroke(); return; }
  shadow(x, y, 26); ctx.fillStyle = lin(ctx, x - 4, 0, x + 4, 0, '#ffffff', '#aab4c8'); rr(ctx, x - 4, y - 138, 8, 138, 3); ctx.fill(); ell(ctx, x, y - 142, 8, 8, '#ffc62e'); ell(ctx, x - 2, y - 145, 2.5, 2.5, '#fff8d0'); ctx.beginPath(); ctx.moveTo(x + 4, y - 134); for (let i = 0; i <= 14; i++) ctx.lineTo(x + 4 + i * 5, y - 134 + Math.sin(time * 6 - i * .5) * i * .35); for (let i = 14; i >= 0; i--) ctx.lineTo(x + 4 + i * 5, y - 90 + Math.sin(time * 6 - i * .5) * i * .35); ctx.closePath(); ctx.fillStyle = lin(ctx, x, 0, x + 74, 0, '#ff9a2e', '#ee5a24', '#ff8a2e'); ctx.fill(); ctx.strokeStyle = '#8a2c08'; ctx.lineWidth = 2; ctx.stroke(); drawPizza(ctx, x + 38, y - 112 + Math.sin(time * 6 - 3) * 2, 1, 15, true);
}
function drawCheck(k) {
  const x = k.x + 20, y = k.y; if (L.sport === 'baseball') { ctx.save(); ctx.translate(x, y); poly(ctx, [[-22, -7], [22, -7], [27, 2], [-27, 2]], k.on ? '#fff3b0' : '#ffffff', '#9a9486', 2); ctx.fillStyle = '#b9b2a2'; ctx.fillRect(-27, 2, 54, 5); ctx.restore(); }
  const c = k.on ? ['#9cf06a', '#2f9a3a'] : L.sport === 'hockey' ? ['#7fb2ff', '#1f55c4'] : ['#ff9a9a', '#cf2f3f']; ctx.fillStyle = lin(ctx, x - 3, 0, x + 3, 0, '#fff', '#99a2b8'); ctx.fillRect(x - 3, y - 72, 6, 72); const w = Math.sin(time * 5 + k.x) * 3; ctx.beginPath(); ctx.moveTo(x + 3, y - 72); ctx.quadraticCurveTo(x + 22, y - 72 + w, x + 42, y - 57 + w); ctx.quadraticCurveTo(x + 22, y - 48 + w, x + 3, y - 42); ctx.fillStyle = lin(ctx, 0, y - 72, 0, y - 42, ...c); ctx.fill(); ctx.strokeStyle = 'rgba(30,20,60,.6)'; ctx.lineWidth = 1.6; ctx.stroke(); if (L.sport === 'baseball') text(String(k.n + 1), x + 15, y - 57, 14, '#fff', 'center', null);
}
function drawBucket(a) { const x = a.x, y = a.y; shadow(x, y, 20); if (a.got) ctx.globalAlpha = .45; const puck = L.sport === 'hockey' || (!L.sport && a.x < L.w * T / 2); if (!a.got) for (const [dx, dy] of [[-8, -31], [8, -31], [0, -37]]) { ctx.save(); ctx.translate(x + dx, y + dy); ctx.scale(.75, .75); put(ctx, puck ? itemArt.puck() : itemArt.ball(), .75); ctx.restore(); } poly(ctx, [[x - 19, y - 29], [x + 19, y - 29], [x + 14, y], [x - 14, y]], lin(ctx, x - 19, 0, x + 19, 0, '#ffffff', puck ? '#4a86e8' : '#e8564a', puck ? '#1f3a8a' : '#8f1c22'), '#231a40', 2); ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `900 11px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(puck ? 'PUCKS' : 'BALLS', x, y - 13, 28); ctx.globalAlpha = 1; }
function drawBall(kind, x, y, s, rot) { ctx.save(); ctx.translate(x, y); if (kind === 'ball') ctx.rotate(rot || 0); ctx.scale(s, s); put(ctx, kind === 'puck' ? itemArt.puck() : itemArt.ball(), s); ctx.restore(); }

function drawWorld() {
  drawBackground(L.th, cam, excite); if (!L.th.pit) { const c = L.th.bg === 'cloud' ? '#f7a6cc' : '#080418'; ctx.fillStyle = lin(ctx, 0, 438, 0, VH, rgba(c, .3), rgba(c, .82), rgba(c, .98)); ctx.fillRect(0, 438, VW, 122); } else drawPitFluid(L.th, cam);
  ctx.save(); ctx.translate(-cam, 0); const vis = (x, m = 90) => x > cam - m && x < cam + VW + m;
  if (L.bossKind === 'goalie') { lamp(NET_X + 60, GROUND_Y - 124, L.goalT > 0); ctx.save(); ctx.translate(NET_X, GROUND_Y); put(ctx, netArt(112, 116)); ctx.restore(); }
  drawTerrain(L, cam);
  if (L.maxX < L.w * T) { ctx.strokeStyle = 'rgba(255,70,70,.75)'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.beginPath(); ctx.moveTo(L.maxX + 3, GROUND_Y); ctx.lineTo(L.maxX + 3, GROUND_Y - 90); ctx.stroke(); ctx.setLineDash([]); }
  for (const m of L.movers) if (vis(m.x, 220)) drawMover(m); if (L.flag && vis(L.flag.x, 160)) drawFlag(L.flag); L.checks.forEach(k => vis(k.x) && drawCheck(k)); L.targets.forEach(t => vis(t.x) && drawTarget(t, L.sport)); L.ammo.forEach(a => vis(a.x) && drawBucket(a)); L.springs.forEach(s => vis(s.x) && drawSpring(s, L.sport));
  for (const c of L.coins) if (!c.got && vis(c.x)) drawCoin(ctx, c.x, c.y, c.ph); for (const z of L.pizzas) if (!z.got && !z.hidden && vis(z.x)) drawPizza(ctx, z.x, z.y, z.ph); for (const h of L.hearts) if (!h.got && vis(h.x)) drawHeart(ctx, h.x, h.y + Math.sin(time * 3) * 3, 14 + Math.sin(time * 6));
  for (const s of L.shooters) if (vis(s.x, 460)) { drawShooter(s, L); const q = shotOf(s); if (q) { ctx.globalAlpha = q.fade; shadow(q.x + q.w / 2, s.y + s.h, 13); drawBall(q.kind, q.x + q.w / 2, q.y + q.h / 2, q.kind === 'puck' ? 1.1 : 1, -q.d * .1); ctx.globalAlpha = 1; } }
  L.walkers.forEach(e => vis(e.x) && drawWalker(e)); L.flyers.forEach(e => vis(e.x) && drawFlyer(e));
  for (const w of L.waves) { const x = w.x + 15, y = GROUND_Y; ctx.globalAlpha = Math.min(1, w.life * 2); ctx.fillStyle = lin(ctx, 0, y - 32, 0, y, '#f0d8ff', '#9a4df0'); ctx.beginPath(); ctx.moveTo(x - 22, y); ctx.quadraticCurveTo(x - w.dir * 2, y - 8, x + w.dir * 4, y - 34); ctx.quadraticCurveTo(x + w.dir * 26, y - 22, x + 22, y); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1; }
  for (const r of L.rocks) { const x = r.x + 17; if (r.warn > 0) { ctx.globalAlpha = .45 + .3 * Math.sin(time * 20); ell(ctx, x, GROUND_Y - 1, 28, 7, '#ff3030'); ctx.globalAlpha = 1; text('!', x, 74, 38, '#ff5a50', 'center', '#fff'); } else if (r.kind === 'rock') { poly(ctx, [[x - 18, r.y + 20], [x - 13, r.y + 4], [x + 3, r.y - 2], [x + 17, r.y + 9], [x + 16, r.y + 27], [x, r.y + 35], [x - 14, r.y + 31]], lin(ctx, x - 18, 0, x + 18, 0, '#c6c2d2', '#6a6478'), '#332c44', 2.4); } else drawBall(r.kind, x, r.y + 17, r.kind === 'puck' ? 1.6 : 1.8, time * 6); }
  if (L.boss) drawGerald(L.boss);
  for (const f of L.foes) { shadow(f.x + f.w / 2, GROUND_Y, 13); drawBall(f.kind, f.x + f.w / 2, f.y + f.h / 2, 1.15, f.rot); } for (const s of L.shots) drawBall(s.kind, s.x + s.w / 2, s.y + s.h / 2, 1, s.rot);
  if (!(P.inv > 0 && state === 'play' && Math.floor(P.inv * 12) % 2)) { if (P.onGround) shadow(P.x + 13, P.y + P.h, 18); drawDoopa(ctx, P.x + 13, P.y + P.h + 1, pose()); }
  drawParticles(false); for (const p of popups) { const a = Math.min(1, (1.3 - p.t) * 3), k = p.t < .15 ? .5 + p.t / .15 * .65 : 1.15 - Math.min(.15, (p.t - .15)); ctx.globalAlpha = a; ctx.save(); ctx.translate(clamp(p.x, cam + 110, cam + VW - 110), Math.max(80, p.y - p.t * 36)); ctx.scale(k, k); text(p.str, 0, 0, p.size, p.col); ctx.restore(); ctx.globalAlpha = 1; } ctx.restore();
  drawAmbient(L.th.amb, cam);
}
function pose() { return { face: P.face, run: P.run, t: time, moving: P.onGround && Math.abs(P.vx) > 25, air: !P.onGround && !P.climbing, climb: P.climbing, climbPh: P.climbPh, blink: P.blink < 0, sq: P.sq, vy: P.vy, sport: L.sport, throwT: P.throwT, s: .8, cheer: state === 'done', happy: state === 'done' || P.sq < -.05, lean: L.ice && P.onGround ? P.vx * .0003 * P.face : 0 }; }
function drawParticles(screen) { for (const p of particles) if (!!p.screen === screen) { ctx.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); if (p.shape === 1) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); starPath(ctx, 0, 0, p.s * 1.3); ctx.fillStyle = p.c; ctx.fill(); ctx.restore(); } else if (p.shape === 3) { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * .5); ctx.scale(1, Math.sin(p.rot)); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 1.4); ctx.restore(); } else ell(ctx, p.x, p.y, p.s * (p.shape === 2 ? 1.6 - p.life / p.max : 1), p.s * (p.shape === 2 ? 1.6 - p.life / p.max : 1), p.c); } ctx.globalAlpha = 1; }

function drawHUD() {
  const n = Math.max(3, hearts); pill(12, 12, 22 + n * 29); for (let i = 0; i < n; i++) if (i < hearts) drawHeart(ctx, 36 + i * 29, 30, 10.5); else { heartPath(ctx, 36 + i * 29, 30, 10.5); ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fill(); }
  let x = 44 + n * 29; const item = (w, draw, str) => { pill(x, 12, w); draw(x + 21, 30); text(str, x + 40, 31, 19, '#fff', 'left', null); x += w + 10; };
  item(108, (a, b) => { ctx.save(); ctx.translate(a, b); ctx.scale(.75, .75); put(ctx, itemArt.coin(), .75); ctx.restore(); }, P.got + '/' + L.coinTotal); item(88, (a, b) => drawPizza(ctx, a, b, 0, 14, true), P.pz + '/' + L.pizzaTotal);
  if (L.hasAmmo) item(78, (a, b) => drawBall(P.ammoKind, a, b, .95), L.bossKind === 'goalie' || L.bossKind === 'slugger' ? '∞' : '×' + P.ammo);
  if (L.flag) { const w = 150, bx = VW - 118 - w, k = clamp(P.x / L.flag.x, 0, 1); ctx.fillStyle = 'rgba(18,12,50,.62)'; rr(ctx, bx, 25, w, 10, 5); ctx.fill(); ctx.fillStyle = '#ffb52e'; rr(ctx, bx, 25, Math.max(10, w * k), 10, 5); ctx.fill(); ctx.save(); ctx.translate(bx + w * k, 32); ctx.scale(.42, .42); put(ctx, doopaArt.head(), .42); ctx.restore(); }
  const g = L.boss; if (g) { const lab = { goalie: 'GOALS', slugger: 'STRIKES', king: 'KING GERALD' }[g.kind], w = 26 * g.max; text(lab, VW - 112 - w - 12, 31, 18, '#fff', 'right'); for (let i = 0; i < g.max; i++) { const px = VW - 112 - w + i * 26 + 10, hit = i < g.max - g.hp; if (g.kind === 'king') { hit ? (heartPath(ctx, px, 30, 9), ctx.fillStyle = 'rgba(255,255,255,.2)', ctx.fill()) : (heartPath(ctx, px, 30, 9), ctx.fillStyle = '#a35be8', ctx.fill(), ctx.strokeStyle = '#fff', ctx.lineWidth = 1.5, ctx.stroke()); } else { ell(ctx, px, 30, 9, 9, hit ? '#ff4b3e' : 'rgba(18,12,50,.7)'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); } } }
  iconButtons();
}
function iconButtons() { const ib = (x, act, d) => { buttons.push({ x, y: 10, w: 40, h: 40, act }); ell(ctx, x + 20, 30, 20, 20, 'rgba(18,12,50,.62)'); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.save(); ctx.translate(x + 20, 30); ctx.fillStyle = ctx.strokeStyle = '#fff'; d(); ctx.restore(); };
  if (state === 'play') ib(VW - 98, togglePause, () => { ctx.fillRect(-7, -8, 5, 16); ctx.fillRect(2, -8, 5, 16); });
  ib(VW - 50, toggleMute, () => { poly(ctx, [[-10, -4], [-5, -4], [1, -10], [1, 10], [-5, 4], [-10, 4]], '#fff'); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath(); if (muted) { ctx.moveTo(5, -5); ctx.lineTo(12, 5); ctx.moveTo(12, -5); ctx.lineTo(5, 5); } else { ctx.arc(1, 0, 7, -.8, .8); ctx.moveTo(8.8, -8.6); ctx.arc(1, 0, 11.5, -.85, .85); } ctx.stroke(); }); }
const dim = a => { ctx.fillStyle = `rgba(10,6,34,${a})`; ctx.fillRect(0, 0, VW, VH); };

function draw() {
  buttons = []; ctx.setTransform(cv.width / VW, 0, 0, cv.height / VH, 0, 0);
  if (state === 'title') return drawTitle(); if (state === 'map') return drawMap(); if (state === 'win') return drawWin();
  ctx.save(); if (shake > 0) ctx.translate(Math.sin(time * 90) * shake * .6, Math.cos(time * 77) * shake * .6); drawWorld(); ctx.restore(); if (flash > 0) { ctx.fillStyle = `rgba(255,40,40,${flash * .3})`; ctx.fillRect(0, 0, VW, VH); }
  if (state === 'play' || state === 'paused') drawHUD();
  if (banner > 0 && state === 'play') { const a = Math.min(1, banner * 2); ctx.globalAlpha = a; text(L.name, VW / 2, 150, 54, '#fff'); text(L.isBoss ? { goalie: 'Jump his pucks. Shoot when he leaps!', slugger: 'Jump the grounders. Throw when he shows off!', king: 'Stomp his head, or throw from the buckets!' }[L.bossKind] : 'Level ' + (level + 1) + ' of ' + LEVELS.length, VW / 2, 200, 24, '#ffe27a'); ctx.globalAlpha = 1; }
  if (state === 'paused') { dim(.55); panel(300, 150, 360, 260); text('Paused', VW / 2, 200, 44, '#ffd23d'); button(350, 250, 260, 54, 'Keep playing', togglePause, true); button(350, 326, 260, 54, 'Level map', openMap); }
  if (state === 'over') { dim(Math.min(.6, stateT * 1.5)); if (stateT > .3) { panel(280, 140, 400, 280); text('So close!', VW / 2, 194, 46, '#ff9ab4'); text('Doopa can do it. Try again?', VW / 2, 244, 21); button(340, 280, 280, 54, 'Try again', () => advance(), true); button(340, 350, 280, 48, 'Level map', openMap); } }
  if (state === 'done') { dim(Math.min(.45, stateT)); drawParticles(true); if (stateT > .5) drawDone(); }
}
function drawDone() {
  panel(230, 76, 500, 412); const t = L.isBoss ? { goalie: 'DOOPA WINS THE GAME!', slugger: "GERALD, YOU'RE OUT!", king: 'GERALD IS BEATEN!' }[L.bossKind] : L.sport === 'hockey' ? 'GOAL!' : L.sport === 'baseball' ? 'HOME RUN!' : 'Level complete!';
  text(t, VW / 2, 128, L.isBoss ? 36 : 46, '#ffd23d'); for (let i = 0; i < 3; i++) { const k = clamp((stateT - .7 - i * .28) * 4, 0, 1), on = i < stars && k > 0; star(VW / 2 + (i - 1) * 96, 208 - (i === 1 ? 12 : 0), on ? 38 * (1 + Math.sin(k * Math.PI) * .4) : 38, on); }
  drawCoin(ctx, 330, 292, 0, 19); text(P.got + ' / ' + L.coinTotal, 362, 293, 28, '#fff', 'left'); drawPizza(ctx, 520, 292, 0, 24, true); text(P.pz + ' / ' + L.pizzaTotal, 556, 293, 28, '#fff', 'left'); if (newBest) text('New best!', VW / 2, 338, 22, '#9cf06a'); else if (P.got < L.coinTotal) text('Find every coin for 3 stars', VW / 2, 338, 18, '#cfc8ff', 'center', null);
  button(300, 366, 360, 54, level + 1 < LEVELS.length ? 'Next: ' + LEVELS[level + 1].name : 'See the ending', () => advance(), true); button(300, 432, 172, 42, 'Level map', openMap, false, 18); button(488, 432, 172, 42, 'Play again', () => loadLevel(level), false, 18);
}
function totals() { const r = { c: 0, p: 0, s: 0, ct: 0, pt: 0, n: 0 }; LEVELS.forEach(d => { const b = save.best[d.id], q = d.tot || (d.tot = (() => { const l = build(d); return [l.coinTotal, l.pizzaTotal]; })()); r.ct += q[0]; r.pt += q[1]; if (b) { r.c += b.c; r.p += b.p; r.s += b.s; r.n++; } }); return r; }

function groundStrip(y) { ctx.fillStyle = lin(ctx, 0, y, 0, VH, '#8be05a', '#3b9a35'); ctx.fillRect(0, y, VW, VH - y); ctx.fillStyle = lin(ctx, 0, y + 22, 0, VH, '#a4693a', '#5d3518'); ctx.beginPath(); ctx.moveTo(0, VH); ctx.lineTo(0, y + 24); for (let x = 0; x <= VW; x += 16) ctx.quadraticCurveTo(x + 8, y + 34 + (x * 7 % 3) * 5, x + 16, y + 22); ctx.lineTo(VW, VH); ctx.fill(); }
function drawTitle() {
  drawBackground(THEMES.meadow, time * 40); groundStrip(470); drawAmbient('pollen', time * 40);
  const g = lin(ctx, 0, 40, 0, 190, '#fff2a0', '#ffc02e', '#ff8a1e'), by = Math.sin(time * 2) * 5; text("DOOPA'S", VW / 2, 80 + by, 84, g, 'center', '#5a2300', .2); text('COIN QUEST', VW / 2, 164 + by, 84, g, 'center', '#5a2300', .2);
  for (let i = 0; i < 6; i++) { const a = time * .7 + i * TAU / 6, x = VW / 2 + Math.cos(a) * 195, y = 345 + Math.sin(a) * 58; if (Math.sin(a) < 0) (i % 3 ? drawCoin(ctx, x, y, i, 17) : drawPizza(ctx, x, y, i, 25)); }
  shadow(VW / 2, 474, 70); drawDoopa(ctx, VW / 2, 476, { face: 1, t: time, run: 0, blink: time % 3.4 < .13, s: 2.7, cheer: time % 6 > 4.6, happy: true });
  for (let i = 0; i < 6; i++) { const a = time * .7 + i * TAU / 6, x = VW / 2 + Math.cos(a) * 195, y = 345 + Math.sin(a) * 58; if (Math.sin(a) >= 0) (i % 3 ? drawCoin(ctx, x, y, i, 20) : drawPizza(ctx, x, y, i, 30)); }
  shadow(170, 474, 26); drawDoopa(ctx, 170, 476, { face: 1, t: time, run: time * 5, moving: true, s: 1.25, sport: 'hockey', blink: time % 4 < .12 }); drawBall('puck', 226 + Math.abs(Math.sin(time * 2.5)) * 20, 468, 1.4);
  shadow(790, 474, 26); drawDoopa(ctx, 790, 476, { face: -1, t: time + 1, run: 0, s: 1.25, sport: 'baseball', blink: time % 3.1 < .12, throwT: Math.max(0, .28 - (time % 2) * .7) }); { const p = time % 2; drawBall('ball', 760 - p * 60, 420 - Math.sin(p / 2 * Math.PI) * 70, 1.3, p * 9); }
  button(VW / 2 - 120, 494, 240, 52, 'PLAY', advance, true, 30); if (!touchUI) { text('← → run   SPACE jump   ▲ ▼ climb', 176, 512, 15, '#fff'); text('F shoot or throw   P pause   M sound', 784, 512, 15, '#fff'); } iconButtons();
}

const thumbs = {};
function makeThumb(i) { // a real slice of each level, painted small
  const d = LEVELS[i], [k, c] = canvas(160, 90, 2), oL = L, oc = ctx, oRS = RS; RS = .75; clearWorldCache(); ctx = c; L = build(d); poseWorld(1); const s = 90 / VH; c.save(); c.scale(s, s); const x = L.isBoss ? 0 : 40 * T * .8; drawBackground(L.th, x); if (L.th.pit) drawPitFluid(L.th, x); c.translate(-x, 0); drawTerrain(L, x); if (L.boss) { c.translate(40, 0); const g = L.boss; g.x = 420; c.translate(g.x + 48, g.y + 88); c.scale(2.6, 2.6); c.translate(-g.x - 48, -g.y - 88); drawGerald(g, { icon: true }); } c.restore(); ctx = oc; L = oL; RS = oRS; clearWorldCache(); thumbs[i] = k;
}
function drawMap() {
  for (let i = 0; i < LEVELS.length; i++) if (!thumbs[i]) { makeThumb(i); break; }
  ctx.fillStyle = lin(ctx, 0, 0, 0, VH, '#2a2170', '#5a3f9e', '#e07a5a'); ctx.fillRect(0, 0, VW, VH); for (let i = 0; i < 40; i++) { ctx.globalAlpha = .3 + .3 * Math.sin(time * 2 + i); ell(ctx, (i * 173.3) % VW, (i * 91.7) % VH, 1.8, 1.8, '#fff'); } ctx.globalAlpha = 1;
  text('Pick a level', 34, 42, 38, '#ffd23d', 'left'); button(VW - 190, 12, 126, 38, 'Title', () => setState('title'), false, 18);
  const W = 170, H = 150, gx = 11, gy = 9, x0 = (VW - 5 * W - 4 * gx) / 2, y0 = 76;
  LEVELS.forEach((d, i) => { const x = x0 + (i % 5) * (W + gx), y = y0 + Math.floor(i / 5) * (H + gy), on = i === sel, b = save.best[d.id]; ctx.save(); if (on) { ctx.translate(x + W / 2, y + H / 2); ctx.scale(1.035, 1.035); ctx.translate(-x - W / 2, -y - H / 2); }
    ctx.fillStyle = on ? '#fff3c0' : '#ede6ff'; rr(ctx, x, y, W, H, 14); ctx.fill(); ctx.save(); rr(ctx, x + 5, y + 5, W - 10, 90, 10); ctx.clip(); if (thumbs[i]) ctx.drawImage(thumbs[i], x + 5, y + 5, W - 10, 90); else { ctx.fillStyle = lin(ctx, 0, y, 0, y + 90, ...d.theme.sky); ctx.fillRect(x, y, W, 96); } ctx.restore();
    ell(ctx, x + 20, y + 20, 13, 13, '#2a2170'); text(String(i + 1), x + 20, y + 21, 15, '#fff', 'center', null); if (d.sport) drawBall(d.sport === 'hockey' ? 'puck' : 'ball', x + W - 24, y + 21, 1.15); text(d.name, x + W / 2, y + 109, 14.5, '#2a2170', 'center', null); for (let k = 0; k < 3; k++) { starPath(ctx, x + W / 2 + (k - 1) * 27, y + 131, 11); ctx.fillStyle = b && k < b.s ? '#ffb81c' : 'rgba(42,33,112,.16)'; ctx.fill(); if (b && k < b.s) { ctx.strokeStyle = '#8a5200'; ctx.lineWidth = 1.4; ctx.stroke(); } }
    if (on) { ctx.strokeStyle = '#ffb81c'; ctx.lineWidth = 5; rr(ctx, x, y, W, H, 14); ctx.stroke(); } ctx.restore(); buttons.push({ x, y, w: W, h: H, act: () => { sel = i; if (stateT > .3) loadLevel(i); } }); });
  const t = totals(), x = x0 + 3 * (W + gx), y = y0 + 2 * (H + gy); ctx.fillStyle = 'rgba(20,12,60,.55)'; rr(ctx, x, y, 2 * W + gx, H, 14); ctx.fill(); drawDoopa(ctx, x + 58, y + 140, { face: 1, t: time, run: 0, blink: time % 3.4 < .13, s: 1.5, happy: true }); drawCoin(ctx, x + 138, y + 36, 0, 14); text(t.c + ' / ' + t.ct, x + 162, y + 37, 21, '#fff', 'left', null); drawPizza(ctx, x + 138, y + 76, 0, 16, true); text(t.p + ' / ' + t.pt, x + 162, y + 77, 21, '#fff', 'left', null); star(x + 138, y + 114, 14, true); text(t.s + ' / ' + LEVELS.length * 3, x + 162, y + 116, 21, '#fff', 'left', null); iconButtons();
}
function drawWin() {
  drawBackground(THEMES.meadow, time * 14); groundStrip(440); const g = { kind: 'king', x: 640, y: 352, w: 96, h: 88, state: 'guard', t: time, face: -1, inv: 0, dead: 0, timer: 1, happy: true }; drawGerald(g); drawPizza(ctx, 560, 398, 0, 40); shadow(420, 440, 46); drawDoopa(ctx, 420, 442, { face: 1, t: time, run: 0, s: 1.9, cheer: true, happy: true, blink: time % 3 < .12 });
  shadow(190, 440, 26); drawDoopa(ctx, 190, 442, { face: 1, t: time, run: 0, s: 1.15, sport: 'hockey', cheer: true }); shadow(290, 440, 26); drawDoopa(ctx, 290, 442, { face: 1, t: time + .5, run: 0, s: 1.15, sport: 'baseball', cheer: true }); drawParticles(true); if (Math.random() < .02) confetti();
  const t = totals(); text('YOU DID IT!', VW / 2, 70, 74, '#ffd23d', 'center', '#5a2300'); text('Gerald said sorry, so Doopa shared the pizza.', VW / 2, 132, 24); drawCoin(ctx, 300, 184, 0, 17); text(t.c + ' / ' + t.ct, 326, 185, 25, '#fff', 'left'); drawPizza(ctx, 480, 184, 0, 20, true); text(t.p + ' / ' + t.pt, 508, 185, 25, '#fff', 'left'); star(640, 182, 17, true); text(t.s + ' / ' + LEVELS.length * 3, 664, 185, 25, '#fff', 'left'); button(VW / 2 - 130, 490, 260, 50, 'Level map', openMap, true); iconButtons();
}

/* -------------------------------------------------------------------- loop */
let last = 0, acc = 0, manual = false;
function frame(now) { requestAnimationFrame(frame); if (manual) return; watchSpeed(now - last); acc = Math.min(.1, acc + (now - last) / 1000); last = now; while (acc >= 1 / 120) { update(1 / 120); acc -= 1 / 120; } draw(); }
syncTouch(); playSong('sunny'); requestAnimationFrame(t => { last = t; frame(t); });

// used by doopa/tests: drive the game step by step
window.__doopa = { get L() { return L; }, get P() { return P; }, get state() { return state; }, get hearts() { return hearts; }, set hearts(v) { hearts = v; }, set manual(v) { manual = v; }, set quiet(v) { quiet = v; }, set cam(v) { cam = v; }, keys, LEVELS, loadLevel, setState, openMap, update, draw, search: { stepPlayer, poseWorld, onSpikes, shotOf, atFlag, overlap, setL(v) { L = v; }, setP(v) { P = v; }, build, newPlayer }, press(k) { if (k === 'jump') jumpEdge = jumpBtnEdge = true; if (k === 'throw') throwEdge = true; }, set sel(v) { sel = v; } };
