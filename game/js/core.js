// Общие вещи: изгиб улицы, свет фонарей в шейдере, шум, текстуры, загрузка моделей
import * as THREE from 'three';
export { THREE };
export const U = { uBend: { value: new THREE.Vector2(0, -0.0004) }, uLamp: { value: 0 }, uTime: { value: 0 }, uLampI: { value: 1 } };

// Каждый материал получает общие uniform-переменные; изгиб считается в пространстве камеры
THREE.Material.prototype.onBeforeCompile = function (s) { Object.assign(s.uniforms, U); };
const C = THREE.ShaderChunk;
C.common += `
uniform vec2 uBend; uniform float uLamp; uniform float uTime; uniform float uLampI;
#ifdef STANDARD
varying vec3 vWP;
#endif
`;
C.project_vertex = C.project_vertex.replace('gl_Position = projectionMatrix * mvPosition;', `
#ifdef STANDARD
 vec4 wpL = vec4( transformed, 1.0 );
 #ifdef USE_INSTANCING
 wpL = instanceMatrix * wpL;
 #endif
 vWP = ( modelMatrix * wpL ).xyz;
#endif
if ( projectionMatrix[2][3] < -0.5 ) { float bz = max( 0.0, -mvPosition.z - 6.0 ); mvPosition.xy += uBend * bz * bz; }
gl_Position = projectionMatrix * mvPosition;`);
// Шесть ближайших фонарей и тёплые витрины по формуле, без сотен PointLight
C.lights_fragment_end += `
#ifdef STANDARD
{
 vec3 wN = inverseTransformDirection( normal, viewMatrix );
 vec3 irr = vec3( 0.0 );
 float zc = floor( ( vWP.z - uLamp ) / 24.0 + 0.5 ) * 24.0 + uLamp;
 for ( int k = -1; k <= 1; k ++ ) for ( int s = 0; s < 2; s ++ ) {
  vec3 L = vec3( s == 0 ? -4.9 : 4.9, 5.0, zc + float( k ) * 24.0 ) - vWP;
  float d2 = dot( L, L ); L *= inversesqrt( d2 );
  irr += vec3( 1.0, 0.66, 0.33 ) * 62.0 * max( 0.0, dot( wN, L ) * 0.8 + 0.2 ) / ( d2 + 5.0 ) * smoothstep( 0.05, 0.5, L.y );
 }
 float sx = sign( vWP.x ), ds = max( 0.0, 11.0 - abs( vWP.x ) );
 irr += vec3( 1.0, 0.62, 0.28 ) * 0.9 * exp( -ds * 0.30 ) * exp( -max( 0.0, vWP.y - 2.5 ) * 0.55 ) * ( 0.45 + 0.55 * max( 0.0, wN.x * sx ) );
 reflectedLight.directDiffuse += irr * uLampI * BRDF_Lambert( material.diffuseColor );
}
#endif
`;

export const rnd = (s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; })(2027);
export const R = (a, b) => a + (b - a) * rnd();
export const pick = a => a[rnd() * a.length | 0];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// Плиточный шум
export function tileNoise(n, cells, oct = 4) {
  const o = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let k = 0; k < oct; k++, cells *= 2, amp *= .5) {
    const g = new Float32Array(cells * cells).map(() => rnd()); tot += amp;
    for (let y = 0; y < n; y++) {
      const fy = y / n * cells, y0 = fy | 0, y1 = (y0 + 1) % cells; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < n; x++) {
        const fx = x / n * cells, x0 = fx | 0, x1 = (x0 + 1) % cells; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * cells + x0], b = g[y0 * cells + x1], c = g[y1 * cells + x0], d = g[y1 * cells + x1];
        o[y * n + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
    }
  }
  for (let i = 0; i < o.length; i++) o[i] /= tot; return o;
}
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
export function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
export const pixels = (n, f) => canvas(n, n, g => { const d = g.createImageData(n, n), a = d.data; for (let i = 0; i < n * n; i++) { const c = f(i % n, i / n | 0, i); a[i * 4] = c[0]; a[i * 4 + 1] = c[1]; a[i * 4 + 2] = c[2]; a[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); });

export const B = 'assets/';
const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
export async function json(n) { const r = await fetch(B + n + '.json'); if (!r.ok) throw Error(n + ' ' + r.status); return r.json(); }
export function geoFrom(m) {
  const g = new THREE.BufferGeometry(), n = m.n, p = new Uint16Array(bytes(m.p)), P = new Float32Array(n * 3), q = new Uint16Array(bytes(m.uv)), T = new Float32Array(n * 2);
  for (let i = 0; i < n * 3; i++) P[i] = p[i] * m.sc[i % 3] + m.lo[i % 3];
  for (let i = 0; i < n * 2; i++) T[i] = q[i] * m.us[i % 2] + m.u0[i % 2];
  const A = (k, a, s, z) => g.setAttribute(k, new THREE.BufferAttribute(a, s, z));
  A('position', P, 3); A('normal', new Int8Array(bytes(m.N)), 3, true); A('uv', T, 2);
  A('skinIndex', new Uint8Array(bytes(m.si)), 4); A('skinWeight', new Uint8Array(bytes(m.sw)), 4, true); A('color', new Uint8Array(bytes(m.c)), 3, true);
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(m.i)), 1)); g.computeBoundingSphere(); return g;
}
export const img = (n, srgb) => new Promise((ok, no) => new THREE.TextureLoader().load(B + n, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; ok(t); }, undefined, no));
