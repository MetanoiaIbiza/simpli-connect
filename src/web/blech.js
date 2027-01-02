// Fronten: der Schatten ihres Griffs und die feine Fuge zur Nachbarfront.
// Beides ist kleiner als das, was Strahlen und Raster auflösen: Der Griff ist acht Millimeter dick, die Fuge zweieinhalb. Darum wird es hier je Bildpunkt ausgerechnet, ohne Rauschen und ohne Treppen.
import { Vector2, Vector3, Vector4 } from 'three';

/** Welcher Griff auf welcher Front sitzt und zu welcher Seite die nächste Front anschließt (halbe Fuge in Metern, quer und hoch) */
const FRONT = { front: ['hfront', 0, 0], fhalf: ['hhalf', 0, .0014], door: ['hdoor', .0012, 0] };
/** Griffe werfen ihren Schatten auf die Front selbst, siehe unten. Strahlen und Raster lassen sie dafür aus */
export const GRIFF = new Set(Object.values(FRONT).map(f => f[0])), FRONTS = Object.keys(FRONT);
/** Maße einer Front. Andere Bleche haben weder Griff noch Fuge.
 *  gB: Mitte des Griffs quer und längs, halbe Länge, halbe Dicke. gA: x 1: Er steht hochkant, y: So weit ragt er vor. rim: Mitte und halbe Maße des Blechs, lap: halbe Fuge */
export function blech(geo, name) {
  const U = { gB: { value: new Vector4() }, gA: { value: new Vector2(0, .02) }, rim: { value: new Vector4(0, 0, 1, 1) }, lap: { value: new Vector2() } }, f = FRONT[name]; if (!f) return U;
  const box = n => { const g = geo[n]; g.boundingBox || g.computeBoundingBox(); return g.boundingBox; }, h = box(f[0]), b = box(name), m = h.getCenter(new Vector3()), s = h.getSize(new Vector3()).multiplyScalar(.5), up = s.y > s.x;
  U.gB.value.set(up ? m.x : m.y, up ? m.y : m.x, up ? s.y : s.x, up ? s.x : s.y); U.gA.value.set(up ? 1 : 0, h.max.z - b.max.z); U.rim.value.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2); U.lap.value.set(f[1], f[2]); return U;
}

/** Ist ein Bildpunkt größer als die Fuge, trifft er sie nur hier und da, und aus der Linie wird eine gestrichelte. Dann rücken die Kanten zusammen, und die Fuge wird als weiche Linie gezeichnet.
 *  p: Ecke des Blechs, px: Größe eines Bildpunkts dort in Metern. vBx: Richtung quer zum Blech, w 1: Das ist die Außenseite. Innen steht kein Griff davor */
export const FUGE_V = `uniform vec4 rim; uniform vec2 lap; varying vec4 vBx;
  vec3 spread(vec3 p,float px){ vec2 q=(p.xy-rim.xy)/rim.zw; if(lap.x+lap.y>0.) p.xy+=sign(q)*smoothstep(.97,.995,abs(q))*lap*smoothstep(.30,.55,px/(2.*max(lap.x,lap.y))); return p; }\n`;
/** Braucht PANELS. seam: so viel Licht bleibt an der Fuge. bar...: Stelle q neben dem Griff (quer, längs), Richtungen X quer, Y längs, n nach vorn */
export const BLECH = `uniform vec4 gB,rim; uniform vec2 gA,lap; varying vec4 vBx;
  float seam(vec3 l){ if(lap.x+lap.y<=0.) return 1.; bool x=lap.x>0.; float g=2.*max(lap.x,lap.y), c=x?l.x:l.y, w=fwidth(c), e=x?rim.z-abs(c-rim.x):rim.w-abs(c-rim.y), s=max(w*.72,g*.45), t=smoothstep(.30,.55,w/g), d=(e+g*.5)/s; return 1.-t*min(.93,g/(s*1.7725))*exp(-d*d); }
  bool barNear(vec3 l,vec3 n,out vec2 q,out vec3 X,out vec3 Y){ if(gB.z<=0.||vBx.w<.5) return false; vec3 a=normalize(vBx.xyz), b=cross(n,a); bool up=gA.x>.5; q=(up?l.xy:l.yx)-gB.xy; X=up?a:b; Y=up?b:a; return abs(q.x)<.16&&abs(q.y)<gB.z+.12; }
  /* Anteil einer Fläche mit Mitte l und halben Kanten u, v (quer, längs, nach vorn), den der Griff verdeckt */
  float barHide(vec2 q,vec3 l,vec3 u,vec3 v){ if(l.z<.02) return 0.; vec2 k=l.xy/l.z, w=(abs(u.xy-k*u.z)+abs(v.xy-k*v.z))/l.z+.03; float d=max(abs(q.x)-gB.w,0.), c=q.x<0.?k.x:-k.x, a=1.-edge1((d/gA.y-c)/w.x); if(a<=0.) return 0.;
    float z=min(d/max(c+w.x*.25,.05),gA.y), y=q.y+k.y*z, b=max(w.y*z,.0015); return a*(edge1((gB.z-y)/b)-edge1((-gB.z-y)/b)); }
  float barLamp(int i,vec3 p,vec2 q,vec3 X,vec3 Y,vec3 n){ vec3 l=aP[i]-p; return barHide(q,vec3(dot(l,X),dot(l,Y),dot(l,n)),vec3(dot(aU[i],X),dot(aU[i],Y),dot(aU[i],n)),vec3(dot(aV[i],X),dot(aV[i],Y),dot(aV[i],n))); }
  /* So viel vom Licht ringsum nimmt er weg. Er ist aus Chrom und wirft einen Teil davon zurück */
  float barDim(vec2 q){ float d=max(abs(q.x)-gB.w,0.)/gA.y, m=max(d*gA.y,gA.y*.5); vec2 e=(vec2(gB.z)+vec2(-q.y,q.y))/m; return .32*(1.-d/sqrt(1.+d*d))*(e.x/sqrt(1.+e.x*e.x)+e.y/sqrt(1.+e.y*e.y))*.5; }\n`;
