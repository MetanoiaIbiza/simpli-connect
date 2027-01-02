// Die Original-Bauteile aus dem Konfigurator: dieselben GLB-Teile, derselbe C++-Kern, derselbe gebackene Schatten.
// Hier wird nichts nachgebaut. Der Kern stellt jedes Modul und am Ende das ganze Möbel zusammen, dieses Programm zeichnet es nur.
import * as T from '../lib/three.js';
import { readParts, mirrored, mat, SMALL, createEngine, palette, centre, COLORS, encode, MAX_COLS, MAX_ROWS } from '../lib/konfigurator.js';

export { encode, MAX_COLS, MAX_ROWS };
export const RASTER = 0.38, MITTE = 0.2373, BREIT = 0.4036;      // Rastermaß, Höhe der Modulmitte über dem Boden, Außenmaß eines Moduls (Meter)
export const ARTEN = [4, 10, 11, 13];                            // die Module, die es 38 cm breit wirklich gibt: offenes Fach, Tür links, Tür rechts, abschließbar
const nr = k => Math.max(0, COLORS.findIndex(c => c.key === k));
export const LACK = Object.fromEntries(COLORS.map((c, i) => [c.key, { i, hex: c.hex, f: new T.Color(c.hex) }]));
export const lack = k => LACK[k] || LACK[COLORS[nr(k)].key];

// Metallanteil, Rauheit, Lack (nimmt die Modulfarbe an), Grundfarbe: Werte aus src/web/scene.js
const STOFF = { paint: [0, 0.4, 1, '#ffffff'], chrome: [1, 0.17, 0, '#d9dbdf'], steel: [0.3, 0.46, 0, '#b2b6bd'], inlay: [0.3, 0.46, 0, '#b2b6bd'], cast: [0.72, 0.5, 0, '#8d8f92'], foot: [0, 0.6, 0, '#0b0b0c'], messing: [1, 0.3, 0, '#e0bf79'], glass: [0, 0.07, 1, '#ffffff'] };
const LEITER = new Set(['base', 'seg40', 'seg20', 'cap', 'plug', 'foot']);
const M = new T.Matrix4(), C = new T.Color();

/** Das Material für alles aus Metall und Lack. Jede Ecke weiß selbst, woraus sie ist, darum reicht ein Zeichenaufruf je Modul. */
export function stoff(schatten, { glas = false, klipp = null, zusatz = null } = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, ...(glas ? { transparent: true, depthWrite: false } : {}) });
  m.onBeforeCompile = s => {
    s.uniforms.uAo = { value: schatten }; s.uniforms.uKlipp = klipp || { value: new T.Vector2(1e4, 1e4) }; if (zusatz) Object.assign(s.uniforms, zusatz.werte);
    s.vertexShader = 'attribute vec4 aExt; attribute vec3 aStoff; varying vec4 vExt; varying vec3 vStoff; varying vec3 vAo; varying vec2 vFeld;\n' + (zusatz?.vor || '') + s.vertexShader
      .replace('#include <color_vertex>', `vColor=vec4(color,1.);
#ifdef USE_INSTANCING_COLOR
 vColor.rgb*=mix(vec3(1.),instanceColor.rgb,aStoff.z);
#endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${zusatz?.normale || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vExt=aExt; vStoff=aStoff; vAo=vec3(uv,normal.y);\n${zusatz?.ort || ''}
 { vec4 wq=vec4(transformed,1.);
#ifdef USE_INSTANCING
 wq=instanceMatrix*wq;
#endif
 vFeld=(modelMatrix*wq).xz; }`);
    s.fragmentShader = `uniform sampler2D uAo; uniform vec2 uKlipp; varying vec4 vExt; varying vec3 vStoff; varying vec3 vAo; varying vec2 vFeld;\n${zusatz?.pixelVor || ''}\n` + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n if(any(greaterThan(abs(vFeld),uKlipp))) discard;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vStoff.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vStoff.x;')
      .replace('#include <aomap_fragment>', `float aoV=mix(1.,texture2D(uAo,vAo.xy).r,mix(vExt.y,vExt.x,step(.5,vAo.z)));
        vec3 aoc=pow(vec3(max(aoV,.02)),1.15-.55*diffuseColor.rgb); { float mx=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)); vec3 hue=diffuseColor.rgb/max(mx,.05); aoc*=mix(vec3(1.),hue*hue*.55+.62,clamp((1.-aoV)*1.3,0.,1.)*.7); }
        reflectedLight.indirectDiffuse*=aoc; reflectedLight.indirectSpecular*=aoV*aoV${glas ? '' : '*(1.-.55*vStoff.z)'}; reflectedLight.directDiffuse*=mix(vec3(1.),aoc,.6)*smoothstep(0.,.04,aoV); reflectedLight.directSpecular*=aoV${glas ? '' : '*(1.-.4*vStoff.z)'};`)
      .replace('#include <opaque_fragment>', `float kante=1.-saturate(dot(normal,normalize(vViewPosition))); kante*=kante;\n${glas ? 'diffuseColor.a=clamp(vExt.w+kante*.25+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.3)),0.,1.);' : ''}\n${zusatz?.pixel || ''}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `original${glas ? 'g' : ''}${zusatz?.name || ''}`; return m;
}

/** Fügt Netze zu einem zusammen, jedes an seinem Platz. teile: [{ g, m, ext, farbe, stoff }] */
function vereine(teile) {
  let nv = 0, ni = 0; for (const t of teile) { nv += t.g.attributes.position.count; ni += t.g.index.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), E = new Float32Array(nv * 4), F = new Float32Array(nv * 3), S = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
  for (const { g, m, ext, farbe, stoff: st } of teile) {
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv.array, ix = g.index.array, z = p.length / 3, det = M.fromArray(m).determinant();
    for (let k = 0; k < z; k++) {
      const a = k * 3, b = (v + k) * 3; for (let c = 0; c < 3; c++) { P[b + c] = m[c] * p[a] + m[4 + c] * p[a + 1] + m[8 + c] * p[a + 2] + m[12 + c]; N[b + c] = m[c] * n[a] + m[4 + c] * n[a + 1] + m[8 + c] * n[a + 2]; F[b + c] = farbe[c]; S[b + c] = st[c]; }
      const l = Math.hypot(N[b], N[b + 1], N[b + 2]) || 1; N[b] /= l; N[b + 1] /= l; N[b + 2] /= l; E.set(ext, (v + k) * 4);
    }
    U.set(u, v * 2); for (let k = 0; k < ix.length; k += 3) { I[i + k] = v + ix[k]; I[i + k + 1] = v + ix[k + (det < 0 ? 2 : 1)]; I[i + k + 2] = v + ix[k + (det < 0 ? 1 : 2)]; } i += ix.length; v += z;
  }
  const g = new T.BufferGeometry(); for (const [n, a, w] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aExt', E, 4], ['color', F, 3], ['aStoff', S, 3]]) g.setAttribute(n, new T.BufferAttribute(a, w)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
}

export class Original {
  static async laden(basis) {
    const hol = async f => { const a = await fetch(`${basis}daten/${f}`); if (!a.ok) throw new Error(`${f} ${a.status}`); return new Uint8Array(await a.arrayBuffer()); };
    const [teile, kern, schatten] = await Promise.all([hol('teile.bin'), hol('kern.wasm'), new T.TextureLoader().loadAsync(`${basis}daten/schatten.webp`)]);
    schatten.flipY = false; schatten.colorSpace = T.NoColorSpace; schatten.anisotropy = 4; return Original.aus(teile, kern, schatten);
  }
  static async aus(teile, kern, schatten = null) { const o = new Original(); o.geo = readParts(teile); o.geo.plater = mirrored(o.geo.plate); o.kern = await createEngine(kern); palette(o.kern); o.schatten = schatten; o.speicher = new Map(); return o; }

  /** Was der Kern gerade ausgibt, als Netz. klein: auch Schrauben und Verbinder, bunt: Farben fest einbacken, nur: Auswahl der Teile */
  sammle({ klein = true, bunt = false, nur = () => true, glas = false } = {}) {
    const teile = []; for (const { name, k, matrix, color, ext } of this.kern.meshes) {
      const art = mat(name); if ((art === 'glass') !== glas || (!klein && (SMALL.has(name) || name === 'foot'))) continue; const [me, ra, la, hex] = STOFF[art], g = this.geo[name];
      for (let i = 0; i < this.kern.count[k]; i++) { const m = matrix.slice(i * 16, i * 16 + 16); if (!nur(name, m)) continue; C.set(hex); const f = la && (bunt || glas) ? [...color.subarray(i * 3, i * 3 + 3)] : [C.r, C.g, C.b]; teile.push({ g, m, ext: ext.slice(i * 4, i * 4 + 4), farbe: f, stoff: [me, ra, la && !bunt && !glas ? 1 : 0] }); }
    } return teile.length ? vereine(teile) : null;
  }
  /** Ein einzelnes 38er-Modul, Mitte im Ursprung, Front nach +z. rumpf ohne Front, front einzeln, auf(v): so weit steht die Tür offen (0 bis 1) */
  modul(art, material = 0) {
    const id = `${art}|${material}`; if (this.speicher.has(id)) return this.speicher.get(id); const x = this.kern.x, stell = (welche, v = 0) => x.thumb(art, 0, 0, material, welche, v);
    stell(1); const o = { rumpf: this.sammle(), leicht: this.sammle({ klein: false }), glas: this.sammle({ glas: true }), front: null }; const fronten = stell(2);
    if (fronten) { o.front = this.sammle(); o.frontLeicht = this.sammle({ klein: false }); const tuer = this.kern.meshes.find(m => m.name === 'door'), lage = v => { stell(2, v); return new T.Matrix4().fromArray(tuer.matrix); }, zu = lage(0).invert(), posen = Array.from({ length: 13 }, (_, i) => { const p = new T.Vector3(), q = new T.Quaternion(); lage(i / 12).multiply(zu).decompose(p, q, new T.Vector3()); return { p, q }; }), P = new T.Vector3(), Q = new T.Quaternion(), EINS = new T.Vector3(1, 1, 1);
      o.auf = (v, m = new T.Matrix4()) => { const s = Math.max(0, Math.min(1, v)) * 12, i = Math.min(11, Math.floor(s)); return m.compose(P.lerpVectors(posen[i].p, posen[i + 1].p, s - i), Q.slerpQuaternions(posen[i].q, posen[i + 1].q, s - i), EINS); }; }
    this.speicher.set(id, o); return o;
  }
  /** Ein Glaswürfel in seinen echten Einzelteilen: zwei Leitern am Stück, vier Rohre, die Scheiben mit ihren Maßen */
  glaswuerfel(material = 2) {
    const x = this.kern.x; x.thumb(4, 0, 0, material, 1, 0); const o = { gestell: this.sammle({ nur: () => true }), leicht: this.sammle({ klein: false }), scheiben: this.sammle({ glas: true }), leiter: this.sammle({ nur: (n, m) => LEITER.has(n) && m[12] < 0 && !(n === 'plug' && m[12] > 0) }), rohr: this.sammle({ nur: (n, m) => n === 'tube40' && m[13] < 0 && m[14] > 0 }), platten: [] };
    for (const { name, k, matrix, color, ext } of this.kern.meshes) if (mat(name) === 'glass') for (let i = 0; i < this.kern.count[k]; i++) { const g = this.geo[name]; g.computeBoundingBox(); o.platten.push({ box: g.boundingBox.clone(), m: new T.Matrix4().fromArray(matrix, i * 16), farbe: [...color.subarray(i * 3, i * 3 + 3)], deck: ext[i * 4 + 3] }); }
    return o;
  }
  /** Einzelnes Teil, so wie es in der Datei liegt, um seine Mitte */
  teil(name) { const art = mat(name), [me, ra, , hex] = STOFF[art], g = this.geo[name]; g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()); C.set(hex); return vereine([{ g, m: new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z).elements, ext: [0, 0, 0, 1], farbe: [C.r, C.g, C.b], stoff: [me, ra, 0] }]); }
  /** Der Fuß einer Leiter: unterste Sprosse mit zwei Füßen, liegt entlang z, Boden bei y = 0 */
  sprosse() { this.kern.x.thumb(4, 0, 0, 0, 1, 0); return this.sammle({ nur: (n, m) => (n === 'base' || n === 'foot') && m[12] < 0 })?.translate(0.19, MITTE, 0); }

  /** Ein ganzes Möbel vom Kern zusammenstellen lassen. Danach stehen die Teile in seinen Ausgabefeldern. */
  stelle(d) { const e = this.kern; e.setGrid(d, centre(d)); e.x.clear_open(); e.x.rebuild(3, 0, 0); e.x.update(9, 9); }
  /** Fertiges Möbel als ein festes Netz, für die Kulisse */
  moebel(d, klein = false) { this.stelle(d); return { fest: this.sammle({ klein, bunt: true }), glas: this.sammle({ glas: true }) }; }
  /** Satz aus Instanzen, der genau das zeigt, was der Kern ausgibt */
  satz(material, glas) {
    const g = new T.Group(), l = this.kern.meshes.map(({ name, k, matrix, color, ext }) => {
      const art = mat(name), [me, ra, la, hex] = STOFF[art], q = this.geo[name], n = q.attributes.position.count, b = new T.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) b.setAttribute(a, q.attributes[a]); b.setIndex(q.index); C.set(hex);
      const f = new Float32Array(n * 3), s = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f.set([C.r, C.g, C.b], i * 3); s.set([me, ra, la], i * 3); } b.setAttribute('color', new T.BufferAttribute(f, 3)); b.setAttribute('aStoff', new T.BufferAttribute(s, 3));
      const e = new T.InstancedBufferAttribute(ext, 4); e.setUsage(T.DynamicDrawUsage); b.setAttribute('aExt', e); const m = new T.InstancedMesh(b, art === 'glass' ? glas : material, 0); m.instanceMatrix = new T.InstancedBufferAttribute(matrix, 16); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.instanceColor = new T.InstancedBufferAttribute(color, 3); m.instanceColor.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.userData.k = k; g.add(m); return m;
    });
    return { g, zeige: () => { for (const m of l) { const n = this.kern.count[m.userData.k]; m.count = n; m.visible = n > 0; if (n) for (const a of [m.instanceMatrix, m.instanceColor, m.geometry.attributes.aExt]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } } }, leer: () => l.forEach(m => { m.visible = false; m.count = 0; }) };
  }
}
