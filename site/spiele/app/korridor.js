// Das unendliche Regal: Wände aus echten Simpli-Feldern (Licht in Blender gebacken), Decke, Spiegelboden, Licht am Ende.
import * as T from '../lib/three.js';
import { STUFEN } from './buehne.js';
import { teile as holeTeile, endung } from './daten.js';

export const SEG = 3, HALB = 1.35, HOCH = 2.76;

export const STIMMUNGEN = [
  { name: 'tag', platte: [1.0, 1.0, 1.0], stark: 1.5, warm: [1, 0.985, 0.96], nebel: '#b4c3d3', dicht: 0.04, ende: [1.35, 1.42, 1.5], boden: [0.022, 0.026, 0.034], decke: 1.0, spiegel: 0.62 },
  { name: 'abend', platte: [0.13, 0.135, 0.15], stark: 1.9, warm: [1, 0.82, 0.6], nebel: '#14213a', dicht: 0.042, ende: [0.3, 0.5, 0.95], boden: [0.012, 0.015, 0.024], decke: 0.5, spiegel: 0.75 },
  { name: 'sonne', platte: [1.0, 0.93, 0.82], stark: 1.35, warm: [1.06, 0.86, 0.62], nebel: '#dfa066', dicht: 0.04, ende: [2.1, 1.25, 0.62], boden: [0.034, 0.022, 0.016], decke: 0.75, spiegel: 0.62 },
  { name: 'nacht', platte: [0.2, 0.22, 0.27], stark: 1.35, warm: [0.72, 0.86, 1.16], nebel: '#0d1226', dicht: 0.045, ende: [0.5, 0.3, 0.9], boden: [0.008, 0.01, 0.018], decke: 0.34, spiegel: 0.85 },
];

export async function ladeRegal(basis, stufe, fortschritt = () => {}) {
  const px = STUFEN[stufe].licht, tl = new T.TextureLoader();
  const bild = v => new Promise((ok, nein) => tl.load(`${basis}daten/licht_${v}_${px}.webp`, t => { t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; fortschritt(1); ok(t); }, undefined, nein));
  const roh = holeTeile(`${basis}daten/regal.${endung('bin')}`).then(([t]) => { fortschritt(1); return t.daten.buffer; });
  const [b, A, B, C] = await Promise.all([roh, bild('A'), bild('B'), bild('C')]);
  const n = new DataView(b).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o0 = 4 + n;
  const geo = (d, mass = 1 / 10000) => {
    const g = new T.BufferGeometry(), p = new Int16Array(b, o0 + d.p, d.n * 4), f = new Float32Array(d.n * 3);
    for (let i = 0; i < d.n; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = p[i * 4 + k] * mass;
    g.setAttribute('position', new T.BufferAttribute(f, 3));
    if (d.c !== undefined) g.setAttribute('color', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Uint8Array(b, o0 + d.c, d.n * 4), 4), 3, 0, true));
    if (d.nr !== undefined) g.setAttribute('normal', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(b, o0 + d.nr, d.n * 4), 4), 3, 0, true));
    if (d.uv !== undefined) g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b, o0 + d.uv, d.n * 2), 2, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, o0 + d.i[0], d.i[1]), 1));
    return g;
  };
  const regal = { A: { licht: A }, B: { licht: B }, C: { licht: C } };
  for (const v of 'ABC') for (const t of ['flaechen', 'dinge', 'chrom', 'led']) regal[v][t] = geo(kopf[v][t]);
  const vb = geo(kopf.verbinder, 0.02 / 32000), flach = vb.toNonIndexed(); flach.computeVertexNormals();
  regal.verbinder = flach;
  return regal;
}

const zufall = (k, s) => { const x = Math.sin(k * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

export class Korridor {
  constructor(buehne, regal, { sicht = 14 } = {}) {
    this.b = buehne; this.gruppe = new T.Group(); this.sicht = sicht; this.stand = null;
    this.zeit = { value: 0 }; this.ton = { value: new T.Color(1, 1, 1) };
    const fein = buehne.stufe > 0, max = (sicht + 2) * 2;
    this.chrom = new T.MeshStandardMaterial({ color: '#e4e8ee', metalness: 1, roughness: 0.17, envMapIntensity: 1.15 });
    this.led = new T.MeshBasicMaterial({ vertexColors: true });
    this.sorten = 'ABC'.split('').map(v => {
      const r = regal[v];
      let fl;
      if (fein) {
        fl = new T.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: r.licht, vertexColors: true, roughness: 0.36, metalness: 0, envMapIntensity: 0.8 });
        fl.onBeforeCompile = s => { s.uniforms.uTon = this.ton; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTon;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * uTon;'); };
      } else {
        fl = new T.MeshBasicMaterial({ map: r.licht, vertexColors: true });
      }
      const di = new T.MeshBasicMaterial({ map: r.licht, vertexColors: true });
      const teile = [new T.InstancedMesh(r.flaechen, fl, max), new T.InstancedMesh(r.dinge, di, max), new T.InstancedMesh(r.chrom, this.chrom, max), new T.InstancedMesh(r.led, this.led, max)];
      teile.forEach(m => { m.frustumCulled = false; m.count = 0; this.gruppe.add(m); });
      return { teile, fl, di };
    });
    this.boden(); this.decke(); this.ende();
    this.stimmung(STIMMUNGEN[0], 1);
  }

  boden() {
    const sp = this.b.spiegel;
    const u = this.bu = { uSp: { value: sp ? sp.rt.texture : null }, uM: { value: sp ? sp.matrix : new T.Matrix4() }, uMit: { value: sp ? 1 : 0 }, uF: { value: new T.Color() }, uN: { value: new T.Color() }, uD: { value: 0.03 }, uS: { value: 0.6 }, uL: { value: new T.Color() }, uZeit: this.zeit, uSpur: { value: new T.Vector4(0, 0, 0, 0) }, uSpurF: { value: new T.Color() }, uFarbe: { value: new T.Color(1, 1, 1) } };
    const m = new T.ShaderMaterial({
      uniforms: u, vertexShader: 'varying vec3 w; varying vec4 s; uniform mat4 uM; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; s=uM*p; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; varying vec4 s; uniform sampler2D uSp; uniform float uMit,uD,uS,uZeit; uniform vec3 uF,uN,uL,uSpurF,uFarbe; uniform vec4 uSpur;
        float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        void main(){ vec3 v=normalize(cameraPosition-w); float dist=length(cameraPosition-w); float fr=.05+.95*pow(1.-clamp(v.y,0.,1.),4.2);
          float fuge=smoothstep(.006,.0,abs(fract(w.z/1.5+.5)-.5)*1.5)*smoothstep(26.,6.,dist);
          float naht=max(smoothstep(.007,.003,abs(abs(w.x)-.4)),0.)*smoothstep(30.,5.,dist);
          vec3 c=uF*(1.+.35*n(w.xz*3.)); vec3 refl;
          if(uMit>.5){ vec2 q=s.xy/s.w; float rau=n(w.xz*vec2(9.,5.))*.6+n(w.xz*31.)*.4; float lod=1.2+rau*1.2; vec2 e=vec2(.0016,.005)*(1.+rau); float j=h(gl_FragCoord.xy)*6.28;
            refl=vec3(0.); for(int i=0;i<4;i++){ float a=j+float(i)*1.5708; refl+=min(textureLod(uSp,q+vec2(cos(a),sin(a))*e,lod).rgb,vec3(1.25)); } refl*=.25; }
          else { float wand=smoothstep(.1,1.35,abs(w.x)); refl=uL*(.16+.5*wand)*(.8+.35*sin(w.z*4.18879)*sin(w.x*3.)); }
          c+=refl*mix(uS*.34,uS*1.25,fr); c+=uL*naht*.35; c*=1.-.5*fuge;
          float wd=HALBB-abs(w.x); c*=mix(.35,1.,smoothstep(0.,.22,wd));
          if(uSpur.w>.001){ float zz=(w.z-uSpur.y); float in1=smoothstep(.36,.33,abs(w.x-uSpur.x))*step(uSpur.y-uSpur.z,w.z)*step(w.z,uSpur.y); float pf=fract((w.z*-1.)*1.15+abs(w.x-uSpur.x)*1.25-uZeit*2.4); c+=uSpurF*in1*uSpur.w*(.1+.9*smoothstep(.5,.62,pf)*smoothstep(.95,.8,pf)); }
          float f=1.-exp(-uD*uD*dist*dist); c=mix(c,uN,f); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`.replace('HALBB', HALB.toFixed(3)),
    });
    const g = new T.PlaneGeometry(HALB * 2 + 0.1, 80); g.rotateX(-Math.PI / 2);
    this.bodenM = new T.Mesh(g, m); this.bodenM.frustumCulled = false; this.gruppe.add(this.bodenM);
    if (sp) { sp.boden = this.bodenM; sp.verstecken = [this.bodenM]; }
  }

  decke() {
    const u = this.du = { uF: { value: new T.Color() }, uL: { value: new T.Color() }, uN: { value: new T.Color() }, uD: { value: 0.03 }, uK: { value: 1 } };
    const m = new T.ShaderMaterial({
      uniforms: u, vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 w; uniform vec3 uF,uL,uN; uniform float uD,uK;
        void main(){ float dist=length(cameraPosition-w); float d=abs(abs(w.x)-.62); float an=smoothstep(.066,.058,d);
          float g=.13+.5*exp(-d*3.2); float fx=abs(fract(w.z/.75+.5)-.5)*.75; float fuge=1.-.6*smoothstep(.012,.004,fx)*(1.-an); float stab=smoothstep(.0125,.009,abs(fract(w.z/3.+.5)-.5)*3.);
          vec3 c=uF*g*fuge*uK; c=mix(c,uL*(.25+.9*exp(-d*5.)),stab*.8); c=mix(c,uL*3.4*(.6+.4*uK),an);
          float f=1.-exp(-uD*uD*dist*dist); c=mix(c,uN,f); gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const g = new T.PlaneGeometry(HALB * 2 + 0.9, 80); g.rotateX(Math.PI / 2); this.deckeM = new T.Mesh(g, m); this.deckeM.position.y = HOCH; this.deckeM.frustumCulled = false; this.gruppe.add(this.deckeM);
  }

  ende() {
    const u = this.eu = { uE: { value: new T.Color() }, uN: { value: new T.Color() } };
    const m = new T.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform vec3 uE,uN; void main(){ float d=length(u*vec2(1.,1.15)); vec3 c=uN+uE*(exp(-d*d*5.)*.85+exp(-d*1.8)*.18); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    this.endeM = new T.Mesh(new T.PlaneGeometry(14, 12), m); this.endeM.renderOrder = -5; this.endeM.position.y = 1.35; this.gruppe.add(this.endeM);
  }

  // Farben und Licht setzen; a = 0..1 zum Überblenden
  stimmung(ziel, a = 1) {
    const s = this.st ||= { platte: [1, 1, 1], stark: 1, warm: [1, 1, 1], nebel: new T.Color('#aebccb'), dicht: 0.03, ende: [1, 1, 1], boden: [0, 0, 0], decke: 1, spiegel: 0.6 };
    const l = (x, y) => x + (y - x) * a, l3 = (x, y) => x.map((v, i) => l(v, y[i]));
    s.platte = l3(s.platte, ziel.platte); s.warm = l3(s.warm, ziel.warm); s.ende = l3(s.ende, ziel.ende); s.boden = l3(s.boden, ziel.boden); s.stark = l(s.stark, ziel.stark); s.dicht = l(s.dicht, ziel.dicht); s.decke = l(s.decke, ziel.decke); s.spiegel = l(s.spiegel, ziel.spiegel); s.nebel.lerp(new T.Color(ziel.nebel), a);
    const k = 2 * s.stark, w = s.warm;
    this.ton.value.setRGB(s.platte[0], s.platte[1], s.platte[2]);
    for (const { fl, di } of this.sorten) {
      if (fl.emissive) { fl.emissive.setRGB(w[0], w[1], w[2]); fl.emissiveIntensity = k; } else fl.color.setRGB(k * w[0] * s.platte[0], k * w[1] * s.platte[1], k * w[2] * s.platte[2]);
      di.color.setRGB(k * w[0], k * w[1], k * w[2]);
    }
    this.led.color.setRGB(3.2 * w[0], 3.2 * w[1], 3.2 * w[2]);
    this.bu.uF.value.setRGB(...s.boden); this.bu.uN.value.copy(s.nebel); this.bu.uD.value = s.dicht; this.bu.uS.value = s.spiegel; this.bu.uL.value.setRGB(0.55 * w[0], 0.55 * w[1], 0.55 * w[2]);
    this.du.uF.value.setRGB(0.75 * s.platte[0] * w[0], 0.75 * s.platte[1] * w[1], 0.75 * s.platte[2] * w[2]); this.du.uL.value.setRGB(0.95 * w[0], 0.98 * w[1], 1.02 * w[2]); this.du.uN.value.copy(s.nebel); this.du.uD.value = s.dicht; this.du.uK.value = s.decke;
    this.eu.uE.value.setRGB(...s.ende); this.eu.uN.value.copy(s.nebel);
    this.chrom.envMapIntensity = 0.65 + 0.4 * s.decke;
    this.nebel ||= new T.FogExp2(0, 0.03); this.nebel.color.copy(s.nebel); this.nebel.density = s.dicht;
  }

  // Leuchtender Pfeilstreifen auf der freien Spur
  spur(x, z, lang, farbe, a) { this.bu.uSpur.value.set(x, z, lang, a); if (farbe) this.bu.uSpurF.value.copy(farbe); }

  setze(z, dt = 0) {
    this.zeit.value += dt; this.bodenM.position.z = z - 34; this.deckeM.position.z = z - 34; this.endeM.position.z = z - this.sicht * SEG + 1;
    const k0 = Math.floor(z / SEG) + 1; if (k0 === this.stand) return; this.stand = k0;
    const n = [0, 0, 0], m = new T.Matrix4(), ro = [new T.Matrix4().makeRotationY(-Math.PI / 2), new T.Matrix4().makeRotationY(Math.PI / 2)];
    for (let i = -1; i < this.sicht; i++) {
      const k = k0 - i;                               // Stück von z = k*SEG bis (k-1)*SEG
      for (const s of [0, 1]) {
        let v = Math.floor(zufall(k, s) * 3); const vor = Math.floor(zufall(k + 1, s) * 3); if (v === vor) v = (v + 1 + (k & 1)) % 3;
        m.copy(ro[s]); if (s === 0) m.setPosition(HALB, 0, (k - 1) * SEG); else m.setPosition(-HALB, 0, k * SEG);
        for (const t of this.sorten[v].teile) t.setMatrixAt(n[v], m); n[v]++;
      }
    }
    this.sorten.forEach((s, v) => s.teile.forEach(t => { t.count = n[v]; t.instanceMatrix.needsUpdate = true; }));
  }

  // Kleine Kulisse, die sich im Chrom spiegelt
  kulisse() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'), s = this.st;
    const f = (r, g, b) => `rgb(${[r, g, b].map(v => Math.round(255 * Math.min(1, Math.max(0, v)) ** (1 / 2.2))).join()})`;
    x.fillStyle = f(0.02, 0.02, 0.03); x.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) {
      const h = 0.35 + 0.65 * zufall(i, j); x.fillStyle = f(...s.platte.map((p, q) => p * h * s.warm[q])); x.fillRect(i * 32 + 2, j * 21 + 2, 28, 17);
      if (zufall(j, i + 3) > 0.4) for (let q = 0; q < 5; q++) { x.fillStyle = ['#c9402f', '#1d3f8f', '#d9a514', '#2a2c31', '#ece8df'][(i + j + q) % 5]; x.fillRect(i * 32 + 5 + q * 4, j * 21 + 6, 3, 12); }
    }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const S = new T.Scene(), M = (o) => new T.MeshBasicMaterial({ side: T.DoubleSide, ...o });
    for (const v of [-1, 1]) { const w = new T.Mesh(new T.PlaneGeometry(16, 3.4), M({ map: t, color: new T.Color(1.5, 1.5, 1.5) })); w.position.set(v * 1.7, 0.2, 0); w.rotation.y = -v * Math.PI / 2; S.add(w); }
    const d = new T.Mesh(new T.PlaneGeometry(3.6, 16), M({ color: new T.Color(0.16 * s.decke, 0.17 * s.decke, 0.19 * s.decke) })); d.rotation.x = Math.PI / 2; d.position.y = 1.5; S.add(d);
    for (const v of [-0.62, 0.62]) { const l = new T.Mesh(new T.PlaneGeometry(0.2, 16), M({ color: new T.Color(11 * s.warm[0], 11 * s.warm[1], 11.6 * s.warm[2]) })); l.rotation.x = Math.PI / 2; l.position.set(v, 1.48, 0); S.add(l); }
    const b = new T.Mesh(new T.PlaneGeometry(3.6, 16), M({ color: new T.Color(0.03, 0.034, 0.045) })); b.rotation.x = -Math.PI / 2; b.position.y = -1.3; S.add(b);
    for (const v of [-1, 1]) { const e = new T.Mesh(new T.PlaneGeometry(3.6, 3), M({ color: new T.Color(...s.ende.map((q, i) => (v < 0 ? 0.8 : 0.32) * q + 0.05)) })); e.position.z = v * 8; S.add(e); }
    return S;
  }
}
