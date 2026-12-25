// Klang: alles hier wird beim Start berechnet (keine Tondateien). Die Musik besteht aus Möbelgeräuschen:
// Korpus-Bumm als Bassdrum, Schublade als Snare, Verbinder-Klick als Hi-Hat, Chromrohre als Melodie.
const TAU = Math.PI * 2;

export class Ton {
  constructor() { this.an = true; this.laut = 0.78; this.k = {}; this.schrittNr = null; this.dichte = 0; }

  async wecken() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C({ latencyHint: 'interactive' }); this.aufbau(this.ctx); this.rechnen(this.ctx);
    }
    if (this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch { /* der Browser will erst einen Klick */ } }
  }

  aufbau(c) {
    this.ziel = c.createGain(); this.ziel.gain.value = this.an ? this.laut : 0;
    const komp = c.createDynamicsCompressor(); komp.threshold.value = -14; komp.ratio.value = 5; komp.attack.value = 0.004; komp.release.value = 0.16;
    this.ziel.connect(komp); komp.connect(c.destination);
    this.musik = c.createGain(); this.musik.gain.value = 0.62; this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 18000; this.filter.Q.value = 0.6;
    this.musik.connect(this.filter); this.filter.connect(this.ziel);
    this.fx = c.createGain(); this.fx.gain.value = 0.95; this.fx.connect(this.ziel);
    const hall = c.createConvolver(), n = Math.floor(c.sampleRate * 1.5), ir = c.createBuffer(2, n, c.sampleRate);
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let tief = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, w = Math.random() * 2 - 1; tief += (w - tief) * (0.12 + 0.6 * Math.exp(-t * 5)); d[i] = tief * Math.exp(-t * 4.6) * (t < 0.012 ? t / 0.012 : 1); } }
    hall.buffer = ir; this.hall = c.createGain(); this.hall.gain.value = 0.5; this.hall.connect(hall); hall.connect(this.ziel);
    this.hallM = c.createGain(); this.hallM.gain.value = 0.22; this.musik.connect(this.hallM); this.hallM.connect(hall);
  }

  rechnen(c) {
    const sr = c.sampleRate; let saat = 7; const zuf = () => { saat = (saat * 16807) % 2147483647; return saat / 1073741823.5 - 1; };
    const mach = (name, sek, f) => { const n = Math.floor(sr * sek), b = c.createBuffer(1, n, sr), d = b.getChannelData(0); f(d, n); let m = 1e-6; for (const x of d) m = Math.max(m, Math.abs(x)); const e = Math.min(n, Math.floor(sr * 0.006)); for (let i = 0; i < n; i++) { d[i] /= m; if (i > n - e) d[i] *= (n - i) / e; } this.k[name] = b; };
    const rohr = (d, f0, a, t0, kurz = 1) => { const o = Math.floor(t0 * sr); [[1, 1, 3.2], [2.756, 0.55, 5.5], [5.404, 0.32, 9], [8.933, 0.16, 15]].forEach(([v, g, z], k) => { const w = TAU * f0 * v / sr, ph = k * 1.3; if (f0 * v > sr * 0.45) return; for (let i = o; i < d.length; i++) { const t = (i - o) / sr, h = Math.exp(-t * z * kurz); if (h < 0.0008) break; d[i] += Math.sin(w * (i - o) + ph) * h * g * a * Math.min(1, t * 900); } }); };
    const rausch = (d, a, t0, zer, tp, hp, sek = 9) => { let l = 0, h = 0; const o = Math.floor(t0 * sr), kl = 1 - Math.exp(-TAU * tp / sr), kh = 1 - Math.exp(-TAU * hp / sr); for (let i = o; i < Math.min(d.length, o + sek * sr); i++) { const t = (i - o) / sr; l += (zuf() - l) * kl; h += (l - h) * kh; d[i] += (l - h) * a * Math.exp(-t * zer) * Math.min(1, t * 1500); } };
    const bumm = (d, a, f1, f2, zer, t0 = 0, sweep = 26) => { let ph = 0; const o = Math.floor(t0 * sr); for (let i = o; i < d.length; i++) { const t = (i - o) / sr; ph += TAU * (f2 + (f1 - f2) * Math.exp(-t * sweep)) / sr; d[i] += Math.sin(ph) * a * Math.exp(-t * zer) * Math.min(1, t * 700); } };
    mach('bumm', 0.34, d => { bumm(d, 1, 168, 47, 10); rausch(d, 0.5, 0, 160, 5000, 400); bumm(d, 0.2, 340, 210, 42); });
    mach('schub', 0.24, d => { rausch(d, 1, 0, 26, 5200, 700); rausch(d, 0.7, 0.012, 34, 7000, 1500); bumm(d, 0.75, 260, 178, 24); });
    mach('klick', 0.06, d => { rausch(d, 1, 0, 95, 15000, 6500); rohr(d, 3900, 0.25, 0, 14); });
    mach('klickauf', 0.2, d => { rausch(d, 1, 0, 19, 15000, 7000); rohr(d, 3100, 0.16, 0, 7); });
    mach('rohr', 1.5, d => rohr(d, 440, 1, 0));
    mach('rohrhoch', 1.0, d => { rohr(d, 880, 1, 0, 1.4); });
    mach('bass', 0.6, d => { let l = 0, l2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, p = (t * 55) % 1, q = (t * 55.3) % 1, s = (p * 2 - 1) * 0.6 + (q < 0.5 ? 0.45 : -0.45), k = 1 - Math.exp(-TAU * (130 + 1500 * Math.exp(-t * 15)) / sr); l += (s - l) * k; l2 += (l - l2) * k; d[i] = (l2 * 1.1 + Math.sin(TAU * 55 * t) * 0.8) * Math.exp(-t * 4.4) * Math.min(1, t * 260); } });
    mach('flaeche', 2.6, d => { const v = [0.997, 1, 1.0035, 2.004].map(x => 220 * x); const l = [0, 0]; for (let i = 0; i < d.length; i++) { const t = i / sr; let s = 0; v.forEach((f, k) => { s += (((t * f + k * 0.27) % 1) * 2 - 1) * (k === 3 ? 0.35 : 1); }); const k = 1 - Math.exp(-TAU * (520 + 480 * Math.sin(Math.min(1, t / 1.6) * Math.PI)) / sr); l[0] += (s - l[0]) * k; l[1] += (l[0] - l[1]) * k; d[i] = l[1] * Math.min(1, t / 0.22) * Math.min(1, Math.max(0, (2.55 - t) / 0.9)); } });
    mach('wusch', 0.42, d => { let l = 0, h = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, f = 500 + 3600 * Math.sin(u * Math.PI) ** 2, k = 1 - Math.exp(-TAU * f / sr); l += (zuf() - l) * k; h += (l - h) * k * 0.35; d[i] = (l - h) * Math.sin(u * Math.PI) ** 1.6; } });
    for (const v of [0, 1, 2]) mach('knall' + v, 1.6, d => { bumm(d, 1.25, 120 + v * 14, 38, 5.2, 0, 14); rausch(d, 1.1, 0, 13, 6500, 160); rausch(d, 0.5, 0.03, 6, 3000, 500); for (let i = 0; i < 17; i++) { const t = 0.01 + Math.pow((zuf() + 1) / 2, 1.6) * 0.75; rohr(d, 420 + (zuf() + 1) * 1100, 0.16 + 0.1 * (zuf() + 1), t, 2.2 + zuf()); if (i % 2) rausch(d, 0.28, t, 60, 9000, 1800, 0.12); } });
    mach('stoss', 0.7, d => { bumm(d, 1.2, 150, 42, 8, 0, 18); rausch(d, 0.8, 0, 16, 2200, 120); rohr(d, 233, 0.4, 0.02, 1.8); rohr(d, 247, 0.4, 0.05, 1.8); });
    mach('glas', 1.5, d => { rausch(d, 1, 0, 42, 15000, 3800); rausch(d, 0.6, 0.012, 17, 13000, 5200); bumm(d, 0.35, 310, 180, 40); for (let i = 0; i < 46; i++) { const u = (zuf() + 1) / 2, t = 0.004 + Math.pow(u, 2.1) * 0.95, f = 2300 + ((zuf() + 1) / 2) ** 1.4 * 7200, a = 0.2 * (1 - u * 0.72) * (0.5 + (zuf() + 1) / 4), z = 14 + (zuf() + 1) * 16, o = Math.floor(t * sr); for (let k = 0; o + k < d.length && k < sr * 0.3; k++) { const s = k / sr; d[o + k] += Math.sin(TAU * f * s) * Math.exp(-s * z) * a * Math.min(1, s * 2400); } } });
    mach('einrasten', 0.3, d => { rausch(d, 0.8, 0, 90, 9000, 1500); rohr(d, 1240, 0.5, 0.004, 4); bumm(d, 0.5, 240, 150, 30); });
    mach('schiene', 0.4, d => { for (let i = 0; i < d.length; i++) { const u = i / d.length; d[i] = zuf() * (0.45 + 0.3 * Math.sin(i / sr * 520)) * Math.sin(u * Math.PI) ** 0.7; } let l = 0, h = 0; for (let i = 0; i < d.length; i++) { l += (d[i] - l) * 0.32; h += (l - h) * 0.06; d[i] = l - h; } rausch(d, 0.9, 0.36, 60, 5000, 300); });
    mach('spulen', 1.0, d => { let ph = 0, l = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, f = 420 + 380 * Math.sin(t * 47) + 900 * t; ph += TAU * f / sr; l += (zuf() - l) * 0.25; d[i] = (Math.sin(ph) * 0.35 * (0.6 + 0.4 * Math.sin(t * 130)) + l * 0.6) * Math.min(1, t * 20); } });
  }

  // name, {laut, rate, wann, pan, hall, musik}
  spiel(name, o = {}) {
    const c = this.ctx; if (!c || !this.k[name] || (!this.an && !o.immer)) return;
    const q = c.createBufferSource(); q.buffer = this.k[name]; q.playbackRate.value = (o.rate ?? 1) * (o.musik ? 1 : this.zeitlupe ? 0.62 : 1);
    const g = c.createGain(); g.gain.value = o.laut ?? 0.7; q.connect(g); let ende = g;
    if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); ende = p; }
    ende.connect(o.musik ? this.musik : this.fx); if (o.hall) { const h = c.createGain(); h.gain.value = o.hall; ende.connect(h); h.connect(this.hall); }
    q.start(Math.max(c.currentTime, o.wann ?? 0)); return q;
  }
  stimme(puffer, laut = 1) { const c = this.ctx; if (!c || !this.an || !puffer) return; if (this.redet && c.currentTime < this.redetBis) return; const q = c.createBufferSource(); q.buffer = puffer; const g = c.createGain(); g.gain.value = laut; q.connect(g); g.connect(this.fx); q.start(); const t = c.currentTime, m = this.musik.gain; m.cancelScheduledValues(t); m.setTargetAtTime(0.26, t, 0.02); m.setTargetAtTime(0.62, t + puffer.duration, 0.14); this.redet = q; this.redetBis = t + puffer.duration * 0.6; }   // Musik macht der Ansage kurz Platz

  stumm(aus) { this.an = !aus; if (this.ctx) this.ziel.gain.setTargetAtTime(this.an ? this.laut : 0, this.ctx.currentTime, 0.03); }
  bremse(a) { const an = a > 0.02; this.zeitlupe = a > 0.4; if (this.ctx) this.filter.frequency.setTargetAtTime(an ? 520 + 5000 * (1 - a) ** 2 : 18000, this.ctx.currentTime, 0.05); }

  // Musik folgt dem Weg im Spiel: schlag = Position in Viertelnoten, proSek = Viertel je Sekunde
  folgen(schlag, proSek, dichte) {
    const c = this.ctx; if (!c || c.state !== 'running' || proSek < 0.05) return; this.dichte = dichte;
    const s = schlag * 4; if (this.schrittNr === null || this.schrittNr < s - 2 || this.schrittNr > s + 8) this.schrittNr = Math.ceil(s);
    while ((this.schrittNr - s) / 4 / proSek < 0.09) { this.schritt(this.schrittNr, c.currentTime + Math.max(0, (this.schrittNr - s) / 4 / proSek)); this.schrittNr++; }
  }
  halt() { this.schrittNr = null; }

  schritt(n, wann) {
    const d = this.dichte, i = ((n % 16) + 16) % 16, takt = Math.floor(n / 16), ak = [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 10]][((takt % 4) + 4) % 4], grund = [0, -4, 3, -2][((takt % 4) + 4) % 4], h = x => Math.pow(2, x / 12), m = (nm, laut, rate, mehr) => this.spiel(nm, { laut, rate, wann, musik: true, ...mehr });
    if (i % 4 === 0) m('bumm', 0.95, 1);
    if (d > 0.1 && (i === 4 || i === 12)) m('schub', 0.42, 1);
    if (d > 0.55 && i === 15 && takt % 2) m('schub', 0.2, 1.15);
    if (i % 4 === 2) m('klickauf', 0.2, 1); else if (d > 0.3 && i % 2 === 0) m('klick', 0.17, 1); else if (d > 0.6) m('klick', 0.09, 1.1);
    const b = '3.03.0303.030.33'[i]; if (d > 0.05 && b !== '.') m('bass', b === '3' && i ? 0.46 : 0.5, h(grund + (b === '3' && i % 8 === 6 ? 12 : 0)));
    if (i === 0) for (const t of ak.slice(0, 3)) m('flaeche', 0.12 + 0.05 * d, h(t));
    const mel = ['0.2.3...2.0.1...', '3...2.3.0...1.2.', '0.2.3.2.3...2...', '3.2.1...0.1.2.3.'][((takt % 4) + 4) % 4][i];
    if (mel !== '.' && (d > 0.2 || takt % 2)) m('rohr', 0.2 + 0.06 * d, h(ak[+mel] + 12), { hall: 0.25, pan: (i % 3 - 1) * 0.35 });
    if (d > 0.45 && takt % 8 > 3 && i % 2) m('rohrhoch', 0.07, h(ak[(i >> 1) % 4] + 12), { hall: 0.3, pan: i % 4 === 1 ? -0.6 : 0.6 });
  }
}
