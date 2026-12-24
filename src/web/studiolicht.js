// Studio der Bauansicht: rechteckige Leuchten mit fester Größe und Lage, wie bei einem Produktfoto.
// Die Strahlen (strahlen.js) werfen damit weiche Schatten, Lack, Chrom und Boden spiegeln sie an der richtigen Stelle.
// Die Leuchten richten sich nach der Größe des Möbels, ihre Stärke nach der gewünschten Helligkeit der Flächen: Ein Hocker ist so hell belichtet wie eine Schrankwand.
import * as THREE from 'three';

export const NA = 7;
/** Leuchten in GLSL. aK: x Helligkeit am Rand, y Licht auf Flächen, z im Lack zu sehen, w im Chrom zu sehen. aN.w: Fläche */
export const PANELS = `
  uniform vec3 aP[${NA}],aU[${NA}],aV[${NA}],aC[${NA}]; uniform vec4 aN[${NA}],aK[${NA}]; uniform vec3 tent[3],tentM; uniform float beton,tentG;
  float edge1(float u){ u=clamp(u*.5+.5,0.,1.); return u*u*(3.-2.*u); }
  /* Leuchten in Richtung d, um den Winkel ru weichgezeichnet */
  vec3 panels(vec3 o,vec3 d,float ru,bool metal){ vec3 s=vec3(0.); for(int i=0;i<${NA};i++){ float m=metal?aK[i].w:aK[i].z, b=-dot(d,aN[i].xyz); if(m<=0.||b<.02) continue; vec3 l=aP[i]-o; float t=-dot(l,aN[i].xyz)/b; if(t<.02) continue; vec3 q=d*t-l; float uu=dot(aU[i],aU[i]), vv=dot(aV[i],aV[i]); vec2 x=vec2(dot(q,aU[i])/uu,dot(q,aV[i])/vv), w=max(ru*t*vec2(inversesqrt(uu),inversesqrt(vv)),.03);
      vec2 k=vec2(edge1((1.-x.x)/w.x)-edge1((-1.-x.x)/w.x),edge1((1.-x.y)/w.y)-edge1((-1.-x.y)/w.y)); s+=aC[i]*(m*k.x*k.y*mix(1.,aK[i].x,min(dot(x,x)*.5,1.))*smoothstep(.02,.2,b)); } return s; }
  /* Licht einer Leuchte auf einer Fläche, ohne Schatten: vier feste Stellen der Leuchte statt einer zufälligen, darum rauscht es nicht */
  float lampE(int i,vec3 p,vec3 n){ float s=0.; for(int k=0;k<4;k++){ vec3 l=aP[i]+aU[i]*((k&1)==0?-.577:.577)+aV[i]*(k<2?-.577:.577)-p; float r2=dot(l,l), a=dot(n,l), b=-dot(aN[i].xyz,l); if(a>0.&&b>0.) s+=a*b/(r2*(r2+aN[i].w*.02)); } return s*.25*aK[i].y*aN[i].w*.3183*mix(1.,aK[i].x,.33); }
  vec3 panelE(vec3 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${NA};i++) if(aK[i].y>0.) s+=aC[i]*lampE(i,p,n); return s; }
  /* Zelt um das Set: unten, ringsum, oben. Es gibt dem Chrom seine Grautöne */
  vec3 tentAt(vec3 d,bool metal){ vec3 c=d.y<0.?mix(tent[1],tent[0],smoothstep(0.,.5,-d.y)):mix(tent[1],tent[2],smoothstep(0.,.85,d.y)); return metal?c*max(tentM.x+tentM.y*d.z+tentM.z*d.x,.06):c; }`;

const V = THREE.Vector3, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function createPanels() {
  const v3 = () => Array.from({ length: NA }, () => new V()), v4 = () => Array.from({ length: NA }, () => new THREE.Vector4());
  const U = { aP: { value: v3() }, aU: { value: v3() }, aV: { value: v3() }, aC: { value: v3() }, aN: { value: v4() }, aK: { value: v4() }, tent: { value: [new V(), new V(), new V()] }, tentM: { value: new V(1.9, 1.1, .7) }, beton: { value: .1 }, tentG: { value: 1.6 } };
  const t = new V(), n = new V(), u = new V(), v = new V(), p = new V(), q = new V(), l = new V(); let hull = null, dayV = 0;
  /** Beleuchtung am Punkt at mit Richtung face durch eine Leuchte mit Leuchtdichte 1 */
  function gain(i, at, face) { let s = 0; const P = U.aP.value[i], A = U.aU.value[i], B = U.aV.value[i], N = U.aN.value[i], k = U.aK.value[i]; for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) { const a = (x + .5) / 3 - 1, b = (y + .5) / 2 - 1; l.copy(P).addScaledVector(A, a).addScaledVector(B, b).sub(at); const r2 = l.lengthSq(), c = Math.max(0, face.dot(l)), d = Math.max(0, -(N.x * l.x + N.y * l.y + N.z * l.z)); s += c * d / (r2 * r2) * (1 + (k.x - 1) * Math.min(1, (a * a + b * b) / 2)); } return s / 24 * N.w / Math.PI; }
  /** at: Ort, aim: Ziel, w × h: halbe Größe, c: Farbe, e: Helligkeit, die am Punkt ref mit Richtung face ankommen soll, k: siehe aK */
  function set(i, at, aim, w, h, c, k, e, ref, face) {
    U.aP.value[i].set(...at); n.copy(t.set(...aim)).sub(U.aP.value[i]).normalize(); u.set(n.z, 0, -n.x); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); if (Math.abs(n.y) > .9) u.set(1, 0, 0).addScaledVector(n, -n.x).normalize(); v.crossVectors(n, u);
    U.aU.value[i].copy(u).multiplyScalar(w); U.aV.value[i].copy(v).multiplyScalar(h); U.aN.value[i].set(n.x, n.y, n.z, 4 * w * h); U.aK.value[i].set(...k); const s = ref ? e / Math.max(gain(i, p.set(...ref), q.set(...face)), 1e-4) : e; U.aC.value[i].set(c[0] * s, c[1] * s, c[2] * s);
  }
  /** b: Hülle des Möbels, yaw: Blickrichtung der Kamera, day: 0 bis 1 */
  function place(b, yaw, pitch, day, dt) {
    const f = [b[0], b[3], b[4], Math.max(.19, b[5] || 0, b[6] || 0)]; hull ||= f; hull = hull.map((x, i) => damp(x, f[i], 5, dt)); dayV = day; const [x0, x1, top, front] = hull, hx = (x0 + x1) / 2, W = (x1 - x0) / 2, s = Math.max(.8, top, Math.min(W, 2) * .75) / .8, mid = top * .55, lerp = (a, c) => a + (c - a) * day;
    // Hauptlicht: warme Softbox dicht über der Vorderkante. Darum ist das Möbel oben heller als unten
    set(0, [hx + .10 * s, top + .82 * s, front + 1.25 * s], [hx, mid, front - .1], Math.max(.45, W * .6) * Math.sqrt(s), .19 * s, [1, .925, .80], [.35, 1, .10, lerp(.22, .3)], lerp(.62, .46), [hx, top * .6, front], [0, 0, 1]);
    set(1, [hx, top + 2.4 * s, -.35], [hx, top, -.05], W + 1.2 * s, .75 * s, [1, .97, .93], [.35, 1, .55, 1], lerp(.40, .40), [hx, top, 0], [0, 1, 0]);
    set(2, [x0 - 2.6 * s, top * .6 + 1.0 * s, front + 2.2 * s], [x0, mid, front], 1.0 * s, 1.0 * s, [1, .965, .92], [.3, 1, .6, 1], lerp(.13, .16), [x0, mid, 0], [-1, 0, 0]);
    set(3, [x1 + 2.0 * s, 1.35 * s, -.9 * s], [x1, mid, 0], .30 * s, 1.0 * s, [.90, .95, 1], [.4, 1, .7, .32], lerp(.26, .26), [x1, mid, 0], [1, 0, 0]);
    set(4, [x0 - 2.5 * s, 1.35 * s, -.6 * s], [x0, mid, 0], .32 * s, 1.0 * s, [.94, .965, 1], [.4, 1, .7, .32], lerp(.17, .2), [x0, mid, 0], [-1, 0, 0]);
    set(5, [hx, top + .9 * s, -2.9 * s], [hx, mid, -.19], Math.max(1.1, W * .8), .5 * s, [.93, .96, 1], [.4, 1, .5, .6], lerp(.34, .34), [hx, mid, -.19], [0, 0, -1]);
    // Der helle Verlauf auf den Fronten: eine Leuchte, die nur gespiegelt zu sehen ist. Sie wandert langsamer mit als die Kamera, darum gleitet der Glanz beim Drehen über den Lack
    const a = Math.max(-1.25, Math.min(1.25, -yaw * .72 + .10)), r = 3.6 * s, y = Math.max(.25, mid - Math.sin(Math.min(pitch, .5)) * r * .55 + .25 * s);
    set(6, [hx + Math.sin(a) * r, y, front + Math.cos(a) * r], [hx, mid, front], .75 * s, .42 * s, [1, .945, .85], [.15, 0, 1, .10], lerp(11, 5));
    const T = U.tent.value; T[0].set(.030, .029, .028).lerp(t.set(.42, .415, .40), day); T[1].set(.040, .043, .050).lerp(t.set(.50, .50, .495), day); T[2].set(.085, .088, .095).lerp(t.set(.60, .60, .60), day); U.tentM.value.set(lerp(1.9, .52), lerp(1.1, .56), lerp(.7, .26)); U.tentG.value = lerp(1.6, .62); U.beton.value = lerp(.040, .72);
  }
  return { U, place, get hull() { return hull; }, reset() { hull = null; } };
}
