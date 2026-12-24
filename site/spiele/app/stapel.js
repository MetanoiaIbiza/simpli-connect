// Spiel 2: Simpli 4D. Module im Raum stapeln (x, y, z) und die Zeit steuern (t): bremsen und zurückspulen.
// Alles auf dem Bild hängt nur vom Zustand und von der Spielzeit ab. Darum läuft beim Zurückspulen wirklich alles rückwärts.
import * as T from '../lib/three.js';
import { STIMMUNGEN, SEG, Korridor } from './korridor.js';
import { wuerfel, farbe, geometrien, R, H } from './teile.js';

const Z = H, klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sanft = t => { t = klemm(t); return t * t * (3 - 2 * t); };
const FORMEN = [
  { z: [[0, 0, 0], [1, 0, 0]], f: 'gelb', t: 'T' }, { z: [[-1, 0, 0], [0, 0, 0], [1, 0, 0]], f: 'weiss', t: 'S' }, { z: [[0, 0, 0], [1, 0, 0], [0, 0, 1]], f: 'blau', t: 'K' },
  { z: [[0, 0, 0], [1, 0, 0], [0, 0, 1], [1, 0, 1]], f: 'rot', t: 'S' }, { z: [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1]], f: 'orange', t: 'T' }, { z: [[-1, 0, 0], [0, 0, 0], [1, 0, 0], [0, 0, 1]], f: 'gruen', t: 'K' }, { z: [[-1, 0, 0], [0, 0, 0], [0, 0, 1], [1, 0, 1]], f: 'schwarzgrau', t: 'S' },
];
const TASCHE = { klein: [0, 0, 1, 1, 2, 2, 2, 3, 3, 4, 5], gross: [0, 0, 1, 2, 2, 3, 3, 4, 5, 6] };
const mul = (a, b) => a.map((_, i) => { const r = Math.floor(i / 3), c = i % 3; return a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]; });
const mal = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const EINS = [1, 0, 0, 0, 1, 0, 0, 0, 1], DY = [0, 0, 1, 0, 1, 0, -1, 0, 0], DX = [1, 0, 0, 0, 0, -1, 0, 1, 0], DZ = [0, -1, 0, 1, 0, 0, 0, 0, 1];
const um = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S1 = new T.Vector3(1, 1, 1), C = new T.Color(), NULL = new T.Matrix4().makeScale(0, 0, 0);
const wurf = (a, b) => { const x = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return x - Math.floor(x); };

export class Stapel {
  constructor(buehne, regal, ton, melde = () => {}) {
    Object.assign(this, { b: buehne, regal, ton, melde, szene: new T.Scene(), kam: new T.PerspectiveCamera(42, 1, 0.1, 40), farben: FORMEN.map(f => farbe(f.f)), azi: 0, aziZ: 0, versatz: { x: 0, y: 0 }, vz: { x: 0, y: 0 } });
    this.halle(); this.netze(); this.beiGroesse(buehne.breite, buehne.hoehe); this.start({ feld: 'klein', demo: true });
  }

  // ---------- Kulisse: eine Halle, ringsum das endlose Regal ----------
  halle() {
    const st = { ...STIMMUNGEN[1], stark: 1.35, dicht: 0.05, nebel: '#0d1524', platte: [0.2, 0.21, 0.24] }, k = this.korridor = new Korridor(this.b, this.regal, { sicht: 12 });
    k.stimmung(st, 1); this.szene.add(k.gruppe); for (const m of [k.bodenM, k.deckeM, k.endeM]) k.gruppe.remove(m); this.szene.fog = k.nebel;
    this.waende(0);
    this.licht = new T.DirectionalLight(0xfff4e4, 2.5); this.szene.add(this.licht, this.licht.target); this.licht.target.position.set(0, 1, 0); this.szene.add(new T.HemisphereLight(0xdfe9ff, 0x3a3028, 0.95));
    this.szene.environment = this.b.umgebung(k.kulisse());
    const sp = this.b.spiegel, u = this.bu = { uSp: { value: sp ? sp.rt.texture : null }, uM: { value: sp ? sp.matrix : new T.Matrix4() }, uMit: { value: sp ? 1 : 0 }, uN: { value: k.nebel.color }, uL: { value: new T.Color(1, 0.86, 0.68) }, uW: { value: 0.6 } };
    this.boden = new T.Mesh(new T.PlaneGeometry(12.2, 12.2).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 w; varying vec4 s; uniform mat4 uM; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; s=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; varying vec4 s; uniform sampler2D uSp; uniform float uMit,uW; uniform vec3 uN,uL; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        void main(){ vec3 v=normalize(cameraPosition-w); float fr=.06+.94*pow(1.-clamp(v.y,0.,1.),4.); float r=length(w.xz); vec3 c=vec3(.014,.017,.026)+uL*.05*exp(-r*r*.32); vec2 g=abs(fract(w.xz/1.5+.5)-.5)*1.5; c*=1.-.45*smoothstep(.007,.0,min(g.x,g.y));
          if(uMit>.5){ vec2 q=s.xy/s.w; vec3 m=vec3(0.); float j=h(gl_FragCoord.xy)*6.28; for(int i=0;i<4;i++){ float a=j+float(i)*1.5708; m+=min(textureLod(uSp,q+vec2(cos(a),sin(a))*.0035,1.6).rgb,vec3(1.6)); } c+=m*.25*mix(.34,1.,fr); }
          float k=max(abs(w.x),abs(w.z)); float kante=smoothstep(.018,.0,abs(k-uW)); c+=vec3(.95,.76,.05)*kante*.9; c*=mix(.4,1.,smoothstep(6.,5.6,k)); gl_FragColor=vec4(mix(c,uN,smoothstep(5.,11.,r)*.5),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); this.szene.add(this.boden);
  }
  // Nur die Wände zeigen, die die Kamera gerade sieht
  waende(maske) {
    if (this.maske === maske) return; this.maske = maske; const n = [0, 0, 0], RAUM = 6;
    for (let w = 0; w < 4; w++) { if (!(maske >> w & 1)) continue; for (let i = 0; i < 4; i++) for (let e = 0; e < 2; e++) { const v = (w * 4 + i * 2 + e + (i >> 1)) % 3; M.makeRotationY(w * Math.PI / 2); V.set(-RAUM + i * SEG, 0, -RAUM).applyMatrix4(M); M.setPosition(V.x, e * 2.73, V.z); for (const t of this.korridor.sorten[v].teile) t.setMatrixAt(n[v], M); n[v]++; } }
    this.korridor.sorten.forEach((s, v) => s.teile.forEach(t => { t.count = n[v]; t.instanceMatrix.needsUpdate = true; }));
  }
  spiegelDaten() { return { boden: this.boden, verstecken: [this.boden] }; }

  netze() {
    const G = geometrien(), max = 230; this.w = {}; this.lack = new T.MeshStandardMaterial({ roughness: 0.36, envMapIntensity: 0.6, vertexColors: true }); this.chrom = new T.MeshStandardMaterial({ color: '#dfe4eb', metalness: 1, roughness: 0.16, envMapIntensity: 1.3 });
    const inst = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.setColorAt(0, C.set(1, 1, 1)); this.szene.add(x); return x; };
    for (const t of 'TKS') { const g = wuerfel(t, G); this.w[t] = [inst(g.lack, this.lack, max), inst(g.chrom, this.chrom, max)]; }
    // Schatten der Zukunft: wo das Modul landet, und der Lichtschacht dorthin
    this.geist = inst(new T.BoxGeometry(Z * 0.97, Z * 0.97, Z * 0.97), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 p; varying vec3 f; void main(){ p=position/.19; f=instanceColor; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; varying vec3 f; uniform float t; void main(){ vec3 a=abs(p); float m=max(a.x,max(a.y,a.z)); float k=a.x+a.y+a.z-m-min(a.x,min(a.y,a.z)); float r=smoothstep(.86,.97,k); gl_FragColor=vec4((f+.12)*(r*1.25+.1+.04*sin(t*5.)),1.); }' }), 8);
    this.strahl = inst(new T.BoxGeometry(Z * 0.9, 1, Z * 0.9).translate(0, 0.5, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float y; varying vec3 f; varying float n; void main(){ y=position.y; f=instanceColor; n=abs(normal.y); gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; varying vec3 f; varying float n; void main(){ gl_FragColor=vec4(f*(1.-n)*(.035+.1*pow(y,2.)),1.); }' }), 8);
    // Schacht: Holme und Ebenenrahmen, je voller die Ebene, desto heller
    const st = new T.CylinderGeometry(1, 1, 1, 10, 1); this.holme = inst(st, this.chrom, 90); this.kappen = inst(this.regal.verbinder, this.chrom, 90); this.rahmen = inst(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ toneMapped: true }), 60);
    // Einzelteile für das Zerlegen einer vollen Ebene
    this.tl = { platte: inst(G.klein, this.lack, 330), rohr: inst(new T.CylinderGeometry(R, R, H * 0.95, 7, 1), this.chrom, 360), griff: inst(G.griffY, this.chrom, 90) };
  }

  beiGroesse(w, h) { this.seiten = w / h; this.kam.aspect = this.seiten; this.kam.updateProjectionMatrix(); }

  // ---------- Runde ----------
  start({ feld = 'klein', tempo = 'normal', demo = false } = {}) {
    this.n = feld === 'gross' ? 4 : 3; this.h = 9; this.feld = feld; this.demo = demo; this.tempoName = tempo; this.saat = Math.floor(Math.random() * 1e6); this.reihe = [];
    this.z = { zt: 0, brett: Object.freeze(new Array(this.n * this.n * (this.h + 3)).fill(0)), stein: null, fall: 0, ruhe: 0, warte: 0.5, raeum: [], nr: 0, punkte: 0, ebenen: 0, combo: 0 };
    this.energie = 1; this.gesch = []; this.vor = null; this.phase = 'lauf'; this.lupe = false; this.spult = false; this.tf = 1; this.rettung = true; this.echt = 0; this.blitz = 0; this.sicht = { p: new T.Vector3(), q: new T.Quaternion(), nr: -1 }; this.ziel = null; this.schachtBauen(); this.bu.uW.value = this.n * Z / 2; this.ton.halt(); this.stand();
  }
  stand() { if (!this.demo) this.melde('stand', { punkte: this.z.punkte, ebenen: this.z.ebenen, energie: this.energie }); }
  stufe() { return Math.floor(this.z.ebenen / 4); }
  takt() { const g = { gemuetlich: 1.5, normal: 1.12, schnell: 0.78 }[this.tempoName] || 1.12; return Math.max(0.16, g * 0.87 ** this.stufe()); }

  form(nr) { while (this.reihe.length <= nr) { const t = [...TASCHE[this.feld]]; for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(wurf(this.saat + this.reihe.length, i) * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; } this.reihe.push(...t); } return this.reihe[nr]; }
  ix(x, y, z) { return (y * this.n + z) * this.n + x; }
  zellen(s, r = s.r, dx = 0, dy = 0, dz = 0) { return FORMEN[s.form].z.map(c => { const v = mal(r, c); return [s.x + v[0] + dx, s.y + v[1] + dy, s.z + v[2] + dz]; }); }
  frei(zs, b = this.z.brett) { return zs.every(([x, y, z]) => x >= 0 && z >= 0 && x < this.n && z < this.n && y >= 0 && (y >= this.h + 3 || !b[this.ix(x, y, z)])); }

  neuerStein() {
    const z = this.z, form = this.form(z.nr), m = Math.floor((this.n - 1) / 2), s = { form, r: EINS, x: m, y: this.h, z: m, nr: z.nr }; z.nr++; z.fall = 0; z.ruhe = 0;
    if (!this.frei(this.zellen(s, s.r, 0, -1, 0)) && !this.frei(this.zellen(s))) { return this.voll(); }
    z.stein = s; if (this.demo) this.denken(s);
  }
  voll() { if (this.demo) { this.start({ feld: this.feld, demo: true }); return; } this.phase = 'voll'; this.ton.spiel('stoss', { laut: 0.8 }); this.ton.halt(); this.melde('voll', { ...this.z, rettung: this.rettung }); }
  retten(sek = 9) { this.rettung = false; this.phase = 'lauf'; this.gratis = sek; this.energie = Math.max(this.energie, 0.35); }

  // ---------- Bewegungen des Moduls ----------
  achsen() { const a = Math.round(this.aziZ / (Math.PI / 2)), c = [[1, 0], [0, -1], [-1, 0], [0, 1]][((a % 4) + 4) % 4]; return { rechts: c, tief: [c[1], -c[0]] }; }
  schieben(dx, dz) { const s = this.z.stein; if (!s || this.phase !== 'lauf' || this.spult) return false; if (!this.frei(this.zellen(s, s.r, dx, 0, dz))) return false; this.z.stein = { ...s, x: s.x + dx, z: s.z + dz }; this.z.ruhe *= 0.5; if (!this.demo) this.ton.spiel('klick', { laut: 0.4, rate: 0.7 }); return true; }
  drehen(m) {
    const s = this.z.stein; if (!s || this.phase !== 'lauf' || this.spult) return false; const r = mul(m, s.r);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1], [0, 2, 0]]) if (this.frei(this.zellen(s, r, dx, dy, dz))) { this.z.stein = { ...s, r, x: s.x + dx, y: s.y + dy, z: s.z + dz }; this.z.ruhe *= 0.5; if (!this.demo) this.ton.spiel('klick', { laut: 0.5, rate: 0.9 }); return true; }
    return false;
  }
  befehl(was) {
    if (this.phase !== 'lauf') return; const a = this.achsen();
    if (was === 'links') this.schieben(-a.rechts[0], -a.rechts[1]); if (was === 'rechts') this.schieben(...a.rechts); if (was === 'weg') this.schieben(...a.tief); if (was === 'her') this.schieben(-a.tief[0], -a.tief[1]);
    if (was === 'drehen') this.drehen(DY); if (was === 'kippen') this.drehen(a.rechts[0] ? (a.rechts[0] > 0 ? DX : um(DX)) : (a.rechts[1] > 0 ? DZ : um(DZ))); if (was === 'rollen') this.drehen(a.rechts[0] ? DZ : DX);
    if (was === 'fallen') this.fallen(); if (was === 'sicht+') { this.aziZ += Math.PI / 2; this.ton.spiel('wusch', { laut: 0.22, rate: 1.2 }); } if (was === 'sicht-') { this.aziZ -= Math.PI / 2; this.ton.spiel('wusch', { laut: 0.22, rate: 1.2 }); }
  }
  landung(s = this.z.stein) { let d = 0; while (this.frei(this.zellen(s, s.r, 0, d - 1, 0))) d--; return s.y + d; }
  fallen() { const s = this.z.stein; if (!s || this.spult) return; const y = this.landung(s); this.z.punkte += (s.y - y) * 2; this.z.stein = { ...s, y, wurf: s.y - y }; this.z.fall = 1; this.ton.spiel('wusch', { laut: 0.35, rate: 1.5 }); this.ruettel = 0.35; this.einrasten(); }

  einrasten() {
    const z = this.z, s = z.stein, f = FORMEN[s.form], b = z.brett.slice(), zs = this.zellen(s); let ueber = false;
    for (const [x, y, q] of zs) { if (y >= this.h) ueber = true; b[this.ix(x, y, q)] = { f: s.form, t: f.t, r: s.r }; }
    z.punkte += zs.length * 10; this.landete = z.zt; this.landeten = zs; z.stein = null;
    const n2 = this.n * this.n, volle = []; for (let y = 0; y < this.h; y++) { let v = 0; for (let i = 0; i < n2; i++) if (b[y * n2 + i]) v++; if (v === n2) volle.push(y); }
    if (volle.length) {
      const nach = []; for (let y = 0; y < this.h + 3; y++) if (!volle.includes(y)) nach.push(...b.slice(y * n2, (y + 1) * n2)); while (nach.length < b.length) nach.push(0);
      const a = this.achsen(), k = volle.length; z.combo++; z.raeum = [...z.raeum.filter(r => z.zt - r.t0 < 30), { t0: z.zt, volle, vor: Object.freeze(b), dir: [-a.tief[0], -a.tief[1]], nr: z.nr }]; z.brett = Object.freeze(nach); z.warte = 0.85; z.ebenen += k; const plus = 250 * k * k * (1 + this.stufe()) * (this.n === 4 ? 2 : 1); z.punkte += plus; this.energie = klemm(this.energie + 0.34 * k);
      if (!this.demo) { this.ton.spiel('schiene', { laut: 0.8 }); this.ton.spiel('knall' + (z.nr % 3), { laut: 0.6, rate: 1.15, wann: (this.ton.ctx?.currentTime || 0) + 0.46 }); [1, 1.26, 1.5, 2].slice(0, 2 + k).forEach((r, i) => this.ton.spiel('rohrhoch', { laut: 0.36, rate: r, wann: (this.ton.ctx?.currentTime || 0) + i * 0.09, hall: 0.5 })); this.melde('ebene', { k, plus }); }
    } else { z.brett = Object.freeze(b); z.warte = 0.14; z.combo = 0; if (!this.demo) this.ton.spiel('einrasten', { laut: 0.6, rate: 0.9 + (s.nr % 5) * 0.06 }); }
    this.stand(); if (ueber && !volle.length) { z.warte = 9; this.voll(); }
  }

  // ---------- Zeitschritt ----------
  tick(dtE) {
    dtE = Math.min(dtE, 0.05); this.echt += dtE; const z = this.z, laeuft = this.phase === 'lauf';
    if (laeuft) {
      const rueck = this.gratis > 0 || (this.spult && this.energie > 0 && this.gesch.length > 2), lupe = !rueck && this.lupe && this.energie > 0;
      if (rueck) {
        if (this.gratis > 0) this.gratis -= dtE * 3.2; else this.energie = Math.max(0, this.energie - dtE * 0.2);
        const bis = this.z.zt - dtE * 3.2; let g = null; while (this.gesch.length > 1 && this.gesch[this.gesch.length - 1].zt > bis) g = this.gesch.pop(); g = this.gesch[this.gesch.length - 1]; if (g) this.z = { ...g }; if (this.gesch.length < 3) this.gratis = 0;
        if (!(this.spulTon > this.echt)) { this.spulTon = this.echt + 0.92; this.ton.spiel('spulen', { laut: 0.35 }); } this.stand(); this.rueckAn = true;
      } else {
        if (this.rueckAn) { this.rueckAn = false; this.ton.halt(); this.ton.spiel('einrasten', { laut: 0.5, rate: 0.7 }); }
        if (lupe) { this.energie = Math.max(0, this.energie - dtE * 0.13); this.stand(); } this.tf += ((lupe ? 0.22 : 1) - this.tf) * (1 - Math.exp(-dtE * 12)); this.ablauf(dtE * this.tf);
        this.gesch.push({ ...this.z }); if (this.gesch.length > 3600) this.gesch.splice(0, 600);
        if (!this.demo) { const bpm = 92 + this.stufe() * 6; this.weg = (this.weg || 0) + dtE * this.tf * bpm / 60; this.ton.folgen(this.weg, bpm / 60 * this.tf, klemm(0.15 + this.stufe() * 0.13 + this.z.ebenen * 0.02)); }
      }
      this.ton.bremse(lupe ? 1 : 0); this.jetztRueck = rueck; this.jetztLupe = lupe;
    } else { this.jetztRueck = this.jetztLupe = false; }
    this.bild(dtE);
  }

  ablauf(dt) {
    const z = this.z; z.zt += dt;
    if (!z.stein) { z.warte -= dt; if (z.warte <= 0) this.neuerStein(); return; }
    if (this.demo) this.demoZug(dt); if (this.ziel && !this.demo) this.koerperZug(dt);
    if (!z.stein) return; const s = z.stein; z.fall += dt / (this.demo ? 0.62 : this.takt());
    if (z.fall >= 1) { if (this.frei(this.zellen(s, s.r, 0, -1, 0))) { z.stein = { ...s, y: s.y - 1 }; z.fall -= 1; z.ruhe = 0; } else { z.fall = 1; z.ruhe += dt; if (z.ruhe > 0.38) this.einrasten(); } }
  }

  // ---------- Vorführung: sucht einen guten Platz ----------
  denken(s) {
    let best = null; const seen = new Set(), rs = [EINS]; for (let i = 0; i < rs.length; i++) for (const m of [DY, DX]) { const r = mul(m, rs[i]), k = r.join(); if (!seen.has(k)) { seen.add(k); rs.push(r); } }
    const n = this.n, n2 = n * n; for (const r of rs) for (let x = 0; x < n; x++) for (let q = 0; q < n; q++) {
      const t = { ...s, r, x, z: q }; if (!this.frei(this.zellen(t))) continue; const y = this.landung(t), zs = this.zellen({ ...t, y }), b = this.z.brett.slice(); for (const [a, c, d] of zs) b[this.ix(a, c, d)] = 1;
      let loch = 0, hoch = 0, voll = 0; for (let i = 0; i < n2; i++) { let da = false; for (let c = this.h + 2; c >= 0; c--) { if (b[c * n2 + i]) { if (!da) { hoch += c * c; da = true; } } else if (da) loch++; } } for (let c = 0; c < this.h; c++) { let v = 0; for (let i = 0; i < n2; i++) if (b[c * n2 + i]) v++; if (v === n2) voll++; }
      const w = loch * 9 + hoch * 0.6 - voll * 22 + Math.max(...zs.map(c => c[1])) * 0.8; if (!best || w < best.w) best = { w, r, x, z: q };
    } this.plan = best; this.denkT = 0.35;
  }
  demoZug(dt) { const s = this.z.stein, p = this.plan; if (!p || (this.denkT -= dt) > 0) return; this.denkT = 0.2; if (s.r.join() !== p.r.join()) { for (const m of [DY, DX, DZ]) if (mul(m, s.r).join() === p.r.join()) return void this.drehen(m); if (!this.drehen(Math.random() < 0.5 ? DX : DY)) this.z.stein = { ...s, r: p.r }; return; } if (s.x !== p.x && this.schieben(Math.sign(p.x - s.x), 0)) return; if (s.z !== p.z && this.schieben(0, Math.sign(p.z - s.z))) return; if (this.z.zt % 3 < 1.4) return; }

  // ---------- Steuerung mit den Händen ----------
  haende(e) {
    if (e.art !== 'pose' || this.demo) return; const p = e.punkte, z = e.zustand, t = e.t; if (!p || !z.da || !this.korpus) { this.ziel = null; this.spult = false; return; }
    const s = this.korpus.bewegung.ruhe?.s || 0.25, sx = (p[11][0] + p[12][0]) / 2, sy = (p[11][1] + p[12][1]) / 2, l = [(sx - p[15][0]) * e.seiten / s, (p[15][1] - sy) / s], r = [(sx - p[16][0]) * e.seiten / s, (p[16][1] - sy) / s], kopf = p[0][1] - 0.02, kl = p[15][1] < kopf, kr = p[16][1] < kopf;
    // Beide Arme über dem Kopf: zurückspulen. Ein Arm, kurz gehalten: drehen (rechts) oder kippen (links).
    this.spult = kl && kr; if (kl || kr) { this.armRuhe = t + 260; if (kl && kr) { this.armFertig = true; return; } this.armSeit ??= t; if (!this.armFertig && t - this.armSeit > 110 && (kl ? r[1] : l[1]) > 0) { this.armFertig = true; this.befehl(kl ? 'kippen' : 'drehen'); } return; }
    this.armSeit = null; if (z.geduckt && !this.hock) { this.hock = true; this.befehl('fallen'); } else if (!z.geduckt) this.hock = false; if (z.geduckt || t < (this.armRuhe || 0)) return; this.armFertig = false;
    // Gehobene Hände führen das Modul: seitlich nach links und rechts, hoch schiebt weg, tief holt her. Hände unten: nichts bewegt sich.
    const al = l[1] < 0.8, ar = r[1] < 0.8; if (!al && !ar) { this.ziel = null; return; }
    if (Math.min(l[1], r[1]) < -0.2) return;                  // Hand auf dem Weg nach oben
    const m = this.n - 1, mx = (al && ar ? (l[0] + r[0]) / 2 : ar ? r[0] - 0.33 : l[0] + 0.33) + z.seite * 0.9, my = al && ar ? (l[1] + r[1]) / 2 : ar ? r[1] : l[1], raste = (w, alt) => alt === undefined || Math.abs(w - alt) > 0.64 ? klemm(Math.round(w), 0, m) : alt;
    this.ziel = { u: raste((mx / 1.15 + 0.5) * m, this.ziel?.u), v: raste((0.62 - my) / 0.55 * m, this.ziel?.v) };
  }
  koerperZug(dt) { this.kzT = (this.kzT || 0) - dt; if (this.kzT > 0) return; const s = this.z.stein, a = this.achsen(), n = this.n, m = (n - 1) / 2, dx = s.x - m, dz = s.z - m, u = Math.round(dx * a.rechts[0] + dz * a.rechts[1] + m), v = Math.round(dx * a.tief[0] + dz * a.tief[1] + m); this.kzT = 0.1; if (u < this.ziel.u) this.befehl('rechts'); else if (u > this.ziel.u) this.befehl('links'); else if (v < this.ziel.v) this.befehl('weg'); else if (v > this.ziel.v) this.befehl('her'); }

  // ---------- Bild ----------
  ort(x, y, z) { const m = (this.n - 1) / 2; return V.set((x - m) * Z, (y + 0.5) * Z + 0.03, (z - m) * Z); }
  schachtBauen() {
    const w = this.n * Z / 2, st = this.holme; let i = 0, k = 0; const hoch = this.h * Z; for (const a of [-1, 1]) for (const b of [-1, 1]) { M.compose(V.set(a * (w + 0.02), hoch / 2 + 0.02, b * (w + 0.02)), Q.identity(), S1.set(0.0125, hoch, 0.0125)); st.setMatrixAt(i++, M); for (let e = 0; e <= this.h; e += 3) { M.compose(V.set(a * (w + 0.02), e * Z + 0.03, b * (w + 0.02)), Q.setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2), S1.setScalar(1.9)); this.kappen.setMatrixAt(k++, M); } }
    for (const a of [-1, 1]) { M.compose(V.set(a * (w + 0.02), hoch + 0.02, 0), Q.setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2), S1.set(0.0125, 2 * w + 0.04, 0.0125)); st.setMatrixAt(i++, M); M.compose(V.set(0, hoch + 0.02, a * (w + 0.02)), Q.setFromAxisAngle(new T.Vector3(0, 0, 1), Math.PI / 2), S1.set(0.0125, 2 * w + 0.04, 0.0125)); st.setMatrixAt(i++, M); }
    st.count = i; this.kappen.count = k; st.instanceMatrix.needsUpdate = this.kappen.instanceMatrix.needsUpdate = true; S1.set(1, 1, 1);
  }

  bild(dt) {
    const z = this.z, zahl = { T: 0, K: 0, S: 0 }, setze = (t, m, f, hell = 1) => { const [a, b] = this.w[t], i = zahl[t]++; if (i >= 230) return; a.setMatrixAt(i, m); a.setColorAt(i, C.copy(this.farben[f]).multiplyScalar(hell)); b.setMatrixAt(i, m); };
    const rq = r => Q.setFromRotationMatrix(M.set(r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, 0, 0, 0, 1)).clone(), rot = this.rq ||= new Map(), rqm = r => { const k = r.join(); if (!rot.has(k)) rot.set(k, rq(r)); return rot.get(k); };
    const n = this.n, n2 = n * n, letzte = z.raeum[z.raeum.length - 1], ta = letzte ? z.zt - letzte.t0 : 99; let pl = 0, ro = 0, gr = 0;
    // Kamera
    this.azi += (this.aziZ - this.azi) * (1 - Math.exp(-dt * 8)); const a = this.azi + 0.45 + (this.demo ? Math.sin(this.echt * 0.16) * 0.5 : Math.sin(this.echt * 0.3) * 0.025) + (this.jetztLupe ? Math.sin(this.echt * 0.8) * 0.12 : 0), k = this.kam; this.ruettel = Math.max(0, (this.ruettel || 0) - dt * 2.4); const rad = this.seiten < 1 ? 5.9 : 5.0 + (n - 3) * 0.3, hy = this.seiten < 1 ? 5.9 : 5.05, zieh = ta < 2.6 ? sanft(ta / 0.4) * (1 - sanft((ta - 1.5) / 1.1)) * Math.max(0, 1 - Math.min(...letzte.volle) / 5) : 0, zy = this.seiten < 1 ? 1.35 - zieh * 0.15 : 1.66 + (n - 3) * 0.1 - zieh * 0.62;
    k.position.set(Math.sin(a) * rad, hy - this.ruettel * 0.05 * Math.sin(this.echt * 70), Math.cos(a) * rad); const gr0 = 5.7; if (Math.max(Math.abs(k.position.x), Math.abs(k.position.z)) > gr0) { const q = gr0 / Math.max(Math.abs(k.position.x), Math.abs(k.position.z)); k.position.x *= q; k.position.z *= q; } k.lookAt(0, zy, 0); k.fov = this.seiten < 1 ? Math.min(74, 2 * Math.atan(Math.tan(0.235 + (n - 3) * 0.05) / this.seiten) * 180 / Math.PI) : 43 + (n - 3) * 4;
    const vs = this.vz, vt = this.versatz; vs.x += (vt.x - vs.x) * 0.14; vs.y += (vt.y - vs.y) * 0.14; if (Math.abs(vs.x) + Math.abs(vs.y) > 0.002) k.setViewOffset(1000 * this.seiten, 1000, -vs.x * 1000 * this.seiten, vs.y * 1000, 1000 * this.seiten, 1000); else if (k.view?.enabled) k.clearViewOffset(); k.aspect = this.seiten; k.updateProjectionMatrix();
    { let m = 0; const cx = k.position.x, cz = k.position.z; if (cz > -1.2) m |= 1; if (cx > -1.2) m |= 2; if (cz < 1.2) m |= 4; if (cx < 1.2) m |= 8; this.waende(m); }
    const zeichneBrett = (b, off) => { for (let y = 0; y < this.h + 3; y++) for (let q = 0; q < n; q++) for (let x = 0; x < n; x++) { const c = b[(y * n + q) * n + x]; if (!c) continue; const p = this.ort(x, y, q).clone(), o = off?.(x, y, q); if (o === null) continue; if (o) p.add(o); const neu = this.landete !== undefined && z.zt - this.landete < 0.3 && z.zt >= this.landete && this.landeten.some(l => l[0] === x && l[1] === y && l[2] === q) ? 1 + 1.4 * (1 - (z.zt - this.landete) / 0.3) : 1; setze(c.t, M.compose(p, rqm(c.r), S1), c.f, neu); } };
    if (ta < 0.75) { const e = letzte, raus = sanft(ta / 0.45), fall = ta < 0.36 ? 0 : 1 - Math.pow(1 - klemm((ta - 0.36) / 0.3), 3); zeichneBrett(e.vor, (x, y) => { if (e.volle.includes(y)) return ta < 0.45 ? new T.Vector3(e.dir[0] * raus * n * Z * 1.35, 0, e.dir[1] * raus * n * Z * 1.35) : null; const u = e.volle.filter(q => q < y).length; return u ? new T.Vector3(0, -u * fall * Z, 0) : 0; }); } else zeichneBrett(z.brett);
    // Die herausgezogene Ebene zerlegt sich. Reine Funktion der Zeit, darum auch rückwärts richtig.
    for (const e of z.raeum) { const t = z.zt - e.t0 - 0.45; if (t < 0 || t > 2.6) continue; const ex = e.dir[0] * n * Z * 1.35, ez = e.dir[1] * n * Z * 1.35; e.volle.forEach(y => { for (let q = 0; q < n; q++) for (let x = 0; x < n; x++) { const c = e.vor[(y * n + q) * n + x], p0 = this.ort(x, y, q).clone(), id = y * 31 + q * 7 + x; p0.x += ex; p0.z += ez; for (let k = 0; k < 13; k++) { const a = wurf(id, k), b = wurf(k + 3, id), d = wurf(id + k, 5), fl = k < 6, dirv = fl ? [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][k] : [a - 0.5, b - 0.4, d - 0.5], w0 = 1.1 + 2.2 * a, g = 5.2; const px = p0.x + dirv[0] * 0.19 * (fl ? 1 : 0.7) + (dirv[0] * w0 + e.dir[0] * (0.8 + 1.9 * b) + (x - (n - 1) / 2) * 0.35) * t, pz = p0.z + dirv[2] * 0.19 + (dirv[2] * w0 + e.dir[1] * (0.8 + 1.9 * b) + (q - (n - 1) / 2) * 0.35) * t; let py = p0.y + dirv[1] * 0.19 + (dirv[1] * w0 + 1.1 + 1.6 * d) * t - g * t * t / 2; if (py < 0.02) py = 0.02 - Math.max(-0.4, py) * 0.12; const s = t > 1.9 ? klemm((2.6 - t) / 0.7) : 1; Q.setFromAxisAngle(V.set(a - 0.5, b - 0.5, d - 0.5).normalize(), t * (5 + 7 * b)); if (fl) { const base = [[0, 1, 0, Math.PI / 2], [0, 1, 0, -Math.PI / 2], [1, 0, 0, -Math.PI / 2], [1, 0, 0, Math.PI / 2], [0, 1, 0, 0], [0, 1, 0, Math.PI]][k]; Q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(base[0], base[1], base[2]), base[3])); } M.compose(V.set(px, py, pz), Q, S1.setScalar(s)); if (fl && pl < 330) { this.tl.platte.setMatrixAt(pl, M); this.tl.platte.setColorAt(pl++, this.farben[c.f]); } else if (k === 12 && gr < 90) this.tl.griff.setMatrixAt(gr++, M); else if (!fl && ro < 360) this.tl.rohr.setMatrixAt(ro++, M); } } }); }
    S1.set(1, 1, 1);
    // Fallendes Modul, Geist, Lichtschacht
    let gi = 0; const s = z.stein; if (s) {
      const o = this.ort(s.x, s.y + (this.frei(this.zellen(s, s.r, 0, -1, 0)) ? 1 - z.fall : 0) * (z.fall < 1 ? 1 : 0), s.z).clone(), v = this.sicht, zq = rqm(s.r); if (v.nr !== s.nr) { v.nr = s.nr; v.p.copy(o); if (!this.jetztRueck) v.p.y += 0.5; v.q.copy(zq); } const k = 1 - Math.exp(-dt * (this.jetztRueck ? 30 : 19)); v.p.x += (o.x - v.p.x) * k; v.p.z += (o.z - v.p.z) * k; v.p.y += (o.y - v.p.y) * (1 - Math.exp(-dt * 26)); v.q.slerp(zq, k);
      for (const c of FORMEN[s.form].z) { const p = new T.Vector3(c[0] * Z, c[1] * Z, c[2] * Z).applyQuaternion(v.q).add(v.p); setze(FORMEN[s.form].t, M.compose(p, v.q, S1), s.form, 1.08); }
      const y = this.landung(s); for (const [a, b, c] of this.zellen({ ...s, y })) { M.compose(this.ort(a, b, c), Q.identity(), S1); this.geist.setMatrixAt(gi, M); this.geist.setColorAt(gi, this.farben[s.form]); const lang = Math.max(0.01, (s.y - y) * Z); M.compose(this.ort(a, b, c).clone().setY(this.ort(a, b, c).y + Z / 2), Q.identity(), S1.set(1, lang, 1)); S1.set(1, lang, 1); M.scale(new T.Vector3(1, 1, 1)); this.strahl.setMatrixAt(gi, M); S1.set(1, 1, 1); this.strahl.setColorAt(gi, this.farben[s.form]); gi++; }
    }
    this.geist.count = gi; this.strahl.count = gi; this.geist.material.uniforms.t.value = this.echt;
    // Was als Nächstes kommt, schwebt neben dem Schacht
    const breit = this.seiten < 1, flach = this.b.hoehe < 560; k.updateMatrixWorld(); const th = Math.tan(k.fov * Math.PI / 360), D = 3.1, re = new T.Vector3().setFromMatrixColumn(k.matrixWorld, 0), ho = new T.Vector3().setFromMatrixColumn(k.matrixWorld, 1), vo = new T.Vector3().setFromMatrixColumn(k.matrixWorld, 2);
    for (let i = 0; i < 3; i++) { const f = this.form(z.nr + i), g = (breit ? 0.37 : flach ? 0.44 : 0.52) - i * (breit ? 0.06 : 0.09), dq = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), this.echt * 0.7 + i), pp = k.position.clone().addScaledVector(vo, -D).addScaledVector(re, th * this.seiten * D * (breit ? 0.71 : 0.8)).addScaledVector(ho, th * D * ((breit ? 0.58 : flach ? 0.4 : 0.5) - i * (breit ? 0.17 : flach ? 0.27 : 0.36))); for (const c of FORMEN[f].z) { const p = new T.Vector3((c[0] - 0.3) * Z * g, c[1] * Z * g, (c[2] - 0.2) * Z * g).applyQuaternion(dq).add(pp); setze(FORMEN[f].t, M.compose(p, dq, S1.setScalar(g)), f, 1 - i * 0.2); } } S1.set(1, 1, 1);
    for (const t of 'TKS') for (const m of this.w[t]) { m.count = Math.min(230, zahl[t]); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    this.tl.platte.count = pl; this.tl.rohr.count = ro; this.tl.griff.count = gr; for (const m of [...Object.values(this.tl), this.geist, this.strahl]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // Ebenenrahmen: leuchten umso heller, je voller die Ebene ist
    let ri = 0; const w = n * Z / 2 + 0.02; for (let y = 0; y < this.h; y++) { let v = 0; for (let i = 0; i < n2; i++) if (z.brett[y * n2 + i]) v++; const a = v / n2, hell = 0.035 + Math.pow(a, 2) * 1.5; C.setRGB(hell, hell * 0.8, hell * (a > 0.01 ? 0.12 : 0.9)); for (const [px, pz, sx, sz] of [[w, 0, 0.006, 2 * w], [-w, 0, 0.006, 2 * w], [0, w, 2 * w, 0.006], [0, -w, 2 * w, 0.006]]) { M.compose(V.set(px, y * Z + 0.03, pz), Q.identity(), S1.set(sx, 0.006, sz)); this.rahmen.setMatrixAt(ri, M); this.rahmen.setColorAt(ri++, C); } } S1.set(1, 1, 1); this.rahmen.count = ri; this.rahmen.instanceMatrix.needsUpdate = true; this.rahmen.instanceColor.needsUpdate = true;
    this.licht.position.set(Math.sin(a + 0.7) * 3, 5.2, Math.cos(a + 0.7) * 3);
    const we = this.b.werte; we.tempo = 0; we.zeit += ((this.jetztRueck ? 1 : this.jetztLupe ? 0.7 : 0) - we.zeit) * 0.2; we.treffer += ((this.jetztRueck ? 0.75 : 0) - we.treffer) * 0.2; we.blitz = 0; we.belichtung = 1; this.b.zeichnen(this.szene, k, dt);
  }
}
