'use strict';
/* Sound effects and music, all synthesised: no audio files. */
let AC = null, muted = false, master = null;
function audio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createDynamicsCompressor(); master.connect(AC.destination);
    } catch (e) { AC = null; }
  }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d = .1, type = 'square', vol = .05, slide = 0, delay = 0) {
  if (muted || quiet || !AC) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function noise(d = .2, vol = .06, freq = 1200, delay = 0, q = .8) {
  if (muted || quiet || !AC) return;
  const n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(AC.currentTime + delay);
}
const seq = (notes, d, type, vol, gap) => notes.forEach((f, i) => tone(f, d, type, vol, 0, i * gap));
const sfx = {
  coin() { tone(988, .08, 'square', .04); tone(1319, .18, 'square', .04, 0, .07); },
  jump() { tone(280, .16, 'square', .035, 420); },
  spring() { tone(180, .3, 'triangle', .1, 700); },
  stomp() { tone(220, .14, 'triangle', .1, -120); noise(.08, .05, 500); },
  hurt() { tone(320, .35, 'sawtooth', .05, -240); },
  heart() { seq([523, 659, 784], .12, 'triangle', .07, .08); },
  check() { tone(660, .1, 'triangle', .07); tone(990, .2, 'triangle', .07, 0, .1); },
  pizza() { seq([392, 523, 659, 784, 1047], .14, 'square', .045, .06); tone(1319, .3, 'triangle', .07, 0, .32); },
  ammo() { seq([440, 660], .08, 'triangle', .08, .06); },
  puck() { noise(.06, .22, 2600, 0, 2); tone(170, .07, 'triangle', .1, -60); },
  toss() { noise(.14, .07, 900); },
  bat() { noise(.05, .3, 1700, 0, 3); tone(520, .06, 'triangle', .12, -160); },
  block() { tone(130, .12, 'square', .06, -40); },
  crowd() { noise(1.4, .09, 900, 0, .4); noise(1.1, .06, 1500, .15, .4); },
  horn() { for (const f of [233, 277, 349]) { tone(f, .9, 'sawtooth', .035); } this.crowd(); },
  strike() { seq([392, 392, 784], .16, 'square', .05, .13); this.crowd(); },
  splash() { noise(.4, .12, 700); },
  thud() { tone(90, .3, 'sawtooth', .08, -30); noise(.2, .12, 200); },
  win() { seq([523, 659, 784, 1047, 784, 1047, 1319], .18, 'triangle', .08, .12); },
  lose() { seq([392, 330, 262, 196], .25, 'triangle', .08, .18); },
  tick() { tone(700, .05, 'triangle', .05); },
};

/* Songs: [note, beats] pairs. Bass is chosen per bar from chord roots. */
const N = {}; ['C', 'Cs', 'D', 'Ds', 'E', 'F', 'Fs', 'G', 'Gs', 'A', 'As', 'B'].forEach((n, i) => {
  for (let o = 2; o < 7; o++) N[n + o] = 440 * Math.pow(2, (i - 9) / 12 + o - 4); });
const line = s => s.trim().split(/\s+/).map(t => { const [n, b] = t.split(':'); return [N[n] || 0, +(b || 1)]; });
const SONGS = {
  sunny: { bpm: 148, bar: 4, lead: 'triangle', chords: 'C C F G C Am F G', mel: line(
    'E5 G5 E5 C5 D5:2 G4:2 F5 A5 F5 D5 G5:2 -:2 E5 G5 C6 G5 A5:2 E5:2 F5 E5 D5 C5 D5:2 G4:2') },
  dusk: { bpm: 120, bar: 4, lead: 'triangle', chords: 'Am F C G Am F G Am', mel: line(
    'A4:2 C5 E5 F5:2 E5 C5 G5:2 E5 C5 D5:3 - A4:2 C5 E5 F5:2 A5 F5 G5 F5 E5 D5 A4:3 -') },
  cave: { bpm: 112, bar: 4, lead: 'sine', chords: 'Am Am F F Dm Dm E E', mel: line(
    'E5 - C5 - A4 - B4 C5 A5 - F5 - C5:3 - D5 - F5 - A5 - G5 F5 E5:2 Gs4:2 B4:3 -') },
  // original organ march for the rink
  hockey: { bpm: 156, bar: 4, lead: 'organ', chords: 'C C F G C Am G C', mel: line(
    'C5 C5 E5 G5 C6:2 G5:2 A5 A5 F5 A5 G5:3 - E5 E5 G5 C6 A5:2 E5:2 D5 E5 F5 B4 C5:3 -') },
  // "Take Me Out to the Ball Game" (1908, public domain)
  baseball: { bpm: 176, bar: 3, lead: 'organ', chords: 'C C G G C C G G Am Am Dm Dm D D G G', mel: line(
    'C4:2 C5 A4 G4 E4 G4:3 D4:3 C4:2 C5 A4 G4 E4 G4:3 G4:3 A4 Gs4 A4 E4 F4 G4 A4:2 F4 D4:3 A4:2 A4 A4 B4 C5 D5 B4 A4 G4 E4 D4') },
  boss: { bpm: 168, bar: 4, lead: 'square', chords: 'Am Am F G Am Am F E', mel: line(
    'A4 A4 C5 A4 E5:2 D5 C5 F5 E5 D5 C5 B4:2 G4:2 A4 A4 C5 A4 E5:2 G5 E5 F5 E5 D5 B4 Gs4:2 E4:2') },
};
const CH = { C: ['C3', 'G3', 'E4'], F: ['F3', 'C4', 'A4'], G: ['G3', 'D4', 'B4'], Am: ['A3', 'E4', 'C5'], Dm: ['D3', 'A3', 'F4'], D: ['D3', 'A3', 'Fs4'], E: ['E3', 'B3', 'Gs4'] };
const music = { song: null, i: 0, next: 0, beat: 0, bnext: 0 };
function playSong(name) { const s = SONGS[name] || null; if (music.song === s) return; Object.assign(music, { song: s, i: 0, next: 0, beat: 0, bnext: 0 }); }
setInterval(() => {
  if (!AC || AC.state !== 'running' || muted || !music.song || !(state === 'play' || state === 'map' || state === 'title')) { music.next = music.bnext = 0; return; }
  const s = music.song, spb = 60 / s.bpm, now = AC.currentTime;
  if (!music.next) { music.next = music.bnext = now + .06; music.i = 0; music.beat = 0; }
  while (music.next < now + .2) {
    const [f, b] = s.mel[music.i++ % s.mel.length], dl = music.next - now;
    if (f) { if (s.lead === 'organ') { tone(f, b * spb * .95, 'square', .011, 0, dl); tone(f * 2, b * spb * .9, 'sine', .016, 0, dl); tone(f, b * spb, 'triangle', .022, 0, dl); }
      else tone(f, b * spb * .9, s.lead, s.lead === 'square' ? .013 : .028, 0, dl); }
    music.next += b * spb;
  }
  while (music.bnext < now + .2) {
    const bars = s.chords.split(' '), k = music.beat % s.bar, ch = CH[bars[Math.floor(music.beat / s.bar) % bars.length]], dl = music.bnext - now;
    if (k === 0) tone(N[ch[0]], spb * .9, 'triangle', .04, 0, dl); else { tone(N[ch[1]], spb * .4, 'triangle', .014, 0, dl); tone(N[ch[2]], spb * .4, 'triangle', .012, 0, dl); }
    music.beat++; music.bnext += spb;
  }
}, 60);
