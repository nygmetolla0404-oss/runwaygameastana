// Персонажи: герой, дед-зомби и пёс. Скелет, материалы, волосы прядями, анимация
import { THREE, U, rnd, R, clamp, lerp, smooth, tileNoise, pixels, canvas, tex, json, geoFrom, img } from './core.js';
const V3 = THREE.Vector3, Q = THREE.Quaternion, X = new V3(1, 0, 0);
export const FP = [-.8, .4, .9, -.8];
export const A = { g: {}, t: {} };
const MESH = ['h_skin', 'h_eyes', 'h_lash', 'h_tee', 'h_tee_print', 'h_knit', 'h_henley', 'h_jacket', 'h_shirt', 'h_puffer', 'h_coat', 'h_hoodie', 'h_hoodie_print', 'h_jog', 'h_jeans', 'h_jeans2', 'h_cargo', 'h_shoe1', 'h_shoe2', 'h_shoe3', 'h_boot', 'h_hair1', 'h_hair4', 'h_hairL', 'puffer', 'hoodie', 'coat', 'pants', 'old_skin', 'z1_skin', 'z2_skin', 'z3_skin', 'boot', 'sole', 'handloL', 'handloR', 'dog'];

export async function loadPeople(tick) {
  const w = p => p.then(v => (tick(), v));
  const HD = ['old', 'z1', 'z2', 'z3'], TX = [...'suit6 suit6_n suit5 suit5_n suit1 suit1_n knit knit_n henley henley_n jog cargo cargo_n shoe1 shoe1_n sneak shoe3 jog_n boot boot_n eye'.split(' ').map(n => ['t_' + n + '.jpg', !n.endsWith('_n')]), ...'hair1 hair4 hairL lash'.split(' ').map(n => ['t_' + n + '.webp', true]), ['hf.jpg', true], ['hf_b.jpg', false], ['hb.jpg', true]];
  const [righ, hh, tx] = await Promise.all([w(json('righ')), w(json('h_head')), Promise.all(TX.map(([n, c]) => w(img(n, c))))]); A.x = {}; TX.forEach(([n], i) => { A.x[n.split('.')[0].replace('t_', '')] = tx[i]; tx[i].wrapS = tx[i].wrapT = THREE.RepeatWrapping; });
  { const [a, b, c, d] = hh.crop; for (const n of ['hf', 'hf_b']) { A.x[n].repeat.set(1 / (b - a), 1 / (d - c)); A.x[n].offset.set(-a / (b - a), -c / (d - c)); } } A.righ = righ; hh.p = hh.p.flat(); A.hero = headGrid(hh);
  const [rig, hs, fs, bs, ms] = await Promise.all([w(json('rig')), Promise.all(HD.map(n => w(json(n + '_head')))), Promise.all(HD.map(n => w(img(n + '_face.jpg', true)))), Promise.all(HD.map(n => w(img(n + '_bump.jpg')))), Promise.all(MESH.map(n => w(json(n))))]);
  A.rig = rig; MESH.forEach((n, i) => { A.g[n] = geoFrom(ms[i]); if (n === 'h_skin') A.hs = { nh: ms[i].nh, hide: ms[i].hide }; }); A.h = {}; HD.forEach((n, i) => { A.h[n] = { ...headGrid(hs[i]), map: fs[i], bmp: bs[i] }; for (const t of [fs[i], bs[i]]) t.wrapS = THREE.RepeatWrapping; });
  makeTextures();
}
export const LOAD_STEPS = MESH.length + 43;

function headGrid(m) {
  const { nu, nv } = m, n = nu * nv, P = new Float32Array(n * 3), T = new Float32Array(n * 2), I = [];
  for (let i = 0; i < n * 3; i++) P[i] = m.p[i] * 1e-5;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * nu + i; T[k * 2] = i / (nu - 1); T[k * 2 + 1] = 1 - j / (nv - 1); }
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i, b = a + nu; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; // сшиваем нормали на затылке и полюсах
  for (let j = 0; j < nv; j++) { const a = j * nu, b = a + nu - 1, v = new V3().fromBufferAttribute(N, a).add(new V3().fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  for (let i = 0; i < nu; i++) { N.setXYZ(i, 0, 1, 0); N.setXYZ((nv - 1) * nu + i, 0, -1, 0); }
  if (N.getZ((nv >> 1) * nu + (nu >> 1)) < 0) { for (let i = 0; i < N.array.length; i++) if ((i / 3 | 0) >= nu && (i / 3 | 0) < n - nu) N.array[i] *= -1; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.setIndex(I); }
  return { ...m, g, P, N: N.array };
}
// Точка на голове по дробным координатам сетки
function at(h, u, v) { const i = Math.min(h.nu - 2, u | 0), j = Math.min(h.nv - 2, v | 0), a = u - i, b = v - j, o = [], k = j * h.nu + i; const S = (A, s, c) => lerp(lerp(A[k * s + c], A[(k + 1) * s + c], a), lerp(A[(k + h.nu) * s + c], A[(k + h.nu + 1) * s + c], a), b); for (let c = 0; c < 3; c++) o[c] = S(h.P, 3, c); const n = new V3(S(h.N, 3, 0), S(h.N, 3, 1), S(h.N, 3, 2)).normalize(); return { p: new V3(...o), n, h: S(h.h, 1, 0) }; }

function makeTextures() {
  const n = 512, a = tileNoise(n, 8, 5), b = tileNoise(n, 64, 3), c = tileNoise(n, 16, 4), T = A.t;
  const G = (f, o) => tex(pixels(n, (x, y, i) => { const v = f(x, y, i); return Array.isArray(v) ? v : [v, v, v]; }), o);
  T.skin = G((x, y, i) => 128 + (b[i] - .5) * 150 + (a[i] - .5) * 40, { srgb: false });
  T.heather = G((x, y, i) => { const s = 212 + (b[(y * n + (x * 4 % n))] - .5) * 60 + (b[((y * 4 % n) * n + x)] - .5) * 26 + (rnd() - .5) * 22; return [s, s, s * 1.01]; });
  T.knit = G((x, y) => 128 + (b[y * n + x] - .5) * 90 + (rnd() - .5) * 60, { srgb: false });
  T.twill = G((x, y) => 128 + 46 * Math.sin((x + y) / n * 6.283 * 64) + (rnd() - .5) * 46, { srgb: false });
  T.denim = G((x, y, i) => { const s = 150 + 34 * Math.sin((x + y) / n * 6.283 * 64) + (rnd() - .5) * 46 + (a[i] - .5) * 130; return [s * .92, s, s * 1.08]; });
  T.nylon = G((x, y, i) => 128 + (a[i] - .5) * 60 + 10 * Math.sin(x / n * 6.283 * 128) * Math.sin(y / n * 6.283 * 128), { srgb: false });
  T.camo = G((x, y, i) => a[i] > .56 ? [232, 236, 240] : c[i] > .55 ? [128, 140, 150] : a[i] < .42 ? [70, 78, 88] : [186, 196, 204]);
  T.felt = G((x, y, i) => { const s = 190 + (c[i] - .5) * 90 + (rnd() - .5) * 34; return [s, s, s]; });
  T.rot = G((x, y, i) => { const s = 130 + (a[i] - .5) * 120 + (c[i] - .5) * 60; return [s, s * .96, s * .88]; });
  T.print = printTex('OFF'); T.print2 = printTex('2027'); T.printW = printTex('QAZ', '#eceae2'); T.print2W = printTex('2027', '#eceae2'); T.printA = printTex('ASTANA');
  // чапан с самостоятельно нарисованным рогообразным орнаментом
  T.chapan = tex(canvas(1024, 1024, (g, w) => {
    g.fillStyle = '#123f73'; g.fillRect(0, 0, w, w); for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${rnd() > .5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(rnd() * w, rnd() * w, 3, 1); }
    g.strokeStyle = '#e2b659'; g.lineCap = 'round';
    for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { const x = k * 256 + 128, y = r * 256 + 128; if ((r + k) % 2) { g.lineWidth = 6; g.strokeRect(x - 14, y - 14, 28, 28); continue; }
      g.lineWidth = 13; for (const s of [-1, 1]) for (const t of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + s * 14, y + t * 62, x + s * 86, y + t * 80, x + s * 82, y + t * 34); g.bezierCurveTo(x + s * 78, y + t * 8, x + s * 40, y + t * 20, x + s * 52, y + t * 40); g.stroke(); } }
  }));
  T.rag = tex(canvas(n, n, g => { const d = g.createImageData(n, n), q = d.data; for (let i = 0; i < n * n; i++) { const s = 120 + (a[i] - .5) * 190 + (c[i] - .5) * 90 + (rnd() - .5) * 26; q[i * 4] = s; q[i * 4 + 1] = s * .95; q[i * 4 + 2] = s * .86; q[i * 4 + 3] = a[i] * .55 + c[i] * .45 > .655 ? 0 : 255; } g.putImageData(d, 0, 0); }));
  const eye = (iris, core, vein) => tex(canvas(256, 128, (g, w, h) => { g.fillStyle = '#d9d2b4'; g.fillRect(0, 0, w, h); for (let k = 0; k < 60; k++) { let x = R(0, w), y = R(0, h); g.strokeStyle = `rgba(${vein},${R(.2, .7)})`; g.lineWidth = R(.4, 1.3); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) g.lineTo(x += R(-9, 9), y += R(-7, 7)); g.stroke(); } const q = g.createRadialGradient(64, 64, 2, 64, 64, 25); q.addColorStop(0, core); q.addColorStop(.25, core); q.addColorStop(.34, iris); q.addColorStop(.85, iris); q.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), { repeat: false });
  T.eyeR = eye('#e0361a', '#ffd9a0', '140,20,14'); T.eyeW = eye('#cfd8d6', '#8f9c9c', '120,26,20'); T.eyeY = eye('#d8b52a', '#120a04', '130,30,16');
}
function printTex(word, ink = '#24272b', sub = 'АСТАНА · ТҮНГІ ЖҮГІРІС') { // рисунок на груди
  return tex(canvas(512, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.font = '900 190px Arial Black, Impact, sans-serif'; g.fillStyle = ink; g.fillText(word, 270, 215, 400);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { g.beginPath(); g.arc(R(60, 470), R(60, 225), rnd() ** 3 * 9, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#f0802c'; g.save(); g.translate(66, 160); g.rotate(-.12); for (let i = 0; i < 5; i++) g.fillRect(-14 + i * 5, -70 + i * 24, 34, 19); g.restore();
    g.font = '700 27px Arial, sans-serif'; g.fillStyle = ink; g.fillText(sub, 256, 268, 380); g.fillStyle = '#f0802c'; g.fillRect(346, 284, 110, 15);
  }), { repeat: false });
}

// ————— Волосы: каждая прядь — отдельная изогнутая лента
function strands(list, seg = 5) {
  const n = list.length, P = new Float32Array(n * (seg + 1) * 6), N = new Float32Array(P.length), C = new Float32Array(P.length), TG = new Float32Array(P.length), I = new Uint32Array(n * seg * 6); let v = 0, q = 0;
  const p = new V3(), d = new V3(), s = new V3(), nn = new V3();
  for (const h of list) {
    p.copy(h.p); d.copy(h.d).normalize(); const step = h.len / seg, k0 = v / 3;
    s.crossVectors(d, h.n); if (s.lengthSq() < .01) s.set(1, 0, 0); s.normalize().applyAxisAngle(d, h.tw || 0);
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, w = h.w * (1 - t * t * .92) * .5; nn.copy(h.n).multiplyScalar(.75).addScaledVector(d, .1).addScaledVector(s, 0).normalize(); const sh = h.c * (.55 + .6 * t);
      const cl = h.o ? Math.pow(t, 1.35) : 0, ox = h.o ? h.o.x * cl : 0, oy = h.o ? h.o.y * cl : 0, oz = h.o ? h.o.z * cl : 0;
      for (const e of [-1, 1]) { P[v] = p.x + ox + s.x * w * e; P[v + 1] = p.y + oy + s.y * w * e; P[v + 2] = p.z + oz + s.z * w * e; TG[v] = d.x; TG[v + 1] = d.y; TG[v + 2] = d.z; N[v] = nn.x + s.x * e * .5; N[v + 1] = nn.y + s.y * e * .5; N[v + 2] = nn.z + s.z * e * .5; C[v] = C[v + 1] = C[v + 2] = sh; v += 3; }
      if (i < seg) { const a = k0 + i * 2; I[q++] = a; I[q++] = a + 1; I[q++] = a + 2; I[q++] = a + 1; I[q++] = a + 3; I[q++] = a + 2; }
      d.addScaledVector(h.b, 1 / seg).normalize(); p.addScaledVector(d, step);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('tg', new THREE.BufferAttribute(TG, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function hairGeo(style, count, hatY, h = A.hero) {
  const L = [], long = style === 'long', buzz = style === 'buzz', hawk = style === 'crest', photo = !long && !buzz && !hawk, thin = style === 'thin';
  const pickRoot = () => { for (let k = 0; k < 400; k++) { const v = R(0, h.nv * .74), u = R(0, h.nu - 1.01), a = at(h, u, v); if (rnd() > Math.sqrt(clamp((a.p.x ** 2 + (a.p.z + .012) ** 2) / .0052)) + .03) continue; if (a.h < R(-11, 11) || Math.abs(a.p.x) > .062 && ((a.p.y - .104) / .038) ** 2 + ((a.p.z + .022) / .027) ** 2 < 1) continue; if (hatY && a.p.y > hatY(a.p)) continue; return a; } return null; };
  const topOf = a => smooth(.22, .60, a.n.y), G = [];
  if (photo) for (let i = 0; i < 2600 && G.length < 170; i++) { // ведущие пряди: остальные волосы собираются к ним
    const a = pickRoot(); if (!a) break; if (topOf(a) < .10) continue; const f = smooth(-.03, .070, a.p.z), c = R(-1, 1), lean = clamp((a.p.x - .014) * 13, -1, 1);
    G.push(style === 'fringe' ? { p: a.p, d: new V3(a.n.x * .5 + c * .18, .42, lerp(.35, .95, f)), b: new V3(c * .3, -2.1, lerp(.2, -.55, f)), len: lerp(.034, .056, f) * R(.8, 1.1), c: R(.75, 1.2) } : { p: a.p, d: new V3(a.n.x * .16, a.n.y * .45, a.n.z * .45).add(new V3(lean * .22 + c * .14, .55 + .42 * f + R(-.10, .10), lerp(-.20, .42, f) + R(-.14, .14))), b: new V3(lean * .35 + .3 * f - a.n.x * .5 + c * .4, lerp(-2.1, -1.15, f) - 1.5 * Math.abs(a.n.x), lerp(-.35, -1.0, f) + R(-.3, .3)), len: lerp(.036, .066, f) * R(.72, 1.14) * lerp(.42, 1, smooth(.25, .8, a.n.y)), c: R(.75, 1.2) }); }
  for (let i = 0; i < count; i++) {
    const a = pickRoot(); if (!a) break; const y = a.p.y, top = topOf(a), side = 1 - top, front = smooth(.02, .075, a.p.z); let len, d = new V3(), b = new V3(), o = null, cc = 1, w = R(.0006, .00125);
    if (buzz) { len = R(.0035, .006); d.copy(a.n).add(new V3(R(-.3, .3), -.2, .35)); w *= .7; }
    else if (long || thin) { len = lerp(.10, .16, side) * R(.8, 1.1) * (front > .3 && y > .17 && Math.abs(a.p.x) < .045 && !thin ? .55 : 1) * (thin ? 1.35 : 1); d.copy(a.n).multiplyScalar(.5).add(new V3(Math.sign(a.p.x - .012) * .45, .1, thin ? .1 : -.35)); b.set(Math.sign(a.p.x) * .1 - a.n.x * .5, -2.9, -.3 - a.n.z * .2); const q = Math.floor(Math.atan2(a.p.x, a.p.z) * 9), cx = hash(q, 3) - .5; d.x += cx * .4; d.z += cx * .3; }
    else if (hawk) { const m = smooth(.034, .012, Math.abs(a.p.x)) * smooth(.12, .17, y); len = lerp(R(.003, .006), R(.055, .075), m); d.copy(a.n).add(new V3(-a.p.x * 14, .9 * m, .1)); b.set(0, .2, -.7 * m); }
    else if (rnd() < smooth(.04, .34, top)) { let g = null, m = 9; for (const q of G) { const e = (q.p.x - a.p.x) ** 2 + (q.p.z - a.p.z) ** 2 + (q.p.y - a.p.y) ** 2 * .5; if (e < m) { m = e; g = q; } } if (!g) continue; len = g.len * (style === 'crop' ? .42 : 1) * R(.80, 1.08) * lerp(.45, 1, smooth(.05, .5, top)); d.copy(g.d); b.copy(g.b); o = g.p.clone().sub(a.p).multiplyScalar(R(.55, .95)); cc = g.c; }
    else { len = lerp(.012, .028, smooth(.08, .17, y)) * R(.7, 1.25); d.copy(a.n).multiplyScalar(.34).add(new V3(0, -.85, -.42)); b.set(-a.n.x * .5, -.4, -a.n.z * .5); w *= .8; }
    const j = buzz || side > .7 ? .16 : .075; d.x += R(-j, j); d.y += R(-j, j); d.z += R(-j, j); if (rnd() < .010 && !buzz) { d.x += R(-.4, .4); d.z += R(-.3, .3); o = null; }
    L.push({ p: a.p.clone().addScaledVector(a.n, -.0012), n: a.n, d, b, o, len, w: w * Math.sqrt(16000 / count), c: cc * R(.7, 1.15), tw: R(-.6, .6) });
  }
  return strands(L, len0(style));
}
const len0 = s => s === 'buzz' ? 2 : s === 'long' || s === 'thin' ? 9 : 6;
function beard(count) {
  const h = A.h.old, L = []; let g = count * 30;
  while (L.length < count && g--) {
    const a = at(h, R(h.nu * .2, h.nu * .8), R(h.nv * .45, h.nv - 2)), p = a.p, dx = Math.abs(p.x), my = h.mouth[1];
    const chin = p.y < my - .034 && p.z > -.01 && dx < .068, mus = p.y > my + .004 && p.y < my + .014 && dx < .036 && p.z > .05, sid = p.y < my + .05 && dx > .052 && p.z > -.005; if (!chin && !mus && !sid) continue;
    const c = hash(Math.floor(p.x * 90), Math.floor(p.y * 60)) - .5;
    L.push({ p, n: a.n, d: a.n.clone().multiplyScalar(.5).add(new V3((mus ? Math.sign(p.x) * 1.1 : 0) + c * .8, -.8, mus ? .15 : .75)), b: new V3(-p.x * 9 + c, -1.6, .1), len: mus ? R(.016, .030) : R(.05, .15) * (sid ? .28 : 1), w: R(.0014, .0026), c: R(.5, 1.1), tw: R(-.6, .6) });
  }
  return strands(L, 5);
}
function shell(h, keep, off) { // головной убор как оболочка над черепом
  const g = h.g.clone(), P = g.attributes.position, I = [], id = h.g.index.array; const k = new Uint8Array(P.count);
  for (let i = 0; i < P.count; i++) { const x = h === A.hero && h.P[i * 3 + 1] < .165 ? clamp(h.P[i * 3], -.079, .079) : h.P[i * 3], y = h.P[i * 3 + 1], z = h.P[i * 3 + 2]; k[i] = keep(x, y, z) ? 1 : 0; const o = off(x, y, z); P.setXYZ(i, x + h.N[i * 3] * o, y + h.N[i * 3 + 1] * o, z + h.N[i * 3 + 2] * o); }
  for (let i = 0; i < id.length; i += 3) if (k[id[i]] && k[id[i + 1]] && k[id[i + 2]]) I.push(id[i], id[i + 1], id[i + 2]); g.setIndex(I); g.computeVertexNormals(); return g;
}
function fur(h, keep, off, count, len) { const L = []; let g = count * 14; while (L.length < count && g--) { const a = at(h, R(0, h.nu - 1.01), R(0, h.nv * .72)); if (!keep(a.p.x, a.p.y, a.p.z)) continue; const o = off(a.p.x, a.p.y, a.p.z); L.push({ p: a.p.clone().addScaledVector(a.n, o - .002), n: a.n, d: a.n.clone().add(new V3(R(-.7, .7), R(-.2, .9), R(-.7, .7))), b: new V3(0, -.6, 0), len: len * R(.6, 1.2), w: .0024, c: R(.6, 1.2), tw: R(-1, 1) }); } return strands(L, 3); }
// Кожа: поры и пятнистость в координатах тела, свет мягко проходит сквозь край тени
export function skinMat(o, sss = [.95, .24, .12], det = 1) {
  const m = new THREE.MeshStandardMaterial({ envMapIntensity: .75, ...o }), u = { uDet: { value: A.t.skin }, uSS: { value: new V3(...sss) }, uDs: { value: det } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRp,vRn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRp=position;vRn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDet;uniform vec3 uSS;uniform float uDs;varying vec3 vRp,vRn;float tri(float k){vec3 w=pow(abs(normalize(vRn)),vec3(3.));w/=w.x+w.y+w.z;return texture2D(uDet,vRp.zy*k).r*w.x+texture2D(uDet,vRp.xz*k).r*w.y+texture2D(uDet,vRp.xy*k).r*w.z;}')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{float a=tri(2.3),b=tri(7.1);diffuseColor.rgb*=mix(vec3(.93,.84,.82),vec3(1.05,1.05,1.04),smoothstep(.30,.70,a*.6+b*.4));}')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float h=tri(13.)*.0011+tri(31.)*.0006;normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(h),dFdy(h))*uDs,faceDirection);}')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{vec3 V=normalize(vViewPosition);float nv=clamp(dot(normal,V),0.,1.);for(int i=0;i<NUM_DIR_LIGHTS;i++){float n=dot(normal,directionalLights[i].direction);float bd=smoothstep(-.42,.08,n)*(1.-smoothstep(.08,.62,n));reflectedLight.directDiffuse+=directionalLights[i].color*uSS*bd*.26*BRDF_Lambert(material.diffuseColor);reflectedLight.directDiffuse+=directionalLights[i].color*pow(1.-nv,3.)*clamp(n+.3,0.,1.)*.10*material.diffuseColor;}}
#endif`); };
  return m;
}
// Волосы: двойной блик вдоль пряди
export function hairMat(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: .62, side: 2, envMapIntensity: .55, ...o });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 tg;varying vec3 vTg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTg=normalMatrix*tg;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTg;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{reflectedLight.directSpecular*=.12;vec3 V=normalize(vViewPosition),N0=normalize(vNormal);for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 Ld=directionalLights[i].direction,H=normalize(Ld+V);float w=clamp(dot(N0,Ld)*.7+.3,0.,1.);float a=dot(normalize(normalize(vTg)+N0*.12),H),b=dot(normalize(normalize(vTg)-N0*.16),H);reflectedLight.directSpecular+=directionalLights[i].color*w*(vec3(.055)*pow(max(0.,1.-a*a),46.)+(material.diffuseColor*.55+.012)*pow(max(0.,1.-b*b),11.))*.8;}}
#endif`); };
  return m;
}
const M = (o, P) => new (P ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)(o);
const brim = p => .150 + clamp(-p.z * .35, -.012, .03) * -1;

// ————— Гардероб
export const WARD = {
  top: { name: 'Верх', items: [
    { id: 'tee', name: 'Футболка с фото', price: 0, hex: '#a9acb1' }, { id: 'teeB', name: 'Футболка чёрная', price: 0, hex: '#1a1b1f' }, { id: 'teeW', name: 'Футболка белая', price: 0, hex: '#eceef0' }, { id: 'teeT', name: 'Футболка бирюзовая', price: 0, hex: '#1597a0' }, { id: 'teeR', name: 'Футболка бордо', price: 0, hex: '#7a1f2b' }, { id: 'henN', name: 'Хенли тёмно-синяя', price: 0, hex: '#2c4a5e' }, { id: 'henG', name: 'Хенли серая', price: 0, hex: '#8d9298' }, { id: 'kniG', name: 'Свитер графит', price: 0, hex: '#4a4d54' }, { id: 'kniR', name: 'Свитер бордо', price: 0, hex: '#8a2430' }, { id: 'jacket', name: 'Полевая куртка', price: 0, hex: '#ffffff' }, { id: 'shirt', name: 'Джинсовая рубашка', price: 0, hex: '#ffffff' }, { id: 'hood', name: 'Худи серое «2027»', price: 0, hex: '#9ba0a6' }, { id: 'hoodB', name: 'Худи чёрное', price: 0, hex: '#202226' }, { id: 'hoodG', name: 'Худи хаки', price: 0, hex: '#5a6144' }, { id: 'pufR', name: 'Пуховик «Алау»', price: 0, hex: '#c92a1c' }, { id: 'pufB', name: 'Пуховик чёрный', price: 0, hex: '#15181d' }, { id: 'palB', name: 'Пальто чёрное', price: 0, hex: '#1c1d21' }, { id: 'hoodT', name: 'Худи бирюзовое', price: 150, hex: '#18a3a8' }, { id: 'pufW', name: 'Пуховик белый', price: 200, hex: '#e3e7ea' }, { id: 'pufG', name: 'Пуховик «Алтын»', price: 300, hex: '#b9862c' }, { id: 'palC', name: 'Пальто песочное', price: 250, hex: '#a98a63' }, { id: 'chap', name: 'Чапан с орнаментом', price: 600, hex: '#123f73' }] },
  legs: { name: 'Штаны', items: [
    { id: 'jog', name: 'Джоггеры с фото', price: 0, hex: '#292b31' }, { id: 'grey', name: 'Серые спортивные', price: 0, hex: '#6d7178' }, { id: 'jean', name: 'Джинсы синие', price: 0, hex: '#3c5f93' }, { id: 'jeanB', name: 'Джинсы чёрные', price: 0, hex: '#2b2d33' }, { id: 'khaki', name: 'Карго хаки', price: 0, hex: '#565b40' }, { id: 'beige', name: 'Чинос бежевые', price: 0, hex: '#a48f6d' }, { id: 'navy', name: 'Спортивные синие', price: 100, hex: '#1d2d52' }, { id: 'wine', name: 'Спортивные бордо', price: 150, hex: '#6a1c28' }, { id: 'camo', name: 'Зимний камуфляж', price: 200, hex: '#b9c2c9' }] },
  feet: { name: 'Обувь', items: [
    { id: 'white', name: 'Белые кроссовки', price: 0, hex: '#e9ebee' }, { id: 'black', name: 'Чёрные кроссовки', price: 0, hex: '#16171a' }, { id: 'red', name: 'Красные кроссовки', price: 0, hex: '#c3201b' }, { id: 'blue', name: 'Синие кроссовки', price: 0, hex: '#1f4fa8' }, { id: 'gray', name: 'Серые кроссовки', price: 0, hex: '#7b8088' }, { id: 'shoe', name: 'Рыжие ботинки', price: 0, hex: '#8a4a22' }, { id: 'derby', name: 'Чёрные туфли', price: 0, hex: '#131316' }, { id: 'boot', name: 'Кожаные сапоги', price: 0, hex: '#4b2716' }, { id: 'bootB', name: 'Чёрные сапоги', price: 150, hex: '#17171a' }, { id: 'felt', name: 'Валенки', price: 200, hex: '#8b8680' }, { id: 'gold', name: 'Золотые кроссовки', price: 400, hex: '#d9a53a' }] },
  hair: { name: 'Волосы', items: [
    { id: 'photo', name: 'Как на фото', price: 0 }, { id: 'crop', name: 'Короткая стрижка', price: 0 }, { id: 'buzz', name: 'Короткий ёжик', price: 0 }, { id: 'fringe', name: 'Чёлка вперёд', price: 0 }, { id: 'long', name: 'Длинные', price: 150 }, { id: 'crest', name: 'Гребень', price: 200 }] },
  color: { name: 'Цвет волос', items: [
    { id: 'dark', name: 'Свой тёмный', price: 0, hex: '#1d1a1b' }, { id: 'black', name: 'Чёрный', price: 0, hex: '#0b0b0e' }, { id: 'brown', name: 'Каштан', price: 0, hex: '#5a3320' }, { id: 'ash', name: 'Пепельный', price: 0, hex: '#77736e' }, { id: 'blond', name: 'Светлый', price: 0, hex: '#c9a067' }, { id: 'ice', name: 'Ледяной', price: 150, hex: '#a9c9dc' }, { id: 'fire', name: 'Медный', price: 150, hex: '#a83c16' }, { id: 'teal', name: 'Бирюзовый', price: 200, hex: '#1597a0' }] },
  hat: { name: 'Шапка', items: [
    { id: 'none', name: 'Без шапки', price: 0 }, { id: 'bean', name: 'Бирюзовая', price: 0, hex: '#18a3a8' }, { id: 'beanB', name: 'Чёрная', price: 0, hex: '#1b1c20' }, { id: 'beanR', name: 'Красная', price: 0, hex: '#b3261c' }, { id: 'ush', name: 'Ушанка', price: 0, hex: '#4a4038' }, { id: 'tym', name: 'Тымақ синий', price: 300, hex: '#123f73' }, { id: 'tymR', name: 'Тымақ красный', price: 400, hex: '#8a1f22' }] },
  acc: { name: 'Аксессуары', items: [
    { id: 'none', name: 'Без аксессуаров', price: 0 }, { id: 'glass', name: 'Очки', price: 0, hex: '#2a2c30' }, { id: 'shade', name: 'Тёмные очки', price: 0, hex: '#0c0d10' }, { id: 'snoodB', name: 'Снуд синий', price: 0, hex: '#1f4fa8' }, { id: 'snoodR', name: 'Снуд красный', price: 0, hex: '#b3261c' }, { id: 'phones', name: 'Наушники', price: 150, hex: '#e9ebee' }, { id: 'gold', name: 'Золотые очки', price: 250, hex: '#d9a53a' }] },
  board: { name: 'Ковёр', items: [
    { id: 'k0', name: 'Ковёр «Көк»', price: 0, hex: ['#0c6f93', '#f0c45c'] }, { id: 'k3', name: 'Ковёр «Жасыл»', price: 0, hex: ['#1f6b45', '#f3e3b0'] }, { id: 'k4', name: 'Ковёр «Күн»', price: 0, hex: ['#c9731a', '#fff0c4'] }, { id: 'k1', name: 'Ковёр «Қызыл»', price: 200, hex: ['#94202a', '#f3d9a0'] }, { id: 'k2', name: 'Ковёр «Түн»', price: 350, hex: ['#1c1c33', '#9fe3d6'] }] },
};
export const DEFAULT = { top: 'tee', legs: 'jog', feet: 'white', hair: 'photo', color: 'dark', hat: 'none', acc: 'none', board: 'k0' };

// Четыре разных зомби: лицо, глаза, одежда, фигура, походка
const ZV = [{ h: 'z1', eye: 'eyeW', glow: .55, top: 'coat', c: 0x9aa0a0, s: [.93, 1.0, .93], hair: 0x0b0b0d, gait: 0 }, { h: 'z2', eye: 'eyeY', glow: 1.1, top: 'hoodie', c: 0x4a5a70, s: [.90, 1.10, .90], gait: 1 }, { h: 'z3', eye: 'eyeW', glow: .5, top: 'puffer', c: 0x8c6a2c, s: [1.20, .97, 1.24], gait: 2 }, { h: 'z2', eye: 'eyeR', glow: 1.8, top: 'coat', c: 0x6d3030, s: [1.02, 1.03, 1.0], hair: 0x6d6a60, gait: 3 }]; let zi = 0;
export class Human {
  constructor(kind, q = 1) {
    this.kind = kind; this.q = q; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.parts = {}; this.t = R(0, 9);
    const hero = kind === 'hero', rg = this.rg = hero ? A.righ : A.rig, { j, par } = rg, b = this.b = [];
    for (let i = 0; i < 23; i++) { b[i] = new THREE.Bone(); const p = par[i], o = j[i], z = p < 0 ? [0, 0, 0] : j[p]; b[i].position.set(o[0] - z[0], o[1] - z[1], o[2] - z[2]); (p < 0 ? this.body : b[p]).add(b[i]); }
    this.root.updateMatrixWorld(true); this.sk = new THREE.Skeleton(b); this.hipY = b[0].position.y;
    const a = new V3(...rg.a), N = new V3(...rg.N), z = new V3(0, 0, 1); this.ax = [];
    for (const s of [1, -1]) { const l = a.clone(), n = N.clone(); l.x *= s; n.x *= s; this.ax.push({ el: l.clone().cross(z).normalize(), fi: l.clone().cross(n).normalize(), l }); }
    const old = kind !== 'hero', t = A.t, vr = this.vr = kind === 'walker' ? ZV[zi++ % ZV.length] : { h: 'old', eye: 'eyeR', glow: 2.2 }, hd = old ? A.h[vr.h] : A.hero; this.hd = hd;
    this.head = new THREE.Group(); if (hero) { b[4].scale.setScalar(1.07); this.head.position.set(hd.O[0] - j[4][0], hd.O[1] - j[4][1], hd.O[2] - j[4][2]); this.head.scale.setScalar(hd.hs); } else { this.head.position.set(0, 1.492 - j[4][1], .008 - j[4][2]); this.head.scale.setScalar(1.10); } b[4].add(this.head);
    if (hero) { this.heroSkin(); return; }
    const tone = new THREE.Color().setRGB(...hd.tone, THREE.SRGBColorSpace), sk = [.30, .34, .12];
    const face = skinMat({ map: hd.map, bumpMap: hd.bmp, bumpScale: 5, roughnessMap: hd.bmp, roughness: .95, vertexColors: true }, sk, 1.6);
    this.mSkin = skinMat({ color: tone, vertexColors: true, bumpMap: t.skin, bumpScale: .02, roughness: .7 }, sk, 2);
    this.skin('face', A.g[vr.h + '_skin'], face); this.skin('hl', A.g.handloL, this.mSkin); this.skin('hr', A.g.handloR, this.mSkin);
    this.dressOld();
  }
  add(k, m, p) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; if (this.parts[k]) { this.parts[k].removeFromParent(); if (this.parts[k].own) this.parts[k].geometry.dispose(); } this.parts[k] = m; p.add(m); return m; }
  del(k) { const m = this.parts[k]; if (m) { m.removeFromParent(); if (m.own) m.geometry.dispose(); delete this.parts[k]; } }
  skin(k, g, m) { const s = new THREE.SkinnedMesh(g, m); s.bind(this.sk, new THREE.Matrix4()); return this.add(k, s, this.body); }
  arms() { // у зомби рука под рукавом не рисуется
    for (const k of ['hl', 'hr']) { const m = this.parts[k], f = m.geometry; if (!f.short) { const P = f.attributes.position, I = f.index.array, J = A.rig.j, i0 = k === 'hl' ? 6 : 11, e = new V3(...J[i0]), d = new V3(...J[i0 + 1]).sub(e), L = d.lengthSq(), o = [], v = new V3(), hi = i => v.fromBufferAttribute(P, i).sub(e).dot(d) / L < .58; for (let i = 0; i < I.length; i += 3) if (!hi(I[i]) && !hi(I[i + 1]) && !hi(I[i + 2])) o.push(I[i], I[i + 1], I[i + 2]); const c = new THREE.BufferGeometry(); for (const n in f.attributes) c.setAttribute(n, f.attributes[n]); c.setIndex(o); c.boundingSphere = f.boundingSphere; f.short = c; c.short = c; } m.geometry = f.short; }
  }
  heroSkin() { // анатомическая модель: лицо по фото, тело, глаза, ресницы
    const x = A.x, sss = [.95, .24, .12]; this.mFace = skinMat({ map: x.hf, bumpMap: x.hf_b, bumpScale: 1.6, roughnessMap: x.hf_b, roughness: .88, vertexColors: true, envMapIntensity: .8 }, sss, 1); this.mSkin = skinMat({ map: x.hb, bumpMap: A.t.skin, bumpScale: .02, roughness: .56, vertexColors: true }, sss, 1.1);
    this.skin('skin', this.bodyGeo('h_tee'), [this.mFace, this.mSkin, this.mIn = skinMat({ map: x.hb, bumpMap: A.t.skin, bumpScale: .02, roughness: .56, vertexColors: true }, sss, 1.1)]);
    this.skin('eyes', A.g.h_eyes, new THREE.MeshPhysicalMaterial({ map: x.eye, vertexColors: true, roughness: .10, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.1 })); this.skin('lash', A.g.h_lash, M({ map: x.lash, color: 0x140e0c, transparent: true, opacity: .62, depthWrite: false, side: 2, roughness: 1 })).castShadow = false;
  }
  bodyGeo(top) { // кожа под одеждой вырезается, поэтому не может проступить
    const C = A.hs.geo ||= {}; if (C[top]) return C[top]; const f = A.g.h_skin, I = f.index.array, b = A.hs.hide[top], h = b ? Uint8Array.from(atob(b), c => c.charCodeAt(0)) : null, pp = f.attributes.position, wide = /puffer|coat|hoodie/.test(top), hid = i => h && h[i >> 3] >> (i & 7) & 1 || wide && pp.getY(i) > 1.02 && pp.getY(i) < 1.505 && Math.abs(pp.getX(i)) < .29, o = [], q = []; let n0 = 0;
    for (let i = 0; i < I.length; i += 3) { if (hid(I[i]) && hid(I[i + 1]) && hid(I[i + 2])) continue; const u = i / 3 < A.hs.nh; (!u && pp.getY(I[i]) > 1.47 && Math.abs(pp.getX(I[i])) < .14 ? q : o).push(I[i], I[i + 1], I[i + 2]); if (u) n0 = o.length; } const n1 = o.length; for (const v of q) o.push(v); // рот и глазницы отдельно: от первого лица они скрыты
    const c = new THREE.BufferGeometry(); for (const n in f.attributes) c.setAttribute(n, f.attributes[n]); c.setIndex(o); c.addGroup(0, n0, 0); c.addGroup(n0, n1 - n0, 1); c.addGroup(n1, o.length - n1, 2); c.boundingSphere = f.boundingSphere; return C[top] = c;
  }
  snap() { this.q0 = this.b.map(b => b.quaternion.clone()); this.p0 = this.b[0].position.clone(); }
  mix(k) { if (k < 1 && this.q0) { this.b.forEach((b, i) => b.quaternion.slerpQuaternions(this.q0[i], b.quaternion.clone(), k)); this.b[0].position.lerpVectors(this.p0, this.b[0].position.clone(), k); } }
  caught(t, hip = 1.2) { // сидит, его тянут за правую руку, левую штанину рвёт пёс
    const b = this.b, s = Math.sin(t * 8.3), q = Math.sin(t * 5.1 + 1), j = Math.max(0, Math.sin(t * 6.2)) ** 3; b[0].position.y = .27 + .03 * j; b[0].rotation.set(-.62 - .12 * j, .18 * q, .10 * s, 'XYZ'); this.leg(0, hip, .16, -.15, .10); this.leg(1, 1.15 + .35 * q, 1.35 + .55 * s, .2, .12); this.limb(0, -1.05 + .25 * s, .25, .55 + .25 * q, .2, .25); this.limb(1, -2.75 + .08 * s, .10, .22 + .15 * j, 0, .75); this.spine(.42 - .15 * j, .25 * s, .10 * q, -.25, .45 * q); }
  grab(t, sw = -1.1) { const b = this.b, j = Math.max(0, Math.sin(t * 6.2)) ** 3, s = Math.sin(t * 3); b[0].position.y = this.hipY - .20; b[0].rotation.set(.10 - .28 * j, .1, .04 * s, 'XYZ'); this.leg(0, .75, .85, -.1, .1); this.leg(1, .05, .75, .3, .1); this.limb(1, sw, -.03, .12 + .35 * j, 0, 1.0); this.limb(0, sw + .55, .12, .35 + .3 * j, .2, .7); this.spine(.62 - .2 * j, .05 * s, 0, -.35, .2 * Math.sin(t * 7)); }
  dress(o) {
    const t = A.t, g = A.g, P = this.parts; this.outfit = { ...o };
    const cloth = (c, map, bump, x = {}) => M({ vertexColors: true, color: c, map, bumpMap: bump, bumpScale: .9, side: 2, roughness: .95, envMapIntensity: .5, ...x });
    const x = A.x, hx = (k, id) => (WARD[k].items.find(i => i.id === id) || WARD[k].items[0]).hex, c = hx('top', o.top), tk = o.top.slice(0, 3), n2 = v => new THREE.Vector2(v, v), wear = (m, nm, col, q = {}) => M({ map: x[m], normalMap: nm ? x[nm] : null, normalScale: n2(1), color: col, vertexColors: true, roughness: .92, envMapIntensity: .45, side: 2, ...q }), puf = q => M({ vertexColors: true, color: c, side: 2, bumpMap: t.nylon, bumpScale: 1.5, roughness: .40, ...q }, 1);
    const top = { tee: () => ['h_tee', wear('suit6', 'suit6_n', o.top === 'tee' ? 0xa7aab0 : c)], hen: () => ['h_henley', wear('henley', 'henley_n', c)], kni: () => ['h_knit', wear('knit', 'knit_n', c, { roughness: 1 })], jac: () => ['h_jacket', wear('suit5', 'suit5_n', c)], shi: () => ['h_shirt', wear('suit1', 'suit1_n', c)], puf: () => ['h_puffer', puf(o.top === 'pufB' ? { roughness: .32, clearcoat: .35, clearcoatRoughness: .4 } : { sheen: .4, sheenRoughness: .4, sheenColor: 0xffffff })], hoo: () => ['h_hoodie', cloth(c, t.heather, t.knit)] }[tk]?.() || ['h_coat', o.top === 'chap' ? cloth(0xffffff, t.chapan, t.twill, { roughness: .6 }) : cloth(c, t.felt, t.twill)];
    const dark = ['teeB', 'teeT', 'teeR', 'hoodB', 'hoodG', 'hoodT'].includes(o.top), pr = tk === 'tee' ? (o.top === 'tee' ? t.print : dark ? t.printW : t.printA) : dark ? t.print2W : t.print2;
    this.del('collar'); if (/puf|hoo|pal|cha/.test(tk)) { // воротник: капюшон худи, стойка пуховика, ворот пальто
      const hd = tk === 'hoo', pf = tk === 'puf', C = new THREE.TorusGeometry(1, .5, 20, 80).rotateX(Math.PI / 2), p = C.attributes.position, u = C.attributes.uv; const [rx, rz, w, hh, dy, tl] = hd ? [.092, .090, .046, .034, -.030, .30] : pf ? [.088, .088, .036, .050, -.012, .22] : [.092, .090, .040, .034, -.032, .30];
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) * 2, z = p.getZ(i), R0 = Math.hypot(x, z), a = Math.atan2(x, z), e = (R0 - 1) * 2, bk = .5 - .5 * Math.cos(a), fo = 1 + (hd ? .10 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 7 + y * 2) : .04 * Math.sin(a * 5)), W = w * fo * (hd ? 1 + .55 * bk : 1), rr = 1 + e * W / rx; p.setXYZ(i, Math.sin(a) * rx * rr, y * hh * fo * (hd ? 1 + .25 * bk : 1) + (pf ? .006 * Math.cos(y * 6) : 0) - Math.cos(a) * rz * tl * .8 - (hd ? .012 * bk : 0), Math.cos(a) * rz * rr); u.setXY(i, u.getX(i) * 4, u.getY(i) * 1.2); }
      C.computeVertexNormals(); const cm = top[1].clone(); cm.vertexColors = false; const m = new THREE.Mesh(C, cm); m.position.set(0, dy, .012); this.add('collar', m, this.b[3]); m.own = 1; }
    this.skin('top', g[top[0]], top[1]); this.parts.skin.geometry = this.bodyGeo(top[0]); this.del('print');
    if (g[top[0] + '_print']) { const m = this.skin('print', g[top[0] + '_print'], M({ vertexColors: true, map: pr, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); m.castShadow = false; pr.offset.y = -.2; }
    const lc = hx('legs', o.legs), lg = { jean: () => ['h_jeans', wear('suit6', 'suit6_n', 0xffffff)], jeanB: () => ['h_jeans2', wear('suit1', 'suit1_n', 0xffffff)], khaki: () => ['h_cargo', wear('cargo', 'cargo_n', lc)], camo: () => ['h_jog', wear('jog', 'jog_n', 0xffffff, { map: t.camo })] }[o.legs]?.() || ['h_jog', wear('jog', 'jog_n', lc)];
    this.skin('legs', g[lg[0]], lg[1]);
    const fc = hx('feet', o.feet), ft = /boot|felt/.test(o.feet) ? ['h_boot', wear('boot', 'boot_n', o.feet === 'felt' ? 0xb0aaa2 : o.feet === 'bootB' ? 0x55555a : 0xffffff, { roughness: .6 })] : o.feet === 'shoe' ? ['h_shoe1', wear('shoe1', 'shoe1_n', 0xffffff, { roughness: .5 })] : o.feet === 'derby' ? ['h_shoe3', wear('shoe3', null, 0xffffff, { roughness: .35 })] : ['h_shoe2', wear('sneak', null, fc, { roughness: .6 })];
    this.skin('feet', g[ft[0]], ft[1]);
    this.hair(o); this.acc(o.acc || 'none');
  }
  hair(o) {
    const key = [o.hair, o.hat].join(), hex = WARD.color.items.find(i => i.id === o.color).hex, off = (x, y, z) => .011 + .004 * smooth(.16, .23, y);
    this.mHair ||= hairMat(0); this.mHair.color.set(hex).multiplyScalar(1.15);
    if (this.mHairM) for (const k in this.mHairM) this.mHairM[k].color.set(hex).multiplyScalar(1.9); if (key === this.hairKey) return; this.hairKey = key;
    const n = o.hair === 'buzz' ? 22000 : o.hair === 'long' ? 14000 : 22000, hat = o.hat !== 'none';
    const mk = hat ? null : { crop: '4', fringe: '1', long: 'L' }[o.hair]; this.del('hair'); this.del('hairm');
    if (mk) { const m = this.mHairM ||= {}; const mt = m[mk] ||= new THREE.MeshStandardMaterial({ map: A.x['hair' + mk], alphaTest: .38, alphaToCoverage: true, side: 2, roughness: .48, envMapIntensity: .7 }); mt.color.set(hex).multiplyScalar(1.9); this.skin('hairm', A.g['h_hair' + mk], mt); }
    if (!mk) { const h = this.add('hair', new THREE.Mesh(hairGeo(hat ? 'buzz' : o.hair, n * this.q | 0, hat ? p => brim(p) + .004 : null), this.mHair), this.head); h.own = 1; }
    for (const k of ['hat', 'hatb', 'hatf', 'hatp']) this.del(k); if (!hat) return;
    const keep = (x, y, z) => y > brim({ x, y, z }), tm = /tym|ush/.test(o.hat), ush = o.hat === 'ush', hc = WARD.hat.items.find(i => i.id === o.hat).hex, flap = (x, y, z) => y > brim({ x, y, z }) - .012 && y < brim({ x, y, z }) + .034 || (tm && z < .012 && y > .035 && y < .16 && (Math.abs(x) > .045 || z < -.05));
    const put = (k, g, m) => { const s = this.add(k, new THREE.Mesh(g, m), this.head); s.own = 1; };
    if (tm) { const o2 = () => .019; put('hat', shell(this.hd, keep, (x, y) => .013 + .03 * smooth(.19, .237, y)), ush ? M({ color: 0x4a4038, bumpMap: A.t.felt, bumpScale: 3, roughness: .95 }) : o.hat === 'tymR' ? M({ color: 0x8a1f22, bumpMap: A.t.twill, bumpScale: 2, roughness: .6 }) : M({ map: A.t.chapan, roughness: .55 })); put('hatb', shell(this.hd, flap, o2), M({ color: 0x3a2417, roughness: .95 })); put('hatf', fur(this.hd, flap, o2, 7000 * this.q | 0, .022), hairMat(ush ? 0x6d655c : 0x7a4f30)); }
    else { const k = M({ color: hc, bumpMap: A.t.knit, bumpScale: 9, roughness: 1 }); put('hat', shell(this.hd, keep, off), k); put('hatb', shell(this.hd, (x, y, z) => y > brim({ x, y, z }) - .006 && y < brim({ x, y, z }) + .032, () => .0165), k); const L = []; for (let i = 0; i < 900; i++) { const d = new V3(R(-1, 1), R(-1, 1), R(-1, 1)).normalize(); L.push({ p: new V3(0, .262, -.01).addScaledVector(d, .008), n: d, d: d.clone(), b: new V3(), len: .022, w: .0025, c: R(.8, 1.2), tw: 0 }); } put('hatp', strands(L, 2), hairMat(0xf0f2f4)); }
  }
  acc(id) { // очки, снуд, наушники
    if (this.accId === id) return; this.accId = id; this.del('acc'); this.del('snood'); const h = this.hd;
    if (/glass|shade|gold/.test(id)) {
      const g = new THREE.Group(), fm = id === 'gold' ? M({ color: 0xd9a53a, metalness: 1, roughness: .25 }) : M({ color: 0x15161a, roughness: .3 }), lm = new THREE.MeshPhysicalMaterial({ color: id === 'glass' ? 0xffffff : id === 'gold' ? 0x3a2410 : 0x050608, roughness: .04, metalness: .1, transparent: true, opacity: id === 'glass' ? .10 : .86, clearcoat: 1, depthWrite: false }), put = (ge, m) => { const q = new THREE.Mesh(ge, m); q.castShadow = m === fm; g.add(q); return q; }, r = id === 'gold' ? .0011 : .0019, z0 = Math.max(h.eyeL[2], h.eyeR[2]) + .017, y0 = (h.eyeL[1] + h.eyeR[1]) / 2 - .003;
      for (const e of [h.eyeL, h.eyeR]) { const s = Math.sign(e[0]), P = [], S = new THREE.Shape(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, c = Math.cos(a), n = Math.sin(a), k = .5, x = Math.sign(c) * Math.abs(c) ** k * .0245 * (1 - .06 * n * -1), y = Math.sign(n) * Math.abs(n) ** k * .0175 * (id === 'shade' && n < 0 ? 1.1 : 1); P.push(new V3(e[0] * 1.03 + x, y0 + y, z0 - Math.abs(e[0] + x) ** 2 * 1.6)); i ? S.lineTo(x, y) : S.moveTo(x, y); }
        put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, true), 60, r, 6, true), fm); const L = new THREE.ShapeGeometry(S), q = L.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) + e[0] * 1.03; q.setXYZ(i, x, q.getY(i) + y0, z0 - x * x * 1.6); } L.computeVertexNormals(); put(L, lm);
        const x1 = s * (Math.abs(e[0]) * 1.03 + .0245); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(x1, y0 + .008, z0 - x1 * x1 * 1.6), new V3(s * .0745, y0 + .008, z0 - .034), new V3(s * .0790, y0 + .006, .002), new V3(s * .0770, y0 - .004, -.020)]), 20, r * 1.15, 6), fm); }
      const a = Math.abs(h.eyeL[0]) * 1.03 - .0245; put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new V3(-a, y0 + .004, z0), new V3(0, y0 + .008, z0 + .002), new V3(a, y0 + .004, z0)]), 10, r, 6), fm); this.parts.acc = g; this.head.add(g);
    } else if (id === 'phones') {
      const g = new THREE.Group(), w = M({ color: 0xe9ebee, roughness: .35 }), k = M({ color: 0x1a1b1e, roughness: .8 }), P = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI; P.push(new V3(Math.cos(a) * .092, .112 + Math.sin(a) * .152, -.018)); } g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 40, .0062, 8), w)); for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.033, .036, .020, 28).rotateZ(Math.PI / 2), w), u = new THREE.Mesh(new THREE.TorusGeometry(.026, .010, 10, 28).rotateY(Math.PI / 2), k); c.position.set(s * .100, .100, -.016); u.position.set(s * .087, .100, -.016); g.add(c, u); } g.traverse(m => m.castShadow = true); this.parts.acc = g; this.head.add(g);
    } else if (/snood/.test(id)) {
      const g = new THREE.TorusGeometry(1, .40, 18, 72).rotateX(Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), f = 1 + .05 * Math.sin(a * 5 + y * 9) + .03 * Math.sin(a * 11 - y * 14); p.setXYZ(i, x * .079 * f, y * .078 * f - .012 * Math.max(0, z) - .006 * Math.sin(a * 3), z * .077 * f); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5, u.getY(i) * 2); const m = new THREE.Mesh(g, M({ color: WARD.acc.items.find(i => i.id === id).hex, bumpMap: A.t.knit, bumpScale: 9, roughness: 1 })); m.position.set(0, -.013, .011); this.add('snood', m, this.b[3]);
    }
  }
  dressOld() {
    const t = A.t, v = this.vr, z = this.kind === 'walker', rag = (c, x = {}) => M({ color: c, map: t.rag, alphaTest: .5, side: 2, vertexColors: true, bumpMap: t.felt, bumpScale: 4, roughness: .97, ...x });
    this.skin('top', A.g[z ? v.top : 'coat'], z ? rag(v.c, v.top === 'puffer' ? { roughness: .6 } : {}) : M({ color: 0x927654, map: t.rot, vertexColors: true, bumpMap: t.felt, bumpScale: 4, roughness: .97 })); if (z) this.body.scale.set(...v.s);
    this.arms(true);
    this.skin('legs', A.g.pants, M({ color: z ? [0x55585e, 0x4a4238, 0x3b4654, 0x50504a][v.gait] : 0x5a544c, map: t.rot, vertexColors: true, bumpMap: t.felt, bumpScale: 4, roughness: 1 })); this.skin('feet', A.g.boot, M({ color: 0x5b5046, map: t.rot, vertexColors: true, bumpMap: t.felt, bumpScale: 4, roughness: .9 })); this.skin('sole', A.g.sole, M({ color: 0x15110e }));
    const e = M({ map: t[v.eye], roughness: .12, emissive: 0xffffff, emissiveMap: t[v.eye], emissiveIntensity: v.glow * .16, envMapIntensity: 1.5 }), sg = A.eyeG ||= new THREE.SphereGeometry(.0128, 20, 14);
    for (const k of ['eyeL', 'eyeR']) { const m = new THREE.Mesh(sg, e); m.position.set(...this.hd[k]); m.position.y -= .0065; m.position.z -= .0070; m.rotation.set(.05, (k === 'eyeL' ? 1 : -1) * (z ? .10 : .02), 0); this.head.add(m); }
    if (z) { if (v.hair) { const k = 'zh' + v.gait; this.add('hair', new THREE.Mesh(A[k] ||= hairGeo('thin', v.gait ? 700 : 4200, null, this.hd), hairMat(v.hair)), this.head); } return; }
    this.add('beard', new THREE.Mesh(A.beard ||= beard(3600 * this.q + 800 | 0), hairMat(0xa9a899)), this.head);
    const br = p => .178 - clamp(p.z * .3, -.03, .01), keep = (x, y, zz) => y > br({ z: zz }), fl = (x, y, zz) => y > br({ z: zz }) - .006 && y < br({ z: zz }) + .030 || (zz < -.012 && y > .05 && y < .185 && Math.abs(x) > .05), o = () => .016;
    A.oh ||= [shell(this.hd, keep, (x, y) => .012 + .02 * smooth(.18, .23, y)), shell(this.hd, fl, o), fur(this.hd, fl, o, 5200 * this.q + 800 | 0, .019)];
    this.add('hat', new THREE.Mesh(A.oh[0], M({ color: 0x6b5640, map: t.rot, roughness: 1 })), this.head); this.add('hatb', new THREE.Mesh(A.oh[1], M({ color: 0x2b241d, roughness: 1 })), this.head); this.add('hatf', new THREE.Mesh(A.oh[2], hairMat(0x7c7060)), this.head);
  }
  // Поза: углы в радианах, вперёд — +z
  limb(s, sw, out, el, tw = 0, curl = .5) { const o = s * 5, S = s ? -1 : 1, b = this.b; b[5 + o].rotation.set(sw, 0, -S * (.385 - out)); if (tw) b[5 + o].rotateY(S * tw); b[6 + o].quaternion.setFromAxisAngle(this.ax[s].el, el); b[7 + o].rotation.set(0, 0, 0); b[8 + o].quaternion.setFromAxisAngle(this.ax[s].fi, curl); b[9 + o].quaternion.setFromAxisAngle(this.ax[s].fi, curl * 1.25); }
  leg(s, hip, knee, foot = 0, out = 0) { const o = s * 4, b = this.b; b[15 + o].rotation.set(-hip, 0, (s ? -1 : 1) * out); b[16 + o].rotation.x = knee; b[17 + o].rotation.x = foot; b[18 + o].rotation.x = 0; }
  spine(x, y = 0, z = 0, hx = 0, hy = 0) { const b = this.b; b[1].rotation.set(x * .5, y * .5, z * .5); b[2].rotation.set(x * .5, y * .5, z * .5); b[3].rotation.set(hx * .5, hy * .4, 0); b[4].rotation.set(hx * .5, hy * .6, 0); }
  run(ph, k = 1, fp = 0) { const s = Math.sin(ph), c = Math.cos(ph), b = this.b; b[0].position.y = this.hipY - .055 + .05 * Math.abs(Math.cos(ph)) * k; b[0].rotation.set(.08, s * .14, c * .03, 'XYZ');
    for (const i of [0, 1]) { const q = i ? -1 : 1, S = s * q, C = c * q; this.leg(i, .28 + .86 * S * k, .28 + 1.5 * Math.max(0, C) ** 1.3 * k + .25 * Math.max(0, -S), -.12 + .5 * Math.max(0, -S)); this.limb(i, (fp ? FP[0] : .12) + .82 * S * k * (fp ? .36 : 1), fp ? FP[1] : .10, (fp ? FP[2] : 1.45) + .35 * -S * (fp ? .5 : 1), fp ? FP[3] : .12, .85); }
    this.spine(.17, -s * .30, 0, -.17, s * .2); }
  jump(t) { const b = this.b; b[0].position.y = this.hipY; b[0].rotation.set(.12, 0, 0, 'XYZ'); this.leg(0, 1.25, 1.5, .3); this.leg(1, .1 - .4 * t, 1.1, .5); this.limb(0, -1.2, .5, .9, 0, .4); this.limb(1, .5, .7, .9, 0, .4); this.spine(.2, .15, 0, -.2); }
  slide() { const b = this.b; b[0].position.y = .24; b[0].rotation.set(-1.0, .8, 0, 'YXZ'); this.leg(0, .55, .15, -.1); this.leg(1, .9, 1.35, .1); this.limb(0, .55, .6, .4, 0, .2); this.limb(1, -.6, .5, 1.1, 0, .5); this.spine(.45, 0, 0, .35); }
  fly(t) { const b = this.b, w = Math.sin(t * 2) * .05; b[0].position.y = this.hipY; b[0].rotation.set(1.05 + w, 0, w, 'XYZ'); this.leg(0, -.1, .25, .8); this.leg(1, .1, .4, .8); this.limb(0, -1.0, .9, .25, 0, .2); this.limb(1, -1.0, .9, .25, 0, .2); this.spine(-.2, 0, 0, -.6); }
  surf(t) { const b = this.b, w = Math.sin(t * 2.4) * .05; b[0].position.y = this.hipY - .15; b[0].rotation.set(.05, .75, 0, 'XYZ'); this.leg(0, .75, .95, -.2, .18); this.leg(1, .5, .95, -.4, .18); this.limb(0, -.5 + w, 1.0, .5, 0, .3); this.limb(1, -.2 - w, 1.0, .5, 0, .3); this.spine(.22, -.35, w, -.1, -.4); }
  stand(t) { // титул: дышит, пружинит, поглядывает через плечо
    const b = this.b, br = Math.sin(t * 1.7), sh = Math.sin(t * .55), cyc = t % 14, look = smooth(6, 6.7, cyc) * (1 - smooth(8.4, 9.1, cyc)), hop = smooth(10, 10.4, cyc) * (1 - smooth(12.6, 13, cyc)), h = Math.abs(Math.sin(t * 5.2)) * hop;
    b[0].position.y = this.hipY - .018 - .035 * hop + h * .05; b[0].position.x = sh * .012; b[0].rotation.set(0, sh * .03, 0, 'XYZ'); const kn = .06 + .22 * hop * (1 - h);
    this.leg(0, .10 + kn * .5, .10 + kn, -.02 - kn * .5, .02); this.leg(1, -.02 + kn * .5, kn, -kn * .5, -.01); this.limb(0, .06 - hop * .5, .03 + .01 * br, .26 + hop * 1.2, .35, .5 + hop * .4); this.limb(1, -.02 - hop * .4, .03 + .01 * br, .22 + hop * 1.2, .35, .45 + hop * .4); this.spine(.01 + .012 * br + hop * .1, look * .5, 0, .02 - hop * .08, look * .75 + sh * .09); }
  fall(t) { const b = this.b, k = smooth(0, .7, t); b[0].position.y = lerp(this.hipY, .46, k); b[0].rotation.set(.25 * k, 0, 0, 'XYZ'); this.leg(0, .35 * k, 1.75 * k, .9 * k); this.leg(1, .15 * k, 1.6 * k, .9 * k); this.limb(0, -2.0 * k, .3, 2.0 * k, .4, .7); this.limb(1, -2.0 * k, .3, 2.0 * k, .4, .7); this.spine(.7 * k, 0, 0, .5 * k); }
  chase(ph, reach = 1) { const s = Math.sin(ph), c = Math.cos(ph), b = this.b; b[0].position.y = this.hipY - .1 + .04 * Math.abs(c); b[0].rotation.set(.2, s * .2, s * .07, 'XYZ'); for (const i of [0, 1]) { const S = i ? -s : s, C = i ? -c : c; this.leg(i, .35 + .68 * S, .5 + 1.05 * Math.max(0, C), .1); this.limb(i, -1.25 * reach + .22 * S + .1, .05, .35 + .3 * Math.abs(C), .2, .3 + .2 * Math.sin(ph * .7 + i)); } this.spine(.55, -s * .22, s * .12, -.75, Math.sin(ph * .5) * .25); }
  shamble(t) { // у каждого своя походка
    const g = this.vr.gait ?? 3, p = t * [3.0, 5.2, 2.5, 3.4][g], s = Math.sin(p), c = Math.cos(p), b = this.b, tw = Math.sin(t * 13) * Math.max(0, Math.sin(t * 1.7)) ** 8; b[0].position.y = this.hipY - [.05, .14, .04, .06][g]; b[0].rotation.set([.05, .25, -.04, .1][g], s * .12, s * [.09, .05, .14, .10][g], 'XYZ');
    for (const i of [0, 1]) { const S = i ? -s : s, C = i ? -c : c, limp = g === 2 && i ? .35 : 1; this.leg(i, [.1, .35, .08, .12][g] + [.32, .55, .28, .34][g] * S * limp, [.2, .65, .12, .25][g] + .45 * Math.max(0, C) * limp, 0, g === 2 ? .08 : .02);
      if (g === 0) this.limb(i, -1.45 + .12 * S + tw * .3, -.02, .12, .1, .15); else if (g === 1) this.limb(i, -.35 + .5 * S + tw, .12, .75 + .3 * C, .3, .95); else if (g === 2) this.limb(i, i ? -1.55 : .12, i ? .1 : .16, i ? .35 : .15, 0, .3); else this.limb(i, i ? -1.2 : -.5 + .1 * S, .05, .3, .1, .55); }
    this.spine([.18, .75, .02, .4][g], tw * .3, [.20, .05, -.10, .16][g] + s * .06, [-.1, -.85, .05, -.35][g] + tw * .3, .3 * Math.sin(t * 1.3) + tw * .5); if (g === 0) b[4].rotation.z = .42; if (g === 2) b[4].rotation.z = -.22; if (g === 1 || g === 3) b[4].rotation.z = tw * .4; }
}

export class Dog {
  constructor() {
    this.root = new THREE.Group(); const b = this.b = [], D = A.rig.dog, o = D.map(d => d[1]); for (let i = 0; i < 13; i++) { b[i] = new THREE.Bone(); const p = [-1, 0, 1, 2, 0, 0, 5, 0, 7, 0, 9, 0, 11][i], z = p < 0 ? [0, 0, 0] : o[p]; b[i].position.set(o[i][0] - z[0], o[i][1] - z[1], o[i][2] - z[2]); (p < 0 ? this.root : b[p]).add(b[i]); }
    this.root.updateMatrixWorld(true); const sk = new THREE.Skeleton(b), g = A.g.dog, m = new THREE.SkinnedMesh(g, M({ color: 0x776b62, map: A.t.rot, bumpMap: A.t.felt, bumpScale: 6, roughness: .85 })); m.bind(sk, new THREE.Matrix4()); m.castShadow = true; m.frustumCulled = false; this.root.add(m); this.y = b[0].position.y;
    const e = M({ color: 0, emissive: 0xff2a10, emissiveIntensity: 9 }), h = o[2], put = (ge, ma, x, y, z, p = 2) => { const q = new THREE.Mesh(ge, ma); q.position.set(x - o[p][0], y - o[p][1], z - o[p][2]); b[p].add(q); return q; };
    for (const s of [-1, 1]) { put(new THREE.SphereGeometry(.0125, 12, 10), e, s * .037, .832, .548); for (let i = 0; i < 6; i++) { const c = new THREE.ConeGeometry(.0045, i === 5 ? .034 : .017, 6), tm = M({ color: 0xd8cfa8, roughness: .4 }); put(c, tm, s * (.022 - i * .0016), .752, .60 + i * .022).rotation.x = Math.PI; put(c, tm, s * (.018 - i * .001), .722, .59 + i * .018, 3); } }
    const P = g.attributes.position, N = g.attributes.normal, S = g.attributes.skinIndex, by = {}; // клочья шерсти на загривке и хвосте
    for (let k = 0, c = 0; k < 9000 && c < 2600; k++) { const i = rnd() * P.count | 0, z = P.getZ(i), y = P.getY(i); if (!(y > .56 && z < .42 && z > -.72)) continue; c++; const bi = S.getX(i), n = new V3().fromBufferAttribute(N, i); (by[bi] ||= []).push({ p: new V3().fromBufferAttribute(P, i).sub(new V3(...o[bi])), n, d: n.clone().add(new V3(R(-.3, .3), R(-.2, .3), -1)), b: new V3(0, -.5, -.3), len: R(.02, .05), w: .003, c: R(.4, 1.1), tw: R(-1, 1) }); }
    for (const k in by) { const f = new THREE.Mesh(strands(by[k], 3), M({ color: 0x5a524b, vertexColors: true, roughness: .9, side: 2 })); f.frustumCulled = false; b[k].add(f); }
  }
  bite(t) { const b = this.b, s = Math.sin(t * 17), j = Math.max(0, Math.sin(t * 6.2)) ** 3; b[0].position.y = this.y - .10 - .03 * j; b[0].rotation.set(.16 + .1 * j, s * .05, 0); b[1].rotation.set(.62 + .12 * j, s * .26, 0); b[2].rotation.set(-.28, s * .20, s * .22); b[3].rotation.x = .16; b[4].rotation.set(-.4, s * .15, 0); for (const i of [5, 7]) { b[i].rotation.x = -.62; b[i + 1].rotation.x = .35; } for (const i of [9, 11]) { b[i].rotation.x = -.35; b[i + 1].rotation.x = .1; } }
  mouth(v) { this.root.updateMatrixWorld(true); return this.b[2].localToWorld(v.set(0, -.045, .20)); }
  gallop(ph) { const b = this.b, s = Math.sin(ph), c = Math.cos(ph); b[0].position.y = this.y + .09 * Math.max(0, s); b[0].rotation.x = c * .13; b[1].rotation.x = -c * .1 + .1; b[2].rotation.x = -.1 + s * .08; b[3].rotation.x = .28 + .22 * Math.sin(ph * 1.5); b[4].rotation.set(-.7 + s * .2, Math.sin(ph * .8) * .3, 0); const L = (i, p, f) => { const S = Math.sin(ph + p); b[i].rotation.x = -S * .85 + (f ? .0 : .1); b[i + 1].rotation.x = f ? Math.max(0, Math.cos(ph + p)) * 1.25 : -Math.max(0, Math.cos(ph + p)) * .9; }; L(5, 0, 1); L(7, .55, 1); L(9, 2.6, 0); L(11, 3.1, 0); }
}
