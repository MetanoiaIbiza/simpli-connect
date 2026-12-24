// Bühne: Renderer, Spiegelboden, Kamerabild als Hintergrund, Glanzlicht, Farbabstimmung und automatische Anpassung an das Gerät.
import * as T from '../lib/three.js';

export const STUFEN = [
  { dpr: 1.2, post: false, spiegel: 0, proben: 0, licht: 1024 },
  { dpr: 1.5, post: true, spiegel: 0.36, proben: 2, licht: 1024 },
  { dpr: 2, post: true, spiegel: 0.55, proben: 4, licht: 2048 },
];

const VOLL = 'out vec2 vUv; void main(){ vUv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(vUv*2.-1.,0.,1.); }';
const KOPF = 'precision highp float; in vec2 vUv; out vec4 aus;';

function schritt(frag, uniforms) {
  return new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'precision highp float;' + VOLL, fragmentShader: KOPF + frag, uniforms, depthTest: false, depthWrite: false });
}

export class Buehne {
  constructor(leinwand, stufe) {
    this.leinwand = leinwand;
    this.stufe = stufe ?? Buehne.schaetzen();
    const e = STUFEN[this.stufe];
    this.r = new T.WebGLRenderer({ canvas: leinwand, antialias: !e.post, powerPreference: 'high-performance', alpha: false, stencil: false });
    this.r.info.autoReset = false;
    this.r.setClearColor(0x05070b, 1);
    this.r.toneMapping = e.post ? T.NoToneMapping : T.NeutralToneMapping;
    this.r.toneMappingExposure = 1;
    this.skala = 1; this.zeiten = []; this.fest = false;
    this.werte = { glanz: 0.55, tempo: 0, zeit: 0, blitz: 0, blitzFarbe: new T.Color(1, 1, 1), belichtung: 1, rand: 0.55, treffer: 0 };
    this.uhr = 0;
    this.dreieck = new T.BufferGeometry();
    this.dreieck.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3));
    this.dreieck.boundingSphere = new T.Sphere(new T.Vector3(), 1e9);
    this.nackt = new T.Mesh(this.dreieck); this.nackt.frustumCulled = false;
    this.leer = new T.Scene(); this.leer.add(this.nackt); this.ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    if (e.post) this.nachbearbeitung();
    if (e.spiegel) this.spiegel = new Spiegel(e.spiegel);
    this.groesse();
    this.beob = new ResizeObserver(() => this.groesse()); this.beob.observe(leinwand.parentElement || leinwand);
  }

  static schaetzen() {
    const q = new URLSearchParams(location.search).get('stufe'); if (q !== null && STUFEN[+q]) return +q;
    const mobil = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
    let karte = '';
    try { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return 0; const x = g.getExtension('WEBGL_debug_renderer_info'); karte = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* egal */ }
    if (/swiftshader|llvmpipe|software|basic render/i.test(karte)) return 0;
    if (mobil) return (navigator.deviceMemory || 6) <= 3 ? 0 : 1;
    if (/intel.*(hd|uhd)|mali|adreno/i.test(karte)) return 1;
    return 2;
  }

  nachbearbeitung() {
    const e = STUFEN[this.stufe];
    this.bildRT = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: e.proben, depthBuffer: true });
    this.kette = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    this.kette2 = Array.from({ length: 4 }, () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }));
    this.runter = schritt(`uniform sampler2D q; uniform vec2 px; uniform float erst;
      vec3 l(vec2 o){ return min(texture(q,vUv+o*px).rgb,vec3(24.)); }
      void main(){ vec3 c=l(vec2(0))*.25+(l(vec2(-1,-1))+l(vec2(1,-1))+l(vec2(-1,1))+l(vec2(1,1)))*.1875;
        if(erst>.5){ float h=max(c.r,max(c.g,c.b)); float k=clamp(h-.62,0.,.76); k=k*k/1.52; c*=max(k,h-1.)/max(h,1e-4); } aus=vec4(c,1.); }`,
      { q: { value: null }, px: { value: new T.Vector2() }, erst: { value: 0 } });
    this.hoch = schritt(`uniform sampler2D q,b; uniform vec2 px; uniform float a;
      void main(){ vec3 c=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ float g=(x==0?2.:1.)*(y==0?2.:1.); c+=texture(q,vUv+vec2(x,y)*px).rgb*g; } aus=vec4(texture(b,vUv).rgb+c/16.*a,1.); }`,
      { q: { value: null }, b: { value: null }, px: { value: new T.Vector2() }, a: { value: 0.9 } });
    this.schluss = schritt(`uniform sampler2D bild,glanz,hinten; uniform float uG,uT,uZ,uB,uE,uR,uH,uhr,seiten; uniform vec3 uBF,uHi;
      vec3 neutral(vec3 c){ float s=.8-.04,d=.15; float x=min(c.r,min(c.g,c.b)); float o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float n=1.-s; float q=1.-n*n/(p+n-s); c*=q/p; float g=1.-1./(d*(p-q)+1.); return mix(c,vec3(q),g); }
      float r1(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 m=vUv-vec2(.5,.56); float d=length(m*vec2(min(seiten,1.6),1.)); vec3 c;
        float st=uT*smoothstep(.34,1.05,d)*.036; float j=r1(gl_FragCoord.xy+uhr);
        if(st>.0004||uH>.001){ c=vec3(0.); for(int i=0;i<8;i++){ float f=(float(i)+.5)/8.; vec2 u=vUv-m*st*f; vec2 v=m*uH*.012; c+=vec3(texture(bild,u+v).r,texture(bild,u).g,texture(bild,u-v).b); } c/=8.; } else c=texture(bild,vUv).rgb;
        c+=texture(glanz,vUv).rgb*uG; c*=uE;
        float l=dot(c,vec3(.25,.65,.1)); c=mix(c,mix(vec3(l),c,.55)*vec3(.86,1.,1.14),uZ*.75);
        c*=1.-uR*smoothstep(.35,1.15,d)*(1.+uZ*.6); c=mix(c,uBF*1.4,uB);
        c=neutral(max(c,0.)); if(uHi.z>.5){ vec3 v=texture(hinten,(vUv-.5)*uHi.xy+.5).rgb; v=mix(v/12.92,pow((v+.055)/1.055,vec3(2.4)),step(.04045,v)); c+=v*(1.-clamp(texture(bild,vUv).a,0.,1.))*(1.-uR*smoothstep(.35,1.15,d)); }
        c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
        aus=vec4(c+(j-.5)*.012,1.); }`,
      { bild: { value: null }, glanz: { value: null }, hinten: { value: null }, uHi: { value: new T.Vector3() }, uG: { value: 0 }, uT: { value: 0 }, uZ: { value: 0 }, uB: { value: 0 }, uBF: { value: new T.Color() }, uE: { value: 1 }, uR: { value: 0.5 }, uH: { value: 0 }, uhr: { value: 0 }, seiten: { value: 1 } });
  }

  groesse() {
    const el = this.leinwand.parentElement || this.leinwand, w = Math.max(2, el.clientWidth), h = Math.max(2, el.clientHeight), e = STUFEN[this.stufe];
    const dpr = Math.min(devicePixelRatio || 1, e.dpr) * this.skala;
    this.breite = w; this.hoehe = h;
    const grenze = Math.sqrt(Math.min(1, (this.stufe === 2 ? 3.7e6 : 1.9e6) / (w * h * dpr * dpr)));
    this.pw = Math.round(w * dpr * grenze); this.ph = Math.round(h * dpr * grenze);
    this.r.setPixelRatio(1); this.r.setSize(this.pw, this.ph, false);
    if (this.bildRT) {
      this.bildRT.setSize(this.pw, this.ph);
      let a = this.pw >> 1, b = this.ph >> 1;
      this.kette.forEach((t, i) => { t.setSize(Math.max(2, a), Math.max(2, b)); if (i < 4) this.kette2[i].setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; });
    }
    this.spiegel?.groesse(this.pw, this.ph);
    this.beiGroesse?.(w, h);
  }

  pass(mat, ziel) { this.nackt.material = mat; this.r.setRenderTarget(ziel); this.r.render(this.leer, this.ortho); }

  zeichnen(szene, kamera, dt = 0.016) {
    const r = this.r, w = this.werte; this.uhr = (this.uhr + dt) % 10; r.info.reset();
    if (this.spiegel && this.spiegel.boden && !this.hinten) this.spiegel.zeichnen(r, szene, kamera);
    if (!this.bildRT) {
      r.setRenderTarget(null); r.toneMappingExposure = w.belichtung; const hi = this.hinten;
      if (hi) { this.hintenM ||= schritt('uniform sampler2D hinten; uniform vec2 uHi; void main(){ aus=vec4(texture(hinten,(vUv-.5)*uHi+.5).rgb,1.); }', { hinten: { value: null }, uHi: { value: new T.Vector2() } }); this.hintenM.uniforms.hinten.value = hi.tex; this.hintenM.uniforms.uHi.value.set(hi.x, hi.y); r.autoClear = false; r.clear(); this.pass(this.hintenM, null); r.clearDepth(); }
      r.render(szene, kamera); r.autoClear = true; return;
    }
    r.setRenderTarget(this.bildRT); r.render(szene, kamera);
    let q = this.bildRT.texture, qw = this.pw, qh = this.ph;
    this.kette.forEach((t, i) => { const u = this.runter.uniforms; u.q.value = q; u.px.value.set(1 / qw, 1 / qh); u.erst.value = i ? 0 : 1; this.pass(this.runter, t); q = t.texture; qw = t.width; qh = t.height; });
    for (let i = 3; i >= 0; i--) { const u = this.hoch.uniforms, a = i === 3 ? this.kette[4] : this.kette2[i + 1]; u.q.value = a.texture; u.b.value = this.kette[i].texture; u.px.value.set(1 / a.width, 1 / a.height); this.pass(this.hoch, this.kette2[i]); }
    const s = this.schluss.uniforms; s.bild.value = this.bildRT.texture; s.glanz.value = this.kette2[0].texture; s.uG.value = w.glanz * 0.42; s.uT.value = w.tempo; s.uZ.value = w.zeit; s.uB.value = w.blitz; s.uBF.value.copy(w.blitzFarbe); s.uE.value = w.belichtung; s.uR.value = w.rand; s.uH.value = w.treffer; s.uhr.value = this.uhr; s.seiten.value = this.pw / this.ph; s.hinten.value = this.hinten?.tex || null; s.uHi.value.set(this.hinten?.x || 1, this.hinten?.y || 1, this.hinten ? 1 : 0);
    this.pass(this.schluss, null);
  }

  // Misst die Bildzeiten und passt Auflösung (und notfalls den Spiegelboden) an.
  messen(ms) {
    if (this.fest || document.hidden || ms > 200) return;
    this.zeiten.push(ms); if (this.zeiten.length < 50) return;
    const m = this.zeiten.sort((a, b) => a - b)[32]; this.zeiten = [];
    if (m > 21 && this.skala > 0.55) { this.skala = Math.max(0.55, this.skala * (m > 30 ? 0.78 : 0.88)); this.groesse(); }
    else if (m > 24 && this.spiegel && !this.spiegel.halb) this.spiegel.halb = true;
    else if (m < 13.5 && this.skala < 1 && !(this.ruhig > 0)) { this.skala = Math.min(1, this.skala * 1.08); this.ruhig = 6; this.groesse(); }
    if (this.ruhig > 0) this.ruhig--;
  }

  umgebung(szene, name) { const v = this.umg ||= new Map(); if (name && v.has(name)) return v.get(name); this.pm ||= new T.PMREMGenerator(this.r); const t = this.pm.fromScene(typeof szene === 'function' ? szene() : szene, 0.012, 0.05, 30).texture; if (name) v.set(name, t); return t; }
  ende() { this.beob.disconnect(); this.r.dispose(); }
}

// Spiegelnder Boden auf Höhe y = 0
class Spiegel {
  constructor(anteil) {
    this.anteil = anteil; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter });
    this.kam = new T.PerspectiveCamera(); this.matrix = new T.Matrix4(); this.takt = 0;
  }
  groesse(w, h) { this.rt.setSize(Math.max(2, Math.round(w * this.anteil)), Math.max(2, Math.round(h * this.anteil))); }
  zeichnen(r, szene, kam) {
    if (this.halb && (this.takt ^= 1)) return;
    const k = this.kam; kam.updateMatrixWorld();
    const p = new T.Vector3().setFromMatrixPosition(kam.matrixWorld), z = new T.Vector3(0, 0, -1).applyQuaternion(kam.quaternion).add(p), o = new T.Vector3(0, 1, 0).applyQuaternion(kam.quaternion);
    k.position.set(p.x, -p.y, p.z); k.up.set(o.x, -o.y, o.z);
    k.lookAt(z.x, -z.y, z.z); k.near = kam.near; k.far = kam.far; k.projectionMatrix.copy(kam.projectionMatrix); k.projectionMatrix.elements[8] *= -1; k.projectionMatrixInverse.copy(k.projectionMatrix).invert(); k.updateMatrixWorld();
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    const aus = this.verstecken || []; const war = aus.map(m => m.visible); aus.forEach(m => { m.visible = false; });
    this.dimmen?.(true); r.setRenderTarget(this.rt); r.render(szene, k); r.setRenderTarget(null); this.dimmen?.(false);
    aus.forEach((m, i) => { m.visible = war[i]; });
  }
}
