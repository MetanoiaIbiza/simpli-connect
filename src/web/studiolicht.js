// Studio der Bauansicht: rechteckige Leuchten mit fester Größe und Lage, wie bei einem Produktfoto.
// Die Strahlen (strahlen.js) werfen damit weiche Schatten, Lack, Chrom und Boden spiegeln sie an der richtigen Stelle.
// Die Leuchten richten sich nach der Größe des Möbels, ihre Stärke nach der gewünschten Helligkeit der Flächen: Ein Hocker ist so hell belichtet wie eine Schrankwand.
import * as THREE from 'three';

export const NA = 7;
/** Leuchten in GLSL. aK: x Helligkeit am Rand, y Licht auf Flächen, z im Lack zu sehen, w im Chrom zu sehen. aN.w: Fläche */
export const PANELS = `
  uniform vec3 aP[${NA}],aU[${NA}],aV[${NA}],aC[${NA}]; uniform vec4 aN[${NA}],aK[${NA}]; uniform vec3 tent[3],tentM; uniform vec3 beton; uniform float tentG,tentL;
  float edge1(float u){ u=clamp(u*.5+.5,0.,1.); return u*u*(3.-2.*u); }
  float boxed(vec2 x,vec2 w){ return (edge1((1.-x.x)/w.x)-edge1((-1.-x.x)/w.x))*(edge1((1.-x.y)/w.y)-edge1((-1.-x.y)/w.y)); }
  /* Leuchten in Richtung d, um den Winkel ru weichgezeichnet */
  vec3 panels(vec3 o,vec3 d,float ru,bool metal){ vec3 s=vec3(0.); for(int i=0;i<${NA};i++){ float m=metal?aK[i].w:aK[i].z, b=-dot(d,aN[i].xyz); if(m<=0.||b<.02) continue; vec3 l=aP[i]-o; float t=-dot(l,aN[i].xyz)/b; if(t<.02) continue; vec3 q=d*t-l; float uu=dot(aU[i],aU[i]), vv=dot(aV[i],aV[i]); vec2 x=vec2(dot(q,aU[i])/uu,dot(q,aV[i])/vv*(metal&&i==0?.45:1.)), w=max(ru*t*vec2(inversesqrt(uu),inversesqrt(vv)),metal?vec2(.16,.05):vec2(.03)); /* im Chrom laufen die Enden der Leuchten weich aus */
      float k=boxed(x,w)*mix(1.,aK[i].x,min(dot(x,x)*.5,1.)); if(!metal) k=k*.55+boxed(x,w*3.)*.35+boxed(x,w*7.)*.18; /* Lack streut: heller Kern, langer weicher Ausläufer */ s+=aC[i]*(m*k*smoothstep(.02,.2,b)); } return s; }
  /* Licht einer Leuchte auf einer Fläche, ohne Schatten: vier feste Stellen der Leuchte statt einer zufälligen, darum rauscht es nicht */
  float lampE(int i,vec3 p,vec3 n){ float s=0.; for(int k=0;k<4;k++){ vec3 l=aP[i]+aU[i]*((k&1)==0?-.577:.577)+aV[i]*(k<2?-.577:.577)-p; float r2=dot(l,l), a=dot(n,l), b=-dot(aN[i].xyz,l); if(a>0.&&b>0.) s+=a*b/(r2*(r2+aN[i].w*.02)); } return s*.25*aK[i].y*aN[i].w*.3183*mix(1.,aK[i].x,.33); }
  vec3 panelE(vec3 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${NA};i++) if(aK[i].y>0.) s+=aC[i]*lampE(i,p,n); return s; }
  /* Zelt um das Set: unten, ringsum, oben. Es gibt dem Chrom seine Grautöne */
  vec3 tentAt(vec3 d,bool metal){ vec3 c=d.y<0.?mix(tent[1],tent[0],smoothstep(0.,.5,-d.y)):mix(tent[1],tent[2],smoothstep(0.,.85,d.y)); if(!metal) return c; float a=max(dot(d,vec3(-.55,.30,.78)),0.), b=max(dot(d,vec3(.80,.10,.59)),0.); return c*max(tentM.x+tentM.y*d.z+tentM.z*d.x,.06)+tentL*(vec3(1.,.98,.95)*a*a*a+vec3(.50,.53,.57)*b*b*b*b); /* zwei weiche Aufheller: Sie geben runden Rohren einen Verlauf statt nur Schwarz und Weiß */ }
  /* Boden des Studios: heller oder dunkler Beton, vom selben Licht beschienen */
  vec3 ground(vec3 p){ return beton*(panelE(p,vec3(0.,1.,0.))+tent[2]*.8); }
  /* Was Chrom im leeren Studio spiegelt: Leuchten gedämpft, das Zelt ringsum heller, sonst wäre er nur schwarz und weiß */
  vec3 restC(vec3 o,vec3 d,float ru){ vec3 c=tentAt(d,true); if(d.y<-.01){ vec3 k=o+d*(o.y/-d.y); c=mix(c,ground(k)*tentG,exp(-dot(k.xz-aP[1].xz,k.xz-aP[1].xz)*.04)*smoothstep(-.01,-.16,d.y)); } vec3 e=d; float f=1.; if(d.y<0.){ e=normalize(vec3(d.x,-d.y*.35,d.z)); f=smoothstep(-.62,-.30,d.y); } /* auf dem blanken Boden läuft das Spiegelbild der Leuchten weiter, darum haben stehende Rohre bis unten einen weißen Streifen */ return c+min(panels(o,e,ru,true)*f,vec3(4.5)); }`;

const V = THREE.Vector3, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function createPanels() {
  const v3 = () => Array.from({ length: NA }, () => new V()), v4 = () => Array.from({ length: NA }, () => new THREE.Vector4());
  const U = { aP: { value: v3() }, aU: { value: v3() }, aV: { value: v3() }, aC: { value: v3() }, aN: { value: v4() }, aK: { value: v4() }, tent: { value: [new V(), new V(), new V()] }, tentM: { value: new V(1.9, 1.1, .7) }, beton: { value: new V() }, tentG: { value: 1.6 }, tentL: { value: .17 } };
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
    // Hauptlicht: große Softbox schräg oben vor dem Möbel. Darum ist es oben heller als unten, und die Rohre bekommen oben eine klare weiße Kante
    set(0, [hx + .40 * s, top + 1.75 * s, front + 1.45 * s], [hx, mid * .7, front - .1], Math.max(1.1 * s, W * .8), .45 * s, [1, .972, .925], [.22, 1, .55, lerp(1, .8)], lerp(.56, .58), [hx, top * .55, front], [0, 0, 1]);
    // schmale Leuchte dicht hinter dem Möbel: Sie zeichnet die Oberkante nach
    set(1, [hx, top + 1.65 * s, -1.45 * s], [hx, top * .9, 0], W + .9 * s, .13 * s, [1, .97, .925], [.35, 1, lerp(.18, .5), lerp(1, .8)], lerp(.32, .46), [hx, top, 0], [0, 1, 0]);
    set(2, [x0 - 3.3 * s, 1.65 * s, front + 1.05 * s], [x0 * .7, mid * .5, front], .72 * s, 1.0 * s, [1, .972, .925], [.3, 1, .7, lerp(1, .8)], lerp(.24, .38), [x0, mid, 0], [-1, 0, 0]);
    set(3, [x1 + 2.1 * s, 1.2 * s, front + .75 * s], [x1, mid, 0], .17 * s, 1.15 * s, [.92, .96, 1], [.35, 1, .7, lerp(1, .8)], lerp(.27, .30), [x1, mid, 0], [1, 0, 0]);
    set(4, [x0 - 2.1 * s, 1.2 * s, front + 1.4 * s], [x0, mid, 0], .10 * s, 1.15 * s, [1, .95, .88], [.35, 1, .5, lerp(.9, .5)], lerp(.02, .05), [x0, mid, 0], [-1, 0, 0]);
    set(5, [hx, top + .9 * s, -2.9 * s], [hx, mid, -.19], Math.max(1.1, W * .8), .5 * s, [.90, .95, 1], [.4, 1, lerp(.15, .5), .6], lerp(.40, .34), [hx, mid, -.19], [0, 0, -1]);
    // Der helle Schein auf den Fronten: eine kleine Leuchte wie ein Fenster, die nur gespiegelt zu sehen ist. Sie wandert langsamer mit als die Kamera, darum gleitet der Glanz beim Drehen über den Lack
    const a = Math.max(-1.25, Math.min(1.25, -yaw * .72 + .19)), r = 3.6 * s, y = Math.max(.25, mid - Math.sin(Math.min(pitch, .5)) * r * .55 + .25 * s);
    set(6, [hx + Math.sin(a) * r, y, front + Math.cos(a) * r], [hx, mid, front], .52 * s, .46 * s, [1, .952, .87], [.25, 0, 1, .30], lerp(6.4, 6));
    const T = U.tent.value; T[0].set(.020, .020, .021).lerp(t.set(.30, .295, .285), day); T[1].set(.022, .025, .031).lerp(t.set(.40, .40, .395), day); T[2].set(.060, .066, .076).lerp(t.set(.50, .50, .50), day); U.tentM.value.set(lerp(.75, .34), lerp(.45, .66), lerp(.30, .34)); U.tentG.value = lerp(.9, .62); U.tentL.value = lerp(.17, .12); U.beton.value.set(lerp(1.02, 1), lerp(1.0, 1), lerp(.97, 1)).multiplyScalar(lerp(.050, .62));
  }
  return { U, place, move(dz) { if (hull) hull[3] += dz; }, get hull() { return hull; }, reset() { hull = null; } };
}
