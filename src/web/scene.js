// Bühne: Licht, Materialien, Spiegelboden, Kamera, Nachbearbeitung
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MESHES } from './engine.js';

const PAINT = new Set(['shelf80','back80','shelf40','back40','side','front','fhalf','door']);
const STEEL = new Set(['wall','body','bhalf']);
const mat = n => PAINT.has(n) ? 'paint' : STEEL.has(n) ? 'steel' : n === 'foot' ? 'foot' : n[0] === 'g' ? 'glass' : 'chrome';
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const FSQ = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export async function createStage(canvas, engine, assets, tier) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
  R.toneMapping = THREE.NoToneMapping; R.autoClear = false; R.info.autoReset = false;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), carScene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 60), carCam = new THREE.PerspectiveCamera(32, 1, .1, 60);

  // ---------- Umgebung: Fotostudio aus Lichtflächen, zweimal (Nacht, Tag) ----------
  const pm = new THREE.PMREMGenerator(R);
  const studio = day => {
    const s = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1);
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(day ? .62 : .035), side: THREE.BackSide })));
    const lamp = (x, y, z, w, h, i, c = '#fff') => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(0, .3, 0); s.add(m); };
    lamp(0, 7, .5, 7, 4, day ? 5 : 5.2); lamp(-7, 3, 3, 2.2, 6, day ? 3 : 5, '#fff3dd'); lamp(7, 2.4, 2, 1.1, 6, day ? 2 : 4.2, '#dfe9ff');
    lamp(-2.2, 3.2, 8, 4.5, 2.6, day ? 2.2 : 2.3); lamp(4, 1.2, 8, .5, 5, 3); lamp(0, 2.5, -8, 9, .8, 3, '#cfdcff'); lamp(0, -5, 0, 9, 9, day ? .5 : .03);
    const t = pm.fromScene(s, .012, .1, 60).texture; return t;
  };
  const env = { night: studio(false), day: studio(true) };
  scene.environment = carScene.environment = env.night;

  // ---------- Bauteile ----------
  const gltf = await new Promise((ok, no) => new GLTFLoader().parse(assets.parts.buffer.slice(assets.parts.byteOffset, assets.parts.byteOffset + assets.parts.byteLength), '', ok, no));
  const geo = {}; gltf.scene.traverse(o => { if (o.isMesh) { o.updateWorldMatrix(true, false); geo[o.name] = o.geometry; } });
  const ao = await new THREE.TextureLoader().loadAsync(assets.ao); ao.flipY = false; ao.colorSpace = THREE.NoColorSpace; ao.anisotropy = 4;
  const shine = { value: 0 };
  /** Gebackener Schatten, Einrast-Glanz und Glasdeckkraft je Instanz */
  const patch = (m, glass) => { m.onBeforeCompile = s => {
    s.uniforms.aoT = { value: ao };
    s.vertexShader = 'attribute vec4 aExt; varying vec4 vExt; varying vec3 vAo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vExt=aExt; vAo=vec3(uv, normal.y);');
    s.fragmentShader = 'uniform sampler2D aoT; varying vec4 vExt; varying vec3 vAo;\n' + s.fragmentShader
      .replace('#include <aomap_fragment>', `float kA=mix(vExt.y,vExt.x,step(.5,vAo.z)); float aoV=mix(1.,texture2D(aoT,vAo.xy).r,kA);
        vec3 aoc=pow(vec3(max(aoV,.02)),1.15-.55*diffuseColor.rgb); reflectedLight.indirectDiffuse*=aoc; reflectedLight.indirectSpecular*=aoV*aoV; reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.6); reflectedLight.directSpecular*=aoV;`)
      .replace('#include <opaque_fragment>', `float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.); outgoingLight+=vExt.z*(.10+.9*fr)*(diffuseColor.rgb*.5+.5)*${glass ? '.5' : '.55'};
        ${glass ? 'diffuseColor.a=clamp(vExt.w+fr*.25+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.3)),0.,1.);' : ''}\n#include <opaque_fragment>`);
  }; m.customProgramCacheKey = () => glass ? 'g' : 'p'; return m; };
  const M = {
    paint: patch(new THREE.MeshStandardMaterial({ roughness: .40, metalness: 0, envMapIntensity: .92 })),
    chrome: patch(new THREE.MeshStandardMaterial({ color: '#d9dbdf', roughness: .17, metalness: 1, envMapIntensity: 1.15 })),
    steel: patch(new THREE.MeshStandardMaterial({ color: '#b2b6bd', roughness: .46, metalness: .30, envMapIntensity: .95, side: THREE.DoubleSide })),
    foot: patch(new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: .6 })),
    glass: patch(new THREE.MeshStandardMaterial({ roughness: .07, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.3, side: THREE.DoubleSide }), true),
  };
  const furniture = new THREE.Group(); scene.add(furniture);
  const inst = engine.meshes.map(({ name, k, matrix, color, ext }) => {
    const g = new THREE.BufferGeometry(); const s = geo[name]; for (const a of ['position','normal','uv']) g.setAttribute(a, s.attributes[a]); g.setIndex(s.index);
    const e = new THREE.InstancedBufferAttribute(ext, 4); e.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aExt', e);
    const m = new THREE.InstancedMesh(g, M[mat(name)], 0); m.instanceMatrix = new THREE.InstancedBufferAttribute(matrix, 16); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (mat(name) === 'paint' || mat(name) === 'glass') { m.instanceColor = new THREE.InstancedBufferAttribute(color, 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    m.frustumCulled = false; m.castShadow = mat(name) !== 'glass'; m.receiveShadow = true; if (mat(name) === 'glass') m.renderOrder = 5;
    m.count = 0; furniture.add(m); return m;
  });
  function sync() {
    for (let k = 0; k < inst.length; k++) {
      const m = inst[k], n = engine.count[k]; m.count = n; m.visible = n > 0; if (!n) continue;
      for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aExt]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    }
  }
  /** Karussell-Modul: alle Teile zu wenigen Meshes verschmolzen */
  const cache = new Map();
  function moduleGeometry(type, wide, m) {
    const key = [type, wide, m].join(); if (cache.has(key)) return cache.get(key);
    engine.x.thumb(type, wide ? 1 : 0, 0, m); const by = {}, X = new THREE.Matrix4();
    engine.meshes.forEach(({ name, k, matrix, color, ext }) => { for (let i = 0; i < engine.count[k]; i++) {
      const g = new THREE.BufferGeometry(), s = geo[name], n = s.attributes.position.count; for (const a of ['position','normal','uv']) g.setAttribute(a, s.attributes[a].clone()); g.setIndex(s.index.clone());
      g.applyMatrix4(X.fromArray(matrix, i * 16)); const e = new Float32Array(n * 4); for (let j = 0; j < n; j++) e.set(ext.subarray(i * 4, i * 4 + 4), j * 4); g.setAttribute('aExt', new THREE.BufferAttribute(e, 4));
      const key = mat(name); (by[key] ??= []).push(g); if (key === 'glass') by.tint = [...color.subarray(i * 3, i * 3 + 3)];
    } });
    const out = { tint: by.tint }; for (const k of Object.keys(M)) if (by[k]) out[k] = mergeGeometries(by[k]); cache.set(key, out); return out;
  }

  // ---------- Licht ----------
  const key = new THREE.SpotLight('#fffaf2', 60, 0, .62, .8, 1.6); key.castShadow = true; key.shadow.mapSize.setScalar(tier ? 2048 : 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 5;
  key.shadow.camera.near = 1; key.shadow.camera.far = 14; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#bcd0ff', 1.1); scene.add(rim, rim.target);
  const lampL = new THREE.PointLight('#ffb766', 0, 6, 1.8); scene.add(lampL);
  const ck = new THREE.DirectionalLight('#fff6e6', 2.1); ck.position.set(-2, 4, 5); carScene.add(ck);

  // ---------- Spiegelboden mit weichem Kontaktschatten ----------
  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, ...o });
  const mirror = rt(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const box = { value: new THREE.Vector4(0, 0, .8, .2) }, mode = { value: 0 }, room = { value: 0 }, bgA = { value: new THREE.Color() }, bgB = { value: new THREE.Color() }, res = { value: new THREE.Vector2(1, 1) };
  const floorU = { tM: { value: mirror.texture }, box, mode, room, res, lift: { value: 0 }, glowC: { value: new THREE.Color() } };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: floorU, vertexShader: 'varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
    fragmentShader: `uniform sampler2D tM; uniform vec4 box; uniform float mode,room,lift; uniform vec2 res; uniform vec3 glowC; varying vec3 w;
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){ vec2 uv=gl_FragCoord.xy/res; vec2 q=abs(w.xz-box.xy)-box.zw; float d=length(max(q,0.))+min(max(q.x,q.y),0.);
        float near=smoothstep(1.5,0.,d), rough=mix(.0035,.013,smoothstep(0.,.9,d)); vec3 c=vec3(0.); float a0=hash(gl_FragCoord.xy)*6.28;
        for(int i=0;i<10;i++){ float f=float(i)+.5, r=sqrt(f/10.), a=f*2.4+a0; c+=textureLod(tM,uv+vec2(cos(a),sin(a)*1.6)*r*rough,1.6+r).rgb; } c/=10.;
        float V=1.-saturate(normalize(cameraPosition-w).y); float refl=mix(.24,.12,mode)*mix(.55,1.6,V*V)*near*(1.-room*.72);
        float sh=exp(-max(d,0.)*mix(9.,5.5,mode))*mix(.75,.42,mode)*(1.-lift*.8)+smoothstep(.55,0.,d)*.12*(1.-lift*.5);
        vec3 pool=glowC*exp(-dot(w.xz-box.xy,w.xz-box.xy)*.16)*(1.-room);
        gl_FragColor=vec4(c*refl+pool*(1.-sh), clamp(sh,0.,.92)); }`.replaceAll('saturate(', 'clamp1(').replace('float hash', 'float clamp1(float x){return clamp(x,0.,1.);} float hash') }));
  floor.renderOrder = -5; scene.add(floor);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: bgA, b: bgB, c: { value: new THREE.Vector2(.5, .6) }, asp: { value: 1 } }, vertexShader: FSQ,
    fragmentShader: 'uniform vec3 a,b; uniform vec2 c; uniform float asp; varying vec2 vUv; void main(){ vec2 d=(vUv-c)*vec2(asp,1.25); gl_FragColor=vec4(mix(b,a,smoothstep(.85,.05,length(d))),1.); }' }));
  sky.frustumCulled = false; const skyScene = new THREE.Scene(); skyScene.add(sky);

  // ---------- Raum ----------
  const roomG = new THREE.Group(); roomG.visible = false; scene.add(roomG);
  const oak = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 8; i++) { let y = -r() * 500; while (y < 1024) { const h = 420 + r() * 300, l = 50 + r() * 9; x.fillStyle = `hsl(${32 + r() * 5} ${20 + r() * 7}% ${l + 9 - r() * 3}%)`; x.fillRect(i * 128, y, 128, h);
      for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(80,55,30,${r() * .09})`; const gx = i * 128 + r() * 126; x.fillRect(gx, y, .6 + r() * 1.8, h); } x.fillStyle = 'rgba(30,16,6,.55)'; x.fillRect(i * 128, y, 128, 1.6); x.fillRect(i * 128, y, 1.4, h); y += h; } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const wallM = new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: .95, envMapIntensity: .55 }), floorM = new THREE.MeshStandardMaterial({ map: oak, roughness: .55, envMapIntensity: .5 });
  const add = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; roomG.add(o); return o; };
  const fl = add(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), floorM, false); fl.position.y = -.002; const wl = add(new THREE.PlaneGeometry(12, 5), wallM, false); wl.position.set(0, 2.5, -.30);
  const skirt = add(new THREE.BoxGeometry(12, .09, .018), new THREE.MeshStandardMaterial({ color: '#e9e5dd', roughness: .6 }), false); skirt.position.set(0, .045, -.29);
  const plant = new THREE.Group(); plant.add(new THREE.Mesh(geo.plant, new THREE.MeshStandardMaterial({ color: '#2f5a35', roughness: .5, side: THREE.DoubleSide })), new THREE.Mesh(geo.pot, new THREE.MeshStandardMaterial({ color: '#efece6', roughness: .7, side: THREE.DoubleSide })));
  const lampG = new THREE.Group(), shadeM = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .5, side: THREE.DoubleSide }); const shade = new THREE.Mesh(geo.lampshade, shadeM); shade.position.set(.84, 1.14, 0);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.045, 20, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(6) })); bulb.position.set(.84, 1.20, 0); lampG.add(new THREE.Mesh(geo.lampstem, M.foot.clone()), shade, bulb); lampG.children[0].material = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .4, metalness: .6 });
  for (const g of [plant, lampG]) { g.traverse(o => { if (o.isMesh && o !== bulb && o !== shade) o.castShadow = o.receiveShadow = true; }); roomG.add(g); }
  const art = new THREE.Group(); { const fr = new THREE.Mesh(new THREE.BoxGeometry(.72, .92, .025), new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: .5 })), c = document.createElement('canvas'); c.width = 360; c.height = 460; const x = c.getContext('2d');
    x.fillStyle = '#f3efe6'; x.fillRect(0, 0, 360, 460); const P = ['#eac443', '#2b4bd0', '#c93f34', '#2b2c2f']; [[60,70,130,130,0],[190,70,110,60,3],[190,130,110,70,1],[60,200,60,190,2],[120,200,180,95,3],[120,295,90,95,1],[210,295,90,95,0]].forEach(([a,b,w,h,i]) => { x.fillStyle = P[i]; x.fillRect(a + 3, b + 3, w - 6, h - 6); });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const pic = new THREE.Mesh(new THREE.PlaneGeometry(.68, .88), new THREE.MeshStandardMaterial({ map: t, roughness: .8 })); pic.position.z = .0135; art.add(fr, pic); fr.castShadow = true; roomG.add(art); }

  // ---------- Hilfslinien: Vorschau und Auswahl ----------
  const accent = new THREE.Color('#ffcf3f');
  const cage = o => { const g = new THREE.Group(), b = new THREE.BoxGeometry(1, 1, 1); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(b), new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: o })), new THREE.Mesh(b, new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: o * .10, depthWrite: false }))); g.visible = false; g.renderOrder = 9; scene.add(g); return g; };
  const ghost = cage(.9), select = cage(.95); select.children[1].material.opacity = .02;

  // ---------- Funken ----------
  const SN = 420, sp = new Float32Array(SN * 3), sv = new Float32Array(SN * 3), sl = new Float32Array(SN), sg = new THREE.BufferGeometry(); let si = 0;
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('life', new THREE.BufferAttribute(sl, 1));
  const sparks = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: 'attribute float life; varying float l; uniform float px; void main(){ l=life; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=px*(.5+life)*16./-p.z; }',
    fragmentShader: 'varying float l; void main(){ if(l<=0.) discard; float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),3.)*l; gl_FragColor=vec4(vec3(1.,.78,.32)*a*3.5,a); }' })); sparks.frustumCulled = false; sparks.renderOrder = 8; scene.add(sparks);
  function spark(x, y, z, n, f) { for (let i = 0; i < n; i++) { const j = si++ % SN, a = Math.random() * 6.28, u = Math.random() * 2 - 1, s = f * (.25 + Math.random()); sp.set([x, y, z], j * 3); sv.set([Math.cos(a) * s * (1 - u * u), u * s + .25, Math.sin(a) * s * .6 + .15], j * 3); sl[j] = .7 + Math.random() * .4; } }
  function stepSparks(dt) { let any = false; for (let j = 0; j < SN; j++) if (sl[j] > 0) { any = true; sl[j] -= dt * 1.9; for (let k = 0; k < 3; k++) { sp[j * 3 + k] += sv[j * 3 + k] * dt; sv[j * 3 + k] *= 1 - 2.2 * dt; } sv[j * 3 + 1] -= 1.4 * dt; } sparks.visible = any; if (any) { sg.attributes.position.needsUpdate = sg.attributes.life.needsUpdate = true; } }

  // ---------- Bildkette: Szene, Unschärfe hinten im Karussell, Lichtschein, Ausgabe ----------
  const main = rt(4, 4, { samples: 4 }), soft = rt(4, 4), bloom = rt(4, 4, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), pass = (u, f, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: FSQ, fragmentShader: 'varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false, ...o })); m.frustumCulled = false; const s = new THREE.Scene(); s.add(m); s.u = u; return s; };
  const softP = pass({ t: { value: soft.texture }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=vec4(0.); for(int i=0;i<16;i++){ float f=float(i)+.5,r=sqrt(f/16.)*3.,a=f*2.4; c+=texture2D(t,vUv+vec2(cos(a),sin(a))*r*px); } gl_FragColor=c/16.; }', { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const brightP = pass({ t: { value: main.texture } }, 'uniform sampler2D t; void main(){ vec3 c=min(texture2D(t,vUv).rgb,vec3(6.)); float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.95,2.2,l),1.); }');
  const outP = pass({ t: { value: main.texture }, b: { value: bloom.texture }, day: mode, time: { value: 0 }, amt: { value: .5 }, zoom: { value: 0 } }, `uniform sampler2D t,b; uniform float day,time,amt,zoom;
    vec3 neutral(vec3 c){ float s=.8-.04,d=.15; float x=min(c.r,min(c.g,c.b)); float o=x*.35; c-=min(o,.02); float p=max(c.r,max(c.g,c.b)); if(p<s) return c; float q=1.-s; float n=1.-q*q/(p+q-s); c*=n/p; float g=1.-1./(d*(p-n)+1.); return mix(c,vec3(n),g); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+time)*43758.5453); }
    void main(){ vec2 d=vUv-.5; vec3 c; if(zoom>.003){ vec2 o=d*zoom*.012; c=vec3(texture2D(t,vUv+o).r,texture2D(t,vUv).g,texture2D(t,vUv-o).b); } else c=texture2D(t,vUv).rgb;
      vec3 g=vec3(0.); for(int i=1;i<6;i++) g+=textureLod(b,vUv,float(i)).rgb*(.34-.04*float(i)); c+=g*amt;
      c*=1.-dot(d,d)*mix(.55,.12,day); c=neutral(max(c,0.)); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)*.012,1.); }`);

  // ---------- Größe, Kamera ----------
  let W = 1, H = 1, dpr = 1;
  const view = { yaw: -.47, pitch: .20, zoom: 1, tyaw: -.47, tpitch: .20, tzoom: 1, sweep: 0, dist: 4, tx: 0, ty: .4, cx: 0, cy: 0, first: true };
  function resize(w, h, ratio) {
    W = w; H = h; dpr = ratio; R.setPixelRatio(1); R.setSize(Math.round(w * dpr), Math.round(h * dpr), false); const pw = canvas.width, ph = canvas.height;
    main.setSize(pw, ph); mirror.setSize(Math.max(2, pw >> 1), Math.max(2, ph >> 1)); bloom.setSize(Math.max(2, pw >> 2), Math.max(2, ph >> 2)); soft.setSize(Math.max(2, Math.round(w / 3)), Math.max(2, Math.round(h / 3)));
    softP.u.px.value.set(3 / w, 3 / h); res.value.set(pw, ph); sparks.material.uniforms.px.value = dpr; sky.material.uniforms.asp.value = w / h;
    cam.aspect = carCam.aspect = w / h;
  }
  const v = new THREE.Vector3(), rgt = new THREE.Vector3(), up = new THREE.Vector3(), fw = new THREE.Vector3();
  /** Kamera so weit weg, dass die Hülle b genau in die freie Fläche rect (px) passt */
  function frame(b, rect, dt, snap) {
    const k = view.first || snap ? 1e3 : 1, f = x => snap || view.first ? x : null;
    view.yaw = damp(view.yaw, view.tyaw + view.sweep, 7 * k, dt); view.pitch = damp(view.pitch, view.tpitch, 7 * k, dt); view.zoom = damp(view.zoom, view.tzoom, 8 * k, dt);
    const cx = ((rect.x + rect.w / 2) / W) * 2 - 1, cy = 1 - ((rect.y + rect.h / 2) / H) * 2; view.cx = damp(view.cx, cx, 5 * k, dt); view.cy = damp(view.cy, cy, 5 * k, dt);
    const fov = 30, P1 = 1 / Math.tan(fov * Math.PI / 360), P0 = P1 / (W / H);
    fw.set(Math.sin(view.yaw) * Math.cos(view.pitch), Math.sin(view.pitch), Math.cos(view.yaw) * Math.cos(view.pitch)); rgt.set(Math.cos(view.yaw), 0, -Math.sin(view.yaw)); up.crossVectors(fw, rgt);
    const mx = (b[0] + b[3]) / 2, my = (b[1] + b[4]) / 2, mz = (b[2] + b[5]) / 2, hw = rect.w / W, hh = rect.h / H; let need = 1.2, ylo = 1e9, yhi = -1e9;
    for (let pass = 0; pass < 2; pass++) { need = 1.2; for (let i = 0; i < 8; i++) { v.set(b[i & 1 ? 3 : 0] - mx, b[i & 2 ? 4 : 1] - my, b[i & 4 ? 5 : 2] - mz); const z = v.dot(fw); need = Math.max(need, Math.abs(v.dot(rgt)) * P0 / hw + z, Math.abs(v.dot(up)) * P1 / hh + z); } }
    view.dist = damp(view.dist, need / view.zoom, 4.2 * k, dt); view.tx = damp(view.tx, mx, 4.2 * k, dt); view.ty = damp(view.ty, my, 4.2 * k, dt); view.first = false;
    v.set(view.tx, view.ty, 0); cam.position.copy(fw).multiplyScalar(view.dist).add(v); cam.position.y = Math.max(.06, cam.position.y); cam.lookAt(v);
    for (const c of [cam, carCam]) { c.fov = fov; c.updateProjectionMatrix(); c.projectionMatrix.elements[8] = -view.cx; c.projectionMatrix.elements[9] = -view.cy; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
    cam.updateMatrixWorld(); carCam.updateMatrixWorld();
    sky.material.uniforms.c.value.set((view.cx + 1) / 2, (view.cy + 1) / 2 + .06);
    const wx = (b[3] - b[0]) / 2; box.value.set(damp(box.value.x, mx, 6 * k, dt), 0, damp(box.value.z, wx, 6 * k, dt), .19);
    const span = Math.max(b[4], wx * 2) ; key.position.set(mx - 1.6 - span * .5, 3.2 + b[4] * .8, 3.6 + span * .6); key.target.position.set(mx, b[4] * .42, 0); key.target.updateMatrixWorld(); rim.position.set(mx + 4, 3, -3); rim.target.position.set(mx, .4, 0); rim.target.updateMatrixWorld();
    const kd = key.position.distanceTo(key.target.position); key.angle = Math.min(1.1, Math.atan((span * .75 + .9) / kd)); key.userData.d = kd;
    plant.position.set(b[3] + .52, 0, .02); lampG.position.set(b[0] - .50, 0, -.05); art.position.set(mx + (b[3] - b[0]) * .16, Math.max(1.62, b[4] + .62), -.285); art.visible = b[4] < 1.3; plant.visible = lampG.visible = true;
  }
  const NIGHT = { a: new THREE.Color('#15181f'), b: new THREE.Color('#08090c'), g: new THREE.Color('#101218') }, DAY = { a: new THREE.Color('#f6f5f1'), b: new THREE.Color('#d3d2cc'), g: new THREE.Color('#000') };
  let dayV = 0, roomV = 0, primed = false;
  const mirrorCam = new THREE.PerspectiveCamera();
  /** @param s {day, room, lift, dt, time, zoom, car} */
  function render(s) {
    dayV = damp(dayV, s.day ? 1 : 0, 6, s.dt); roomV = damp(roomV, s.room ? 1 : 0, 6, s.dt); mode.value = dayV; room.value = roomV; roomG.visible = roomV > .5; floorU.lift.value = s.lift;
    bgA.value.lerpColors(NIGHT.a, DAY.a, dayV); bgB.value.lerpColors(NIGHT.b, DAY.b, dayV); floorU.glowC.value.copy(NIGHT.g).multiplyScalar(1 - dayV);
    scene.environment = carScene.environment = dayV > .5 ? env.day : env.night; const rm = roomG.visible;
    key.intensity = (dayV > .5 ? 19 : rm ? 13 : 24) * Math.pow(key.userData.d / 3.5, 1.6); scene.environmentIntensity = rm ? (dayV > .5 ? .72 : .34) : 1; rim.intensity = rm ? .15 : 1.1;
    lampL.intensity = rm ? (dayV > .5 ? .4 : 5) : 0; lampL.position.copy(lampG.position).add(v.set(.84, 1.10, .1)); bulb.material.color.set('#ffd9a0').multiplyScalar(dayV > .5 ? 1.5 : 6);
    carScene.environmentIntensity = 1; R.info.reset();
    if (!primed) { primed = true; R.setRenderTarget(main); R.render(scene, cam); } // Schatten einmal vorab
    // Spiegelung: Kamera unter den Boden klappen
    floor.visible = false; const rv = roomG.visible; roomG.visible = false; const gv = ghost.visible, sv = select.visible; ghost.visible = select.visible = false;
    mirrorCam.projectionMatrix.copy(cam.projectionMatrix); mirrorCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mirrorCam.matrixAutoUpdate = false;
    furniture.scale.y = -1; furniture.updateMatrixWorld(true); mirrorCam.matrixWorld.copy(cam.matrixWorld); mirrorCam.matrixWorldInverse.copy(cam.matrixWorldInverse); mirrorCam.matrixWorldAutoUpdate = false;
    R.shadowMap.autoUpdate = false; R.setRenderTarget(mirror); R.setClearColor(0, 1); R.clear(); R.render(scene, mirrorCam);
    furniture.scale.y = 1; furniture.updateMatrixWorld(true); floor.visible = true; roomG.visible = rv; ghost.visible = gv; select.visible = sv;
    R.shadowMap.autoUpdate = true;
    R.setRenderTarget(main); R.clear(); if (!rm) R.render(skyScene, quadCam); R.render(scene, cam);
    if (s.car) { // Karussell: hinten weich, vorne scharf
      s.car.show('soft', dayV < .5 && !rm); R.setRenderTarget(soft); R.setClearColor(0, 0); R.clear(); R.render(carScene, carCam); R.setClearColor(0, 1);
      R.shadowMap.autoUpdate = false; R.setRenderTarget(main); R.render(softP, quadCam); R.clearDepth(); s.car.show('sharp'); R.render(carScene, carCam); R.shadowMap.autoUpdate = true;
    }
    R.setRenderTarget(bloom); R.render(brightP, quadCam); outP.u.time.value = s.time % 10; outP.u.zoom.value = s.zoom; outP.u.amt.value = dayV > .5 ? .18 : .55; R.setRenderTarget(null); R.render(outP, quadCam);
  }
  const project = (x, y, z) => { v.set(x, y, z).project(cam); return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, z: v.z }; };
  const ray = (px, py) => { const o = cam.position, d = new THREE.Vector3(px / W * 2 - 1, 1 - py / H * 2, .5).unproject(cam).sub(o).normalize(); return [o.x, o.y, o.z, d.x, d.y, d.z]; };
  return { THREE, R, scene, carScene, cam, carCam, M, view, ghost, select, sync, moduleGeometry, resize, frame, render, project, ray, spark, stepSparks, patch, get size() { return { W, H, dpr }; } };
}
