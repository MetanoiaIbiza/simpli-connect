// Spiel 1: Simpli Sprint. Der Korridor läuft auf dich zu: ducken, springen, ausweichen, zuschlagen.
import * as T from '../lib/three.js';
import { Korridor, STIMMUNGEN } from './korridor.js';
import { Lager, farbe, moebel, B, H } from './teile.js';
import { Hindernis, ARTEN, SPUR } from './hindernis.js';
import { Figur } from './figur.js';

const SCHLAG = 3.25;                       // Meter je Viertelnote: Weg, Musik und Hindernisse hängen fest zusammen
export const TEMPI = {
  gemuetlich: { bpm: 100, plus: 4, max: 122, abstand: [7, 6, 6, 5], leben: 5, takt: 12 },
  normal: { bpm: 116, plus: 6, max: 150, abstand: [6, 5, 5, 4, 4], leben: 3, takt: 14 },
  schnell: { bpm: 132, plus: 8, max: 176, abstand: [5, 4, 4, 3], leben: 3, takt: 16 },
};
const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1);
const klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const sanft = t => { t = klemm(t); return t * t * (3 - 2 * t); };

export class Lauf {
  constructor(buehne, regal, ton, melde = () => {}) {
    this.b = buehne; this.regal = regal; this.ton = ton; this.melde = melde;
    this.szene = new T.Scene(); this.kam = new T.PerspectiveCamera(58, 1, 0.05, 60);
    this.korridor = new Korridor(buehne, regal, { sicht: buehne.stufe === 2 ? 14 : 11 }); this.szene.add(this.korridor.gruppe);
    this.lager = new Lager(this.szene, { rohrX: 340, ring: 340, rohrZ: 240, holm: 340, gross: 300, klein: 140, schub: 120, korb: 120, tuer: 150, klappe: 70, griffX: 200, griffY: 150, kappe: 160, fuss: 130 });
    this.figur = new Figur(regal); this.szene.add(this.figur.gruppe);
    this.licht = new T.DirectionalLight(0xffffff, 2); this.szene.add(this.licht, this.licht.target);
    this.himmel = new T.HemisphereLight(0xe4ecff, 0x4a4038, 0.75); this.szene.add(this.himmel);
    this.ringe(); this.funken(); for (let i = STIMMUNGEN.length - 1; i >= 0; i--) this.setzeStimmung(i, true); this.beiGroesse(buehne.breite, buehne.hoehe);
    this.ansicht = 'hinten'; this.verlauf = []; this.leeren(); this.phase = 'schau'; this.demo = true; this.v = 6;
  }

  beiGroesse(w, h) { const a = this.seiten = w / h; this.kam.aspect = a; const wx = 2 * Math.atan(1.42 / (a < 1 ? 4.3 : 3.5)); this.fov = Math.max(56, Math.min(78, 2 * Math.atan(Math.tan(wx / 2) / a) * 180 / Math.PI)); this.kam.fov = this.fov; this.kam.updateProjectionMatrix(); }

  setzeStimmung(i, sofort) { this.st = i % STIMMUNGEN.length; if (sofort) { this.korridor.stimmung(STIMMUNGEN[this.st], 1); this.misch = 1; this.umgebung(); } else this.misch = 0; }
  umgebung() { const s = STIMMUNGEN[this.st]; this.szene.environment = this.b.umgebung(() => this.korridor.kulisse(), s.name); this.szene.fog = this.korridor.nebel; this.himmel.intensity = 0.4 + 0.4 * s.decke; this.licht.intensity = 1.35 + s.decke * 0.75; this.licht.color.setRGB(...s.warm); }

  vorwaermen() {
    this.schau(); const h = ['ducken', 'springen', 'schlagen'].map((a, i) => new Hindernis(this.lager, a, -4 - i * 4, 0)); h.forEach(x => x.bewegen(1, 0)); this.bild(0.016); h.forEach(x => { x.sprengen(new T.Vector3(0, 1, x.z), 1); x.fliegen(0.1); }); this.fL.push({ p: new T.Vector3(0, 1, -3), v: new T.Vector3(), f: farbe('rot'), t: 0, d: 1, g: 1 }); this.funkenTick(0.01); this.bild(0.016); h.forEach(x => x.weg()); this.fL = []; this.funkenTick(0.01);
  }
  // ---------- Verbinder zum Einsammeln ----------
  ringe() {
    this.rMax = 70; this.rM = new T.InstancedMesh(this.regal.verbinder, new T.MeshStandardMaterial({ color: '#ffd23c', metalness: 1, roughness: 0.2, envMapIntensity: 1.7, emissive: '#5a3c00', emissiveIntensity: 0.55 }), this.rMax);
    this.rM.frustumCulled = false; this.rM.count = 0; this.szene.add(this.rM); this.rL = [];
  }
  funken() {
    this.fMax = 90; const g = new T.BufferGeometry(); this.fP = new Float32Array(this.fMax * 3); this.fA = new Float32Array(this.fMax * 4); g.setAttribute('position', new T.BufferAttribute(this.fP, 3)); g.setAttribute('art', new T.BufferAttribute(this.fA, 4));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 art; varying vec4 a; uniform float h; void main(){ a=art; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=art.w*h*.055/max(.4,-p.z); }', fragmentShader: 'varying vec4 a; void main(){ float d=length(gl_PointCoord-.5)*2.; float k=pow(max(0.,1.-d),2.2); gl_FragColor=vec4(a.rgb*k*2.2,1.); }' });
    this.fM = new T.Points(g, m); this.fM.frustumCulled = false; this.szene.add(this.fM); this.fL = [];
  }
  spruehen(p, f, n = 14, w = 2.4) { for (let i = 0; i < n; i++) { if (this.fL.length >= this.fMax) this.fL.shift(); this.fL.push({ p: p.clone(), v: new T.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize().multiplyScalar(w * (0.4 + Math.random())), f, t: 0, d: 0.35 + Math.random() * 0.4, g: 0.5 + Math.random() }); } }

  leeren() { for (const h of this.hs || []) h.weg(); this.hs = []; this.rL = []; for (const x of this.bauTeile || []) this.lager.gib(x.t.teil, x.i); this.bauTeile = null; }

  // ---------- Runde ----------
  start({ modus = 'tasten', tempo = 'normal', farbe: f = 'gelb', lernen = true } = {}) {
    this.leeren(); this.demo = false; this.modus = modus; this.t = TEMPI[tempo]; this.tempoName = tempo; this.figur.faerben(f);
    Object.assign(this, { phase: 'lauf', s: 0, v: 0, zeit: 0, tf: 1, lupe: 0, lupeT: 1, ebene: 1, gezaehlt: 0, punkte: 0, serie: 0, leben: this.t.leben, schutz: 0, stolper: 0, naechster: 7, letzteArten: [], lern: lernen ? ['ducken', 'springen', 'ausweichen', 'schlagen'] : [], ruettel: 0, bpm: this.t.bpm, jubelT: 0 });
    this.sp = { spur: 0, x: 0, duck: 0, luft: 0, duckBis: 0, duckTaste: false, sprung: -1, wechsel: -9, duckSeit: -9, sprungSeit: -9 };
    this.bericht = { arten: { ducken: 0, springen: 0, ausweichen: 0, schlagen: 0 }, perfekt: 0, gut: 0, fehler: 0, serie: 0, ringe: 0, zeiten: [], bau: [], modus, tempo };
    this.verlauf = []; this.welt = null; this.setzeStimmung(0, true); this.ton.halt(); this.melde('stand', this.stand()); this.melde('leben', this.leben);
  }
  schau() { this.leeren(); this.demo = true; this.modus = 'demo'; this.t = TEMPI.normal; Object.assign(this, { phase: 'schau', s: this.s || 0, v: 6, zeit: 0, tf: 1, lupe: 0, ebene: 1, gezaehlt: 0, punkte: 0, serie: 0, leben: 3, schutz: 0, stolper: 0, letzteArten: [], lern: [], ruettel: 0, bpm: 112, jubelT: 0 }); this.naechster = Math.ceil(this.s / SCHLAG) + 5; this.sp = { spur: 0, x: 0, duck: 0, luft: 0, duckBis: 0, sprung: -1, wechsel: -9, duckSeit: -9, sprungSeit: -9 }; this.bericht = { arten: { ducken: 0, springen: 0, ausweichen: 0, schlagen: 0 }, bau: [], zeiten: [] }; this.welt = null; this.ton.halt(); }
  stand() { return { punkte: Math.round(this.punkte), serie: this.serie, ebene: this.ebene, leben: this.leben }; }
  probe(f) {                                                 // Aufwärmen vor der Kamera: die Figur macht alles nach
    this.start({ modus: 'kamera', tempo: this.tempoName || 'normal', farbe: f }); this.leeren(); this.phase = 'probe'; this.v = 0;
  }
  pause(an) { if (this.phase === 'lauf' || this.phase === 'pause') { this.phase = an ? 'pause' : 'lauf'; if (an) this.ton.halt(); } }

  // ---------- Hindernisse planen ----------
  planen() {
    while (this.naechster * SCHLAG < this.s + 41 && this.hs.filter(h => h.zustand === 'steht').length < 5) {
      let art, lern = false;
      if (this.lern.length) { art = this.lern.shift(); lern = true; }
      else {
        const alle = ['ducken', 'springen', 'ausweichen', 'ausweichen', 'schlagen', 'schlagen'], l = this.letzteArten;
        do art = alle[Math.floor(Math.random() * alle.length)]; while (l.length > 1 && l[l.length - 1] === art && l[l.length - 2] === art || (l[l.length - 1] === 'schlagen' && art === 'schlagen'));
      }
      this.letzteArten.push(art); if (this.letzteArten.length > 4) this.letzteArten.shift();
      let frei; if (art === 'ausweichen') { const v = this.ebene > 1 || lern ? [[-1], [1], [-1], [1], [0], [-1, 1]] : [[-1], [1], [-1, 1]]; frei = lern ? [1] : v[Math.floor(Math.random() * v.length)]; }
      const n = this.naechster, h = new Hindernis(this.lager, art, -n * SCHLAG, n, frei); h.s = n * SCHLAG; h.lern = lern; this.hs.push(h);
      const a = this.t.abstand, ab = lern ? 8 : a[Math.min(this.ebene - 1, a.length - 1)] + (this.modus === 'kamera' ? 0 : 0);
      this.naechster += ab;
      // Verbinder als Wegweiser auf der freien Spur zum nächsten Hindernis
      if (Math.random() < 0.75 && ab >= 4) { const sp = Math.floor(Math.random() * 3) - 1; for (let i = 0; i < Math.min(6, ab * 2 - 4); i++) this.rL.push({ s: (n + 1.6 + i * 0.36) * SCHLAG, x: sp * SPUR, da: true }); }
    }
  }

  // ---------- Eingaben ----------
  taste(was) {
    if (this.phase !== 'lauf' || this.modus === 'kamera') return; const p = this.sp;
    if (was === 'links' || was === 'rechts') { const n = klemm(p.spur + (was === 'links' ? -1 : 1), -1, 1); if (n !== p.spur) { p.spur = n; p.wechsel = this.zeit; this.ton.spiel('wusch', { laut: 0.28, rate: 1.4, pan: n * 0.5 }); } }
    if (was === 'hoch' && p.sprung < 0) { p.sprung = 0; p.sprungSeit = this.zeit; p.duckBis = 0; this.ton.spiel('wusch', { laut: 0.35, rate: 1.7 }); }
    if (was === 'runter') { p.duckTaste = true; p.duckSeit = this.zeit; p.duckBis = this.zeit + 0.62; if (p.sprung >= 0) p.sprung = Math.max(p.sprung, 0.6); this.ton.spiel('wusch', { laut: 0.35, rate: 0.9 }); }
    if (was === 'runter-los') p.duckTaste = false;
    if (was === 'hieb') this.hieb(performance.now());
  }

  restBei(h, t) {                                             // Sekunden bis zum Hindernis zu einem früheren Zeitpunkt
    const v = this.verlauf; let s = this.s, i = v.length - 1; while (i > 0 && v[i].t > t) i--;
    if (v[i]) { const a = v[i], b = v[i + 1]; s = b ? a.s + (b.s - a.s) * klemm((t - a.t) / (b.t - a.t || 1)) : a.s; }
    return (h.s - s) / Math.max(1, this.v);
  }

  hieb(t, hand) {
    if (this.phase !== 'lauf') return; this.figur.schlag(hand); this.ton.spiel('wusch', { laut: 0.4, rate: 1.25 });
    const h = this.hs.find(x => x.art === 'schlagen' && x.zustand === 'steht' && !x.erledigt); if (!h) return;
    const r = this.modus === 'kamera' ? this.restBei(h, t) : (h.s - this.s) / Math.max(1, this.v);
    if (r > 0.72) { if (r < 1.3) this.melde('ruf', { was: 'frueh' }); return; }
    if (r < -0.2) return; h.ok = true; h.guete = r > -0.03 && r < 0.3 ? 'perfekt' : 'gut'; h.abst = r - 0.13; h.scharf = true;
  }

  koerper(z, welt, t) {                                       // jede erkannte Haltung von der Kamera
    if (this.modus !== 'kamera') return; const p = this.sp; this.welt = z.da ? welt : null; this.zuletzt = performance.now(); if (!z.da) return;
    p.zx = klemm(z.seite, -1, 1) * SPUR; if (z.spur !== p.spur) { p.spur = z.spur; p.wechselT = t; } p.zduck = z.duck; p.zluft = z.inLuft ? Math.max(0.25, z.luft) : z.luft * 0.5;
    if (this.phase !== 'lauf') return;
    for (const h of this.hs) {
      if (h.erledigt || h.zustand !== 'steht' || h.art === 'schlagen') continue; const r = this.restBei(h, t); if (r > 0.17 || r < -0.13) continue;
      const ok = h.art === 'ducken' ? z.geduckt || z.duck > 0.42 : h.art === 'springen' ? z.inLuft || z.dy < -0.1 : h.frei.some(f => f === 0 ? Math.abs(z.seite) < 0.5 : f * z.seite > 0.42);
      if (ok) { h.ok = true; h.abst = Math.min(h.abst ?? 9, Math.abs(r)); }
    }
  }
  koerperEreignis(e) {
    if (this.modus !== 'kamera' || this.phase !== 'lauf') return;
    if (e.art === 'hieb') this.hieb(e.t, e.hand === 0 ? 0 : 1);
    if (e.art === 'springen') this.ton.spiel('wusch', { laut: 0.35, rate: 1.7 });
    if (e.art === 'ducken') this.ton.spiel('wusch', { laut: 0.3, rate: 0.9 });
    const passt = { ducken: 'ducken', springen: 'springen', spur: 'ausweichen' }[e.art]; if (!passt) return;
    const h = this.hs.find(x => x.art === passt && !x.erledigt && x.zustand === 'steht'); if (h) { const r = this.restBei(h, e.t); if (r < 1.6 && r > -0.2) h.beginn = r; }
  }

  // ---------- Urteil ----------
  erfuellt(h) { const p = this.sp; return h.art === 'ducken' ? p.duck > 0.5 : h.art === 'springen' ? p.luft > 0.3 : h.art === 'ausweichen' ? h.frei.some(f => Math.abs(p.x - f * SPUR) < 0.43) : false; }

  geschafft(h) {
    h.erledigt = true; if (this.demo) { if (h.art === 'schlagen') this.zerlege(h, 0.9); return; }
    let g = h.guete;
    if (!g) {
      if (this.modus === 'kamera') g = h.art === 'ausweichen' ? (h.beginn !== undefined ? 'perfekt' : 'gut') : (h.beginn ?? -1) > 0.02 && h.beginn < 0.62 ? 'perfekt' : 'gut';
      else { const seit = this.zeit - (h.art === 'ducken' ? this.sp.duckSeit : h.art === 'springen' ? this.sp.sprungSeit : this.sp.wechsel); h.beginn = seit; g = h.art === 'springen' ? (this.sp.luft > 0.72 ? 'perfekt' : 'gut') : seit > 0.04 && seit < (h.art === 'ducken' ? 0.42 : 0.7) ? 'perfekt' : 'gut'; }
    }
    const b = this.bericht; b.arten[h.art]++; b[g]++; b.bau.push(h.art); this.serie++; b.serie = Math.max(b.serie, this.serie); if (h.beginn > 0 && h.beginn < 1.6) b.zeiten.push(h.beginn);
    const mal = 1 + Math.min(4, Math.floor(this.serie / 4)) * 0.5, plus = Math.round((g === 'perfekt' ? 150 : 100) * mal); this.punkte += plus;
    const p = this.figur.punkte, ort = V.set(this.figur.p.x, 1.1, -this.s - 0.2).clone();
    if (h.art === 'schlagen') { this.zerlege(h, g === 'perfekt' ? 1 : 0.6); if (g === 'perfekt') { this.lupe = 0.62; this.lupeT = 0.62; } }
    else { this.ton.spiel('rohrhoch', { laut: 0.32, rate: g === 'perfekt' ? 1.5 : 1.12, hall: 0.35 }); if (g === 'perfekt') { this.ton.spiel('rohrhoch', { laut: 0.3, rate: 2.24, wann: this.ton.ctx ? this.ton.ctx.currentTime + 0.07 : 0, hall: 0.35 }); this.spruehen(ort, h.farbe, 18, 2.6); } }
    this.melde('urteil', { g, art: h.art, plus, serie: this.serie, abst: h.abst }); this.melde('stand', this.stand()); this.zaehlen(h);
  }

  daneben(h) {
    h.erledigt = true; if (this.demo) return; this.figur.stoss(); this.stolper = 1; this.ruettel = 1; this.serie = 0; this.bericht.fehler++;
    this.ton.spiel('stoss', { laut: 0.85 }); this.ton.spiel('knall2', { laut: 0.35, rate: 1.2 }); h.sprengen(V.set(this.figur.p.x, 0.9, -this.s + 0.1).clone(), 0.35, { rueck: 0.5 });
    if (!h.lern && this.schutz <= 0) { this.leben--; this.schutz = 1.1; this.melde('leben', this.leben); }
    this.melde('urteil', { g: 'daneben', art: h.art, lern: h.lern }); this.melde('stand', this.stand()); if (this.leben <= 0) this.schluss(); else this.zaehlen(h);
  }
  zerlege(h, w) { const p = this.figur.punkte, i = this.figur.z.hand ? 1 : 0, ort = p ? p.haende[i].clone() : V.set(0, 1.1, 0).clone(); ort.z += -this.s - 0.35; h.sprengen(ort, w); if (!this.demo || this.ton.demoAn) this.ton.spiel('knall' + Math.floor(Math.random() * 3), { laut: 0.9 }); this.spruehen(ort, h.farbe, 26, 4.2); this.ruettel = Math.max(this.ruettel, 0.45 * w); this.blitz = 0.22; }

  zaehlen(h) { if (h.lern) return; this.gezaehlt++; if (this.gezaehlt % this.t.takt === 0) { this.ebene++; this.bpm = Math.min(this.t.max, this.bpm + this.t.plus); this.setzeStimmung(this.ebene - 1); if (this.leben < this.t.leben) { this.leben++; this.melde('leben', this.leben, true); } this.punkte += 500; this.melde('ebene', this.ebene); this.melde('stand', this.stand()); this.blitz = 0.5; [1, 1.26, 1.5, 2].forEach((r, i) => this.ton.spiel('rohrhoch', { laut: 0.34, rate: r, wann: this.ton.ctx ? this.ton.ctx.currentTime + i * 0.09 : 0, hall: 0.5 })); } }

  // ---------- Ende: aus den geschafften Teilen wird ein Möbel ----------
  schluss() {
    this.phase = 'faellt'; this.endeIn = 1.5; this.lupe = 0.9; this.lupeT = 0.9; this.ton.halt(); this.bericht.punkte = Math.round(this.punkte); this.bericht.ebene = this.ebene; this.bericht.strecke = Math.round(this.s); this.melde('schluss');
  }
  bauen() {
    for (const h of this.hs) h.weg(); this.hs = []; this.rL = []; this.phase = 'ende'; this.endeT = 0; this.setzeStimmung(0, true);
    const n = Math.min(18, this.bericht.bau.length), sp = n < 3 ? Math.max(1, n) : n < 7 ? 2 : 3, reihen = Math.ceil(n / sp); this.bauMass = { n, sp, reihen }; this.bauTeile = []; const typ = { ducken: 'K', springen: 'S', ausweichen: 'T', schlagen: 'S' };
    for (let k = 0; k < n; k++) {
      const art = this.bericht.bau[k], i = k % sp, e = Math.floor(k / sp), letzte = e === reihen - 1 && n % sp ? (sp - n % sp) * 0 : 0;
      const G = new T.Matrix4().makeTranslation((i - (sp - 1) / 2) * B + letzte, e * H, 0);
      for (const t of moebel(1, 1, () => typ[art], farbe(ARTEN[art]), { fuss: e === 0 })) {
        const ziel = new T.Matrix4().multiplyMatrices(G, t.m), p = new T.Vector3(), q = new T.Quaternion(); ziel.decompose(p, q, V); if (e) p.y += 0.0375;
        this.bauTeile.push({ t, i: this.lager.nimm(t.teil, t.f, t.hell), p, q, p0: new T.Vector3((Math.random() - 0.5) * 3.4, 0.3 + Math.random() * 2.2, (Math.random() - 0.5) * 2.4 + 0.5), q0: new T.Quaternion().setFromEuler(new T.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)), ab: 0.25 + k * 0.17 + Math.random() * 0.35, k, da: false });
      }
    }
    this.melde('ende', this.bericht);
  }

  // ---------- Zeitschritt ----------
  tick(dtE) {
    dtE = Math.min(dtE, 0.05); if (this.phase === 'pause') return this.bild(0);
    if (this.lupe > 0) { this.lupe -= dtE; const u = 1 - this.lupe / this.lupeT; this.tf = u < 0.6 ? 0.1 + 0.05 * u : 0.13 + 0.87 * sanft((u - 0.6) / 0.4); } else this.tf = 1;
    const dt = dtE * this.tf; this.zeit += dt; const p = this.sp;
    const ziel = this.phase === 'ende' || this.phase === 'probe' ? 0 : this.phase === 'faellt' ? 0.4 : this.bpm / 60 * SCHLAG * (1 - 0.55 * this.stolper);
    this.v += (ziel - this.v) * (1 - Math.exp(-dt * (this.phase === 'lauf' && this.zeit < 2 ? 1.6 : 3.5))); this.s += this.v * dt; this.stolper = Math.max(0, this.stolper - dt * 1.1); this.schutz -= dt; this.ruettel = Math.max(0, this.ruettel - dtE * 2.4);
    this.verlauf.push({ t: performance.now(), s: this.s }); if (this.verlauf.length > 90) this.verlauf.shift();
    if (this.phase === 'lauf' || this.phase === 'schau') { this.planen(); if (this.phase === 'lauf' || this.ton.demoAn) { this.ton.folgen(this.s / SCHLAG, this.v * this.tf / SCHLAG, klemm(0.12 + (this.ebene - 1) * 0.2 + this.serie * 0.03)); } this.ton.bremse(this.lupe > 0.12 ? 1 : 0); }

    // Spielerzustand
    if (this.modus === 'demo' && this.phase === 'schau') this.autopilot();
    if (this.modus === 'kamera') { const k = 1 - Math.exp(-dtE * 24); p.x += ((p.zx ?? 0) - p.x) * k; p.duck += ((p.zduck ?? 0) - p.duck) * k; p.luft += ((p.zluft ?? 0) - p.luft) * (1 - Math.exp(-dtE * 30)); if (performance.now() - (this.zuletzt || 0) > 600) this.welt = null; }
    else {
      p.x += (p.spur * SPUR - p.x) * (1 - Math.exp(-dt * 15)); const du = p.duckTaste || this.zeit < p.duckBis ? 1 : 0; p.duck += (du - p.duck) * (1 - Math.exp(-dt * 24));
      if (p.sprung >= 0) { p.sprung += dt / 0.66; p.luft = p.sprung >= 1 ? 0 : 4 * p.sprung * (1 - p.sprung); if (p.sprung >= 1) { p.sprung = -1; if (!this.demo) this.ton.spiel('klick', { laut: 0.5, rate: 0.5 }); } } else p.luft = 0;
    }

    // Hindernisse
    let naechstes = null; const kamM = this.modus === 'kamera';
    for (const h of this.hs) {
      const rest = (h.s - this.s) / Math.max(1, this.v);
      if (h.zustand === 'steht') {
        const vorher = h.art === 'ducken' && !h.tonDa && rest < 2.0; if (vorher && !this.demo) { h.tonDa = true; this.ton.spiel('schiene', { laut: 0.4, rate: 0.9 }); }
        if (h.art !== 'ducken' && !h.tonDa && rest < 1.3 && !this.demo) { h.tonDa = true; this.ton.spiel(h.art === 'schlagen' ? 'schiene' : 'schub', { laut: 0.32, rate: h.art === 'schlagen' ? 0.7 : 1.2 }); }
        h.bewegen(rest, this.zeit);
        if (!h.erledigt && (this.phase === 'lauf' || this.phase === 'schau')) {
          if (!naechstes && rest > -0.1) naechstes = h;
          if (h.scharf && rest < 0.2) this.geschafft(h);
          else if (!kamM && rest < 0.035 && rest > -0.06 && this.erfuellt(h)) h.ok = true;
          if (!h.erledigt && rest < (kamM ? -0.19 : -0.05)) h.ok ? this.geschafft(h) : this.daneben(h);
        }
      } else h.fliegen(dt);
    }
    this.hs = this.hs.filter(h => { const weg = -h.s > -this.s + 6.5 || (h.zustand === 'fliegt' && h.flug > 3.4); if (weg) h.weg(); return !weg; });
    if (this.phase === 'lauf') { const r = naechstes ? (naechstes.s - this.s) / Math.max(1, this.v) : 9; this.melde('ansage', naechstes && r < 3.1 ? { h: naechstes, rest: r } : null); }
    const sf = naechstes && naechstes.art === 'ausweichen' ? naechstes : null, sr = sf ? (sf.s - this.s) / Math.max(1, this.v) : 9;
    if (sf && sr < 2.6 && sr > -0.1) { const f = sf.frei.reduce((a, b) => Math.abs(b * SPUR - p.x) < Math.abs(a * SPUR - p.x) ? b : a); this.korridor.spur(f * SPUR, -sf.s + 7.5, 9, sf.farbe, sanft((2.6 - sr) / 0.5)); } else this.korridor.spur(0, 0, 0, null, 0);

    this.ringTick(dt); this.funkenTick(dt);
    if (this.misch < 1) { this.misch = Math.min(1, this.misch + dt / 1.6); this.korridor.stimmung(STIMMUNGEN[this.st], 1 - Math.exp(-dt * 3.4)); if (this.misch >= 1) { this.korridor.stimmung(STIMMUNGEN[this.st], 1); this.umgebung(); } }
    if (this.phase === 'faellt') { this.endeIn -= dtE; if (this.endeIn <= 0) this.bauen(); }
    if (this.phase === 'ende') this.endeTick(dtE);
    this.bild(dtE);
  }

  ringTick(dt) {
    let n = 0; const z0 = -this.s;
    for (const r of this.rL) {
      if (r.da && r.s < this.s + 0.12 && r.s > this.s - 0.25 && Math.abs(this.sp.x - r.x) < 0.42 && this.sp.luft < 0.75 && !this.demo) { r.da = false; this.bericht.ringe++; this.punkte += 10; this.kette = this.zeit - (this.kT || 0) < 0.6 ? Math.min(11, (this.kette || 0) + 1) : 0; this.kT = this.zeit; const ton = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][this.kette]; this.ton.spiel('rohrhoch', { laut: 0.26, rate: 1.2 * 2 ** (ton / 12), hall: 0.25 }); this.spruehen(V.set(r.x, 0.95, -r.s).clone(), farbe('gelb'), 6, 1.6); this.melde('stand', this.stand()); }
      if (this.demo && r.da && r.s < this.s && Math.abs(this.sp.x - r.x) < 0.42) r.da = false;
      if (r.da && r.s > this.s - 4 && r.s < this.s + 40 && n < this.rMax) { Q.setFromAxisAngle(V.set(0, 1, 0), this.zeit * 3.2 + r.s); M.compose(V.set(r.x, 0.95 + Math.sin(this.zeit * 4 + r.s) * 0.03, -r.s), Q, S1.setScalar(8.5)); this.rM.setMatrixAt(n++, M); }
    }
    this.rM.count = n; this.rM.instanceMatrix.needsUpdate = true; this.rL = this.rL.filter(r => r.s > this.s - 5); S1.setScalar(1);
  }
  funkenTick(dt) {
    this.fL = this.fL.filter(f => (f.t += dt) < f.d); this.fA.fill(0); this.fL.forEach((f, i) => { f.v.y -= 3 * dt; f.p.addScaledVector(f.v, dt); const k = 1 - f.t / f.d; this.fP.set([f.p.x, f.p.y, f.p.z], i * 3); this.fA.set([f.f.r * k + 0.25 * k, f.f.g * k + 0.25 * k, f.f.b * k + 0.25 * k, f.g * (0.4 + k)], i * 4); });
    const g = this.fM.geometry; g.attributes.position.needsUpdate = true; g.attributes.art.needsUpdate = true; g.setDrawRange(0, this.fL.length); this.fM.material.uniforms.h.value = this.b.ph;
  }

  endeTick(dt) {
    this.endeT += dt; const z = -this.s - 1.15;
    for (const x of this.bauTeile) {
      const u = klemm((this.endeT - x.ab) / 0.62), e = u <= 0 ? 0 : 1 - Math.pow(1 - u, 3) * (1 - 0.0 * u); if (u >= 1 && x.fertig) continue; if (u >= 1) x.fertig = true;
      if (u > 0.85 && !this.klang?.[x.k]) { (this.klang ||= {})[x.k] = 1; this.ton.spiel('einrasten', { laut: 0.42, rate: 0.9 + (x.k % 7) * 0.07 }); }
      V.copy(x.p0).lerp(x.p, e); V.z += z; Q.copy(x.q0).slerp(x.q, e); this.lager.setze(x.t.teil, x.i, M.compose(V, Q, S1));
    }
    if (this.endeT > 6) this.klang = null;
  }

  autopilot() {
    const p = this.sp, h = this.hs.find(x => x.zustand === 'steht' && !x.erledigt); if (!h) return; const r = (h.s - this.s) / Math.max(1, this.v);
    if (h.art === 'ducken' && r < 0.3 && !h.auto) { h.auto = 1; p.duckBis = this.zeit + 0.6; } if (h.art === 'springen' && r < 0.33 && !h.auto) { h.auto = 1; p.sprung = 0; }
    if (h.art === 'ausweichen' && r < 0.9) p.spur = h.frei.reduce((a, b) => Math.abs(b - p.spur) < Math.abs(a - p.spur) ? b : a); else if (r > 1.2) { const ri = this.rL.find(q => q.s > this.s + 1.5); if (ri && ri.s < h.s) p.spur = Math.round(ri.x / SPUR); }
    if (h.art === 'schlagen' && r < 0.15 && !h.auto) { h.auto = 1; this.figur.schlag(); h.scharf = true; }
  }

  // ---------- Bild ----------
  bild(dt) {
    const p = this.sp, f = this.figur, z = -this.s, w = this.b.werte, ende = this.phase === 'ende', auge = this.ansicht === 'augen' && (this.phase === 'lauf' || this.phase === 'pause') && !this.demo;
    if (dt) f.bewegen(dt * (ende ? 1 : Math.max(this.tf, this.modus === 'kamera' ? 0.8 : this.tf)), { x: p.x, duck: p.duck, luft: p.luft, tempo: this.v, stehen: ende || this.phase === 'faellt' || this.phase === 'probe', welt: ende ? null : this.welt, jubel: ende && this.endeT > 1.6 });
    f.gruppe.position.set(0, 0, z); f.gruppe.rotation.y = 0; f.kopf.visible = f.rumpf.visible = f.hals.visible = f.quer.visible = !auge;
    const k = this.kam, breit = this.seiten < 1; let F = this.fov;
    if (ende) {
      const m = this.bauMass, hh = m.reihen * H, bb = m.sp * B, t = sanft(this.endeT / 2.2), dreh = Math.sin(this.endeT * 0.28) * 0.32 + 0.25, d = Math.max(hh * 1.75, (bb + (breit ? 0.5 : 0)) * (breit ? 2.55 : 1.35), breit ? 3.4 : 1.9) + 1.35, mx = breit ? 0.12 : 0.18, my = hh / 2 + (breit ? 0.2 : 0.05);
      f.gruppe.position.set(breit ? 0.78 : 1.02, 0, z - (bb > 2 ? 0.42 : 0.9)); f.gruppe.rotation.y = Math.PI + 0.3; f.p.x = 0; this.sp.x = 0; this.sp.duck = 0; this.sp.luft = 0; this.welt = null;
      V.set(Math.sin(dreh) * d + mx, 1.35 + 0.35 * (1 - t), z - 1.2 + Math.cos(dreh) * d); k.position.x = klemm(V.x, -1.2, 1.2); k.position.y = V.y; k.position.z = V.z; k.lookAt(mx, my, z - 1.2); F = 50;
    } else if (auge) { const kp = f.punkte.kopf; k.position.set(kp.x * 0.98, kp.y - 0.02, z + kp.z * 0.5 - 0.04); k.lookAt(p.x * 0.75, 1.15 - p.duck * 0.25, z - 6); k.rotateZ(-(p.spur * SPUR - p.x) * 0.06); F = Math.max(F, 70); }
    else {
      const a = breit ? 4.15 : 3.35, zy = (breit ? 2.35 : 2.02) - p.duck * 0.22 + p.luft * 0.16; this.kx = (this.kx ?? 0) + (p.x * 0.6 - (this.kx ?? 0)) * (1 - Math.exp(-dt * 7)); this.ky = (this.ky ?? zy) + (zy - (this.ky ?? zy)) * (1 - Math.exp(-dt * 8));
      k.position.set(this.kx, this.ky, z + a - (this.lupe > 0 ? Math.sin(klemm(1 - this.lupe / this.lupeT) * Math.PI) * 0.75 : 0)); if (this.lupe > 0) k.position.x += Math.sin(klemm(1 - this.lupe / this.lupeT) * Math.PI) * 0.7; k.lookAt(this.kx * 0.72, 1.0, z - 5.2);
    }
    if (this.ruettel > 0) { const r = this.ruettel ** 2 * 0.055, q = this.zeit * 61; k.position.x += Math.sin(q) * r; k.position.y += Math.sin(q * 1.37) * r; k.rotateZ(Math.sin(q * 0.9) * r * 0.35); }
    F += klemm((this.v - 6) / 4) * 5; k.fov += (F - k.fov) * (ende ? 1 : 0.12);
    const vs = this.vz ||= { x: 0, y: 0 }, vt = this.versatz || vs; vs.x += (vt.x - vs.x) * 0.14; vs.y += (vt.y - vs.y) * 0.14;
    if (Math.abs(vs.x) + Math.abs(vs.y) > 0.002) k.setViewOffset(1000 * this.seiten, 1000, -vs.x * 1000 * this.seiten, vs.y * 1000, 1000 * this.seiten, 1000); else if (k.view?.enabled) k.clearViewOffset(); k.aspect = this.seiten; k.updateProjectionMatrix();
    this.licht.position.set(0.8, 3.4, z + 3.4); this.licht.target.position.set(0, 0.8, z - 2); this.korridor.setze(k.position.z, dt);
    w.tempo = auge ? 0.3 : klemm((this.v - 3) / 6) * (this.tf < 0.5 ? 0.15 : 1); w.zeit += ((this.lupe > 0.1 ? 1 : 0) - w.zeit) * 0.25; this.blitz = Math.max(0, (this.blitz || 0) - dt * 1.7); w.blitz = this.blitz * 0.5; w.treffer += ((this.ruettel > 0.5 ? 1 : 0) - w.treffer) * 0.3; w.belichtung = 1;
    this.b.zeichnen(this.szene, k, dt);
  }
}
