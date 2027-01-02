// Hindernisse aus echten Modulen. Farbe = Bewegung: Blau ducken, Grün springen, Gelb ausweichen, Rot zuschlagen.
import * as T from '../lib/three.js';
import { moebel, farbe, B, H, FUSS } from './teile.js';

export const SPUR = 0.8;
export const ARTEN = { ducken: 'blau', springen: 'gruen', ausweichen: 'gelb', schlagen: 'rot' };
const M = new T.Matrix4(), M2 = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), EINS = new T.Vector3(1, 1, 1);
const aus = (t, a) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), a);
const feder = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6.5 * t) * Math.cos(t * 11);

const vorrat = {};
function bauplan(art, frei) {
  const k = art + (frei ?? ''); if (vorrat[k]) return vorrat[k];
  const f = farbe(ARTEN[art]);
  if (art === 'ducken') return vorrat[k] = { teile: moebel(3, 2, (i, e) => e === 0 ? 'K' : (i === 1 ? 'S' : 'K'), f, { fuss: false, stangen: 3 }), y: 1.06 };
  if (art === 'springen') return vorrat[k] = { teile: moebel(3, 1, i => i === 1 ? 'S' : 'K', f), y: 0 };
  if (art === 'schlagen') return vorrat[k] = { teile: moebel(3, 4, (i, e) => ['S', 'T', 'T', 'K'][e], f), y: 0 };
  // ausweichen: frei = Liste freier Spuren
  const teile = [], zu = [-1, 0, 1].filter(x => !frei.includes(x));
  let a = 0; while (a < zu.length) { let e = a; while (zu[e + 1] === zu[e] + 1) e++; const n = e - a + 1, mitte = (zu[a] + zu[e]) / 2 * SPUR; for (const t of moebel(n, 5, (i, r) => r === 0 ? 'S' : r === 4 ? 'K' : 'T', f)) teile.push({ ...t, m: new T.Matrix4().makeTranslation(mitte, 0, 0).multiply(t.m), seite: Math.sign(mitte) || (n === 1 ? 0 : 1) }); a = e + 1; }
  return vorrat[k] = { teile, y: 0 };
}

export class Hindernis {
  constructor(lager, art, z, takt, frei) {
    Object.assign(this, { lager, art, z, takt, frei, zustand: 'steht', erledigt: false, alter: 0, blick: 1 });
    this.plan = bauplan(art, frei);
    this.teile = this.plan.teile.map(t => ({ t, i: lager.nimm(t.teil, t.f, t.hell) }));
    this.farbe = farbe(ARTEN[art]); this.offen = 0; this.letzte = '';
    this.wurf = Math.random() * 10;
  }

  // rest = Sekunden bis zur Figur, s = Weltzeit
  bewegen(rest, zeit) {
    if (this.zustand !== 'steht') return;
    let y = this.plan.y, dz = 0, dx = 0, rx = 0, ry = 0, auf = 0;
    if (this.art === 'ducken') { const u = feder((2.3 - rest) / 1.0); y += (1 - u) * 1.72; auf = aus((1.5 - rest) / 0.5, 2) * 0.5; }
    if (this.art === 'springen') auf = aus((1.35 - rest) / 0.45, 3) * (0.75 + 0.25 * Math.cos(Math.max(0, 1.35 - rest) * 14) * Math.exp(-3 * Math.max(0, 1.35 - rest)));
    if (this.art === 'ausweichen') { dx = 1 - feder((2.5 - rest) / 0.9); auf = aus((1.3 - rest) / 0.5, 3) * 0.55; }
    if (this.art === 'schlagen') { const u = Math.max(0, rest); dz = -Math.pow(Math.min(u, 3), 1.25) * 3.1; ry = Math.sin(zeit * 2.1 + this.wurf) * 0.07 * Math.min(1, u); rx = Math.sin(zeit * 2.7) * 0.03 * Math.min(1, u); y += Math.abs(Math.sin(zeit * 3.1)) * 0.05 * Math.min(1, u * 0.7); }
    const marke = [y, dx, dz, rx, ry, auf].map(v => v.toFixed(3)).join(); if (marke === this.letzte) return; this.letzte = marke;
    this.dz = dz; this.dy = y;
    const G = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0)); G.setPosition(0, y, this.z + dz);
    for (const e of this.teile) {
      const t = e.t; M.copy(t.m);
      if (auf > 0.001) {
        if (t.zug) { const k = t.zug.endsWith('1') ? 1 : 0.55; M2.makeTranslation(0, 0, 0.26 * auf * k); M.premultiply(M2); }
        else if (t.tuer) { const w = t.dreh * auf * 1.25; M2.makeTranslation(-t.achse, 0, -0.0075); M.premultiply(M2); M2.makeRotationY(w); M.premultiply(M2); M2.makeTranslation(t.achse, 0, 0.0075); M.premultiply(M2); }
        else if (t.klappe) { const w = auf * (this.art === 'ducken' ? 0.9 : 1.1); M2.makeTranslation(0, -t.achse, -0.0075); M.premultiply(M2); M2.makeRotationX(w); M.premultiply(M2); M2.makeTranslation(0, t.achse, 0.0075); M.premultiply(M2); }
      }
      if (dx && t.seite !== undefined) { M2.makeTranslation((t.seite || 1) * dx * 2.4, 0, 0); M.premultiply(M2); }
      this.lager.setze(t.teil, e.i, M.premultiply(G));
    }
  }

  // In alle Einzelteile zerlegen. wo = Trefferpunkt, wucht = 0..1
  sprengen(wo, wucht, { rueck = 1 } = {}) {
    if (this.zustand === 'fliegt') return; this.zustand = 'fliegt'; this.flug = 0;
    const a = this.lager.netz;
    for (const e of this.teile) {
      if (e.i < 0) continue; M.fromArray(a[e.t.teil].instanceMatrix.array, e.i * 16); e.p = new T.Vector3(); e.q = new T.Quaternion(); M.decompose(e.p, e.q, S);
      const d = P.copy(e.p).sub(wo), w = d.length() + 0.25, klein = /ring|kappe|griff|fuss/.test(e.t.teil), k = (2.6 + 4.6 * wucht) / Math.sqrt(w) * (klein ? 1.35 : 1);
      e.v = d.clone().normalize().multiplyScalar(k); e.v.z = -Math.abs(e.v.z) * 0.6 * rueck - (1.5 + 5 * wucht) * rueck * (0.5 + Math.random()); e.v.y += 1.2 + Math.random() * 1.9; e.v.x += (Math.random() - 0.5) * 1.4;
      if (Math.random() < 0.13) e.v.z = 2 + Math.random() * 3;             // ein paar Teile fliegen an der Kamera vorbei
      e.w = new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(klein ? 16 : 8);
    }
  }

  fliegen(dt) {
    if (this.zustand !== 'fliegt') return; this.flug += dt;
    const zieh = Math.exp(-dt * 0.55);
    for (const e of this.teile) {
      if (e.i < 0) continue; e.v.y -= 6.4 * dt; e.v.x *= zieh; e.v.z *= zieh; e.p.addScaledVector(e.v, dt);
      if (e.p.y < 0.02 && e.v.y < 0) { e.p.y = 0.02; e.v.y *= -0.36; e.v.x *= 0.7; e.v.z *= 0.7; e.w.multiplyScalar(0.55); }
      if (Math.abs(e.p.x) > 1.3 && e.v.x * e.p.x > 0) { e.v.x *= -0.45; e.p.x = Math.sign(e.p.x) * 1.3; }
      const l = e.w.length() * dt; if (l > 1e-5) { Q.setFromAxisAngle(P.copy(e.w).normalize(), l); e.q.premultiply(Q); }
      this.lager.setze(e.t.teil, e.i, M.compose(e.p, e.q, EINS));
    }
  }

  weg() { for (const e of this.teile) this.lager.gib(e.t.teil, e.i); this.teile = []; this.zustand = 'weg'; }
}
