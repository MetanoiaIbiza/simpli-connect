// Spiel 3: Simpli Snake. Eine Schlange aus echten Modulen sammelt Module ein und wird am Ende selbst zum Möbel.
import * as T from '../lib/three.js';
import { STIMMUNGEN, SEG, Korridor } from './korridor.js';
import { farbe } from './teile.js';
import { Z, A, PFAD, MITTE, glied, kupplung, kopf, wegDaten, biegsam } from './glieder.js';

const klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sanft = t => { t = klemm(t); return t * t * (3 - 2 * t); }, zu = (dt, k) => 1 - Math.exp(-dt * k);
const RI = [[1, 0], [0, 1], [-1, 0], [0, -1]], WO = { rechts: 0, runter: 1, links: 2, hoch: 3 }, ARTEN = 'TKS', MAX = 420;
const ESSEN = ['gelb', 'blau', 'rot', 'gruen', 'weiss', 'orange'];
export const TEMPI = { gemuetlich: { v: 4.1, plus: 0.05, max: 7, mal: 1 }, normal: { v: 5.6, plus: 0.08, max: 10.5, mal: 1.5 }, schnell: { v: 7.6, plus: 0.1, max: 13, mal: 2 } };
// Jede Ebene bringt eigenes Licht: Lichtleiste, Boden, Regalwände
const LICHT = [
  { led: '#f2c200', boden: [0.0135, 0.017, 0.028], wand: { ...STIMMUNGEN[1], stark: 1.3, platte: [0.2, 0.21, 0.24], nebel: '#0b1220' } },
  { led: '#12b4ff', boden: [0.009, 0.019, 0.034], wand: { ...STIMMUNGEN[3], stark: 1.25, platte: [0.16, 0.2, 0.28], nebel: '#081426' } },
  { led: '#ff7a1c', boden: [0.026, 0.015, 0.013], wand: { ...STIMMUNGEN[2], stark: 0.85, platte: [0.5, 0.36, 0.26], nebel: '#1f110c' } },
  { led: '#2fd573', boden: [0.009, 0.022, 0.018], wand: { ...STIMMUNGEN[1], stark: 1.2, platte: [0.15, 0.24, 0.2], warm: [0.82, 1.02, 0.84], nebel: '#081812' } },
  { led: '#ff3a4e', boden: [0.024, 0.011, 0.018], wand: { ...STIMMUNGEN[3], stark: 1.25, platte: [0.27, 0.17, 0.2], warm: [1.08, 0.78, 0.8], nebel: '#1a0a12' } },
].map(l => ({ ...l, led: new T.Color(l.led), boden: new T.Color(...l.boden) }));
const M = new T.Matrix4(), M2 = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), C = new T.Color(), HOCH = new T.Vector3(0, 1, 0), RECHTS = new T.Vector3(1, 0, 0);

export class Schlange {
  constructor(buehne, regal, ton, melde = () => {}) {
    Object.assign(this, { b: buehne, regal, ton, melde, szene: new T.Scene(), kam: new T.PerspectiveCamera(36, 1, 0.05, 60), probe: new T.PerspectiveCamera(36, 1, 0.1, 60), weg: wegDaten(), echt: 0, lichtNr: 0, ansicht: 'oben', folge: 0, ruhig: matchMedia('(prefers-reduced-motion: reduce)').matches });
    this.halle(); this.netze(); this.lichtbild(); this.funken(); this.beiGroesse(buehne.breite, buehne.hoehe); this.start({ demo: true });
  }

  // ---------- Kulisse ----------
  halle() {
    const k = this.korridor = new Korridor(this.b, this.regal, { sicht: 12 }); k.stimmung(LICHT[0].wand, 1); this.szene.add(k.gruppe); for (const m of [k.bodenM, k.deckeM, k.endeM]) k.gruppe.remove(m);
    this.szene.fog = new T.FogExp2(LICHT[0].wand.nebel, 0.022); this.szene.environment = this.b.umgebung(() => this.studio(), 'schlange'); this.szene.environmentIntensity = 1; for (const { fl } of k.sorten) if (fl.emissive) { fl.envMap = this.szene.environment; fl.envMapIntensity = 1; }
    this.sonne = new T.DirectionalLight(0xfff3e2, 2.3); this.sonne.position.set(-2.4, 5, 2.2); this.szene.add(this.sonne, this.sonne.target, new T.HemisphereLight(0xdfe9ff, 0x2a2620, 0.8));
    const sp = this.b.spiegel, u = this.bu = { uSp: { value: sp ? sp.rt.texture : null }, uM: { value: sp ? sp.matrix : new T.Matrix4() }, uMit: { value: sp ? 1 : 0 }, uLi: { value: null }, uF: { value: new T.Vector2(1, 1) }, uG: { value: new T.Color(LICHT[0].boden) }, uL: { value: new T.Color(LICHT[0].led) }, uN: { value: new T.Color(LICHT[0].wand.nebel) }, uW: { value: [0, 1, 2].map(() => new T.Vector4(0, 0, 9, 0)) }, uWF: { value: [0, 1, 2].map(() => new T.Color()) }, uZiel: { value: new T.Vector4(0, 0, 0, 0) }, uZF: { value: new T.Color() }, uZeit: { value: 0 }, uAuf: { value: 0 }, uWeit: { value: 8 } };
    this.boden = new T.Mesh(new T.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 w; varying vec4 s; uniform mat4 uM; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; s=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; varying vec4 s; uniform sampler2D uSp,uLi; uniform float uMit,uZeit,uAuf,uWeit; uniform vec2 uF; uniform vec3 uG,uL,uN,uZF; uniform vec4 uZiel; uniform vec4 uW[3]; uniform vec3 uWF[3];
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); } float glocke(float x){ return exp(-x*x); }
        void main(){ vec3 v=normalize(cameraPosition-w); float fr=.045+.955*pow(1.-clamp(v.y,0.,1.),4.5); vec2 q=w.xz; float d=max(abs(q.x)-uF.x,abs(q.y)-uF.y),innen=smoothstep(.004,-.004,d);
          vec4 li=texture(uLi,q/(uF+LRAND)*.5*vec2(1.,-1.)+.5); li*=smoothstep(0.,-.1,max(abs(q.x)-uF.x,abs(q.y)-uF.y)-LRAND+.02);
          vec2 z=(q+uF)/ZELLE,g=abs(fract(z+.5)-.5)*ZELLE; float e=length(fwidth(q))*.7,l=max(smoothstep(.0035+e,.0035-e*.3,g.x),smoothstep(.0035+e,.0035-e*.3,g.y))*innen; l*=clamp(.0055/max(e,.0025),.35,1.);
          vec2 f=floor(z); float feld=mod(f.x+f.y,2.); vec3 c=uG*mix(.62,1.25+.35*feld,innen);
          vec2 m=abs(fract(z)-.5); float punkt=smoothstep(.036,.022,length(fract(z+.5)-.5))*innen;
          c+=uL*(l*.05+punkt*.09);
          c*=1.-.82*li.a; c+=li.rgb*(.15+l*1.1+punkt*1.6)*(1.-.75*li.a);
          for(int i=0;i<3;i++){ float r=length(q-uW[i].xy),a=uW[i].z; float ring=glocke((r-a*3.4)*5.5)*uW[i].w*max(0.,1.-a/1.15); c+=uWF[i]*ring*(.07+l*1.5+punkt*2.)*mix(smoothstep(1.6,0.,d)*.6,1.,innen); }
          if(uZiel.w>.001){ float r=length(q-uZiel.xy),p=fract(uZeit*.8); c+=uZF*uZiel.w*(.32*exp(-r*r*34.)+.55*glocke((r-.15-.13*p)*42.)*(1.-p)+.5*glocke((r-.155)*70.)); }
          if(uMit>.5){ vec2 x=s.xy/s.w; vec3 b=vec3(0.); float j=h(gl_FragCoord.xy)*6.28; float rau=mix(1.9,.7,innen); for(int i=0;i<4;i++){ float a=j+float(i)*1.5708; b+=min(textureLod(uSp,x+vec2(cos(a),sin(a))*.0022*rau,rau).rgb,vec3(2.2)); } c+=b*.25*mix(innen>.5?.3:.2,1.,fr); }
          float leiste=smoothstep(.016+e,.011,abs(d-.024)); c+=uL*leiste*mix(1.6,2.4,uAuf)*(1.+.25*uAuf*sin(uZeit*5.+(q.x+q.y)*6.)); c+=uL*.17*exp(-abs(d-.02)*7.)*(1.-.7*li.a);
          float rr=max(abs(q.x),abs(q.y)); gl_FragColor=vec4(mix(c,uN,smoothstep(uWeit*.55,uWeit,rr)*.85),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`.replaceAll('LRAND', '0.38').replaceAll('ZELLE', Z.toFixed(3)) })); this.szene.add(this.boden);
  }
  // Fotostudio, das sich in Lack und Chrom spiegelt: große Lichtwannen über einem dunklen Raum
  studio() {
    const s = new T.Scene(), t = (b, h, x, y, z, f, rx = 0, ry = 0) => { const m = new T.Mesh(new T.PlaneGeometry(b, h), new T.MeshBasicMaterial({ color: new T.Color(...f), side: T.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); s.add(m); }, P = Math.PI / 2;
    const raum = new T.Mesh(new T.BoxGeometry(20, 12, 20), new T.MeshBasicMaterial({ color: new T.Color(0.05, 0.058, 0.08), side: T.BackSide })); s.add(raum);
    t(2.2, 9, -3.4, 5.5, 0, [7, 6.6, 6], P); t(1.1, 9, 0.6, 5.5, 0, [5, 5.2, 5.6], P); t(2.6, 9, 4.6, 5.5, 0, [2.2, 2.6, 3.4], P); t(20, 3.4, 0, 0.8, -9.5, [0.9, 0.8, 0.65]); t(9, 1.1, 0, 3.6, 9.4, [3.4, 3.2, 3]); t(14, 2.5, -9.5, 0.8, 0, [0.4, 0.6, 1], 0, P); t(14, 2.5, 9.5, 0.8, 0, [0.9, 0.55, 0.3], 0, P); t(20, 20, 0, -5.5, 0, [0.02, 0.024, 0.035], P);
    return s;
  }
  // Regalwände rund um das Feld. Die Wand, hinter der die Kamera steht, bleibt weg.
  waende(maske) {
    const X = this.hx, B = this.hzB, F = this.hzF, key = maske + '|' + X + '|' + B; if (this.maske === key) return; this.maske = key; const n = [0, 0, 0], st = [Math.round(2 * X / SEG), Math.round((B + F) / SEG)];
    for (let w = 0; w < 4; w++) { if (!(maske >> w & 1)) continue; for (let i = 0; i < st[w % 2]; i++) for (let e = 0; e < 2; e++) { const v = (w * 4 + i * 2 + e + (i >> 1)) % 3; if (n[v] >= 28) continue; M.makeRotationY(w * Math.PI / 2); M.setPosition(w === 0 ? -X + i * SEG : w === 1 ? -X : w === 2 ? X - i * SEG : X, e * 2.73, w === 0 ? -B : w === 1 ? F - i * SEG : w === 2 ? F : -B + i * SEG); for (const t of this.korridor.sorten[v].teile) t.setMatrixAt(n[v], M); n[v]++; } }
    this.korridor.sorten.forEach((s, v) => s.teile.forEach(t => { t.count = n[v]; t.instanceMatrix.needsUpdate = true; }));
  }
  // Im Boden spiegeln sich die Regale nur schwach, damit das Feld ruhig bleibt und die Schlange klar zu sehen ist
  spiegelDaten() {
    const k = this.korridor, chrom = k.chrom.color.clone(), dimmen = an => { const f = an ? 0.2 : 5; k.led.color.multiplyScalar(an ? 0.04 : 25); for (const { fl, di } of k.sorten) { if (fl.emissive) { fl.emissiveIntensity *= f; fl.envMapIntensity = an ? 0.05 : 1; fl.roughness = an ? 1 : 0.36; } else fl.color.multiplyScalar(f); di.color.multiplyScalar(f); } if (an) k.chrom.color.setRGB(0.12, 0.13, 0.15); else k.chrom.color.copy(chrom); };
    return { boden: this.boden, verstecken: [this.boden, this.fM], dimmen };
  }

  netze() {
    const st = this.b.stufe, P = st === 2 ? T.MeshPhysicalMaterial : T.MeshStandardMaterial, lk = st === 2 ? { clearcoat: 0.7, clearcoatRoughness: 0.12 } : {};
    const lack = () => new P({ roughness: 0.4, envMapIntensity: 0.62, vertexColors: true, ...lk }), chrom = () => new T.MeshStandardMaterial({ color: '#e3e8ef', metalness: 1, roughness: 0.14, envMapIntensity: 1.25, vertexColors: true });
    const u = this.weg.u, lb = biegsam(lack(), u), cb = biegsam(chrom(), u);
    const mach = (g, m, n, bunt) => { const x = new T.InstancedMesh(g, m, n); x.frustumCulled = false; x.count = 0; x.instanceMatrix.setUsage(T.DynamicDrawUsage); for (const [k, w] of [['aS', 4], ['aK', 2]]) { const a = new T.InstancedBufferAttribute(new Float32Array(n * w), w); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } if (bunt) x.setColorAt(0, C.set(1, 1, 1)); this.szene.add(x); return x; };
    this.gl = [...ARTEN].map(t => { const g = glied(t, st); return [mach(g.lack, lb, MAX, true), mach(g.chrom, cb, MAX)]; }); this.glE = st ? [...ARTEN].map(t => { const g = glied(t, 0); return [mach(g.lack, lb, MAX, true), mach(g.chrom, cb, MAX)]; }) : this.gl; this.kp = mach(kupplung(), cb, MAX * 2);
    const k = kopf(); this.ko = [mach(k.lack, biegsam(lack(), u, true), 2, true), mach(k.chrom, biegsam(chrom(), u, true), 2), mach(k.detail, biegsam(new P({ roughness: 0.22, envMapIntensity: 1, vertexColors: true, ...lk }), u, true), 2)];
    this.gold = new T.Mesh(this.regal.verbinder, new T.MeshStandardMaterial({ color: '#ffd23c', metalness: 1, roughness: 0.18, envMapIntensity: 1.8, emissive: '#6a4600', emissiveIntensity: 0.7 })); this.gold.visible = false; this.szene.add(this.gold); this.regal.verbinder.computeBoundingSphere(); this.goldG = 0.125 / this.regal.verbinder.boundingSphere.radius;
    // Rahmen aus Rohren und Verbindern. Bei offenem Feld steht dort ein Lichtvorhang.
    this.cr = new T.MeshStandardMaterial({ color: '#e3e8ef', metalness: 1, roughness: 0.16, envMapIntensity: 1.2 }); const inst = (g, n) => { const x = new T.InstancedMesh(g, this.cr, n); x.frustumCulled = false; x.count = 0; this.szene.add(x); return x; };
    this.rohre = inst(new T.CylinderGeometry(1, 1, 1, 12, 1), 90); this.knoten = inst(this.regal.verbinder, 90);
    this.vorhang = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uL: this.bu.uL, uZeit: this.bu.uZeit }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform vec3 uL; uniform float uZeit; void main(){ float a=pow(clamp(1.-u.y,0.,1.),2.4)*(.75+.25*sin(u.x*9.+uZeit*3.)*sin(u.x*23.-uZeit*2.)); gl_FragColor=vec4(uL*a*.55,1.); }' })); this.vorhang.frustumCulled = false; this.szene.add(this.vorhang);
  }

  // Draufsicht in klein: Der Boden bekommt daraus weiche Schatten und den Farbschein der Module
  lichtbild() {
    this.lrt = new T.WebGLRenderTarget(256, 256, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); this.bu.uLi.value = this.lrt.texture; this.lsz = new T.Scene(); this.lk = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 10); this.lk.position.y = 5; this.lk.up.set(0, 0, -1); this.lk.lookAt(0, 0, 0);
    this.lm = new T.InstancedMesh(new T.PlaneGeometry(Z * 3.4, Z * 3.4).rotateX(-Math.PI / 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor, vertexShader: 'varying vec2 u; varying vec3 f; varying float sch; void main(){ u=(uv*2.-1.)*1.7; f=instanceColor; sch=instanceMatrix[1][1]; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying vec3 f; varying float sch; void main(){ float r=length(u); vec2 d=abs(u)-.3; float k=length(max(d,0.)); gl_FragColor=vec4(f*(.42*exp(-r*r*2.1)*smoothstep(1.7,1.,r)),.92*sch*smoothstep(.42,.0,k)); }' }), MAX + 4);
    this.lm.frustumCulled = false; this.lm.setColorAt(0, C.set(1, 1, 1)); this.lsz.add(this.lm);
  }
  funken() {
    const n = this.fMax = 160, g = new T.BufferGeometry(); this.fP = new Float32Array(n * 3); this.fA = new Float32Array(n * 4); g.setAttribute('position', new T.BufferAttribute(this.fP, 3)); g.setAttribute('art', new T.BufferAttribute(this.fA, 4));
    this.fM = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { h: { value: 700 } }, vertexShader: 'attribute vec4 art; varying vec3 a; uniform float h; void main(){ a=art.rgb; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=art.w*h*.06/max(.4,-p.z); }', fragmentShader: 'varying vec3 a; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(a*pow(max(0.,1.-d),2.)*2.4,1.); }' })); this.fM.frustumCulled = false; this.szene.add(this.fM); this.fL = [];
  }
  spruehen(p, f, n, w) { for (let i = 0; i < n; i++) { if (this.fL.length >= this.fMax) this.fL.shift(); this.fL.push({ p: p.clone(), v: new T.Vector3(Math.random() - 0.5, Math.random() * 0.9 + 0.1, Math.random() - 0.5).normalize().multiplyScalar(w * (0.35 + Math.random())), f, t: 0, d: 0.4 + Math.random() * 0.5, g: 0.4 + Math.random() * 0.9 }); } }
  funkenBild(dt) { this.fL = this.fL.filter(x => (x.t += dt) < x.d); this.fL.forEach((x, i) => { x.v.y -= dt * 5; x.p.addScaledVector(x.v, dt); if (x.p.y < 0.02) { x.p.y = 0.02; x.v.y *= -0.4; } const a = 1 - x.t / x.d; x.p.toArray(this.fP, i * 3); this.fA.set([x.f.r * a, x.f.g * a, x.f.b * a, x.g], i * 4); }); const g = this.fM.geometry; g.setDrawRange(0, this.fL.length); g.attributes.position.needsUpdate = g.attributes.art.needsUpdate = true; this.fM.material.uniforms.h.value = this.b.ph || 700; }
  welle(x, z, f, stark = 1) { const i = this.welleNr = ((this.welleNr ?? -1) + 1) % 3; this.bu.uW.value[i].set(x, z, 0, stark); this.bu.uWF.value[i].copy(f); }

  beiGroesse(w, h) { this.br = w; this.ho = h; this.seiten = w / h; this.passK = null; }

  // ---------- Runde ----------
  start({ tempo = 'normal', rand = 'fest', farbe: f = 'gruen', demo = false } = {}) {
    const hochkant = this.seiten < 0.95; Object.assign(this, { nx: hochkant ? 11 : 17, nz: hochkant ? (this.seiten < 0.52 ? 18 : this.seiten < 0.62 ? 16 : 14) : 11, demo, t: TEMPI[tempo], tempoName: tempo, rand, farbName: f, kopfF: farbe(f), phase: 'lauf', gesammelt: 0, punkte: 0, serie: 0, serieMax: 0, schritte: 0, letzterBiss: -99, ebene: 1, wartend: [], bisse: [], maul: 0, zunge: 0, ruettel: 0, hub: 0, folge: 0, lid: 1, lidT: 2, bieg: 1, essen: null, goldT: null, bau: null, wartet: demo ? 0 : 0.5, blick: new T.Vector2(), fL: [] });
    this.k = PFAD * 2; this.f = 0; this.zellen = []; this.koerper = []; this.weg.u.uBieg.value = 1; this.weg.u.uMisch.value.set(-1, 1);
    const L = 4, x0 = hochkant ? 3 : 5, z0 = this.nz >> 1; this.ro = 0; for (let i = L + 1; i >= 0; i--) this.zelle(this.k - i, x0 - i, z0, 0, 0); this.zelle(this.k + 1, x0 + 1, z0, 0, 0); for (let i = 0; i < L - 1; i++) this.koerper.push({ f: farbe(['gelb', 'weiss', 'blau'][i % 3]), t: i % 3, g: 1 });
    this.hx = Math.ceil((this.nx * Z / 2 + 0.75) * 2 / SEG) * SEG / 2; this.hzB = this.nz * Z / 2 + 0.95; this.hzF = Math.ceil((this.nz * Z + 2.2) / SEG) * SEG - this.hzB; this.maske = null; this.bu.uF.value.set(this.nx * Z / 2, this.nz * Z / 2); this.bu.uWeit.value = Math.max(this.hx, this.hzB) + 2.4; this.bu.uAuf.value = rand === 'offen' ? 1 : 0; for (const w of this.bu.uW.value) w.w = 0;
    this.rahmenBauen(); this.lk.left = -(this.lk.right = this.nx * Z / 2 + 0.38); this.lk.bottom = -(this.lk.top = this.nz * Z / 2 + 0.38); this.lk.updateProjectionMatrix();
    if (this.demo) { this.lichtNr = 0; } else { this.lichtNr = 0; this.ton.halt(); } this.passK = null; this.kamStart = !this.kamDa; this.kamDa = true; this.neuesEssen(); this.stand();
  }
  stand() { if (!this.demo) this.melde('stand', { punkte: this.punkte, laenge: this.koerper.length + 1, serie: this.serie, ebene: this.ebene }); }
  get v() { return this.demo ? 5.2 : Math.min(this.t.max, this.t.v + this.gesammelt * this.t.plus); }

  // Der Weg: Jede Zelle kennt ihre Mitte, die Richtung hinein und die Richtung hinaus
  zelle(i, x, z, ein, aus) { const o = (i % PFAD) * 4, d = this.weg.d; this.zellen[i % PFAD] = { x, z, ein, aus }; d[o] = this.wx(x); d[o + 1] = this.wz(z); d[o + 2] = ein; d[o + 3] = aus; this.weg.t.needsUpdate = true; }
  z(i) { return this.zellen[i % PFAD]; }
  wx(x) { return (x - (this.nx - 1) / 2) * Z; } wz(z) { return (z - (this.nz - 1) / 2) * Z; }
  weiter(c, r) { let x = c.x + RI[r][0], z = c.z + RI[r][1]; if (this.rand === 'offen') { x = (x + this.nx) % this.nx; z = (z + this.nz) % this.nz; } return { x, z, da: x >= 0 && z >= 0 && x < this.nx && z < this.nz }; }
  drehe(r) { const c = this.z(this.k); this.zelle(this.k, c.x, c.z, c.ein, r); const n = this.weiter(c, r); this.zelle(this.k + 1, n.x, n.z, r, r); this.ro = r; }
  // Dasselbe wie im Grafikchip: Ort und Fahrtrichtung zu einer Stelle auf dem Weg
  ort(u, k = Math.floor(u + 0.5)) {
    const c = this.z(k), a = RI[c.ein], b = RI[c.aus], f = u - k + 0.5; let px = this.wx(c.x) + a[0] * (f - 0.5) * Z, pz = this.wz(c.z) + a[1] * (f - 0.5) * Z, tx = a[0], tz = a[1];
    if (c.ein !== c.aus) { const g = klemm(f), w = g * Math.PI / 2, r = Z / 2, co = Math.cos(w), si = Math.sin(w), dx = a[0] * co + b[0] * si, dz = a[1] * co + b[1] * si, mi = this.weg.u.uMisch.value, m = Math.abs(k % PFAD - mi.x) < 0.5 ? mi.y : 1, qx = this.wx(c.x) + (b[0] - a[0]) * r - b[0] * r * co + a[0] * r * si + dx * (f - g) * Z, qz = this.wz(c.z) + (b[1] - a[1]) * r - b[1] * r * co + a[1] * r * si + dz * (f - g) * Z; px += (qx - px) * m; pz += (qz - pz) * m; tx += (dx - tx) * m; tz += (dz - tz) * m; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; }
    return { x: px, z: pz, tx, tz };
  }
  besetzt(x, z, bis = this.koerper.length) { for (let i = 0; i < bis; i++) { const c = this.z(this.k - i); if (c.x === x && c.z === z) return true; } return false; }
  gesperrt(c = this.z(this.k), r = c.aus) { const n = this.weiter(c, r); return !n.da || this.besetzt(n.x, n.z); }

  neuesEssen() {
    const frei = []; for (let z = 0; z < this.nz; z++) for (let x = 0; x < this.nx; x++) if (!this.besetzt(x, z, this.koerper.length + 2) && !(this.goldT && this.goldT.x === x && this.goldT.z === z)) { const n = this.z(this.k + 1); if (!(n.x === x && n.z === z)) frei.push([x, z]); }
    if (!frei.length) { this.essen = null; return this.aus(true); } let f; do f = ESSEN[Math.floor(Math.random() * ESSEN.length)]; while (f === this.essenF); this.essenF = f; const [x, z] = frei[Math.floor(Math.random() * frei.length)]; this.essen = { x, z, f: farbe(f), t: Math.floor(Math.random() * 3), alt: 0 };
    return frei;
  }

  // ---------- Eingaben ----------
  lenke(was) {
    if (this.phase !== 'lauf') return; const letzte = this.wartend.length ? this.wartend[this.wartend.length - 1] : this.z(this.k).aus; let r = WO[was];
    if (this.ansicht === 'folgen') { if (was !== 'links' && was !== 'rechts') return; r = (letzte + (was === 'rechts' ? 1 : 3)) % 4; }
    if (this.wartet > 0) this.wartet = 0; if ((r - letzte + 4) % 2 === 0 || this.wartend.length > 2) return; this.wartend.push(r); this.nimm(); if (!this.demo) this.ton.spiel('klick', { laut: 0.3, rate: 0.8 + Math.random() * 0.1 });
  }
  nimm() {
    if (!this.wartend.length) return; const c = this.z(this.k); if (c.ein !== c.aus) return; const zuSpaet = this.gesperrt() ? 0.56 : 0.36; if (this.f > zuSpaet) return;
    const r = this.wartend.shift(); if ((r - c.ein + 4) % 2 === 0) return this.nimm(); this.weg.u.uMisch.value.set(this.k % PFAD, this.f < 0.04 ? 1 : 0); this.drehe(r);
  }
  faerbe(f) { this.farbName = f; this.kopfF = farbe(f); }
  wechsleAnsicht() { this.ansicht = this.ansicht === 'oben' ? 'folgen' : 'oben'; this.ton.spiel('wusch', { laut: 0.25, rate: 1.1 }); return this.ansicht; }

  // ---------- Zeitschritt ----------
  tick(dtE) {
    const dt = Math.min(dtE, 0.05); this.echt += dt;
    if (this.phase === 'lauf') { if (this.wartet > 0) this.wartet -= dt; else this.fahre(dt); if (!this.demo) { const bpm = 100 + Math.min(8, this.ebene) * 5; this.takt = (this.takt || 0) + dt * bpm / 60; this.ton.folgen(this.takt, bpm / 60, klemm(0.16 + this.ebene * 0.1 + this.gesammelt * 0.008)); } }
    if (this.phase === 'bums') { this.bumsT += dt; if (this.bumsT > (this.demo ? 0.8 : 0.95)) this.bauen(); }
    if (this.phase === 'bau' || this.phase === 'ende') this.bauTick(dt);
    this.bild(dt); if (this.folge > 0.02 && this.phase === 'lauf') this.melde('karte', this);
  }
  fahre(dt) {
    const mi = this.weg.u.uMisch.value; mi.y = Math.min(1, mi.y + dt / 0.065); let rest = this.v * dt;
    while (rest > 0 && this.phase === 'lauf') {
      const s = Math.min(rest, 0.2); rest -= s; this.f += s; this.nimm();
      if (this.f >= 0.57 && this.gesperrt()) { this.f = 0.57; return this.aus(); }
      if (this.f >= 1) { this.f -= 1; this.k++; this.schritte++; const c = this.z(this.k); this.drehe(c.ein); if (this.demo) this.denke(); this.nimm(); if (this.goldT && --this.goldT.rest <= 0) this.goldT = null; }
      if (this.f >= 0.05 && this.gebissen !== this.k) { this.gebissen = this.k; this.beiss(); }
    }
  }
  beiss() {
    const c = this.z(this.k), e = this.essen, w = { x: this.wx(c.x), z: this.wz(c.z) };
    if (this.goldT && this.goldT.x === c.x && this.goldT.z === c.z) { const plus = 50 + 5 * Math.round(this.goldT.rest / 4); this.goldT = null; this.punkte += plus; C.set('#ffd23c'); this.welle(w.x, w.z, C, 1.5); this.spruehen(V.set(w.x, 0.25, w.z), C.clone(), 40, 2.4); if (!this.demo) { [1.5, 1.88, 2.24, 3].forEach((r, i) => this.ton.spiel('rohrhoch', { laut: 0.34, rate: r, wann: (this.ton.ctx?.currentTime || 0) + i * 0.07, hall: 0.5 })); this.melde('plus', { plus, gold: true, ...this.schirm(w.x, 0.4, w.z) }); this.stand(); } }
    if (!e || e.x !== c.x || e.z !== c.z) return;
    this.gesammelt++; this.serie = this.schritte - this.letzterBiss <= this.nx + 5 ? this.serie + 1 : 1; this.serieMax = Math.max(this.serieMax, this.serie); this.letzterBiss = this.schritte; const plus = Math.round(10 * this.t.mal * Math.min(5, 1 + (this.serie - 1) * 0.5)); this.punkte += plus;
    this.koerper.push({ f: e.f, t: e.t, g: 0, ab: this.echt + 0.12 + this.koerper.length / 34 }); this.bisse.push({ t: 0, f: e.f }); this.welle(w.x, w.z, e.f, 1); this.spruehen(V.set(w.x, 0.2, w.z), e.f, 18, 1.7); this.schnapp = 1;
    if (!this.demo) { const p = [1, 1.125, 1.25, 1.5, 1.6875, 2, 2.25, 2.5][Math.min(7, this.serie - 1)]; this.ton.spiel('einrasten', { laut: 0.55, rate: 0.95 }); this.ton.spiel('rohrhoch', { laut: 0.34, rate: p, hall: 0.4 }); this.ton.spiel('bumm', { laut: 0.3, rate: 1.5 }); navigator.vibrate?.(12); this.melde('plus', { plus, ...this.schirm(w.x, 0.4, w.z) }); }
    if (this.demo && this.koerper.length > 26) return this.aus();
    const neu = 1 + Math.floor(this.gesammelt / 7); if (neu !== this.ebene) { this.ebene = neu; this.lichtNr = (neu - 1) % LICHT.length; if (!this.demo) { this.ton.spiel('schiene', { laut: 0.7 }); this.melde('ebene', neu); } this.welle(0, 0, LICHT[this.lichtNr].led, 1.3); }
    const frei = this.neuesEssen(); if (frei && frei.length > 12 && this.gesammelt % 5 === 0) { let g; do g = frei[Math.floor(Math.random() * frei.length)]; while (g[0] === this.essen.x && g[1] === this.essen.z); this.goldT = { x: g[0], z: g[1], rest: 44, alt: 0 }; } this.stand();
  }
  schirm(x, y, z) { V.set(x, y, z).project(this.kam); return { x: (V.x + 1) / 2, y: (1 - V.y) / 2 }; }

  aus(gewonnen = false) {
    this.phase = 'bums'; this.bumsT = 0; this.gewonnen = gewonnen; this.goldT = null; const o = this.ort(this.k - 0.5 + this.f); C.set('#ffffff'); this.spruehen(V.set(o.x + o.tx * 0.17, 0.2, o.z + o.tz * 0.17), C.clone(), 34, 2.6); this.ruettel = this.ruhig ? 0.2 : 1; this.welle(o.x, o.z, gewonnen ? LICHT[this.lichtNr].led : C.set('#ff3a30'), 1.6);
    if (!this.demo) { this.ton.halt(); this.ton.spiel(gewonnen ? 'schiene' : 'stoss', { laut: 0.85 }); navigator.vibrate?.([40, 50, 70]); this.melde('bums', {}); }
  }

  // ---------- Schluss: Aus der Schlange wird ein Möbel ----------
  bauen() {
    const n = this.koerper.length, sp = klemm(Math.ceil(Math.sqrt(n * 1.9)), 1, this.seiten < 1 ? 6 : 12), re = Math.ceil(n / sp), auf = new T.Quaternion().setFromAxisAngle(RECHTS, Math.PI / 2); this.phase = 'bau'; this.bauT = 0; this.bau = { n, sp, re, teile: [], klang: 0, dauer: Math.min(2.4, 0.35 + n * 0.085) }; const uh = this.k - 0.5 + this.f;
    const lage = u => { const o = this.ort(u); return { p: new T.Vector3(o.x, MITTE, o.z), q: new T.Quaternion().setFromAxisAngle(HOCH, Math.atan2(o.tx, o.tz)) }; };
    this.koerper.forEach((g, i) => { const j = n - 1 - i, x = j % sp, y = Math.floor(j / sp), breit = y === re - 1 && n % sp ? n % sp : sp; this.bau.teile.push({ ...lage(uh - 1 - i), z: new T.Vector3((x - (sp - 1) / 2) * Z, (y + 0.5) * Z + 0.03, 0), zq: auf, ab: j / Math.max(1, n - 1) * (this.bau.dauer - 0.35), f: g.f, t: g.t, breit }); });
    const letzte = n % sp || sp, k = lage(uh); this.bau.kopf = { ...k, p: k.p.setY(0), z: new T.Vector3(((letzte - 1) - (sp - 1) / 2) * Z, re * Z + 0.045, 0), zq: new T.Quaternion(), ab: this.bau.dauer - 0.2 }; this.essen = null; this.passK = null;
    if (!this.demo) this.melde('ende', { punkte: this.punkte, n: n + 1, gesammelt: this.gesammelt, serie: this.serieMax, gewonnen: this.gewonnen, tempo: this.tempoName, rand: this.rand });
  }
  bauTick(dt) {
    this.bauT += dt; const b = this.bau, fertig = b.teile.filter(t => this.bauT > t.ab + 0.55).length; if (fertig > b.klang) { if (!this.demo) this.ton.spiel('einrasten', { laut: 0.4, rate: 0.75 + 0.6 * fertig / b.n }); b.klang = fertig; if (fertig === b.n && !this.demo) this.ton.spiel('rohrhoch', { laut: 0.35, rate: 1.5, hall: 0.6 }); }
    if (this.phase === 'bau' && this.bauT > b.dauer + 0.8) this.phase = 'ende'; if (this.demo && this.bauT > b.dauer + 4.5) this.start({ demo: true, rand: this.rand, farbe: this.farbName });
  }

  // ---------- Vorführung: sucht den kürzesten Weg, sonst den größten freien Platz ----------
  denke() {
    const c = this.z(this.k), nx = this.nx, nz = this.nz, zu0 = new Uint8Array(nx * nz); for (let i = 0; i < this.koerper.length; i++) { const q = this.z(this.k - i); zu0[q.z * nx + q.x] = 1; }
    const flut = (x, z, ziel) => { const s = new Int16Array(nx * nz).fill(-1), q = [z * nx + x]; s[q[0]] = 0; for (let i = 0; i < q.length; i++) { const p = q[i], a = { x: p % nx, z: Math.floor(p / nx) }; if (ziel && a.x === ziel.x && a.z === ziel.z) return { weit: s[p], platz: 999 }; for (let r = 0; r < 4; r++) { const n = this.weiter(a, r), o = n.z * nx + n.x; if (n.da && !zu0[o] && s[o] < 0) { s[o] = s[p] + 1; q.push(o); } } } return { weit: 999, platz: q.length }; };
    let best = null; for (const r of [c.ein, (c.ein + 1) % 4, (c.ein + 3) % 4]) { const n = this.weiter(c, r); if (!n.da || zu0[n.z * nx + n.x]) continue; const w = flut(n.x, n.z, this.essen), g = w.weit < 999 ? w.weit : 2000 - w.platz; if (!best || g < best.g) best = { g, r }; }
    if (best && best.r !== c.ein) { this.weg.u.uMisch.value.set(this.k % PFAD, 1); this.drehe(best.r); }
  }

  // ---------- Kamera ----------
  // Sucht den Abstand, bei dem alle Punkte in den freien Teil des Bildes passen (l, r, o, u: Rand in Pixeln)
  passe(punkte, ziel, neig, gier, fov, { l, r, o, u }) {
    const c = this.probe, w = this.br, h = this.ho; c.fov = fov; c.aspect = this.seiten; c.updateProjectionMatrix(); const x0 = -1 + 2 * l / w, x1 = 1 - 2 * r / w, y0 = -1 + 2 * u / h, y1 = 1 - 2 * o / h, ri = new T.Vector3(Math.sin(gier) * Math.cos(neig), Math.sin(neig), Math.cos(gier) * Math.cos(neig)); let a = 1, b = 40, g;
    const mass = D => { c.position.copy(ziel).addScaledVector(ri, D); c.lookAt(ziel); c.updateMatrixWorld(); let xa = 9, xb = -9, ya = 9, yb = -9; for (const p of punkte) { V.copy(p).project(c); if (V.z > 1) return null; xa = Math.min(xa, V.x); xb = Math.max(xb, V.x); ya = Math.min(ya, V.y); yb = Math.max(yb, V.y); } return { xa, xb, ya, yb }; };
    for (let i = 0; i < 20; i++) { const D = (a + b) / 2, m = mass(D); if (m && m.xb - m.xa <= x1 - x0 && m.yb - m.ya <= y1 - y0) { b = D; g = m; } else a = D; } g ||= mass(b); return { ziel: ziel.clone(), neig, gier, D: b, fov, ox: (x0 + x1) / 2 - (g.xa + g.xb) / 2, oy: (y0 + y1) / 2 - (g.ya + g.yb) / 2 };
  }
  plan() {
    const bau = this.phase === 'bau' || this.phase === 'ende', art = bau ? 'bau' : this.demo ? 'demo' : 'spiel', schl = [art, this.br, this.ho, this.nx, bau ? this.bau.n : 0].join(); if (this.passK === schl) return this.passP; this.passK = schl;
    const w = this.br, h = this.ho, schmal = w <= 820 || w < h, tafel = Math.min(500, 0.46 * w) * (w >= 1700 && h >= 900 ? 1.2 : 1), fx = this.nx * Z / 2 + 0.05, fz = this.nz * Z / 2 + 0.05, V3 = (x, y, z) => new T.Vector3(x, y, z), quer = !schmal || h < 560;
    if (bau) { const b = this.bau, bx = b.sp * Z / 2 + 0.1, by = b.re * Z + 0.55, p = []; for (const x of [-bx, bx]) for (const y of [0, by]) for (const z of [-0.2, 0.2]) p.push(V3(x, y, z)); return this.passP = this.passe(p, V3(0, by * 0.45, 0), 0.2, 0, 34, quer ? { l: tafel + 24, r: 40, o: 84, u: 46 } : { l: 26, r: 26, o: 74, u: h * (h < 620 ? 0.66 : 0.6) }); }
    const p = []; for (const x of [-fx, fx]) for (const z of [-fz, fz]) p.push(V3(x, 0, z)); if (this.demo) return this.passP = quer ? { ...this.passe(p, V3(0, 0, 0), 0.62, 0, 38, { l: tafel + 10, r: 34, o: 70, u: 20 }) } : { ...this.passe(p, V3(0, 0, 0), 0.7, 0, 40, { l: -70, r: -70, o: 60, u: h * 0.56 }) };
    const hoch = this.seiten < 0.95; return this.passP = this.passe(p, V3(0, 0, 0), hoch ? 1.12 : 0.93, 0, hoch ? 34 : 36, hoch ? { l: 10, r: 10, o: Math.min(120, h * 0.15), u: Math.max(20, h * 0.04) } : { l: 24, r: 24, o: Math.min(74, h * 0.1), u: Math.max(12, h * 0.03) });
  }
  kamera(dt, kopfO) {
    const p = this.plan(), s = this.ks ||= { ...p, ziel: p.ziel.clone() }, k = this.kamStart ? 1 : zu(dt, this.phase === 'bau' || this.phase === 'ende' ? 2.6 : 4.2); this.kamStart = false; s.ziel.lerp(p.ziel, k); for (const n of ['neig', 'gier', 'D', 'fov', 'ox', 'oy']) s[n] += (p[n] - s[n]) * k;
    const t = this.echt, ruhe = this.ruhig ? 0 : 1, wieg = this.demo || this.bau ? Math.sin(t * 0.22) * (this.bau ? 0.2 : 0.3) * ruhe : Math.sin(t * 0.31) * 0.012 * ruhe, g = s.gier + wieg, c = this.kam, r = V.set(Math.sin(g) * Math.cos(s.neig), Math.sin(s.neig), Math.cos(g) * Math.cos(s.neig)); c.position.copy(s.ziel).addScaledVector(r, s.D); c.lookAt(s.ziel);
    // Mitfahren: tief hinter dem Kopf
    const an = this.ansicht === 'folgen' && !this.demo && !this.bau; this.folge += ((an ? 1 : 0) - this.folge) * zu(dt, 5); if (!an && this.folge < 0.002) this.folge = 0; let fov = s.fov, ox = s.ox, oy = s.oy;
    if (this.folge > 0) { const w = Math.atan2(kopfO.tx, kopfO.tz); this.fg ??= w; let d = w - this.fg; d = Math.atan2(Math.sin(d), Math.cos(d)); this.fg += d * zu(dt, 7); if (this.fgO && Math.hypot(this.fgO.x - kopfO.x, this.fgO.z - kopfO.z) > 1) this.fgO = null; this.fgO = { x: kopfO.x, z: kopfO.z }; const sx = Math.sin(this.fg), sz = Math.cos(this.fg), hk = this.seiten < 0.95, a = sanft(this.folge), P = this.probe; P.position.set(kopfO.x - sx * (hk ? 1.75 : 1.5), hk ? 1.35 : 1.05, kopfO.z - sz * (hk ? 1.75 : 1.5)); P.up.set(0, 1, 0); P.lookAt(kopfO.x + sx * 0.95, 0.05, kopfO.z + sz * 0.95); c.position.lerp(P.position, a); c.quaternion.slerp(P.quaternion, a); fov += ((hk ? 72 : 60) - fov) * a; ox *= 1 - a; oy *= 1 - a; } else this.fg = null;
    if (this.ruettel > 0) { this.ruettel = Math.max(0, this.ruettel - dt * 2); c.position.x += Math.sin(t * 91) * 0.05 * this.ruettel ** 2; c.position.y += Math.sin(t * 77) * 0.04 * this.ruettel ** 2; }
    c.fov = fov; c.aspect = this.seiten; const W = 1000 * this.seiten; if (Math.abs(ox) + Math.abs(oy) > 0.001) c.setViewOffset(W, 1000, -ox * W / 2, oy * 500, W, 1000); else if (c.view?.enabled) c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const x = c.position.x, z = c.position.z; this.waende((z > -this.hzB + 0.1 ? 1 : 0) | (x > -this.hx + 0.1 ? 2 : 0) | (z < this.hzF - 0.1 ? 4 : 0) | (x < this.hx - 0.1 ? 8 : 0));
  }

  rahmenBauen() {
    const X = this.nx * Z / 2 + 0.05, B = this.nz * Z / 2 + 0.05, fest = this.rand !== 'offen'; let i = 0, k = 0; const rohr = (a, b, r) => { V.subVectors(b, a); const l = V.length(); Q.setFromUnitVectors(HOCH, V.normalize()); M.compose(new T.Vector3().addVectors(a, b).multiplyScalar(0.5), Q, S.set(r, l, r)); this.rohre.setMatrixAt(i++, M); }, P = (x, y, z) => new T.Vector3(x, y, z);
    if (fest) {
      const e = [[-X, -B], [X, -B], [X, B], [-X, B]]; for (const [y, r] of [[0.105, 0.013]]) e.forEach(([x, z], j) => { const [x2, z2] = e[(j + 1) % 4]; rohr(P(x, y, z), P(x2, y, z2), r); });
      e.forEach(([x, z], j) => { const [x2, z2] = e[(j + 1) % 4], n = Math.round(Math.hypot(x2 - x, z2 - z) / 1.05); for (let q = 0; q < n; q++) { const px = x + (x2 - x) * q / n, pz = z + (z2 - z) * q / n; rohr(P(px, 0, pz), P(px, 0.105, pz), 0.0115); M.compose(V.set(px, 0.105, pz), Q.setFromAxisAngle(HOCH, -Math.atan2(z2 - z, x2 - x)), S.setScalar(1.55)); this.knoten.setMatrixAt(k++, M); } });
    }
    this.rohre.count = i; this.knoten.count = k; this.rohre.instanceMatrix.needsUpdate = this.knoten.instanceMatrix.needsUpdate = true; S.set(1, 1, 1);
    this.vorhang.visible = !fest; if (!fest) { const p = [], u = [], ix = [], x = X - 0.03, z = B - 0.03, e = [[-x, -z], [x, -z], [x, z], [-x, z]]; let l = 0; e.forEach(([a, b], j) => { const [c, d] = e[(j + 1) % 4], m = Math.hypot(c - a, d - b), o = p.length / 3; p.push(a, 0, b, c, 0, d, c, 0.34, d, a, 0.34, b); u.push(l, 0, l + m, 0, l + m, 1, l, 1); l += m; ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }); const g = this.vorhang.geometry; g.dispose(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); }
  }

  // ---------- Bild ----------
  setze(netze, s, sk, hub, f, k = 0, seite = 0, frei = null) {
    for (const m of netze) { const i = m.count; if (i >= m.instanceMatrix.count) return; m.count++; m.setMatrixAt(i, frei || M2.identity()); const g = m.geometry; g.attributes.aS.setXYZW(i, s, sk, hub, frei ? 1 : 0); g.attributes.aK.setXY(i, k, seite); if (f && m.instanceColor) m.setColorAt(i, f); }
  }
  // Weit hinten in der Schlange und in der kleinen Draufsicht auf dem Handy reichen einfachere Module
  netz(t, i) { return i < 45 && (this.b.stufe === 2 || this.folge > 0.02 || this.bau) ? this.gl[t] : this.glE[t]; }
  // Ein Teil auf dem Weg. Fährt es gerade durch den offenen Rand, wird es zweimal gezeichnet: hier hinaus, drüben hinein.
  aufWeg(netze, s, sk, hub, f, halb = 0.47) {
    const j = Math.round(s - 0.5), nah = Math.abs(s - j - 0.5) < halb, a = nah && this.z(j), b = nah && this.z(j + 1);
    if (a && b && Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 1) { this.setze(netze, s, sk, hub, f, j, -1); this.setze(netze, s, sk, hub, f, j + 1, 1); } else this.setze(netze, s, sk, hub, f);
  }
  schein(x, z, f, stark = 1, gr = 1, schatten = 1) { const i = this.lm.count; if (i >= MAX + 4) return; this.lm.count++; M.compose(V.set(x, 0, z), Q.identity(), S.set(gr, schatten, gr)); this.lm.setMatrixAt(i, M); this.lm.setColorAt(i, C.copy(f).multiplyScalar(stark)); S.set(1, 1, 1); }

  bild(dt) {
    const uh = this.k - 0.5 + this.f, u = this.weg.u, t = this.echt, laeuft = this.phase === 'lauf', n = this.koerper.length, alle = [...new Set([...this.gl.flat(), ...this.glE.flat()]), this.kp, ...this.ko]; alle.forEach(m => { m.count = 0; }); this.lm.count = 0; const o = this.ort(uh), WEISS = this.weissF ||= new T.Color(1, 1, 1);
    if (this.phase === 'bums') u.uBieg.value = 1 - sanft((this.bumsT - 0.35) / 0.4);
    // Gesicht: schaut zum Futter, reißt davor das Maul auf, blinzelt und züngelt
    const e = this.essen, dx = e ? this.wx(e.x) - o.x : o.tx, dz = e ? this.wz(e.z) - o.z : o.tz, weit = Math.hypot(dx, dz) / Z, vorn = (dx * o.tx + dz * o.tz) / Z, quer = Math.abs(dx * o.tz - dz * o.tx) / Z; let auf = laeuft && e && vorn > 0.2 && vorn < 2.6 && quer < 0.55 ? 0.62 * sanft((2.7 - vorn) / 1.4) : 0; if (this.phase === 'bums') auf = 0.35;
    if (this.schnapp > 0) { this.schnapp -= dt * 7; auf = 0; } this.maul += (auf - this.maul) * zu(dt, this.schnapp > 0 ? 42 : 16); u.uMaul.value = this.maul;
    const l = Math.max(0.3, weit), bx = (dx * o.tz - dz * o.tx) / Z / l, bz = vorn / l; this.blick.x += (klemm(bx, -1, 1) * 0.017 - this.blick.x) * zu(dt, 9); this.blick.y += (klemm(bz, -1, 1) * 0.013 - this.blick.y) * zu(dt, 9); if (this.bau) this.blick.multiplyScalar(0.9); u.uBlick.value.copy(this.blick);
    this.lidT -= dt; if (this.lidT < 0) this.lidT = 1.6 + Math.random() * 3; u.uLid.value = this.phase === 'bums' ? 0.35 : this.lidT < 0.14 ? 0.1 + Math.abs(this.lidT - 0.07) / 0.07 * 0.9 : 1;
    const zt = (t * 0.55) % 1; u.uZunge.value = laeuft && this.maul < 0.05 && zt < 0.24 ? Math.sin(zt / 0.24 * Math.PI) * 0.85 : this.phase === 'bums' ? 0.9 : 0;

    if (!this.bau) {
      this.bisse = this.bisse.filter(b => (b.t += dt * 34) < n + 6); const wulst = i => { let w = 0; for (const b of this.bisse) w += Math.exp(-((i - b.t) ** 2) / 1.7); return 1 + 0.2 * Math.min(1.3, w); }, huepf = i => this.phase === 'bums' ? Math.max(0, Math.sin((this.bumsT * 9 - i * 0.55))) * 0.1 * Math.max(0, 1 - this.bumsT / 0.9) * (this.bumsT * 9 > i * 0.55 ? 1 : 0) : 0;
      this.aufWeg(this.ko, uh, 1, huepf(0), this.kopfF); this.schein(o.x, o.z, this.kopfF, 1, 1);
      for (let i = 0; i < n; i++) {
        const g = this.koerper[i], s = uh - 1 - i; if (g.g < 1 && (g.ab === undefined || t > g.ab)) g.g = Math.min(1, g.g + dt / 0.22); if (g.g <= 0.01) continue; const auf2 = g.g < 1 ? 1 + 2.2 * (g.g - 1) ** 3 + 1.2 * (g.g - 1) ** 2 : 1, ende = i === n - 1 ? 0.86 : i === n - 2 ? 0.94 : 1; g.e = g.e === undefined ? ende : g.e + (ende - g.e) * zu(dt, 9); const sk = Math.max(0.02, auf2) * g.e * wulst(i + 1);
        this.aufWeg(this.netz(g.t, i), s, sk, huepf(i + 1), g.f); this.aufWeg([this.kp], s + 0.5, 0.96 * Math.min(1, g.g), huepf(i + 1), null, 0.2); const p = this.ort(s); this.schein(p.x, p.z, g.f, 1, 0.6 + 0.4 * Math.min(1, g.g));
      }
    } else {
      const eins = (a, mass0, mass1, dreh) => { const x = klemm((this.bauT - a.ab) / 0.6), w = sanft(x), h = Math.sin(x * Math.PI) * (0.55 + a.z.y * 0.35), land = x >= 1 ? Math.max(0, 1 - (this.bauT - a.ab - 0.6) / 0.18) : 0; V.lerpVectors(a.p, a.z, w); V.y += h - land * 0.012; V.z += Math.sin(x * Math.PI) * 0.7; Q.slerpQuaternions(a.q, a.zq, w); const s = mass0 + (mass1 - mass0) * w, m = new T.Matrix4().compose(V, Q, S.setScalar(s)); if (dreh) m.multiply(M2.makeTranslation(0, -MITTE, 0)); this.schein(V.x, V.z, a.f || this.kopfF, 0.7 * (1 - klemm(V.y / 2)), 1); return m; };
      for (const [i, a] of this.bau.teile.entries()) this.setze(this.netz(a.t, i), 0, 1, 0, a.f, 0, 0, eins(a, 1, 1 / A, true)); this.setze(this.ko, 0, 1, 0, this.kopfF, 0, 0, eins(this.bau.kopf, 1, 1.12, false));
    }
    // Futter und goldener Verbinder
    const zi = this.bu.uZiel.value; if (e && !this.bau) { e.alt += dt; const nah = laeuft ? sanft((1.05 - weit) / 0.55) : 0, ein = klemm(e.alt / 0.35), gr = (ein < 1 ? 1 + 2.2 * (ein - 1) ** 3 + 1.2 * (ein - 1) ** 2 : 1) * (0.6 + 0.03 * Math.sin(t * 3)) * (1 - 0.75 * nah), x = this.wx(e.x), z = this.wz(e.z); Q.setFromAxisAngle(HOCH, t * 1.5); M.compose(V.set(x, 0.23 + Math.sin(t * 2.6) * 0.025 - 0.06 * nah, z), Q, S.setScalar(Math.max(0.01, gr))).multiply(M2.makeTranslation(0, -MITTE, 0)); S.set(1, 1, 1); this.setze(this.gl[e.t], 0, 1, 0, e.f, 0, 0, M.clone()); this.schein(x, z, e.f, 1.3 * ein, 0.85); zi.set(x, z, 0, ein); this.bu.uZF.value.copy(e.f); } else zi.w = Math.max(0, zi.w - dt * 4);
    const gt = this.goldT; this.gold.visible = !!gt; if (gt) { gt.alt += dt; const knapp = gt.rest < 12 && Math.sin(t * 16) < -0.2 ? 0.55 : 1; this.gold.position.set(this.wx(gt.x), 0.22 + Math.sin(t * 3.4) * 0.03, this.wz(gt.z)); this.gold.rotation.set(0.5, t * 2.4, 0.3); this.gold.scale.setScalar(this.goldG * sanft(gt.alt / 0.3) * knapp); this.schein(this.gold.position.x, this.gold.position.z, new T.Color('#ffc21c'), 1.7, 0.9, 0.2); if (Math.random() < dt * 14) this.spruehen(V.copy(this.gold.position), new T.Color('#ffcf40'), 1, 0.7); }
    for (const m of alle) { m.instanceMatrix.needsUpdate = m.geometry.attributes.aS.needsUpdate = m.geometry.attributes.aK.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.lm.instanceMatrix.needsUpdate = this.lm.instanceColor.needsUpdate = true;

    // Licht der Ebene blendet weich über
    const li = LICHT[this.lichtNr], k = zu(dt, 1.8), bu = this.bu; bu.uL.value.lerp(li.led, k); bu.uG.value.lerp(li.boden, k); if (this.lichtVon !== this.lichtNr) { this.lichtVon = this.lichtNr; this.lichtT = 0; } if ((this.lichtT += dt) < 3) this.korridor.stimmung(li.wand, k); bu.uN.value.copy(this.korridor.st.nebel); this.szene.fog.color.copy(bu.uN.value); bu.uZeit.value = t; for (const w of bu.uW.value) w.z += dt;
    this.kamera(dt, o); this.funkenBild(dt);
    const r = this.b.r; r.setRenderTarget(this.lrt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.lsz, this.lk); r.setClearColor(0x05070b, 1); r.setRenderTarget(null);
    const we = this.b.werte; we.tempo = this.folge * 0.35 * klemm(this.v / 10); we.zeit = this.phase === 'bums' && !this.gewonnen ? 0.35 * (1 - klemm(this.bumsT / 0.9)) : 0; we.treffer = this.ruettel * 0.9; we.blitz = 0; we.belichtung = 1; we.glanz = 0.6; we.rand = 0.5; this.b.zeichnen(this.szene, this.kam, dt);
  }
}
