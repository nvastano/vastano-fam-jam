'use strict';
/* Every level is a list of builder calls in tile units (1 tile = 40px).
   The usual ground surface is the top of row 11, so row 10 is where Doopa stands.
   doopa/tests/check-levels.js proves each level can be finished and every prize reached. */
const T = 40, VW = 960, VH = 560, ROWS = 14;

function build(def) {
  const W = def.w, grid = () => Array.from({ length: ROWS }, () => new Array(W).fill(0));
  const L = { def, id: def.id, w: W, name: def.name, th: def.theme, sport: def.sport || null, ice: !!def.ice, isBoss: !!def.boss, bossKind: def.boss || null,
    t: 0, tiles: grid(), lad: grid(), spk: grid(), coins: [], pizzas: [], hearts: [], checks: [], signs: [], plats: [], ladders: [],
    walkers: [], flyers: [], movers: [], springs: [], shooters: [], ammo: [], targets: [], shots: [], foes: [], rocks: [], waves: [],
    start: { x: 2, y: 10 }, flag: null, boss: null, maxX: W * T };
  const mid = v => (v + .5) * T;
  const top = x => { for (let r = 0; r < ROWS; r++) if (L.tiles[r][Math.floor(x)] === 1) return r; return 11; };
  let ph = 0; const phase = () => (ph += 1.7) % 6.28;
  const b = {
    start(x, y) { L.start = { x, y }; },
    ground(x1, x2, t = 11) { for (let c = x1; c <= x2; c++) for (let r = t; r < ROWS; r++) L.tiles[r][c] = 1; },
    crate(x, y, w = 1, h = 1) { for (let r = y; r < y + h; r++) for (let c = x; c < x + w; c++) L.tiles[r][c] = 2; },
    pl(x, y, len) { L.plats.push({ x, y, len }); for (let c = x; c < x + len; c++) if (!L.tiles[y][c]) L.tiles[y][c] = 3; },
    ladder(x, y1, y2) { L.ladders.push({ x, y1, y2 }); for (let r = y1; r <= y2; r++) L.lad[r][x] = 1; },
    spikes(x1, x2, y) { for (let c = x1; c <= x2; c++) L.spk[y || top(c) - 1][c] = 1; },
    coin(x, y) { L.coins.push({ x: mid(x), y: mid(y), got: false, ph: phase() }); },
    coins(x1, x2, y) { for (let c = x1; c <= x2; c++) b.coin(c, y); },
    arc(xc, base, n = 5, h = 2) { for (let i = 0; i < n; i++) { const m = (n - 1) / 2, d = m ? (i - m) / m : 0; b.coin(xc + (i - m), base - h * (1 - d * d)); } },
    pizza(x, y) { L.pizzas.push({ x: mid(x), y: mid(y), got: false, ph: phase(), hidden: false }); return L.pizzas[L.pizzas.length - 1]; },
    heart(x, y) { L.hearts.push({ x: mid(x), y: mid(y), got: false }); },
    check(x) { L.checks.push({ x: x * T, y: top(x) * T, on: false, n: L.checks.length }); },
    sign(x, text, alt) { L.signs.push({ x: mid(x), y: top(x) * T, text, alt }); },
    // walkers and flyers follow fixed routes, so where they are depends only on level time
    walker(kind, x, x1, x2, v = 46) { const y = top(x1) * T; L.walkers.push({ kind, w: 36, h: 28, x: x * T, y: y - 28, x1: x1 * T, len: (x2 + 1) * T - 36 - x1 * T, off: (x - x1) * T, v, dir: 1, dead: 0 }); },
    snail(x, x1, x2) { b.walker('snail', x, x1, x2); },
    flyer(kind, x, y, range, amp) { L.flyers.push({ kind, cx: x * T, by: y * T, range: range * T, amp: amp * T, w: 32, h: 26, x: x * T, y: y * T, ph: phase(), dead: 0, dir: 1 }); },
    bee(x, y, range, amp) { b.flyer('bee', x, y, range, amp); },
    // moving platforms: glide from (x,y) by (dx,dy) tiles and back
    mover(kind, x, y, w, dx, dy, period, p = 0) { L.movers.push({ kind, bx: x * T, by: y * T, w: w * T, dx: dx * T, dy: dy * T, period, p, x: x * T, y: y * T, vx: 0, vy: 0 }); },
    spring(x) { L.springs.push({ x: x * T, y: top(x) * T, w: 44, squash: 0 }); },
    // fires a puck or baseball along the ground to the left
    shooter(x, kind, range = 10, period = 2.6, p = 0) { const y = top(x) * T; let r = 1; while (r < range && L.tiles[y / T - 1][x - r] === 0 && L.tiles[y / T][x - r] === 1) r++;
      L.shooters.push({ kind, x: x * T, y: y - 44, w: 40, h: 44, reach: r * T, v: 270, period, p, dead: 0, fired: -1 }); },
    ammo(x) { L.ammo.push({ x: mid(x), y: top(x) * T, got: 0 }); },
    // hit it with a puck or ball and a pizza pops out
    target(x, px, py) { const y = top(x) * T, z = b.pizza(px, py); z.hidden = true; L.targets.push({ x: x * T, y: y - 60, w: 48, h: 60, hit: 0, pizza: z }); },
    boss(x) { const hp = { goalie: 4, slugger: 3, king: 6 }[def.boss];
      L.boss = { kind: def.boss, x: x * T, y: 11 * T - 88, w: 96, h: 88, hp, max: hp, vx: 0, vy: 0, state: def.boss === 'king' ? 'walk' : 'guard', timer: 2.4, inv: 0, face: -1, dead: 0, t: 0, rockT: 2, n: 0, done: false }; },
    wall(x) { L.maxX = x * T; },
    flag(x) { L.flag = { x: x * T, y: top(x) * T }; },
  };
  def.build(b);
  L.coinTotal = L.coins.length; L.pizzaTotal = L.pizzas.length; L.hasAmmo = L.ammo.length > 0 || L.isBoss;
  return L;
}

const THEMES = {
  meadow: { bg: 'meadow', mat: 'grass', plank: 'wood', sky: ['#3f9fe8', '#9fdcf9', '#fff3d2'], g: ['#a4693a', '#5d3518'], cap: ['#8be05a', '#3b9a35'], pit: 'water', water: '#3aa3d8', amb: 'pollen', song: 'sunny', haze: '#d9f3ff' },
  forest: { bg: 'forest', mat: 'grass', plank: 'wood', sky: ['#5b3a7a', '#ef7a54', '#ffd98f'], g: ['#7c4a2c', '#3d2013'], cap: ['#f0a63a', '#a8571b'], amb: 'leaves', song: 'dusk', haze: '#ffb27a' },
  night: { bg: 'night', mat: 'grass', plank: 'wood', sky: ['#070b2c', '#1f2566', '#5a4aa0'], g: ['#453f7d', '#1c183f'], cap: ['#8f86ff', '#4438a8'], amb: 'fireflies', song: 'dusk', haze: '#4b4694' },
  pond: { bg: 'pond', mat: 'ice', plank: 'stick', sky: ['#33427f', '#8c8fd0', '#ffc9b8'], g: ['#bfe6f7', '#4a86b8'], cap: ['#ffffff', '#cdefff'], pit: 'water', water: '#1f5c8f', amb: 'snow', song: 'hockey', haze: '#cfd4f2' },
  rink: { bg: 'rink', mat: 'rink', plank: 'stick', sky: ['#0b1226', '#1b2b4d', '#3a5680'], g: ['#ffffff', '#c9d6e4'], cap: ['#ffffff', '#d5f0ff'], amb: 'none', song: 'hockey', haze: '#24375c' },
  cave: { bg: 'cave', mat: 'crystal', plank: 'wood', sky: ['#081522', '#12314a', '#1f5a6e'], g: ['#4c5472', '#1c2136'], cap: ['#7ff4e4', '#249a94'], amb: 'sparkle', song: 'cave', haze: '#1d4a60' },
  sandlot: { bg: 'sandlot', mat: 'clay', plank: 'bat', sky: ['#4aa6ea', '#b5e2f5', '#fff0c9'], g: ['#b86a3c', '#6b3519'], cap: ['#e0985f', '#b8683a'], amb: 'pollen', song: 'baseball', haze: '#e4f1ea' },
  ballpark: { bg: 'ballpark', mat: 'turf', plank: 'bat', sky: ['#0a1130', '#20306b', '#59589c'], g: ['#a24b3a', '#5a231d'], cap: ['#6fd05a', '#2f8a3a'], amb: 'moths', song: 'baseball', haze: '#2b3a72' },
  cloud: { bg: 'cloud', mat: 'cloud', plank: 'candy', sky: ['#f58ec4', '#ffc7de', '#fff6e8'], g: ['#ffffff', '#cdbdf0'], cap: ['#ffffff', '#f0e6ff'], amb: 'petals', song: 'sunny', haze: '#ffe3f0' },
  volcano: { bg: 'volcano', mat: 'cheese', plank: 'wood', sky: ['#3b0f2a', '#a8322a', '#ffab45'], g: ['#d9964a', '#7a3f17'], cap: ['#ffe27a', '#f3ad2c'], pit: 'cheese', water: '#ffb52e', amb: 'embers', song: 'cave', haze: '#e2643a' },
  castle: { bg: 'castle', mat: 'stone', plank: 'wood', sky: ['#1a0b22', '#41173f', '#7a2b4d'], g: ['#6b5c78', '#2e2438'], cap: ['#e0465f', '#8b1f3c'], amb: 'embers', song: 'boss', haze: '#4a1d45' },
};

const LEVELS = [
  { id: 'meadow', name: 'Sunny Meadow', theme: THEMES.meadow, w: 86, build(b) {
    b.start(2, 10);
    b.ground(0, 17);
    b.sign(3, 'Run: ← →', 'Run: ◀ ▶'); b.sign(9, 'Jump: SPACE', 'Tap JUMP!');
    b.coins(5, 8, 10);
    b.crate(13, 10); b.arc(13, 9, 5, 2);
    b.ground(21, 40); b.arc(19, 9, 3, 1.5);
    b.check(24);
    b.spikes(29, 30); b.arc(29.5, 9, 4, 2);
    b.pl(33, 9, 4); b.coins(33, 36, 8);
    b.ground(44, 70); b.arc(42, 9, 3, 1.5);
    b.sign(46, 'Climb: ▲ ▼');
    b.pl(48, 6, 7); b.ladder(49, 6, 10); b.coins(48, 54, 5);
    b.check(56);
    b.crate(58, 9, 1, 2); b.arc(58, 8, 5, 2);
    b.snail(63, 60, 68); b.heart(66, 8);
    b.ground(74, 85); b.arc(72, 9, 3, 1.5);
    b.coins(76, 80, 10);
    b.pizza(51, 4); b.pizza(35, 7); b.pizza(78, 8);
    b.flag(82);
  } },
  { id: 'forest', name: 'Sunset Forest', theme: THEMES.forest, w: 100, build(b) {
    b.start(2, 10);
    b.ground(0, 19);
    b.coins(5, 8, 10);
    b.spikes(11, 12); b.arc(11.5, 9, 4, 2.2);
    b.crate(16, 9, 1, 2); b.arc(16, 8, 5, 2);
    b.ground(23, 44); b.arc(21, 9, 3, 1.5);
    b.check(25);
    b.snail(28, 26, 36); b.coins(27, 35, 10);
    b.pl(38, 8, 5); b.ladder(39, 8, 10); b.coins(38, 42, 7);
    b.ground(48, 74); b.arc(46, 9, 3, 1.5);
    b.check(50);
    b.crate(53, 10); b.crate(54, 9, 1, 2); b.crate(55, 8, 1, 3);
    b.coin(53, 9); b.coin(54, 8); b.coin(55, 7);
    b.spikes(58, 60); b.arc(59, 9, 5, 2.5);
    b.snail(63, 62, 66); b.heart(65, 8);
    b.pl(68, 5, 5); b.ladder(69, 5, 10); b.coins(68, 72, 4);
    b.ground(78, 99); b.arc(76, 9, 3, 1.5);
    b.check(80);
    b.snail(83, 81, 90); b.coins(82, 88, 10);
    b.heart(86, 8);
    b.pizza(41, 5); b.pizza(70, 3); b.pizza(88, 7);
    b.flag(95);
  } },
  { id: 'pond', name: 'Frozen Pond', theme: THEMES.pond, sport: 'hockey', ice: true, w: 118, build(b) {
    b.start(2, 10);
    b.ground(0, 22);
    b.sign(4, 'Ice is slippery!'); b.coins(6, 9, 10);
    b.ammo(11); b.sign(13, 'Shoot pucks: F', 'Tap SHOOT!');
    b.walker('penguin', 18, 16, 21, 60);
    b.arc(25.5, 9, 5, 1.5); b.mover('floe', 23.3, 11, 3, 2.4, 0, 5);
    b.ground(29, 48); b.check(30);
    b.crate(34, 10); b.arc(34, 9, 5, 2);
    b.spikes(38, 39); b.arc(38.5, 9, 4, 2.2);
    b.pl(41, 8, 5); b.ladder(42, 8, 10); b.coins(41, 45, 7); b.pizza(45, 5);
    b.walker('penguin', 45, 43, 47, 60);
    b.ground(52, 74); b.arc(50, 9, 3, 1.5); b.check(53);
    b.ammo(55); b.coins(56, 60, 10); b.sign(57, 'Score for a pizza!'); b.target(63, 63, 7);
    b.ground(68, 74, 10); b.coins(68, 73, 9); b.flyer('bird', 71, 6.3, 3, .6);
    b.mover('floe', 75.3, 11, 3, 2.2, 0, 5); b.pl(81, 10, 2); b.coin(81, 8); b.coin(82, 8); b.coin(77, 9); b.coin(78.5, 8.5);
    b.ground(86, 117); b.arc(84, 8.5, 3, 1); b.check(87);
    b.arc(91, 9, 4, 1.6); b.heart(95, 8); b.shooter(100, 'puck', 10, 2.8);
    b.pl(103, 7, 5); b.ladder(104, 7, 10); b.coins(103, 107, 6); b.pizza(107, 4);
    b.coins(106, 110, 10);
    b.flag(113);
  } },
  { id: 'rink', name: 'The Big Rink', theme: THEMES.rink, sport: 'hockey', ice: true, w: 124, build(b) {
    b.start(2, 10);
    b.ground(0, 46);
    b.ammo(5); b.coins(7, 11, 10); b.target(14, 14, 7);
    b.walker('penguin', 18, 17, 24, 70); b.arc(20.5, 9, 5, 1.8);
    b.sign(26, 'Hop on for a ride!');
    b.mover('zamboni', 28, 9, 3.6, 7.5, 0, 9);
    b.pl(33, 6, 7); b.coins(33, 39, 5); b.pizza(36, 3);
    b.spikes(42, 43); b.arc(42.5, 9, 4, 2.2);
    b.ground(50, 72); b.arc(48, 9, 3, 1.5); b.check(51);
    b.arc(55, 9, 3, 1.6); b.arc(60, 9, 3, 1.6); b.shooter(64, 'puck', 11, 2.5);
    b.crate(67, 10); b.crate(68, 9, 1, 2); b.crate(69, 8, 1, 3); b.coin(67, 9); b.coin(68, 8); b.coin(69, 7);
    b.ground(76, 98); b.arc(74, 9, 3, 1.5); b.check(77);
    b.walker('penguin', 80, 79, 85, 70); b.walker('penguin', 90, 87, 93, 80); b.coins(79, 81, 10);
    b.pl(82, 8, 4); b.ladder(83, 8, 10); b.coins(82, 85, 7);
    b.pl(88, 6, 5); b.coins(88, 92, 5); b.pizza(92, 3); b.heart(89, 9);
    b.spikes(95, 96); b.arc(95.5, 9, 4, 2.2);
    b.mover('puck', 99.3, 10, 2.5, 3.8, 0, 4.6); b.arc(102, 8.5, 5, 1);
    b.ground(106, 123); b.check(107);
    b.flyer('bird', 111, 7, 3, .7); b.coins(109, 115, 10); b.pizza(113, 7);
    b.flag(118);
  } },
  { id: 'goalie', name: 'Goalie Gerald', theme: THEMES.rink, sport: 'hockey', ice: true, w: 24, boss: 'goalie', build(b) {
    b.start(3, 10);
    b.ground(0, 23);
    b.pl(3, 8, 4); b.ladder(4, 8, 10); b.coins(3, 6, 7);
    b.pl(10, 8, 4); b.coins(10, 13, 7); b.pizza(8, 5); b.heart(12, 7);
    b.wall(15.6); b.boss(18);
  } },
  { id: 'night', name: 'Moonlight Mountains', theme: THEMES.night, w: 112, build(b) {
    b.start(2, 10);
    b.ground(0, 12);
    b.sign(3, 'Hop on bees!');
    b.coins(5, 9, 10);
    b.pl(14, 10, 2); b.coin(14, 8); b.coin(15, 8);
    b.ground(17, 30); b.check(18);
    b.pl(20, 9, 3); b.coins(20, 22, 8);
    b.bee(24, 7.5, 3, .6);
    b.spikes(26, 27); b.arc(26.5, 9, 4, 2.2);
    b.pl(32, 10, 2); b.pl(35, 9, 2); b.coin(32, 9); b.coin(35, 8);
    b.ground(38, 62);
    b.pl(42, 4, 6); b.ladder(43, 4, 10); b.coins(42, 47, 3);
    b.pl(48, 6, 3); b.pl(52, 8, 3); b.coins(48, 50, 5); b.coins(52, 54, 7);
    b.check(40);
    b.crate(56, 9, 1, 2); b.arc(56, 8, 5, 2);
    b.spikes(59, 60); b.arc(59.5, 9, 4, 2.2);
    b.pl(64, 10, 2); b.coin(64, 8); b.coin(65, 8);
    b.ground(67, 87); b.check(68);
    b.snail(70, 69, 76); b.bee(78, 7, 3, .7);
    b.pl(72, 7, 4); b.ladder(73, 7, 10); b.coins(72, 75, 6);
    b.crate(80, 10); b.crate(81, 9, 1, 2); b.coin(80, 9); b.coin(81, 8);
    b.heart(84, 8);
    b.pl(89, 10, 2); b.pl(92, 9, 2); b.coin(89, 8); b.coin(92, 7);
    b.ground(95, 111); b.check(96);
    b.bee(99, 7.5, 3, .6); b.coins(98, 103, 10);
    b.pizza(45, 2); b.pizza(33, 7); b.pizza(74, 5); b.pizza(103, 7);
    b.flag(107);
  } },
  { id: 'sandlot', name: 'The Sandlot', theme: THEMES.sandlot, sport: 'baseball', w: 120, build(b) {
    b.start(2, 10);
    b.ground(0, 30);
    b.sign(3, 'Run the bases!'); b.coins(5, 8, 10);
    b.ammo(9); b.sign(11, 'Throw: F', 'Tap THROW!');
    b.walker('gopher', 15, 13, 19); b.sign(20, 'Bouncy glove!');
    b.spring(22); b.pl(24, 5, 6); b.coins(24, 29, 4); b.pizza(28, 2); b.coins(25, 28, 10);
    b.ground(34, 56); b.arc(32, 9, 3, 1.5); b.check(35);
    b.arc(39, 9, 3, 1.6); b.arc(44, 9, 3, 1.6); b.shooter(48, 'ball', 11, 2.7);
    b.crate(52, 9, 1, 2); b.arc(52, 8, 5, 2);
    b.ground(60, 84); b.arc(58, 9, 3, 1.5); b.check(61);
    b.ammo(63); b.coins(64, 67, 10); b.sign(65, 'Hit the target!'); b.target(70, 70, 7);
    b.spikes(73, 75); b.arc(74, 9, 5, 2.5);
    b.bee(77, 6.5, 2.5, .6);
    b.pl(79, 8, 4); b.ladder(80, 8, 10); b.coins(79, 82, 7);
    b.pl(86, 9, 3); b.coins(86, 88, 8);
    b.ground(90, 119); b.check(91);
    b.walker('gopher', 94, 93, 98); b.heart(96, 8);
    b.arc(101, 9, 3, 1.6); b.shooter(105, 'ball', 6, 2.6);
    b.spring(108); b.pl(110, 5, 4); b.coins(110, 113, 4); b.pizza(112, 2); b.coins(110, 113, 10);
    b.flag(116);
  } },
  { id: 'ballpark', name: 'Big League Ballpark', theme: THEMES.ballpark, sport: 'baseball', w: 128, build(b) {
    b.start(2, 10);
    b.ground(0, 20); b.coins(4, 7, 10);
    b.arc(11, 9, 3, 1.6); b.shooter(16, 'ball', 9, 2.5);
    b.ground(24, 30); b.arc(22, 9, 3, 1.5); b.coins(26, 29, 10);
    b.ground(31, 35, 10); b.coins(31, 34, 9); b.ground(36, 41, 9); b.coins(36, 40, 8); b.pizza(38, 6);
    b.ground(42, 50); b.check(43); b.walker('gopher', 45, 44, 47);
    b.spring(49); b.pl(51, 5, 6); b.coins(51, 56, 4); b.pizza(54, 2);
    b.pl(58, 7, 3); b.coins(58, 60, 6);
    b.ground(61, 86); b.check(62);
    b.ammo(64); b.walker('gopher', 67, 66, 71); b.target(74, 74, 7); b.coins(66, 72, 10);
    b.shooter(80, 'ball', 5, 2.4); b.arc(77, 8.5, 3, 1.2);
    b.pl(82, 8, 4); b.ladder(83, 8, 10); b.coins(82, 85, 7); b.heart(85, 10);
    b.mover('ball', 87.3, 10, 2.5, 3.8, 0, 4.6); b.arc(90, 8.5, 5, 1);
    b.ground(94, 127); b.check(95);
    b.bee(99, 7, 3, .6); b.coins(97, 100, 10);
    b.spikes(102, 104); b.arc(103, 9, 5, 2.5);
    b.pl(107, 8, 4); b.ladder(108, 8, 10); b.coins(107, 110, 7); b.pl(112, 6, 4); b.coins(112, 115, 5); b.pizza(114, 3);
    b.shooter(119, 'ball', 9, 2.6); b.coins(110, 116, 10);
    b.flag(123);
  } },
  { id: 'slugger', name: 'Slugger Gerald', theme: THEMES.ballpark, sport: 'baseball', w: 24, boss: 'slugger', build(b) {
    b.start(3, 10);
    b.ground(0, 23);
    b.pl(2, 8, 4); b.ladder(3, 8, 10); b.coins(2, 5, 7);
    b.pl(9, 8, 4); b.coins(9, 12, 7); b.pizza(7, 5); b.heart(11, 7);
    b.wall(15); b.boss(18);
  } },
  { id: 'cave', name: 'Crystal Caves', theme: THEMES.cave, w: 116, build(b) {
    b.start(2, 10);
    b.ground(0, 14); b.coins(4, 8, 10);
    b.spikes(10, 11); b.arc(10.5, 9, 4, 2.2);
    b.ground(18, 38); b.arc(16, 9, 3, 1.5); b.check(19);
    b.crate(22, 9, 1, 2); b.crate(25, 9, 1, 2); b.arc(22, 8, 3, 1.5); b.arc(25, 8, 3, 1.5);
    b.snail(28, 27, 35); b.coins(28, 34, 10);
    b.pl(31, 7, 4); b.ladder(31, 7, 10); b.coins(31, 34, 6);
    b.ground(42, 70); b.arc(40, 9, 3, 1.5); b.check(43);
    b.bee(48, 7, 3, .6);
    b.spikes(50, 52); b.arc(51, 9, 5, 2.5);
    b.pl(55, 9, 3); b.pl(59, 8, 3); b.pl(63, 9, 3); b.coins(55, 57, 8); b.coins(59, 61, 7); b.coins(63, 65, 8);
    b.crate(66, 10); b.crate(67, 9, 1, 2); b.crate(68, 8, 1, 3); b.coin(66, 9); b.coin(67, 8); b.coin(68, 7);
    b.ground(74, 96); b.arc(72, 9, 3, 1.5); b.check(75);
    b.snail(78, 77, 84);
    b.pl(80, 7, 4); b.ladder(81, 7, 10); b.coins(80, 83, 6);
    b.spikes(86, 87); b.arc(86.5, 9, 4, 2.2);
    b.heart(90, 8); b.bee(90, 7, 3, .7);
    b.ground(100, 115); b.arc(98, 9, 3, 1.5); b.check(101);
    b.coins(103, 108, 10); b.bee(106, 7.5, 3, .6);
    b.pizza(33, 5); b.pizza(60, 6); b.pizza(82, 5);
    b.flag(112);
  } },
  { id: 'cloud', name: 'Cloud Kingdom', theme: THEMES.cloud, w: 120, build(b) {
    b.start(2, 10);
    b.ground(0, 10); b.sign(3, 'Watch your step!'); b.coins(4, 8, 10);
    b.pl(12, 10, 2); b.pl(15, 9, 2); b.pl(18, 10, 2);
    b.coin(12, 8); b.coin(13, 8); b.coin(15, 7); b.coin(16, 7); b.coin(18, 8); b.coin(19, 8);
    b.ground(21, 34); b.check(22);
    b.bee(26, 7.5, 3, .7); b.bee(31, 8, 2.5, .6); b.coins(24, 32, 10);
    b.spikes(28, 29); b.arc(28.5, 9, 4, 2.2);
    b.pl(36, 9, 3); b.coins(36, 38, 8);
    b.ground(40, 58); b.check(41);
    b.pl(44, 5, 6); b.ladder(45, 5, 10); b.coins(44, 49, 4); b.bee(52, 6, 3, .8);
    b.pl(51, 7, 3); b.coins(51, 53, 6);
    b.snail(55, 53, 57);
    b.ground(62, 80); b.arc(60, 9, 3, 1.5); b.check(63);
    b.crate(66, 10); b.crate(67, 9, 1, 2); b.coin(66, 9); b.coin(67, 8);
    b.spikes(70, 72); b.arc(71, 9, 5, 2.5);
    b.heart(74, 8); b.snail(76, 74, 79);
    b.pl(82, 10, 2); b.pl(85, 9, 2); b.coin(82, 8); b.coin(83, 8); b.coin(85, 7); b.coin(86, 7);
    b.ground(87, 119); b.check(88);
    b.bee(92, 7, 3, .7); b.bee(100, 7.5, 3, .6);
    b.pl(95, 7, 4); b.ladder(96, 7, 10); b.coins(95, 98, 6);
    b.spikes(102, 103); b.arc(102.5, 9, 4, 2.2); b.coins(105, 110, 10);
    b.pizza(46, 2); b.pizza(84, 6); b.pizza(97, 5);
    b.flag(115);
  } },
  { id: 'volcano', name: 'Cheesy Volcano', theme: THEMES.volcano, w: 122, build(b) {
    b.start(2, 10);
    b.ground(0, 12); b.sign(4, 'Hot cheese! Jump!'); b.coins(6, 10, 10);
    b.ground(16, 30); b.arc(14, 9, 3, 1.5); b.check(17);
    b.walker('tomato', 20, 19, 25, 60); b.coins(19, 25, 10);
    b.spikes(27, 28); b.arc(27.5, 9, 4, 2.2);
    b.mover('slice', 31.3, 11, 2.6, 2, 0, 4.4); b.pl(37, 10, 2); b.coin(37, 8); b.coin(38, 8); b.pizza(34.5, 7);
    b.ground(41, 58); b.check(42);
    b.spring(45); b.pl(47, 5, 5); b.coins(47, 51, 4); b.pizza(49, 2);
    b.walker('tomato', 50, 48, 56, 70); b.coins(49, 54, 10);
    b.pl(60, 10, 2); b.pl(63, 8, 2); b.pl(66, 10, 2); b.coin(60, 8); b.coin(61, 8); b.coin(63, 6); b.coin(64, 6); b.coin(66, 8); b.coin(67, 8); b.pizza(63.5, 5);
    b.ground(70, 90); b.check(71);
    b.crate(74, 10); b.crate(75, 9, 1, 2); b.crate(76, 8, 1, 3); b.coin(74, 9); b.coin(75, 8); b.coin(76, 7);
    b.walker('tomato', 80, 78, 86, 70); b.bee(83, 7, 3, .7); b.heart(82, 8);
    b.spikes(87, 88); b.arc(87.5, 9, 4, 2.2);
    b.mover('slice', 91.3, 10, 2.6, 0, -4, 5); b.pl(95, 6, 4); b.coins(95, 98, 5); b.pizza(97, 3);
    b.ground(100, 121); b.check(101); b.pizza(105, 7);
    b.bee(106, 7.5, 3, .6); b.coins(103, 112, 10);
    b.flag(117);
  } },
  { id: 'castle', name: "Gerald's Castle", theme: THEMES.castle, w: 24, boss: 'king', build(b) {
    b.start(2, 10);
    b.ground(0, 23);
    b.pl(2, 9, 4); b.pl(18, 9, 4); b.pl(10, 8, 4); b.ladder(11, 8, 10);
    b.coins(2, 5, 8); b.coins(18, 21, 8); b.coins(10, 13, 7);
    b.heart(12, 7); b.pizza(11, 5); b.ammo(1); b.ammo(22);
    b.boss(18);
  } },
];
