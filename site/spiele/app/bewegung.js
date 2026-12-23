// Macht aus 33 Körperpunkten Spielbewegungen: ducken, springen, zur Seite, zuschlagen.
// Alle Maße in Rumpflängen, damit es für Kinder und Erwachsene und in jedem Abstand gleich funktioniert.
const klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const mitte = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const NASE = 0, SL = 11, SR = 12, EL = 13, ER = 14, HL = 15, HR = 16, HUL = 23, HUR = 24;

export class Bewegung {
  constructor() { this.hoerer = new Set(); this.neu(); }

  neu() {
    this.ruhe = null;            // Ausgangsstellung {x,y,s}
    this.sammeln = [];
    this.zustand = { da: false, duck: 0, luft: 0, seite: 0, spur: 0, geduckt: false, inLuft: false, dy: 0, haende: [[0, 0], [0, 0]], t: 0 };
    this.alt = null;
    this.sperre = [0, 0];
    this.spitze = 0;
  }

  bei(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  melde(art, t, mehr = {}) { for (const f of this.hoerer) f({ art, t, ...mehr }); }

  // Bild steht richtig, wenn Schultern und Hüfte sicher erkannt sind und Luft zum Springen bleibt.
  stand(p) {
    if (!p) return 'niemand';
    const sicht = Math.min(p[SL][3], p[SR][3]);
    if (sicht < 0.5) return 'niemand';
    const oben = Math.min(p[SL][1], p[SR][1]), breite = Math.abs(p[SL][0] - p[SR][0]);
    if (breite > 0.42 || p[NASE][1] < 0.03) return 'zu-nah';
    if (p[HUL][3] < 0.35 && p[HUR][3] < 0.35 && Math.max(p[HUL][1], p[HUR][1]) > 1.02) return 'zu-nah';
    if (oben > 0.72) return 'zu-tief';
    if (breite < 0.045) return 'zu-weit';
    const x = 1 - (p[SL][0] + p[SR][0]) / 2;
    if (x < 0.27) return 'nach-rechts';
    if (x > 0.73) return 'nach-links';
    return 'gut';
  }

  messen(p, seiten) {
    const s = mitte(p[SL], p[SR]), h = mitte(p[HUL], p[HUR]);
    const x = (1 - s[0]) * seiten, y = s[1];
    const rumpf = Math.hypot((s[0] - h[0]) * seiten, s[1] - h[1]);
    const schulter = Math.hypot((p[SL][0] - p[SR][0]) * seiten, p[SL][1] - p[SR][1]);
    return { x, y, s: Math.max(rumpf, schulter * 1.2, 0.05), nase: p[NASE][1] };
  }

  // Ausgangsstellung festhalten: 0,7 s ruhig stehen. Gibt 0..1 zurück.
  einmessen(p, seiten, t) {
    const m = this.messen(p, seiten); m.t = t;
    this.sammeln.push(m);
    while (this.sammeln.length && t - this.sammeln[0].t > 900) this.sammeln.shift();
    const alle = this.sammeln, spanne = t - alle[0].t;
    const wackel = Math.max(...alle.map(a => a.y)) - Math.min(...alle.map(a => a.y)) + Math.max(...alle.map(a => a.x)) - Math.min(...alle.map(a => a.x));
    if (wackel > m.s * 0.3) { this.sammeln = [m]; return 0; }
    if (spanne > 700 && alle.length >= 4) {
      const med = k => alle.map(a => a[k]).sort((a, b) => a - b)[alle.length >> 1];
      this.ruhe = { x: med('x'), y: med('y'), s: med('s') };
      this.sammeln = [];
      return 1;
    }
    return klemm(spanne / 700, 0, 0.99);
  }

  schritt(p, w, seiten, t) {
    const z = this.zustand;
    if (!p || Math.min(p[SL][3], p[SR][3]) < 0.3) { z.da = false; z.duck *= 0.8; z.luft = 0; this.alt = null; return z; }
    z.da = true; z.t = t;
    if (!this.ruhe) return z;
    const m = this.messen(p, seiten), r = this.ruhe;
    const dt = this.alt ? klemm((t - this.alt.t) / 1000, 0.008, 0.25) : 0.033;
    const dy = (m.y - r.y) / r.s, sx = (m.x - r.x) / r.s;
    const vy = this.alt ? (dy - this.alt.dy) / dt : 0;
    z.dy = dy;

    // Ducken: Schultern deutlich tiefer als im Stand (Hocke oder Vorbeugen, beides zählt).
    z.duck = klemm((dy - 0.16) / 0.3);
    const geduckt = z.geduckt ? dy > 0.22 : dy > 0.32;
    if (geduckt !== z.geduckt) { z.geduckt = geduckt; this.melde(geduckt ? 'ducken' : 'aufstehen', t); }

    // Springen: Schultern höher als im Stand und schnell nach oben.
    this.auf = Math.min(vy, (this.auf || 0) + dt * 9);      // schnellste Aufwärtsbewegung, klingt ab
    z.luft = klemm((-dy - 0.05) / 0.32);
    const inLuft = z.inLuft ? dy < -0.07 : dy < -0.12 && this.auf < -0.9;
    if (inLuft && !z.inLuft) { z.inLuft = true; this.spitze = dy; this.melde('springen', t); }
    else if (z.inLuft) { this.spitze = Math.min(this.spitze, dy); if (!inLuft) { z.inLuft = false; this.melde('landen', t, { hoehe: -this.spitze }); } }

    // Zur Seite: Schritt oder Neigen. Mit Spielraum, damit nichts flattert.
    z.seite = klemm(sx / 0.85, -1.15, 1.15);
    const spur = z.spur === 0 ? (sx > 0.42 ? 1 : sx < -0.42 ? -1 : 0) : (Math.abs(sx) < 0.27 || Math.sign(sx) !== z.spur ? 0 : z.spur);
    if (spur !== z.spur) { z.spur = spur; this.melde('spur', t, { spur }); }

    // Zuschlagen: schnelle Hand, im Bild oder nach vorn, über Hüfthöhe.
    const s = mitte(p[SL], p[SR]);
    [[HL, SL, EL], [HR, SR, ER]].forEach(([h, sch, ell], i) => {
      const rel = [(s[0] - p[h][0]) * seiten / r.s, (p[h][1] - s[1]) / r.s];
      const lang = w ? Math.hypot(w[sch][0] - w[ell][0], w[sch][1] - w[ell][1], w[sch][2] - w[ell][2]) + Math.hypot(w[h][0] - w[ell][0], w[h][1] - w[ell][1], w[h][2] - w[ell][2]) : 1;
      const vor = w ? [w[h][0] - w[sch][0], w[h][1] - w[sch][1], w[h][2] - w[sch][2]] : [0, 0, 0];
      const strecke = Math.hypot(...vor) / (lang || 1);
      z.haende[i] = rel;
      const a = this.alt && this.alt.h[i];
      if (a) {
        const v2 = Math.hypot(rel[0] - a.rel[0], rel[1] - a.rel[1]) / dt;
        const v3 = Math.hypot(vor[0] - a.vor[0], vor[1] - a.vor[1], vor[2] - a.vor[2]) / dt;
        const raus = (strecke - a.strecke) / dt;
        z.tempo = Math.max(z.tempo * 0.7 || 0, v2);
        const hoch = rel[1] < 0.95 && p[h][3] > 0.25;
        const kraft = Math.max(v2 / 3.4, v3 / 2.7, raus > 1.6 ? v3 / 1.7 : 0);
        this.messwert = { v2, v3, raus, strecke, hoch };
        if (hoch && kraft > 1 && t > this.sperre[i]) { this.sperre[i] = t + 320; this.melde('hieb', t, { hand: i, kraft: klemm(kraft / 2, 0.4, 1) }); }
      }
      (this.neuH ||= [])[i] = { rel, vor, strecke };
    });

    // Ausgangsstellung langsam nachführen, solange jemand ruhig steht.
    const still = Math.abs(dy) < 0.13 && Math.abs(vy) < 0.7;
    if (still) { const k = dt / 2.6; r.y += (m.y - r.y) * k; r.s += (m.s - r.s) * k; if (Math.abs(sx) < 0.25) r.x += (m.x - r.x) * dt / 6; }
    this.alt = { t, dy, h: this.neuH.map(h => ({ ...h })) };
    return z;
  }
}
