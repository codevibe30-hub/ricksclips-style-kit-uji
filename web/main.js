import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world: kampung Indonesia (komposisi adegan bikinan sendiri, engine kit tetap) ----------
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
const C = (c) => toon({ color: c });
const MAT = {
  tanah: texM(P.dirt(21), 30, 30, '#d9b078'), rumputKering: texM(P.grass(22), 30, 30, '#cbb26a'),
  paving: texM(P.stone(23, 30, 10, 62, 96, 96), 24, 3), aspal: texM(P.dirt(24), 20, 3, '#8d8578'),
  genteng: texM(P.roof(25), 3, 2, '#c4553b'), gentengBiru: texM(P.roof(26), 3, 2, '#4a6b8a'),
  dindingKrem: texM(P.plaster(27, 42), 2, 1, '#f3dfae'), dindingHijau: texM(P.plaster(28, 95), 2, 1, '#b9d9a8'),
  dindingBiru: texM(P.plaster(29, 205), 2, 1, '#a9cbe8'), dindingPink: texM(P.plaster(30, 350), 2, 1, '#f2c4c4'),
  dindingPutih: texM(P.plaster(31, 45), 2, 1, '#f6f0e2'), bata: texM(P.stone(32, 14, 42, 52, 110, 52), 2, 1),
  kayu: texM(P.planks(33), 1, 2, '#b07a45'), kayuGelap: texM(P.beam(34, [70, 48, 30]), 1, 2),
  bambu: C('#c9a95e'), seng: C('#9fb4bc'), gentong: C('#8a5a3b'), gentong2: C('#a06a42'),
  plastikBiru: C('#2e7fc2'), plastikMerah: C('#c23b2e'), plastikHijau: C('#2e9e6b'), plastikKuning: C('#f2c14e'),
  daun: C('#4e8a3a'), daunMuda: C('#6fae4a'), daunKering: C('#a8a04a'), batang: C('#6a4a32'),
  batu: texM(P.stone(35), 1, 1), air: C('#3d9bc4'), airMalam: C('#2c6c9c'), kaca: C('#33404f'),
  putih: C('#f8f4ea'), hitam: C('#2b2430'), merah: C('#c0392b'), oranye: C('#e07b2a'), teal: C('#2e8f86'),
  bukit: C('#7aa64c'), bukitJauh: C('#86ad60'), gunung: C('#7d9bb5'),
};
const signTex = (lines, bg = '#f8f0d8', fg = '#2b2430', accent = '#c0392b') => {
  const c = document.createElement('canvas'); c.width = 640; c.height = 400; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 640, 400); g.strokeStyle = '#241726'; g.lineWidth = 22; g.strokeRect(12, 12, 616, 376);
  g.fillStyle = accent; g.fillRect(12, 12, 616, 54);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const n = lines.length;
  lines.forEach((ln, i) => {
    g.fillStyle = i === 0 ? fg : accent;
    let size = i === 0 ? 118 : 92; g.font = `900 ${size}px Arial, sans-serif`;
    while (g.measureText(ln).width > 560 && size > 30) { size -= 8; g.font = `900 ${size}px Arial, sans-serif`; }
    g.fillText(ln, 320, 110 + (i + 0.5) * (270 / n));
  });
  const t = P.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};
const sign = (lines, w, h, x, y, z, parent = world, bg, fg, accent) => {
  const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ gradientMap: grad, map: signTex(lines, bg, fg, accent) }), x, y, z, parent, { cast: false });
  add(box(w + 0.08, h + 0.08, 0.05), MAT.kayuGelap, x, y, z - 0.04, parent);
  return m;
};
const cyl = (r0, r1, h, seg = 14) => new THREE.CylinderGeometry(r0, r1, h, seg);
const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);

// tanah + jalan memanjang melewati semua zona
const tanah = add(new THREE.PlaneGeometry(340, 160), MAT.rumputKering, 24, -0.02, -18, world, { cast: false }); tanah.rotation.x = -Math.PI / 2;
const jalan = add(new THREE.PlaneGeometry(190, 4.6), MAT.paving, 24, 0.01, 3.4, world, { cast: false }); jalan.rotation.x = -Math.PI / 2;
const gang = add(new THREE.PlaneGeometry(190, 2.6), MAT.tanah, 24, 0.015, -0.6, world, { cast: false }); gang.rotation.x = -Math.PI / 2;
// tanah retak kemarau di zona lapak
{ const r = P.rng(41); for (let i = 0; i < 26; i++) { const x = -38 + r() * 14, z = -2.5 + r() * 6; const c = add(box(0.7 + r() * 1.1, 0.02, 0.07), C('#8a6a42'), x, 0.03, z, world, { cast: false }); c.rotation.y = r() * 3.14; } }

function rumah(x, z, w, d, h, dinding, atap, rotY = 0, opts = {}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g);
  add(tbox(w, h, d, 2), dinding, 0, h / 2, 0, g);
  add(tbox(w + 0.15, 0.35, d + 0.15, 2), MAT.bata, 0, 0.17, 0, g); // plint bata
  const rh = opts.rh ?? 1.7;
  const shape = new THREE.Shape(); shape.moveTo(-w / 2 - 0.55, 0); shape.lineTo(w / 2 + 0.55, 0); shape.lineTo(0, rh); shape.closePath();
  const roof = add(new THREE.ExtrudeGeometry(shape, { depth: d + 0.9, bevelEnabled: false }), atap, 0, h, -(d + 0.9) / 2, g);
  add(cyl(0.09, 0.09, d + 0.95, 8), MAT.kayuGelap, 0, h + rh + 0.02, 0, g).rotation.x = Math.PI / 2; // bubungan
  // pintu + jendela muka (+z)
  add(box(0.95, 2.0, 0.1), MAT.kayuGelap, opts.doorX ?? -w * 0.22, 1.0, d / 2 + 0.04, g, { cast: false });
  add(sph(0.05, 8, 6), MAT.plastikKuning, (opts.doorX ?? -w * 0.22) + 0.32, 1.0, d / 2 + 0.12, g, { cast: false });
  for (const sx of [-1, 1]) {
    const wx = sx * w * 0.3; if (Math.abs(wx - (opts.doorX ?? -w * 0.22)) < 0.8) continue;
    add(box(0.95, 1.05, 0.09), MAT.putih, wx, h * 0.58, d / 2 + 0.03, g, { cast: false });
    add(box(0.8, 0.9, 0.11), MAT.kaca, wx, h * 0.58, d / 2 + 0.04, g, { cast: false });
    add(box(0.06, 0.9, 0.12), MAT.putih, wx, h * 0.58, d / 2 + 0.05, g, { cast: false });
    add(box(0.8, 0.06, 0.12), MAT.putih, wx, h * 0.58, d / 2 + 0.05, g, { cast: false });
    // gorden warna
    add(box(0.34, 0.85, 0.12), sx < 0 ? MAT.merah : MAT.teal, wx - 0.2, h * 0.58, d / 2 + 0.045, g, { cast: false });
  }
  if (opts.teras) {
    const aw = add(box(w * 0.92, 0.09, 1.7), MAT.seng, 0, h * 0.82, d / 2 + 0.85, g); aw.rotation.x = 0.16;
    for (const sx of [-1, 1]) add(cyl(0.06, 0.06, h * 0.82, 8), MAT.kayu, sx * w * 0.42, h * 0.41, d / 2 + 1.55, g);
    add(tbox(w * 0.95, 0.16, 1.9, 2), MAT.paving, 0, 0.08, d / 2 + 0.9, g, { cast: false });
  }
  if (opts.antena) { add(cyl(0.03, 0.03, 2.6, 6), MAT.hitam, w * 0.3, h + rh + 1.1, 0, g); for (let i = 0; i < 3; i++) add(box(1.1 - i * 0.22, 0.04, 0.04), MAT.hitam, w * 0.3, h + rh + 1.7 + i * 0.42, 0, g, { cast: false }); }
  return g;
}
function pohon(x, z, s = 1, kering = false, mangga = false) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
  const trunk = add(cyl(0.16, 0.3, 2.6, 9), MAT.batang, 0, 1.3, 0, g); trunk.rotation.z = 0.07;
  for (const [rz, ry] of [[0.7, 0], [-0.65, 2.1], [0.5, 4.2]]) { const b = add(cyl(0.07, 0.13, 1.7, 7), MAT.batang, Math.sin(ry) * 0.5, 2.9, Math.cos(ry) * 0.5, g); b.rotation.z = rz; b.rotation.y = ry; }
  const r = P.rng(Math.floor(x * 10 + z + 90));
  if (!kering) for (let i = 0; i < 7; i++) {
    const c = add(sph(1.05 + r() * 0.55, 12, 9), i % 2 ? MAT.daun : MAT.daunMuda, (r() - 0.5) * 2.2, 3.7 + r() * 1.1, (r() - 0.5) * 2.2, g);
    c.scale.y = 0.78;
  } else for (let i = 0; i < 5; i++) { const c = add(sph(0.55 + r() * 0.3, 9, 7), MAT.daunKering, (r() - 0.5) * 2.4, 3.6 + r() * 0.9, (r() - 0.5) * 2.4, g); c.scale.y = 0.6; }
  if (mangga) for (let i = 0; i < 14; i++) add(sph(0.11, 8, 6), MAT.plastikKuning, (r() - 0.5) * 3.0, 3.1 + r() * 1.2, 0.9 + r() * 0.9, g, { cast: false });
  return g;
}
function pisang(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
  add(cyl(0.14, 0.2, 2.4, 8), C('#7fae5a'), 0, 1.2, 0, g);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const leaf = add(box(0.42, 0.04, 2.3), i % 2 ? MAT.daunMuda : MAT.daun, Math.cos(a) * 0.95, 2.75 - Math.abs(Math.sin(a)) * 0.25, Math.sin(a) * 0.95, g); leaf.rotation.y = -a + Math.PI / 2; leaf.rotation.x = 0.5; }
  return g;
}
function gentong(x, z, s = 1, parent = world) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector2(0.34 + Math.sin(t * Math.PI * 0.92) * 0.34, t * 1.25)); }
  add(new THREE.LatheGeometry(pts, 20), MAT.gentong, 0, 0, 0, g);
  const rim = add(new THREE.TorusGeometry(0.42, 0.07, 9, 22), MAT.gentong2, 0, 1.25, 0, g); rim.rotation.x = Math.PI / 2;
  const water = add(new THREE.CircleGeometry(0.4, 20), MAT.air, 0, 1.14, 0, g, { cast: false }); water.rotation.x = -Math.PI / 2;
  // gayung nyangkut di bibir
  const gy = new THREE.Group(); gy.position.set(0.42, 1.22, 0.12); gy.rotation.z = -0.5; g.add(gy);
  add(cyl(0.13, 0.11, 0.16, 12), MAT.plastikMerah, 0, 0, 0, gy);
  add(box(0.05, 0.05, 0.34), MAT.plastikMerah, 0, 0.1, -0.2, gy);
  return { g, water };
}
function toren(x, z, h = 3.4) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) add(cyl(0.06, 0.06, h, 7), MAT.hitam, dx, h / 2, dz, g);
  add(box(1.5, 0.12, 1.5), MAT.kayuGelap, 0, h, 0, g);
  add(cyl(0.78, 0.78, 1.5, 18), MAT.plastikBiru, 0, h + 0.85, 0, g);
  add(cyl(0.82, 0.82, 0.18, 18), C('#1f5f94'), 0, h + 1.66, 0, g);
  add(cyl(0.07, 0.07, h + 0.4, 8), MAT.seng, 0.5, (h + 0.4) / 2, 0.5, g); // pipa turun
  return g;
}
const pipa = (a, b, r = 0.055, mat = MAT.seng) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const m = add(cyl(r, r, len, 8), mat, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, world);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
};
function jemuran(x, z, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g);
  for (const sx of [-1.6, 1.6]) add(cyl(0.05, 0.05, 2.1, 7), MAT.bambu, sx, 1.05, 0, g);
  add(cyl(0.02, 0.02, 3.3, 5), MAT.putih, 0, 2.05, 0, g, { cast: false }).rotation.z = Math.PI / 2;
  const cols = [MAT.merah, MAT.teal, MAT.plastikKuning, MAT.putih, C('#7d4f9e')];
  cols.forEach((m, i) => { const cl = add(box(0.55, 0.75 + (i % 2) * 0.25, 0.04), m, -1.25 + i * 0.62, 1.62, 0, g, { cast: false }); cl.rotation.x = 0.06 * (i % 2 ? 1 : -1); });
  return g;
}
function potBunga(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
  add(cyl(0.22, 0.16, 0.34, 11), MAT.gentong2, 0, 0.17, 0, g);
  add(sph(0.3, 10, 8), MAT.daunMuda, 0, 0.52, 0, g).scale.y = 0.8;
  const r = P.rng(Math.floor(x * 7 + z * 13 + 50));
  for (let i = 0; i < 6; i++) add(sph(0.055, 7, 5), [MAT.merah, MAT.plastikKuning, C('#e87bb0')][i % 3], (r() - 0.5) * 0.45, 0.62 + r() * 0.18, 0.14 + r() * 0.16, g, { cast: false });
  return g;
}
function ayam(x, z, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g);
  add(sph(0.2, 11, 8), MAT.putih, 0, 0.3, 0, g).scale.set(1.25, 0.95, 0.9);
  add(sph(0.11, 9, 7), MAT.putih, 0.24, 0.48, 0, g);
  add(new THREE.ConeGeometry(0.05, 0.14, 7), MAT.oranye, 0.38, 0.46, 0, g).rotation.z = -Math.PI / 2;
  add(sph(0.06, 7, 5), MAT.merah, 0.24, 0.6, 0, g, { cast: false });
  const ekor = add(new THREE.ConeGeometry(0.13, 0.4, 7), C('#e8ddc8'), -0.28, 0.45, 0, g); ekor.rotation.z = 0.9;
  for (const dz of [-0.07, 0.07]) add(cyl(0.018, 0.018, 0.22, 5), MAT.oranye, 0.02, 0.11, dz, g, { cast: false });
  return g;
}
function motor(x, z, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; world.add(g);
  for (const dx of [-0.62, 0.62]) { const w = add(new THREE.TorusGeometry(0.3, 0.09, 9, 18), MAT.hitam, dx, 0.3, 0, g); }
  add(box(1.25, 0.34, 0.36), MAT.merah, -0.05, 0.62, 0, g);
  add(box(0.75, 0.14, 0.34), MAT.hitam, -0.28, 0.86, 0, g);
  const stang = add(cyl(0.035, 0.035, 0.62, 7), MAT.hitam, 0.58, 1.02, 0, g); stang.rotation.x = Math.PI / 2;
  add(cyl(0.04, 0.04, 0.55, 7), MAT.seng, 0.52, 0.72, 0, g).rotation.z = 0.35;
  add(sph(0.09, 9, 7), MAT.plastikKuning, 0.68, 0.88, 0, g, { cast: false });
  return g;
}
function tiangListrik(x, z) {
  const g = new THREE.Group(); g.position.set(x, 0, z); world.add(g);
  add(cyl(0.09, 0.12, 7.2, 9), C('#7a7f85'), 0, 3.6, 0, g);
  add(box(1.7, 0.12, 0.12), MAT.kayuGelap, 0, 6.7, 0, g);
  add(box(1.3, 0.1, 0.1), MAT.kayuGelap, 0, 6.15, 0, g);
  return g;
}
// kabel antar tiang
{ const pts = []; for (let x = -44; x <= 92; x += 4) pts.push(new THREE.Vector3(x, 6.7 - Math.abs(Math.sin(x * 0.196)) * 0.55, -4.6));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2b2430 }));
  line.userData.ndSkip = true; world.add(line); }
for (const x of [-40, -24, -8, 8, 24, 40, 56, 72, 88]) tiangListrik(x, -4.6);

// bukit + gunung latar tropis
{ const r = P.rng(77);
  for (let i = 0; i < 12; i++) { const h = add(sph(26 + r() * 22, 16, 10), i % 2 ? MAT.bukit : MAT.bukitJauh, -70 + i * 16 + r() * 8, -13, -78 - r() * 30, world, { cast: false }); h.scale.y = 0.55; }
  for (const [x, z, hh, rr] of [[-95, -190, 95, 85], [30, -230, 130, 110], [150, -200, 105, 90]]) {
    const g = new THREE.Group(); g.position.set(x, -4, z); world.add(g);
    add(new THREE.ConeGeometry(rr, hh, 8), MAT.gunung, 0, hh / 2, 0, g, { cast: false });
    add(new THREE.ConeGeometry(rr * 0.42, hh * 0.42, 8), MAT.bukit, 0, hh * 0.21, 0, g, { cast: false });
  } }
// clouds: painted billboards far away (no fog, no ink)
const clouds = [];
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400; const pen = new T.Pen(c.getContext('2d')); pen.ol = 0;
    pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(24 + Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }

// ================= ZONA 0: lapak air hujan + sumur kering (x=-32) =================
rumah(-33, -7.5, 6.4, 5, 3.4, MAT.dindingKrem, MAT.genteng, 0, { teras: true, antena: true });
rumah(-41.5, -8, 5, 4.4, 3.0, MAT.dindingBiru, MAT.gentengBiru, 0.06, {});
rumah(-24.5, -8.2, 5.4, 4.6, 3.2, MAT.dindingHijau, MAT.genteng, -0.05, { teras: true });
{ // meja lapak + gentong jualan + papan harga
  const g = new THREE.Group(); g.position.set(-32, 0, -1.2); world.add(g);
  add(tbox(3.4, 0.14, 1.3, 1), MAT.kayu, 0, 0.95, 0, g);
  for (const [dx, dz] of [[-1.55, -0.5], [1.55, -0.5], [-1.55, 0.5], [1.55, 0.5]]) add(box(0.12, 0.95, 0.12), MAT.kayuGelap, dx, 0.47, dz, g);
  add(box(3.4, 0.5, 0.06), MAT.teal, 0, 0.62, 0.66, g, { cast: false }); // spanduk meja
  gentong(-0.9, 0, 0.95, g).g.position.y = 1.02;
  for (let i = 0; i < 4; i++) add(cyl(0.14, 0.11, 0.3, 11), [MAT.plastikBiru, MAT.plastikMerah, MAT.plastikHijau, MAT.plastikKuning][i], 0.35 + i * 0.42, 1.17, 0.18, g); // ember pembeli
  add(cyl(0.3, 0.3, 0.1, 14), MAT.plastikKuning, 1.25, 1.07, -0.3, g); // nampan koin
  for (let i = 0; i < 7; i++) add(cyl(0.07, 0.07, 0.025, 10), C('#e5c158'), 1.12 + (i % 3) * 0.13, 1.14, -0.38 + Math.floor(i / 3) * 0.13, g, { cast: false });
  for (const sx of [-1.7, 1.7]) add(cyl(0.055, 0.055, 3.1, 8), MAT.bambu, sx, 1.55, -0.55, g);
  sign(['AIR HUJAN', 'Rp500 / GAYUNG'], 3.1, 1.5, 0, 2.85, -0.5, g);
}
{ // sumur kering
  const g = new THREE.Group(); g.position.set(-27.2, 0, 0.6); world.add(g);
  add(cyl(0.85, 0.95, 0.95, 16), MAT.batu, 0, 0.47, 0, g);
  const lubang = add(new THREE.CircleGeometry(0.72, 18), C('#241a12'), 0, 0.96, 0, g, { cast: false }); lubang.rotation.x = -Math.PI / 2;
  for (const sx of [-0.95, 0.95]) add(cyl(0.06, 0.06, 2.3, 8), MAT.kayuGelap, sx, 1.15, 0, g);
  const atap = add(new THREE.ConeGeometry(1.55, 0.8, 4), MAT.genteng, 0, 2.65, 0, g); atap.rotation.y = Math.PI / 4;
  add(cyl(0.09, 0.09, 1.9, 9), MAT.kayu, 0, 2.05, 0, g).rotation.z = Math.PI / 2;
  add(cyl(0.02, 0.02, 0.85, 5), MAT.hitam, 0, 1.62, 0, g, { cast: false });
  const ember = add(cyl(0.2, 0.16, 0.32, 11), MAT.plastikBiru, 0, 1.05, 0, g); ember.rotation.z = 0.7; // ember miring kosong
  sign(['SUMUR', 'KERING'], 1.15, 0.72, 0, 1.45, 1.02, g, '#f2e2c4', '#8a3b12', '#8a3b12');
}
pohon(-37.5, -2.5, 1.15, true); pohon(-25.8, -4.2, 0.95, true); pisang(-38.6, -5.5, 0.9);
jemuran(-36.8, -4.6, 0.25); potBunga(-30.2, -3.4); potBunga(-35.8, -3.2, 1.2); ayam(-29.6, 1.6, 0.7); ayam(-35.2, 1.9, -0.9);
motor(-26.4, 2.6, 0.12);

// ================= ZONA 1: belakang rumah, gentong raksasa (x=-16) =================
rumah(-17, -8, 7, 5, 3.6, MAT.dindingKrem, MAT.genteng, 0, { antena: true });
rumah(-9.5, -8.4, 5.2, 4.6, 3.1, MAT.dindingPink, MAT.gentengBiru, 0.05, { teras: true });
const gentongRaksasa = gentong(-16, -1.6, 1.85);
const tutupPivot = new THREE.Group(); tutupPivot.position.set(-16.78, 2.32, -1.6); world.add(tutupPivot);
{ const tutup = add(cyl(0.86, 0.86, 0.09, 20), MAT.kayu, 0.78, 0.05, 0, tutupPivot);
  add(sph(0.11, 9, 7), MAT.kayuGelap, 1.35, 0.16, 0, tutupPivot); }
pipa([-19.2, 4.35, -5.4], [-16.4, 3.1, -2.2], 0.07); // talang turun ke gentong
pipa([-20.4, 4.5, -5.45], [-13.6, 4.5, -5.45], 0.08); // talang atap
toren(-10.8, -4.4, 3.2);
pipa([-11.3, 4.6, -4.9], [-14.2, 4.52, -5.45], 0.05); // sambungan misterius toren->talang
pohon(-20.8, -3.4, 1.05); pisang(-12.6, -2.2, 1.05); jemuran(-19.6, -4.9, -0.15);
potBunga(-14.2, -3.6); potBunga(-18.4, -3.3, 1.15); ayam(-13.4, 0.8, 2.4);
{ // tumpukan ember + jeriken
  for (let i = 0; i < 3; i++) add(cyl(0.26, 0.21, 0.42, 12), [MAT.plastikBiru, MAT.plastikHijau, MAT.plastikMerah][i], -13.9 + i * 0.58, 0.21, -0.7, world);
  add(box(0.42, 0.55, 0.3), MAT.plastikKuning, -18.6, 0.28, -0.6, world);
  add(box(0.42, 0.55, 0.3), MAT.putih, -18.1, 0.28, -0.55, world);
}

// ================= ZONA 2: gang + antrean (x=0) =================
rumah(-3.4, -7.6, 5.6, 4.8, 3.3, MAT.dindingHijau, MAT.genteng, 0.03, { teras: true, antena: true });
rumah(3.6, -7.8, 5.8, 4.8, 3.5, MAT.dindingBiru, MAT.genteng, -0.03, { teras: true });
rumah(-8.6, -7.9, 4.6, 4.4, 3.0, MAT.dindingPutih, MAT.gentengBiru, 0, {});
{ // warung kecil
  const g = new THREE.Group(); g.position.set(8.6, 0, -4.6); g.rotation.y = -0.12; world.add(g);
  add(tbox(3.2, 2.5, 2.2, 2), MAT.kayu, 0, 1.25, 0, g);
  const aw = add(box(3.7, 0.09, 1.6), MAT.merah, 0, 2.75, 0.9, g); aw.rotation.x = 0.22;
  add(box(2.7, 0.95, 0.1), MAT.kaca, 0, 1.55, 1.12, g, { cast: false });
  for (let i = 0; i < 6; i++) add(box(0.32, 0.42, 0.08), [MAT.plastikKuning, MAT.merah, MAT.teal, MAT.plastikHijau, MAT.oranye, MAT.putih][i], -1.1 + i * 0.44, 1.5, 1.19, g, { cast: false });
  sign(['WARUNG', 'BU TINI'], 2.5, 1.05, 0, 3.45, 0.55, g);
}
pohon(-6.4, -3.2, 1.1); pisang(6.2, -3.4, 1.0); jemuran(1.8, -4.8, 0.1);
potBunga(-1.4, -3.5); potBunga(5.4, -3.3, 1.2); motor(-7.6, 1.8, -0.08); ayam(7.4, 1.4, 1.9);
sign(['GANG', 'SUKAMAJU'], 1.7, 1.0, -5.9, 2.5, -2.6, world, '#2e6b4f', '#ffffff', '#f2c14e');
add(cyl(0.06, 0.06, 2.6, 8), MAT.kayuGelap, -5.9, 1.3, -2.68, world);
// pagar bambu foreground parallax
for (let x = -9; x <= 9; x += 0.55) if (Math.abs(x) > 2.2) add(cyl(0.045, 0.045, 1.05, 6), MAT.bambu, x, 0.52, 6.4, world, { cast: false });

// ================= ZONA 3: gerobak + pos ronda (x=16) =================
rumah(13.2, -7.8, 5.8, 4.8, 3.4, MAT.dindingPink, MAT.genteng, 0.02, { teras: true, antena: true });
rumah(20.6, -8, 5.4, 4.6, 3.2, MAT.dindingKrem, MAT.gentengBiru, -0.04, { teras: true });
{ // pos ronda
  const g = new THREE.Group(); g.position.set(23.8, 0, -3.6); g.rotation.y = -0.18; world.add(g);
  add(tbox(2.6, 0.5, 2.0, 2), MAT.kayu, 0, 0.55, 0, g);
  for (const [dx, dz] of [[-1.15, -0.85], [1.15, -0.85], [-1.15, 0.85], [1.15, 0.85]]) add(cyl(0.07, 0.07, 2.6, 8), MAT.kayuGelap, dx, 1.3, dz, g);
  const rf = add(new THREE.ConeGeometry(2.15, 1.05, 4), MAT.genteng, 0, 3.15, 0, g); rf.rotation.y = Math.PI / 4; rf.scale.set(1.15, 1, 0.9);
  add(cyl(0.16, 0.2, 0.5, 10), MAT.gentong2, 0.8, 1.05, 0.4, g); // kentongan-ish
  sign(['POS', 'RONDA'], 1.8, 0.95, 0, 2.35, 0.95, g, '#2e6b4f', '#ffffff', '#f2c14e');
}
const gerobak = new THREE.Group(); gerobak.position.set(15.6, 0, 0.4); world.add(gerobak);
{ add(tbox(2.5, 0.85, 1.35, 1), MAT.kayu, 0, 1.0, 0, gerobak);
  add(box(2.54, 0.16, 1.39), MAT.teal, 0, 1.42, 0, gerobak, { cast: false });
  for (const dz of [-0.78, 0.78]) { const w = add(new THREE.TorusGeometry(0.52, 0.09, 9, 20), MAT.hitam, -0.2, 0.52, dz, gerobak);
    for (let i = 0; i < 3; i++) { const sp = add(cyl(0.035, 0.035, 0.98, 6), MAT.kayu, -0.2, 0.52, dz, gerobak, { cast: false }); sp.rotation.z = i * Math.PI / 3; } }
  for (const dz of [-0.5, 0.5]) { const hd = add(cyl(0.045, 0.045, 1.7, 7), MAT.kayuGelap, 1.95, 0.78, dz, gerobak); hd.rotation.z = Math.PI / 2 - 0.18; }
  gentong(-0.55, 0, 1.05, gerobak).g.position.y = 1.45;
  for (let i = 0; i < 3; i++) add(cyl(0.2, 0.16, 0.4, 11), [MAT.plastikBiru, MAT.plastikMerah, MAT.plastikHijau][i], 0.62, 1.65, -0.42 + i * 0.42, gerobak);
  const payung = add(new THREE.ConeGeometry(1.65, 0.55, 12), MAT.merah, -0.3, 3.35, 0, gerobak);
  add(cyl(0.04, 0.04, 2.1, 7), MAT.kayuGelap, -0.3, 2.3, 0, gerobak);
  sign(['AIR HUJAN', 'KELILING'], 1.9, 0.95, 0, 1.02, 0.72, gerobak);
}
pohon(10.6, -3.0, 1.2); pohon(19.2, -3.4, 1.0); pisang(25.6, -4.6, 1.05);
potBunga(12.2, -3.4); jemuran(17.8, -4.9, 0.2); ayam(11.8, 1.7, -2.2); motor(21.8, 2.4, 0.1);

// ================= ZONA 4: malam pohon mangga + talang bocor (x=32) =================
rumah(30.5, -8, 6.6, 5, 3.5, MAT.dindingKrem, MAT.genteng, 0, { antena: true });
rumah(38.6, -8.2, 5.6, 4.8, 3.3, MAT.dindingBiru, MAT.gentengBiru, -0.03, { teras: true });
const pohonMangga = pohon(32.2, -1.8, 1.45, false, true);
{ // dahan duduk Pak RT
  const dahan = add(cyl(0.11, 0.16, 2.6, 8), MAT.batang, 31.2, 3.05, -0.9, world); dahan.rotation.z = Math.PI / 2 - 0.12; dahan.rotation.y = 0.5;
}
gentong(29.2, -2.6, 1.55);
pipa([27.6, 4.45, -5.5], [34.2, 4.45, -5.5], 0.08);
pipa([28.2, 4.35, -5.45], [29.0, 2.6, -2.9], 0.07);
toren(36.8, -4.6, 3.3);
pipa([36.2, 4.75, -5.1], [33.9, 4.48, -5.5], 0.055); // pipa toren bocor nyambung talang
{ // genangan bocor + ember di bawah sambungan
  const gen = add(new THREE.CircleGeometry(0.85, 18), MAT.airMalam, 34.1, 0.03, -4.7, world, { cast: false }); gen.rotation.x = -Math.PI / 2;
  add(cyl(0.24, 0.19, 0.4, 11), MAT.plastikMerah, 34.1, 0.2, -4.55, world);
}
const beam = add(new THREE.ConeGeometry(1.15, 5.2, 18, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide, fog: false }), 30.6, 2.2, -1.9, world, { cast: false });
beam.rotation.z = 1.15; beam.rotation.x = 0.25; beam.userData.ndSkip = true; beam.visible = false;
pisang(27.4, -3.6, 1.0); potBunga(33.8, -3.2); jemuran(35.2, -5.2, 0.3); ayam(28.4, 1.2, 0.4);

// ================= ZONA 5: pengembalian uang (x=48) =================
rumah(47, -7.8, 6.4, 5, 3.4, MAT.dindingKrem, MAT.genteng, 0, { teras: true, antena: true });
rumah(54.6, -8.1, 5.2, 4.6, 3.1, MAT.dindingHijau, MAT.gentengBiru, 0.04, {});
{ const g = new THREE.Group(); g.position.set(48, 0, -1.4); world.add(g);
  add(tbox(3.2, 0.14, 1.25, 1), MAT.kayu, 0, 0.95, 0, g);
  for (const [dx, dz] of [[-1.45, -0.48], [1.45, -0.48], [-1.45, 0.48], [1.45, 0.48]]) add(box(0.12, 0.95, 0.12), MAT.kayuGelap, dx, 0.47, dz, g);
  gentong(1.05, 0, 0.9, g).g.position.y = 1.02;
  for (let i = 0; i < 5; i++) { const env = add(box(0.42, 0.03, 0.28), C('#f2e2b8'), -1.15 + i * 0.34, 1.05 + i * 0.012, 0.15 - (i % 2) * 0.3, g, { cast: false }); env.rotation.y = (i - 2) * 0.22; }
  add(cyl(0.3, 0.3, 0.1, 14), MAT.plastikKuning, -0.2, 1.07, -0.32, g);
  for (const sx of [-1.6, 1.6]) add(cyl(0.055, 0.055, 3.0, 8), MAT.bambu, sx, 1.5, -0.52, g);
  sign(['UANG KEMBALI', '+ GAYUNG GRATIS'], 3.2, 1.45, 0, 2.75, -0.48, g, '#eaf6ec', '#1f5c38', '#c0392b');
}
pohon(43.4, -2.8, 1.1); pisang(52.4, -3.8, 1.05); jemuran(51.6, -4.9, -0.2);
potBunga(45.2, -3.4); potBunga(50.8, -3.3, 1.15); ayam(44.6, 1.5, 2.8); motor(53.2, 2.5, -0.1);

// ================= ZONA 6: hujan deras malam (x=64) =================
rumah(62.5, -8, 6.2, 5, 3.4, MAT.dindingBiru, MAT.genteng, 0, { teras: true, antena: true });
rumah(70.4, -8.2, 5.6, 4.8, 3.3, MAT.dindingPink, MAT.gentengBiru, -0.03, { teras: true });
const gentongHujan = gentong(64.8, -1.8, 1.6);
pohon(59.6, -3.0, 1.15); pohon(68.8, -3.4, 1.0); pisang(57.8, -4.8, 1.1);
{ const r = P.rng(63); for (let i = 0; i < 9; i++) {
    const gen = add(new THREE.CircleGeometry(0.55 + r() * 0.85, 18), MAT.airMalam, 58.5 + r() * 12, 0.035, -1.5 + r() * 5.5, world, { cast: false });
    gen.rotation.x = -Math.PI / 2; gen.scale.y = 0.55;
  } }
const splashRings = [];
for (let i = 0; i < 14; i++) {
  const ring = add(new THREE.TorusGeometry(0.16, 0.018, 6, 18), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.75, fog: false }),
    59 + (i * 0.83) % 11, 0.05, -1 + (i * 1.37) % 5, world, { cast: false });
  ring.rotation.x = Math.PI / 2; ring.userData.ndSkip = true; ring.visible = false; splashRings.push(ring);
}
// hujan: garis-garis jatuh deterministik per frame
const RAIN_N = 900, rainPos = new Float32Array(RAIN_N * 6), rainSeed = [];
{ const r = P.rng(99); for (let i = 0; i < RAIN_N; i++) rainSeed.push([56 + r() * 17, r() * 9, -6 + r() * 13, 0.55 + r() * 0.5]); }
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xaedcff, transparent: true, opacity: 0.55, fog: false }));
rain.userData.ndSkip = true; rain.visible = false; rain.frustumCulled = false; world.add(rain);
{ // payung warga
  const g = new THREE.Group(); g.position.set(61.2, 0, 0.9); world.add(g);
  add(new THREE.ConeGeometry(1.05, 0.42, 12), MAT.plastikKuning, 0, 2.55, 0, g);
  add(cyl(0.03, 0.03, 1.5, 6), MAT.hitam, 0, 1.85, 0, g);
}

// ================= ZONA 7: lapak es teh pagi (x=80) =================
rumah(79, -7.8, 6.4, 5, 3.4, MAT.dindingKrem, MAT.genteng, 0, { teras: true, antena: true });
rumah(86.8, -8.1, 5.4, 4.6, 3.2, MAT.dindingHijau, MAT.gentengBiru, 0.03, {});
{ const g = new THREE.Group(); g.position.set(80, 0, -1.2); world.add(g);
  add(tbox(3.4, 0.14, 1.3, 1), MAT.kayu, 0, 0.95, 0, g);
  for (const [dx, dz] of [[-1.55, -0.5], [1.55, -0.5], [-1.55, 0.5], [1.55, 0.5]]) add(box(0.12, 0.95, 0.12), MAT.kayuGelap, dx, 0.47, dz, g);
  add(box(3.4, 0.5, 0.06), MAT.oranye, 0, 0.62, 0.66, g, { cast: false });
  // dispenser es teh + gelas-gelas
  add(cyl(0.42, 0.42, 0.95, 16), C('#d98a3d'), -0.95, 1.5, -0.1, g);
  add(cyl(0.45, 0.45, 0.14, 16), MAT.plastikMerah, -0.95, 2.03, -0.1, g);
  add(box(0.16, 0.12, 0.16), MAT.hitam, -0.95, 1.22, 0.36, g, { cast: false });
  for (let i = 0; i < 5; i++) { add(cyl(0.11, 0.09, 0.3, 11), C('#e8a04c'), -0.15 + i * 0.36, 1.17, 0.22, g, { cast: false });
    add(cyl(0.115, 0.115, 0.04, 11), MAT.putih, -0.15 + i * 0.36, 1.34, 0.22, g, { cast: false }); }
  gentong(1.35, -0.15, 0.72, g).g.position.y = 1.02;
  for (const sx of [-1.7, 1.7]) add(cyl(0.055, 0.055, 3.1, 8), MAT.bambu, sx, 1.55, -0.55, g);
  sign(['ES TEH', 'Rp3.000'], 2.9, 1.5, 0, 2.85, -0.5, g, '#fff3d8', '#7a3b12', '#2e8f86');
}
pohon(75.4, -2.8, 1.15); pisang(84.6, -3.8, 1.05); jemuran(83.4, -5.0, 0.15);
potBunga(77.4, -3.4); potBunga(82.6, -3.2, 1.2); ayam(76.8, 1.6, -0.6); motor(84.8, 2.5, 0.08);
// latar rumah jauh antar zona biar tidak kosong
for (const [x, dinding, atap] of [[-46, MAT.dindingPink, MAT.genteng], [27.5, MAT.dindingPutih, MAT.gentengBiru], [43, MAT.dindingBiru, MAT.genteng], [58.5, MAT.dindingKrem, MAT.genteng], [74.5, MAT.dindingPink, MAT.gentengBiru], [92, MAT.dindingKrem, MAT.genteng]])
  rumah(x, -11.5, 6, 5, 3.4, dinding, atap, 0, {});
for (let i = 0; i < 22; i++) { const x = -48 + i * 6.8 + (i % 3); if (Math.abs(((x + 32) % 16)) < 3) continue; (i % 3 ? pohon : pisang)(x, -6.2 - (i % 4), 0.85 + (i % 3) * 0.16); }
// tetesan air talang/toren
const drips = [];
for (let i = 0; i < 8; i++) { const d = add(sph(0.05, 8, 6), MAT.air, 0, -5, 0, world, { cast: false }); d.scale.y = 1.7; d.visible = false; drips.push(d); }


// ---------- cards ----------
const CW = 1200, CH = 2000, CM = 2.25; // canvas px, card height in metres (design 600x1000 -> 2.25 m)
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;            // character cards: never outlined by the world ink
      if (card) ds = 1e4;                        // sky
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));                           // depth jump, near side only
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9); // crease
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function worldState(S, f) {
  tutupPivot.rotation.z = -(S.lid || 0) * 1.85;
  beam.visible = !!S.beam;
  if (S.cartX != null) gerobak.position.x = S.cartX;
  rain.visible = !!S.rain;
  for (const ring of splashRings) ring.visible = !!S.rain;
  if (S.rain) {
    for (let i = 0; i < RAIN_N; i++) {
      const [x, y0, z, sp] = rainSeed[i];
      const y = 9 - ((y0 + f * 0.34 * sp) % 9);
      rainPos.set([x, y, z, x + 0.06, y - 0.42, z], i * 6);
    }
    rainGeo.attributes.position.needsUpdate = true;
    splashRings.forEach((ring, i) => { const t = ((f * 0.06 + i * 0.37) % 1); ring.scale.setScalar(0.5 + t * 1.9); ring.material.opacity = 0.8 * (1 - t); });
  }
  gentongHujan.water.position.y = 0.55 + (S.fill || 0) * 0.62;
  const dripPts = S.dripPts || [];
  drips.forEach((d, i) => {
    if (!dripPts.length) { d.visible = false; return; }
    const [x, yTop, yBot, z] = dripPts[i % dripPts.length];
    const t = ((f * 0.045 + i * 0.31) % 1);
    d.visible = true; d.position.set(x, yTop - t * (yTop - yBot), z);
  });
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}


const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
