// Glaswürfel und was von ihnen übrig bleibt. Leitern und Rohre fliegen als ganze Originalteile, die Scheiben zerspringen.
import * as T from '../lib/three.js';
import { BREIT } from './original.js';

const V = new T.Vector3(), W = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), M = new T.Matrix4(), M2 = new T.Matrix4(), S = new T.Vector3(), C = new T.Color(), HOCH = new T.Vector3(0, 1, 0), TIEF = new T.Vector3(0, -1, 0);
const zufall = (a = 1) => (Math.random() * 2 - 1) * a;

/** Sprungbild in einer Scheibe von -1 bis 1: Strahlen vom Aufprall weg, dazu Ringe. Zusammen ergeben die Stücke genau die Scheibe. */
export function sprungbild(strahlen = 8, ringe = [0.26, 0.62]) {
  let saat = 11; const r = () => (saat = saat * 16807 % 2147483647) / 2147483647, mx = 0.12, mz = -0.16, w = Array.from({ length: strahlen }, (_, i) => (i + 0.18 + r() * 0.64) / strahlen * Math.PI * 2);
  const rand = a => { const x = Math.cos(a), z = Math.sin(a), t = Math.min(x > 0 ? (1 - mx) / x : x < 0 ? (-1 - mx) / x : 9, z > 0 ? (1 - mz) / z : z < 0 ? (-1 - mz) / z : 9); return [mx + x * t, mz + z * t, t]; };
  const netz = w.map(a => { const [x, z, t] = rand(a); return [...ringe.map(q => { const l = t * q * (0.8 + r() * 0.4); return [mx + Math.cos(a) * l, mz + Math.sin(a) * l]; }), [x, z]]; }), ecken = [[1, 1], [-1, 1], [-1, -1], [1, -1]], stuecke = [], winkel = p => (Math.atan2(p[1] - mz, p[0] - mx) + Math.PI * 2) % (Math.PI * 2);
  for (let i = 0; i < strahlen; i++) {
    const a = netz[i], b = netz[(i + 1) % strahlen]; stuecke.push([[mx, mz], a[0], b[0]]); for (let k = 0; k + 1 < a.length; k++) { const p = [a[k], a[k + 1]]; if (k + 2 === a.length) { const von = w[i], weit = (w[(i + 1) % strahlen] - von + Math.PI * 2) % (Math.PI * 2); p.push(...ecken.map(e => [(winkel(e) - von + Math.PI * 2) % (Math.PI * 2), e]).filter(e => e[0] < weit).sort((x, y) => x[0] - y[0]).map(e => e[1])); } p.push(b[k + 1], b[k]); stuecke.push(p); }
  } return stuecke;
}
export const flaeche = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

/** Eine Scherbe mit echter Glasdicke, Mitte im Ursprung, flach in der Bodenebene */
function scherbe(p, halb, dick, deck) {
  const m = p.reduce((s, a) => [s[0] + a[0] / p.length, s[1] + a[1] / p.length], [0, 0]), q = p.map(a => [(a[0] - m[0]) * halb, (a[1] - m[1]) * halb]), P = [], N = [], I = [], d = dick / 2; let hx = 0, hz = 0; for (const [x, z] of q) { hx = Math.max(hx, Math.abs(x)); hz = Math.max(hz, Math.abs(z)); }
  for (const y of [d, -d]) { const o = P.length / 3; for (const [x, z] of q) { P.push(x, y, z); N.push(0, Math.sign(y), 0); } for (let i = 1; i + 1 < q.length; i++) I.push(o, o + i, o + i + 1); }
  q.forEach((a, i) => { const b = q[(i + 1) % q.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / l, 0, (a[0] - b[0]) / l], o = P.length / 3; P.push(a[0], d, a[1], b[0], d, b[1], b[0], -d, b[1], a[0], -d, a[1]); for (let k = 0; k < 4; k++) N.push(...n); I.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  const n = P.length / 3, g = new T.BufferGeometry(), voll = w => new Float32Array(Array.from({ length: n }, () => w).flat()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('color', new T.BufferAttribute(voll([1, 1, 1]), 3)); g.setAttribute('aStoff', new T.BufferAttribute(voll([0, 0.07, 1]), 3)); g.setAttribute('aExt', new T.BufferAttribute(voll([0, 0, 0, deck]), 4)); g.setIndex(I);
  return { g, mitte: [m[0] * halb, m[1] * halb], h: [hx, d, hz], anteil: flaeche(p) / 4 };
}

/** Herumfliegende Teile: einfache Kästen mit Schwerkraft, Aufprall und dem Hang, flach liegen zu bleiben */
export class Truemmer {
  constructor(szene) { this.szene = szene; this.l = []; this.netze = new Map(); this.unten = 0; }
  sorte(art, netze, n) { this.netze.set(art, netze.map(([g, m]) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.setColorAt(0, C.set(1, 1, 1)); x.renderOrder = m.transparent ? 3 : 0; this.szene.add(x); return x; })); }
  neu(k) { this.l.push({ t: 0, prall: 0.32, s: 1, ...k }); if (this.l.length > 640) this.l.shift(); }
  leeren() { this.l.length = 0; this.bild(); }
  tick(dt) {
    for (const k of this.l) {
      k.t += dt; if (k.liegt > 0.5) continue; k.v.y -= 7.4 * dt; k.p.addScaledVector(k.v, dt); const w = k.w.length(); if (w > 0.01) k.q.premultiply(Q.setFromAxisAngle(V.copy(k.w).divideScalar(w), w * dt)).normalize();
      M.makeRotationFromQuaternion(k.q); const e = M.elements, h = k.h, hoch = (Math.abs(e[1]) * h[0] + Math.abs(e[5]) * h[1] + Math.abs(e[9]) * h[2]) * k.s; if (k.p.y > hoch + this.unten) { k.liegt = 0; continue; }
      k.p.y = hoch + this.unten; if (k.v.y < 0) k.v.y = k.v.y < -0.5 ? -k.v.y * k.prall : 0; const reib = Math.exp(-dt * 5); k.v.x *= reib; k.v.z *= reib; k.w.multiplyScalar(Math.exp(-dt * 9));
      // Die dünnste Achse sucht die Senkrechte: So kippen Scherben, Rohre und Leitern flach auf den Boden
      const a = h[0] < h[1] && h[0] < h[2] ? 0 : h[1] <= h[2] ? 1 : 2; W.set(e[a * 4], e[a * 4 + 1], e[a * 4 + 2]); Q2.setFromUnitVectors(W, W.y < 0 ? TIEF : HOCH).multiply(k.q); k.q.slerp(Q2, 1 - Math.exp(-dt * 11)); if (k.v.lengthSq() < 0.002 && Math.abs(W.y) > 0.999) k.liegt = (k.liegt || 0) + dt;
    }
    this.l = this.l.filter(k => k.t < k.d);
  }
  bild() {
    for (const n of this.netze.values()) for (const m of n) m.count = 0;
    for (const k of this.l) { const n = this.netze.get(k.art), rest = Math.min(1, (k.d - k.t) / 0.45); for (const m of n) { if (m.count >= m.instanceMatrix.count) continue; M.compose(k.p, k.q, S.setScalar(k.s * rest)); m.setMatrixAt(m.count, M); m.setColorAt(m.count++, k.f || C.set(1, 1, 1)); } }
    for (const n of this.netze.values()) for (const m of n) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
  }
}

/** Baut die Sorten für das Zerspringen und lässt einen Würfel zerspringen */
export class Bruch {
  constructor(truemmer, original, metall, glas) {
    this.t = truemmer; const w = this.w = original.glaswuerfel(2), halb = w.platten[0].box.max.x, dick = w.platten[0].box.max.y - w.platten[0].box.min.y;
    this.scherben = sprungbild().map(p => scherbe(p, halb, dick, 0.3)); this.scherben.forEach((s, i) => truemmer.sorte('s' + i, [[s.g, glas]], 24));
    const mitte = (g, art, n) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()), h = g.boundingBox.getSize(new T.Vector3()).multiplyScalar(0.5); g.translate(-c.x, -c.y, -c.z); truemmer.sorte(art, [[g, metall]], n); return { c, h: h.toArray() }; }; this.leiter = mitte(w.leiter, 'leiter', 8); this.rohr = mitte(w.rohr, 'rohr', 16);
    // Jede Scheibe als Lage: dünne Achse nach oben gedreht, Mitte an ihrem Platz im Würfel
    this.lagen = w.platten.map(({ box, m }) => { const g = box.getSize(new T.Vector3()), q = new T.Quaternion(); if (g.x < g.y && g.x < g.z) q.setFromUnitVectors(HOCH, new T.Vector3(1, 0, 0)); else if (g.z < g.y) q.setFromUnitVectors(HOCH, new T.Vector3(0, 0, 1)); return m.clone().multiply(new T.Matrix4().compose(box.getCenter(new T.Vector3()), q, new T.Vector3(1, 1, 1))); });
  }
  /** m: Lage des Würfels, r: Richtung des Stoßes, wucht: Tempo in Metern je Sekunde */
  los(m, r, wucht, farbe) {
    const p0 = new T.Vector3(), q0 = new T.Quaternion(), s0 = new T.Vector3(); m.decompose(p0, q0, s0); const s = s0.x, stoss = p0.clone().addScaledVector(r, -BREIT * s * 0.5), d = () => 2.1 + Math.random() * 1.1;
    const weg = (p, mal, hub = 1) => { const v = V.copy(p).sub(stoss), l = Math.max(0.12 * s, v.length()); return v.divideScalar(l).multiplyScalar(wucht * mal * (0.35 + 0.5 * Math.random()) * Math.min(1.6, 0.34 * s / l + 0.5)).addScaledVector(r, wucht * 0.5 * mal).add(W.set(zufall(0.25), 0.35 + Math.random() * 1.3 * hub, zufall(0.25))).clone(); };
    for (const lage of this.lagen) for (const [i, x] of this.scherben.entries()) { M2.multiplyMatrices(m, lage).multiply(M.makeTranslation(x.mitte[0], 0, x.mitte[1])); const p = new T.Vector3(), q = new T.Quaternion(); M2.decompose(p, q, S); this.t.neu({ art: 's' + i, p, q, s, h: x.h, v: weg(p, 1), w: new T.Vector3(zufall(13), zufall(9), zufall(13)), d: d(), f: farbe, prall: 0.24 }); }
    const ganz = (art, { c, h }, stellen) => { for (const [x, y, z] of stellen) { const p = new T.Vector3(c.x * x, c.y * y, c.z * z).applyMatrix4(m); this.t.neu({ art, p, q: q0.clone(), s, h, v: weg(p, 0.55, 0.8), w: new T.Vector3(zufall(4), zufall(5), zufall(4)), d: d() + 0.5, prall: 0.4 }); } };
    ganz('leiter', this.leiter, [[1, 1, 1], [-1, 1, 1]]); ganz('rohr', this.rohr, [[1, 1, 1], [1, 1, -1], [1, -1, 1], [1, -1, -1]]);
  }
}
