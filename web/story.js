// Shot plan "Ibu yang Menjual Air Hujan" — kit ricksclips-style-kit, cerita+komposisi bikinan sendiri.
// VO Speko Puck 15 kalimat, timing diskala atempo 1.38 di mix. 30 fps.
export const FPS = 30, TOTAL = 2014, DECK = 0;
const SENT = [5, 132, 277, 407, 550, 682, 808, 945, 1066, 1191, 1308, 1448, 1591, 1750, 1863];
const SCENE = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7];
const LIGHT = ['noon', 'noon', 'dawn', 'dawn', 'day', 'day', 'day', 'day', 'night', 'night', 'day', 'day', 'rain', 'rain', 'morning'];
export const SHOTS = [];
SENT.forEach((a, i) => {
  const b = (i + 1 < SENT.length ? SENT[i + 1] : TOTAL) - 1;
  const mid = Math.floor((a + b) / 2);
  SHOTS.push({ id: `s${i}a`, sent: i, scene: SCENE[i], half: 0, a: i === 0 ? 0 : a, b: mid, light: LIGHT[i] });
  SHOTS.push({ id: `s${i}b`, sent: i, scene: SCENE[i], half: 1, a: mid + 1, b, light: LIGHT[i] });
});
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const sentT = (f, i) => clamp((f - SENT[i]) / (((i + 1 < SENT.length ? SENT[i + 1] : TOTAL)) - SENT[i]));

// ---------- lights ----------
export const LIGHTS = {
  noon: { az: 95, el: 62, sky: '#ffe9c4', ground: '#a8895a', hemi: 1.25, sun: '#fff3d8', sunI: 2.7, fog: '#f2e3c2', fogNear: 55, fogFar: 620, skyTop: '#4a9be0', skyHor: '#f7e7c3', sat: 1.12, vig: 0.18, shadowExt: 16 },
  dawn: { az: 18, el: 12, sky: '#f2c9b8', ground: '#7a5c4a', hemi: 1.1, sun: '#ffb98a', sunI: 2.6, fog: '#f0c9a8', fogNear: 48, fogFar: 560, skyTop: '#7a7fc0', skyHor: '#ffc9a0', sunDisc: '#fff0c8', sunSize: 0.004, sat: 1.12, gain: '#fff0e0', vig: 0.22, shadowExt: 16 },
  day: { az: 135, el: 48, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.18, sun: '#fff1dc', sunI: 2.55, fog: '#cadcf0', fogNear: 60, fogFar: 700, skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, vig: 0.2, shadowExt: 16 },
  morning: { az: 40, el: 30, sky: '#d8ecf7', ground: '#8a9a62', hemi: 1.22, sun: '#fff6dc', sunI: 2.6, fog: '#d8ecd8', fogNear: 60, fogFar: 700, skyTop: '#4a9be0', skyHor: '#e2f2d8', sat: 1.14, vig: 0.18, shadowExt: 16 },
  night: { az: 210, el: 38, sky: '#5a6fb8', ground: '#2e3550', hemi: 1.05, sun: '#b8c8ff', sunI: 1.5, fog: '#3d4a7a', fogNear: 34, fogFar: 420, skyTop: '#1e2a5e', skyHor: '#5a6fb8', sunDisc: '#f4f6ff', sunSize: 0.003, sat: 1.08, lift: '#0a0e24', vig: 0.3, shadowExt: 14 },
  rain: { az: 200, el: 42, sky: '#6a7fc0', ground: '#33405e', hemi: 1.12, sun: '#c8d4ff', sunI: 1.35, fog: '#4a5a8a', fogNear: 30, fogFar: 380, skyTop: '#26336e', skyHor: '#6a7fc0', sat: 1.1, lift: '#0a1028', vig: 0.28, shadowExt: 14 },
};
export const lightFor = (S, f) => ({ ...LIGHTS[S.light] });

// ---------- cameras: [posA, lookA, fovA, posB, lookB, fovB] per sentence-half ----------
const CAM = {
  s0a: [[-30.6, 1.9, 4.6], [-32.4, 1.55, -1.4], 40, [-31.2, 2.2, 6.4], [-32.2, 1.5, -1.2], 44],
  s0b: [[-34.8, 2.6, 7.6], [-31.6, 1.4, -1.0], 46, [-33.4, 2.3, 8.6], [-30.8, 1.3, -0.6], 46],
  s1a: [[-29.8, 1.8, 5.2], [-28.6, 1.3, -0.4], 42, [-27.0, 2.1, 6.2], [-27.3, 1.25, 0.4], 44],
  s1b: [[-25.6, 1.6, 4.4], [-27.2, 1.35, 0.2], 40, [-26.2, 2.8, 7.8], [-29.5, 1.2, -1.2], 47],
  s2a: [[-13.6, 2.0, 5.0], [-16.0, 1.5, -1.6], 42, [-14.2, 2.4, 6.6], [-16.0, 1.45, -1.6], 44],
  s2b: [[-18.6, 2.7, 6.8], [-15.9, 1.5, -1.8], 45, [-17.8, 2.3, 7.8], [-15.6, 1.4, -2.2], 46],
  s3a: [[-14.0, 1.7, 3.6], [-16.1, 1.6, -1.6], 38, [-14.8, 1.9, 4.8], [-16.0, 1.5, -1.6], 41],
  s3b: [[-18.8, 3.0, 7.4], [-15.4, 1.5, -2.4], 46, [-18.0, 2.6, 8.4], [-14.8, 1.4, -2.8], 47],
  s4a: [[2.6, 1.9, 5.4], [0.2, 1.4, -1.2], 42, [3.2, 2.2, 6.6], [-0.2, 1.35, -1.4], 44],
  s4b: [[-3.4, 2.4, 7.0], [0.4, 1.35, -1.4], 45, [-2.6, 2.1, 8.0], [0.8, 1.3, -1.6], 46],
  s5a: [[4.8, 2.8, 9.5], [-0.6, 1.2, -1.2], 47, [3.6, 2.5, 10.5], [-1.2, 1.15, -1.4], 47],
  s5b: [[-5.2, 2.2, 8.6], [0.6, 1.2, -1.4], 46, [-4.2, 2.6, 9.6], [1.2, 1.15, -1.6], 47],
  s6a: [[18.6, 2.1, 6.2], [15.8, 1.5, -0.2], 44, [17.8, 2.4, 7.4], [15.4, 1.45, -0.4], 45],
  s6b: [[12.6, 2.5, 7.8], [16.2, 1.4, -0.4], 46, [13.4, 2.2, 8.8], [16.8, 1.35, -0.6], 46],
  s7a: [[19.4, 1.9, 5.0], [17.2, 1.45, -1.2], 42, [18.8, 2.2, 6.2], [17.0, 1.4, -1.4], 44],
  s7b: [[15.2, 1.8, 4.2], [17.1, 1.5, -1.2], 40, [15.8, 2.4, 6.4], [17.2, 1.4, -1.6], 44],
  s8a: [[34.6, 3.4, 6.4], [31.6, 2.6, -1.4], 44, [33.8, 3.1, 7.6], [31.4, 2.4, -1.6], 45],
  s8b: [[28.6, 2.6, 7.2], [31.8, 2.5, -1.6], 45, [29.4, 3.0, 8.2], [31.9, 2.4, -1.8], 46],
  s9a: [[35.8, 3.2, 5.6], [34.0, 3.4, -4.6], 42, [35.0, 2.9, 6.8], [33.6, 3.2, -4.8], 44],
  s9b: [[31.2, 2.4, 6.6], [34.2, 3.0, -4.8], 45, [32.0, 2.8, 7.8], [34.4, 2.8, -5.0], 46],
  s10a: [[50.4, 1.9, 4.8], [48.0, 1.5, -1.4], 41, [49.8, 2.2, 6.0], [47.9, 1.45, -1.5], 43],
  s10b: [[45.6, 2.4, 7.2], [48.2, 1.4, -1.5], 45, [46.4, 2.1, 8.2], [48.4, 1.35, -1.7], 46],
  s11a: [[50.8, 2.6, 8.4], [47.6, 1.3, -1.4], 46, [49.8, 2.3, 9.4], [47.2, 1.25, -1.6], 47],
  s11b: [[45.4, 2.2, 8.0], [48.4, 1.3, -1.5], 46, [46.2, 2.6, 9.0], [48.8, 1.25, -1.7], 47],
  s12a: [[66.6, 2.4, 7.6], [63.8, 1.5, -1.0], 45, [65.8, 2.1, 8.6], [63.4, 1.4, -1.2], 46],
  s12b: [[60.8, 2.8, 8.8], [64.2, 1.4, -1.2], 46, [61.6, 2.4, 9.8], [64.6, 1.35, -1.4], 47],
  s13a: [[67.2, 2.2, 8.2], [63.6, 1.35, -0.8], 46, [66.4, 2.6, 9.2], [63.2, 1.3, -1.0], 47],
  s13b: [[61.4, 2.0, 7.4], [64.6, 1.4, -1.4], 45, [62.2, 2.4, 8.4], [64.8, 1.35, -1.6], 46],
  s14a: [[82.4, 1.9, 4.8], [80.0, 1.55, -1.3], 41, [81.8, 2.2, 6.2], [79.9, 1.5, -1.4], 43],
  s14b: [[77.4, 2.6, 8.0], [80.4, 1.4, -1.4], 46, [78.2, 2.3, 9.2], [80.7, 1.35, -1.6], 47],
};
export const camAt = (f) => {
  const S = shotAt(f), c = CAM[S.id];
  const t = smooth(ramp(f, S.a, S.b));
  const pos = lerp3(c[0], c[3], t), look = lerp3(c[1], c[4], t);
  // handheld creep, never parked
  pos[0] += Math.sin(f * 0.021) * 0.05; pos[1] += Math.sin(f * 0.017 + 2) * 0.035;
  return { pos, look, fov: lerp(c[2], c[5], t), roll: Math.sin(f * 0.013) * 0.7, flash: (f >= SENT[12] && f < SENT[12] + 5) ? 0.55 * (1 - (f - SENT[12]) / 5) : 0, shadowAt: look };
};
export const dofAt = (f) => {
  const C = camAt(f), S = shotAt(f);
  const d = Math.hypot(C.pos[0] - C.look[0], C.pos[1] - C.look[1], C.pos[2] - C.look[2]);
  return { focus: d, cinf: S.half ? 5 : 7, near: 1 };
};

// ---------- world state ----------
export const worldAt = (f) => {
  const S = shotAt(f), W = { lid: 0, rain: false, beam: false, fill: 0, dripPts: [], cartX: 15.6 };
  if (S.sent === 2) W.lid = smooth(ramp(f, SENT[2] + 55, SENT[2] + 95));
  if (S.sent === 3) { W.lid = 1; W.dripPts = [[-16.35, 2.9, 2.0, -1.9], [-15.7, 2.9, 2.0, -1.3]]; }
  if (S.sent === 6) W.cartX = 15.6 - smooth(sentT(f, 6)) * 1.6;
  if (S.sent === 8) W.beam = f > SENT[8] + 30;
  if (S.sent === 9) { W.beam = true; W.dripPts = [[34.1, 4.45, 0.45, -4.85], [33.9, 4.45, 0.45, -5.2]]; }
  if (S.sent === 12) { W.rain = true; W.fill = sentT(f, 12) * 0.55; }
  if (S.sent === 13) { W.rain = true; W.fill = 0.55 + sentT(f, 13) * 0.45; }
  return W;
};

// ---------- cast (dari airhujan_cast.js, pola terkunci kit) ----------
const CAST = {
  wati: { outfit: 'dress', top: '#2e8f86', hat: 'kerudung', hatCol: '#35a79b' },
  pakrt: { outfit: 'suit', top: '#4a5d3a', shirt: '#f6f3ee', hat: 'peci', moustache: '#3a2a22' },
  ibu1: { outfit: 'dress', top: '#c0392b', hairStyle: 'bun', hair: '#2b211c' },
  ibu2: { outfit: 'dress', top: '#7d4f9e', hairStyle: 'long', hair: '#241a16' },
  bapak1: { outfit: 'tee', top: '#e07b2a', pants: '#3b3f52', hat: 'cap', hatCol: '#2e6fb8' },
  anak: { kid: true, outfit: 'school', top: '#ffffff', pants: '#b52a32', hairStyle: 'hair', hair: '#1e1714' },
  pedagang: { outfit: 'apron', top: '#3f8f6f', pants: '#5a4632', hat: 'straw' },
};
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const A = (T, who, o, pos, extra = {}) => ({
  key: who + JSON.stringify(o),
  draw: (p) => { p.g.translate(300, 975); p.g.scale(1.32, 1.32); T.rick(p.g, CAST[who], o); },
  x: pos[0], y: pos[1], z: pos[2], ground: extra.ground ?? 0, ...extra,
});
const bob = (f, seed, amp = 0.03) => q(Math.abs(Math.sin((f + seed * 7) * 0.32)) * amp, 3);
const sway = (f, seed) => q(Math.sin((f + seed * 11) * 0.09) * 3.2, 1);

export const actorsAt = (f, T) => {
  const S = shotAt(f), out = [], i = S.sent, t = sentT(f, i);
  const put = (who, o, pos, extra) => out.push(A(T, who, { seed: who.length * 3 + i, blink: blinkAt(f, who.length + i), ...o }, pos, extra));
  switch (i) {
    case 0: // hook: Wati jualan air hujan
      put('wati', { expr: 'grin', R: { a: 'point', b: 'wave', t: q(ramp(f, SENT[0] + 60, SENT[0] + 85)) }, L: 'hip', look: 0.4, headTilt: sway(f, 1) }, [-32.9, bob(f, 1), -2.3]);
      put('ibu1', { expr: f > SENT[0] + 70 ? 'shock' : 'smile', R: 'holdUp', propR: 'coin', L: 'hang', look: -0.5 }, [-30.9, 0, 0.1]);
      put('anak', { expr: 'grin', R: 'wave', L: 'hang', look: -0.3 }, [-34.3, bob(f, 5, 0.05), 0.3], { s: 0.92 });
      put('bapak1', { expr: 'neutral', L: 'hip', R: 'hang', look: 0.3 }, [-29.7, 0, -1.6]);
      break;
    case 1: // sumur kering
      put('wati', { expr: 'nervous', R: 'point', L: 'hang', look: 0.6, headTilt: 4 }, [-29.6, 0, -1.4]);
      put('ibu2', { expr: 'bored', L: 'hip', R: 'hip', look: 0.5, headTilt: q(Math.sin(f * 0.22) * 6, 1) }, [-25.9, 0, -0.9]);
      put('anak', { expr: 'sleepy', R: 'hang', L: 'hang', look: 0.2 }, [-28.3, 0, 1.3], { s: 0.92 });
      put('pedagang', { expr: 'stern', L: 'cross', R: 'cross', look: -0.4 }, [-30.9, 0, -2.8]);
      break;
    case 2: // subuh buka gentong raksasa
      put('wati', { expr: t < 0.45 ? 'think' : 'beam', R: { a: 'holdUp', b: 'up', t: q(ramp(f, SENT[2] + 55, SENT[2] + 95)) }, L: 'hang', look: 0.3 }, [-14.9, bob(f, 2, 0.02), -0.7]);
      put('anak', { expr: 'sleepy', R: 'mouth', L: 'hang', look: -0.4 }, [-17.6, 0, 0.2], { s: 0.92 });
      break;
    case 3: // air bening tidak berkurang
      put('wati', { expr: 'beam', R: 'holdUp', propR: 'coin', L: 'wave', look: 0.2, headTilt: sway(f, 3) }, [-14.8, bob(f, 3, 0.04), -0.6]);
      put('ibu1', { expr: 'shock', L: 'mouth', R: 'mouth', look: -0.6 }, [-17.8, bob(f, 4, 0.02), -0.2]);
      put('bapak1', { expr: 'grin', R: 'thumb', L: 'hip', look: -0.3 }, [-18.9, 0, -1.8]);
      break;
    case 4: // tetangga tertawa
      put('wati', { expr: 'smirk', L: 'hip', R: 'hip', look: 0.5, headTilt: -3 }, [-1.7, 0, -1.9]);
      put('ibu1', { expr: 'laugh', R: 'point', L: 'hip', look: -0.6, headTilt: q(Math.sin(f * 0.5) * 7, 1) }, [0.7, bob(f, 6, 0.06), -0.7]);
      put('ibu2', { expr: 'laugh', L: 'point', R: 'hip', look: -0.5, headTilt: q(Math.sin(f * 0.5 + 2) * 7, 1) }, [2.1, bob(f, 7, 0.06), -1.7]);
      put('bapak1', { expr: 'laugh', R: 'point', L: 'hip', look: -0.7, headTilt: q(Math.sin(f * 0.45 + 4) * 6, 1) }, [-3.3, bob(f, 8, 0.05), -0.8]);
      put('anak', { expr: 'grin', R: 'wave', L: 'hang', look: -0.4 }, [3.4, bob(f, 9, 0.05), -0.4], { s: 0.92 });
      break;
    case 5: { // antrean memanjang
      put('wati', { expr: 'beam', R: 'wave', L: 'hold', look: 0.5 }, [-2.6, bob(f, 10, 0.04), -1.9]);
      const queue = [['ibu1', 0], ['bapak1', 1], ['ibu2', 2], ['pedagang', 3], ['anak', 4], ['ibu1', 5], ['bapak1', 6]];
      queue.forEach(([who, k], idx) => {
        const x = -0.9 + idx * 1.25 - smooth(ramp(f, SENT[5], SENT[5] + 60)) * 0.5;
        put(who, { expr: idx % 2 ? 'grin' : 'smile', R: idx % 3 === 0 ? 'holdUp' : 'hang', propR: idx % 3 === 0 ? 'coin' : null, L: 'hang', look: -0.6, walk: q((f * 0.02 + k * 0.3) % 1) }, [x, bob(f, 11 + k, 0.025), -0.9 - (idx % 2) * 0.55], who === 'anak' ? { s: 0.92 } : {});
      });
      break; }
    case 6: { // gerobak + penghasilan naik
      const cx = 15.6 - smooth(t) * 1.6;
      put('wati', { expr: 'beam', R: 'hold', L: 'hold', look: 0.3, walk: q((f * 0.035) % 1), headTilt: sway(f, 12) }, [cx + 2.35, bob(f, 12, 0.035), 0.15]);
      put('ibu1', { expr: 'grin', R: 'holdUp', propR: 'cash', L: 'wave', look: -0.5 }, [12.7, bob(f, 13, 0.05), -1.2]);
      put('anak', { expr: 'laugh', R: 'up', L: 'up', look: -0.3 }, [19.6, bob(f, 14, 0.07), -0.9], { s: 0.92 });
      put('pedagang', { expr: 'smile', R: 'thumb', L: 'hip', look: -0.4 }, [20.8, 0, -2.0]);
      break; }
    case 7: // Pak RT curiga
      put('pakrt', { expr: 'stern', R: 'point', L: 'hip', look: -0.6, headTilt: q(Math.sin(f * 0.18) * 4, 1) }, [17.1, 0, -1.3]);
      put('wati', { expr: t < 0.5 ? 'smile' : 'nervous', R: 'hang', L: 'hip', look: 0.6 }, [15.4, 0, -1.9]);
      put('ibu2', { expr: 'shock', L: 'mouth', R: 'hang', look: 0.4 }, [18.9, 0, -2.3]);
      break;
    case 8: // Pak RT ngintip pohon mangga
      put('pakrt', { pose: 'sit', expr: 'think', R: 'point', L: 'holdUp', propL: 'magnifier', look: -0.7, headTilt: 6 }, [31.15, 3.02, -0.85], { ground: 3.02 });
      put('anak', { expr: 'sleepy', R: 'hang', L: 'hang', look: 0.2 }, [34.6, 0, 0.6], { s: 0.92 });
      break;
    case 9: // talang nyambung toren bocor — reveal
      put('pakrt', { pose: 'sit', expr: 'shock', R: 'point', L: 'mouth', look: 0.7, headTilt: -5 }, [31.15, 3.02, -0.85], { ground: 3.02 });
      put('wati', { expr: 'sleepy', R: 'hang', L: 'hang', look: 0.1 }, [29.9, 0, -3.4]);
      break;
    case 10: // Wati kaget lalu tertawa
      put('wati', { expr: t < 0.42 ? 'shock' : 'laugh', R: t < 0.42 ? 'mouth' : 'wave', L: t < 0.42 ? 'mouth' : 'hip', look: 0.3, headTilt: t < 0.42 ? 0 : q(Math.sin(f * 0.5) * 6, 1) }, [48.0, bob(f, 15, t < 0.42 ? 0.01 : 0.06), -2.4]);
      put('pakrt', { expr: 'smirk', L: 'hip', R: 'thumb', look: -0.5 }, [49.9, 0, -1.5]);
      put('ibu1', { expr: t < 0.42 ? 'shock' : 'laugh', R: 'point', L: 'hip', look: -0.6 }, [46.2, bob(f, 16, 0.04), -1.1]);
      break;
    case 11: { // uang kembali + bonus
      put('wati', { expr: 'beam', R: 'holdUp', propR: 'envelope', L: 'wave', look: 0.5 }, [46.9, bob(f, 17, 0.04), -2.3]);
      const queue = [['ibu1', 0], ['bapak1', 1], ['ibu2', 2], ['anak', 3], ['pedagang', 4]];
      queue.forEach(([who, k], idx) => put(who, { expr: 'grin', R: 'holdUp', propR: idx % 2 ? 'envelope' : 'coin', L: 'wave', look: -0.6 },
        [48.6 + idx * 1.2, bob(f, 18 + k, 0.045), -1.0 - (idx % 2) * 0.5], who === 'anak' ? { s: 0.92 } : {}));
      break; }
    case 12: // hujan deras turun
      put('wati', { expr: 'shock', R: 'up', L: 'up', look: 0.1, headTilt: -8 }, [63.2, bob(f, 23, 0.05), -0.7]);
      put('pakrt', { expr: 'shock', L: 'mouth', R: 'point', look: 0.3 }, [66.1, 0, -1.3]);
      put('anak', { expr: 'laugh', R: 'up', L: 'up', look: 0 }, [61.2, bob(f, 24, 0.08), 0.15], { s: 0.92 });
      put('ibu1', { expr: 'beam', R: 'wave', L: 'wave', look: -0.2 }, [68.3, bob(f, 25, 0.05), -1.9]);
      break;
    case 13: { // warga menari, gentong penuh
      const dancers = [['wati', 62.4, -0.8], ['ibu1', 60.9, -1.6], ['bapak1', 66.3, -1.0], ['ibu2', 67.8, -2.0], ['anak', 61.7, 0.2], ['pakrt', 69.2, -1.2], ['pedagang', 59.7, -0.7]];
      dancers.forEach(([who, x, z], k) => put(who, { expr: 'laugh', R: k % 2 ? 'up' : 'wave', L: k % 2 ? 'wave' : 'up', look: (k % 3 - 1) * 0.4, headTilt: q(Math.sin(f * 0.42 + k * 1.7) * 9, 1) },
        [x + Math.sin(f * 0.21 + k * 2.1) * 0.22, bob(f, 26 + k, 0.09), z], who === 'anak' ? { s: 0.92 } : {}));
      break; }
    case 14: // es teh, biar langit yang urus
      put('wati', { expr: 'beam', R: 'wave', L: 'hip', look: 0.3, headTilt: sway(f, 33) }, [79.1, bob(f, 33, 0.04), -2.3]);
      put('ibu2', { expr: 'grin', R: 'holdUp', propR: 'coffee', L: 'hang', look: -0.5 }, [81.3, bob(f, 34, 0.04), -0.5]);
      put('anak', { expr: 'laugh', R: 'up', L: 'wave', look: -0.3 }, [77.9, bob(f, 35, 0.07), -0.3], { s: 0.92 });
      put('pakrt', { expr: 'smile', R: 'thumb', L: 'hip', look: -0.4 }, [82.7, 0, -1.7]);
      break;
  }
  return out;
};

// ---------- fx (kit cards, secukupnya) ----------
const FX = (key, draw, pos, s, extra = {}) => ({ key, draw, x: pos[0], y: pos[1], z: pos[2], s, blob: false, shadow: false, order: 5, ground: 0, ...extra });
export const fxAt = (f, T) => {
  const S = shotAt(f), out = [], i = S.sent;
  if (i === 0 && f > SENT[0] + 62 && f < SENT[0] + 100) { const t = q((f - SENT[0] - 62) / 38, 2); out.push(FX('burst' + t, (p) => T.fxBurst(p, t, '#fff3b0', 10, 40, 230), [-32.2, 2.6, -0.9], 0.8)); }
  if (i === 3) for (let k = 0; k < 5; k++) { const t = ((f * 0.02 + k * 0.21) % 1); out.push(FX('star' + q(t, 2), (p) => T.fxStars(p, t), [-16.6 + k * 0.35, 2.5 + Math.sin(k * 2.4) * 0.3, -1.0], 0.4)); }
  if (i === 6) for (let k = 0; k < 6; k++) { const t = ((f * 0.025 + k * 0.17) % 1); out.push(FX('coinfx' + q(t, 2), (p) => T.fxStars(p, t), [14.6 + k * 0.5, 2.6 + t * 0.7, -0.2], 0.45)); }
  if (i === 9 && f > SENT[9] + 18 && f < SENT[9] + 58) { const t = q((f - SENT[9] - 18) / 40, 2); out.push(FX('burst9' + t, (p) => T.fxBurst(p, t, '#bfe6ff', 12, 40, 260), [34.1, 4.3, -4.7], 0.9)); }
  if (i === 13) for (let k = 0; k < 4; k++) { const t = ((f * 0.03 + k * 0.26) % 1); out.push(FX('note' + k + q(t, 2), (p) => T.fxNote(p, k % 2, '#cfe6ff'), [61.5 + k * 1.9, 2.3 + t * 0.8, -0.8], 0.5)); }
  if (i === 14 && f > SENT[14] + 70) { const t = ((f * 0.02) % 1); out.push(FX('star14' + q(t, 2), (p) => T.fxStars(p, t), [80.2, 3.1, -0.9], 0.5)); }
  return out;
};
