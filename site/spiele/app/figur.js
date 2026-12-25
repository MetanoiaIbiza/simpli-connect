// Die Spielfigur: ein Männchen aus Simpli-Teilen (Rohre, Türen, Schubladen, Gummifüße).
// Haltung kommt entweder von der Tastatur (gerechnet) oder vom echten Körper vor der Kamera.
import * as T from '../lib/three.js';
import { geometrien, farbe } from './teile.js';

const OBEN = new T.Vector3(0, 1, 0), v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const A = v(), C = v(), D = v(), Q = new T.Quaternion(), MX = new T.Matrix4();
const L = { oa: 0.235, ua: 0.225, os: 0.35, us: 0.35, rumpf: 0.40, schulter: 0.225, huefte: 0.095 };
export const HUEFTE = 0.765;

export class Figur {
  constructor(regal, f = 'gelb') {
    this.gruppe = new T.Group(); const g = this.geo = geometrien();
    for (const k in g) g[k].deleteAttribute('color');
    this.m = {
      chrom: new T.MeshStandardMaterial({ color: '#e6eaf0', metalness: 1, roughness: 0.14, envMapIntensity: 1.35 }),
      lack: new T.MeshStandardMaterial({ color: farbe(f), roughness: 0.36, envMapIntensity: 0.55 }),
      weiss: new T.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.4, envMapIntensity: 0.6 }),
      gummi: new T.MeshStandardMaterial({ color: '#1a1c21', roughness: 0.6 }),
      faust: new T.MeshStandardMaterial({ color: farbe('rot'), roughness: 0.42 }),
      auge: new T.MeshStandardMaterial({ color: '#0b0c10', roughness: 0.08, envMapIntensity: 1.6 }),
      funkel: new T.MeshBasicMaterial({ color: '#ffffff' }),
    };
    const M = (geo, mat, eltern = this.gruppe) => { const m = new T.Mesh(geo, mat); eltern.add(m); return m; };
    const zyl = new T.CylinderGeometry(1, 1, 1, 14, 1), kugel = new T.SphereGeometry(1, 18, 12);
    const rahmen = (b, h, t, r, grp) => { for (const x of [-1, 1]) for (const y of [-1, 1]) { const a = M(zyl, this.m.chrom, grp); a.scale.set(r, t, r); a.rotation.x = Math.PI / 2; a.position.set(x * b / 2, y * h / 2, 0); const c = M(zyl, this.m.chrom, grp); c.scale.set(r, h + 0.016, r); c.position.set(x * b / 2, 0, y * t / 2); const d = M(zyl, this.m.chrom, grp); d.scale.set(r, b, r); d.rotation.z = Math.PI / 2; d.position.set(0, x * h / 2, y * t / 2); } };

    // Rumpf: vorn zwei Türen, hinten zwei Schubladen (die sieht man beim Laufen)
    const ru = this.rumpf = new T.Group(); this.gruppe.add(ru); const b = 0.37, h = 0.40, t = 0.235;
    const kern = this.kern = new T.Group(); kern.position.y = h / 2 + 0.01; ru.add(kern); rahmen(b, h, t, 0.0125, kern);
    this.schubladen = [0, 1].map(i => { const s = new T.Group(); s.position.set(0, (i - 0.5) * h * 0.49, t / 2 + 0.008); kern.add(s); const p = M(g.schub, this.m.lack, s); p.scale.set((b - 0.02) / 0.735, h * 0.47 / 0.1805, 1); const gr = M(g.griffX, this.m.chrom, s); gr.scale.set(0.42, 1.3, 1.25); gr.position.y = h * 0.13; const k = M(new T.BoxGeometry(b * 0.86, h * 0.36, t * 0.72), this.m.weiss, s); k.position.z = -t * 0.4; return s; });
    for (const s of [-1, 1]) { const p = M(g.tuer, this.m.lack, kern); p.scale.set((b - 0.026) / 2 / 0.365, (h - 0.018) / 0.365, 1); p.rotation.y = Math.PI; p.position.set(s * b / 4, 0, -t / 2 - 0.008); const gr = M(g.griffY, this.m.chrom, kern); gr.rotation.y = Math.PI; gr.scale.set(1.3, 0.7, 1.2); gr.position.set(s * 0.028, 0, -t / 2 - 0.008); const w = M(g.klein, this.m.weiss, kern); w.scale.set((t - 0.018) / 0.365, (h - 0.018) / 0.365, 1); w.rotation.y = s * Math.PI / 2; w.position.x = s * (b / 2 + 0.004); }
    for (const s of [-1, 1]) { const p = M(g.klein, this.m.weiss, kern); p.scale.set((b - 0.018) / 0.365, (t - 0.018) / 0.365, 1); p.rotation.x = -s * Math.PI / 2; p.position.y = s * (h / 2 + 0.002); }

    // Kopf: ein kleines Fach mit Gesicht
    const ko = this.kopf = new T.Group(); this.gruppe.add(ko); const kb = 0.27, kh = 0.245, kt = 0.235; rahmen(kb, kh, kt, 0.011, ko);
    const feld = (grp, bb, hh, mat, x, y, z, ry = 0, rx = 0) => { const p = M(g.klein, mat, grp); p.scale.set(bb / 0.365, hh / 0.365, 1); p.rotation.set(rx, ry, 0); p.position.set(x, y, z); return p; };
    feld(ko, kb - 0.016, kh - 0.016, this.m.weiss, 0, 0, -kt / 2 - 0.004, Math.PI); feld(ko, kb - 0.016, kh - 0.016, this.m.lack, 0, 0, kt / 2 + 0.004);
    const hg = M(g.griffX, this.m.chrom, ko); hg.scale.set(0.3, 1.2, 1.2); hg.position.set(0, 0.075, kt / 2 + 0.004);
    for (const s of [-1, 1]) { feld(ko, kt - 0.016, kh - 0.016, this.m.weiss, s * (kb / 2 + 0.003), 0, 0, s * Math.PI / 2); feld(ko, kb - 0.016, kt - 0.016, this.m.weiss, 0, s * (kh / 2 + 0.002), 0, 0, -s * Math.PI / 2); }
    this.augen = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * 0.058, 0.026, -kt / 2 - 0.006); ko.add(a); const p = M(kugel, this.m.auge, a); p.scale.set(0.023, 0.034, 0.01); const f1 = M(kugel, this.m.funkel, a); f1.scale.set(0.0075, 0.009, 0.004); f1.position.set(s * 0.004 - 0.008, 0.012, -0.0085); return a; });
    const mund = this.mund = new T.Group(); mund.position.set(0, -0.088, -kt / 2 - 0.004); ko.add(mund); const mk = M(g.klappe, this.m.lack, mund); mk.scale.set(0.17, 0.13, 0.7); mk.rotation.y = Math.PI; mk.position.y = 0.022; const mg = M(g.griffX, this.m.chrom, mund); mg.scale.set(0.13, 0.7, 0.55); mg.rotation.y = Math.PI; mg.position.y = 0.036;
    const st = M(zyl, this.m.chrom, ko); st.scale.set(0.006, 0.075, 0.006); st.position.y = kh / 2 + 0.045; this.ring = M(regal.verbinder, this.m.chrom, ko); this.ring.scale.setScalar(3.1); this.ring.position.y = kh / 2 + 0.108;

    this.hals = M(zyl, this.m.chrom); this.quer = M(zyl, this.m.chrom); this.quer2 = M(zyl, this.m.chrom);
    this.glied = {}; for (const k of ['oaL', 'uaL', 'oaR', 'uaR', 'osL', 'usL', 'osR', 'usR']) this.glied[k] = M(zyl, this.m.chrom);
    this.gelenk = {}; for (const k of ['sL', 'sR', 'eL', 'eR', 'kL', 'kR', 'hL', 'hR']) { this.gelenk[k] = M(kugel, k[0] === 'e' || k[0] === 'k' ? this.m.lack : this.m.chrom); this.gelenk[k].scale.setScalar(k[0] === 's' ? 0.034 : k[0] === 'h' ? 0.03 : 0.031); }
    this.haende = [0, 1].map(() => { const g2 = new T.Group(); this.gruppe.add(g2); const f1 = M(kugel, this.m.faust, g2); f1.scale.set(0.062, 0.066, 0.07); const man = M(zyl, this.m.weiss, g2); man.scale.set(0.034, 0.035, 0.034); man.position.y = -0.058; return g2; });
    this.fuesse = [0, 1].map(() => { const g2 = new T.Group(); this.gruppe.add(g2); const s = M(kugel, this.m.gummi, g2); s.scale.set(0.058, 0.046, 0.105); s.position.set(0, -0.012, -0.03); const k = M(kugel, this.m.lack, g2); k.scale.set(0.045, 0.036, 0.05); k.position.set(0, 0.012, 0.0); return g2; });

    this.p = { x: 0, y: HUEFTE, rumpf: v(0, 1, 0), quer: v(1, 0, 0), kopf: v(0, 1, 0), oaL: v(-0.3, -1, 0), uaL: v(0, -1, -0.3), oaR: v(0.3, -1, 0), uaR: v(0, -1, -0.3), fL: v(-0.1, 0.07, 0), fR: v(0.1, 0.07, 0), dreh: 0 };
    this.z = { p: 0, schlag: 9, hand: 0, stoss: 9, jubel: 0, zwinker: 2 }; this.alt = 0; this.auf = [0, 0];
  }

  faerben(n) { this.m.lack.color.copy(farbe(n)); }
  schlag(hand) { this.z.schlag = 0; this.z.hand = hand ?? 1 - this.z.hand; }
  stoss() { this.z.stoss = 0; }

  // lage: {x, duck 0..1, luft 0..1, tempo, stehen, welt, da}
  bewegen(dt, lage) {
    const p = this.p, z = this.z; z.schlag += dt; z.stoss += dt;
    const lauf = lage.stehen ? 0 : 1, takt = 5.6 + lage.tempo * 0.75; z.p += dt * takt * (lauf || 0.35);
    const phi = z.p, k = 1 - Math.exp(-dt * 20), kk = 1 - Math.exp(-dt * (lage.welt ? 26 : 16));
    const vx = (lage.x - p.x) / Math.max(dt, 0.004); p.x += (lage.x - p.x) * (lage.welt ? 1 - Math.exp(-dt * 18) : 1 - Math.exp(-dt * 13));
    const neig = Math.max(-0.42, Math.min(0.42, vx * 0.035)), duck = lage.duck, luft = lage.luft, st = z.stoss < 0.7 ? Math.sin(z.stoss / 0.7 * Math.PI) : 0;
    const bob = lauf * Math.abs(Math.sin(phi)) * 0.035 * (1 - duck) * (luft > 0.05 ? 0 : 1);
    const hy = HUEFTE - duck * 0.4 + bob + luft * 0.62 - st * 0.12; p.y += (hy - p.y) * (1 - Math.exp(-dt * 26));
    const W = lage.welt; let zr = A.set(neig * 0.6, 1, -(0.1 * lauf + duck * 0.62) + st * 0.7);
    const rq = C.set(1, neig * 0.5, lauf * Math.sin(phi) * 0.14);
    const zi = { oaL: v(), uaL: v(), oaR: v(), uaR: v() };
    if (W) {
      const P = i => v(-W[i][0], -W[i][1], W[i][2]), sl = P(11), sr = P(12), hl = P(23), hr = P(24);
      zr = sl.clone().add(sr).sub(hl).sub(hr); zr.z = zr.z * 0.6 - 0.12 * zr.length() - duck * 0.15; rq.copy(sr).sub(sl); rq.y *= 0.8;
      zi.oaL.copy(P(13)).sub(sl); zi.uaL.copy(P(15)).sub(P(13)); zi.oaR.copy(P(14)).sub(sr); zi.uaR.copy(P(16)).sub(P(14));
    } else {
      const s = Math.sin(phi) * lauf, w = lage.stehen ? Math.sin(phi * 2) * 0.03 : 0;
      for (const [S, sg] of [['L', -1], ['R', 1]]) { const q = s * sg; zi['oa' + S].set(sg * (0.32 + luft * 0.9), -1 + luft * 1.5 + duck * 0.2 + w, 0.75 * q - duck * 0.5); zi['ua' + S].set(-sg * 0.12 * (1 - luft), -0.35 + luft * 1.4 + 0.2 * lauf + (lage.stehen ? -0.55 : 0), -0.95 + 0.25 * q + (lage.stehen ? 0.6 : 0)); }
      if (lage.jubel) for (const [S, sg] of [['L', -1], ['R', 1]]) { zi['oa' + S].set(sg * 0.75, 0.9 + 0.2 * Math.sin(phi * 3), -0.1); zi['ua' + S].set(sg * (0.1 + 0.35 * Math.sin(phi * 6 + sg)), 1, -0.1); }
      if (lage.winken) { zi.oaR.set(0.85, 0.35, -0.2); zi.uaR.set(0.25 + 0.55 * Math.sin(phi * 7), 1, -0.15); }
    }
    if (z.schlag < 0.34 && !W) { const S = z.hand ? 'R' : 'L', sg = z.hand ? 1 : -1, e = z.schlag < 0.09 ? z.schlag / 0.09 : 1 - (z.schlag - 0.09) / 0.25; zi['oa' + S].lerp(D.set(-sg * 0.22, 0.12, -1), Math.min(1, e * 1.4)); zi['ua' + S].lerp(D.set(-sg * 0.1, 0.1, -1), Math.min(1, e * 1.4)); rq.z -= sg * 0.6 * e; }
    if (st) for (const [S, sg] of [['L', -1], ['R', 1]]) { zi['oa' + S].lerp(D.set(sg, 0.7 + 0.4 * Math.sin(z.stoss * 30 + sg), 0.1), st); zi['ua' + S].lerp(D.set(sg * 0.4, 1, 0.3), st); }
    const zu = z.schlag < 0.12 && !W ? 0.75 : kk;
    p.rumpf.lerp(zr.normalize(), k).normalize(); p.quer.lerp(rq.normalize(), k).normalize();
    for (const n of ['oaL', 'uaL', 'oaR', 'uaR']) p[n].lerp(zi[n].normalize(), zu).normalize();
    p.kopf.lerp(D.set(p.rumpf.x * 0.4, 1, p.rumpf.z * 0.25), k).normalize();

    // Beine: Fußbahn, Knie rechnet sich selbst
    for (const [S, sg] of [['L', -1], ['R', 1]]) {
      const f = phi + (sg > 0 ? 0 : Math.PI), ziel = D.set(sg * (0.1 + duck * 0.05), 0.075, 0);
      if (lauf) { ziel.z = -Math.cos(f) * 0.3 * (1 - duck * 0.35) + 0.04; ziel.y += Math.max(0, Math.sin(f)) * (0.24 - duck * 0.12); }
      if (luft > 0.02) { const l = Math.min(1, luft * 2.2); ziel.y += luft * 0.62 + l * 0.2 * (sg > 0 ? 1.15 : 0.7); ziel.z = ziel.z * (1 - l) + l * (sg > 0 ? -0.2 : 0.24); }
      p['f' + S].lerp(ziel, 1 - Math.exp(-dt * 34));
    }
    // Schubladen klappern beim Laufen, Zwinkern
    z.zwinker -= dt; if (z.zwinker < -0.13) z.zwinker = 1.6 + Math.random() * 3; const aug = z.zwinker < 0 ? 0.12 : 1; this.augen.forEach(a => { a.scale.y = aug; });
    this.auf[1] += ((lage.jubel ? 1 : 0) * 0.13 + lauf * Math.abs(Math.sin(phi)) * 0.012 + (z.stoss < 0.6 ? 0.12 : 0) - this.auf[1]) * k; this.auf[0] += (lauf * Math.abs(Math.cos(phi)) * 0.01 + (z.stoss < 0.6 ? 0.07 : 0) - this.auf[0]) * k;
    this.schubladen.forEach((s, i) => { s.position.z = 0.1255 + this.auf[i]; });
    this.mund.rotation.x = -(lage.jubel ? 0.95 + 0.25 * Math.sin(phi * 6) : z.schlag < 0.3 || st ? 0.8 : 0); this.ring.rotation.y += dt * (1.5 + lage.tempo * 0.6);
    this.legen();
  }

  legen() {
    const p = this.p, H = v(p.x, p.y, 0), hoch = p.rumpf, quer = p.quer.clone().addScaledVector(hoch, -p.quer.dot(hoch)).normalize(), vor = v().crossVectors(quer, hoch).normalize();
    MX.makeBasis(quer, hoch, vor.clone()); Q.setFromRotationMatrix(MX);
    this.rumpf.position.copy(H); this.rumpf.quaternion.copy(Q);
    const S = H.clone().addScaledVector(hoch, L.rumpf - 0.03), stab = (m, a, b, r) => { m.position.copy(a).add(b).multiplyScalar(0.5); D.copy(b).sub(a); const l = D.length(); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(OBEN, D.multiplyScalar(1 / (l || 1))); };
    const sL = S.clone().addScaledVector(quer, -L.schulter), sR = S.clone().addScaledVector(quer, L.schulter); stab(this.quer, sL, sR, 0.014);
    const kopfU = S.clone().addScaledVector(hoch, 0.05), kM = kopfU.clone().addScaledVector(p.kopf, 0.185); stab(this.hals, kopfU, kM, 0.02);
    this.kopf.position.copy(kM); const kx = quer.clone().addScaledVector(p.kopf, -quer.dot(p.kopf)).normalize(); MX.makeBasis(kx, p.kopf, v().crossVectors(kx, p.kopf)); this.kopf.quaternion.setFromRotationMatrix(MX);
    const hL = H.clone().addScaledVector(quer, -L.huefte), hR = H.clone().addScaledVector(quer, L.huefte); stab(this.quer2, hL, hR, 0.014);
    this.punkte = { kopf: kM, haende: [] };
    for (const [N, s, i, hj, sg] of [['L', sL, 0, hL, -1], ['R', sR, 1, hR, 1]]) {
      const e = s.clone().addScaledVector(p['oa' + N], L.oa), h = e.clone().addScaledVector(p['ua' + N], L.ua);
      stab(this.glied['oa' + N], s, e, 0.0145); stab(this.glied['ua' + N], e, h, 0.0145); this.gelenk['s' + N].position.copy(s); this.gelenk['e' + N].position.copy(e);
      const ha = this.haende[i]; ha.position.copy(h).addScaledVector(p['ua' + N], 0.045); ha.quaternion.setFromUnitVectors(OBEN, p['ua' + N]); this.punkte.haende[i] = ha.position.clone();
      const f = p['f' + N], an = v(p.x + f.x, f.y, f.z), d = an.clone().sub(hj); let l = d.length(); const max = L.os + L.us - 0.004; if (l > max) { d.multiplyScalar(max / l); l = max; an.copy(hj).add(d); } d.multiplyScalar(1 / l);
      const a = Math.acos(Math.min(1, l / 2 / L.os)); const kn = v(d.x, d.y * Math.cos(a) + d.z * Math.sin(a), d.z * Math.cos(a) - Math.abs(d.y) * Math.sin(a)).normalize(); const K = hj.clone().addScaledVector(kn, L.os);
      stab(this.glied['os' + N], hj, K, 0.0165); stab(this.glied['us' + N], K, an, 0.0165); this.gelenk['h' + N].position.copy(hj); this.gelenk['k' + N].position.copy(K);
      this.fuesse[i].position.copy(an); this.fuesse[i].rotation.set(Math.max(-0.7, Math.min(0.9, (an.y - 0.075) * 2.2)), 0, 0);
    }
  }
}
