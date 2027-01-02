// Live-Kamera (WebXR): Das Möbel steht in echter Größe im eigenen Raum. Kamerabild und Raumdaten bleiben im Browser, nichts wird gesendet.
import * as THREE from 'three';
import { createEngine, palette, centre, solids, outer } from './engine.js'; import { mat } from './parts.js'; import { CASTS, CAST, boxes } from './cast.js'; import { studio } from './studio.js';
import { hasFront, COLORS } from './design.js'; import * as audio from './audio.js'; import { $, icons } from './ui.js'; import { T } from './i18n.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (k, dt) => 1 - Math.exp(-k * dt), smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Kürzester Weg von einem Winkel zum anderen */
const arc = (a, b) => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
const HUE = [.13, .95, .76], WARM = [1, .78, .20];
let asked; /** Kann dieser Browser 3D über das Kamerabild legen? */
export const canLive = () => asked ??= Promise.resolve(navigator.xr?.isSessionSupported?.('immersive-ar')).then(v => !!v, () => false);

// ---------- Materialien ----------
/** Wie auf der Bühne: gebackener Schatten, Einrast-Glanz und Glasdeckkraft je Bauteil, sonst schlank */
function slim(ao, look, glass) {
  const m = new THREE.MeshStandardMaterial(look); m.onBeforeCompile = s => { s.uniforms.aoT = { value: ao };
    s.vertexShader = 'attribute vec4 aExt; varying vec4 vExt; varying vec3 vAo; varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vExt=aExt; vAo=vec3(uv,normal.y); vH=(instanceMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = 'float sq(float x){ return x*x; } uniform sampler2D aoT; varying vec4 vExt; varying vec3 vAo; varying float vH;\n' + s.fragmentShader
      .replace('#include <aomap_fragment>', `float kA=mix(vExt.y,vExt.x,step(.5,vAo.z)); float aoV=mix(1.,texture2D(aoT,vAo.xy).r,kA); float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)); vec3 aoc=pow(vec3(max(aoV,.02)),1.15-.55*mix(vec3(mx),diffuseColor.rgb,.5));
        float low=smoothstep(-.10,.46,vH); reflectedLight.indirectDiffuse*=aoc*mix(.66,1.,low); reflectedLight.indirectSpecular*=aoV*aoV*mix(.6,1.,low); reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.6)*smoothstep(0.,.04,aoV); reflectedLight.directSpecular*=aoV;`)
      .replace('#include <opaque_fragment>', `float fr=sq(1.-saturate(dot(normal,normalize(vViewPosition)))); outgoingLight+=vExt.z*(.10+.9*fr)*(diffuseColor.rgb*.5+.5)*.55;
        ${glass ? 'diffuseColor.a=clamp(vExt.w+fr*.25+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.3)),0.,1.);' : ''}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => glass ? 'live-g' : 'live'; return m;
}
const paints = ao => ({
  paint: slim(ao, { roughness: .40 }), chrome: slim(ao, { color: '#d9dbdf', roughness: .17, metalness: 1 }), steel: slim(ao, { color: '#b2b6bd', roughness: .46, metalness: .30, side: THREE.DoubleSide }),
  inlay: slim(ao, { color: '#b2b6bd', roughness: .46, metalness: .30, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }),
  cast: slim(ao, { color: '#8d8f92', roughness: .50, metalness: .72 }), foot: slim(ao, { color: '#0b0b0c', roughness: .6 }), messing: slim(ao, { color: '#e0bf79', roughness: .30, metalness: 1 }), glass: slim(ao, { roughness: .07, transparent: true, depthWrite: false, side: THREE.DoubleSide }, true),
});
/** Hologramm, erst nur die Tiefe, dann die vorderste Fläche. Farben sind schon mit der Deckkraft malgenommen, so leuchtet es auf dem Kamerabild. */
const veil = (U, depth) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, premultipliedAlpha: true, colorWrite: !depth, depthWrite: depth, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 3,
  vertexShader: 'varying vec3 vN,vV,vL; void main(){ vec4 l=instanceMatrix*vec4(position,1.); vL=l.xyz; vec4 m=modelViewMatrix*l; vV=-m.xyz; vN=normalMatrix*(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*m; }',
  fragmentShader: `varying vec3 vN,vV,vL; uniform float t,k,rise,top; uniform vec3 hue; void main(){ float h=rise*(top+.12)-vL.y; if(h<0.) discard;
    float f=1.-abs(dot(normalize(vN),normalize(vV))); f*=f; float w=fwidth(vL.y)*200., line=.5+.5*sin(vL.y*400.-t*3.)*clamp(1.6-w,0.,1.), s=vL.y-(fract(t*.24)*1.5-.25)*top, scan=exp(-abs(s)*18.)*step(rise,2.);
    float v=(.17+1.05*f+.13*line+.45*scan)*k+exp(-h*26.)*(1.-smoothstep(.9,1.,rise))*1.2; gl_FragColor=vec4(hue*v+vec3(.30)*f*f*k,min(.9,(.24+.30*f)*k)); }` });
const RECT = `varying vec3 wP; uniform vec4 bx[${CASTS}]; uniform float by[${CASTS}]; float sd(vec2 p){ float d=9.; for(int i=0;i<${CASTS};i++){ if(by[i]<=0.) break; vec2 q=abs(p-.5*(bx[i].xz+bx[i].yw))-.5*(bx[i].yw-bx[i].xz); d=min(d,length(max(q,0.))+min(max(q.x,q.y),0.)); } return d; }\n`;
const onFloor = (U, frag) => new THREE.ShaderMaterial({ uniforms: U, transparent: true, premultipliedAlpha: true, depthWrite: false, vertexShader: 'varying vec3 wP; void main(){ wP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: frag });

/** Alle Bauteile eines Kerns als Instanzen: Formen geteilt, Lage und Farbe direkt aus seinem Speicher */
function kit(src, geo, dress, order) {
  const g = new THREE.Group(), list = src.meshes.filter(q => q.name !== 'thread').map(({ name, k, matrix, color, ext }) => {
    const b = new THREE.BufferGeometry(), s = geo[name], kind = mat(name), at = new THREE.InstancedBufferAttribute(matrix, 16), e = new THREE.InstancedBufferAttribute(ext, 4), c = new THREE.InstancedBufferAttribute(color, 3);
    for (const a of ['position', 'normal', 'uv']) b.setAttribute(a, s.attributes[a]); b.setIndex(s.index); b.setAttribute('aExt', e); for (const a of [at, e, c]) a.setUsage(THREE.DynamicDrawUsage);
    const m = dress(kind).map((M, i) => { const q = new THREE.InstancedMesh(b, M, 0); q.instanceMatrix = at; if (kind === 'paint' || kind === 'glass') q.instanceColor = c; q.frustumCulled = q.visible = false; q.renderOrder = order + i + (kind === 'glass' ? 5 : 0); g.add(q); return q; }); return { k, m, all: [at, e, c] };
  });
  return { g, sync() { for (const { k, m, all } of list) { const n = src.count[k]; for (const q of m) { q.count = n; q.visible = n > 0; } if (n) for (const a of all) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } } };
}

/** Maßlinien mit Zahlen in Zentimetern. Es sind die echten Außenmaße, so wie man sie im Raum misst. */
function rulers([w, h, t], z) {
  const g = new THREE.Group(), line = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), gold = new THREE.MeshBasicMaterial({ color: '#eac443', toneMapped: false }), cube = new THREE.BoxGeometry(1, 1, 1), tags = [];
  const bar = (m, x, y, z, a, b, c) => { const q = new THREE.Mesh(cube, m); q.position.set(x, y, z); q.scale.set(a, b, c); to.add(q); }, T = .0042, E = .05, front = new THREE.Group(); let to = front; g.add(front);
  const tag = (n, x, y, z) => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = 320; c.height = 128; q.font = '700 62px Inter,system-ui,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; const s = `${Math.round(n * 100)} cm`, b = q.measureText(s).width + 62; q.fillStyle = 'rgba(14,15,20,.86)'; q.beginPath(); q.roundRect(160 - b / 2, 16, b, 96, 34); q.fill(); q.fillStyle = '#fff'; q.fillText(s, 160, 67);
    const u = new THREE.CanvasTexture(c); u.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: u, depthTest: false, depthWrite: false, toneMapped: false })); p.position.set(x, y, z); p.renderOrder = 40; to.add(p); tags.push(p); };
  const a = w / 2, f = t / 2 + .09, r = a + .09; bar(line, 0, .006, f, w, T, T); bar(gold, -a, .006, f, T * 1.6, T, E); bar(gold, a, .006, f, T * 1.6, T, E); tag(w, 0, .006, f + .10); to = g;
  bar(line, r, h / 2, t / 2, T, h, T); bar(gold, r, 0, t / 2, E, T * 1.6, T); bar(gold, r, h, t / 2, E, T * 1.6, T); tag(h, r + .15, h / 2, t / 2);
  bar(line, r, .006, 0, T, T, t); bar(gold, r, .006, -t / 2, E, T, T * 1.6); bar(gold, r, .006, t / 2, E, T, T * 1.6); tag(t, r + .17, .006, 0);
  g.position.z = z; return { g, front, face(eye, k) { const v = new THREE.Vector3(); for (const p of tags) { const s = clamp(p.getWorldPosition(v).distanceTo(eye), .5, 5) * .135 * k; p.scale.set(s, s * .4, 1); } } };
}

/** Die Kamera öffnen. Muss direkt auf ein Tippen folgen, sonst lehnt der Browser ab.
 *  paint(i): färbt den Entwurf und gibt ihn zurück, end(): nach dem Schließen */
export async function startLive({ wasm, geo, ao: shade }, d, { open = [], calm = false, name = '', paint, end = () => {} } = {}) {
  const box = $('#live'), say$ = box.querySelector('.say'), q$ = s => box.querySelector(s); let phase = '', over = false, R;
  const set = p => { box.dataset.phase = phase = p; }; let said = 0, clock = 0, tip = ''; const say = (t, sec = 1e9) => { said = clock + sec; if (t && say$.textContent !== t) say$.textContent = t; say$.classList.toggle('on', !!t); }, known = () => { tip = ''; if (said < 1e8) say(''); };
  box.hidden = false; set('seek'); say(T('Richte die Kamera auf den Boden\nund bewege das Handy langsam.'));
  let session; try { session = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay', 'anchors', 'light-estimation'], domOverlay: { root: box } }); } catch (e) { box.hidden = true; throw e; }
  const off = new AbortController(), on = (el, n, f) => el.addEventListener(n, f, { signal: off.signal });
  session.addEventListener('end', () => { if (over) return; over = true; off.abort(); box.hidden = true; setTimeout(() => { R?.setAnimationLoop(null); R?.dispose(); R?.forceContextLoss(); end(); }, 0); });
  try {
    // ---------- Aufbau ----------
    // Zuerst das Kamerabild, das Möbel entsteht dahinter. So bleibt der Bildschirm nicht schwarz.
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.NeutralToneMapping; R.xr.enabled = true; R.xr.setReferenceSpaceType('local');
    const sharp = globalThis.XRWebGLLayer?.getNativeFramebufferScaleFactor?.(session); if (sharp > 1) R.xr.setFramebufferScaleFactor(clamp(sharp * .85, 1, 1.5));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, .05, 30), empty = new THREE.Scene(); await R.xr.setSession(session); if (over) return null; R.setAnimationLoop(() => { if (!over) R.render(empty, cam); });
    const core = await createEngine(wasm), spirit = await createEngine(wasm), x0 = centre(d); for (const e of [core, spirit]) { palette(e); e.setGrid(d, x0); }
    spirit.x.rebuild(3, 0, 0); spirit.x.update(9, 9); const size = outer(spirit), io = [...spirit.io.subarray(0, 6)], mid = [(io[0] + io[3]) / 2, (io[2] + io[5] - .03) / 2], half = [size[0] / 2, size[2] / 2], top = size[1];
    const ao = await new THREE.TextureLoader().loadAsync(shade); ao.flipY = false; ao.colorSpace = THREE.NoColorSpace; ao.anisotropy = 4; if (over) return null;
    const root = new THREE.Group(), stand = new THREE.Group(), inner = new THREE.Group(); scene.add(root); root.add(stand); stand.add(inner); inner.position.set(-mid[0], 0, -mid[1]); stand.visible = false;
    const pm = new THREE.PMREMGenerator(R); scene.environment = studio(pm, true); scene.environmentIntensity = .78; const key = new THREE.DirectionalLight('#fff6ea', 1.5), glow = new THREE.LightProbe(); key.position.set(-.45, 1.5, .7); scene.add(key, glow);
    const M = paints(ao), real = kit(core, geo, k => [M[k]], 0), U = { t: { value: 0 }, k: { value: 0 }, rise: { value: 0 }, top: { value: top }, hue: { value: new THREE.Vector3(...HUE) } }, V = [veil(U, true), veil(U, false)], ghost = kit(spirit, geo, () => V, 20); ghost.sync(); inner.add(ghost.g, real.g); real.g.visible = false;
    const F = { ...U, bx: { value: Array.from({ length: CASTS }, () => new THREE.Vector4()) }, by: { value: new Array(CASTS).fill(0) }, sun: { value: new THREE.Vector3(-.3, .8, .4) }, wide: { value: .22 }, dark: { value: .30 }, on: { value: 0 }, mark: { value: 0 }, wave: { value: 9 }, rear: { value: 0 }, mid: { value: new THREE.Vector2(...mid) } };
    boxes(solids(d, x0)).slice(0, CASTS).forEach((q, i) => { F.bx.value[i].set(q[0], q[1], q[2], q[3]); F.by.value[i] = q[4]; });
    const sheet = r => { const s = new THREE.PlaneGeometry(size[0] + r, size[2] + r).rotateX(-Math.PI / 2); s.translate(mid[0], 0, mid[1]); return s; };
    const dusk = new THREE.Mesh(sheet(5 + top), onFloor(F, CAST + `uniform float on,rear; ${RECT.slice(RECT.indexOf('float sd'))} void main(){ float e=sd(wP.xz), c=.66*smoothstep(.13,-.09,e)+.12*exp(-max(e,0.)*7.), s=dark*shadow(wP)*exp(-max(e,0.)*.55); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-c)*(1.-s))*on*mix(1.,step(-.212,wP.z),rear)); }`)); dusk.renderOrder = -3;
    // An der Wand fällt der Schatten auf sie statt auf den Boden dahinter
    const flank = new THREE.Mesh(new THREE.PlaneGeometry(size[0] + 3.4, top + 1.5).translate(mid[0], (top + 1.5) / 2, -.212), onFloor(F, CAST + `uniform float on,rear; void main(){ float e=9.; for(int i=0;i<${CASTS};i++){ if(by[i]<=0.) break; vec2 q=vec2(abs(wP.x-.5*(bx[i].x+bx[i].y))-.5*(bx[i].y-bx[i].x),wP.y-by[i]); e=min(e,length(max(q,0.))+min(max(q.x,q.y),0.)); }
      float s=dark*shadow(wP)*exp(-max(e,0.)*1.1), c=.34*exp(-max(e,0.)*16.); gl_FragColor=vec4(0.,0.,0.,(1.-(1.-c)*(1.-s))*on*rear); }`)); flank.renderOrder = -3;
    const plan = new THREE.Mesh(sheet(5), onFloor(F, RECT + `uniform float t,mark,wave,rear; uniform vec2 mid; uniform vec3 hue; void main(){ vec2 p=wP.xz; float d=sd(p)-.012, w=max(fwidth(d),.0006), o=max(d,0.);
      float edge=1.-smoothstep(.0035,.0035+w*1.5,abs(d)), g1=.5*exp(-o*15.)*step(0.,d); vec2 g=abs(fract(p/.2+.5)-.5)*.2; float gw=max(max(fwidth(p.x),fwidth(p.y)),.0006), net=(1.-smoothstep(.0008,.0008+gw*1.4,min(g.x,g.y)))*exp(-o*2.1)*.42*step(0.,d)*min(1.,.012/gw);
      vec2 q=vec2(abs(p.x),p.y-.19-.10); float a=max(-q.y,(q.x*.8+q.y-.05)*.78), dart=1.-smoothstep(-w,w,a), ring=exp(-abs(d-wave)*13.)*exp(-wave*1.2)*step(0.,d);
      float b=mix(1.,smoothstep(-.216,-.205,p.y),rear), v=(edge*1.1+(g1+net)*b+dart*(.65+.35*sin(t*4.)))*mark+ring*1.1*b; gl_FragColor=vec4(hue*v+vec3(.35)*edge*mark,min(.8,v*.42)); }`)); plan.position.y = .003; plan.renderOrder = -2; inner.add(dusk, flank, plan);
    const rule = rulers(size, 0); stand.add(rule.g); rule.g.visible = false;
    // Zwei Strahlen suchen Flächen: einer durch die Bildmitte, einer schräg nach unten. So bleibt der Boden bekannt, auch wenn die Kamera auf die Wand zeigt.
    const viewer = await session.requestReferenceSpace('viewer'), source = await session.requestHitTestSource({ space: viewer }), low = globalThis.XRRay ? await session.requestHitTestSource({ space: viewer, offsetRay: new XRRay({ x: 0, y: 0, z: 0 }, { x: 0, y: -.54, z: -.84 }) }).catch(() => null) : null, sky = await session.requestLightProbe?.().catch(() => null) ?? null; if (over) return null;
    { real.g.visible = stand.visible = rule.g.visible = true; core.x.rebuild(3, 0, 0); core.x.update(9, 9); real.sync(); await R.compileAsync(scene, cam).catch(() => {}); real.g.visible = stand.visible = rule.g.visible = false; if (over) return null; } // alles einmal übersetzen, damit später nichts stockt

    // ---------- Boden und Wände ----------
    const eye = new THREE.Vector3(), look = new THREE.Vector3(), pos = { x: 0, z: 0, yaw: 0 }, aim = { x: 0, z: 0, yaw: 0 }, walls = []; let floor = null, level = null, docked = null, last = 0, lost = 0, tried = 0, shown = 0;
    /** Der Boden ist die tiefste waagerechte Fläche, die oft genug gesehen wurde. Tische zählen so nur, bis er selbst gefunden ist. Steht das Möbel, verfeinert sich nur noch seine Höhe. */
    const levels = []; function ground(y) {
      if (eye.y - y < .3) return; let l = levels.find(l => Math.abs(l.y - y) < .05); if (!l) { if (levels.length > 9) levels.shift(); levels.push(l = { y, n: 0 }); } l.y += (y - l.y) * Math.max(.05, 1 / ++l.n);
      const first = floor === null; let best = null; for (const q of levels) if (q.n > (first ? 4 : 14) && !(q.y > best?.y)) best = q; if (!best || phase === 'stand' && Math.abs(best.y - floor) > .05) return; floor = best.y; if (first) { level = floor; found(); }
    }
    /** Wände merken, damit das Möbel auch dann einrastet, wenn die Kamera gerade nicht auf sie zeigt */
    function wall(m) {
      let x = m[4], z = m[6]; const l = Math.hypot(x, z); x /= l; z /= l; if ((eye.x - m[12]) * x + (eye.z - m[14]) * z < 0) { x = -x; z = -z; } const c = x * m[12] + z * m[14], u = z * m[12] - x * m[14];
      const w = walls.find(w => w.x * x + w.z * z > .966 && Math.abs(w.x * m[12] + w.z * m[14] - w.c) < .14); if (!w) { if (walls.length > 11) walls.shift(); walls.push({ x, z, c, a: u, b: u, n: 1 }); return; }
      const k = Math.max(.04, 1 / ++w.n); w.x += (x - w.x) * k; w.z += (z - w.z) * k; const r = Math.hypot(w.x, w.z); w.x /= r; w.z /= r; w.c += (w.x * m[12] + w.z * m[14] - w.c) * k; w.a = Math.min(w.a, u); w.b = Math.max(w.b, u);
    }
    /** Steht p nah an einer Wand oder dahinter, rückt es mit dem Rücken an sie heran, in der Ecke auch mit der Seite */
    function dock(p, reach, strict) {
      let best = null, near = 1e9; for (const w of walls) { if (w.n < 5) continue; const e = w.x * eye.x + w.z * eye.z - w.c, s = w.x * p.x + w.z * p.z - w.c; if (e < half[1] || s > half[1] + reach || strict && (s < -.3 || Math.abs(arc(p.yaw, Math.atan2(w.x, w.z))) > .6)) continue;
        const k = s < 0 ? e / (e - s) : 1, x = eye.x + (p.x - eye.x) * k, z = eye.z + (p.z - eye.z) * k, u = w.z * x - w.x * z, far = Math.hypot(x - eye.x, z - eye.z); if (u < w.a - .8 || u > w.b + .8 || far > near) continue; near = far; const c = w.c + half[1] + .012; best = { w, x: w.x * c + w.z * u, z: w.z * c - w.x * u, yaw: Math.atan2(w.x, w.z) }; }
      if (best) for (const w of walls) if (w.n > 4 && Math.abs(w.x * best.w.x + w.z * best.w.z) < .3) { const s = w.x * best.x + w.z * best.z - w.c - half[0] - .012; if (s < .14 && s > -half[0] * 1.6) { best.x -= w.x * s; best.z -= w.z * s; } }
      return best;
    }

    // ---------- Ablauf ----------
    let backed = false, fade = 0, build = 0, dims = 0, dimsOn = false, all = false, apart = false, held = null, yaws = null, tap = null, anchor = null, zero = null, pin = false, stamp = 0; const doors = new Set(), fingers = new Map(), buzz = n => navigator.vibrate?.(n);
    const fronts = () => d.cols.flatMap((q, c) => q.k ? [] : q.cells.flatMap((m, r) => hasFront(m.t) ? [[r, c]] : []));
    const press = (n, v) => q$(`[data-l=${n}]`).setAttribute('aria-pressed', v), hue = (a, k) => a.forEach((v, i) => { const h = U.hue.value; h.setComponent(i, h.getComponent(i) + (v - h.getComponent(i)) * k); });
    function found() { set('aim'); say(T('Ziel auf die Stelle, an der es stehen soll.')); buzz(12); stand.visible = true; ghost.g.visible = true; real.g.visible = false; build = 0; U.rise.value = calm ? 1 : 0; fade = 1; shown = 0; }
    /** Leere Bühne für den nächsten Aufbau, damit wieder alle Teile einfliegen */
    function blank() { core.setGrid({ cols: [] }, x0); core.x.rebuild(3, 0, 0); core.x.update(9, 9); core.x.update(9, 9); core.setGrid(d, x0); }
    function place() {
      if (phase !== 'aim') return; set('stand'); audio.unlock(); audio.whoosh(true, .16); buzz(22); Object.assign(aim, docked || aim); blank(); core.x.rebuild(calm ? 3 : 1, 0, 0); core.x.clear_open(); doors.clear(); all = apart = dimsOn = false; for (const n of ['open', 'apart', 'dims']) press(n, false); core.x.set_targets(0, 0); real.g.visible = true; build = 1e-4; F.wave.value = 0; fade = calm ? 0 : .5; pin = true;
      say(T('Mit einem Finger schieben, mit zwei Fingern drehen.'), 6); tip = list.length ? T('Tippe auf eine Front, dann öffnet sie sich.') : ''; for (const [r, c] of open) toggle(r, c, true);
    }
    function again() { release(); set('aim'); say(T('Ziel auf die Stelle, an der es stehen soll.')); audio.whoosh(false, .12); real.g.visible = false; ghost.g.visible = true; build = 0; U.rise.value = calm ? 1 : 0; fade = 1; dimsOn = false; press('dims', false); shown = 0; }
    /** Verankerung lösen: Was der Anker verschoben hat, geht in die Lage des Möbels über */
    function release() { stand.updateWorldMatrix(true, false); const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(); stand.matrixWorld.decompose(p, q, new THREE.Vector3()); e.setFromQuaternion(q, 'YXZ'); pos.x = p.x; pos.z = p.z; pos.yaw = e.y; Object.assign(aim, pos); root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); try { anchor?.delete(); } catch { } anchor = zero = null; stamp++; pin = false; }
    function toggle(r, c, v) { const k = r + ' ' + c; v ??= !doors.has(k); doors[v ? 'add' : 'delete'](k); core.x.set_open(r, c, v ? 1 : 0); all = doors.size > 0 && doors.size === fronts().length; press('open', all); }

    // ---------- Finger ----------
    const from = new THREE.Vector3(), to = new THREE.Vector3(), O = new THREE.Vector3(), D = new THREE.Vector3(), inv = new THREE.Matrix4();
    const ray = (x, y) => { from.setFromMatrixPosition(cam.matrixWorld); to.set(x / box.clientWidth * 2 - 1, 1 - y / box.clientHeight * 2, .5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld).sub(from).normalize(); };
    const local = () => { inv.copy(inner.matrixWorld).invert(); O.copy(from).applyMatrix4(inv); D.copy(to).transformDirection(inv); };
    /** Höhe über dem Boden, in der der Finger das Möbel berührt */
    function touched() { local(); let a = 0, b = 1e9; const lo = [io[0], 0, io[2]], hi = [io[3], top, io[5]]; [O.x, O.y, O.z].forEach((o, i) => { const v = [D.x, D.y, D.z][i] || 1e-7, p = (lo[i] - o) / v, q = (hi[i] - o) / v; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }); return a <= b ? O.y + D.y * a : 0; }
    const under = h => { const s = to.y < -.03 ? (level + h - from.y) / to.y : 9, k = Math.min(s, 7); return [from.x + to.x * k, from.z + to.z * k]; };
    const twist = () => { const [a, b] = [...fingers.values()]; return Math.atan2(b.y - a.y, b.x - a.x); };
    on(box, 'pointerdown', e => { if (e.target.closest('button,.card')) return; audio.unlock(); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { box.setPointerCapture(e.pointerId); } catch { } tap = fingers.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; held = null; if (fingers.size === 2 && phase === 'stand') { release(); yaws = { a: twist(), yaw: aim.yaw }; } });
    on(box, 'pointermove', e => { const f = fingers.get(e.pointerId); if (!f) return; f.x = e.clientX; f.y = e.clientY; if (phase !== 'stand') return;
      if (fingers.size === 2 && yaws) { backed = false; aim.yaw = yaws.yaw - arc(yaws.a, twist()); for (const w of walls) if (w.n > 4) for (let k = 0; k < 4; k++) { const v = arc(aim.yaw, Math.atan2(w.x, w.z) + k * Math.PI / 2); if (Math.abs(v) < .07) aim.yaw += v; } return; }
      if (fingers.size > 1) return; if (tap && Math.hypot(f.x - tap.x, f.y - tap.y) > 9) { release(); ray(tap.x, tap.y); const h = clamp(touched(), 0, Math.max(0, from.y - level - .35)), p = under(h); held = { h, x: aim.x - p[0], z: aim.z - p[1] }; tap = null; }
      if (held) { ray(f.x, f.y); const p = under(held.h), g = { x: p[0] + held.x, z: p[1] + held.z, yaw: held.yaw ??= aim.yaw }, w = dock(g, .22, true); if (w && !held.on) { audio.snap(); buzz(10); } held.on = backed = !!w; Object.assign(aim, w ? { x: w.x, z: w.z, yaw: w.yaw } : g); } });
    const lift = e => { if (!fingers.delete(e.pointerId)) return; if (tap && e.type === 'pointerup' && performance.now() - tap.t < 450) { if (phase === 'aim') place(); else if (phase === 'stand') { ray(tap.x, tap.y); local(); const h = core.x.pick(O.x, O.y, O.z, D.x, D.y, D.z), r = h >> 5, c = h & 31; if (h >= 0 && hasFront(d.cols[c]?.cells[r]?.t) && !d.cols[c].k) { toggle(r, c); known(); audio.tick(); } } } tap = null; if (held || yaws) pin = true; held = yaws = null; };
    on(box, 'pointerup', lift); on(box, 'pointercancel', lift); on(box, 'beforexrselect', e => e.preventDefault());
    if (!session.domOverlayState) on(session, 'select', () => phase === 'stand' ? again() : place()); // ohne Bedienung im Bild: Tippen stellt hin und holt zurück

    // ---------- Knöpfe ----------
    const list = fronts(); q$('[data-l=open]').hidden = !list.length; q$('.who b').textContent = name; q$('.who small').textContent = size.map(v => Math.round(v * 100)).join(' × ') + ' cm'; icons(box);
    const cells = () => d.cols.flatMap(c => c.cells), dye = q$('.dye'); dye.hidden = cells().every(m => m.m); dye.innerHTML = COLORS.map((c, i) => `<button class="sw" data-l="dye" data-v="${i}" style="background:${c.hex};--c:${c.hex}" aria-label="${c.name}"></button>`).join(''); const mark = () => { const s = new Set(cells().filter(m => !m.m).map(m => m.c)); dye.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', s.size === 1 && s.has(i))); }; mark();
    const does = {
      end: () => session.end(), place, again: () => { audio.unlock(); again(); },
      open: () => { known(); const v = !all; list.forEach(([r, c]) => toggle(r, c, v)); audio.whoosh(v, .08); },
      apart: () => { apart = !apart; press('apart', apart); core.x.set_targets(apart ? 1 : 0, 0); audio.whoosh(apart, .16); },
      dims: () => { dimsOn = !dimsOn; press('dims', dimsOn); audio.tick(); },
      turn: () => { release(); backed = false; aim.yaw += Math.PI / 4; pin = true; audio.tick(); },
      dye: v => { const n = paint?.(+v); if (!n) return; d = n; core.setGrid(d, x0); core.x.rebuild(2, 0, 0); core.x.color_wave(x0, 0, 2.6); audio.tick(); mark(); },
    };
    on(box, 'click', e => { const b = e.target.closest('[data-l]'); if (!b) return; audio.unlock(); does[b.dataset.l]?.(b.dataset.v); });

    // ---------- Licht aus dem Raum ----------
    const sh = new Float32Array(27), sun = new THREE.Vector3(-.45, 1.5, .7).normalize(), tone = new THREE.Color(); let lit = 0, sunK = 1.5;
    function light(frame, dt) {
      const l = sky && frame.getLightEstimate?.(sky), k = ease(2.2, dt), c = l?.sphericalHarmonicsCoefficients; if (c && Number.isFinite(c[0] + c[1] + c[2])) { const grey = i => .2126 * c[i] + .7152 * c[i + 1] + .0722 * c[i + 2], m = Math.max(grey(0) * .282095, 1e-3), s = clamp(m, .34, 1.05) / m; lit += (1 - lit) * k;
        for (let i = 0; i < 27; i++) { const g = grey(i - i % 3), v = (g + (c[i] - g) * .55) * s; sh[i] += ((Number.isFinite(v) ? v : 0) - sh[i]) * k; } glow.sh.fromArray(sh); glow.intensity = .62 * lit; const n = l.primaryLightDirection, p = l.primaryLightIntensity; if (n && p) { const top = Math.max(p.x || 0, p.y || 0, p.z || 0, 1e-3), v = clamp(top, .3, 2.4); D.set(n.x || 0, Math.max(n.y || 0, .35), n.z || 0).normalize(); sun.lerp(D, k * .5).normalize(); sunK += (v * .75 - sunK) * k; tone.setRGB((p.x || 0) / top, (p.y || 0) / top, (p.z || 0) / top).lerp(new THREE.Color(1, 1, 1), .4); key.color.lerp(tone, k); }
        const amb = clamp(m, .34, 1.05); scene.environmentIntensity += (.36 * amb + .06 - scene.environmentIntensity) * k; F.dark.value += (clamp(.16 + .30 * sunK / (sunK + amb * 1.6), .18, .44) - F.dark.value) * k; }
      key.intensity = sunK; key.position.copy(sun).multiplyScalar(4); D.copy(sun).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -pos.yaw); F.sun.value.copy(D);
    }

    // ---------- Jedes Bild ----------
    const A = new THREE.Matrix4(), C = new THREE.Matrix4(), cp = new THREE.Vector3(), cq = new THREE.Quaternion(), cs = new THREE.Vector3(), ce = new THREE.Euler();
    function tick(ms, frame) {
      const dt = clamp((ms - last) / 1000, .001, .05); last = ms; clock += dt; if (clock > said) { say(tip, tip ? 6 : 1e9); tip = ''; } U.t.value = clock % 1000;
      const ref = R.xr.getReferenceSpace(), view = frame.getViewerPose(ref); if (!view) { lost += dt; if (lost > 1.5 && phase !== 'seek') say(T('Bewege das Handy langsam,\ndann findet sich der Raum wieder.'), 2); return; } lost = 0;
      const m = view.transform.matrix; eye.set(m[12], m[13], m[14]); look.set(-m[8], -m[9], -m[10]);
      for (const h of frame.getHitTestResults(source)) { const p = h.getPose(ref)?.transform.matrix; if (!p) continue; if (p[5] > .92) { ground(p[13]); if (floor !== null && p[13] > floor + .15) continue; break; } if (Math.abs(p[5]) < .25) { wall(p); break; } }
      if (low) for (const h of frame.getHitTestResults(low)) { const p = h.getPose(ref)?.transform.matrix; if (p?.[5] > .92) { ground(p[13]); break; } }
      if (phase === 'seek' && (tried += dt) > 15) { tried = -1e9; say(T('Noch kein Boden zu sehen. Mehr Licht hilft,\nund eine Stelle mit Fugen, Muster oder Kante.')); }
      if (level !== null) level += (floor - level) * ease(phase === 'stand' ? 3 : 9, dt);
      if (phase === 'aim') {
        const flat = Math.hypot(look.x, look.z) || 1e-3, far = look.y < -.04 ? (eye.y - floor) / -look.y * flat : 9, s = clamp(far, .8, 4.5), p = { x: eye.x + look.x / flat * s, z: eye.z + look.z / flat * s }; p.yaw = Math.atan2(eye.x - p.x, eye.z - p.z);
        const w = dock(p, .28); if (!!w !== !!docked) { if (w) { audio.tick(); buzz(8); } say(w ? T('Rastet mit dem Rücken an der Wand ein.') : T('Ziel auf die Stelle, an der es stehen soll.')); } docked = w && { x: w.x, z: w.z, yaw: w.yaw }; backed = !!w; Object.assign(aim, docked || p); if (!shown++) Object.assign(pos, aim);
      }
      const k = ease(phase === 'aim' ? 8 : 16, dt); pos.x += (aim.x - pos.x) * k; pos.z += (aim.z - pos.z) * k; pos.yaw += arc(pos.yaw, aim.yaw) * ease(phase === 'aim' ? 7 : 11, dt); stand.position.set(pos.x, level ?? 0, pos.z); stand.rotation.y = pos.yaw;
      // Anker: Das Handy verfeinert sein Bild vom Raum laufend, das Möbel bleibt dabei an seinem Platz
      if (pin && phase === 'stand' && Math.hypot(aim.x - pos.x, aim.z - pos.z) < .004 && Math.abs(arc(pos.yaw, aim.yaw)) < .01) { pin = false; const s = ++stamp; let a; try { a = frame.createAnchor?.(new XRRigidTransform({ x: pos.x, y: level, z: pos.z }), ref); } catch { } a?.then(a => { if (s !== stamp || over) a.delete(); else { anchor = a; zero = null; } }).catch(() => {}); }
      if (anchor) { const a = frame.getPose(anchor.anchorSpace, ref); if (a) { A.fromArray(a.transform.matrix); zero ??= A.clone().invert(); C.multiplyMatrices(A, zero).decompose(cp, cq, cs); ce.setFromQuaternion(cq, 'YXZ'); const k = ease(5, dt); root.position.x += (cp.x - root.position.x) * k; root.position.z += (cp.z - root.position.z) * k; root.rotation.y += arc(root.rotation.y, ce.y) * k; } } // die Höhe kommt vom Boden selbst
      hue(phase === 'aim' && docked ? WARM : HUE, ease(9, dt)); U.rise.value = Math.min(1, U.rise.value + dt * 1.15); U.k.value += (fade - U.k.value) * ease(4.5, dt); ghost.g.visible = U.k.value > .012; F.mark.value += ((phase === 'aim' ? 1 : 0) - F.mark.value) * ease(6, dt); F.wave.value += dt * 1.9; plan.visible = F.mark.value > .01 || F.wave.value < 3;
      if (build) { build += dt; F.on.value = smooth((build - .5) / 1.3) * (apart ? .55 : 1); const n = core.x.update(dt, 9); for (let i = 0, e = core.x.event_count(); i < e; i++) audio.click(core.events[i * 5], core.events[i * 5 + 4]); real.sync(); if (fade && !n && build > .3) { fade = 0; F.wave.value = 0; buzz(16); } } else F.on.value *= 1 - ease(10, dt); dusk.visible = F.on.value > .004; F.rear.value += ((backed ? 1 : 0) - F.rear.value) * ease(9, dt); flank.visible = dusk.visible && F.rear.value > .01;
      dims += ((dimsOn && phase === 'stand' ? 1 : 0) - dims) * ease(10, dt); rule.g.visible = dims > .02; if (rule.g.visible) { stand.updateWorldMatrix(true, true); rule.face(eye, smooth(dims)); rule.front.position.z += ((doors.size ? .36 : 0) - rule.front.position.z) * ease(7, dt); }
      light(frame, dt);
    }
    R.setAnimationLoop((ms, frame) => { if (!frame || over) return; tick(ms, frame); R.render(scene, cam); });
    return { session, R, scene, cam, core, pos, aim, walls, size, does, get phase() { return phase; }, get floor() { return floor; }, get docked() { return docked; }, get anchor() { return anchor; }, get U() { return { ...F }; }, get light() { return { key, glow, env: scene.environmentIntensity, dark: F.dark.value }; }, end: () => session.end() };
  } catch (e) { await session.end().catch(() => {}); throw e; }
}
