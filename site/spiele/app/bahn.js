// Der Weg der Schlange. Die Module bleiben starr wie echte Möbel, darum fährt jedes für sich:
// Der Ort ist die geglättete Spur durch die Zellen, die Richtung schwenkt etwas früher ein und später aus.
export const Z = 0.38, PFAD = 1024;                      // Zelle in Metern, Speicher für den Weg
export const RI = [[1, 0], [0, 1], [-1, 0], [0, -1]];     // rechts, runter, links, hoch
const RUND = 0.4, DREH = 0.8, ENG = 0.27;                 // Fenster für Ort und Richtung (in Zellen), so viel kleiner in der Kurve
const klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sanft = t => { t = klemm(t); return t * t * (3 - 2 * t); };

export class Bahn {
  constructor() { this.c = []; this.k = 0; this.knick = -1; this.misch = 1; }
  neu(k) { this.c = []; this.k = k; this.knick = -1; this.misch = 1; }
  /** Zelle i: x, z auf dem Feld, Richtung hinein und hinaus. ux, uz zählen am offenen Rand einfach weiter. */
  setze(i, x, z, ein, aus) { const v = this.c[(i - 1) % PFAD], r = RI[ein], a = v && v.i === i - 1; this.c[i % PFAD] = { i, x, z, ein, aus, ux: a ? v.ux + r[0] : x, uz: a ? v.uz + r[1] : z }; }
  z(i) { return this.c[i % PFAD]; }
  /** Später Richtungswechsel: Der Weg vor dem Kopf klappt in kurzer Zeit herum, statt zu springen */
  schwenk(i, schon) { this.knick = i; this.misch = schon ? 1 : 0; }

  ecke(i, o) {
    const letzte = this.k + 1, c = this.z(Math.min(i, letzte)); let x = c.ux, z = c.uz; if (i > letzte) { const r = RI[c.aus]; x += r[0] * (i - letzte); z += r[1] * (i - letzte); }
    if (i > this.knick && this.misch < 1 && this.knick >= 0) { const q = this.z(this.knick), a = RI[q.ein], b = RI[q.aus], m = 1 - this.misch; x += (a[0] - b[0]) * m; z += (a[1] - b[1]) * m; }
    o[0] = x; o[1] = z; return o;
  }
  /** Mitte und Fahrtrichtung an der Stelle u, in Zellen und ohne Rand */
  spur(u) {
    const A = [0, 0], B = [0, 0]; let x = 0, z = 0, tx = 0, tz = 0;
    for (let a = u - RUND, e = u + RUND; a < e - 1e-9;) { const i = Math.floor(a + 1e-9), b = Math.min(i + 1, e), m = (a + b) / 2 - i; this.ecke(i, A); this.ecke(i + 1, B); x += (A[0] + (B[0] - A[0]) * m) * (b - a); z += (A[1] + (B[1] - A[1]) * m) * (b - a); a = b; }
    for (let a = u - DREH, e = u + DREH; a < e - 1e-9;) { const i = Math.floor(a + 1e-9), b = Math.min(i + 1, e); this.ecke(i, A); this.ecke(i + 1, B); tx += (B[0] - A[0]) * (b - a); tz += (B[1] - A[1]) * (b - a); a = b; }
    const l = Math.hypot(tx, tz) || 1; return { x: x / (2 * RUND), z: z / (2 * RUND), tx: tx / l, tz: tz / l };
  }
  /** Größe an der Stelle u: In Kurven rücken die Module zusammen, damit sie sich nicht berühren */
  eng(u) {
    let e = 0; for (const i of [Math.floor(u), Math.floor(u) + 1]) { const c = this.z(i); if (!c || c.i !== i || c.ein === c.aus) continue; e = Math.max(e, (i === this.knick ? this.misch : 1) * (1 - sanft((Math.abs(u - i) - 0.5) / 0.5))); }
    return 1 - ENG * e;
  }
}
