// Spiel 3: Simpli Snake. Die Schlange besteht aus denselben Original-Bauteilen wie der Konfigurator. Sie sammelt Module ein,
// weicht Glaswürfeln aus und wird am Ende selbst zum Möbel, das der Kern des Konfigurators zusammenbaut.
import * as T from '../lib/three.js';
import { Bahn, RI, Z, PFAD } from './bahn.js';
import { Original, stoff, lack, encode, ARTEN, BREIT, MITTE, MAX_COLS, MAX_ROWS } from './original.js';
import { Truemmer, Bruch } from './glas.js';

const klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sanft = t => { t = klemm(t); return t * t * (3 - 2 * t); }, zu = (dt, k) => 1 - Math.exp(-dt * k), feder = x => x < 1 ? 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2 : 1;
const WO = { rechts: 0, runter: 1, links: 2, hoch: 3 }, MAX = 230, GR = 0.7 * Z / BREIT, KOPF = 1.08;   // GR: Größe der Module auf dem Feld
const ESSEN = ['gelb', 'blau', 'rot', 'gruen', 'weiss', 'orange'];
export const STRAFE = 20, VERLUST = 2;   // so viel kostet ein Glaswürfel: Punkte und Module
export const TEMPI = { gemuetlich: { v: 4.1, plus: 0.05, max: 7, mal: 1 }, normal: { v: 5.6, plus: 0.08, max: 10.5, mal: 1.5 }, schnell: { v: 7.6, plus: 0.1, max: 13, mal: 2 } };
// Jede Ebene bringt eigenes Licht: Lichtleiste, Boden, Raum
const LICHT = [['#f2c200', [0.0135, 0.017, 0.028], '#0b1220'], ['#12b4ff', [0.009, 0.019, 0.034], '#081426'], ['#ff7a1c', [0.026, 0.015, 0.013], '#1f110c'], ['#2fd573', [0.009, 0.022, 0.018], '#081812'], ['#ff3a4e', [0.024, 0.011, 0.018], '#1a0a12']].map(([l, b, n]) => ({ led: new T.Color(l), boden: new T.Color(...b), nebel: new T.Color(n) }));
// Kulisse: echte Möbel aus dem Konfigurator. [Breite, [Modul, Farbe, Material] von unten nach oben], Nummern wie in design.js
const KULISSE = [
  [[80, [7, 0], [9, 0], [4, 0], [5, 0]], [80, [4, 0], [5, 3], [4, 0], [4, 0]]],
  [[40, [13, 1], [4, 1], [10, 1], [4, 1], [4, 1]], [80, [8, 1], [4, 1], [5, 1]]],
  [[80, [4, 0, 2], [4, 0, 2], [4, 0, 2]], [40, [4, 0, 2], [4, 0, 2], [4, 0, 2]]],
  [[80, [7, 2], [4, 2]], [80, [9, 2], [4, 2]], [40, [10, 2], [4, 2], [4, 2]]],
  [[40, [4, 0], [10, 0], [4, 0], [4, 0], [10, 0]], [40, [10, 6], [4, 0], [4, 0]]],
  [[80, [8, 4], [9, 0]], [80, [4, 0], [8, 0], [4, 0]]],
].map(s => ({ ext: false, cols: s.map(([w, ...z]) => ({ w, cells: z.map(([t, c, m = 0]) => ({ t, c, m })) })) }));
const M = new T.Matrix4(), M2 = new T.Matrix4(), M3 = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), C = new T.Color(), HOCH = new T.Vector3(0, 1, 0), WEISS = new T.Color(1, 1, 1), EINS = new T.Quaternion(), ROT = new T.Color('#ff2a1c'), GOLD = new T.Color('#ffc21c');

export class Schlange {
  constructor(buehne, original, ton, melde = () => {}) {
    Object.assign(this, { b: buehne, o: original, ton, melde, szene: new T.Scene(), kam: new T.PerspectiveCamera(36, 1, 0.05, 60), probe: new T.PerspectiveCamera(36, 1, 0.1, 60), bahn: new Bahn(), echt: 0, lichtNr: 0, ansicht: 'oben', folge: 0, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches });
    this.halle(); this.netze(); this.lichtbild(); this.funken(); this.beiGroesse(buehne.breite, buehne.hoehe); this.start({ demo: true });
  }

  // ---------- Raum ----------
  halle() {
    this.szene.fog = new T.FogExp2(LICHT[0].nebel.clone(), 0.02); this.szene.environment = this.b.umgebung(() => this.studio(), 'schlange');
    this.sonne = new T.DirectionalLight(0xfff3e2, 2.5); this.sonne.position.set(-2.4, 5, 2.2); this.gegen = new T.DirectionalLight(0xffffff, 0.9); this.gegen.position.set(2.5, 2.2, -5); this.himmel = new T.HemisphereLight(0xdfe9ff, 0x2a2620, 0.8); this.szene.add(this.sonne, this.gegen, this.himmel);
    const sp = this.b.spiegel, u = this.bu = { uSp: { value: sp ? sp.rt.texture : null }, uM: { value: sp ? sp.matrix : new T.Matrix4() }, uMit: { value: sp ? 1 : 0 }, uLi: { value: null }, uF: { value: new T.Vector2(1, 1) }, uG: { value: LICHT[0].boden.clone() }, uL: { value: LICHT[0].led.clone() }, uN: { value: LICHT[0].nebel.clone() }, uW: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 9, 0)) }, uWF: { value: [0, 1, 2].map(() => new T.Color()) }, uZiel: { value: new T.Vector4(0, 0, 0, 0) }, uZF: { value: new T.Color() }, uZeit: { value: 0 }, uAuf: { value: 0 }, uWeit: { value: 8 } };
    // Zwei Böden: der spiegelnde im Studio und ein durchsichtiger, der sich auf den echten Boden im Kamerabild legt
    const boden = echt => new T.ShaderMaterial({ uniforms: u, defines: echt ? { ECHT: 1 } : {}, ...(echt ? { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } : {}), vertexShader: 'varying vec3 w; varying vec4 s; uniform mat4 uM; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; s=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; varying vec4 s; uniform sampler2D uSp,uLi; uniform float uMit,uZeit,uAuf,uWeit; uniform vec2 uF; uniform vec3 uG,uL,uN,uZF; uniform vec4 uZiel; uniform vec4 uW[3]; uniform vec3 uWF[3];
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float glocke(float x){ return exp(-x*x); }
        void main(){ vec3 v=normalize(cameraPosition-w); float fr=.045+.955*pow(1.-clamp(v.y,0.,1.),4.5); vec2 q=w.xz; float d=max(abs(q.x)-uF.x,abs(q.y)-uF.y),innen=smoothstep(.004,-.004,d);
          vec4 li=texture(uLi,q/(uF+LRAND)*.5*vec2(1.,-1.)+.5); li*=smoothstep(0.,-.1,max(abs(q.x)-uF.x,abs(q.y)-uF.y)-LRAND+.02);
          vec2 z=(q+uF)/ZELLE,g=abs(fract(z+.5)-.5)*ZELLE; float e=length(fwidth(q))*.7,l=max(smoothstep(.0035+e,.0035-e*.3,g.x),smoothstep(.0035+e,.0035-e*.3,g.y))*innen; l*=clamp(.0055/max(e,.0025),.35,1.);
          vec2 f=floor(z); float feld=mod(f.x+f.y,2.); vec2 m=abs(fract(z)-.5); float punkt=smoothstep(.036,.022,length(fract(z+.5)-.5))*innen;
          float leiste=smoothstep(.016+e,.011,abs(d-.024)); vec3 c=vec3(0.);
          for(int i=0;i<3;i++){ float r=length(q-uW[i].xy),a=uW[i].z; float ring=glocke((r-a*3.4)*5.5)*uW[i].w*max(0.,1.-a/1.15); c+=uWF[i]*ring*(.07+l*1.5+punkt*2.)*mix(smoothstep(1.6,0.,d)*.6,1.,innen); }
          if(uZiel.w>.001){ float r=length(q-uZiel.xy),p=fract(uZeit*.8); c+=uZF*uZiel.w*(.32*exp(-r*r*34.)+.55*glocke((r-.15-.13*p)*42.)*(1.-p)+.5*glocke((r-.155)*70.)); }
          c+=li.rgb*(.15+l*1.1+punkt*1.6)*(1.-.75*li.a); c+=uL*leiste*mix(1.6,2.4,uAuf)*(1.+.25*uAuf*sin(uZeit*5.+(q.x+q.y)*6.));
          #ifdef ECHT
          c+=uL*(l*.42+punkt*.9)+li.rgb*(.22+l*.8); float dunkel=(.46+.1*feld)*innen+li.a*.5*(1.-.4*innen); dunkel=max(dunkel,leiste*.8); c+=vec3(l*.05); c+=uL*.12*exp(-abs(d-.02)*9.); gl_FragColor=vec4(c,clamp(dunkel,0.,.92));
          #else
          c+=(uG*mix(.62,1.25+.35*feld,innen)+uL*(l*.05+punkt*.09))*(1.-.82*li.a);
          if(uMit>.5){ vec2 x=s.xy/s.w; vec3 b=vec3(0.); float j=h(gl_FragCoord.xy)*6.28; float rau=mix(1.9,.7,innen); for(int i=0;i<4;i++){ float a=j+float(i)*1.5708; b+=min(textureLod(uSp,x+vec2(cos(a),sin(a))*.0022*rau,rau).rgb,vec3(2.2)); } c+=b*.25*mix(innen>.5?.3:.2,1.,fr); }
          c+=uL*.17*exp(-abs(d-.02)*7.)*(1.-.7*li.a);
          float rr=max(abs(q.x),abs(q.y)); gl_FragColor=vec4(mix(c,uN,smoothstep(uWeit*.6,uWeit*1.5,rr)*.85),1.);
          #endif
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`.replaceAll('LRAND', '0.38').replaceAll('ZELLE', Z.toFixed(3)) });
    this.bodenS = boden(false); this.bodenE = boden(true); this.boden = new T.Mesh(new T.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), this.bodenS); this.boden.renderOrder = -1; this.szene.add(this.boden);
  }
  // Fotostudio, das sich in Lack und Chrom spiegelt: große Lichtwannen über einem dunklen Raum
  studio() {
    const s = new T.Scene(), t = (b, h, x, y, z, f, rx = 0, ry = 0) => { const m = new T.Mesh(new T.PlaneGeometry(b, h), new T.MeshBasicMaterial({ color: new T.Color(...f), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); }, P = Math.PI / 2;
    const raum = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: new T.Color(0.05, 0.058, 0.08), side: T.BackSide })); s.add(raum);
    t(2.2, 9, -3.4, 5.5, 0, [7, 6.6, 6], P); t(1.1, 9, 0.6, 5.5, 0, [5, 5.2, 5.6], P); t(2.6, 9, 4.6, 5.5, 0, [2.2, 2.6, 3.4], P); t(20, 3.4, 0, 0.8, -9.5, [0.9, 0.8, 0.65]); t(9, 1.1, 0, 3.6, 9.4, [3.4, 3.2, 3]); t(14, 2.5, -9.5, 0.8, 0, [0.4, 0.6, 1], 0, P); t(14, 2.5, 9.5, 0.8, 0, [0.9, 0.55, 0.3], 0, P); t(20, 20, 0, -5.5, 0, [0.02, 0.024, 0.035], P);
    return s;
  }
  // Rund um das Feld stehen Möbel aus dem Konfigurator, vorn nur beim Mitfahren
  aufstellen() {
    const X = this.nx * Z / 2, B = this.nz * Z / 2, key = `${this.nx}|${this.nz}`; if (this.steht === key) return; this.steht = key; const P = Math.PI, breit = this.nx > this.nz, plaetze = breit ? [[0, -X + 0.75, -B - 1.15, 0], [3, 0.35, -B - 1.35, 0], [4, X - 0.45, -B - 1.1, 0], [1, -X - 1.5, -0.4, P / 2], [2, X + 1.5, 0.1, -P / 2], [5, 0, B + 1.6, P]] : [[0, -X + 0.7, -B - 1.1, 0], [4, X - 0.2, -B - 1.1, 0], [1, -X - 1.3, -0.6, P / 2], [3, X + 1.3, -0.4, -P / 2], [5, 0, B + 1.6, P]];
    this.kulisse.children.forEach(k => { k.visible = false; k.userData.steht = false; }); plaetze.forEach(([i, x, z, w]) => { const k = this.kulisse.children[i]; k.position.set(x, 0, z); k.rotation.y = w; Object.assign(k.userData, { steht: true, nur: i === 5 ? 'mit' : breit && x < -X && w ? 'links' : '' }); });
  }
  spiegelDaten() { return { boden: this.boden, verstecken: [this.boden, this.fM], dimmen: an => { this.uDimm.value.multiplyScalar(an ? 0.35 : 1 / 0.35); } }; }

  netze() {
    const o = this.o, env = this.szene.environment, st = this.b.stufe, mach = (g, m, n) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.setColorAt(0, C.set(1, 1, 1)); if (m.transparent) x.renderOrder = 3; this.szene.add(x); return x; }, glanz = m => { m.envMap = env; (this.stoffe ||= []).push(m); return m; };
    this.klipp = { value: new T.Vector2(1e4, 1e4) }; this.uDimm = { value: new T.Color(1, 1, 1) }; this.uRot = { value: 1 };
    const metall = this.mM = glanz(stoff(o.schatten, { klipp: this.klipp })), teile = this.mT = glanz(stoff(o.schatten)), fern = glanz(stoff(o.schatten, { zusatz: { name: 'fern', werte: { uDimm: this.uDimm }, pixelVor: 'uniform vec3 uDimm;', pixel: 'outgoingLight*=uDimm;' } })), glas = glanz(stoff(o.schatten, { glas: true })), fernGlas = glanz(stoff(o.schatten, { glas: true, zusatz: { name: 'fern', werte: { uDimm: this.uDimm }, pixelVor: 'uniform vec3 uDimm;', pixel: 'outgoingLight*=uDimm;' } }));
    const gefahr = glanz(stoff(o.schatten, { glas: true, zusatz: { name: 'gefahr', werte: { uRot: this.uRot }, pixelVor: 'uniform float uRot;', pixel: 'outgoingLight=outgoingLight*.55+vec3(1.,.07,.04)*uRot*(.05+kante*.7); diffuseColor.a=clamp(diffuseColor.a*.8+uRot*(.05+kante*.25),0.,1.);' } }));
    this.art = ARTEN.map(a => { const m = o.modul(a), satz = (r, f) => ({ rumpf: mach(r, metall, MAX), front: f && mach(f, metall, MAX) }); return { auf: m.auf, voll: satz(m.rumpf, m.front), leicht: satz(m.leicht, m.frontLeicht) }; });
    this.rohr = mach(o.teil('tube40'), metall, MAX * 2); this.knoten = mach(o.teil('conn'), metall, MAX * 2); this.gold = mach(o.teil('conn'), glanz(new T.MeshStandardMaterial({ color: '#ffd23c', metalness: 1, roughness: 0.18, emissive: '#6a4600', emissiveIntensity: 0.7 })), 1);
    this.sprossen = mach(o.sprosse(), teile, 80);
    // Glaswürfel: ein Gestell für alle, die Scheiben je Glasart
    this.wuerfel = { gestell: mach(o.glaswuerfel(2)[st ? 'gestell' : 'leicht'], teile, 10), scheiben: [2, 3].map(m => mach(o.glaswuerfel(m).scheiben, gefahr, 10)) };
    this.tr = new Truemmer(this.szene); this.bruch = new Bruch(this.tr, o, teile, glas); ARTEN.forEach((a, i) => { const m = o.modul(a); this.tr.sorte('m' + i, [[m.leicht, teile], ...(m.front ? [[m.frontLeicht, teile]] : [])], 12); });
    this.kulisse = new T.Group(); this.szene.add(this.kulisse); for (const d of KULISSE) { const m = o.moebel(d), g = new T.Group(); g.add(new T.Mesh(m.fest, fern)); if (m.glas) { const x = new T.Mesh(m.glas, fernGlas); x.renderOrder = 2; g.add(x); } this.kulisse.add(g); }
    this.satz = o.satz(teile, glas); this.satz.leer(); this.szene.add(this.satz.g);
    this.vorhang = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { uL: this.bu.uL, uZeit: this.bu.uZeit }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 uL; uniform float uZeit; void main(){ float a=pow(clamp(1.-u.y,0.,1.),2.4)*(.75+.25*sin(u.x*9.+uZeit*3.)*sin(u.x*23.-uZeit*2.)); gl_FragColor=vec4(uL*a*.55,1.); }' })); this.vorhang.frustumCulled = false; this.szene.add(this.vorhang);
  }

  // Draufsicht in klein: Der Boden bekommt daraus weiche Schatten und den Farbschein der Module
  lichtbild() {
    this.lrt = new T.WebGLRenderTarget(256, 256, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.bu.uLi.value = this.lrt.texture; this.lsz = new T.Scene(); this.lk = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); this.lk.position.y = 5; this.lk.up.set(0, 0, -1); this.lk.lookAt(0, 0, 0);
    this.lm = new T.InstancedMesh(new T.PlaneGeometry(Z * 3.4, Z * 3.4).rotateX(-Math.PI / 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, vertexShader: 'varying vec2 u; varying vec3 f; varying float sch; void main(){ u=(uv*2.-1.)*1.7; f=instanceColor; sch=instanceMatrix[1][1]; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying vec3 f; varying float sch; void main(){ float r=length(u); vec2 d=abs(u)-.27; float k=length(max(d,0.)); gl_FragColor=vec4(f*(.42*exp(-r*r*2.1)*smoothstep(1.7,1.,r)),.92*sch*smoothstep(.38,.0,k)); }' }), MAX * 2);
    this.lm.frustumCulled = false; this.lm.setColorAt(0, C.set(1, 1, 1)); this.lsz.add(this.lm);
  }
  funken() {
    const n = this.fMax = 160, g = new T.BufferGeometry(); this.fP = new Float32Array(n * 3); this.fA = new Float32Array(n * 4); g.setAttribute('position', new T.BufferAttribute(this.fP, 3)); g.setAttribute('art', new T.BufferAttribute(this.fA, 4));
    this.fM = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 art; varying vec3 a; uniform float h; void main(){ a=art.rgb; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=art.w*h*.06/max(.4,-p.z); }', fragmentShader: 'varying vec3 a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(a*pow(max(0.,1.-d),2.)*2.4,1.); }' })); this.fM.frustumCulled = false; this.fM.renderOrder = 4; this.szene.add(this.fM); this.fL = [];
  }
  spruehen(p, f, n, w) { for (let i = 0; i < n; i++) { if (this.fL.length >= this.fMax) this.fL.shift(); this.fL.push({ p: p.clone(), v: new T.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(w * (0.35 + Math.random())), f, t: 0, d: 0.4 + Math.random() * 0.5, g: 0.4 + Math.random() * 0.9 }); } }
  funkenBild(dt) { this.fL = this.fL.filter(x => (x.t += dt) < x.d); this.fL.forEach((x, i) => { x.v.y -= dt * 5; x.p.addScaledVector(x.v, dt); if (x.p.y < 0.02) { x.p.y = 0.02; x.v.y *= -0.4; } const a = 1 - x.t / x.d; x.p.toArray(this.fP, i * 3); this.fA.set([x.f.r * a, x.f.g * a, x.f.b * a, x.g], i * 4); }); const g = this.fM.geometry; g.setDrawRange(0, this.fL.length); g.attributes.position.needsUpdate = g.attributes.art.needsUpdate = true; this.fM.material.uniforms.h.value = this.b.ph || 700; }
  welle(x, z, f, stark = 1) { const i = this.welleNr = ((this.welleNr ?? -1) + 1) % 3; this.bu.uW.value[i].set(x, z, 0, stark); this.bu.uWF.value[i].copy(f); }
  beiGroesse(w, h) { this.br = w; this.ho = h; this.seiten = w / h; this.passK = null; }

  // ---------- Runde ----------
  start({ tempo = 'normal', rand = 'fest', farbe: f = 'gruen', demo = false, ruhe = 1 } = {}) {
    const hochkant = this.seiten < 0.95; Object.assign(this, { nx: hochkant ? 11 : 17, nz: hochkant ? (this.seiten < 0.52 ? 18 : this.seiten < 0.62 ? 16 : 14) : 11, demo, t: TEMPI[tempo], tempoName: tempo, ruhe, rand, farbName: f, kopfF: lack(f).f, phase: 'lauf', gesammelt: 0, punkte: 0, serie: 0, serieMax: 0, zersprungen: 0, schritte: 0, letzterBiss: -99, ebene: 1, wartend: [], bisse: [], maul: 0, ruettel: 0, zl: 0, folge: 0, essen: null, goldT: null, glaeser: [], glasT: 1.2, gewarnt: false, jagd: null, bau: null, wartet: demo ? 0 : 0.5, fL: [], uhr: 0 });
    this.k = PFAD * 2; this.f = 0; this.koerper = []; this.bahn.neu(this.k); this.tr?.leeren(); this.satz.leer();
    const L = 4, x0 = hochkant ? 3 : 5, z0 = this.nz >> 1; for (let i = L + 2; i >= -1; i--) this.zelle(this.k - i, x0 - i, z0, 0, 0); for (let i = 0; i < L - 1; i++) this.koerper.push(this.glied(['gelb', 'weiss', 'blau'][i % 3], [1, 0, 2][i % 3], 1));
    this.bu.uF.value.set(this.nx * Z / 2, this.nz * Z / 2); this.bu.uWeit.value = Math.max(this.nx, this.nz) * Z / 2 + 2; this.bu.uAuf.value = rand === 'offen' ? 1 : 0; for (const w of this.bu.uW.value) w.w = 0; this.klipp.value.setScalar(1e4); if (rand === 'offen') this.klipp.value.copy(this.bu.uF.value);
    this.rahmenBauen(); this.aufstellen(); this.lk.left = -(this.lk.right = this.nx * Z / 2 + 0.38); this.lk.bottom = -(this.lk.top = this.nz * Z / 2 + 0.38); this.lk.updateProjectionMatrix();
    this.lichtNr = 0; if (!this.demo) this.ton.halt(); this.passK = null; this.kamStart = !this.kamDa; this.kamDa = true; this.neuesEssen(); if (demo) for (let i = 0; i < 3; i++) this.neuesGlas(); this.stand();
  }
  glied(farbe, t, g = 0) { return { farbe, f: lack(farbe).f, t, g }; }
  stand() { if (!this.demo) this.melde('stand', { punkte: this.punkte, laenge: this.koerper.length + 1, serie: this.serie, ebene: this.ebene }); }
  get v() { return (this.demo ? 5.2 : Math.min(this.t.max, this.t.v + this.gesammelt * this.t.plus)) * this.ruhe; }

  // Der Weg: Jede Zelle kennt ihre Mitte, die Richtung hinein und die Richtung hinaus
  zelle(i, x, z, ein, aus) { this.bahn.setze(i, x, z, ein, aus); }
  z(i) { return this.bahn.z(i); }
  wx(x) { return (x - (this.nx - 1) / 2) * Z; } wz(z) { return (z - (this.nz - 1) / 2) * Z; }
  weiter(c, r) { let x = c.x + RI[r][0], z = c.z + RI[r][1]; if (this.rand === 'offen') { x = (x + this.nx) % this.nx; z = (z + this.nz) % this.nz; } return { x, z, da: x >= 0 && z >= 0 && x < this.nx && z < this.nz }; }
  drehe(r) { const c = this.z(this.k); this.zelle(this.k, c.x, c.z, c.ein, r); const n = this.weiter(c, r); this.zelle(this.k + 1, n.x, n.z, r, r); this.ro = r; }
  /** Ort und Fahrtrichtung zu einer Stelle auf dem Weg, in Metern auf dem Feld */
  ort(u) { const p = this.bahn.spur(u), um = (a, n) => a - Math.floor((a + 0.5) / n) * n, offen = this.rand === 'offen', cx = offen ? um(p.x, this.nx) : p.x, cz = offen ? um(p.z, this.nz) : p.z; return { x: this.wx(cx), z: this.wz(cz), cx, cz, tx: p.tx, tz: p.tz }; }
  besetzt(x, z, bis = this.koerper.length) { for (let i = 0; i < bis; i++) { const c = this.z(this.k - i); if (c.x === x && c.z === z) return true; } return false; }
  gesperrt(c = this.z(this.k), r = c.aus) { const n = this.weiter(c, r); return !n.da || this.besetzt(n.x, n.z); }
  glasAuf(x, z) { return this.glaeser.find(g => g.x === x && g.z === z && !g.weg); }
  weit(x, z, c = this.z(this.k)) { let a = Math.abs(x - c.x), b = Math.abs(z - c.z); if (this.rand === 'offen') { a = Math.min(a, this.nx - a); b = Math.min(b, this.nz - b); } return a + b; }

  frei() { const l = [], n = this.z(this.k + 1); for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) if (!this.besetzt(x, z, this.koerper.length + 2) && !(this.goldT && this.goldT.x === x && this.goldT.z === z) && !(n.x === x && n.z === z) && !this.glasAuf(x, z) && !(this.essen && this.essen.x === x && this.essen.z === z)) l.push([x, z]); return l; }
  neuesEssen() {
    this.essen = null; const frei = this.frei(); if (!frei.length) { if (this.glaeser.length) { this.glaeser = []; return this.neuesEssen(); } return this.aus(true); }
    let f; do f = ESSEN[Math.floor(Math.random() * ESSEN.length)]; while (f === this.essenF); this.essenF = f; const [x, z] = frei[Math.floor(Math.random() * frei.length)]; this.essen = { x, z, ...this.glied(f, Math.floor(Math.random() * ARTEN.length)), alt: 0 }; return frei;
  }

  // ---------- Glaswürfel ----------
  get glasSoll() { return this.demo ? 3 : this.gesammelt < 2 ? 0 : Math.min(this.nx < 14 ? 6 : 7, 1 + Math.floor((this.gesammelt - 2) / 4)); }
  neuesGlas() {
    const e = this.essen, l = this.frei().filter(([x, z]) => this.weit(x, z) >= 6 && (!e || this.weit(x, z, e) >= 2) && !this.glaeser.some(g => Math.max(Math.abs(g.x - x), Math.abs(g.z - z)) < 2)); if (!l.length) return; const [x, z] = l[Math.floor(Math.random() * l.length)];
    this.glaeser.push({ x, z, vx: x, vz: z, w: 1, alt: 0, art: Math.floor(Math.random() * 2), wann: 2 + Math.random() * 4 }); if (!this.demo) { if (!this.gewarnt) { this.gewarnt = true; this.melde('glasda'); } this.welle(this.wx(x), this.wz(z), ROT, 0.8); this.ton.spiel('rohrhoch', { laut: 0.16, rate: 3.2, hall: 0.6 }); }
  }
  glasTick(dt) {
    if (this.glaeser.length < this.glasSoll && (this.glasT -= dt) <= 0) { this.neuesGlas(); this.glasT = 1.6 + Math.random() * 1.6; }
    for (const g of this.glaeser) {
      g.alt += dt; g.w = Math.min(1, g.w + dt / 0.75); if (this.demo || this.ebene < 2 || (g.wann -= dt) > 0) continue; g.wann = 2.4 + Math.random() * 4.5;
      // Rutscht nur auf eine freie Nachbarzelle und nie dorthin, wo der Kopf gleich ankommt
      const e = this.essen, n = [0, 1, 2, 3].map(r => this.weiter(g, r)).filter(n => n.da && !(this.rand === 'offen' && Math.abs(n.x - g.x) + Math.abs(n.z - g.z) > 1) && this.weit(n.x, n.z) >= 6 && !this.besetzt(n.x, n.z, this.koerper.length + 2) && !this.glasAuf(n.x, n.z) && !(e && e.x === n.x && e.z === n.z) && !(this.goldT && this.goldT.x === n.x && this.goldT.z === n.z)); if (!n.length || this.weit(g.x, g.z) < 5) continue; const z = n[Math.floor(Math.random() * n.length)]; Object.assign(g, { vx: g.x, vz: g.z, x: z.x, z: z.z, w: 0 }); if (this.weit(g.x, g.z) < 9) this.ton.spiel('schiene', { laut: 0.14, rate: 1.5 });
    }
  }
  glasOrt(g) { const w = sanft(g.w); return { x: this.wx(g.vx + (g.x - g.vx) * w), z: this.wz(g.vz + (g.z - g.vz) * w) }; }
  zerspringe(g) {
    const o = this.ort(this.k - 0.5 + this.f), p = this.glasOrt(g), r = new T.Vector3(o.tx, 0, o.tz), s = GR * 1.02; this.glaeser.splice(this.glaeser.indexOf(g), 1); this.glasT = 3.5; this.zersprungen++; this.jagd = null;
    this.bruch.los(M.compose(V.set(p.x, MITTE * s, p.z), Q.identity(), S.setScalar(s)), r, 1.5 + this.v * 0.16, C.set(...[[0.62, 0.8, 0.8], [0.1, 0.11, 0.12]][g.art]).clone()); this.spruehen(V.set(p.x, 0.16, p.z), new T.Color(0.75, 0.95, 1), 26, 2.2); this.welle(p.x, p.z, ROT, 1.7); this.ruettel = Math.max(this.ruettel, this.ruhig ? 0.12 : 0.6); this.zl = this.ruhig ? 0 : 0.2;
    const minus = Math.min(STRAFE, this.punkte), reicht = this.koerper.length >= VERLUST; this.punkte -= minus; this.serie = 0; this.letzterBiss = -99;
    if (!this.demo) { this.ton.spiel('glas', { laut: 0.8, rate: 0.94 + Math.random() * 0.12, hall: 0.35 }); this.ton.spiel('stoss', { laut: 0.35, rate: 1.5 }); navigator.vibrate?.([30, 30, 50]); this.melde('glas', { minus, module: VERLUST, ...this.schirm(p.x, 0.4, p.z) }); }
    if (!reicht) return this.aus(); for (let i = 0; i < VERLUST; i++) this.abwerfen(); this.stand();
  }
  // Das letzte Modul reißt ab und kullert davon
  abwerfen() {
    const i = this.koerper.length - 1, g = this.koerper.pop(), u = this.k - 0.5 + this.f - 1 - i, o = this.ort(u), s = GR * Math.max(0.05, g.g) * this.bahn.eng(u); this.tr.neu({ art: 'm' + g.t, p: new T.Vector3(o.x, MITTE * s, o.z), q: new T.Quaternion().setFromAxisAngle(HOCH, Math.atan2(-o.tz, o.tx)), s, h: [BREIT / 2, MITTE, BREIT / 2], f: g.f, v: new T.Vector3(-o.tx * 0.7 + (Math.random() - 0.5) * 1.6, 1.5 + Math.random() * 0.6, -o.tz * 0.7 + (Math.random() - 0.5) * 1.6), w: new T.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 9), d: 2 + Math.random() * 0.4 });
  }

  // ---------- Eingaben ----------
  lenke(was) {
    if (this.phase !== 'lauf') return; const letzte = this.wartend.length ? this.wartend[this.wartend.length - 1] : this.z(this.k).aus; let r = WO[was];
    if (this.ansicht === 'folgen') { if (was !== 'links' && was !== 'rechts') return; r = (letzte + (was === 'rechts' ? 1 : 3)) % 4; }
    if (this.wartet > 0) this.wartet = 0; if ((r - letzte + 4) % 2 === 0 || this.wartend.length > 2) return; this.wartend.push(r); this.nimm(); if (!this.demo) this.ton.spiel('klick', { laut: 0.3, rate: 0.8 + Math.random() * 0.1 });
  }
  nimm() {
    if (!this.wartend.length) return; const c = this.z(this.k); if (c.ein !== c.aus) return; const n = this.weiter(c, c.aus), zuSpaet = this.gesperrt() || this.glasAuf(n.x, n.z) ? 0.56 : 0.36; if (this.f > zuSpaet) return;
    const r = this.wartend.shift(); if ((r - c.ein + 4) % 2 === 0) return this.nimm(); this.bahn.schwenk(this.k, this.f < 0.04); this.drehe(r);
  }
  faerbe(f) { this.farbName = f; this.kopfF = lack(f).f; }
  wechsleAnsicht() { this.ansicht = this.ansicht === 'oben' ? 'folgen' : 'oben'; this.ton.spiel('wusch', { laut: 0.25, rate: 1.1 }); return this.ansicht; }

  // ---------- Zeitschritt ----------
  tick(dtE) {
    const roh = Math.min(dtE, 0.05), dt = this.zl > 0 ? roh * 0.3 : roh; this.zl = Math.max(0, this.zl - roh); this.echt += dt;
    if (this.phase === 'lauf') { if (this.wartet > 0) this.wartet -= dt; else { this.fahre(dt); if (this.phase === 'lauf') this.glasTick(dt); } if (!this.demo) { const bpm = 100 + Math.min(8, this.ebene) * 5; this.takt = (this.takt || 0) + dt * bpm / 60; this.ton.folgen(this.takt, bpm / 60, klemm(0.16 + this.ebene * 0.1 + this.gesammelt * 0.008)); } }
    if (this.phase === 'bums') { this.bumsT += dt; if (this.bumsT > (this.demo ? 0.8 : 0.95)) this.bauen(); }
    if (this.phase === 'bau' || this.phase === 'ende') this.bauTick(dt);
    if (this.phase !== 'pause') this.tr.tick(dt); this.bild(dt); if (this.folge > 0.02 && this.phase === 'lauf') this.melde('karte', this);
  }
  fahre(dt) {
    this.bahn.misch = Math.min(1, this.bahn.misch + dt / 0.065); let rest = this.v * dt;
    while (rest > 0 && this.phase === 'lauf') {
      const s = Math.min(rest, 0.2); rest -= s; this.f += s; this.nimm();
      if (this.f >= 0.57 && this.gesperrt()) { this.f = 0.57; return this.aus(); }
      if (this.f >= 0.74) { const c = this.z(this.k + 1), g = this.glasAuf(c.x, c.z); if (g) { this.zerspringe(g); if (this.phase !== 'lauf') return; } }
      if (this.f >= 1) { this.f -= 1; this.k++; this.bahn.k = this.k; this.schritte++; const c = this.z(this.k); this.drehe(c.ein); if (this.demo) this.denke(); this.nimm(); if (this.goldT && --this.goldT.rest <= 0) this.goldT = null; }
      if (this.f >= 0.05 && this.gebissen !== this.k) { this.gebissen = this.k; this.beiss(); }
    }
  }
  beiss() {
    const c = this.z(this.k), e = this.essen, w = { x: this.wx(c.x), z: this.wz(c.z) };
    if (this.goldT && this.goldT.x === c.x && this.goldT.z === c.z) { const plus = 50 + 5 * Math.round(this.goldT.rest / 4); this.goldT = null; this.punkte += plus; this.welle(w.x, w.z, GOLD, 1.5); this.spruehen(V.set(w.x, 0.25, w.z), GOLD, 40, 2.4); if (!this.demo) { [1.5, 1.88, 2.24, 3].forEach((r, i) => this.ton.spiel('rohrhoch', { laut: 0.34, rate: r, wann: (this.ton.ctx?.currentTime || 0) + i * 0.07, hall: 0.5 })); this.melde('plus', { plus, gold: true, ...this.schirm(w.x, 0.4, w.z) }); this.stand(); } }
    if (!e || e.x !== c.x || e.z !== c.z) return;
    this.gesammelt++; this.serie = this.schritte - this.letzterBiss <= this.nx + 5 ? this.serie + 1 : 1; this.serieMax = Math.max(this.serieMax, this.serie); this.letzterBiss = this.schritte; const plus = Math.round(10 * this.t.mal * Math.min(5, 1 + (this.serie - 1) * 0.5)); this.punkte += plus;
    this.koerper.push({ ...this.glied(e.farbe, e.t), ab: this.echt + 0.12 + this.koerper.length / 34 }); this.bisse.push({ t: 0 }); this.welle(w.x, w.z, e.f, 1); this.spruehen(V.set(w.x, 0.2, w.z), e.f, 18, 1.7); this.schnapp = 1;
    if (!this.demo) { const p = [1, 1.125, 1.25, 1.5, 1.6875, 2, 2.25, 2.5][Math.min(7, this.serie - 1)]; this.ton.spiel('einrasten', { laut: 0.55, rate: 0.95 }); this.ton.spiel('rohrhoch', { laut: 0.34, rate: p, hall: 0.4 }); this.ton.spiel('bumm', { laut: 0.3, rate: 1.5 }); navigator.vibrate?.(12); this.melde('plus', { plus, ...this.schirm(w.x, 0.4, w.z) }); }
    if (this.demo && this.koerper.length > 26) return this.aus(); if (this.demo && this.koerper.length > 7 && !this.jagd && this.gesammelt % 5 === 0) this.jagd = this.glaeser[0];
    const neu = 1 + Math.floor(this.gesammelt / 7); if (neu !== this.ebene) { this.ebene = neu; this.lichtNr = (neu - 1) % LICHT.length; if (!this.demo) { this.ton.spiel('schiene', { laut: 0.7 }); this.melde('ebene', neu); } this.welle(0, 0, LICHT[this.lichtNr].led, 1.3); }
    const frei = this.neuesEssen(); if (frei && frei.length > 12 && this.gesammelt % 5 === 0) { let g; do g = frei[Math.floor(Math.random() * frei.length)]; while (g[0] === this.essen.x && g[1] === this.essen.z); this.goldT = { x: g[0], z: g[1], rest: 44, alt: 0 }; } this.stand();
  }
  schirm(x, y, z) { V.set(x, y, z).project(this.kam); return { x: (V.x + 1) / 2, y: (1 - V.y) / 2 }; }

  aus(gewonnen = false) {
    this.phase = 'bums'; this.bumsT = 0; this.gewonnen = gewonnen; this.goldT = null; for (const g of this.glaeser) g.weg = true; const o = this.ort(this.k - 0.5 + this.f); this.spruehen(V.set(o.x + o.tx * 0.17, 0.2, o.z + o.tz * 0.17), WEISS, 34, 2.6); this.ruettel = this.ruhig ? 0.2 : 1; this.welle(o.x, o.z, gewonnen ? LICHT[this.lichtNr].led : ROT, 1.6);
    if (!this.demo) { this.ton.halt(); this.ton.spiel(gewonnen ? 'schiene' : 'stoss', { laut: 0.85 }); navigator.vibrate?.([40, 50, 70]); this.melde('bums', {}); }
  }

  // ---------- Schluss: Aus der Schlange wird ein Möbel ----------
  bauen() {
    const uh = this.k - 0.5 + this.f, alle = [...this.koerper.map((g, i) => ({ ...g, u: uh - 1 - i, dreh: 0 })).reverse(), { ...this.glied(this.farbName, 1, 1), u: uh, kopf: true, dreh: -Math.PI / 2 }].slice(-MAX_COLS * MAX_ROWS), n = alle.length, sp = klemm(Math.max(Math.ceil(Math.sqrt(n * 1.9)), Math.ceil(n / MAX_ROWS)), 1, Math.max(this.seiten < 1 ? 6 : MAX_COLS, Math.ceil(n / MAX_ROWS))), re = Math.ceil(n / sp);
    // Im eigenen Zimmer steht das Möbel hinten auf dem Feld, so groß, dass es ins Bild passt
    const raum = !!this.um?.fuehrt, quer = this.seiten > 1, gr = raum ? Math.min(1.6, (quer ? 0.5 : 0.86) * this.nx / Math.min(sp, n), (quer ? 1.45 : 1.7) / (re * Z + 0.1)) : 1, hinten = raum ? this.nz * Z * (quer ? 0.12 : -0.3) : 0, seite = raum && quer ? this.nx * Z * 0.17 : 0; this.satz.g.scale.setScalar(gr); this.satz.g.position.set(seite, 0, hinten); this.phase = 'bau'; this.bauT = 0; this.klipp.value.setScalar(1e4); const cols = Array.from({ length: Math.min(sp, n) }, () => ({ w: 40, cells: [] }));
    const teile = alle.map((g, j) => { const o = this.ort(g.u), c = j % sp, r = Math.floor(j / sp), s = GR * (g.kopf ? KOPF : 1) * this.bahn.eng(g.u); cols[c].cells.push({ t: ARTEN[g.t], c: lack(g.farbe).i, m: 0 }); return { t: g.t, f: g.f, p: new T.Vector3(o.x, MITTE * s, o.z), q: new T.Quaternion().setFromAxisAngle(HOCH, Math.atan2(-o.tz, o.tx) - g.dreh), s, c, r }; }); teile.forEach(a => { a.z = new T.Vector3((a.c - (cols.length - 1) / 2) * Z * gr + seite, (MITTE + a.r * Z) * gr, hinten); });
    const dauer = Math.min(2.4, 0.35 + n * 0.085); teile.forEach((a, j) => { a.ab = j / Math.max(1, n - 1) * (dauer - 0.35); }); this.bau = { n, gr, sp: cols.length, re, teile, klang: 0, dauer, d: { ext: false, cols } }; this.essen = null; this.passK = null;
    if (!this.demo) this.melde('ende', { punkte: this.punkte, n, gesammelt: this.gesammelt, serie: this.serieMax, zersprungen: this.zersprungen, gewonnen: this.gewonnen, tempo: this.tempoName, rand: this.rand, code: encode(this.bau.d) });
  }
  bauTick(dt) {
    this.bauT += dt; const b = this.bau, x = this.o.kern.x, t = this.bauT - b.dauer - 0.35; let da = 0; for (const a of b.teile) if (this.bauT > a.ab + 0.55) da++;
    if (da > b.klang) { if (!this.demo) this.ton.spiel('einrasten', { laut: 0.4, rate: 0.75 + 0.6 * da / b.n }); b.klang = da; if (da === b.n && !this.demo) this.ton.spiel('rohrhoch', { laut: 0.35, rate: 1.5, hall: 0.6 }); }
    // Alles sitzt: Ab jetzt steht hier das echte Möbel aus dem Konfigurator, mit gemeinsamen Leitern. Die Türen gehen als Welle auf und wieder zu.
    if (da === b.n && t > 0 && !b.fertig) { b.fertig = true; this.o.stelle(b.d); this.satz.zeige(); } if (b.fertig && t < 5.5) { b.teile.forEach(a => { if (a.t) x.set_open(a.r, a.c, t > 0.25 + a.c * 0.07 + a.r * 0.1 && t < 1.9 + a.c * 0.07 + a.r * 0.1 ? 0.8 : 0); }); x.update(dt, 9); this.satz.zeige(); }
    if (this.phase === 'bau' && this.bauT > b.dauer + 0.8) this.phase = 'ende'; if (this.demo && this.bauT > b.dauer + 5) this.start({ demo: true, rand: this.rand, farbe: this.farbName });
  }

  // ---------- Vorführung: sucht den kürzesten Weg, sonst den größten freien Platz ----------
  denke() {
    const c = this.z(this.k), nx = this.nx, nz = this.nz, zu0 = new Uint8Array(nx * nz); if (this.jagd && !this.glaeser.includes(this.jagd)) this.jagd = null; const ziel = this.jagd || this.essen; for (let i = 0; i < this.koerper.length; i++) { const q = this.z(this.k - i); zu0[q.z * nx + q.x] = 1; } for (const g of this.glaeser) if (g !== this.jagd) zu0[g.z * nx + g.x] = 1;
    const flut = (x, z, ziel) => { const s = new Int16Array(nx * nz).fill(-1), q = [z * nx + x]; s[q[0]] = 0; for (let i = 0; i < q.length; i++) { const p = q[i], a = { x: p % nx, z: Math.floor(p / nx) }; if (ziel && a.x === ziel.x && a.z === ziel.z) return { weit: s[p], platz: 999 }; for (let r = 0; r < 4; r++) { const n = this.weiter(a, r), o = n.z * nx + n.x; if (n.da && !zu0[o] && s[o] < 0) { s[o] = s[p] + 1; q.push(o); } } } return { weit: 999, platz: q.length }; };
    let best = null; for (const r of [c.ein, (c.ein + 1) % 4, (c.ein + 3) % 4]) { const n = this.weiter(c, r); if (!n.da || zu0[n.z * nx + n.x]) continue; const w = flut(n.x, n.z, ziel), g = w.weit < 999 ? w.weit : 2000 - w.platz; if (!best || g < best.g) best = { g, r }; }
    if (best && best.r !== c.ein) { this.bahn.schwenk(this.k, true); this.drehe(best.r); }
  }

  // ---------- Kamera ----------
  // Sucht den Abstand, bei dem alle Punkte in den freien Teil des Bildes passen (l, r, o, u: Rand in Pixeln)
  passe(punkte, ziel, neig, gier, fov, { l, r, o, u }) {
    const c = this.probe, w = this.br, h = this.ho; c.fov = fov; c.aspect = this.seiten; c.updateProjectionMatrix(); const x0 = -1 + 2 * l / w, x1 = 1 - 2 * r / w, y0 = -1 + 2 * u / h, y1 = 1 - 2 * o / h, ri = new T.Vector3(Math.sin(gier) * Math.cos(neig), Math.sin(neig), Math.cos(gier) * Math.cos(neig)); let a = 1, b = 40, g;
    const mass = D => { c.position.copy(ziel).addScaledVector(ri, D); c.up.set(0, 1, 0); c.lookAt(ziel); c.updateMatrixWorld(); let xa = 9, xb = -9, ya = 9, yb = -9; for (const p of punkte) { V.copy(p).project(c); if (V.z > 1) return null; xa = Math.min(xa, V.x); xb = Math.max(xb, V.x); ya = Math.min(ya, V.y); yb = Math.max(yb, V.y); } return { xa, xb, ya, yb }; };
    for (let i = 0; i < 20; i++) { const D = (a + b) / 2, m = mass(D); if (m && m.xb - m.xa <= x1 - x0 && m.yb - m.ya <= y1 - y0) { b = D; g = m; } else a = D; } g ||= mass(b); return { ziel: ziel.clone(), neig, gier, D: b, fov, ox: (x0 + x1) / 2 - (g.xa + g.xb) / 2, oy: (y0 + y1) / 2 - (g.ya + g.yb) / 2 };
  }
  rand4() { const p = [], fx = this.nx * Z / 2 + 0.05, fz = this.nz * Z / 2 + 0.05; for (const x of [-fx, fx]) for (const z of [-fz, fz]) p.push(new T.Vector3(x, 0, z)); return p; }
  plan() {
    const bau = this.phase === 'bau' || this.phase === 'ende', art = bau ? 'bau' : this.demo ? 'demo' : 'spiel', schl = [art, this.br, this.ho, this.nx, bau ? this.bau.n : 0].join(); if (this.passK === schl) return this.passP; this.passK = schl;
    const w = this.br, h = this.ho, schmal = w <= 820 || w < h, tafel = Math.min(500, 0.46 * w) * (w >= 1700 && h >= 900 ? 1.2 : 1), V3 = (x, y, z) => new T.Vector3(x, y, z), quer = !schmal || h < 560;
    if (bau) { const b = this.bau, bx = b.sp * Z / 2 + 0.1, by = b.re * Z + 0.2, p = []; for (const x of [-bx, bx]) for (const y of [0, by]) for (const z of [-0.2, 0.45]) p.push(V3(x, y, z)); return this.passP = this.passe(p, V3(0, by * 0.45, 0), 0.2, 0, 34, quer ? { l: tafel + 24, r: 40, o: 84, u: 46 } : { l: 26, r: 26, o: 74, u: h * (h < 620 ? 0.66 : 0.6) }); }
    const p = this.rand4(); if (this.demo) return this.passP = quer ? { ...this.passe(p, V3(0, 0, 0), 0.62, 0, 38, { l: tafel + 10, r: 34, o: 70, u: 20 }) } : { ...this.passe(p, V3(0, 0, 0), 0.7, 0, 40, { l: -70, r: -70, o: 60, u: h * 0.56 }) };
    const hoch = this.seiten < 0.95; return this.passP = this.passe(p, V3(0, 0, 0), hoch ? 1.12 : 0.93, 0, hoch ? 34 : 36, hoch ? { l: 10, r: 10, o: Math.min(120, h * 0.15), u: Math.max(20, h * 0.04) } : { l: 24, r: 24, o: Math.min(74, h * 0.1), u: Math.max(12, h * 0.03) });
  }
  kamera(dt, kopfO) {
    const c = this.kam, t = this.echt; if (this.um?.fuehrt && !this.demo) { c.clearViewOffset(); this.um.kamera(c, this, dt); this.folge = 0; this.kamStart = true; if (this.ruettel > 0) { this.ruettel = Math.max(0, this.ruettel - dt * 2); } return; }
    const p = this.plan(), s = this.ks ||= { ...p, ziel: p.ziel.clone() }, k = this.kamStart ? 1 : zu(dt, this.phase === 'bau' || this.phase === 'ende' ? 2.6 : 4.2); this.kamStart = false; s.ziel.lerp(p.ziel, k); for (const n of ['neig', 'gier', 'D', 'fov', 'ox', 'oy']) s[n] += (p[n] - s[n]) * k;
    const ruhe = this.ruhig ? 0 : 1, wieg = this.demo || this.bau ? Math.sin(t * 0.22) * (this.bau ? 0.2 : 0.3) * ruhe : Math.sin(t * 0.31) * 0.012 * ruhe, g = s.gier + wieg, r = V.set(Math.sin(g) * Math.cos(s.neig), Math.sin(s.neig), Math.cos(g) * Math.cos(s.neig)); c.position.copy(s.ziel).addScaledVector(r, s.D); c.up.set(0, 1, 0); c.lookAt(s.ziel);
    // Mitfahren: tief hinter dem Kopf
    const an = this.ansicht === 'folgen' && !this.demo && !this.bau; this.folge += ((an ? 1 : 0) - this.folge) * zu(dt, 5); if (!an && this.folge < 0.002) this.folge = 0; let fov = s.fov, ox = s.ox, oy = s.oy;
    if (this.folge > 0) { const w = Math.atan2(kopfO.tx, kopfO.tz); this.fg ??= w; let d = w - this.fg; d = Math.atan2(Math.sin(d), Math.cos(d)); this.fg += d * zu(dt, 7); const sx = Math.sin(this.fg), sz = Math.cos(this.fg), hk = this.seiten < 0.95, a = sanft(this.folge), P = this.probe; P.position.set(kopfO.x - sx * (hk ? 1.65 : 1.5), hk ? 1.3 : 1.05, kopfO.z - sz * (hk ? 1.65 : 1.5)); P.up.set(0, 1, 0); P.lookAt(kopfO.x + sx * 0.62, 0.05, kopfO.z + sz * 0.62); c.position.lerp(P.position, a); c.quaternion.slerp(P.quaternion, a); fov += ((hk ? 72 : 60) - fov) * a; ox *= 1 - a; oy *= 1 - a; } else this.fg = null;
    if (this.ruettel > 0) { this.ruettel = Math.max(0, this.ruettel - dt * 2); c.position.x += Math.sin(t * 91) * 0.05 * this.ruettel ** 2; c.position.y += Math.sin(t * 77) * 0.04 * this.ruettel ** 2; }
    c.fov = fov; c.aspect = this.seiten; const W = 1000 * this.seiten; if (Math.abs(ox) + Math.abs(oy) > 0.001) c.setViewOffset(W, 1000, -ox * W / 2, oy * 500, W, 1000); else if (c.view?.enabled) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }

  // Rahmen aus den untersten Sprossen der Original-Leitern, mit ihren schwarzen Füßen. Bei offenem Feld steht dort ein Lichtvorhang.
  rahmenBauen() {
    const X = this.nx * Z / 2 + 0.075, B = this.nz * Z / 2 + 0.075, fest = this.rand !== 'offen', m = this.sprossen; let i = 0; if (fest) for (const [n, laengs, weg] of [[this.nz, true, X], [this.nx, false, B]]) for (const v of [-1, 1]) for (let j = 0; j < n; j++) { const a = (j - (n - 1) / 2) * Z; M.compose(laengs ? V.set(v * weg, 0, a) : V.set(a, 0, v * weg), Q.setFromAxisAngle(HOCH, laengs ? 0 : Math.PI / 2), S.set(1.15, 1.15, 0.95)); m.setMatrixAt(i, M); m.setColorAt(i++, WEISS); } m.count = i; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    this.vorhang.visible = !fest; if (!fest) { const p = [], u = [], ix = [], x = X - 0.055, z = B - 0.055, e = [[-x, -z], [x, -z], [x, z], [-x, z]]; let l = 0; e.forEach(([a, b], j) => { const [c, d] = e[(j + 1) % 4], m = Math.hypot(c - a, d - b), o = p.length / 3; p.push(a, 0, b, c, 0, d, c, 0.34, d, a, 0.34, b); u.push(l, 0, l + m, 0, l + m, 1, l, 1); l += m; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const g = this.vorhang.geometry; g.dispose(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); }
  }

  // ---------- Bild ----------
  eins(netz, m, f) { const i = netz.count; if (i >= netz.instanceMatrix.count) return; netz.count++; netz.setMatrixAt(i, m); netz.setColorAt(i, f || WEISS); }
  /** Ein Modul an einer festen Lage. auf: so weit steht seine Tür offen */
  setze(t, m, f, auf = 0, voll = true) { const a = this.art[t], s = voll ? a.voll : a.leicht; this.eins(s.rumpf, m, f); if (s.front) this.eins(s.front, M3.multiplyMatrices(m, a.auf(auf, M2)), f); }
  // Etwas auf dem Weg. Fährt es gerade durch den offenen Rand, wird es zweimal gezeichnet: hier hinaus, drüben hinein.
  aufWeg(u, s, hoehe, dreh, f) {
    const o = this.ort(u), q = Q.setFromAxisAngle(HOCH, Math.atan2(-o.tz, o.tx) - dreh), h = 0.42, B = this.nx * Z, H = this.nz * Z; M.compose(V.set(o.x, hoehe, o.z), q, S.setScalar(s)); f(M); if (this.rand === 'offen') { const e = M.elements, x = e[12], z = e[14], dx = o.cx < h - 0.5 ? B : o.cx > this.nx - 0.5 - h ? -B : 0, dz = o.cz < h - 0.5 ? H : o.cz > this.nz - 0.5 - h ? -H : 0; if (dx) { e[12] = x + dx; f(M); e[12] = x; } if (dz) { e[14] = z + dz; f(M); e[14] = z; } } return o;
  }
  // Volle Module mit jeder Schraube nur dort, wo man sie sehen kann
  nah(i) { return i < 45 && (this.b.stufe === 2 || (this.b.stufe && (this.folge > 0.02 || !!this.bau || !!this.um?.fuehrt))); }
  schein(x, z, f, stark = 1, gr = 1, schatten = 1, w = 0) { const i = this.lm.count; if (i >= MAX * 2) return; this.lm.count++; M3.compose(V.set(x, 0, z), Q.setFromAxisAngle(HOCH, w), S.set(gr, schatten, gr)); this.lm.setMatrixAt(i, M3); this.lm.setColorAt(i, C.copy(f).multiplyScalar(stark)); }

  bild(dt) {
    const uh = this.k - 0.5 + this.f, t = this.echt, laeuft = this.phase === 'lauf', n = this.koerper.length, alle = this.instanzen ||= [...this.art.flatMap(a => [a.voll.rumpf, a.voll.front, a.leicht.rumpf, a.leicht.front]), this.rohr, this.knoten, this.gold, this.wuerfel.gestell, ...this.wuerfel.scheiben].filter(Boolean); alle.forEach(m => { m.count = 0; }); this.lm.count = 0; const o = this.ort(uh);
    // Der Kopf ist ein Modul mit Tür nach vorn: Vor dem Futter geht sie auf, beim Zuschnappen zu
    const e = this.essen, dx = e ? this.wx(e.x) - o.x : 0, dz = e ? this.wz(e.z) - o.z : 0, weit = e ? Math.hypot(dx, dz) / Z : 99, vorn = (dx * o.tx + dz * o.tz) / Z, quer = Math.abs(dx * o.tz - dz * o.tx) / Z; let auf = laeuft && e && vorn > 0.2 && vorn < 3.2 && quer < 0.55 ? 0.85 * sanft((3.3 - vorn) / 1.8) : 0; if (this.phase === 'bums') auf = 0.5;
    if (this.schnapp > 0) { this.schnapp -= dt * 7; auf = 0; } this.maul += (auf - this.maul) * zu(dt, this.schnapp > 0 ? 42 : 14);

    if (!this.bau) {
      this.bisse = this.bisse.filter(b => (b.t += dt * 34) < n + 6); const wulst = i => { let w = 0; for (const b of this.bisse) w += Math.exp(-((i - b.t) ** 2) / 1.7); return Math.min(1.3, w); }, huepf = i => this.phase === 'bums' ? Math.max(0, Math.sin((this.bumsT * 9 - i * 0.55))) * 0.1 * Math.max(0, 1 - this.bumsT / 0.9) * (this.bumsT * 9 > i * 0.55 ? 1 : 0) : 0;
      const sk = GR * KOPF * this.bahn.eng(uh); this.aufWeg(uh, sk, MITTE * sk + huepf(0), Math.PI / 2 * -1, m => this.setze(1, m, this.kopfF, this.maul, this.b.stufe > 0)); const wk = Math.atan2(-o.tz, o.tx); this.schein(o.x, o.z, this.kopfF, 1, 1, 1, wk); for (const [d, l] of [[0.32, 1.5], [0.52, 0.8]]) this.schein(o.x + o.tx * d, o.z + o.tz * d, C.set(1, 0.95, 0.82).clone(), l * 0.8, 0.55, 0.001);
      for (let i = 0; i < n; i++) {
        const g = this.koerper[i], u = uh - 1 - i; if (g.g < 1 && (g.ab === undefined || t > g.ab)) g.g = Math.min(1, g.g + dt / 0.22); if (g.g <= 0.01) continue; const w = wulst(i + 1), s = Math.max(0.02, feder(g.g)) * GR * (1 + 0.09 * w) * this.bahn.eng(u), p = this.aufWeg(u, s, MITTE * s + huepf(i + 1), 0, m => this.setze(g.t, m, g.f, this.phase === 'bums' ? 0.35 * sanft(this.bumsT * 9 - i * 0.55) : 0.55 * w, this.nah(i))); this.schein(p.x, p.z, g.f, 1, 0.6 + 0.4 * Math.min(1, g.g), 1, Math.atan2(-p.tz, p.tx));
        // Kupplung: ein Rohr und ein Verbinder aus demselben Baukasten
        const kg = GR * Math.min(1, g.g); this.aufWeg(u + 0.5, kg, 0.072, 0, m => { this.eins(this.rohr, m); this.eins(this.knoten, M3.copy(m).scale(S.setScalar(2.1))); });
      }
    } else if (!this.bau.fertig) for (const [i, a] of this.bau.teile.entries()) {
      const x = klemm((this.bauT - a.ab) / 0.6), w = sanft(x), land = x >= 1 ? Math.max(0, 1 - (this.bauT - a.ab - 0.6) / 0.18) : 0, s = a.s + (this.bau.gr - a.s) * w; V.lerpVectors(a.p, a.z, w); V.y += Math.sin(x * Math.PI) * (0.55 + a.z.y * 0.35) - land * 0.012; V.z += Math.sin(x * Math.PI) * 0.7; const sx = V.x, sy = V.y, sz = V.z; this.setze(a.t, M.compose(V, Q.slerpQuaternions(a.q, EINS, w), S.setScalar(s)), a.f, 0, this.nah(i)); this.schein(sx, sz, a.f, 0.7 * (1 - klemm(sy / 2)), 1);
    } else for (const a of this.bau.teile) this.schein(a.z.x, a.z.z, a.f, 0.7 * (1 - klemm(a.z.y / 2)), 1.25);
    this.glasBild(dt, t);
    // Futter und goldener Verbinder
    const zi = this.bu.uZiel.value; if (e && !this.bau) { e.alt += dt; const nah = laeuft ? sanft((1.05 - weit) / 0.55) : 0, ein = klemm(e.alt / 0.35), gr = Math.max(0.01, feder(ein) * GR * (0.74 + 0.03 * Math.sin(t * 3)) * (1 - 0.75 * nah)), x = this.wx(e.x), z = this.wz(e.z); this.setze(e.t, M.compose(V.set(x, 0.16 + Math.sin(t * 2.6) * 0.022 - 0.05 * nah, z), Q.setFromAxisAngle(HOCH, t * 1.5), S.setScalar(gr)), e.f, 0.35 + 0.35 * Math.sin(t * 1.7), true); this.schein(x, z, e.f, 1.3 * ein, 0.85); zi.set(x, z, 0, ein); this.bu.uZF.value.copy(e.f); } else zi.w = Math.max(0, zi.w - dt * 4);
    const gt = this.goldT; if (gt) { gt.alt += dt; const knapp = gt.rest < 12 && Math.sin(t * 16) < -0.2 ? 0.55 : 1, x = this.wx(gt.x), z = this.wz(gt.z), y = 0.17 + Math.sin(t * 3.4) * 0.03; this.eins(this.gold, M.compose(V.set(x, y, z), Q.setFromEuler(new T.Euler(0.5, t * 2.4, 0.3)), S.setScalar(9.5 * sanft(gt.alt / 0.3) * knapp))); this.schein(x, z, GOLD, 1.7, 0.9, 0.2); if (Math.random() < dt * 14) this.spruehen(V.set(x, y, z), GOLD, 1, 0.7); }
    for (const m of alle) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } this.lm.instanceMatrix.needsUpdate = this.lm.instanceColor.needsUpdate = true; this.tr.bild(); for (const k of this.tr.l) if (k.art[0] === 'm') this.schein(k.p.x, k.p.z, k.f, 0.5, 0.8, klemm(1.2 - k.p.y * 2));

    // Licht der Ebene blendet weich über
    const li = LICHT[this.lichtNr], k = zu(dt, 1.8), bu = this.bu, echt = !!this.um; bu.uL.value.lerp(li.led, k); bu.uG.value.lerp(li.boden, k); bu.uN.value.lerp(li.nebel, k); this.szene.fog.color.copy(bu.uN.value); bu.uZeit.value = t; for (const w of bu.uW.value) w.z += dt; this.gegen.color.copy(bu.uL.value).lerp(WEISS, 0.35); this.uDimm.value.copy(bu.uL.value).lerp(WEISS, 0.72).multiplyScalar(this.bau ? 0.2 : 0.34); this.uRot.value = (0.62 + 0.38 * Math.sin(t * 4.2)) * (echt ? 1.8 : 1);
    if (this.boden.material !== (echt ? this.bodenE : this.bodenS)) this.boden.material = echt ? this.bodenE : this.bodenS; this.kulisse.visible = !echt; this.szene.fog.density = echt ? 0 : 0.02; for (const g of this.kulisse.children) if (g.userData.steht) g.visible = g.userData.nur === 'mit' ? this.folge > 0.3 : g.userData.nur === 'links' ? !this.demo : this.demo || this.folge > 0.3 || this.nx > this.nz;
    this.lichtEcht(dt); this.kamera(dt, o); this.funkenBild(dt);
    const r = this.b.r; r.setRenderTarget(this.lrt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.lsz, this.lk); r.setClearColor(echt ? 0 : 0x05070b, echt ? 0 : 1); r.setRenderTarget(null);
    const we = this.b.werte; we.tempo = this.folge * 0.35 * klemm(this.v / 10); we.zeit = this.phase === 'bums' && !this.gewonnen ? 0.35 * (1 - klemm(this.bumsT / 0.9)) : 0; we.treffer = this.ruettel * 0.9; we.blitz = 0; we.belichtung = 1; we.glanz = echt ? 0.45 : 0.6; we.rand = echt ? 0.12 : 0.5; this.b.zeichnen(this.szene, this.kam, dt);
  }
  // Im Kamerabild richtet sich das Licht nach dem Zimmer
  lichtEcht(dt) {
    const u = this.um, k = zu(dt, 3), l = this.li ||= { hell: 1, ton: new T.Color(1, 1, 1) }; u?.licht(dt); if (u && (!u.fuehrt || this.demo)) u.sicht(this.br, this.ho); l.hell += ((u?.hellZ ?? 1) - l.hell) * k; l.ton.lerp(u?.tonZ ? C.setRGB(...u.tonZ) : WEISS, k);
    this.sonne.intensity = 1.75 * l.hell; this.sonne.color.set(0xfff3e2).multiply(l.ton); this.himmel.intensity = 0.65 * l.hell; this.gegen.intensity = 0.9 * l.hell; for (const m of this.stoffe) m.envMapIntensity = 0.8 * l.hell;
  }
  /** Kamerabild als Umgebung an- oder abschalten. Mit dem Raum wechselt auch, was sich im Chrom spiegelt. */
  umgib(um) { this.um = um; this.raumSpiegeln(null); this.kamStart = true; this.passK = null; }
  raumSpiegeln(t) { for (const m of this.stoffe) m.envMap = t || this.szene.environment; }
  get masstab() { return GR; }
  glasBild(dt, t) {
    if (this.bau) return; for (const g of this.glaeser) { const p = this.glasOrt(g); if (g.weg) g.zu = (g.zu || 0) + dt * 4; const s = GR * 1.02 * Math.max(0.01, feder(klemm(g.alt / 0.4)) * (1 - klemm(g.zu || 0))), kipp = Math.sin(sanft(g.w) * Math.PI) * 0.07; if (g.zu >= 1) continue; Q.setFromAxisAngle(V.set(g.z - g.vz, 0, g.vx - g.x), kipp); M.compose(V.set(p.x, MITTE * s, p.z), Q, S.setScalar(s)); this.eins(this.wuerfel.gestell, M); this.eins(this.wuerfel.scheiben[g.art], M); this.schein(p.x, p.z, ROT, (2.8 + 1.3 * Math.sin(t * 4.2)) * klemm(g.alt / 0.4), 0.95, 0.75); }
  }
}
/** Lädt die Original-Bauteile einmal und baut daraus das Spiel */
export async function ladeSchlange(buehne, basis, ton, melde) { return new Schlange(buehne, await Original.laden(basis), ton, melde); }
