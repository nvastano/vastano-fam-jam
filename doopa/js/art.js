'use strict';
/* All artwork is painted in code once, cached as bitmaps, then drawn each frame. */
const FONT = '"Baloo 2","Fredoka","Arial Rounded MT Bold","Trebuchet MS",system-ui,sans-serif';
const TAU = Math.PI * 2;
let RS = 1; // device pixels per game unit

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function hex(c) { return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); }
function mix(a, b, t) { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
function rgba(c, a) { return `rgba(${hex(c).join(',')},${a})`; }
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
function poly(c, pts, fill, stroke, lw = 1) { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); } }
function lin(c, x0, y0, x1, y1, ...stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g; }
function rad(c, x, y, r, ...stops) { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g; }
function glow(c, x, y, r, col, a) { c.fillStyle = rad(c, x, y, r, rgba(col, a), rgba(col, a * .35), rgba(col, 0)); c.fillRect(x - r, y - r, r * 2, r * 2); }
function canvas(w, h, s) { const k = document.createElement('canvas'); k.width = Math.ceil(w * s); k.height = Math.ceil(h * s); const c = k.getContext('2d'); c.scale(s, s); return [k, c]; }
function heartPath(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * .9); c.bezierCurveTo(x - s * 1.5, y - s * .2, x - s * .7, y - s * 1.2, x, y - s * .4); c.bezierCurveTo(x + s * .7, y - s * 1.2, x + s * 1.5, y - s * .2, x, y + s * .9); c.closePath(); }
function starPath(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .47 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); }

/* ---- sprite cache: painted at high resolution, with half-size copies so shrinking stays smooth */
const SPR = {};
function sprite(key, x0, y0, w, h, paint, res = 6) {
  if (SPR[key]) return SPR[key];
  const [k, c] = canvas(w, h, res); c.translate(-x0, -y0); paint(c);
  const mips = [{ k, s: res }]; let cur = k, s = res;
  while (s > 1.2) { const n = document.createElement('canvas'); n.width = Math.max(1, cur.width >> 1); n.height = Math.max(1, cur.height >> 1);
    const g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); cur = n; s /= 2; mips.push({ k: n, s }); }
  return SPR[key] = { x0, y0, w, h, mips };
}
function put(c, sp, scale = 1) { // scale: size it will appear at, used only to pick a copy
  const want = scale * RS; let m = sp.mips[0]; for (const q of sp.mips) if (q.s >= want * .95) m = q;
  c.drawImage(m.k, sp.x0, sp.y0, sp.w, sp.h);
}

/* ---- plush fur: base colour, many small curls, then soft light and shade */
function fur(c, path, box, col, o = {}) {
  const r = rng(o.seed || 7), [x, y, w, h] = box, dk = o.dark || mix(col, '#2a0d00', .45), lt = o.light || mix(col, '#fff0c0', .38), len = o.len || 1.7;
  c.save(); c.lineJoin = 'round'; c.strokeStyle = rgba(dk, .85); c.lineWidth = o.edge === undefined ? 1.3 : o.edge; if (c.lineWidth && o.edge !== 0) c.stroke(path); c.fillStyle = col; c.fill(path);
  const m = c.getTransform(); c.lineCap = 'round';
  const n = Math.round(w * h * (o.density || 1.7));
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h; if (!c.isPointInPath(path, m.a * px + m.e, m.d * py + m.f)) continue;
    const a = Math.PI / 2 + (r() - .5) * 2.4, l = len * (.5 + r() * .7), k = r();
    c.strokeStyle = k < .38 ? rgba(dk, .3) : k < .75 ? rgba(lt, .38) : rgba(col, .9); c.lineWidth = .35 + r() * .4;
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(px + Math.cos(a) * l * .6 + (r() - .5), py + Math.sin(a) * l * .5, px + Math.cos(a) * l, py + Math.sin(a) * l); c.stroke();
  }
  c.globalCompositeOperation = 'source-atop';
  const g = c.createRadialGradient(x + w * .36, y + h * .22, 0, x + w * .5, y + h * .5, Math.max(w, h) * .72);
  g.addColorStop(0, 'rgba(255,245,215,.34)'); g.addColorStop(.45, 'rgba(255,240,210,0)'); g.addColorStop(1, 'rgba(50,10,20,.42)');
  c.fillStyle = g; c.fillRect(x - 4, y - 4, w + 8, h + 8); c.restore();
}
const P2 = fn => { const p = new Path2D(); fn(p); return p; };
const oval = (x, y, rx, ry, rot = 0) => P2(p => p.ellipse(x, y, rx, ry, rot, 0, TAU));

const FOX = '#cf6a1e', FOXG = '#cdc7bb', FOXB = '#2a2422';
const doopaArt = {
  head: () => sprite('d.head', -26, -30, 52, 54, c => {
    for (const m of [-1, 1]) { // ears: black outside, grey inside
      const e = P2(p => { p.moveTo(m * 18, -3); p.quadraticCurveTo(m * 21, -20, m * 14.5, -22); p.quadraticCurveTo(m * 8, -21, m * 4, -11); p.closePath(); });
      fur(c, e, [m > 0 ? 3 : -21, -23, 18, 21], FOXB, { seed: 3 + m, light: '#6b605c' });
      const q = P2(p => { p.moveTo(m * 15.6, -7); p.quadraticCurveTo(m * 17.4, -17, m * 13.8, -18); p.quadraticCurveTo(m * 10, -17, m * 7.5, -11); p.closePath(); });
      fur(c, q, [m > 0 ? 7 : -18, -19, 11, 13], FOXG, { seed: 5 + m, edge: 0 });
    }
    const h = P2(p => { p.moveTo(-20, 1); p.bezierCurveTo(-21, -11, -12, -15.5, 0, -15.5); p.bezierCurveTo(12, -15.5, 21, -11, 20, 1); p.bezierCurveTo(20, 11, 11, 16, 0, 16); p.bezierCurveTo(-11, 16, -20, 11, -20, 1); });
    fur(c, h, [-21, -16, 42, 33], FOX, { seed: 11 });
    c.save(); c.clip(h); // grey beard across the lower face
    fur(c, P2(p => { p.moveTo(-22, 2.5); p.quadraticCurveTo(-10, 6, -5, 1); p.quadraticCurveTo(0, -2, 5, 1); p.quadraticCurveTo(10, 6, 22, 2.5); p.lineTo(22, 20); p.lineTo(-22, 20); p.closePath(); }), [-21, -2, 42, 19], FOXG, { seed: 13, edge: 0, dark: '#7d766c' });
    c.restore();
    c.fillStyle = 'rgba(60,35,20,.22)'; ell(c, 0, 7.6, 8.4, 5.4); c.fill();
    fur(c, oval(0, 5.6, 7.8, 5.2), [-8, 0, 16, 11], '#d9d3c6', { seed: 17, edge: 0, dark: '#8b8377' });
    const nose = P2(p => { p.moveTo(-5, 1.4); p.quadraticCurveTo(0, -2.4, 5, 1.4); p.quadraticCurveTo(3.4, 5, 0, 5.2); p.quadraticCurveTo(-3.4, 5, -5, 1.4); });
    c.fillStyle = lin(c, 0, -1, 0, 5, '#e6b878', '#b07f48'); c.fill(nose); c.strokeStyle = 'rgba(90,55,25,.7)'; c.lineWidth = .6; c.stroke(nose);
    c.fillStyle = 'rgba(255,240,210,.55)'; ell(c, -1.2, .8, 2, .8); c.fill();
    c.strokeStyle = '#5c4634'; c.lineWidth = .9; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 5.4); c.lineTo(0, 7.6); c.moveTo(-4.6, 7.6); c.quadraticCurveTo(-2.2, 10.2, 0, 7.8); c.quadraticCurveTo(2.2, 10.2, 4.6, 7.6); c.stroke();
    c.fillStyle = 'rgba(255,120,90,.22)'; ell(c, -14, 4, 3.4, 2.2); c.fill(); ell(c, 14, 4, 3.4, 2.2); c.fill();
  }),
  tiara: () => sprite('d.tiara', -20, -20, 40, 26, c => {
    const band = P2(p => { p.moveTo(-16, 4); p.quadraticCurveTo(0, -6, 16, 4); p.lineTo(15.4, .6); p.quadraticCurveTo(0, -9.4, -15.4, .6); p.closePath(); });
    c.strokeStyle = '#f59f0c'; c.lineWidth = 1.7; c.lineCap = 'round';
    for (const [x, y, t] of [[-12, -1.4, -6], [-7.6, -3.6, -10], [-3.8, -4.6, -13], [3.8, -4.6, -13], [7.6, -3.6, -10], [12, -1.4, -6]]) { c.beginPath(); c.moveTo(x * .92, y); c.quadraticCurveTo(x * 1.2, (y + t) / 2, x, t); c.stroke(); ell(c, x, t - .6, 1.5, 1.5, '#ffbe2e'); }
    for (const m of [-1, 1]) { c.lineWidth = 1.2; c.beginPath(); c.arc(m * 5.8, -7, 2, 0, TAU); c.stroke(); c.beginPath(); c.arc(m * 10, -4.4, 1.6, 0, TAU); c.stroke(); }
    for (let i = -2; i <= 2; i++) { c.save(); c.translate(0, -4); c.rotate(i * .42); c.fillStyle = lin(c, 0, -11, 0, 0, '#ffd45c', '#f08c00'); ell(c, 0, -6, 1.7, 5.4); c.fill(); c.restore(); } // fan
    c.fillStyle = '#ffbe2e'; ell(c, 0, -16.4, 2.1, 2.6); c.fill(); c.fillStyle = '#fff2c0'; ell(c, -.6, -17.2, .7, .9); c.fill();
    c.fillStyle = lin(c, 0, -8, 0, 4, '#ffd45c', '#ee8a00'); c.fill(band); c.strokeStyle = '#b86200'; c.lineWidth = .5; c.stroke(band);
    c.strokeStyle = 'rgba(255,250,220,.8)'; c.lineWidth = .7; c.beginPath(); c.moveTo(-12, .2); c.quadraticCurveTo(-3, -6.4, 6, -5.2); c.stroke();
  }, 8),
  body: () => sprite('d.body', -17, -30, 34, 34, c => fur(c, P2(p => { p.moveTo(-8, -26); p.bezierCurveTo(-13, -20, -15, -10, -13, -4); p.bezierCurveTo(-11, 2, 11, 2, 13, -4); p.bezierCurveTo(15, -10, 13, -20, 8, -26); p.quadraticCurveTo(0, -29, -8, -26); }), [-15, -28, 30, 30], FOX, { seed: 23 })),
  arm: () => sprite('d.arm', -7, -5, 14, 26, c => { fur(c, P2(p => p.roundRect ? p.roundRect(-4, -3, 8, 16, 4) : p.rect(-4, -3, 8, 16)), [-4, -3, 8, 16], FOX, { seed: 29 }); fur(c, oval(0, 13.5, 5, 5.2), [-5, 8, 10, 11], FOXB, { seed: 31, light: '#6b605c' }); }),
  leg: () => sprite('d.leg', -10, -15, 22, 18, c => { fur(c, P2(p => p.roundRect ? p.roundRect(-4, -13, 8, 12, 3) : p.rect(-4, -13, 8, 12)), [-4, -13, 8, 12], FOX, { seed: 37 }); fur(c, oval(1.6, -3.6, 8, 5.3), [-7, -9, 17, 11], FOXB, { seed: 41, light: '#6b605c' }); }),
  tail: () => sprite('d.tail', -11, -34, 22, 38, c => { fur(c, P2(p => { p.moveTo(-2.5, 1); p.bezierCurveTo(-10, -8, -9, -22, 0, -30); p.bezierCurveTo(9, -22, 9, -8, 2.5, 1); p.closePath(); }), [-9, -31, 18, 32], FOX, { seed: 43 });
    fur(c, P2(p => { p.moveTo(-7, -19); p.quadraticCurveTo(-3.5, -16, 0, -19); p.quadraticCurveTo(3.5, -16, 7, -19); p.quadraticCurveTo(5, -26, 0, -30.6); p.quadraticCurveTo(-5, -26, -7, -19); }), [-7, -31, 14, 15], '#dcd6ca', { seed: 47, edge: 0 }); }),
};
function eye(c, x, y, r, blink) {
  if (blink) { c.strokeStyle = '#3a1c08'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - 1, r * .8, .25, Math.PI - .25); c.stroke(); return; }
  ell(c, x, y, r + .9, r + .9, '#e09a1c'); c.fillStyle = rad(c, x - 1, y + 1.6, r * 1.3, '#6b3410', '#2b1206', '#0c0503'); ell(c, x, y, r, r); c.fill();
  ell(c, x - 1.5, y - 1.9, r * .34, r * .34, '#fff'); ell(c, x + 1.7, y + 1.5, r * .16, r * .16, 'rgba(255,255,255,.8)');
  c.strokeStyle = 'rgba(255,190,110,.5)'; c.lineWidth = .7; c.beginPath(); c.arc(x, y, r * .72, .5, 2.1); c.stroke();
}
function jersey(c, kind, face) {
  const p = P2(p => { p.moveTo(-9, -27); p.bezierCurveTo(-14.5, -20, -16, -12, -15, -5.4); p.quadraticCurveTo(0, -1.4, 15, -5.4); p.bezierCurveTo(16, -12, 14.5, -20, 9, -27); p.quadraticCurveTo(0, -23, -9, -27); });
  c.save(); c.strokeStyle = 'rgba(15,15,45,.75)'; c.lineWidth = 1.2; c.stroke(p); c.clip(p);
  if (kind === 'hockey') { c.fillStyle = '#1f3a8a'; c.fillRect(-18, -30, 36, 32); c.fillStyle = '#d7263d'; c.fillRect(-18, -13, 36, 9); c.fillStyle = '#fff'; c.fillRect(-18, -13.6, 36, 1.7); c.fillRect(-18, -7, 36, 1.7); }
  else { c.fillStyle = '#fbfaf5'; c.fillRect(-18, -30, 36, 32); c.fillStyle = '#5b79c2'; for (let x = -15; x < 16; x += 4) c.fillRect(x, -30, .6, 32); c.fillStyle = '#d7263d'; c.fillRect(-.7, -30, 1.4, 32); }
  c.fillStyle = lin(c, -16, 0, 16, 0, 'rgba(255,255,255,.16)', 'rgba(255,255,255,0)', 'rgba(0,0,30,.3)'); c.fillRect(-18, -30, 36, 32); c.restore();
  c.font = `bold 10px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 1.8; c.strokeStyle = kind === 'hockey' ? '#fff' : '#1f3a8a'; c.fillStyle = kind === 'hockey' ? '#f0861a' : '#e4571e';
  c.lineJoin = 'round'; c.save(); c.translate(kind === 'hockey' ? 0 : -6, -17.6); c.scale(face, 1); c.strokeText('D', 0, 0); c.fillText('D', 0, 0); c.restore();
}
/* Doopa: origin is between the feet. o = {face,run,t,air,climb,climbPh,blink,s,sport,throwT,sq,cheer,vy} */
function drawDoopa(c, x, y, o) {
  const s = o.s || .8, D = doopaArt, sw = Math.sin(o.run || 0), sq = o.sq || 0, idle = !o.air && !o.climb && !o.moving, br = idle ? Math.sin(o.t * 3) * .5 : 0, ps = s;
  c.save(); c.translate(x, y); c.scale((o.climb ? 1 : o.face) * s * (1 + sq), s * (1 - sq));
  if (o.lean) c.rotate(o.lean);
  c.save(); c.translate(-9, -14); c.rotate(-1.05 + Math.sin(o.t * 5) * .13 - (o.air ? .3 : 0) + (o.climb ? .5 : 0) - (o.moving ? .25 : 0)); put(c, D.tail(), ps); c.restore();
  const arm = (px, ang, front) => { c.save(); c.translate(px, -33); c.rotate(ang);
    if (front && o.sport === 'hockey' && !o.climb) { c.save(); c.translate(0, 13); c.rotate(-ang + (o.throwT > 0 ? -1.2 + o.throwT * 7 : .5)); c.strokeStyle = '#3b2413'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -13); c.lineTo(0, 17); c.lineTo(9, 20); c.stroke(); c.strokeStyle = '#d9a45c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(0, -13); c.lineTo(0, 17); c.stroke(); c.strokeStyle = '#1b1b22'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 17); c.lineTo(9, 20); c.stroke(); c.restore(); }
    put(c, D.arm(), ps);
    if (o.sport) { c.fillStyle = o.sport === 'hockey' ? '#1f3a8a' : '#fbfaf5'; rr(c, -4.7, -4, 9.4, 9.5, 3.5); c.fill(); c.strokeStyle = 'rgba(15,15,45,.6)'; c.lineWidth = .8; c.stroke(); c.fillStyle = '#d7263d'; c.fillRect(-4.7, 2.6, 9.4, 2.2); }
    if (!front && o.sport === 'baseball' && !o.climb) { ell(c, 0, 15, 7, 7.4, '#7a4319'); ell(c, 0, 15, 5.6, 6, '#a9632c'); c.strokeStyle = '#5c300f'; c.lineWidth = 1; for (const k of [-2.6, 0, 2.6]) { c.beginPath(); c.moveTo(k, 15); c.lineTo(k * 1.4, 21); c.stroke(); } }
    c.restore(); };
  const cl = Math.sin(o.climbPh || 0), th = o.throwT > 0 ? Math.sin((1 - o.throwT / .28) * Math.PI) : 0;
  arm(-11, o.climb ? 3 + cl * .35 : o.cheer ? 2.6 + Math.sin(o.t * 12) * .2 : o.air ? 2.2 : -sw * .95 + .28, false);
  for (const i of [-1, 1]) { let lx = i * 6.6, lift = 0, rot = 0;
    if (o.climb) lift = Math.max(0, Math.sin(o.climbPh + (i > 0 ? Math.PI : 0))) * 7; else if (o.air) { lx += i > 0 ? 3 : -2; lift = i > 0 ? 5 : 2; rot = i * .35; }
    else if (o.moving) { lx += sw * i * 6; lift = Math.max(0, Math.cos(o.run) * i) * 5; rot = -sw * i * .25; }
    c.save(); c.translate(lx, -lift); c.rotate(rot); put(c, D.leg(), ps);
    if (o.sport === 'hockey') { c.fillStyle = '#e8eef5'; c.fillRect(-5, 1, 14, 1.5); c.fillRect(-3, -.6, 1.4, 2); c.fillRect(5, -.6, 1.4, 2); } c.restore(); }
  c.translate(0, br);
  c.save(); c.translate(0, -10); put(c, D.body(), ps); if (o.sport) jersey(c, o.sport, o.climb ? 1 : o.face); c.restore();
  c.save(); c.translate(o.climb ? 0 : 1.5, -48 + br); c.rotate(o.air ? (o.vy || 0) * .00012 : sw * (o.moving ? .035 : 0));
  put(c, D.head(), ps); const b = o.blink > 0; eye(c, -9, -4.4, 5, b); eye(c, 9.4, -4.4, 5, b);
  if (o.happy) { c.fillStyle = '#7a2f2a'; c.beginPath(); c.arc(0, 8.4, 3.2, 0, Math.PI); c.fill(); }
  c.save(); c.translate(0, -13.5); c.rotate(-.07); put(c, D.tiara(), ps); c.restore(); c.restore();
  arm(11, o.climb ? 3 - cl * .35 : th ? -2.8 * th : o.cheer ? -2.6 + Math.sin(o.t * 12 + 1) * .2 : o.air ? -2.2 : sw * .95 - .28, true);
  c.restore();
}

/* ---- prizes */
const itemArt = {
  coin: () => sprite('coin', -18, -18, 36, 36, c => {
    ell(c, 0, 0, 16, 16, '#9a5c00'); c.fillStyle = lin(c, -10, -14, 10, 14, '#fff3a6', '#ffcf33', '#e39a0c'); ell(c, 0, 0, 14.8, 14.8); c.fill();
    c.strokeStyle = 'rgba(150,90,0,.75)'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, 0, 11.4, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(255,250,210,.9)'; c.beginPath(); c.arc(.6, .7, 11.4, 0, TAU); c.stroke();
    c.fillStyle = 'rgba(150,90,0,.8)'; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; ell(c, Math.cos(a) * 13.2, Math.sin(a) * 13.2, .5, .5); c.fill(); }
    const crown = d => poly(c, [[-5.4, -3], [-6, -8], [-3, -5.6], [0, -9.4], [3, -5.6], [6, -8], [5.4, -3]].map(([x, y]) => [x + d, y + d]), d ? '#fff6c4' : '#a86300');
    crown(.7); crown(0); c.font = `900 13px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff6c4'; c.fillText('D', .7, 4.2); c.fillStyle = '#a86300'; c.fillText('D', 0, 3.5);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 1.6; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 13.4, 3.5, 4.5); c.stroke();
  }),
  pizza: () => sprite('pizza', -32, -32, 64, 64, c => {
    const r = rng(77), R = 26, wob = a => 1 + .025 * Math.sin(a * 5 + 1) + .02 * Math.sin(a * 9);
    const disc = (rad0, a0, a1) => P2(p => { p.moveTo(0, 0); for (let a = a0; a <= a1 + .001; a += .06) p.lineTo(Math.cos(a) * rad0 * wob(a), Math.sin(a) * rad0 * wob(a)); p.closePath(); });
    const part = (a0, a1) => {
      c.save(); c.shadowColor = 'rgba(60,20,0,.4)'; c.shadowBlur = 6; c.shadowOffsetY = 6; c.fillStyle = '#a8651f'; c.fill(disc(R, a0, a1)); c.restore();
      c.fillStyle = rad(c, 0, 0, R, [0, '#e9b25f'], [.8, '#eab566'], [.92, '#dc9440'], [1, '#a35d1b']); c.fill(disc(R, a0, a1));
      c.fillStyle = '#d2461f'; c.fill(disc(R - 4.4, a0, a1)); const ch = disc(R - 5.4, a0, a1); c.fillStyle = rad(c, -5, -7, R, '#fff0a0', '#ffd24a', '#f7b42c'); c.fill(ch);
      c.save(); c.clip(ch); for (let i = 0; i < 26; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 20, x = Math.cos(a) * d, y = Math.sin(a) * d, q = 1.6 + r() * 2.6; ell(c, x, y, q, q * .8, 'rgba(255,248,200,.75)'); if (r() < .55) ell(c, x + .6, y + .5, q * .55, q * .42, 'rgba(196,104,22,.6)'); } c.restore();
      for (let a = a0 + .15; a < a1; a += .42) ell(c, Math.cos(a) * (R - 2.2), Math.sin(a) * (R - 2.2), 1.7, 1.1, 'rgba(255,226,160,.6)', a + 1.57);
    };
    part(-.1, TAU - 1.147); // one slice is being pulled away, with stretchy cheese
    c.save(); const m = -.1 - .5235; c.translate(Math.cos(m) * 5, Math.sin(m) * 5);
    c.strokeStyle = '#ffd95e'; c.lineWidth = 1.5; for (const d of [8, 13, 18]) for (const e of [-.1, -1.147]) { c.beginPath(); c.moveTo(Math.cos(e) * d, Math.sin(e) * d); c.lineTo(Math.cos(e) * d - Math.cos(m) * 5, Math.sin(e) * d - Math.sin(m) * 5); c.stroke(); }
    part(-1.147, -.1); c.restore();
    c.strokeStyle = 'rgba(150,70,10,.5)'; c.lineWidth = 1; for (const a of [.947, 1.994, 3.04, 4.09]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 21, Math.sin(a) * 21); c.stroke(); }
  }),
  ball: () => sprite('ball', -12, -12, 24, 24, c => { c.fillStyle = rad(c, -3, -4, 15, '#ffffff', '#f4efe4', '#b9b0a2'); ell(c, 0, 0, 10, 10); c.fill(); c.strokeStyle = '#6d6558'; c.lineWidth = .9; c.stroke();
    c.strokeStyle = '#d3222f'; c.lineWidth = 1; for (const m of [-1, 1]) { c.beginPath(); c.arc(m * 11, 0, 7.4, m > 0 ? 2.2 : -.94, m > 0 ? 4.08 : .94); c.stroke(); for (let i = -3; i <= 3; i++) { const a = (m > 0 ? Math.PI : 0) + i * .27, x = m * 11 + Math.cos(a) * 7.4, y = Math.sin(a) * 7.4; c.beginPath(); c.moveTo(x - 1.4, y - 1); c.lineTo(x + 1.4, y + (i ? Math.sign(i) : 0)); c.stroke(); } } }),
  puck: () => sprite('puck', -14, -10, 28, 20, c => { c.fillStyle = '#08080c'; rr(c, -12, -3.5, 24, 9, 4); c.fill(); c.fillStyle = lin(c, -12, 0, 12, 0, '#1a1a22', '#4a4a58', '#15151b'); c.fillRect(-12, -2, 24, 5); c.fillStyle = lin(c, 0, -7, 0, 1, '#5e5e6e', '#25252e'); ell(c, 0, -2.6, 12, 4); c.fill(); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = .6; c.stroke(); }),
};
function drawCoin(c, x, y, ph, r = 15) {
  const co = Math.cos(time * 3 + ph), sx = Math.max(.12, Math.abs(co)), k = r / 16, th = (1 - sx) * 4 * k;
  c.save(); c.translate(x, y + Math.sin(time * 4 + ph) * 2.5);
  if (th > .4) { c.fillStyle = '#b06f05'; c.beginPath(); c.ellipse(th * Math.sign(co || 1), 0, 16 * k * sx, 16 * k, 0, 0, TAU); c.fill(); c.fillRect(Math.min(0, th * Math.sign(co)), -16 * k, th, 32 * k); }
  c.scale(sx * k, k); put(c, itemArt.coin(), k); c.restore();
  const tw = (time * .7 + ph) % 2; if (tw < .35) { const q = Math.sin(tw / .35 * Math.PI) * 6 * k; c.fillStyle = '#fff'; c.beginPath(); const sxx = x - 6 * k * sx, sy = y - 8 * k; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = i % 2 ? q * .22 : q; c.lineTo(sxx + Math.cos(a) * d, sy + Math.sin(a) * d); } c.fill(); }
}
function drawPizza(c, x, y, ph, r = 26, plain) {
  const k = r / 26, by = y + Math.sin(time * 2.6 + ph) * 4 * k;
  if (!plain) { c.save(); c.translate(x, by); c.globalCompositeOperation = 'lighter'; c.rotate(time * .5); c.fillStyle = rad(c, 0, 0, 52 * k, 'rgba(255,210,90,.55)', 'rgba(255,190,60,.14)', 'rgba(255,190,60,0)'); for (let i = 0; i < 9; i++) { c.rotate(TAU / 9); c.beginPath(); c.moveTo(0, 0); c.lineTo(52 * k, -9 * k); c.lineTo(52 * k, 9 * k); c.fill(); } c.restore(); }
  c.save(); c.translate(x, by); c.rotate(Math.sin(time * 1.8 + ph) * .14); c.scale(k, k); put(c, itemArt.pizza(), k); c.restore();
}
function drawHeart(c, x, y, s) { heartPath(c, x, y, s); c.fillStyle = lin(c, x, y - s, x, y + s, '#ff86a4', '#f2305f', '#b8123f'); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = s * .17; c.stroke(); ell(c, x - s * .45, y - s * .35, s * .22, s * .15, 'rgba(255,255,255,.85)', -.6); }

/* ---- small creatures */
function creature(kind) {
  return {
    snail: () => sprite('w.snail', -26, -38, 52, 42, c => { const sk = lin(c, 0, -20, 0, 0, '#f7dfab', '#c99b57');
      c.strokeStyle = '#7a5526'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-20, 0); c.quadraticCurveTo(-22, -5, -10, -8); c.lineTo(8, -9); c.quadraticCurveTo(9, -22, 16, -22); c.quadraticCurveTo(23, -20, 21, -8); c.quadraticCurveTo(20, 0, 12, 0); c.closePath(); c.fillStyle = sk; c.fill(); c.stroke();
      c.lineWidth = 2.6; c.strokeStyle = '#dcb575'; for (const x of [13, 18]) { c.beginPath(); c.moveTo(x, -20); c.lineTo(x + 2, -29); c.stroke(); ell(c, x + 2, -30, 3.2, 3.2, '#fff'); c.strokeStyle = '#7a5526'; c.lineWidth = .7; c.stroke(); ell(c, x + 3, -30, 1.5, 1.7, '#22150a'); c.strokeStyle = '#dcb575'; c.lineWidth = 2.6; }
      c.fillStyle = rad(c, -7, -21, 20, '#d9b3ff', '#9356d8', '#4d2390'); ell(c, -3, -16, 15, 14.5); c.fill(); c.strokeStyle = '#3c1a73'; c.lineWidth = 1.6; c.stroke();
      c.strokeStyle = 'rgba(255,240,255,.75)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); for (let a = 0; a < 13; a += .2) { const d = 11.5 - a * .85; c.lineTo(-3 + Math.cos(a) * d, -16 + Math.sin(a) * d); } c.stroke();
      c.strokeStyle = '#7a3a20'; c.lineWidth = 1.2; c.beginPath(); c.arc(17, -13, 2.6, .3, 2.4); c.stroke(); }),
    penguin: () => sprite('w.penguin', -24, -46, 48, 50, c => { ell(c, -6, -2, 7, 3.4, '#f59a1b'); ell(c, 8, -2, 7, 3.4, '#f59a1b');
      c.fillStyle = lin(c, -16, 0, 18, 0, '#39456b', '#1a2140', '#0f1430'); ell(c, 0, -18, 16, 18); c.fill(); c.strokeStyle = '#0a0e22'; c.lineWidth = 1.3; c.stroke(); c.fillStyle = rad(c, 2, -18, 17, '#ffffff', '#f1f4fb', '#c3cde2'); ell(c, 4, -14, 11, 13); c.fill();
      ell(c, -15, -16, 4.6, 10, '#1a2140', .35); c.fillStyle = '#d7263d'; rr(c, -12, -21, 27, 4.4, 2); c.fill(); c.fillRect(-10, -20, 5, 11);
      for (const x of [2, 11]) { ell(c, x, -28, 3.8, 4.2, '#fff'); ell(c, x + 1, -27.6, 1.9, 2.3, '#111'); ell(c, x + .4, -28.6, .7, .7, '#fff'); } poly(c, [[5, -26], [17, -23.4], [5, -20.8]], '#ffa92e', '#c46a08', .8);
      c.fillStyle = lin(c, 0, -44, 0, -30, '#ff5c63', '#b3132b'); c.beginPath(); c.moveTo(-15, -29); c.bezierCurveTo(-17, -45, 16, -46, 16, -31); c.closePath(); c.fill(); c.strokeStyle = '#6e0a1a'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#fff'; c.fillRect(-4, -41.6, 5, 11); c.strokeStyle = '#20263c'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-11, -30); c.quadraticCurveTo(-8, -18, 1, -17.6); c.stroke(); }),
    gopher: () => sprite('w.gopher', -26, -46, 52, 50, c => { fur(c, oval(0, -14, 16, 15), [-16, -29, 32, 30], '#a5713f', { seed: 51 }); fur(c, oval(3, -11, 10, 10), [-8, -22, 22, 21], '#ecd2a4', { seed: 52, edge: 0 });
      ell(c, -9, -1.5, 6, 3, '#6b4322'); ell(c, 9, -1.5, 6, 3, '#6b4322'); for (const x of [2, 12]) { ell(c, x, -23, 3.8, 4, '#fff'); ell(c, x + 1, -22.6, 1.9, 2.2, '#1a0f06'); ell(c, x + .4, -23.5, .7, .7, '#fff'); }
      c.strokeStyle = '#4a2b10'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-2, -29); c.lineTo(5, -26); c.moveTo(17, -29); c.lineTo(10, -26); c.stroke(); ell(c, 8, -18.5, 3, 2, '#4a2413'); c.fillStyle = '#fff'; c.fillRect(5.6, -16, 2.4, 4); c.fillRect(8.4, -16, 2.4, 4);
      c.fillStyle = lin(c, 0, -44, 0, -28, '#4b7bec', '#1f3a8a'); c.beginPath(); c.moveTo(-14, -27); c.bezierCurveTo(-15, -44, 14, -45, 14, -29); c.closePath(); c.fill(); c.strokeStyle = '#13235a'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#d7263d'; c.beginPath(); c.moveTo(6, -31); c.quadraticCurveTo(24, -33, 24, -27.6); c.quadraticCurveTo(15, -28, 6, -27); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = `bold 9px ${FONT}`; c.textAlign = 'center'; c.fillText('G', 0, -32); }),
    tomato: () => sprite('w.tomato', -24, -42, 48, 46, c => { ell(c, -8, -2, 6.4, 3.4, '#7b1712'); ell(c, 8, -2, 6.4, 3.4, '#7b1712'); c.fillStyle = rad(c, -6, -25, 32, '#ff9276', '#e5341f', '#8f120d'); ell(c, 0, -17, 18, 16); c.fill(); c.strokeStyle = '#5e0b08'; c.lineWidth = 1.5; c.stroke(); ell(c, -8, -25, 4.4, 2.6, 'rgba(255,235,220,.75)', -.5);
      c.fillStyle = '#3f9b34'; starPath(c, 0, -31, 10); c.fill(); c.strokeStyle = '#1f5a1a'; c.lineWidth = 1; c.stroke(); c.strokeStyle = '#2f7a28'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -31); c.quadraticCurveTo(1, -37, 5, -38); c.stroke();
      for (const x of [0, 11]) { ell(c, x, -18, 4.2, 4.6, '#fff'); ell(c, x + 1.2, -17.5, 2, 2.5, '#200505'); ell(c, x + .5, -18.8, .8, .8, '#fff'); } c.strokeStyle = '#4a0806'; c.lineWidth = 2; c.beginPath(); c.moveTo(-5, -25); c.lineTo(3, -22); c.moveTo(17, -25); c.lineTo(9, -22); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.arc(6, -7.4, 4, 3.6, 5.8); c.stroke(); }),
    bee: () => sprite('w.bee', -28, -20, 56, 38, c => { poly(c, [[-18, -2], [-26, 1], [-18, 4]], '#2b1d10'); const b = oval(0, 0, 19, 13.5); c.fillStyle = lin(c, 0, -13, 0, 13, '#fff08a', '#ffcc14', '#d98a00'); c.fill(b); c.save(); c.clip(b); c.fillStyle = '#33220f'; for (const x of [-13, -3]) { c.beginPath(); c.ellipse(x, 0, 3, 15, 0, 0, TAU); c.fill(); } c.fillStyle = lin(c, 0, -13, 0, 13, 'rgba(255,255,255,.35)', 'rgba(255,255,255,0)', 'rgba(80,30,0,.35)'); c.fillRect(-20, -14, 40, 28); c.restore(); c.strokeStyle = '#4a2f0a'; c.lineWidth = 1.4; c.stroke(b);
      for (const x of [7, 14]) { ell(c, x, -3, 3.8, 4.2, '#fff'); ell(c, x + 1, -2.6, 1.8, 2.2, '#111'); } c.strokeStyle = '#2b1d10'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3, -9); c.lineTo(9, -7); c.moveTo(19, -9); c.lineTo(13, -7); c.moveTo(8, -12); c.quadraticCurveTo(10, -18, 14, -17); c.moveTo(12, -10); c.quadraticCurveTo(17, -16, 20, -14); c.stroke(); c.beginPath(); c.arc(12, 4, 3, .2, 2.6); c.stroke(); }),
    bird: () => sprite('w.bird', -28, -24, 56, 42, c => { poly(c, [[-14, 0], [-27, -5], [-24, 1], [-27, 6]], '#4c7fb8', '#1c3f69', 1); c.fillStyle = rad(c, -4, -7, 26, '#cfe8ff', '#6fa6dd', '#2f5f9a'); ell(c, 0, 0, 17, 13.5); c.fill(); c.strokeStyle = '#1c3f69'; c.lineWidth = 1.4; c.stroke(); ell(c, 3, 5, 11, 7, '#f4faff'); poly(c, [[14, -3], [25, 1], [14, 4]], '#ffb02e', '#b96a05', 1);
      ell(c, 8, -4, 4.4, 4.8, '#fff'); ell(c, 9.4, -3.6, 2, 2.5, '#111'); c.strokeStyle = '#1c3f69'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(3, -10); c.lineTo(11, -8); c.stroke(); c.strokeStyle = '#d7263d'; c.lineWidth = 2.6; c.beginPath(); c.arc(1, -4, 12, 3.5, 5.6); c.stroke(); ell(c, -4, -2, 5, 5.4, '#ef4b5c'); ell(c, -5, -3.4, 2, 2, 'rgba(255,255,255,.5)'); }),
  }[kind]();
}
function drawWalker(e) {
  if (e.dead < 0) return; const sq = e.dead ? .3 : 1, hop = e.dead ? 0 : e.kind === 'snail' ? 0 : Math.abs(Math.sin(time * 8 + e.off)) * 2, st = e.kind === 'snail' ? 1 + Math.sin(time * 5 + e.off) * .05 : 1;
  shadow(e.x + 18, e.y + e.h, 18); ctx.save(); if (e.dead) ctx.globalAlpha = Math.min(1, e.dead * 3); ctx.translate(e.x + 18, e.y + e.h - hop); ctx.scale(e.dir * st, sq); if (e.kind === 'penguin') ctx.rotate(Math.sin(time * 7 + e.off) * .08); put(ctx, creature(e.kind)); ctx.restore();
}
function drawFlyer(e) {
  if (e.dead < 0) return; ctx.save(); ctx.translate(e.x + 16, e.y + 13); ctx.scale(e.dir, e.dead ? -1 : 1); ctx.rotate(Math.sin(e.ph + time * 3) * .08); const f = Math.sin(time * (e.kind === 'bee' ? 48 : 13));
  if (e.kind === 'bee') { ctx.fillStyle = 'rgba(235,248,255,.8)'; ctx.strokeStyle = 'rgba(120,150,190,.7)'; ctx.lineWidth = .8; for (const [x, r] of [[-4, -.5], [4, .05]]) { ctx.save(); ctx.translate(x, -10); ctx.rotate(r + f * .4); ell(ctx, 0, -9, 5.4, 11); ctx.fill(); ctx.stroke(); ctx.restore(); } }
  put(ctx, creature(e.kind));
  if (e.kind === 'bird') { ctx.save(); ctx.translate(-3, -2); ctx.scale(1, f); poly(ctx, [[7, 0], [-4, -20], [-15, -17], [-8, 1]], '#3f74b0', '#1c3f69', 1.2); ctx.restore(); }
  ctx.restore();
}
function shadow(x, y, r, a = .28) { ctx.fillStyle = `rgba(20,10,40,${a})`; ell(ctx, x, y + 1, r, r * .2); ctx.fill(); }

/* ---- machines, targets, springs, moving platforms */
function drawShooter(s, L) {
  if (s.dead < 0) return; const x = s.x + 20, y = s.y + s.h, ph = ((L.t + s.p) % s.period) / s.period, near = ph > .8 ? (ph - .8) * 5 : 0, kick = ph < .08 ? 1 - ph / .08 : 0; shadow(x, y, 24);
  ctx.save(); ctx.translate(x + kick * 5, y); if (s.dead) { ctx.globalAlpha = s.dead * 2; ctx.scale(1, .4); }
  if (s.kind === 'puck') { // a penguin winding up for a slap shot
    ctx.save(); ctx.translate(-8, -12); ctx.rotate(kick ? .9 : -near * 1.5 + .2); ctx.strokeStyle = '#3b2413'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-6, 11); ctx.stroke(); ctx.strokeStyle = '#d9a45c'; ctx.lineWidth = 3; ctx.stroke(); ctx.strokeStyle = '#15151b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(-16, 12); ctx.stroke(); ctx.restore();
    ctx.scale(-1.15, 1.15); put(ctx, creature('penguin'), 1.15);
  } else put(ctx, sprite('pitcher', -28, -60, 56, 64, c => { c.strokeStyle = '#2c3350'; c.lineWidth = 4; c.lineCap = 'round'; for (const m of [-1, 0, 1]) { c.beginPath(); c.moveTo(4, -22); c.lineTo(4 + m * 15, -1); c.stroke(); }
    c.fillStyle = lin(c, 0, -50, 0, -14, '#7bd18a', '#2f9d57', '#17603a'); rr(c, -12, -44, 34, 26, 6); c.fill(); c.strokeStyle = '#0f3f27'; c.lineWidth = 1.6; c.stroke(); c.fillStyle = lin(c, 0, -30, 0, -8, '#8d95ad', '#4a516b'); rr(c, -26, -26, 22, 16, 5); c.fill(); c.strokeStyle = '#252a40'; c.stroke(); ell(c, -25, -18, 4, 7, '#15182a');
    for (const x of [0, 13]) { c.fillStyle = rad(c, x - 1, -47, 9, '#6b7390', '#2b3048'); ell(c, x, -46, 8, 8); c.fill(); c.strokeStyle = '#15182a'; c.stroke(); ell(c, x, -46, 2.4, 2.4, '#c5cce0'); } c.fillStyle = '#fff'; c.font = `bold 8px ${FONT}`; c.textAlign = 'center'; c.fillText('PITCH', 7, -27); }));
  ctx.restore();
  if (near && !s.dead) { ctx.fillStyle = `rgba(255,70,50,${.5 + .5 * Math.sin(time * 30)})`; ell(ctx, x, s.y - 20, 5, 5); ctx.fill(); glow(ctx, x, s.y - 20, 18, '#ff5030', .6 * near); }
}
function netArt(w, h) { return sprite('net' + w, -8, -h - 8, w + 22, h + 14, c => {
  c.fillStyle = 'rgba(210,228,245,.22)'; poly(c, [[0, 0], [0, -h], [w * .75, -h], [w, 0]], c.fillStyle); c.strokeStyle = 'rgba(245,250,255,.85)'; c.lineWidth = .9; c.save(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h); c.lineTo(w * .75, -h); c.lineTo(w, 0); c.clip();
  c.beginPath(); for (let i = -h; i < w + h; i += 8) { c.moveTo(i, 0); c.lineTo(i + h, -h); c.moveTo(i, -h); c.lineTo(i + h, 0); } c.stroke(); c.restore();
  c.lineCap = 'round'; c.lineJoin = 'round'; for (const [col, lw] of [['#7d0f1d', 7], ['#e8263c', 5], ['rgba(255,190,190,.8)', 1.4]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h); c.lineTo(w * .75, -h); c.stroke(); }
  c.strokeStyle = '#dfe6ee'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .75, -h); c.lineTo(w, 0); c.lineTo(0, 0); c.stroke(); }, 4); }
function lamp(x, y, on) { ctx.fillStyle = '#3a4256'; rr(ctx, x - 8, y - 3, 16, 5, 2); ctx.fill(); ctx.fillStyle = on ? '#ff3b30' : '#8f2a2a'; ctx.beginPath(); ctx.arc(x, y - 3, 7, Math.PI, 0); ctx.fill(); if (on) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y - 6, 60 + Math.sin(time * 20) * 12, '#ff3020', .75); ctx.restore(); } }
function drawTarget(t, sport) {
  if (sport === 'hockey') { ctx.save(); ctx.translate(t.x, t.y + t.h); put(ctx, netArt(52, 50)); ctx.restore(); lamp(t.x + 20, t.y + 2, t.hit > 0); return; }
  const x = t.x + 24, y = t.y + 26, sh = t.hit > 0 ? Math.sin(time * 40) * 3 * Math.min(1, t.hit) : 0; ctx.fillStyle = '#6e4620'; ctx.fillRect(x - 3, y + 20, 6, 15);
  ctx.save(); ctx.translate(x + sh, y); ['#b3132b', '#fff', '#e8263c', '#fff', '#e8263c'].forEach((col, i) => ell(ctx, 0, 0, 25 - i * 5, 25 - i * 5, t.hit ? mix(col, '#8a8a99', .35) : col)); ctx.strokeStyle = '#6d0a18'; ctx.lineWidth = 2; ell(ctx, 0, 0, 25, 25); ctx.stroke(); ctx.restore();
}
function drawSpring(s, sport) {
  const k = s.squash > 0 ? 1 - Math.sin(s.squash * 12) * .35 * s.squash / .3 : 1; shadow(s.x + 22, s.y, 24); ctx.save(); ctx.translate(s.x + 22, s.y); ctx.scale(2 - k, k);
  put(ctx, sport === 'baseball' ? sprite('glove', -32, -36, 64, 40, c => { const g = P2(p => { p.moveTo(-22, 0); p.bezierCurveTo(-30, -8, -31, -24, -25, -27); p.bezierCurveTo(-19, -29, -18, -18, -15, -17); p.bezierCurveTo(-15, -30, -7, -31, -6, -19); p.bezierCurveTo(-4, -31, 5, -31, 5, -19); p.bezierCurveTo(8, -30, 16, -29, 15, -16); p.bezierCurveTo(20, -23, 29, -21, 27, -12); p.bezierCurveTo(26, -5, 22, 0, 18, 0); p.closePath(); }); c.fillStyle = lin(c, 0, -30, 0, 0, '#d98a45', '#a55a22', '#6e3510'); c.fill(g); c.strokeStyle = '#4a210a'; c.lineWidth = 1.8; c.stroke(g);
      c.strokeStyle = '#f3cf98'; c.lineWidth = 1.1; for (const x of [-20, -10, 0, 10, 20]) { c.beginPath(); c.moveTo(x, -4); c.lineTo(x * 1.05, -15); c.stroke(); } c.fillStyle = 'rgba(60,20,0,.35)'; ell(c, 0, -5, 14, 4); c.fill(); })
    : sprite('shroom', -30, -36, 60, 40, c => { c.fillStyle = lin(c, -8, 0, 8, 0, '#fff7e2', '#e2c79a'); rr(c, -9, -16, 18, 16, 5); c.fill(); c.strokeStyle = '#8a6a3a'; c.lineWidth = 1.2; c.stroke(); c.fillStyle = rad(c, -8, -28, 40, '#ff9a8a', '#e8323a', '#8e1226'); c.beginPath(); c.moveTo(-26, -13); c.bezierCurveTo(-26, -40, 26, -40, 26, -13); c.quadraticCurveTo(0, -7, -26, -13); c.fill(); c.strokeStyle = '#5e0a18'; c.lineWidth = 1.6; c.stroke(); for (const [x, y, r] of [[-13, -20, 4.6], [2, -27, 5.4], [15, -18, 4], [-1, -15, 3]]) ell(c, x, y, r, r * .8, '#fff6ea'); })); ctx.restore();
}
function drawMover(m) {
  const { x, y, w } = m; ctx.save(); ctx.translate(x, y);
  if (m.kind === 'floe') put(ctx, sprite('floe' + w, -8, -6, w + 16, 40, c => { poly(c, [[-4, 4], [w + 5, 3], [w - 8, 20], [w * .55, 30], [w * .25, 22], [8, 24]], lin(c, 0, 0, 0, 30, '#d2f1ff', '#7cc0e8', '#3d7fb5'), '#2f6a9e', 1.4); poly(c, [[-5, 1], [w * .3, -3], [w * .7, -2], [w + 5, 1], [w + 2, 9], [w * .6, 7], [w * .3, 11], [-2, 8]], '#ffffff', '#b9dff2', 1); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(20, 14); c.lineTo(34, 22); c.moveTo(w - 30, 13); c.lineTo(w - 44, 22); c.stroke(); }));
  else if (m.kind === 'puck') put(ctx, sprite('bigpuck' + w, -6, -8, w + 12, 40, c => { c.fillStyle = lin(c, 0, 0, w, 0, '#15151b', '#50505f', '#101015'); rr(c, 0, 0, w, 26, 10); c.fill(); c.fillStyle = lin(c, 0, -4, 0, 9, '#747486', '#2e2e39'); ell(c, w / 2, 3, w / 2, 6); c.fill(); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 1; for (let i = 6; i < w; i += 7) { c.beginPath(); c.moveTo(i, 12); c.lineTo(i, 23); c.stroke(); } c.fillStyle = '#f0861a'; c.font = `bold 13px ${FONT}`; c.textAlign = 'center'; c.fillText('DOOPA', w / 2, 22); }));
  else if (m.kind === 'ball') put(ctx, sprite('bigball' + w, -6, -8, w + 12, 60, c => { const p = P2(p => { p.moveTo(0, 4); p.quadraticCurveTo(w / 2, -3, w, 4); p.bezierCurveTo(w, 34, w * .75, 46, w / 2, 46); p.bezierCurveTo(w * .25, 46, 0, 34, 0, 4); }); c.fillStyle = rad(c, w * .4, 6, w * .7, '#ffffff', '#f1eadc', '#ab9f8c'); c.fill(p); c.strokeStyle = '#6d6558'; c.lineWidth = 1.4; c.stroke(p); c.save(); c.clip(p); c.strokeStyle = '#d3222f'; c.lineWidth = 2; for (const m of [-1, 1]) { const cx = w / 2 + m * w * .62; c.beginPath(); c.arc(cx, 10, w * .4, 0, TAU); c.stroke(); for (let a = 0; a < TAU; a += .22) { c.beginPath(); c.moveTo(cx + Math.cos(a) * (w * .4 - 4), 10 + Math.sin(a) * (w * .4 - 4)); c.lineTo(cx + Math.cos(a + .06) * (w * .4 + 4), 10 + Math.sin(a + .06) * (w * .4 + 4)); c.stroke(); } } c.restore(); }));
  else if (m.kind === 'slice') put(ctx, sprite('slice' + w, -8, -8, w + 16, 56, c => { c.fillStyle = '#ffce3f'; for (const [x, l] of [[18, 36], [40, 26], [62, 40], [84, 24]]) { rr(c, x, 6, 9, l, 4.5); c.fill(); } c.fillStyle = lin(c, 0, 8, 0, 22, '#d38a3b', '#8a4b17'); rr(c, -3, 6, w + 6, 14, 7); c.fill(); c.strokeStyle = '#6a340c'; c.lineWidth = 1.4; c.stroke(); c.fillStyle = lin(c, 0, -2, 0, 14, '#fff0a0', '#ffc62e'); rr(c, -1, -1, w + 2, 12, 5); c.fill(); c.strokeStyle = '#d18a14'; c.lineWidth = 1; c.stroke(); for (let i = 10; i < w; i += 17) ell(c, i, 4, 4, 2, 'rgba(200,110,25,.55)'); }));
  else { // ice resurfacer
    ctx.restore(); ctx.save(); const d = m.vx < -1 ? -1 : 1; shadow(x + w / 2, y + 80, w * .55); ctx.translate(x + w / 2, y); ctx.scale(d, 1);
    put(ctx, sprite('zam' + w, -w / 2 - 14, -12, w + 30, 98, c => { const h = w / 2; c.fillStyle = lin(c, 0, 0, 0, 70, '#ff8a3a', '#e25a14', '#96350a'); rr(c, -h, 0, w * .62, 66, 9); c.fill(); c.strokeStyle = '#5e2006'; c.lineWidth = 2; c.stroke(); c.fillStyle = lin(c, 0, 0, 0, 12, '#f6fbff', '#c4d5e6'); rr(c, -h - 2, 0, w + 4, 11, 5); c.fill(); c.strokeStyle = '#71859c'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = 'rgba(180,225,250,.45)'; c.fillRect(h - w * .36, 11, w * .3, 24); c.strokeStyle = '#3b4a60'; c.lineWidth = 3; c.strokeRect(h - w * .36, 11, w * .3, 24); c.fillStyle = lin(c, 0, 34, 0, 68, '#3a62c4', '#1f3a8a', '#132457'); rr(c, h - w * .42, 34, w * .42, 33, 8); c.fill(); c.strokeStyle = '#0d1a42'; c.lineWidth = 2; c.stroke();
      ell(c, h - 5, 48, 4, 6, '#fff6b8'); c.fillStyle = '#fff'; c.font = `bold 15px ${FONT}`; c.textAlign = 'center'; c.fillText('ICE CREW', -h + w * .31, 40); c.fillStyle = '#9fb4c8'; rr(c, -h - 9, 60, 34, 16, 4); c.fill(); for (const k of [-.24, .27]) { ell(c, w * k, 67, 13, 13, '#1b1f2b'); ell(c, w * k, 67, 6, 6, '#b9c3d1'); } })); }
  ctx.restore();
}

/* ---- Gerald: same purple grump, three outfits */
function geraldFur() { return sprite('g.body', -58, -96, 116, 100, c => { const b = P2(p => { p.moveTo(-46, -30); p.bezierCurveTo(-52, -72, -26, -90, 0, -90); p.bezierCurveTo(26, -90, 52, -72, 46, -30); p.bezierCurveTo(44, -6, 26, -2, 0, -2); p.bezierCurveTo(-26, -2, -44, -6, -46, -30); }); fur(c, b, [-52, -91, 104, 90], '#8246c9', { seed: 61, len: 4, density: .75, edge: 3, dark: '#2d1259', light: '#d7b0ff' }); fur(c, oval(0, -26, 29, 21), [-29, -47, 58, 42], '#c39bf0', { seed: 63, len: 3, density: .8, edge: 0, dark: '#6a3cae' }); }, 4); }
function drawGerald(g, o = {}) {
  const c = ctx, k = g.kind; let sx = 1, sy = 1; const st = g.state, dizzy = st === 'stun' || st === 'hurt' || g.dead > 0;
  if (st === 'crouch') { sy = .78; sx = 1.14; } else if (st === 'air') { sy = 1.1; sx = .94; } else if (st === 'stun') { sy = .93; sx = 1.05; } else sy = 1 + Math.sin(g.t * (st === 'walk' ? 10 : 4)) * .025; if (st === 'taunt') sy = 1 + Math.sin(g.t * 16) * .05;
  let al = 1; if (g.dead) al = Math.max(0, 1 - (g.dead - 1.5) / .8); else if (g.inv > 0 && Math.floor(g.inv * 14) % 2) al = .45;
  if (!o.icon) shadow(g.x + g.w / 2, 11 * T, 50 * Math.max(.4, 1 - (11 * T - g.y - g.h) / 300), .35);
  c.save(); c.globalAlpha = al; c.translate(g.x + g.w / 2 + (g.dead || st === 'hurt' ? Math.sin(g.t * 60) * 4 : 0), g.y + g.h); c.scale(g.face * sx, sy);
  const sw = st === 'walk' || st === 'guard' ? Math.sin(g.t * 10) : 0;
  if (k === 'king') { c.fillStyle = lin(c, -50, 0, 0, 0, '#7a1030', '#d3264d'); c.beginPath(); c.moveTo(-14, -76); c.quadraticCurveTo(-60, -50, -66 - sw * 4, -2); c.lineTo(-20, -6); c.closePath(); c.fill(); c.strokeStyle = '#4d0a1e'; c.lineWidth = 2; c.stroke(); }
  const limb = (x, y, rx, ry, r = 0) => { c.fillStyle = lin(c, x - rx, y - ry, x + rx, y + ry, '#9a62dd', '#562696'); ell(c, x, y, rx, ry, null, r); c.fill(); c.strokeStyle = '#2d1259'; c.lineWidth = 2.4; c.stroke(); };
  for (const m of [-1, 1]) { limb(m * 23, -6 - Math.max(0, sw * m) * 5, 17, 8.5); for (const t of [6, 12]) ell(c, m * 23 + t - 1, -3 - Math.max(0, sw * m) * 5, 2.4, 2, '#f3e9d2'); }
  limb(-47, -40 + sw * 5, 11, 17, .3);
  for (const m of [-1, 1]) { c.beginPath(); c.moveTo(m * 34, -72); c.quadraticCurveTo(m * 50, -92, m * 40, -114); c.quadraticCurveTo(m * 32, -96, m * 14, -86); c.closePath(); c.fillStyle = lin(c, 0, -114, 0, -74, '#fffdf2', '#e6d3a6', '#a88a55'); c.fill(); c.strokeStyle = '#5e4a26'; c.lineWidth = 2; c.stroke(); c.strokeStyle = 'rgba(94,74,38,.45)'; c.lineWidth = 1.4; for (const y of [-84, -92, -100]) { c.beginPath(); c.moveTo(m * (y < -90 ? 32 : 24), y); c.lineTo(m * 45, y - 2); c.stroke(); } }
  put(c, geraldFur());
  if (k === 'goalie') for (const m of [-1, 1]) { c.fillStyle = lin(c, 0, -34, 0, 0, '#ffffff', '#cfd8e6'); rr(c, m * 22 - 13, -35, 26, 34, 6); c.fill(); c.strokeStyle = '#1f3a8a'; c.lineWidth = 2.2; c.stroke(); c.fillStyle = '#d7263d'; c.fillRect(m * 22 - 12, -26, 24, 5); c.fillRect(m * 22 - 12, -14, 24, 5); }
  if (k === 'slugger') { c.fillStyle = 'rgba(255,255,255,.92)'; rr(c, -30, -32, 60, 28, 10); c.fill(); c.strokeStyle = '#2d1259'; c.lineWidth = 1.6; c.stroke(); c.fillStyle = '#5b79c2'; for (let x = -25; x < 29; x += 8) c.fillRect(x, -31, 1.2, 26); }
  const ex = 5;
  for (const m of [-1, 1]) { const x = m * 17 + ex; ell(c, x, -60, 13, 14, '#fff'); c.strokeStyle = '#2d1259'; c.lineWidth = 2.4; c.stroke();
    if (dizzy) { c.strokeStyle = '#2d1259'; c.lineWidth = 2.4; c.beginPath(); for (let a = 0; a < 12; a += .3) c.lineTo(x + Math.cos(a + g.t * 8) * a * .75, -60 + Math.sin(a + g.t * 8) * a * .75); c.stroke(); }
    else if (st === 'taunt') { c.fillStyle = '#8246c9'; c.beginPath(); c.arc(x, -60, 13.2, Math.PI, 0); c.fill(); c.strokeStyle = '#2d1259'; c.beginPath(); c.moveTo(x - 13, -60); c.lineTo(x + 13, -60); c.stroke(); ell(c, x + 4, -55, 5, 5, '#d42a1c'); ell(c, x + 4, -55, 2.6, 3, '#120505'); }
    else { c.fillStyle = rad(c, x + 4, -58, 8, '#ff9a3a', '#d42a1c'); ell(c, x + 4, -58, 7, 7.6); c.fill(); ell(c, x + 5, -58, 3.4, 4.6, '#120505'); ell(c, x + 3, -61, 1.7, 1.7, '#fff'); }
    if (!dizzy) { c.strokeStyle = '#241046'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + m * 14, g.happy ? -76 : -79); c.lineTo(x - m * 7, g.happy ? -84 : -70); c.stroke(); } }
  const mo = st === 'taunt' ? 13 : st === 'air' ? 12 : 9; c.fillStyle = '#2a0a26'; ell(c, ex, -36, 21, mo); c.fill(); c.strokeStyle = '#1a0830'; c.lineWidth = 2; c.stroke(); c.save(); ell(c, ex, -36, 20, mo - 1); c.clip(); ell(c, ex + 2, -36 + mo * .8, 12, 5, '#e0567a'); c.fillStyle = '#fffbe8'; for (let i = -2; i <= 2; i++) poly(c, [[ex + i * 8 - 4, -36 - mo], [ex + i * 8 + 4, -36 - mo], [ex + i * 8, -36 - mo + 9]], '#fffbe8'); poly(c, [[ex - 13, -36 + mo], [ex - 7, -36 + mo], [ex - 10, -36 + mo - 8]], '#fffbe8'); poly(c, [[ex + 13, -36 + mo], [ex + 7, -36 + mo], [ex + 10, -36 + mo - 8]], '#fffbe8'); c.restore();
  if (k === 'king') { c.save(); c.translate(1, -87); c.rotate(.06); poly(c, [[-22, 4], [-25, -18], [-13, -8], [0, -26], [13, -8], [25, -18], [22, 4]], lin(c, 0, -26, 0, 4, '#fff1a0', '#f7b718', '#b87306'), '#6e4204', 2); for (const [x, y, q] of [[-25, -19, '#e8263c'], [0, -27, '#3fa9f5'], [25, -19, '#e8263c'], [0, -3, '#e8263c'], [-12, -2, '#3fa9f5'], [12, -2, '#3fa9f5']]) ell(c, x, y, 3.2, 3.2, q); c.restore(); }
  if (k === 'goalie') { c.strokeStyle = '#e9eef6'; c.lineWidth = 3; c.beginPath(); for (const x of [-18, -6, 6, 18]) { c.moveTo(ex + x, -76); c.lineTo(ex + x * 1.1, -24); } for (const y of [-72, -48, -26]) { c.moveTo(ex - 26, y); c.quadraticCurveTo(ex, y + 4, ex + 26, y); } c.stroke(); c.fillStyle = lin(c, 0, -96, 0, -74, '#ffffff', '#b9c8de'); c.beginPath(); c.moveTo(-32, -72); c.bezierCurveTo(-32, -102, 40, -102, 42, -72); c.quadraticCurveTo(4, -80, -32, -72); c.fill(); c.strokeStyle = '#1f3a8a'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#d7263d'; c.beginPath(); c.moveTo(-3, -95); c.lineTo(9, -95); c.lineTo(8, -77); c.lineTo(-1, -77); c.fill(); }
  if (k === 'slugger') { c.fillStyle = lin(c, 0, -104, 0, -78, '#ff6b60', '#c31a2e'); c.beginPath(); c.moveTo(-31, -76); c.bezierCurveTo(-30, -106, 38, -106, 38, -78); c.quadraticCurveTo(2, -84, -31, -76); c.fill(); c.strokeStyle = '#5e0a18'; c.lineWidth = 2; c.stroke(); c.fillStyle = '#7e1122'; c.beginPath(); c.moveTo(20, -84); c.quadraticCurveTo(58, -90, 58, -79); c.quadraticCurveTo(40, -78, 22, -76); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = `900 17px ${FONT}`; c.textAlign = 'center'; c.save(); c.translate(5, -86); c.scale(g.face, 1); c.fillText('G', 0, 0); c.restore(); }
  // front arm, with stick or bat
  const wind = st === 'windup' ? 1 - Math.max(0, g.timer) / .5 : 0, sng = g.swingT > 0 ? 1 - g.swingT / .3 : 0;
  c.save(); c.translate(43, -50 + sw * 3); const ang = g.swingT > 0 ? -2.2 + sng * 4 : st === 'taunt' ? -1.2 : -wind * 1.5; c.rotate(ang);
  if (k === 'goalie') { c.save(); c.translate(6, 22); c.rotate(-ang * .3); c.strokeStyle = '#3b2413'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, -34); c.lineTo(6, 22); c.lineTo(24, 26); c.stroke(); c.strokeStyle = '#e2b26c'; c.lineWidth = 4.4; c.stroke(); c.strokeStyle = '#15151b'; c.lineWidth = 6.4; c.beginPath(); c.moveTo(7, 22); c.lineTo(24, 26); c.stroke(); c.restore(); }
  if (k === 'slugger') { c.save(); c.translate(5, 20); c.rotate(st === 'taunt' ? 1.8 : .5 + Math.sin(g.t * 7) * .1); c.fillStyle = lin(c, -7, 0, 7, 0, '#f1c98a', '#c98a45', '#7e4b1a'); c.beginPath(); c.moveTo(-3, 6); c.lineTo(-3.4, -24); c.quadraticCurveTo(-9, -44, -8, -66); c.quadraticCurveTo(0, -76, 8, -66); c.quadraticCurveTo(9, -44, 3.4, -24); c.lineTo(3, 6); c.closePath(); c.fill(); c.strokeStyle = '#4f2b0c'; c.lineWidth = 1.8; c.stroke(); ell(c, 0, 7, 5, 3, '#8e5822'); c.stroke(); c.restore(); }
  limb(4, 14, 11, 17, -.2); c.restore();
  c.restore();
  if (dizzy && !g.dead) for (let i = 0; i < 4; i++) { const a = g.t * 5 + i * TAU / 4; starPath(ctx, g.x + g.w / 2 + Math.cos(a) * 40, g.y - 26 + Math.sin(a) * 9, 9); ctx.fillStyle = '#ffd94a'; ctx.fill(); ctx.strokeStyle = '#a86a00'; ctx.lineWidth = 1.4; ctx.stroke(); }
}
