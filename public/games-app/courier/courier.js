/* "The courier of הבקתה": a scooter through the moshav at sunset, seen from behind. A finger steers.
   Its own page; nothing of it loads with the site. Everything is built here from simple shapes, one mesh for each thing. */
import * as T from './three.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), any = (l) => l[Math.random() * l.length | 0];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LANES = [-2.6, 0, 2.6], EDGE = 3.5, FAR = 150;

/* ---- the picture ---- */
const R = new T.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true, powerPreference: 'high-performance' });
const scene = new T.Scene(), cam = new T.PerspectiveCamera(58, 1, .1, 260);
scene.fog = new T.Fog(0xe09a58, 45, FAR);
const hemi = new T.HemisphereLight(0xffd9a8, 0x5a4a32, 2), sun = new T.DirectionalLight(0xffb066, 2.4);
sun.position.set(-6, 7, -9); scene.add(hemi, sun);
let sharp = Math.min(2, devicePixelRatio || 1);
function size() { R.setPixelRatio(sharp); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? 64 : 50; cam.updateProjectionMatrix(); }
addEventListener('resize', size);

// The road bends and dips far away: every material moves its points the same way.
const bend = { x: { value: 0 }, y: { value: .0016 } };
const bent = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.bx = bend.x; s.uniforms.by = bend.y;
    s.vertexShader = 'uniform float bx,by;\n' + s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);float q=mvPosition.z*mvPosition.z;mvPosition.x+=bx*q;mvPosition.y-=by*q;gl_Position=projectionMatrix*mvPosition;');
  };
  return m;
};
const LIT = bent(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const GLOW = bent(new T.MeshBasicMaterial({ vertexColors: true }));
const SHADE = bent(new T.MeshBasicMaterial({ color: 0x120a05, transparent: true, opacity: .34, depthWrite: false }));

const box = (w, h, d) => new T.BoxGeometry(w, h, d), tube = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), ball = (r, n = 9) => new T.SphereGeometry(r, n, n - 2), ring = (r, w) => new T.TorusGeometry(r, w, 7, 16);
/** parts: [shape, colour, x, y, z, turn x, turn y, turn z, stretch] */
function solid(parts) {
  return T.mergeGeometries(parts.map(([g, c, x = 0, y = 0, z = 0, a = 0, b = 0, d = 0, s]) => {
    if (g.index) g = g.toNonIndexed(); if (s) g.scale(...s); g.rotateX(a).rotateY(b).rotateZ(d).translate(x, y, z);
    const k = new T.Color(c), n = g.attributes.position.count, l = new Float32Array(n * 3); for (let i = 0; i < n; i++) { l[i * 3] = k.r; l[i * 3 + 1] = k.g; l[i * 3 + 2] = k.b; }
    g.setAttribute('color', new T.Float32BufferAttribute(l, 3)); g.deleteAttribute('uv'); return g;
  }));
}
const kits = {};
function kit(name, lit, glow, shadow) {
  const g = { lit: solid(lit), glow: glow && solid(glow) };
  if (shadow) { g.shade = new T.CircleGeometry(1, 18); g.shade.rotateX(-Math.PI / 2); g.shade.scale(shadow[0], 1, shadow[1]); g.shade.translate(0, .03, 0); }
  kits[name] = g;
}
function make(name) {
  const k = kits[name], o = new T.Group(); o.add(new T.Mesh(k.lit, LIT)); if (k.glow) o.add(new T.Mesh(k.glow, GLOW));
  if (k.shade) { const s = new T.Mesh(k.shade, SHADE); s.renderOrder = 1; o.add(s); }
  return o;
}
const P = Math.PI / 2, wheel = (x, z, r = .34, w = .24) => [tube(r, r, w, 14), '#17130f', x, r, z, 0, 0, P];

for (const [n, c] of [['carA', '#c8402c'], ['carB', '#e8e2d6'], ['carC', '#3b6ea5']]) kit(n,
  [[box(1.75, .62, 3.9), c, 0, .68, 0], [box(1.5, .58, 2), c, 0, 1.24, -.15], [box(1.54, .42, 1.7), '#1d2530', 0, 1.25, -.15], [box(1.3, .4, 2.04), '#1d2530', 0, 1.25, -.15], wheel(-.8, 1.2), wheel(.8, 1.2), wheel(-.8, -1.2), wheel(.8, -1.2), [box(1.7, .16, .1), '#2a2420', 0, .48, 1.97], [box(.5, .15, .04), '#f5c542', 0, .55, 2.03]],
  [[box(.36, .2, .06), '#fff3c4', -.6, .78, 1.96], [box(.36, .2, .06), '#fff3c4', .6, .78, 1.96], [box(.36, .16, .06), '#ff3b22', -.6, .8, -1.96], [box(.36, .16, .06), '#ff3b22', .6, .8, -1.96]], [1.25, 2.4]);
kit('tractor',
  [[box(.95, .8, 1.7), '#2f8f3f', 0, 1.15, -.95], [box(1.25, .2, 1.3), '#2f8f3f', 0, 1.02, .55], [box(1.3, .1, 1.4), '#2f8f3f', 0, 2.5, .5], [box(.09, 1.3, .09), '#222', -.55, 1.8, -.1], [box(.09, 1.3, .09), '#222', .55, 1.8, -.1], [box(.09, 1.3, .09), '#222', -.55, 1.8, 1.1], [box(.09, 1.3, .09), '#222', .55, 1.8, 1.1], [tube(.07, .07, .9), '#333', .3, 1.95, -1.3], wheel(-.95, .7, .82, .42), wheel(.95, .7, .82, .42), wheel(-.75, -1.35, .46, .28), wheel(.75, -1.35, .46, .28), [tube(.36, .36, .46, 12), '#f2c230', -.95, .82, .7, 0, 0, P], [tube(.36, .36, .46, 12), '#f2c230', .95, .82, .7, 0, 0, P], [box(.5, .6, .35), '#b5462f', 0, 1.55, .55], [ball(.24), '#d9a77c', 0, 2.03, .5], [tube(.34, .34, .05, 12), '#e6d3a1', 0, 2.2, .5]],
  [[box(.2, .16, .05), '#ff4a26', -.5, 1.1, 1.24], [box(.2, .16, .05), '#ff4a26', .5, 1.1, 1.24]], [1.35, 2]);
kit('cow',
  [[box(.85, .8, 1.6), '#f4efe6', 0, 1.1, 0], [box(.87, .45, .5), '#2a201a', 0, 1.25, .35], [box(.87, .35, .4), '#2a201a', 0, 1.0, -.5], [box(.46, .48, .6), '#f4efe6', 0, 1.6, -1.05], [box(.48, .2, .28), '#e79c8d', 0, 1.46, -1.28], [box(.7, .1, .16), '#2a201a', 0, 1.8, -.95], [cone(.06, .24), '#d8c49a', -.18, 1.94, -.95], [cone(.06, .24), '#d8c49a', .18, 1.94, -.95], ...[[-.28, .6], [.28, .6], [-.28, -.6], [.28, -.6]].map(([x, z]) => [box(.18, .75, .18), '#e5ddcf', x, .37, z]), [box(.3, .16, .3), '#e79c8d', 0, .68, .4], [box(.06, .7, .06), '#2a201a', 0, 1.1, .84]], null, [.75, 1.2]);
kit('hay', [[tube(.75, .75, 1.3, 16), '#d9a441', 0, .75, 0, 0, 0, P], [tube(.5, .5, 1.32, 14), '#c18c30', 0, .75, 0, 0, 0, P], [tube(.25, .25, 1.34, 12), '#e0b252', 0, .75, 0, 0, 0, P]], null, [.95, .95]);
kit('cones', [-.75, 0, .75].flatMap((x) => [[cone(.24, .7, 12), '#ff6a1f', x, .37, 0], [tube(.15, .185, .14, 12), '#fff', x, .36, 0], [box(.5, .05, .5), '#c94d10', x, .03, 0]]), null, [1.1, .45]);

// what stands beside the road
const roof = (w, d, h, c) => { const g = cone(1, h, 4); return [g, c, 0, 0, 0, 0, Math.PI / 4, 0, [w * .74, 1, d * .74]]; };
const house = (wall, tiles, w = 6, d = 5.4) => { const r = roof(w, d, 1.9, tiles); r[3] = 3.75; r[6] = 0; r[0].rotateY(Math.PI / 4); return [[box(w, 2.9, d), wall, 0, 1.45, 0], r, [box(1, 2, .12), '#5b3a20', 0, 1, d / 2 + .03], [box(w + .5, .16, 1.5), '#8a6a45', 0, 2.6, d / 2 + .7], [box(.14, 2.6, .14), '#6d4a2a', -w / 2, 1.3, d / 2 + 1.3], [box(.14, 2.6, .14), '#6d4a2a', w / 2, 1.3, d / 2 + 1.3]]; };
const lights = (w = 6, d = 5.4) => [[box(1.1, .95, .1), '#ffd98a', -1.8, 1.6, d / 2 + .02], [box(1.1, .95, .1), '#ffd98a', 1.8, 1.6, d / 2 + .02], [box(.1, .95, 1.1), '#ffcf75', -w / 2 - .02, 1.6, .6], [box(.1, .95, 1.1), '#ffcf75', w / 2 + .02, 1.6, .6]];
kit('house0', house('#efe0c6', '#b5482c'), lights(), [4.4, 4]);
kit('house1', house('#e3c9a0', '#8f3a24', 7, 5.4), lights(7), [5, 4]);
kit('house2', house('#f6efe2', '#c65f33'), lights(), [4.4, 4]);
kit('cypress', [[tube(.13, .17, .8), '#5b3f26', 0, .4, 0], [cone(.8, 4.6, 9), '#2f5a33', 0, 2.9, 0], [cone(.62, 3.4, 9), '#3a6a3a', 0, 3.7, 0]], null, [1, 1]);
kit('tree', [[tube(.17, .26, 1.7), '#6a4a2c', 0, .85, 0], [ball(1.25), '#4c7a37', 0, 2.5, 0], [ball(.95), '#5e8f42', .75, 2.2, .3], [ball(.9), '#416b30', -.7, 2.15, -.2], ...[[.5, 2.6, 1.05], [-.4, 2.1, 1], [1.2, 2.3, .8], [-.9, 2.5, .6]].map(([x, y, z]) => [ball(.13, 6), '#f08a24', x, y, z])], null, [1.5, 1.4]);
kit('palm', [[tube(.17, .27, 4.6), '#7a5a38', 0, 2.3, 0], ...[0, 1, 2, 3, 4, 5, 6].map((i) => { const g = box(.34, .07, 2.3); g.translate(0, 0, 1.15); g.rotateX(.42); return [g, i % 2 ? '#4d7d3a' : '#5d9145', 0, 4.65, 0, 0, i * .9, 0]; })], null, [1.6, 1.6]);
kit('lamp', [[tube(.06, .09, 4.4), '#3a3029', 0, 2.2, 0], [box(1.5, .08, .1), '#3a3029', -.7, 4.35, 0]], [[box(.6, .1, .24), '#ffe2a0', -1.25, 4.27, 0]]);
kit('fence', [[box(.09, .08, 6), '#a07a4c', 0, .85, 0], [box(.09, .08, 6), '#a07a4c', 0, .5, 0], ...[-2.9, -1.45, 0, 1.45, 2.9].map((z) => [box(.13, 1.05, .13), '#8a6538', 0, .52, z])]);
kit('tank', [[tube(1.1, 1.1, 1.8, 14), '#d9d4c8', 0, 6.6, 0], [cone(1.25, .6, 14), '#a8452c', 0, 7.8, 0], ...[[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]].map(([x, z]) => [box(.14, 5.8, .14), '#6d5a45', x, 2.9, z]), [box(1.9, .1, .1), '#6d5a45', 0, 3, .8]], null, [1.6, 1.6]);
const truck = [[box(5.4, 2.4, 2.4), '#2c1d13', 0, 1.7, 0], [box(5.5, .2, 2.5), '#e9a13b', 0, 2.95, 0], [box(3, .1, 1.2), '#e9a13b', 0, 2.55, 1.7, .25], [box(3.1, .12, .5), '#8a5a2c', 0, 1.25, 1.4], wheel(-1.7, .9, .42), wheel(1.7, .9, .42)];
kit('hut', truck, [[box(2.8, 1.05, .1), '#ffd98a', 0, 1.9, 1.19]], [3.4, 2]);

const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
const word = (bg, ink, text, px = 74) => paint(256, 128, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ink; g.font = `900 ${px}px Heebo, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, w / 2, h / 2 + 4); });

/* ---- the courier ---- */
const rider = new T.Group(), body = new T.Group(); rider.add(body); scene.add(rider);
kit('scooter', [[box(.34, .14, 1.05), '#b5371f', 0, .42, .05], [box(.42, .42, .75), '#c8402c', 0, .66, .5], [box(.36, .12, .8), '#1a1411', 0, .92, .42], [box(.44, .75, .12), '#c8402c', 0, .75, -.5, -.22], [tube(.045, .045, .75), '#2a2420', 0, 1.1, -.58, -.22], [box(.8, .06, .06), '#1a1411', 0, 1.42, -.5], [box(.12, .1, .05), '#333', -.42, 1.55, -.5], [box(.12, .1, .05), '#333', .42, 1.55, -.5], wheel(0, .72, .3, .16), wheel(0, -.72, .3, .16), [box(.2, .16, .04), '#f5c542', 0, .52, .93]],
  [[box(.26, .1, .05), '#ff3b22', 0, .8, .89], [ball(.1, 8), '#fff6cf', 0, 1.18, -.66]], [.5, 1.05]);
kit('man', [[box(.5, .62, .3), '#1f1813', 0, 1.38, .22, -.1], [box(.52, .1, .31), '#e9a13b', 0, 1.3, .22, -.1], [box(.15, .15, .6), '#1f1813', -.33, 1.42, -.1, .25], [box(.15, .15, .6), '#1f1813', .33, 1.42, -.1, .25], [box(.17, .17, .62), '#33404f', -.17, .98, -.02], [box(.17, .17, .62), '#33404f', .17, .98, -.02], [box(.15, .5, .17), '#33404f', -.18, .72, -.3], [box(.15, .5, .17), '#33404f', .18, .72, -.3], [ball(.27, 12), '#f4efe6', 0, 1.95, .1], [tube(.275, .275, .1, 14), '#e9a13b', 0, 1.97, .1], [box(.36, .15, .1), '#1d2530', 0, 1.93, -.14]]);
kit('crate', [[box(.78, .7, .64), '#20150d', 0, 1.42, .78], [box(.82, .08, .68), '#e9a13b', 0, 1.8, .78]]);
body.add(make('scooter'), make('man'), make('crate'));
const sign = new T.Mesh(new T.PlaneGeometry(.7, .35), bent(new T.MeshBasicMaterial({ map: word('#20150d', '#f0ad45', 'הבקתה') }))); sign.position.set(0, 1.42, 1.105); body.add(sign);
const beam = new T.Mesh(new T.PlaneGeometry(5, 13, 1, 14), bent(new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, map: paint(64, 128, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const far = 1 - y / h, half = .16 + far * .8, side = Math.abs(x / w * 2 - 1) / half, a = Math.max(0, 1 - side * side) * Math.min(1, far * 7) * (1 - far) ** 1.3, k = (y * w + x) * 4; d.data[k] = 255; d.data[k + 1] = 226; d.data[k + 2] = 160; d.data[k + 3] = a * 190; } g.putImageData(d, 0, 0); }) })));
beam.rotation.x = -P; beam.position.set(0, .05, -7.1); beam.renderOrder = 2; rider.add(beam);

/* ---- the road ---- */
const strip = (w, map, y, x = 0) => { const g = new T.PlaneGeometry(w, FAR + 20, 1, 70); g.rotateX(-P); const m = new T.Mesh(g, bent(new T.MeshLambertMaterial({ map }))); m.position.set(x, y, -FAR / 2 + 10); scene.add(m); return m; };
const roadMap = paint(256, 256, (g) => {
  g.fillStyle = '#4a423c'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < .5 ? '#ffffff0d' : '#0000001c'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.fillStyle = '#e8dcc6'; for (const x of [90, 162]) g.fillRect(x, 0, 5, 128); g.fillRect(8, 0, 5, 256); g.fillRect(243, 0, 5, 256);
});
const fieldMap = paint(512, 256, (g) => { g.fillStyle = '#7d8a45'; g.fillRect(0, 0, 512, 256); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#8b9850' : '#6f7c3b'; g.fillRect(i * 32, 0, 16, 256); } for (let i = 0; i < 1800; i++) { g.fillStyle = Math.random() < .5 ? '#a5a85a55' : '#4f5f2b55'; g.fillRect(Math.random() * 512, Math.random() * 256, 3, 3); } });
const dirtMap = paint(64, 64, (g) => { g.fillStyle = '#a98456'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 260; i++) { g.fillStyle = Math.random() < .5 ? '#c09a6a' : '#8f6d44'; g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2); } });
for (const [m, x, y] of [[roadMap, 1, 16], [fieldMap, 5, 12], [dirtMap, 1, 60]]) { m.wrapS = m.wrapT = T.RepeatWrapping; m.repeat.set(x, y); }
strip(8.2, roadMap, .01); strip(170, fieldMap, -.06); strip(2.6, dirtMap, .005, 5.3); strip(2.6, dirtMap, .005, -5.3);
const LONG = FAR + 20;

/* ---- the light where an order is handed over ---- */
const gateMat = bent(new T.MeshBasicMaterial({ color: 0xffc24b, transparent: true, opacity: .34, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, map: paint(8, 128, (g) => { const l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, '#fff0'); l.addColorStop(1, '#fff'); g.fillStyle = l; g.fillRect(0, 0, 8, 128); }) }));
const gateGeo = new T.CylinderGeometry(1.45, 1.45, 5, 24, 1, true), discGeo = new T.CircleGeometry(1.45, 24); discGeo.rotateX(-P);
const discMat = bent(new T.MeshBasicMaterial({ color: 0xffc24b, transparent: true, opacity: .55, depthWrite: false }));
kit('burger', [[tube(.5, .46, .16, 16), '#d58a3a', 0, .1, 0], [tube(.55, .55, .14, 16), '#5a2f1a', 0, .26, 0], [tube(.6, .6, .05, 9), '#6fae3b', 0, .36, 0], [tube(.52, .52, .06, 16), '#d8392b', 0, .42, 0], [ball(.52, 14), '#e09a45', 0, .44, 0, 0, 0, 0, [1, .72, 1]]]);
const friesMap = new T.TextureLoader().load('fries.webp'); friesMap.colorSpace = T.SRGBColorSpace;
const friesMat = bent(new T.SpriteMaterial({ map: friesMap, transparent: true }));
// a sprite has its own way to place its points
friesMat.onBeforeCompile = (s) => { s.uniforms.bx = bend.x; s.uniforms.by = bend.y; s.vertexShader = 'uniform float bx,by;\n' + s.vertexShader.replace('mvPosition.xy += rotatedPosition;', 'mvPosition.xy += rotatedPosition;float q=mvPosition.z*mvPosition.z;mvPosition.x+=bx*q;mvPosition.y-=by*q;'); };

/* ---- sound ---- */
const S = { on: true, ac: null };
function wakeSound() {
  try {
    if (!S.ac) {
      const a = S.ac = new (window.AudioContext || window.webkitAudioContext)(), f = a.createBiquadFilter(); S.out = a.createGain(); S.out.gain.value = .6; S.out.connect(a.destination);
      f.type = 'lowpass'; f.frequency.value = 420; S.hum = a.createGain(); S.hum.gain.value = 0; S.engine = [1, 1.51].map((m) => { const o = a.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60 * m; o.connect(f); o.start(); return [o, m]; }); f.connect(S.hum).connect(S.out);
    }
    if (S.ac.state !== 'running') S.ac.resume().catch(() => {});
  } catch { S.ac = null; }
}
const live = () => S.on && S.ac && S.ac.state === 'running';
function beep(f, f2, len, vol, at = 0, type = 'sine') { if (!live()) return; const a = S.ac, t = a.currentTime + at, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(S.out); o.start(t); o.stop(t + len + .02); }
function hiss(len, vol, hz) { if (!live()) return; const a = S.ac, b = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = hz; g.gain.value = vol; s.connect(f).connect(g).connect(S.out); s.start(); }

/* ---- the game ---- */
const HOMES = ['הבית עם הגג האדום', 'הבית ליד הפרדס', 'הבית מול השדה', 'הבית עם הדקל', 'הבית ליד הרפת', 'הבית בסוף הרחוב', 'הבית עם הגדר מעץ', 'הבית ליד מגדל המים'];
const PRAISE = ['נמסר!', 'חם חם!', 'בתיאבון!', 'איזה שליח!'];
let state = 'wait', things = [], x = 1.3, want = 1.3, lean = 0, speed = 9, dist = 0, score = 0, sent = 0, lives = 3, safe = 0, shake = 0, heat = 1, nextRow = 0, nextSide = 0, nextOrder = 0, order = null, turn = 0, turnTo = 0, turnAt = 0, night = 0, clock = 0, best = 0;
try { best = +localStorage.getItem('habikta_courier_best') || 0; } catch { /* fine without */ }

const put = (o, kind, px, z, more = {}) => { o.position.set(px, o.position.y, z); scene.add(o); const it = { o, kind, v: 0, w: .8, l: 1, ...more }; things.push(it); return it; };
function wayside(z) {
  for (const s of [-1, 1]) {
    const r = Math.random();
    if (r < .34) { const o = make(any(['house0', 'house1', 'house2'])); o.rotation.y = -s * P; put(o, 'side', s * rnd(12.5, 15), z); if (Math.random() < .6) put(make('fence'), 'side', s * 7.2, z + rnd(-2, 2)); }
    else if (r < .56) put(make('cypress'), 'side', s * rnd(7.6, 10), z);
    else if (r < .78) put(make('tree'), 'side', s * rnd(8, 12), z);
    else if (r < .9) put(make('palm'), 'side', s * rnd(7.6, 9), z);
    else if (r < .94) put(make('tank'), 'side', s * rnd(14, 18), z);
    else put(make('fence'), 'side', s * 7.2, z);
    if (Math.random() < .5) put(make(any(['tree', 'cypress', 'hay'])), 'side', s * rnd(19, 38), z + rnd(-4, 4));
  }
}
function row(z) {
  // one lane always stays open, two after a while are not
  const open = LANES.indexOf(any(LANES)), two = Math.random() < Math.min(.75, .2 + dist / 2600), blocked = LANES.map((_, i) => i).filter((i) => i !== open).sort(() => Math.random() - .5).slice(0, two ? 2 : 1);
  for (const i of blocked) {
    const X = LANES[i], r = Math.random();
    if (i === 0 && r < .8 || r < .28) { const o = make(any(['carA', 'carB', 'carC'])), on = i === 0 || Math.random() < .3; if (!on) o.rotation.y = Math.PI; put(o, 'hit', X, z, { v: on ? rnd(4, 8) : -rnd(3, 5), w: 1.2, l: 2.1 }); }
    else if (r < .5) put(make('tractor'), 'hit', X, z, { v: -rnd(2, 4), w: 1.25, l: 1.7 });
    else if (r < .7) { const o = make('cow'); o.rotation.y = rnd(-2, 2); put(o, 'hit', X, z, { w: .8, l: 1, cow: true }); }
    else if (r < .85) put(make('hay'), 'hit', X, z, { w: .95, l: .8 });
    else put(make('cones'), 'hit', X, z, { w: 1.15, l: .35 });
  }
  if (Math.random() < .55) { const s = new T.Sprite(friesMat); s.scale.set(1.25, .68, 1); s.position.y = .95; put(s, 'fries', LANES[open], z + rnd(-5, 5), { w: .95, l: .9 }); }
}
function newOrder() {
  const s = Math.random() < .5 ? -1 : 1, z = -Math.min(FAR - 8, 70 + speed * 3), g = new T.Group(), tubeOf = new T.Mesh(gateGeo, gateMat), disc = new T.Mesh(discGeo, discMat), b = make('burger');
  tubeOf.position.y = 2.5; tubeOf.renderOrder = 3; disc.position.y = .04; disc.renderOrder = 2; b.position.y = 1.7; b.scale.setScalar(1.25); g.add(tubeOf, disc, b);
  const home = make(any(['house0', 'house1', 'house2'])); home.rotation.y = -s * P; put(home, 'side', s * 11.6, z);
  things = things.filter((t) => { const bad = t.kind !== 'side' && Math.abs(t.o.position.z - z) < 9 && Math.sign(t.o.position.x || 1) === s && Math.abs(t.o.position.x) > 1; if (bad) scene.remove(t.o); return !bad; });
  order = put(g, 'order', s * 2.75, z, { w: 1.5, l: 1.7, b }); order.from = -z; heat = Math.max(heat, .55); $('go').hidden = false; $('go').children[0].textContent = any(HOMES); order.side = s;
}
const say = (t) => { const e = $('say'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); };
const show = () => { $('score').firstChild.data = score; $('score').lastChild.textContent = `משלוחים: ${sent}`; [...$('lives').children].forEach((h, i) => h.classList.toggle('off', i >= lives)); };

function reset() {
  for (const t of things) scene.remove(t.o); things = []; order = null; x = want = 1.3; lean = 0; speed = 10; dist = 0; score = sent = 0; lives = 3; safe = 1; shake = 0; heat = 1; turn = turnTo = turnAt = 0; night = 0; nextRow = 46; nextSide = 0; nextOrder = 55;
  for (let z = 6; z > -FAR; z -= 9) wayside(z);
  const h = make('hut'), s = new T.Mesh(new T.PlaneGeometry(2.6, .8), bent(new T.MeshBasicMaterial({ map: word('#2c1d13', '#f0ad45', 'הבקתה', 88) }))); things = things.filter((t) => { const near = t.o.position.x > 0 && t.o.position.x < 14 && t.o.position.z > -20; if (near) scene.remove(t.o); return !near; });
  s.position.set(0, 3.45, 1.15); h.add(s); h.rotation.y = -.95; put(h, 'side', 7.4, -7.5); show();
}
function over() {
  tell('habikta-play-end'); state = 'over'; const top = score > best; if (top) { best = score; try { localStorage.setItem('habikta_courier_best', String(best)); } catch { /* fine without */ } }
  $('go').hidden = $('kmh').hidden = true; $('card').hidden = false; $('card').children[0].textContent = top ? 'שיא חדש!' : 'סוף משמרת';
  $('card').children[1].textContent = `מסרת ${sent === 1 ? 'משלוח אחד' : `${sent} משלוחים`} וצברת ${score} נקודות.${top ? '' : ` השיא שלך: ${best}.`}`; $('start').textContent = 'עוד משמרת'; setTimeout(() => $('start').focus({ preventScroll: true }), 400);
}
function crash() {
  lives--; safe = 1.8; shake = 1; speed = Math.max(8, speed * .5); hiss(.4, 1.2, 700); beep(170, 50, .35, .5, 0, 'triangle'); try { navigator.vibrate?.(90); } catch { /* no */ } show(); say(lives ? 'אוי!' : ''); if (!lives) over();
}
const deliver = () => { const hot = heat > .4; sent++; score += hot ? 150 : 100; heat = 1; order.done = true; order = null; nextOrder = dist + rnd(40, 70); $('go').hidden = true; say(hot ? any(PRAISE) : 'נמסר, קצת קר'); beep(784, 790, .25, .35); beep(1175, 1180, .4, .35, .1); beep(1568, 1570, .5, .16, .1); show(); };

const day = [['#5b3a6b', '#d9703f', '#ffc67a'], ['#0d1230', '#2a2850', '#5b4a72']].map((l) => l.map((c) => new T.Color(c))), mix = new T.Color();
let painted = -1;
function light() {
  if (Math.abs(night - painted) < .01) return; painted = night;
  const c = day[0].map((d, i) => '#' + mix.copy(d).lerp(day[1][i], night).getHexString());
  $('sky').style.background = `linear-gradient(${c[0]} 0%,${c[1]} 34%,${c[2]} 47%,${c[2]} 100%)`; scene.fog.color.set(c[2]).lerp(mix.set(c[1]), .25);
  hemi.intensity = 2.1 - night * 1.1; hemi.color.set('#ffd9a8').lerp(mix.set('#8f9be0'), night); sun.intensity = 2.4 - night * 1.9; beam.material.opacity = .25 + night * .75;
}

function tick(dt) {
  clock += dt; const run = state === 'run', slow = state === 'over';
  if (run) speed = Math.min(31, speed + dt * (speed < 16 ? 1.5 : .22)); else if (slow) speed = Math.max(0, speed - dt * 14); else speed = 0;
  const go = speed * dt; dist += go;
  for (const m of [roadMap, fieldMap, dirtMap]) m.offset.y = (dist / LONG * m.repeat.y) % 1;
  // the road turns now and then
  if (run && dist > turnAt) { turnTo = rnd(-1, 1) * .0021; turnAt = dist + rnd(90, 190); }
  turn += (turnTo - turn) * Math.min(1, dt * .5); bend.x.value = turn;
  if (run) night = clamp((dist - 500) / 1500, 0, 1); light();
  // steering
  const was = x; x += (want - x) * Math.min(1, dt * 9); lean += (clamp((x - was) / Math.max(dt, .001) * .055, -.5, .5) - lean) * Math.min(1, dt * 12);
  rider.position.x = x; body.rotation.z = -lean; body.rotation.y = -lean * .35; body.position.y = calm ? 0 : Math.sin(clock * 26) * .012 * Math.min(1, speed / 10);
  safe = Math.max(0, safe - dt); body.visible = !(safe > 0 && run && lives < 3) || Math.sin(clock * 34) > -.2;
  shake = Math.max(0, shake - dt * 2.4);

  if (run) {
    while (nextSide < dist) { wayside(-FAR + 2); if (Math.random() < .75) { const s = Math.random() < .5 ? -1 : 1, o = make('lamp'); if (s < 0) o.rotation.y = Math.PI; put(o, 'side', s * 6.3, -FAR + 5); } nextSide += 9; }
    if (dist > nextRow) { row(-FAR + 6); nextRow = dist + Math.max(17, 30 - dist / 260); }
    if (!order && dist > nextOrder) newOrder();
    if (order) { heat = Math.max(0, heat - dt / 15); const m = Math.max(0, Math.round(-order.o.position.z)); $('go').children[1].textContent = `${m} מ׳ · ${order.side > 0 ? 'בצד ימין' : 'בצד שמאל'}`; $('heat').firstElementChild.style.transform = `scaleX(${heat})`; }
  }
  things = things.filter((t) => {
    const p = t.o.position; p.z += go + (run || slow ? t.v * dt : 0);
    if (t.cow && run) t.o.rotation.y += Math.sin(clock * 1.7 + p.x) * dt * .3;
    if (t.kind === 'order') { t.b.rotation.y += dt * 2.2; t.b.position.y = 1.7 + Math.sin(clock * 3) * .15; if (t.done) t.o.scale.setScalar(Math.max(.01, t.o.scale.x - dt * 4)); }
    if (t.kind === 'fries') p.y = .95 + Math.sin(clock * 4 + p.x) * .08;
    if (run && t.kind !== 'side' && !t.done) {
      const dx = Math.abs(p.x - x), dz = Math.abs(p.z);
      if (dz < t.l + .8 && dx < t.w + (t.kind === 'hit' ? .3 : .45)) {
        if (t.kind === 'hit') { if (!safe) { t.done = true; crash(); } }
        else if (t.kind === 'fries') { score += 10; heat = Math.min(1, heat + .12); beep(620, 940, .12, .28); show(); scene.remove(t.o); return false; }
        else if (t === order) deliver();
      } else if (t.kind === 'hit' && !t.near && p.z > t.l && dx < t.w + .95 && speed > 13 && !safe) { t.near = true; score += 25; say('מילימטר!'); hiss(.3, .5, 1500); show(); }
      if (t === order && p.z > 4) { order = null; nextOrder = dist + 35; $('go').hidden = true; say('פספסת את הבית'); beep(300, 170, .35, .3, 0, 'triangle'); heat = .6; }
    }
    if (p.z > 14) { scene.remove(t.o); return false; } return true;
  });
  if (run) $('kmh').firstChild.data = Math.round(speed * 2.7);
  if (S.ac) { const v = live() && (run || slow) ? .05 + speed * .0022 : 0; S.hum.gain.setTargetAtTime(speed > .5 ? v : 0, S.ac.currentTime, .08); for (const [o, m] of S.engine) o.frequency.setTargetAtTime((52 + speed * 4.2) * m, S.ac.currentTime, .06); }
  // the camera
  const wait = state === 'wait', j = calm ? 0 : shake * shake * .35;
  cam.position.set(wait ? 2.6 : x * .62 + rnd(-j, j), wait ? 2.3 : 3.15 + rnd(-j, j), wait ? 4.6 : 5.9); cam.lookAt(wait ? .9 : x * .72, wait ? .7 : 1.25, wait ? -2 : -7); if (!calm && !wait) cam.rotateZ(-lean * .07);
}

/* for the site's anonymous count of plays (src/lib/gamePlays.ts), when the site shows this page in its frame */
function tell(type, more) { if (parent !== window) parent.postMessage({ type, ...more }, location.origin); }

/* ---- fingers and keys ---- */
let from = null;
addEventListener('pointerdown', (e) => { wakeSound(); if (state === 'run' && !e.target.closest('button')) from = { id: e.pointerId, x: e.clientX, w: want }; });
addEventListener('pointermove', (e) => { if (from && e.pointerId === from.id) { want = clamp(from.w + (e.clientX - from.x) / Math.min(innerWidth, 520) * 11, -EDGE, EDGE); if (Math.abs(want) === EDGE) from = { id: from.id, x: e.clientX, w: want }; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { from = null; });
const held = {};
addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) { held[e.key] = true; e.preventDefault(); } });
addEventListener('keyup', (e) => { held[e.key] = false; });
$('start').onclick = () => { wakeSound(); reset(); state = 'run'; tell('habikta-play-start', { game: 'courier' }); $('card').hidden = true; $('hud').hidden = $('kmh').hidden = false; $('start').blur(); };
$('mute').onclick = () => { S.on = !S.on; $('mute').textContent = S.on ? '🔊' : '🔇'; $('mute').setAttribute('aria-pressed', String(!S.on)); };

/* ---- every frame ---- */
let last = 0, slowFor = 0, count = 0;
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) { last = 0; return; }
  const real = last ? (now - last) / 1000 : .016; last = now; const dt = Math.min(.05, real);
  if (state === 'run') { if (held.ArrowLeft) want = clamp(want - dt * 9, -EDGE, EDGE); if (held.ArrowRight) want = clamp(want + dt * 9, -EDGE, EDGE); }
  // a weak phone gets fewer dots instead of a jumpy game
  if (++count > 60 && sharp > 1) { slowFor = real > .024 ? slowFor + real : Math.max(0, slowFor - real); if (slowFor > 1.2) { sharp = Math.max(1, sharp - .35); slowFor = 0; size(); } }
  tick(dt); R.render(scene, cam);
}
addEventListener('visibilitychange', () => { if (document.hidden && S.ac) S.ac.suspend().catch(() => {}); else if (S.ac && S.on) S.ac.resume().catch(() => {}); });
size(); reset(); light(); requestAnimationFrame(frame);
window.__courier = { get s() { return { state, x, speed, dist, score, sent, lives, calls: R.info.render.calls, tri: R.info.render.triangles, sharp }; }, steer: (v) => { want = v; }, tick, things: () => things, draw: () => R.render(scene, cam), order: () => order };
