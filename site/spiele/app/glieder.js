// Bauteile für Simpli Snake: Module, Kupplung und Kopf, dazu das Material, das alles entlang des Wegs biegt.
import * as T from '../lib/three.js';
import { geometrien, vereine, R, H } from './teile.js';

export const Z = H, A = 0.83, PFAD = 1024;          // Zelle in Metern, Größe eines Glieds, Speicher für den Weg
const mat = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(s, s, s));
const HOEHE = A * (H / 2 + R) + 0.006, VIERTEL = Math.PI / 2;
export const MITTE = HOEHE;

// Schneidet alle Dreiecke an Ebenen quer zur Fahrt. Erst dadurch kann sich ein flaches Blech rund biegen.
function schneide(g, ebenen) {
  const p = [...g.attributes.position.array], n = [...g.attributes.normal.array], c = [...g.attributes.color.array], tl = g.attributes.teil ? [...g.attributes.teil.array] : null; let ix = [...g.index.array];
  for (const e of ebenen) {
    const neu = [], naht = new Map(), z = i => p[i * 3 + 2] - e;
    const mitte = (a, b) => {
      const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (naht.has(k)) return naht.get(k); const f = z(a) / (z(a) - z(b)), o = p.length / 3;
      for (const l of [p, n, c]) for (let i = 0; i < 3; i++) l.push(l[a * 3 + i] + (l[b * 3 + i] - l[a * 3 + i]) * f); if (tl) tl.push(tl[a]); naht.set(k, o); return o;
    };
    for (let i = 0; i < ix.length; i += 3) {
      const d = [ix[i], ix[i + 1], ix[i + 2]], s = d.map(v => (z(v) > 1e-5 ? 1 : z(v) < -1e-5 ? -1 : 0)); if (!(s.includes(1) && s.includes(-1))) { neu.push(...d); continue; }
      const o = [], u = []; for (let k = 0; k < 3; k++) { const a = d[k], b = d[(k + 1) % 3], sa = s[k], sb = s[(k + 1) % 3]; if (sa >= 0) o.push(a); if (sa <= 0) u.push(a); if (sa * sb < 0) { const m = mitte(a, b); o.push(m); u.push(m); } }
      for (const v of [o, u]) for (let k = 1; k < v.length - 1; k++) neu.push(v[0], v[k], v[k + 1]);
    }
    ix = neu;
  }
  const r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(p, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); r.setAttribute('color', new T.Float32BufferAttribute(c, 3)); if (tl) r.setAttribute('teil', new T.Float32BufferAttribute(tl, 1)); r.setIndex(ix); return r;
}
const offen = (r, l, seg) => { const g = new T.CylinderGeometry(r, r, l, seg, 1, true); g.deleteAttribute('uv'); return g; };

// Ein Glied ist ein echtes 38er-Modul, auf den Rücken gelegt: Die Front mit Chromgriff zeigt nach oben. Aufgestellt wird daraus wieder ein Möbel.
export function glied(typ, stufe) {
  const G = geometrien(), h = H / 2, la = [], cr = [], rohr = offen(R, H, stufe ? 8 : 6), ring = offen(R * 1.3, 0.03, stufe ? 10 : 6);
  const oben = mat(0, 0, 0, -VIERTEL), breit = (m, sx) => m.multiply(new T.Matrix4().makeScale(sx, 1, 1));
  for (const a of [-1, 1]) for (const b of [-1, 1]) cr.push([rohr, mat(a * h, 0, b * h)], [rohr, mat(0, a * h, b * h, 0, 0, VIERTEL)], [rohr, mat(a * h, b * h, 0, VIERTEL)]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const e of [-1, 1]) { cr.push([ring, mat(a * h, e * (h - 0.012), b * h)], [ring, mat(a * (h - 0.012), e * h, b * h, 0, 0, VIERTEL)]); if (stufe) cr.push([ring, mat(a * h, e * h, b * (h - 0.012), VIERTEL)]); }
  const front = (d, x, y, sx = 1) => breit(d.clone().multiply(mat(x, y, h + 0.0035)), sx);
  const seite = (d, art) => {
    if (art === 'S') for (const s of [-1, 1]) { la.push([G.schub, front(d, 0, s * 0.0922, 0.49)]); cr.push([G.griffX, front(d, 0, s * 0.0922 + 0.058, 0.42)]); }
    else { la.push([G.tuer, front(d, 0, 0, 0.985)]); cr.push(art === 'T' ? [G.griffY, front(d, 0.142, 0)] : [G.griffX, front(d, 0, 0.142, 0.5)]); }
  };
  seite(oben, typ); if (stufe) for (const s of [-1, 1]) seite(mat(0, 0, 0, 0, s * VIERTEL), 'K'); else for (const s of [-1, 1]) la.push([G.klein, mat(s * h, 0, 0, 0, s * VIERTEL)]);
  la.push([G.klein, mat(0, 0, h)], [G.klein, mat(0, 0, -h, 0, Math.PI)], [G.klein, mat(0, -h, 0, VIERTEL)]);
  const q = mat(0, HOEHE, 0, 0, 0, 0, A), eb = (stufe ? [-0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15] : [-0.1, 0, 0.1]).map(e => e * A), fertig = l => schneide(vereine(l.map(([g, m, f]) => [g, q.clone().multiply(m), f])), eb);
  return { lack: fertig(la), chrom: fertig(cr) };
}

// Zwei Chromrohre mit Verbinder zwischen zwei Gliedern
export function kupplung() {
  const l = Z * (1 - A) + 0.05, r = offen(R, l, 8), v = offen(R * 1.7, 0.028, 10), t = [];
  for (const x of [-0.085, 0.085]) t.push([r, mat(x, HOEHE * 0.9, 0, VIERTEL)], [v, mat(x, HOEHE * 0.9, 0, VIERTEL)]);
  return schneide(vereine(t), [-0.02, 0, 0.02]);
}

// Kasten mit runden Kanten
function rund(b, h, l, r, seg = 3) {
  const p = [], n = [], ix = [], halb = [b / 2, h / 2, l / 2], linien = halb.map(s => { const o = []; for (let i = 0; i <= seg; i++) o.push(-s + r * i / seg); for (const f of [-0.5, 0, 0.5]) o.push((s - r) * f); for (let i = seg; i >= 0; i--) o.push(s - r * i / seg); return o; });
  for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
    const u = (ax + 1) % 3, v = (ax + 2) % 3, U = linien[u], W = linien[v], o = p.length / 3;
    for (const y of W) for (const x of U) { const q = [0, 0, 0]; q[ax] = s * halb[ax]; q[u] = x; q[v] = y; const i = q.map((w, k) => Math.max(-halb[k] + r, Math.min(halb[k] - r, w))), d = q.map((w, k) => w - i[k]), m = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) { p.push(i[k] + d[k] / m * r); n.push(d[k] / m); } }
    for (let y = 0; y < W.length - 1; y++) for (let x = 0; x < U.length - 1; x++) { const a = o + y * U.length + x, c = a + U.length; s > 0 ? ix.push(a, a + 1, c + 1, a, c + 1, c) : ix.push(a, c + 1, a + 1, a, c, c + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}
const gefaerbt = (g, f) => { const c = new T.Color(f), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g = g.index ? g : g.toNonIndexed(); g.deleteAttribute('uv'); g.setAttribute('color', new T.BufferAttribute(a, 3)); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
function mitTeil(liste) { const g = vereine(liste.map(([a, m, , f]) => [f ? gefaerbt(a, f) : a, m])), t = []; for (const [a, , k] of liste) for (let i = 0; i < a.attributes.position.count; i++) t.push(k); g.setAttribute('teil', new T.Float32BufferAttribute(t, 1)); return g; }

// Der Kopf: ein Modul mit Klappe. Die Klappe ist das Maul. teil: 0 fest, 1 Klappe, 2 Zunge, 3 Pupille, 4 Auge
export const KIEFER = { y: 0.135, z: -0.12 };
export function kopf() {
  const G = geometrien(), b = 0.336, l = 0.335, hu = 0.105, ho = 0.19, yu = 0.012 + hu / 2, yo = 0.012 + hu + 0.007 + ho / 2, vorn = l / 2, eb = [-0.12, -0.08, -0.04, 0];
  const lack = mitTeil([[rund(b, hu, l, 0.024), mat(0, yu, 0), 0], [rund(b, ho, l, 0.034), mat(0, yo, 0), 1]]);
  const stab = offen(R, b * 0.74, 10), chrom = mitTeil([[stab, mat(0, yo + 0.012, vorn + 0.012, 0, 0, VIERTEL), 1], ...[-1, 1].flatMap(s => [[offen(R * 0.9, 0.02, 8), mat(s * b * 0.31, yo + 0.012, vorn + 0.003, VIERTEL), 1], [new T.TorusGeometry(0.05, 0.0105, 10, 28), mat(s * 0.092, yo + ho / 2 + 0.005, 0.066, -VIERTEL + 0.22, 0, 0), 1], [offen(R * 1.15, 0.05, 10), mat(s * b * 0.5, KIEFER.y, KIEFER.z, 0, 0, VIERTEL), 0]])]);
  const auge = new T.SphereGeometry(0.05, 24, 14), pup = new T.SphereGeometry(0.0285, 18, 12), blink = new T.SphereGeometry(0.0085, 8, 6), detail = [];
  for (const s of [-1, 1]) detail.push([auge, mat(s * 0.092, yo + ho / 2 + 0.006, 0.066), 4, '#fbfaf6'], [pup, mat(s * 0.092, yo + ho / 2 + 0.034, 0.078), 3, '#05070b'], [blink, mat(s * 0.092 - 0.01, yo + ho / 2 + 0.058, 0.07), 3, '#ffffff']);
  detail.push([rund(b * 0.86, 0.012, l * 0.84, 0.005, 1), mat(0, 0.012 + hu + 0.001, 0.006), 0, '#5a0d10'], [rund(b * 0.86, 0.012, l * 0.84, 0.005, 1), mat(0, 0.012 + hu + 0.008, 0.006), 1, '#3a0609']);
  const zu = 0.012 + hu + 0.012, streif = (x0, z0, x1, z1, w) => { const dx = x1 - x0, dz = z1 - z0, m = Math.hypot(dx, dz); return [rund(w, 0.007, m + w * 0.6, 0.003, 1), mat((x0 + x1) / 2, zu, (z0 + z1) / 2, 0, Math.atan2(dx, dz), 0), 2, '#e8203a']; };
  detail.push(streif(0, 0.05, 0, 0.27, 0.034), streif(0, 0.265, 0.04, 0.33, 0.022), streif(0, 0.265, -0.04, 0.33, 0.022));
  return { lack: schneide(lack, eb), chrom: schneide(chrom, eb), detail: schneide(mitTeil(detail), eb) };
}

// ---------- Der Weg im Grafikchip ----------
export function wegDaten() {
  const d = new Float32Array(PFAD * 4), t = new T.DataTexture(d, PFAD, 1, T.RGBAFormat, T.FloatType); t.needsUpdate = true;
  return { d, t, u: { uPfad: { value: t }, uMisch: { value: new T.Vector2(-1, 1) }, uBieg: { value: 1 }, uMaul: { value: 0 }, uZunge: { value: 0 }, uBlick: { value: new T.Vector2() }, uLid: { value: 1 } } };
}
const VORSPANN = `
uniform sampler2D uPfad; uniform vec2 uMisch; uniform float uBieg;
attribute vec4 aS; attribute vec2 aK; varying float vU; varying vec2 vK;
vec2 richtung(float c){ return c<.5?vec2(1.,0.):c<1.5?vec2(0.,1.):c<2.5?vec2(-1.,0.):vec2(0.,-1.); }
void weg(float u,float k,out vec2 p,out vec2 t){
  vec4 c=texelFetch(uPfad,ivec2(int(mod(k,PFADL)),0),0); vec2 a=richtung(c.z),b=richtung(c.w); float f=u-k+.5; p=c.xy+a*(f-.5)*ZELLE; t=a;
  if(abs(c.z-c.w)>.5){ float g=clamp(f,0.,1.),w=g*1.5707963,r=.5*ZELLE; vec2 d=a*cos(w)+b*sin(w),q=c.xy+(b-a)*r-b*r*cos(w)+a*r*sin(w)+d*(f-g)*ZELLE; float m=abs(mod(k,PFADL)-uMisch.x)<.5?uMisch.y:1.; p=mix(p,q,m); t=normalize(mix(a,d,m)); }
}
#ifdef KOPF
attribute float teil; uniform float uMaul,uZunge,uLid; uniform vec2 uBlick;
#endif
`.replaceAll('PFADL', PFAD.toFixed(1)).replaceAll('ZELLE', Z.toFixed(4));
const BIEGEN = `
vec3 ort=position; vec3 objectNormal=normal; vU=0.; vK=aK;
#ifdef KOPF
  if(teil>2.5){ ort.y=.314+(ort.y-.314)*uLid; if(teil<3.5) ort.xz+=uBlick; }
  if(teil>1.5&&teil<2.5){ ort.z=.05+(ort.z-.05)*uZunge; ort.x*=min(1.,uZunge*2.); ort.y+=max(0.,ort.z-.17)*.35*sin(uZunge*9.); }
  else if(teil>.5){ float s=sin(uMaul),c=cos(uMaul); vec2 d=ort.yz-vec2(KY,KZ); ort.yz=vec2(KY,KZ)+vec2(d.x*c+d.y*s,d.y*c-d.x*s); objectNormal.yz=vec2(normal.y*c+normal.z*s,normal.z*c-normal.y*s); }
#endif
if(aS.w<.5){
  ort.xy*=aS.y; ort.z*=mix(1.,aS.y,.5); vU=aS.x+ort.z/ZELLE;
  #ifdef KOPF
    float zb=min(ort.z,0.)*uBieg;
  #else
    float zb=ort.z*uBieg;
  #endif
  float u=aS.x+zb/ZELLE,k=abs(aK.y)>.5?aK.x:floor(u+.5); vec2 p,t; weg(u,k,p,t); vec2 n=vec2(t.y,-t.x); float r=ort.z-zb;
  vec3 no=objectNormal; objectNormal=vec3(n.x*no.x+t.x*no.z,no.y,n.y*no.x+t.y*no.z); ort=vec3(p.x+n.x*ort.x+t.x*r,ort.y+aS.z,p.y+n.y*ort.x+t.y*r);
}
#ifdef USE_TANGENT
  vec3 objectTangent=vec3(tangent.xyz);
#endif
`.replaceAll('ZELLE', Z.toFixed(4)).replaceAll('KY', KIEFER.y.toFixed(4)).replaceAll('KZ', '(' + KIEFER.z.toFixed(4) + ')');

// Hängt das Biegen in ein normales Material von three.js ein. Licht, Spiegelungen und Nebel bleiben, wie sie sind.
export function biegsam(m, u, istKopf = false) {
  m.defines = { ...m.defines, ...(istKopf ? { KOPF: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VORSPANN).replace('#include <beginnormal_vertex>', BIEGEN).replace('#include <begin_vertex>', 'vec3 transformed=ort;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vU; varying vec2 vK;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif((vK.y<-.5&&vU>vK.x+.5)||(vK.y>.5&&vU<vK.x-.5)) discard;');
  };
  m.customProgramCacheKey = () => 'biegsam' + (istKopf ? 'K' : ''); return m;
}
