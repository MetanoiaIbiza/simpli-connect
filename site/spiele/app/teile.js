// Simpli-Einzelteile in den Maßen der CAD-Daten (Meter) und daraus gebaute Module.
import * as T from '../lib/three.js';

export const R = 0.0095, B = 0.75, H = 0.38, FUSS = 0.047;
export const FARBEN = { weiss: '#eceae4', schwarzgrau: '#2b2d31', blau: '#0caaec', gelb: '#f2c200', gruen: '#26a552', orange: '#f07a1a', rot: '#e02a20' };
export const farbe = n => new T.Color(FARBEN[n] || n);

function netz() { return { p: [], n: [], c: [], i: [] }; }
function fertig(m) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(m.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(m.c, 3));
  g.setIndex(m.i); return g;
}

// Blech mit Fase und runden Ecken, Vorderseite +z bei z = 0. Vertexfarben dunkeln die Ränder ab (Fugenschatten).
function blech(b, h, t, { r = 0.006, f = 0.002, ringe = [0.012, 0.035, 0.085], tief = 0.6 } = {}) {
  const m = netz(), ecke = 3, um = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]]) for (let k = 0; k < ecke; k++) { const a = (a0 + k * 90 / (ecke - 1)) * Math.PI / 180; um.push([sx * (b / 2 - r), sy * (h / 2 - r), Math.cos(a), Math.sin(a)]); }
  const n = um.length;
  const ring = (ein, z, nn, ao) => { const o = m.p.length / 3; for (const [x, y, cx, cy] of um) { const rr = Math.max(0, r - ein), e = Math.max(0, ein - r); m.p.push(x + cx * rr - Math.sign(x) * e, y + cy * rr - Math.sign(y) * e, z); const l = nn === 0 ? [cx, cy, 0] : nn === 1 ? [cx * 0.6, cy * 0.6, 0.6] : [0, 0, nn === 2 ? 1 : -1]; const q = Math.hypot(...l); m.n.push(l[0] / q, l[1] / q, l[2] / q); m.c.push(ao, ao, ao); } return o; };
  const band = (a, c) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.i.push(a + i, a + j, c + j, a + i, c + j, c + i); } };
  const kappe = (o, um2) => { for (let i = 1; i < n - 1; i++) um2 ? m.i.push(o, o + i + 1, o + i) : m.i.push(o, o + i, o + i + 1); };
  const a = ring(0, -t, 0, 0.45), c = ring(0, -f, 0, 0.55), c2 = ring(0, -f, 1, 0.6), d = ring(f, 0, 2, tief + 0.1); band(a, c); band(c2, d);
  let letzte = d; const max = Math.min(b, h) / 2 - 0.004;
  ringe.forEach((e, k) => { if (e < max) { const q = ring(e, 0, 2, [0.86, 0.96, 1][k] ?? 1); band(letzte, q); letzte = q; } });
  kappe(letzte, false); kappe(ring(0, -t, 3, 0.8), true);
  return fertig(m);
}
function kasten(m, x, y, z, sx, sy, sz, ao = 1) {
  for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
    const o = m.p.length / 3, u = (ax + 1) % 3, v = (ax + 2) % 3, g = [sx / 2, sy / 2, sz / 2];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0]; q[ax] = s * g[ax]; q[u] = a * g[u]; q[v] = b * g[v]; m.p.push(x + q[0], y + q[1], z + q[2]); const nn = [0, 0, 0]; nn[ax] = s; m.n.push(...nn); m.c.push(ao, ao, ao); }
    s > 0 ? m.i.push(o, o + 1, o + 2, o, o + 2, o + 3) : m.i.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
}
function griff(l, senk) { const m = netz(); if (senk) { kasten(m, 0, 0, 0.0163, 0.0084, l, 0.0105); for (const w of [-1, 1]) kasten(m, 0, w * (l / 2 - 0.011), 0.0055, 0.0084, 0.02, 0.011, 0.6); } else { kasten(m, 0, 0, 0.0163, l, 0.0084, 0.0105); for (const w of [-1, 1]) kasten(m, w * (l / 2 - 0.011), 0, 0.0055, 0.02, 0.0084, 0.011, 0.6); } return fertig(m); }
function rohr(l, achse, seg = 10) { const g = new T.CylinderGeometry(R, R, l, seg, 3, false); const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.deleteAttribute('uv'); if (achse === 'x') g.rotateZ(Math.PI / 2); if (achse === 'z') g.rotateX(Math.PI / 2); return g; }
function dreh(profil, seg = 12) { const g = new T.LatheGeometry(profil.map(([r, y]) => new T.Vector2(Math.max(r, 1e-5), y)), seg); g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); g.deleteAttribute('uv'); return g; }
function korb() { const m = netz(), b = 0.72, h = 0.137, t = 0.34, d = 0.004; kasten(m, 0, -h / 2, -t / 2, b, d, t, 0.8); for (const w of [-1, 1]) kasten(m, w * b / 2, 0, -t / 2, d, h, t, 0.8); kasten(m, 0, 0, -t, b, h, d, 0.75); kasten(m, 0, 0, -0.002, b, h, d, 0.7); return fertig(m); }

export function geometrien() {
  return {
    rohrX: rohr(B - 2 * R, 'x'), rohrZ: rohr(H - 2 * R, 'z'), holm: rohr(H, 'y'),
    kappe: dreh([[R, 0], [R * 1.02, 0.003], [R * 0.98, 0.009], [R * 0.7, 0.0115], [0, 0.0125]], 10),
    ring: dreh([[R * 1.09, 0], [R * 1.09, 0.013]], 10),
    griffX: griff(0.56, false), griffY: griff(0.26, true),
    gross: blech(0.735, 0.365, 0.014, { r: 0.005 }), klein: blech(0.365, 0.365, 0.014, { r: 0.005 }),
    schub: blech(0.735, 0.1805, 0.0165, { r: 0.008, ringe: [0.012, 0.032, 0.07] }), tuer: blech(0.365, 0.365, 0.017, { r: 0.008 }), klappe: blech(0.734, 0.363, 0.017, { r: 0.008 }),
    korb: korb(), fuss: dreh([[R, 0], [R, 0.014], [0.0055, 0.016], [0.0055, 0.045]], 10),
  };
}
const STOFF = { rohrX: 'chrom', rohrZ: 'chrom', holm: 'chrom', kappe: 'chrom', ring: 'chrom', griffX: 'chrom', griffY: 'chrom', gross: 'lack', klein: 'lack', schub: 'lack', tuer: 'lack', klappe: 'lack', korb: 'stahl', fuss: 'gummi' };

// Alle Teile aller Hindernisse liegen in wenigen Sammel-Netzen. Das hält das Spiel auch auf dem Handy flüssig.
export class Lager {
  constructor(gruppe, max = {}) {
    const g = geometrien(), standard = 260;
    this.stoffe = {
      chrom: new T.MeshStandardMaterial({ color: '#dde2e9', metalness: 1, roughness: 0.15, envMapIntensity: 1.25, vertexColors: true }),
      lack: new T.MeshStandardMaterial({ color: '#ffffff', metalness: 0, roughness: 0.36, envMapIntensity: 0.55, vertexColors: true }),
      stahl: new T.MeshStandardMaterial({ color: '#a9afb8', metalness: 0.85, roughness: 0.42, vertexColors: true }),
      gummi: new T.MeshStandardMaterial({ color: '#16181c', metalness: 0, roughness: 0.75, vertexColors: true }),
    };
    this.netz = {}; this.frei = {}; this.null = new T.Matrix4().makeScale(0, 0, 0);
    for (const k in g) {
      const n = max[k] ?? standard, m = new T.InstancedMesh(g[k], this.stoffe[STOFF[k]], n);
      m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.setColorAt(0, new T.Color(1, 1, 1));
      for (let i = 0; i < n; i++) { m.setMatrixAt(i, this.null); m.setColorAt(i, new T.Color(1, 1, 1)); }
      this.netz[k] = m; this.frei[k] = Array.from({ length: n }, (_, i) => n - 1 - i); gruppe.add(m); m.count = 0; m.hoechst = 0;
    }
  }
  nimm(teil, f, hell = 1) { const p = this.frei[teil].pop(); if (p === undefined) return -1; const m = this.netz[teil]; if (p + 1 > m.count) m.count = p + 1; if (f) { const a = m.instanceColor.array; a[p * 3] = f.r * hell; a[p * 3 + 1] = f.g * hell; a[p * 3 + 2] = f.b * hell; m.instanceColor.needsUpdate = true; } return p; }
  setze(teil, i, matrix) { if (i < 0) return; const m = this.netz[teil]; matrix.toArray(m.instanceMatrix.array, i * 16); m.instanceMatrix.needsUpdate = true; }
  gib(teil, i) { if (i < 0) return; const m = this.netz[teil]; this.null.toArray(m.instanceMatrix.array, i * 16); m.instanceMatrix.needsUpdate = true; this.frei[teil].push(i); this.frei[teil].sort((a, b) => b - a); while (m.count && !m.instanceMatrix.array[(m.count - 1) * 16] && !m.instanceMatrix.array[(m.count - 1) * 16 + 1] && !m.instanceMatrix.array[(m.count - 1) * 16 + 2]) m.count--; }
}

const V = (x, y, z) => new T.Vector3(x, y, z), E = new T.Euler(), Q0 = new T.Quaternion();
const mat = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(s, s, s));

// Baut n x m Felder. Ursprung unten Mitte, Vorderkante z = 0. felder(i,e) liefert die Front: S K k T O oder leer.
export function moebel(n, m, felder, f, { fuss = true, ruecken = true, stangen = 0, innen = 0.42 } = {}) {
  const t = [], x0 = -n * B / 2, y0 = fuss ? FUSS : R, add = (teil, M, extra = {}) => t.push({ teil, m: M, f: STOFF[teil] === 'lack' ? f : null, hell: 1, ...extra });
  for (let i = 0; i <= n; i++) for (const z of [0, -H]) {
    for (let e = 0; e < m; e++) add('holm', mat(x0 + i * B, y0 + (e + 0.5) * H, z));
    if (stangen) for (let e = 0; e < stangen; e++) add('holm', mat(x0 + i * B, y0 + (m + e + 0.5) * H, z)); else add('kappe', mat(x0 + i * B, y0 + m * H + 0.004, z));
    if (fuss) add('fuss', mat(x0 + i * B, 0, z));
  }
  for (let e = 0; e <= m; e++) {
    for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * B; for (const z of [0, -H]) add('rohrX', mat(x, y0 + e * H, z)); add('ring', mat(x - B / 2 + R, y0 + e * H, 0, 0, 0, -Math.PI / 2)); add('ring', mat(x + B / 2 - R, y0 + e * H, 0, 0, 0, Math.PI / 2)); add('gross', mat(x, y0 + e * H + 0.007, -H / 2, -Math.PI / 2), { hell: e === m ? 1 : 0.62 }); }
    for (let i = 0; i <= n; i++) add('rohrZ', mat(x0 + i * B, y0 + e * H, -H / 2));
  }
  for (let e = 0; e < m; e++) {
    const y = y0 + (e + 0.5) * H;
    for (const [i, s] of [[0, -1], [n, 1]]) add('klein', mat(x0 + i * B + s * 0.004, y, -H / 2, 0, s * Math.PI / 2, 0));
    for (let i = 0; i < n; i++) {
      const x = x0 + (i + 0.5) * B, w = felder(i, e), id = i + '_' + e;
      if (ruecken) add('gross', mat(x, y, -H + 0.012), { hell: w && w !== 'O' ? 0.5 : innen });
      if (w === 'S') for (const k of [0, 1]) { const yy = y - H / 2 + 0.0995 + k * 0.1845; add('schub', mat(x, yy, 0.0075), { zug: id + k }); add('griffX', mat(x, yy + 0.0675, 0.0075), { zug: id + k }); add('korb', mat(x, yy - 0.012, -0.012), { zug: id + k }); }
      if (w === 'T') for (const s of [-1, 1]) { add('tuer', mat(x + s * 0.1842, y, 0.0075), { tuer: id + s, achse: x + s * 0.366, dreh: s }); add('griffY', mat(x + s * 0.034, y, 0.0075), { tuer: id + s, achse: x + s * 0.366, dreh: s }); }
      if (w === 'K' || w === 'k') { const oben = w === 'K'; add('klappe', mat(x, y, 0.0075), { klappe: id, achse: y - H / 2 }); add('griffX', mat(x, y + (oben ? 0.158 : -0.158), 0.0075), { klappe: id, achse: y - H / 2 }); }
    }
  }
  return t;
}

// Mehrere Geometrien zu einer zusammenfassen
export function vereine(liste) {
  let nv = 0, ni = 0; for (const [g] of liste) { nv += g.attributes.position.count; ni += g.index.count; }
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), c = new Float32Array(nv * 3).fill(1), ix = new Uint32Array(ni), v = new T.Vector3(), nm = new T.Matrix3(); let o = 0, q = 0;
  for (const [g, m, hell = 1] of liste) { const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color; nm.getNormalMatrix(m); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p, (o + i) * 3); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize().toArray(n, (o + i) * 3); if (C) for (let k = 0; k < 3; k++) c[(o + i) * 3 + k] = C.getComponent(i, k) * hell; } for (let i = 0; i < g.index.count; i++) ix[q++] = g.index.getX(i) + o; o += P.count; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setIndex(new T.BufferAttribute(ix, 1)); return g;
}

// Ein 40er-Würfel (38 cm) als zwei Netze: Lack und Chrom. Ursprung in der Mitte, Fronten ringsum.
export function wuerfel(typ, G = geometrien()) {
  const h = H / 2, la = [], cr = [], seg = new T.CylinderGeometry(R, R, H, 8, 1, false); seg.deleteAttribute('uv');
  for (const a of [-1, 1]) for (const b of [-1, 1]) { cr.push([seg, mat(a * h, 0, b * h)], [seg, mat(0, a * h, b * h, 0, 0, Math.PI / 2)], [seg, mat(a * h, b * h, 0, Math.PI / 2)]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) cr.push([G.ring, mat(a * h, e * h - (e > 0 ? 0.0065 : 0.0065), b * h)]);
  for (let k = 0; k < 4; k++) {
    const d = new T.Matrix4().makeRotationY(k * Math.PI / 2), f = (g, x, y, l = 1, sx = 1) => l > 0 ? la.push([g, d.clone().multiply(mat(x, y, h + 0.0035).multiply(new T.Matrix4().makeScale(sx, 1, 1)))]) : cr.push([g, d.clone().multiply(mat(x, y, h + 0.0035).multiply(new T.Matrix4().makeScale(sx, 1, 1)))]);
    if (k % 2 && typ !== 'S') { la.push([G.klein, d.clone().multiply(mat(0, 0, h - 0.001))]); continue; }
    if (typ === 'T') { f(G.tuer, 0, 0, 1, 0.985); f(G.griffY, 0.142, 0, 0); }
    if (typ === 'K') { f(G.tuer, 0, 0, 1, 0.985); f(G.griffX, 0, 0.142, 0, 0.5); }
    if (typ === 'S') for (const s of [-1, 1]) { f(G.schub, 0, s * 0.0922, 1, 0.49); f(G.griffX, 0, s * 0.0922 + 0.058, 0, 0.42); }
  }
  for (const s of [-1, 1]) la.push([G.klein, mat(0, s * (h - 0.001), 0, -s * Math.PI / 2)]);
  return { lack: vereine(la), chrom: vereine(cr) };
}
