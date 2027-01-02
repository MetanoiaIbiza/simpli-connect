// Räume: echte Zimmer mit Rückwand, Seitenwänden, Decke, Boden und Fenster.
// Das Licht ist nicht aufgemalt. Eine kleine Lichtkarte (Wände, Boden, Decke) sammelt auf der Grafikkarte Bild für Bild ein, was vom Fenster,
// von den Leuchten und von allen anderen Flächen ankommt, auch vom Möbel. Landet ein Modul, ändert sich das Licht im Zimmer mit.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createSurfaces, createFine } from './textures.js'; import { STYLES, needs, picture, garden } from './styles.js'; import { grow, veins, pot, POT } from './plants.js'; import { createStock } from './stock.js'; import { CASTS } from './cast.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, ZW = -.30, PI = Math.PI;
const WHITE = new THREE.Color(1, 1, 1), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Flächen: 0 Boden, 1 Rückwand, 2 links, 3 rechts, 4 Decke, 5 vorn. Jede hat ihr Feld in der Lichtkarte. */
export const PU = 'uniform vec3 wO,wU,wV,wN,sunP; uniform vec4 wG; uniform vec2 wind; uniform float leafK; uniform sampler2D leafT;', LM = `
  uniform vec3 R0,R1,sunC; uniform vec2 hp; uniform sampler2D lm;
  const vec4 AT[6]=vec4[6](vec4(0.,0.,.375,.75),vec4(.375,0.,.375,.5),vec4(.75,0.,.25,.5),vec4(.75,.5,.25,.5),vec4(0.,.75,.375,.25),vec4(.375,.5,.375,.25));
  vec2 lmUv(vec3 p,int f){ vec3 q=(p-R0)/(R1-R0); vec2 u=f==0||f==4?q.xz:f==1||f==5?q.xy:q.zy; vec4 a=AT[f]; return a.xy+clamp(u*a.zw,hp,a.zw-hp); }
  vec3 lmAt(vec3 p,int f){ return textureLod(lm,lmUv(p,f),0.).rgb; }`; const LIB = PU + LM;
/** Wie viel Sonne kommt bei p an? Der Strahl geht zurück durchs Fenster: Rahmen, Sprossen, Laub davor. Je länger der Weg, desto weicher die Kante. */
export const PANE = `
  float pane(vec3 p){ vec3 s=sunP-p; float k=dot(wO-p,wN)/dot(s,wN); if(k<=0.||k>1.) return 0.; s*=k; vec3 q=p+s-wO; float lu=length(wU), lv=length(wV), b=length(s)*.0055+.002; vec2 l=vec2(lu,lv), m=vec2(dot(q,wU)/lu,dot(q,wV)/lv);
    vec2 e=smoothstep(vec2(-b),vec2(b),min(m,l-m)-wG.w); float o=e.x*e.y; if(o<=0.) return 0.; vec2 c=l/wG.xy, g=abs(fract(m/c+.5)-.5)*c; o*=smoothstep(wG.z-b,wG.z+b,g.x)*smoothstep(wG.z-b,wG.z+b,g.y);
    if(leafK>0.){ float L=log2(max(b*150.,1.)); vec2 w=m*.30+wind; float a=textureLod(leafT,w,L).r*textureLod(leafT,w*1.63+vec2(.37,.61)-wind*1.7,L+.8).r; o*=mix(1.,a,leafK); } return o; }`;

/** Schattenrand: Statt fünf verdrehter Stichproben, die als Punktmuster zu sehen sind, ein gleichmäßig gewichtetes Feld aus 7 × 7 Bildpunkten der Schattenkarte
 *  (am Handy 5 × 5), nach Castaño, „Shadow Mapping Summary“. Dank der Vergleichsfilter der Grafikkarte reichen dafür 16 oder 9 Zugriffe. */
export function softShadows(fine) {
  const C = THREE.ShaderChunk, at = /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;\s*float radius = shadowRadius \* texelSize\.x;[\s\S]*?\) \* 0\.2;/, s = C.shadowmap_pars_fragment;
  if (at.test(s)) C.shadowmap_pars_fragment = s.replace(at, `vec2 tx=1./shadowMapSize, uv=shadowCoord.xy*shadowMapSize, b=floor(uv+.5), f=uv+.5-b; float wide=max(1.,shadowRadius/${fine ? '3.5' : '2.5'}); b=(b-.5)*tx; shadow=0.;
    ${fine ? `vec4 wx=vec4(5.*f.x-6.,11.*f.x-28.,-11.*f.x-17.,-5.*f.x-1.), wy=vec4(5.*f.y-6.,11.*f.y-28.,-11.*f.y-17.,-5.*f.y-1.), ox=vec4((4.*f.x-5.)/wx.x-3.,(4.*f.x-16.)/wx.y-1.,-(7.*f.x+5.)/wx.z+1.,-f.x/wx.w+3.), oy=vec4((4.*f.y-5.)/wy.x-3.,(4.*f.y-16.)/wy.y-1.,-(7.*f.y+5.)/wy.z+1.,-f.y/wy.w+3.);
    for(int i=0;i<4;i++) for(int j=0;j<4;j++) shadow+=wx[i]*wy[j]*texture(shadowMap,vec3(b+vec2(ox[i],oy[j])*wide*tx,shadowCoord.z)); shadow/=2704.;`
    : `vec3 wx=vec3(4.-3.*f.x,7.,1.+3.*f.x), wy=vec3(4.-3.*f.y,7.,1.+3.*f.y), ox=vec3((3.-2.*f.x)/wx.x-2.,(3.+f.x)/7.,f.x/wx.z+2.), oy=vec3((3.-2.*f.y)/wy.x-2.,(3.+f.y)/7.,f.y/wy.z+2.);
    for(int i=0;i<3;i++) for(int j=0;j<3;j++) shadow+=wx[i]*wy[j]*texture(shadowMap,vec3(b+vec2(ox[i],oy[j])*wide*tx,shadowCoord.z)); shadow/=144.;`}`);
}

/** Für alle Materialien: das verfolgte Licht an diesem Bildpunkt (siehe strahlen.js). E: was auf die Fläche fällt, S: was sie spiegelt.
 *  Gemittelt wird nur über Nachbarn auf derselben Fläche. Ergebnis: wie weit es gilt, 0 bis 1.
 *  own (Wände und Boden): Fremde Flächen zählen gar nicht, denn ihr S bedeutet etwas anderes. Liegt am Rand eines Möbels kein eigener Nachbar an, wird einen Punkt weiter gesucht */
const rayAt = own => `
  uniform sampler2D ryG,ryE,ryS; uniform vec4 ryR; uniform float rayK,rayD,atelier;
  float rayAt(vec3 n,float z,out vec3 E,out vec3 S){ E=vec3(0.); S=vec3(0.); vec2 dz=vec2(dFdx(z),dFdy(z)); if(rayK<=0.) return 0.; dz=clamp(dz,vec2(-z*.05),vec2(z*.05));
    vec2 q=gl_FragCoord.xy*ryR.zw-.5, f=fract(q); ivec2 b=ivec2(floor(q)), m=ivec2(ryR.xy)-1; float w=0.;
    for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), p=clamp(b+o,ivec2(0),m); vec4 e=texelFetch(ryE,p,0); if(e.a<=0.) continue; vec4 g=texelFetch(ryG,p,0);
      vec2 k=mix(1.-f,f,vec2(o)); float a=max(dot(g.xyz,n),0.); a*=a; a*=a; a*=a; a*=a; float d=abs(g.w-z-dot(dz,(vec2(p)+.5)/ryR.zw-gl_FragCoord.xy))/(z*.006+.002);
      float v=(k.x*k.y+.002)*(a*exp(-d*d)${own ? '' : '+.0004'}); w+=v; E+=e.rgb*v; S+=texelFetch(ryS,p,0).rgb*v; }${own ? `
    if(w<.0015){ w=0.; E=vec3(0.); S=vec3(0.); for(int i=0;i<16;i++){ ivec2 p=clamp(b+ivec2(i&3,i>>2)-1,ivec2(0),m); vec4 e=texelFetch(ryE,p,0); if(e.a<=0.) continue; vec4 g=texelFetch(ryG,p,0);
      float a=max(dot(g.xyz,n),0.); a*=a; a*=a; a*=a; a*=a; float d=abs(g.w-z-dot(dz,(vec2(p)+.5)/ryR.zw-gl_FragCoord.xy))/(z*.006+.002), v=a*exp(-d*d); w+=v; E+=e.rgb*v; S+=texelFetch(ryS,p,0).rgb*v; } if(w<.05) return 0.; }` : ''}
    if(w<=0.) return 0.; E=max(E/w,0.); S/=w; return rayK; }`;
export const RAY_AT = rayAt(false);

export function createRooms(ctx) {
  const { R, scene, key, lampL, rim, res, mirror, rt, pass, quadCam, make, geo, tier, plots } = ctx, big = tier ? [512, 256] : [384, 192];
  const card = () => ({ n: 0, cold: 0, cur: rt(...big, { depthBuffer: false }), nxt: rt(...big, { depthBuffer: false }) }), full = card(), empty = card(), leaf = leaves(), surf = createSurfaces(R);
  const U = { R0: { value: new V3(-2.4, 0, ZW) }, R1: { value: new V3(1.9, 2.72, 4.9) }, wO: { value: new V3() }, wU: { value: new V3(0, 0, 1.6) }, wV: { value: new V3(0, 2, 0) }, wN: { value: new V3(1, 0, 0) }, wG: { value: new V4(2, 3, .02, .02) }, sunP: { value: new V3(-9, 6, 9) }, sunC: { value: new THREE.Color(0, 0, 0) }, wind: { value: new V2() }, leafK: { value: .8 }, leafT: { value: leaf }, lm: { value: full.cur.texture }, lm0: { value: empty.cur.texture }, hp: { value: new V2(.5 / big[0], .5 / big[1]) }, skyT: { value: new THREE.Color() }, real: { value: 1 }, flip: { value: 1 }, sunOn: { value: 0 }, mid: { value: new V3() }, cP: { value: Array.from({ length: 6 }, () => new V4(0, 0, 0, 0)) }, cK: { value: Array.from({ length: 6 }, () => new V3(1, 0, 0)) }, conT: { value: null }, rugB: { value: new V4(0, 0, 0, 0) } };
  const rays = { ryG: { value: null }, ryE: { value: null }, ryS: { value: null }, ryR: { value: new V4(1, 1, 1, 1) }, rayK: { value: 0 }, rayD: { value: 0 }, atelier: { value: 0 } }, rugC = { value: new THREE.Color(.5, .5, .5) };
  const G = { skyC: { value: new THREE.Color() }, gndC: { value: new THREE.Color() }, lpP: { value: [0, 1, 2].map(() => new V4()) }, lpC: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, lpS: { value: [0, 1, 2].map(() => new V4(1, 1, 1, .5)) }, lpL: { value: [0, 1, 2].map(() => new V3()) }, bx: { value: Array.from({ length: CASTS }, () => new V4()) }, by: { value: new Array(CASTS).fill(0) }, bc: { value: Array.from({ length: CASTS }, () => new THREE.Color(.5, .5, .5)) }, alb: { value: Array.from({ length: 6 }, () => new THREE.Color(.7, .7, .7)) }, mixK: { value: 1 }, seed: { value: new V2() }, area: { value: 1 } };

  // ---------- Lichtkarte ----------
  const gather = pass({ ...U, ...G }, LIB + PANE + `
    uniform vec3 skyC,gndC,lpC[3],lpL[3],alb[6],bc[${CASTS}]; uniform vec4 lpP[3],bx[${CASTS}]; uniform vec4 lpS[3]; uniform vec2 seed; uniform float by[${CASTS}],mixK,area;
    const vec3 NF[6]=vec3[6](vec3(0.,1.,0.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(0.,-1.,0.),vec3(0.,0.,-1.));
    // Quader des Möbels: nächster Treffer
    float boxes(vec3 o,vec3 d,float m,out int id,out vec3 n){ id=-1; vec3 inv=1./d; for(int i=0;i<${CASTS};i++){ if(by[i]<=0.) break; vec3 a=(vec3(bx[i].x,.045,bx[i].z)-o)*inv, b=(vec3(bx[i].y,by[i],bx[i].w)-o)*inv, l=min(a,b), h=max(a,b); float t0=max(l.x,max(l.y,l.z)), t1=min(h.x,min(h.y,h.z)); if(t0<t1&&t1>1e-4){ float t=t0>1e-4?t0:0.; if(t<m){ m=t; id=i; n=-sign(d)*step(l.yzx,l.xyz)*step(l.zxy,l.xyz); } } } return m; }
    bool block(vec3 o,vec3 d,float m){ int i; vec3 n; return boxes(o,d,m,i,n)<m; }
    vec3 sunAt(vec3 p,vec3 n){ vec3 s=sunP-p; float l=length(s); s/=l; float c=dot(n,s); if(c<=0.||sunC.r<=0.) return vec3(0.); float o=pane(p); if(o<=.001||block(p+n*.004,s,l)) return vec3(0.); return sunC*(c*o*.3183); }
    void main(){ vec2 px=vUv; int f=px.x<.375?(px.y<.75?0:4):px.x<.75?(px.y<.5?1:5):(px.y<.5?2:3); if(px.x>=.375&&px.x<.75&&px.y>=.75){ gl_FragColor=vec4(0.); return; } vec4 a=AT[f]; vec2 u=clamp((px-a.xy+(seed-.5)*2.*hp)/a.zw,0.,1.);
      vec3 S=R1-R0, n=NF[f], p=f==0?vec3(u.x,0.,u.y):f==4?vec3(u.x,1.,u.y):f==1?vec3(u,0.):f==5?vec3(u,1.):vec3(f==2?0.:1.,u.y,u.x); p=R0+p*S; vec3 o=p+n*.004, E=vec3(0.);
      const int NW=4, NI=8; float A=area/float(NW)*.3183;
      if(skyC.b>0.) for(int i=0;i<NW;i++){ vec2 h=fract(vec2((float(i)+.5)/float(NW),float(i)*.618034)+seed); vec3 d=wO+wU*h.x+wV*h.y-o; float r2=dot(d,d), c=dot(n,d), w=-dot(wN,d); if(c<=0.||w<=0.) continue; float r=sqrt(r2); d/=r; if(block(o,d,r)) continue; E+=mix(gndC,skyC,smoothstep(-.12,.22,d.y))*min(c*w/(r2*r2)*A,.8); }
      for(int i=0;i<3;i++){ if(lpC[i].r<=0.) continue; float z=seed.x*2.-1., t=seed.y*6.2832; vec3 q=lpP[i].xyz+lpP[i].w*vec3(sqrt(1.-z*z)*vec2(cos(t),sin(t)),z).xzy+lpL[i]*(fract(seed.x+seed.y*1.618)*2.-1.), d=q-o; float r2=dot(d,d), r=sqrt(r2); d/=r; float c=dot(n,d); if(c<=0.||block(o,d,r)) continue; E+=lpC[i]*mix(lpS[i].y,d.y>0.?lpS[i].z:lpS[i].x,smoothstep(lpS[i].w-.06,lpS[i].w+.08,abs(d.y)))*(c/max(r2,.02)*.3183); }
      vec3 T=abs(n.y)>.5?vec3(1.,0.,0.):vec3(0.,1.,0.), B=cross(n,T);
      for(int i=0;i<NI;i++){ vec2 h=fract(vec2((float(i)+.5)/float(NI),float(i)*.618034+.31)+seed.yx); float r=sqrt(h.x), q=h.y*6.2832; vec3 d=normalize(T*(r*cos(q))+B*(r*sin(q))+n*sqrt(max(1.-h.x,1e-4))+1e-5), inv=1./d, m=(mix(R0,R1,step(vec3(0.),d))-o)*inv; float t=min(m.x,min(m.y,m.z)); int g=t==m.y?(d.y>0.?4:0):t==m.z?(d.z>0.?5:1):(d.x>0.?3:2); int id; vec3 bn; float tb=boxes(o,d,t,id,bn);
        if(id>=0&&tb<t){ vec3 k=o+d*tb; E+=bc[id]*((lmAt(k,0)*.55+lmAt(k,f==0?1:f)*.45)+sunAt(k+bn*.003,bn))/float(NI); }
        else { vec3 k=o+d*t, l=k-wO; vec2 w=vec2(dot(l,wU)/dot(wU,wU),dot(l,wV)/dot(wV,wV)); if(abs(dot(l,wN))<.01&&w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.) continue; E+=alb[g]*(lmAt(k,g)+sunAt(k,NF[g]))/float(NI); } }
      gl_FragColor=vec4(mix(texture2D(lm,px).rgb,max(E,0.),mixK),1.); }`);
  /** Zwei Karten: full mit den Quadern der Möbel, empty nur das leere Zimmer. Die zweite braucht nur das verfolgte Licht, das seine Schatten selbst mitbringt */
  let q = 0; const LIMIT = 220, none = new Array(CASTS).fill(0);
  /** Neu sammeln: Das alte Licht bleibt stehen und geht weich ins neue über. settle: nur das Möbel hat sich geändert */
  const settle = (k = 5) => { full.n = Math.min(full.n, k); }, stir = (k = 5) => { settle(k); empty.n = Math.min(empty.n, k); }, dark = () => { full.n = empty.n = 0; full.cold = empty.cold = 2; };
  function shine(c) { if (c.n >= LIMIT) return; const old = R.getRenderTarget(); for (let i = c.n ? c.n < 40 ? tier ? 4 : 3 : 2 : 14; i-- && c.n < LIMIT;) { q++; G.seed.value.set((q * .754877666) % 1, (q * .569840291) % 1); G.mixK.value = 1 / (c.n + 1); U.lm.value = c.cur.texture; R.setRenderTarget(c.nxt); R.render(gather, quadCam); [c.cur, c.nxt] = [c.nxt, c.cur]; c.n++; if (c.cold && c.n > 13) { c.cold--; c.n = 5; } } R.setRenderTarget(old); }
  function light(traced) { shine(full); if (traced) { const by = G.by.value; G.by.value = none; shine(empty); G.by.value = by; U.lm0.value = empty.cur.texture; } U.lm.value = full.cur.texture; }

  // ---------- Flächen ----------
  const one = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); one.needsUpdate = flat.needsUpdate = true;
  const main = { value: new V3() }, stock = createStock(R, tier || !(navigator.deviceMemory < 4)); let fine = null;
  // Weicher Schatten unter jedem Möbelstück, vorab mit Strahlen gerechnet: ein Feld je Stück
  const CELL = 42, conT = U.conT.value = new THREE.DataTexture(new Uint8Array(CELL * 4 * CELL * 2), CELL * 4, CELL * 2, THREE.RedFormat); conT.magFilter = conT.minFilter = THREE.LinearFilter;
  const imprint = (i, con) => { const d = conT.image.data, X0 = (i % 4) * CELL + 1, Y0 = (i >> 2) * CELL + 1; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const a = (x - 19.5) / 20, b = (y - 19.5) / 20; d[(Y0 + y) * CELL * 4 + X0 + x] = con ? con.d[y * 40 + x] : 170 * Math.exp(-(a * a + b * b) * 5) * Math.max(0, 1 - (a * a + b * b)); } conT.needsUpdate = true; return i; };
  /** Fläche, die ihr Licht aus der Lichtkarte nimmt. o: { face, tile, floor, wall (mit Fensterloch), pic, double, plain (ohne verfolgtes Licht) } */
  const shell = o => { const own = { tone: { value: new THREE.Color(1, 1, 1) }, mapT: { value: one }, nrmT: { value: flat }, tile: { value: new V3(1, 1, 0) }, relief: { value: 1 }, face: { value: o.face }, gloss: { value: new V3(0, 0, 0) }, thru: { value: 0 }, code: { value: 0 }, finT: { value: flat }, fin: { value: new V4(1, 1, 0, 0) }, cave: { value: 0 }, band: { value: 0 } };
    const m = new THREE.ShaderMaterial({ lights: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide, defines: Object.fromEntries(['TILE', 'FLOOR', 'WALL', 'PIC', 'SPOT', 'RUG', 'FOLD', 'PLAIN'].filter(k => o[k.toLowerCase()]).map(k => [k, 1])), uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights]),
      vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\nuniform float flip; varying vec3 wP,wM; varying vec2 vUv;
        #ifdef FOLD
          attribute float fold; varying float vFold;
        #endif
        void main(){ vUv=uv;
        #ifdef FOLD
          vFold=fold;
        #endif
        vec4 w=modelMatrix*vec4(position,1.); wM=mat3(modelMatrix)*(normal/max(vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz)),1e-8)); wP=vec3(w.x,w.y*flip,w.z); wM.y*=flip;
        #if NUM_SPOT_LIGHT_COORDS > 0
          vSpotLightCoord[0]=spotLightMatrix[0]*vec4(wP+normalize(wM)*.010,1.);
        #endif
        gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n` + LIB + PANE + rayAt(true) + `
        uniform sampler2D lm0; uniform vec3 tone,tile,mainP,gloss; uniform sampler2D mapT,nrmT,tM,finT,conT; uniform vec3 skyT,cK[6]; uniform float relief,sunOn,thru,real,code,cave,band; uniform int face; uniform vec2 res; uniform vec4 cP[6],rugB,fin; varying vec3 wP,wM; varying vec2 vUv;
        #ifdef FOLD
          varying float vFold;
        #endif
        #ifdef FLOOR
          uniform vec4 area[${plots.area.value.length}]; uniform int areas; uniform float mode,lift,solid;
        #endif
        float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec3 P=wP, N=normalize(wM), K=vec3(clamp(P.x,R0.x+.004,R1.x-.004),P.yz); float ox=abs(P.x-K.x); // K: Punkt im Zimmer. Hinter einer ausgeblendeten Seitenwand läuft der Boden mit ihrem Licht weiter
        #ifdef WALL
          { vec3 l=P-wO; vec2 w=vec2(dot(l,wU)/dot(wU,wU),dot(l,wV)/dot(wV,wV)); if(abs(dot(l,wN))<.02&&w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.) discard; }
        #endif
          vec3 alb=tone, L=normalize(mainP-P); vec2 nr=vec2(0.); float hi=.5;
        #ifdef TILE
          { vec2 m=face==0||face==4?P.xz:face==1||face==5?P.xy:P.zy, lt=face==0||face==4?L.xz:face==1||face==5?L.xy:L.zy; float c=cos(tile.z), s=sin(tile.z); m=mat2(c,-s,s,c)*m; vec3 a=texture2D(mapT,m*tile.xy).rgb, b=texture2D(nrmT,m*tile.xy).xyz; alb*=a*a; vec2 e=b.xy*2.-1.; nr=mix(e,e*abs(e),code)*relief; hi=b.z;
            if(fin.z+fin.w>0.){ vec3 d=texture2D(finT,m*fin.xy).xyz; alb*=1.+(d.z-.5)*fin.z; nr+=(d.xy*2.-1.)*fin.w; } nr=nr*mat2(c,-s,s,c); }
        #endif
        #ifdef PIC
          { vec3 a=texture2D(mapT,vUv).rgb; alb*=a; }
        #endif
          vec3 NF=face==0?vec3(0.,1.,0.):face==1?vec3(0.,0.,1.):face==2?vec3(1.,0.,0.):face==3?vec3(-1.,0.,0.):face==4?vec3(0.,-1.,0.):vec3(0.,0.,-1.), TX=abs(NF.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.), TY=abs(NF.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.), Nd=normalize(N+TX*nr.x+TY*nr.y);
        #ifdef FOLD
          N=dot(N,NF)<0.?-N:N; N=normalize(mix(N,NF,.42)); Nd=N;
        #endif
          vec3 E=lmAt(K,face); if(ox>.004){ float r=min(1.,ox*1.6); vec3 a=vec3(0.), k0=K-vec3(sign(P.x-K.x)*.30*r,0.,0.), ax=(abs(NF.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.))*.21*r; for(int i=-3;i<4;i++) a+=lmAt(k0+ax*float(i),face)*(1.-abs(float(i))*.22); E=a/4.36/(1.+ox*.22); } float turn=dot(N,NF), ry=0.; float lean=mix(1.+.55*dot(N,L),1.,clamp(turn,0.,1.)); E*=lean;
        #ifndef PLAIN
          { vec3 a,b; ry=rayAt(gl_FrontFacing?N:-N,1./gl_FragCoord.w,a,b); if(ry>0.) E=mix(E,textureLod(lm0,lmUv(K,face),0.).rgb*lean*clamp((a+.0004)/(b+.0004),0.,3.),ry); } // leeres Zimmer, mal Licht mit Möbeln geteilt durch Licht ohne
        #endif
          E*=max(.35,1.+(dot(Nd,L)-dot(N,L))*.9);
        #ifdef SPOT
          for(int i=0;i<6;i++){ vec4 s=cP[i]; if(s.w<=0.) continue; vec2 d=P.xz-s.xy; float c=cos(s.z), n=sin(s.z); vec2 q=vec2(d.x*c-d.y*n,d.x*n+d.y*c)*cK[i].x+.5; if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.) continue; E*=1.-s.w*(1.-.6*ry)*textureLod(conT,(cK[i].yz+.0357+q*.9286)*vec2(.25,.5),0.).r; }
        #endif
        #ifdef FLOOR
          if(rugB.z>0.){ vec2 d=abs(P.xz-rugB.xy)-rugB.zw; if(max(d.x,d.y)>0.) E*=1.-.42*exp(-length(max(d,0.))*55.); }
        #endif
        #ifdef RUG
          { vec2 d=rugB.zw-abs(P.xz-rugB.xy); float e=min(d.x,d.y); if(cave>.4){ vec3 q=textureLod(mapT,vec2(.5),9.).rgb; alb=mix(alb,tone*q*q,.38); } E*=mix(1.,.45+1.05*hi,cave); alb*=1.-band*.34*smoothstep(.020,.017,e)*(.8+.4*step(.5,fract((P.x+P.z)*90.))); }
        #endif
        #ifdef FOLD
          E*=.60+.46*smoothstep(0.,1.,vFold); { vec3 d=texture2D(finT,vUv*fin.xy).xyz; alb*=1.+(d.z-.5)*.16; alb*=1.-.10*smoothstep(.0345,.0335,vUv.y)-.08*smoothstep(.972,.974,vUv.y); }
        #endif
        #if NUM_SPOT_LIGHT_SHADOWS > 0
          if(sunOn>.01){ vec3 s=normalize(sunP-P); float c=dot(Nd,s); c=mix(max(c,0.),abs(c),thru); if(dot(N,s)>0.||thru>0.){ float o=ox>.006?0.:pane(P); if(o>.002){ SpotLightShadow q=spotLightShadows[0]; o*=getShadow(spotShadowMap[0],q.shadowMapSize,q.shadowIntensity,q.shadowBias,q.shadowRadius,vSpotLightCoord[0]); E+=sunC*(c*o*.3183); } } }
        #endif
          vec3 col=alb*(E+skyT*thru), V=normalize(cameraPosition-P);
        #ifdef FOLD
          col*=.90+.10*vFold;
        #endif
        #ifdef FLOOR
          if(gloss.x*real>0.){ vec2 uv=gl_FragCoord.xy/res+nr*gloss.z*vec2(1.,2.2); float a0=hs(gl_FragCoord.xy)*6.28, ru=gloss.y*(1.-.35*hi); vec3 r=vec3(0.); for(int i=0;i<10;i++){ float f=float(i)+.5, d=sqrt(f/10.), a=f*2.4+a0; r+=min(textureLod(tM,uv+vec2(cos(a),sin(a)*2.1)*d*ru,1.+ru*90.).rgb,vec3(4.)); } r/=10.; float F=.035+.90*pow(1.-clamp(V.y,0.,1.),4.2); F*=gloss.x*smoothstep(.12,.5,hi); col=mix(col,r,clamp(F,0.,.9)); }
          // Weicher Schatten unter dem Möbel, solange kein verfolgtes Licht da ist. Er gehört in den Boden selbst: Eine zweite Fläche auf gleicher Höhe liegt mal darüber, mal darunter, und dann flackert er
          if(real*solid*(1.-rayK)>0.){ float d=1e3; for(int i=0;i<${plots.area.value.length};i++){ if(i>=areas) break; vec2 q=abs(P.xz-area[i].xy)-area[i].zw; d=min(d,length(max(q,0.))+min(max(q.x,q.y),0.)); }
            float sh=exp(-max(d,0.)*mix(9.,5.5,mode))*mix(.75,.42,mode)*(1.-lift*.8)+(1.-smoothstep(0.,.55,d))*.12*(1.-lift*.5); col*=1.-min(sh*.62*(1.-rayK)*solid,.92); }
        #else
          if(gloss.x>0.){ vec3 H=normalize(V+L); col+=E*pow(max(dot(Nd,H),0.),gloss.y)*gloss.x; }
        #endif
          gl_FragColor=vec4(col,1.); }` });
    Object.assign(m.uniforms, own, U, rays, o.floor && plots, { mainP: main, tM: { value: mirror.texture }, res }); m.userData.own = own; return m; };

  const g = new THREE.Group(); g.visible = false; scene.add(g); const plane = new THREE.PlaneGeometry(1, 1), mk = (geom, m, p = g) => { const o = new THREE.Mesh(geom, m); o.frustumCulled = false; p.add(o); return o; };
  const face = [mk(plane.clone().rotateX(-PI / 2), shell({ face: 0, tile: 1, floor: 1, spot: 1 })), mk(plane, shell({ face: 1, tile: 1, wall: 1 })), mk(plane.clone().rotateY(PI / 2), shell({ face: 2, tile: 1, wall: 1 })), mk(plane.clone().rotateY(-PI / 2), shell({ face: 3, tile: 1, wall: 1 })), mk(plane.clone().rotateX(PI / 2), shell({ face: 4, tile: 1, wall: 1 }))];
  const skirts = [1, 2, 3].map(f => mk(profile(), shell({ face: f }))), side = [new THREE.Group(), new THREE.Group()]; g.add(...side); // Dinge an der linken und rechten Wand
  const win = new THREE.Group(); g.add(win);
  /** Ausblick: ein Panoramafoto, abgetastet nach der Blickrichtung. Beim Drehen verschiebt es sich wie die echte Ferne hinter dem Fenster. */
  const view = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: null }, raw: { value: 0 }, haze: { value: 0 }, gain: { value: 1 }, bright: { value: 5 }, wN: U.wN, flip: U.flip, real: U.real }, vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 wN; uniform float raw,haze,gain,bright,flip,real; varying vec3 vP;
      void main(){ vec3 d=normalize(vP-cameraPosition); d.y*=flip; vec3 o=abs(wN.y)>.5?vec3(0.,0.,-1.):-wN, r=cross(o,vec3(0.,1.,0.)); float a=atan(dot(d,r),dot(d,o)), e=asin(clamp(d.y,-1.,1.)); vec2 q=vec2(.5+a/2.0246,clamp((e+.5934)/1.2915,.01,.99)); vec3 c=vec3(0.); for(int i=0;i<8;i++){ float k=float(i), t=k*2.4+.6; vec3 b=textureLod(map,q+vec2(cos(t),sin(t)*1.57)*.0036*sqrt((k+.5)/8.),real>.5?.6:3.).rgb; c+=mix(b*b*2.,b,raw); } c=mix(c/8.,vec3(1.,1.02,1.03),haze); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,real<.5?.08:.62)*vec3(1.05,1.,.93); gl_FragColor=vec4(c*(real>.5?gain:bright),1.); }` });

  let style = null, day = null, S = null, tex = {}, first = true, lean = false, envT = null, envAt = 0, dirty = true; const T = { flip: false, port: false }, props = new THREE.Group(); g.add(props);
  const col = c => new THREE.Color(c), avg = d => { const t = tex[JSON.stringify(d)], k = col(d.tone || '#fff'); return t?.a ? k.multiply(new THREE.Color(...t.a)) : k.multiply(col(d.c0).lerp(col(d.c1 || d.c0), d.k === 'terrazzo' ? .35 : d.k === 'knit' ? .4 : .38)); };
  const skin = (d, big) => tex[JSON.stringify(d)] ||= d.scan && stock.surface(d.scan) || surf(d, tier || big ? 1024 : 512), put = (m, d, big) => { const t = skin(d, big), o = m.userData.own, f = d.fine; o.tone.value.set(d.tone || '#fff'); o.mapT.value = t.map; o.nrmT.value = t.nrm; o.tile.value.set(1 / t.w, 1 / t.h, d.turn || 0); o.relief.value = (d.relief ?? 1) / (t.k || 1); o.code.value = t.k ? 1 : 0; o.gloss.value.set(...(d.gloss || [0, 0, 0])); if (f) { o.finT.value = fine[f[0]]; o.fin.value.set(1 / f[1], 1 / f[2], f[3], f[4]); } else o.fin.value.set(1, 1, 0, 0); };
  /** Zuletzt gewünschter Stil: Wechselt jemand noch während des Umzugs, bleiben auch dessen Dateien im Lager */
  let asking = null;
  /** Stil anziehen, Stück für Stück. Im Leerlauf ein Schritt je Bild, beim Wechsel alles auf einmal. */
  function* outfit(id) {
    const names = needs(id), pics = names.filter(n => n.endsWith('.webp')).map(n => n.slice(0, -5)); lean = !stock.whole(names); fine ||= yield* createFine(); yield; for (const [i, n] of pics.entries()) if (stock.tex(n)) { while (!rush && !pics.slice(i, i + 4).map(n => stock.open(n))[0]) yield true; /* wartet */ stock.send(n); yield; } else if (style === null) yield;
    style = null; S = STYLES[id]; trash.forEach(m => m.dispose()); trash = []; for (const t of Object.values(tex)) t.free(); tex = {};
    put(face[0].material, S.floor, 1); yield; put(face[1].material, S.back, 1); yield; put(face[2].material, S.side); put(face[3].material, S.side); yield; put(face[4].material, S.ceil); yield; G.alb.value.forEach((c, i) => c.copy(avg([S.floor, S.back, S.side, S.side, S.ceil, S.side][i]))); skirts.forEach(k => { k.material.userData.own.tone.value.set(S.skirt.c); k.userData.h = S.skirt.h; });
    glaze(); yield; yield* furnish(); for (const n of pics) { while (!rush && !stock.open(n)) yield true; stock.send(n); } /* was erst nach seiner Reihe ankam: ohne send ginge es in voller Größe auf die Karte */ stock.keep(asking && asking !== id ? [...names, ...needs(asking)] : names); first = true; dirty = true; dark(); day = null; style = id;
  }
  /** Oberflächen ohne Foto werden gerechnet. Ihre Programme übersetzt die Karte im Hintergrund, bevor eingerichtet wird. Sind sie so weit? early: nur die, für die es nie ein Foto gibt */
  const brush = new Map(), drawn = (id, early) => { const s = STYLES[id]; return [s.floor, s.back, s.side, s.ceil, s.set.rug].filter(d => d && !(d.scan && (early || stock.surface(d.scan)))).map(d => { if (!brush.has(d.k)) brush.set(d.k, make(surf.pens(d.k), quadCam, full.cur)); return brush.get(d.k)(); }).every(Boolean); };
  /** Dateien eines Stils holen. Dauert es zu lange, geht es mit gerechneten Oberflächen los, und die Fotos kommen nach. */
  const asked = {}, load = id => { asking = id; asked[id] = performance.now(); drawn(id, true); return stock.load(needs(id)); }, ready = id => { const t = performance.now() - (asked[id] ?? 1e12); return (stock.ready(needs(id)) || t > 8000) && (drawn(id) || t > 14000); }, fuller = () => lean && !!style && stock.whole(needs(style));
  /** work: ein Schritt oder alles sofort. Gibt zurück, ob noch etwas kommt, 2 heißt: Ein Bild wird noch entpackt, erst im nächsten Bild der Bühne geht es weiter */
  let todo = null, rush = false, trash = []; const wear = id => { todo = outfit(id); }, work = all => { rush = !!all; while (todo) { const r = todo.next(); if (r.done) todo = null; else if (!all) return r.value ? 2 : true; } return false; }, dress = id => { wear(id); work(true); };
  /** Alte Teile weg. Die Materialien bleiben bis zum nächsten Umzug, sonst müssten ihre Programme neu gebaut werden. */
  const clear = p => { p.traverse(o => { const q = o.geometry; if (q && q !== plane && (!q.attributes.wear || q.userData.own)) q.dispose(); /* gescannte Formen gehören dem Lager */ if (o.material && o.material !== view) trash.push(o.material); }); p.clear(); };
  /** Fensterrahmen in Fenster-Koordinaten: x längs der Wand, y hoch, z nach draußen */
  function glaze() { clear(win); win.userData.f = 0; const { w, h, grid: [nx, ny], bar, rim: r, c, deep = .16 } = S.win; U.wG.value.set(nx, ny, bar / 2, r); U.leafK.value = S.win.leaf ?? .85; const box = new THREE.BoxGeometry(1, 1, 1), m = shell({ face: 2, plain: 1 }), rv = shell({ face: 2, double: 1, plain: 1 }); m.userData.own.tone.value.set(c); rv.userData.own.tone.value.set(S.win.reveal || '#efece6').multiplyScalar(2.1); const bar3 = (x, y, a, b, d = .05) => { const o = mk(box, m, win); o.position.set(x, y, deep * .62); o.scale.set(a, b, d); o.castShadow = false; };
    for (let i = 1; i < nx; i++) bar3(w * i / nx, h / 2, bar, h - r * 2, .035); for (let j = 1; j < ny; j++) bar3(w / 2, h * j / ny, w - r * 2, bar, .035); if (r > 0) { bar3(r / 2, h / 2, r, h); bar3(w - r / 2, h / 2, r, h); bar3(w / 2, r / 2, w, r); bar3(w / 2, h - r / 2, w, r); }
    for (const [x, y, a, b, ry, rx] of [[0, h / 2, deep, h, PI / 2, 0], [w, h / 2, deep, h, -PI / 2, 0], [w / 2, 0, w, deep, 0, -PI / 2], [w / 2, h, w, deep, 0, PI / 2]]) { const o = mk(plane, rv, win); o.position.set(x, y, deep / 2); o.scale.set(a, b, 1); o.rotation.set(rx, ry, 0); }
    const out = mk(plane, view, win); out.position.set(w / 2, h / 2, deep); out.scale.set(w, h, 1);
    if (S.win.curtain) { const cw = S.win.curtainW || .5, H2 = h + S.win.y + .14 - .015, cy = -S.win.y + .015; for (const s of [0, 1]) { const o = mk(curtain(cw, H2, s ? 5 : 3), shell({ face: 2, double: 1, fold: 1, plain: 1 }), win), u = o.material.userData.own; u.tone.value.set(S.win.curtain); u.thru.value = .55; u.finT.value = fine[2]; u.fin.value.set(cw * 1.9 / .055, H2 / .055, 0, 0); o.position.set(s ? w - .06 : .06 - cw, cy, -.105); o.castShadow = true; }
      const rm = shell({ face: 2, plain: 1 }); rm.userData.own.tone.value.set(S.win.rod || c); rm.userData.own.gloss.value.set(.3, 30, 0); const r1 = mk(new THREE.CylinderGeometry(.011, .011, w + cw * 2 + .1, 14).rotateZ(PI / 2), rm, win); r1.position.set(w / 2, h + .15, -.105); for (const x of [-cw - .05, w + cw + .05]) { const e = mk(new THREE.SphereGeometry(.02, 16, 12), rm, win); e.position.set(x, h + .15, -.105); } }
    if (S.win.y > .2) { const o = mk(new RoundedBoxGeometry(w + .10, .028, .21, 2, .006), m, win); o.position.set(w / 2, -.012, .045); }
  }

  // ---------- Einrichtung ----------
  /** Normale Materialien im Zimmer: Sonne nur dort, wo sie durchs Fenster kommt.
   *  ray: 0 ohne verfolgtes Licht (Karussell), 1 Möbel samt Spiegelung im Lack, 2 Einrichtung */
  const sunny = (s, ray = 0) => { if (ray) Object.assign(s.uniforms, rays);
    for (const k of ['wO', 'wU', 'wV', 'wN', 'sunP', 'wG', 'wind', 'leafK', 'leafT', 'sunOn', 'flip']) s.uniforms[k] = U[k];
    s.vertexShader = 'varying vec3 vW; uniform float flip;\n' + s.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec4 q=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        q=instanceMatrix*q;
      #endif
      vW=(modelMatrix*q).xyz; vW.y*=flip; }
      #if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_COORDS > 0
        worldPosition.y*=flip;
      #endif`);
    s.fragmentShader = 'varying vec3 vW; uniform float sunOn;\n' + PU + PANE + (ray ? RAY_AT : '') + '\n' + s.fragmentShader.replace('void main() {', '/*STRAHLEN*/\nvoid main() {').replace('#include <lights_fragment_end>', '/*CHROM*/\n#include <lights_fragment_end>\n' + (ray ? `
      #if !defined(PLAIN) && !defined(CHROM)
        { vec3 rE,rS; ryW=rayAt(inverseTransformDirection(nonPerturbedNormal,viewMatrix),vViewPosition.z,rE,rS); /*KORN*/ reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,material.diffuseContribution*rE,ryW); reflectedLight.directDiffuse*=1.-ryW*rayD;
          ${ray === 1 ? 'reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,rS*(material.specularColorBlended*material.dfg.x+material.specularF90*material.dfg.y),ryW); reflectedLight.directSpecular*=1.-ryW*rayD;' : ''} }
      #endif` : '')).replace('#include <lights_fragment_begin>', 'float ryW=0.; // so weit gilt hier das verfolgte Licht\n' + THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
      #if UNROLLED_LOOP_INDEX == 0
        if(sunOn>.5) directLight.color*=pane(vW);
      #endif`).replaceAll('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', `RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #ifdef LEAF
        reflectedLight.directDiffuse+=directLight.color*max(dot(-geometryNormal,directLight.direction),0.)*(material.diffuseColor+.02)*vec3(.22,.28,.06);
      #endif`)); };
  /** Gescannte Möbel: Farbe als Wurzel, Neigung und Rauheit in einem Bild, Schatten in den Ecken je Punkt. Das Umgebungslicht folgt der Lichtkarte: Am Fenster ist es heller als hinten. */
  const scanned = (s, u) => { Object.assign(s.uniforms, u, { R0: U.R0, R1: U.R1, hp: U.hp, lm: U.lm, mid: U.mid });
    s.vertexShader = 'attribute vec4 wear; varying vec3 vWe,vLi,vOb,vOn; uniform float uvS; uniform vec3 mid;\n' + LIB + '\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vWe=wear.xyz; vOb=position; vOn=normal;
      #ifdef USE_MAP
        vMapUv*=uvS;
      #endif
      #ifdef USE_NORMALMAP
        vNormalMapUv*=uvS;
      #endif`).replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
      { const vec3 lum=vec3(.2126,.7152,.0722); vLi=vec3(clamp(dot(lmAt(vec3(clamp(vW.x,R0.x+.05,R1.x-.05),0.,vW.z),0),lum)/max(dot(lmAt(mid,0),lum),.01),.45,2.2)); }`);
    s.fragmentShader = 'varying vec3 vWe,vLi,vOb,vOn; uniform vec3 wv; uniform float fuzz,uvS,calm; uniform sampler2D finT;\n' + s.fragmentShader.replace('#include <map_fragment>', `
      #ifdef CUBE
        vec3 an3=abs(vOn); vec2 cu=(an3.y>max(an3.x,an3.z)?vOb.xz:an3.x>an3.z?vOb.zy:vOb.xy)*uvS;
        #define TU cu
        #define TN cu
      #else
        #define TU vMapUv
        #define TN vNormalMapUv
      #endif
      #ifdef USE_MAP
        { vec3 t=texture2D(map,TU).rgb; t*=t; if(calm>0.){ vec3 q=textureLod(map,TU,8.).rgb; t=mix(t,q*q,calm); } diffuseColor.rgb*=t; }
      #endif`).replace('#include <roughnessmap_fragment>', `float roughnessFactor=roughness*vWe.y, cavity=1.; vec3 slope=vec3(.5,.5,1.);
      #ifdef USE_NORMALMAP
        slope=texture2D(normalMap,TN).xyz;
        #ifdef PILE
          cavity=.40+1.10*slope.z;
        #else
          roughnessFactor*=slope.z;
        #endif
      #endif`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*vWe.z;').replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP_TANGENTSPACE
        { vec2 sl=slope.xy*2.-1.;
        #ifdef PILE
          sl*=abs(sl);
        #endif
        sl*=normalScale;
        #ifdef CUBE
          mat3 tq=getTangentFrame(-vViewPosition,normal,cu);
        #else
          mat3 tq=tbn;
        #endif
        normal=normalize(tq*vec3(sl,sqrt(max(1.-dot(sl,sl),.04))));
        #ifdef WEAVE
          { vec3 an=abs(vOn); vec2 fu=(an.y>.6?vOb.xz:an.x>an.z?vOb.zy:vOb.xy)/wv.x; vec3 fd=texture2D(finT,fu).xyz; mat3 tf=getTangentFrame(-vViewPosition,normal,fu); normal=normalize(normal+(tf[0]*(fd.x*2.-1.)+tf[1]*(fd.y*2.-1.))*wv.z); diffuseColor.rgb*=1.+(fd.z-.5)*wv.y*2.; }
        #endif
        }
      #endif`).replace('#include <aomap_fragment>', `{ float a=clamp(vWe.x*cavity,0.,1.), nv=1.-clamp(dot(geometryNormal,geometryViewDir),0.,1.); vec3 b=clamp(material.diffuseColor,0.,1.), ma=max(vec3(a),((a*(2.0404*b-.3324)+(.6417-4.7951*b))*a+(2.7552*b+.6903))*a);
        reflectedLight.indirectDiffuse*=ma*mix(vLi,vec3(1.),ryW)*(1.+fuzz*nv*nv*nv); reflectedLight.indirectSpecular*=mix(a,1.,.2)*vLi; reflectedLight.directDiffuse*=mix(1.,a,.35)*(1.+fuzz*nv*nv); }`); };
  /** glow: Leuchtstärke bei Nacht, q: gescanntes Stück { uvS, weave, pile, fuzz } */
  const std = (o, glow, q) => { const m = new THREE.MeshStandardMaterial(o), gone = m.userData.gone = { value: 0 }, u = q && { uvS: { value: q.uvS || 1 }, wv: { value: new V3(...(q.weave || [1, 0, 0])) }, fuzz: { value: q.fuzz || 0 }, calm: { value: q.calm || 0 }, finT: { value: fine[2] } }; if (q?.pile) m.defines.PILE = 1; if (q?.cube) m.defines.CUBE = 1; if (q?.weave) m.defines.WEAVE = 1; if (bare) m.defines.PLAIN = 1;
    m.onBeforeCompile = s => { sunny(s, 2); if (q) scanned(s, u); s.uniforms.gone = gone; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float gone;\nvoid main() {\n if(gone>.004&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<gone)discard;'); if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=mix(vec3(.62,.40,.20),vec3(1.),pow(abs(dot(normalize(vNormal),normalize(vViewPosition))),.6));'); }; m.customProgramCacheKey = () => (glow ? 'rg' : 'r') + (q ? 's' : ''); if (glow) glows.push([m, glow]); return m; };
  const skinned = d => { const map = d.map ? stock.tex(d.map) : null, nrm = d.nrm ? stock.tex(d.nrm) : null, m = std({ color: d.c || '#fff', map, normalMap: nrm, vertexColors: true, roughness: d.rough ?? 1, metalness: 1, side: d.leaf ? THREE.DoubleSide : THREE.FrontSide }, 0, { weave: nrm && d.weave, pile: nrm && d.pile, uvS: d.pile ? 1 / d.pile : 1, fuzz: d.fuzz, cube: d.cube, calm: d.calm }); if (d.leaf) m.defines.LEAF = 1; if (d.bump) m.normalScale.setScalar(d.bump); return m; };
  /** Schlichtes Pflanzgefäß, wie auf der Töpferscheibe gedreht. d: { p: Umriss außen [r, y]…, t: Wandstärke, tile: Kachel des Fotoscans in m, legs: Gestell }, dazu alles für das Material */
  const own = q => { q.userData.own = true; return q; };
  const vessel = d => { const o = new THREE.Group(), n = d.p.length, [rt0, H] = d.p[n - 1], t = d.t || .014, at = d.p.map(q => new V2(...q)), pts = n > 3 ? new THREE.SplineCurve(at).getPoints(28) : at.flatMap((q, i) => { const e = at[i + 1]; if (!e || q.distanceTo(e) < .05) return [q]; const v = e.clone().sub(q).setLength(.012); return [q, q.clone().add(v), e.clone().sub(v)]; }), rim = [new V2(rt0 - t * .15, H + t * .32), new V2(rt0 - t * .5, H + t * .45), new V2(rt0 - t * .85, H + t * .32), new V2(rt0 - t, H - .002), new V2(rt0 - t, H - .055)], g = own(new THREE.LatheGeometry([new V2(0, d.p[0][1]), ...pts, ...rim], 72)), p = g.attributes.position, uv = g.attributes.uv, N = p.count, w = new Uint8Array(N * 4), k = new Float32Array(N * 3).fill(1), [tw, th] = d.tile || [1, 1], low = (d.p[0][1] || 0) + (d.legs ? d.legs.y : 0);
    for (let i = 0; i < N; i++) { const y = p.getY(i), r = Math.hypot(p.getX(i), p.getZ(i)), inn = i % (pts.length + 1 + rim.length) > pts.length + 3; uv.setXY(i, uv.getX(i) * 6.283 * .19 / tw, (y + r * .5) / th); w.set([255 * (inn ? .5 : Math.min(1, .46 + (y + low) * 3.2)), 255, 0, 255], i * 4); }
    g.setAttribute('wear', new THREE.BufferAttribute(w, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); const a = put3(o, g, skinned({ ...d, pile: d.nrm ? 1 : 0 })), y0 = d.legs ? d.legs.y : 0; a.position.y = y0; o.userData.own = 1;
    { const e = new THREE.RingGeometry(.001, rt0 - t, 44, 12).rotateX(-PI / 2), q = e.attributes.position, m = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const h = Math.sin(q.getX(i) * 311 + q.getZ(i) * 173) * Math.sin(q.getX(i) * 97 - q.getZ(i) * 251), r = Math.hypot(q.getX(i), q.getZ(i)) / rt0; q.setY(i, h * .006 - r * r * .008); m.fill((.7 + .5 * h) * (1.08 - .5 * r), i * 3, i * 3 + 3); } e.setAttribute('color', new THREE.BufferAttribute(m, 3)); e.computeVertexNormals(); put3(o, e, std({ color: '#3a2c21', roughness: 1, vertexColors: true }), 0, y0 + H - .030, 0, false); }
    if (d.legs) { const { c, r, h, y } = d.legs, m = std({ color: c, roughness: .5 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .6; put3(o, new RoundedBoxGeometry(.020, h, .026, 2, .005).translate(0, h / 2, 0), m, Math.cos(a) * r, 0, Math.sin(a) * r).rotation.y = -a; } for (const a of [.6, .6 + PI / 2]) put3(o, new THREE.BoxGeometry(r * 2, .020, .018), m, 0, y - .011, 0).rotation.y = -a; }
    return { o, soil: y0 + H - .030, r: Math.max(...d.p.map(q => q[0])) }; };
  /** Stück aus dem Vorrat aufstellen */
  const item = (d, p) => { const q = d?.mesh && stock.mesh(d.mesh); if (!q) return null; const o = new THREE.Group(), a = new THREE.Group(), k = d.scale || 1; a.rotation.y = d.turn || 0; a.scale.setScalar(k); o.add(a); for (const n in q.parts) { const e = new THREE.Mesh(q.parts[n], skinned(d.parts[n] || {})); e.castShadow = e.receiveShadow = true; a.add(e); } Object.assign(o.userData, { con: q.con, r: q.con ? q.con.r * k : .2, turn: d.turn || 0, top: (q.lo[1] + q.size[1]) * k }); p?.add(o); return o; };
  const put3 = (p, geom, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; }, lathe = (p, n = 56) => new THREE.LatheGeometry(p.map(q => new V2(...q)), n), rod = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 20).translate(0, h / 2, 0);
  let bare = false, glows = [], lampO = [], art = null, rug = null, plant = null, chair = null, table = null, deco = [], mould = null;
  /** Leuchten. Der Ursprung ist die Lichtquelle, cord reicht zur Decke, foot steht am Boden. */
  const DOME = [[.210, -.062], [.2085, -.050], [.200, -.012], [.184, .026], [.160, .062], [.128, .092], [.092, .114], [.056, .128], [.026, .135], [.022, .168], [0, .170]], DOMEIN = [[.2075, -.061], [.198, -.016], [.181, .022], [.157, .057], [.125, .087], [.090, .108], [0, .122]];
  const LAMP = {
    paper(l) { const o = new THREE.Group(), r = l.r, ribs = 15, pts = []; for (let i = 0; i <= ribs * 6; i++) { const t = i / (ribs * 6), a = (.06 + .88 * t) * PI, k = 1 + .012 * Math.abs(Math.sin(t * ribs * PI)); pts.push([Math.sin(a) * r * k, -Math.cos(a) * r * .94]); } put3(o, lathe(pts, 72), std({ color: '#f4ecdd', roughness: .9, emissive: l.c, side: THREE.DoubleSide }, 7)); if (l.stand) { for (let i = 0; i < 3; i++) { const g = put3(o, rod(.007, .22), std({ color: '#2a211a', roughness: .6 }), Math.cos(i * 2.1) * .09, -r - .10, Math.sin(i * 2.1) * .09); g.rotation.set(Math.sin(i * 2.1) * -.12, 0, Math.cos(i * 2.1) * .12); } o.userData.floor = r + .10; } else o.userData.cord = r * .93; return o; },
    globe(l) { const o = new THREE.Group(); put3(o, new THREE.SphereGeometry(l.r, 48, 32), std({ color: '#fbf8f2', roughness: .16, emissive: '#fff2dd' }, 9)); put3(o, lathe([[.02, -.01], [.045, 0], [.045, .045], [0, .05]]), std({ color: '#d5d7da', metalness: 1, roughness: .2 }), 0, l.r - .02, 0); o.userData.cord = l.r + .02; o.userData.rod = 1; return o; },
    globe2(l) { const o = new THREE.Group(), ch = std({ color: '#d5d7da', metalness: 1, roughness: .2 }); put3(o, new THREE.SphereGeometry(l.r, 48, 32), std({ color: '#fbf8f2', roughness: .16, emissive: '#fff2dd' }, 9)); put3(o, lathe([[.05, 0], [.05, .02], [.016, .03], [.0, .03]]), ch, 0, -l.r - .012, 0); o.userData.stem = [ch, .011, .15, l.r]; return o; },
    floor(l) { const o = new THREE.Group(), wood = std({ color: '#b98d5c', roughness: .55 }); put3(o, lathe([[.15, -.13], [.195, -.13], [.150, .13], [.148, .13], [.192, -.129]]), std({ color: '#f1e6d2', roughness: .95, emissive: l.c, side: THREE.DoubleSide }, 3.4)); put3(o, new THREE.SphereGeometry(.035, 20, 14), std({ color: '#fff', emissive: l.c }, 6), 0, -.02, 0, false); o.userData.stem = [wood, .012, .13, .13]; return o; },
    dome(l, c = '#c8862a', metal = .1, k = 1.15) { const o = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(k); o.add(g); const a = put3(g, lathe(DOME, 64), std({ color: c, roughness: .34, metalness: metal })), inn = lathe(DOMEIN, 64); { const p = inn.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .061) / .183; q.set([1, .74 + .10 * t, .44 + .20 * t].map(v => v * (.42 + 1.05 * t * t)), i * 3); } inn.setAttribute('color', new THREE.BufferAttribute(q, 3)); } const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); glows.push([m, 1.15, .10]); put3(g, inn, m, 0, 0, 0, false); put3(g, new THREE.SphereGeometry(.05, 28, 18), std({ color: '#fff', emissive: l.c }, 5), 0, 0, 0, false); a.renderOrder = 1; o.userData.cord = .168 * k; return o; },
    mush(l) { const o = LAMP.dome(l, '#7a2f1c', .05, .95); delete o.userData.cord; o.userData.stem = [std({ color: '#5a3620', roughness: .5 }), .013, .14, -.10]; return o; },
    brass(l) { const o = LAMP.dome(l, '#c39a52', 1, 1.05); return o; },
    bar(l) { const o = new THREE.Group(), bk = std({ color: '#17181a', roughness: .5, metalness: .4 }); put3(o, new THREE.BoxGeometry(1.25, .045, .035), bk, 0, .03, 0); put3(o, new THREE.BoxGeometry(1.21, .012, .024), std({ color: '#fff', emissive: l.c }, 6), 0, .003, 0, false); for (const x of [-.56, .56]) { const k = put3(o, rod(.0018, 1), bk, x, .05, 0, false); k.userData.up = 1; } o.userData.wires = 1; return o; },
    slit(l) { const o = new THREE.Group(); put3(o, new THREE.BoxGeometry(.014, 1.9, .014), std({ color: '#fff', emissive: l.c }, 5), 0, 0, 0, false); return o; },
    sconce(l) { const o = new THREE.Group(), br = std({ color: '#c39a52', metalness: 1, roughness: .28, side: THREE.DoubleSide }); put3(o, new THREE.CylinderGeometry(.052, .052, .26, 36, 1, true), br); put3(o, new THREE.SphereGeometry(.036, 24, 16), std({ color: '#fff', emissive: l.c }, 6), 0, 0, 0, false); put3(o, new THREE.BoxGeometry(.05, .16, .12), br, 0, 0, -.10); return o; },
  };
  /** Einrichtung aufstellen, ein Stück je Schritt */
  function* furnish() {
    clear(props); glows = []; lampO = []; const F = S.set || {};
    bare = true; S.lamps.forEach(l => { const o = LAMP[l.t](l), u = o.userData; if (u.cord !== undefined) { const c = put3(o, rod(u.rod ? .006 : .0024, 1), std(u.rod ? { color: '#d5d7da', metalness: 1, roughness: .22 } : { color: '#1c1a18', roughness: .7 }), 0, u.cord, 0, false); c.userData.up = 1; put3(o, lathe([[0, -.022], [.05, -.02], [.05, 0], [0, 0]]), std({ color: u.rod ? '#d5d7da' : '#efece6', metalness: u.rod ? 1 : 0, roughness: .3 }), 0, 0, 0, false).userData.top = 1; } if (u.stem) { const [m, r, base] = u.stem; put3(o, rod(r, 1), m).userData.down = 1; put3(o, lathe([[0, 0], [base, 0], [base, .010], [base * .985, .014], [base * .95, .0165], [0, .020]], 72), m).userData.base = 1; } if (u.cord !== undefined || u.wires) o.traverse(c => { c.castShadow = false; }); props.add(o); lampO.push(o); }); bare = false; yield; // Leuchten strahlen selbst, sie brauchen kein verfolgtes Licht
    { art = new THREE.Group(); const fw = .70, fh = .90, fm = shell({ face: 1 }), pm = shell({ face: 1, pic: 1 }), t = picture(S.id); fm.userData.own.tone.value.set(F.frame || '#1a1a1c'); fm.userData.own.gloss.value.set(...(F.frameGloss || [.12, 30, 0])); const e = F.edge || .022, bx = (x, y, w, h) => { const o = mk(new THREE.BoxGeometry(w, h, .032), fm, art); o.position.set(x, y, .016); o.castShadow = true; }; bx(0, fh / 2 - e / 2, fw, e); bx(0, -fh / 2 + e / 2, fw, e); bx(-fw / 2 + e / 2, 0, e, fh - e * 2); bx(fw / 2 - e / 2, 0, e, fh - e * 2); pm.userData.own.mapT.value = t; pm.userData.own.tone.value.setScalar(.80); /* Drucke bleiben auch in der Sonne lesbar */ const c = mk(new THREE.PlaneGeometry(fw - e * 2, fh - e * 2), pm, art); c.position.z = .012; props.add(art); } yield;
    if (F.rug) { const m = shell({ face: 0, tile: 1, spot: 1, rug: 1 }), o = m.userData.own, th = F.rug.high || .014; put(m, F.rug); rugC.value.copy(avg(F.rug)); o.cave.value = F.rug.cave ?? .35; o.band.value = F.rug.band || 0; rug = mk(new RoundedBoxGeometry(1, th, 1, 3, th * .45).translate(0, th / 2 - .001, 0), m, props); rug.receiveShadow = true; } else rug = null; yield;
    mould = null; if (S.mould) { mould = new THREE.Group(); const m = shell({ face: 1 }); m.userData.own.tone.value.set(S.mould); const s = new THREE.Shape([[0, 0], [.034, 0], [.034, .006], [.026, .012], [.020, .010], [.012, .020], [.004, .018], [0, .010]].map(q => new V2(...q))), all = [], bar = (l, x, y, turn) => { all.push(new THREE.ExtrudeGeometry(s, { depth: l, bevelEnabled: false }).translate(0, 0, -l / 2).applyMatrix4(new THREE.Matrix4().makeBasis(new V3(0, 1, 0), new V3(0, 0, 1), new V3(1, 0, 0))).rotateZ(turn).translate(x, y, 0)); }; for (let i = -5; i <= 5; i++) { const w = 1.0, h = 1.94, x = i * 1.22, y = 1.36; bar(w, x, y - h / 2, 0); bar(w, x, y + h / 2, PI); bar(h, x - w / 2, y, -PI / 2); bar(h, x + w / 2, y, PI / 2); } mk(mergeGeometries(all), m, mould).castShadow = true; all.forEach(q => q.dispose()); props.add(mould); } yield;
    table = F.table ? item(F.table) || stand(F.table) : null; if (table) { (F.table.on || []).forEach((d, i) => { const o = item(d, table); if (o) o.position.set(i ? .1 : 0, table.userData.top, 0); }); props.add(table); } yield;
    deco = (stock.mesh('buecher') && F.deco || []).map((l, i) => { const o = new THREE.Group(); l.forEach((d, j) => { const e = item(d, o); if (!e) return; e.position.y = d.up || 0; if (!j) { o.add(blot(imprint(4 + i, e.userData.con), e.userData.r, e.userData.turn)); } }); o.userData.gone = 1; o.visible = false; props.add(o); return o; }); where = null; yield;
    imprint(0, null); plant = item(F.plant); if (plant) { const { box: bc, legs, pot: tub } = F.plant, pl = plant.children[0]; if (tub) { const v = vessel(tub); pl.position.set(-.048, v.soil - .066, -.042); plant.add(v.o); plant.userData.con = null; plant.userData.r = v.r * 2.1; } if (bc) { put3(plant, new RoundedBoxGeometry(.40, .40, .40, 3, .006).translate(0, .20, 0), std({ color: bc, roughness: .34 })); pl.position.y = .40; plant.userData.con = null; plant.userData.r = .42; } if (legs) { const w = std({ color: legs, roughness: .5 }); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .78, l = put3(plant, rod(.010, .34, .015), w, Math.cos(a) * .185, 0, Math.sin(a) * .185); l.rotation.set(Math.sin(a) * -.10, 0, Math.cos(a) * .10); } for (const a of [.78, .78 + PI / 2]) { const l = put3(plant, new THREE.BoxGeometry(.36, .022, .022), w, 0, .20, 0); l.rotation.y = -a; } pl.position.y = .212; plant.userData.con = null; plant.userData.r = .34; } props.add(plant); }
    if (!plant) { const [kind, tub, c] = F.old.plant, { h, r } = POT[tub], a = grow(kind), lm = std({ color: F.old.leaf, map: veins(kind), vertexColors: true, roughness: { rubber: .24, ficus: .42, snake: .40, strel: .44, olive: .62 }[kind], side: THREE.DoubleSide }); lm.defines.LEAF = 1; plant = new THREE.Group(); put3(plant, a.leaf, lm, 0, h - .04); put3(plant, a.wood, std({ color: kind === 'strel' ? '#6f8a4d' : kind === 'olive' ? '#8b7f6d' : '#6e5a42', roughness: .85 }), 0, h - .04);
      const pm = std({ color: c, roughness: tub === 'cube' ? .9 : .62, side: THREE.DoubleSide }); put3(plant, pot(tub), pm); const soil = put3(plant, tub === 'cube' ? new THREE.PlaneGeometry(r * 1.86, r * 1.86, 10, 10).rotateX(-PI / 2) : new THREE.CircleGeometry(r - .015, 40).rotateX(-PI / 2), std({ color: '#2b2019', roughness: 1 }), 0, h - .035); soil.castShadow = false; if (tub === 'legs') for (let i = 0; i < 4; i++) { const x = Math.cos(i * PI / 2 + .78) * r * .66, z = Math.sin(i * PI / 2 + .78) * r * .66, l = put3(plant, rod(.009, .19, .014), std({ color: '#8a5a34', roughness: .55 }), x * 1.25, 0, z * 1.25); l.rotation.set(-z * 1.4, 0, x * 1.4); } props.add(plant); }
    yield; chair = item(F.chair) || seat(F.old.chair); props.add(chair); [chair, table, plant].forEach((o, i) => { if (o) { o.userData.cell = o.userData.con ? imprint(1 + i, o.userData.con) : 0; o.userData.r ||= .46; } });
  }
  /** Eigene Beistelltische: Chromrohr mit schwarzer Platte oder eine Trommel aus Putz */
  function stand(d) { const o = new THREE.Group(); if (d.tube) { const ch = std({ color: d.tube, metalness: 1, roughness: .14 }); put3(o, lathe([[0, -.010], [.222, -.010], [.230, -.004], [.230, .004], [.222, .010], [0, .010]], 72), std({ color: d.top, roughness: .22 }), 0, .53, 0); for (const y of [.010, .508]) put3(o, new THREE.TorusGeometry(.200, .010, 14, 72).rotateX(PI / 2), ch, 0, y, 0); for (let i = 0; i < 3; i++) put3(o, rod(.010, .50), ch, Math.cos(i * 2.094 + .5) * .2, .01, Math.sin(i * 2.094 + .5) * .2); o.userData.top = .541; } else { put3(o, lathe([[.202, 0], [.208, .010], [.208, .389], [.204, .397], [.196, .40], [0, .40]], 72), std({ color: d.drum || '#cfc3b2', roughness: .94 })); o.userData.top = .40; } o.userData.r = .40; return o; }
  /** Schattenfleck unter Deko, die auf dem Möbel steht */
  const blot = (cell, r, turn) => { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, uniforms: { conT: { value: conT }, at: { value: new V2(cell % 4, cell >> 2) }, gone: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D conT; uniform vec2 at; uniform float gone; varying vec2 vUv; void main(){ gl_FragColor=vec4(0.,0.,0.,texture2D(conT,(at+.0357+vec2(vUv.x,1.-vUv.y)*.9286)*vec2(.25,.5)).r*.85*(1.-gone)); }' }); m.userData.gone = m.uniforms.gone; const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-PI / 2), m); o.position.y = .0012; o.rotation.y = turn; o.renderOrder = 1; return o; };
  /** Lounge-Sessel als Ersatz: Holzgestell mit zwei Polstern */
  function seat({ c, wood, metal }) { const o = new THREE.Group(), f = std({ color: c, roughness: .96 }), w = std(metal ? { color: wood, metalness: 1, roughness: .24 } : { color: wood, roughness: .5 }), cu = (a, b, d, r) => { const g = new RoundedBoxGeometry(a, b, d, 6, r), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / a * 2, z = p.getZ(i) / d * 2; p.setY(i, p.getY(i) * (1 + .10 * (1 - x * x) * (1 - z * z))); } g.computeVertexNormals(); return g; };
    const s = put3(o, cu(.62, .15, .62, .06), f, 0, .37, .02); s.rotation.x = -.07; const b = put3(o, cu(.62, .15, .58, .06), f, 0, .66, -.33); b.rotation.x = PI / 2 - .30; const bar = (x0, y0, z0, x1, y1, z1, r = .014) => { const a = new V3(x0, y0, z0), d = new V3(x1, y1, z1).sub(a), m = put3(o, rod(r, d.length(), r * .8), w); m.position.copy(a); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); };
    for (const x of [-.345, .345]) { bar(x, 0, .30, x, .56, .24); bar(x, 0, -.36, x, .52, -.28); bar(x, .56, .27, x, .53, -.34, .016); bar(x, .27, .27, x, .24, -.30, .012); } bar(-.345, .27, .27, .345, .27, .27, .012); bar(-.345, .24, -.30, .345, .24, -.30, .012); return o; }

  /** Was außer dem Möbel im Zimmer steht, mit Nummer: 1 Sessel, 2 Tisch, 3 Pflanze, 4 und 5 Deko, 6 Leuchten */
  const things = () => { const l = [[chair, 1], [table, 2], [plant, 3], ...deco.map((o, i) => [o, 4 + i]), ...lampO.map(o => [o, 6])].filter(q => q[0]); l.forEach(([o, k]) => { if (o.userData.ray !== k) o.traverse(c => { c.userData.ray = k; }); }); return l; };
  let box = [0, 0, 0, 1, 1]; const X3 = new THREE.Color(), MB = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), far = 14;
  const span = b => Math.max(b[4], b[3] - b[0], (b[6] || 0) * 1.3);
  /** Zimmer um das Möbel herum bauen. b: Hülle, port: Handy hochkant. Auf der Fensterseite ist Platz für Leuchte und Sessel, auf der anderen rückt die Wand näher. */
  function layout(b, port, dt, k = 1) {
    const wl = b[8] || 0, wr = b[9] || 0, flip = wl > 0 && !wr, near = port ? .60 : 1.15, wide = port ? 1.55 : 2.05, w = b[3] - b[0], cx = (b[0] + b[3]) / 2, wing = b[6] || 0, a0 = U.R0.value, a1 = U.R1.value, f = first ? 1e3 : 3.2 * k, W = S.win; T.flip = flip; T.port = port;
    const to = [b[0] - (wl ? .11 : flip ? near : wide), b[3] + (wr ? .11 : flip || b[12] ? wide : near), Math.max(2.72, b[4] + .46), Math.max(port ? 5.6 : 5.2, wing + 3.6)], was = [a0.x, a1.x, a1.y, a1.z]; a0.x = damp(a0.x, to[0], f, dt); a1.x = damp(a1.x, to[1], f, dt); a1.y = damp(a1.y, to[2], f, dt); a1.z = damp(a1.z, to[3], f, dt); a0.z = ZW; box = b;
    if (Math.abs(was[0] - a0.x) + Math.abs(was[1] - a1.x) + Math.abs(was[2] - a1.y) + Math.abs(was[3] - a1.z) > .0015) stir(6);
    const x0 = a0.x, x1 = a1.x, H = a1.y, c = (x0 + x1) / 2, B = x1 - x0; const put = (o, x, y, z, a, h, d) => { o.position.set(x, y, z); o.scale.set(a, h, d); };
    const L = Math.max(16, B * 2), zl = ZW + L / 2, BX = B + 18; put(face[0], c, 0, zl, BX, 1, L); put(face[1], c, H / 2, ZW, BX, H, 1); put(face[2], x0, H / 2, zl, 1, H, L); put(face[3], x1, H / 2, zl, 1, H, L); put(face[4], c, H, zl, BX, 1, L);
    skirts.forEach((o, i) => { put(o, i === 0 ? c : i === 1 ? x0 : x1, 0, i ? zl : ZW, 1, S.skirt.h, i ? L : BX); o.rotation.y = [-PI / 2, 0, PI][i]; });
    // Fenster: links, bei Eckmöbeln links auf der rechten Seite, oder als Lichtschlitz in der Decke
    const zc = Math.max(1.55 + W.w / 2 - .55, wing + .45 + W.w / 2); if (W.top) { U.wO.value.set(x1, H, .30); U.wU.value.set(-B, 0, 0); U.wV.value.set(0, 0, W.h); U.wN.value.set(0, -1, 0); X.set(-1, 0, 0); Y.set(0, 0, 1); Z.set(0, 1, 0); } else { const s = flip ? -1 : 1, h = W.h; U.wO.value.set(flip ? x1 : x0, W.y, zc - s * W.w / 2); U.wU.value.set(0, 0, s * W.w); U.wV.value.set(0, h, 0); U.wN.value.set(s, 0, 0); X.set(0, 0, s); Y.set(0, 1, 0); Z.set(-s, 0, 0); }
    G.area.value = U.wU.value.length() * U.wV.value.length(); win.quaternion.setFromRotationMatrix(MB.makeBasis(X, Y, Z)); win.position.copy(U.wO.value); win.scale.x = W.top ? B : 1; const wf = W.top ? 4 : flip ? 3 : 2; if (win.userData.f !== wf) { win.userData.f = wf; win.traverse(o => { if (o.material?.userData.own) o.material.userData.own.face.value = wf; }); }
    // Sonne steht so tief, dass ihr Licht neben und auf das Möbel fällt
    const q = flip ? -1 : 1, aim = X.set(W.top ? cx + q * .12 : cx + q * (w * .22 + .30), W.top ? .42 : .50, W.top ? .19 : -.05), at = Y.set(0, 0, 0).copy(U.wO.value).addScaledVector(U.wU.value, .5).addScaledVector(U.wV.value, .52); if (W.top) at.x = cx - q * .85; U.sunP.value.copy(at.sub(aim).normalize()).multiplyScalar(far).add(aim);
    // Vor einem hohen Regal hängt keine Leuchte: dann rückt sie zur Seite, über die Leseecke
    { const h = T.hang || 0; T.hang = damp(h, b[4] > 1.66 ? 1 : 0, f, dt); if (Math.abs(T.hang - h) > .0015) stir(6); } const aside = l => (flip ? b[3] : b[0]) - q * (1.05 + (l.l?.[0] || 0));
    S.lamps.forEach((l, i) => { const p = G.lpP.value[i]; const x = l.out ? (flip ? b[3] + l.out : b[0] - l.out) : l.from === 'c' ? (cx + q * l.x) * (1 - T.hang) + aside(l) * T.hang : l.from === 'far' ? (flip ? x1 - l.x : x0 + l.x) : flip ? x0 + l.x : x1 - l.x; const lift = l.from === 'c' && !l.out ? H - 2.72 : 0; p.set(x, l.y + lift, l.z + (l.from === 'c' && !l.out ? Math.max(0, wing - .4) : 0), l.r); G.lpL.value[i].set(...(l.l || [0, 0, 0])); });
    U.mid.value.set(cx, 0, .42); furnishAt(b, port, dt, f); first = false; return { cx, w, q, wing };
  }
  /** Einrichtung rückt weich mit, wenn das Möbel wächst */
  function furnishAt(b, port, dt, f) {
    const x0 = U.R0.value.x, x1 = U.R1.value.x, H = U.R1.value.y, q = T.flip ? -1 : 1, w = b[3] - b[0], cx = (b[0] + b[3]) / 2, wing = b[6] || 0, F = S.set || {}, go = (o, x, y, z) => { const p = o.position; p.set(damp(p.x, x, f, dt), damp(p.y, y, f, dt), damp(p.z, z, f, dt)); }, far = d => T.flip ? x1 - d : x0 + d, nearX = T.flip ? x0 : x1; U.cP.value.forEach(v => v.set(0, 0, 0, 0)); let k = 0; const spot = (x, z, r, turn = 0, a = 1, cell = 0) => { if (k < 6 && a > .01) { U.cP.value[k].set(x, z, turn, a); U.cK.value[k++].set(.5 / r, cell % 4, cell >> 2); } }, foot = o => spot(o.position.x, o.position.z, o.userData.r * o.scale.x, o.rotation.y + (o.userData.turn || 0), 1 - (o.userData.gone || 0), o.userData.cell);
    lampO.forEach((o, i) => { const p = G.lpP.value[i], u = o.userData; o.position.set(p.x, p.y, p.z); if (S.lamps[i].t === 'sconce') o.position.z = -.17; if (S.lamps[i].t === 'slit') o.position.set(T.flip ? x0 + .012 : x1 - .012, 1.1, ZW + .012); for (const c of o.children) { const v = c.userData; if (v.up) { const y = u.cord ?? .05; c.position.y = y; c.scale.y = Math.max(.01, H - p.y - y); } if (v.top) c.position.y = H - p.y; if (v.down) { c.position.y = -p.y; c.scale.y = p.y - (u.stem[3] || 0); } if (v.base) c.position.y = -p.y; } if (u.stem) spot(p.x, p.z, u.stem[2] * 1.7, 0, .7); else if (u.floor) { o.position.y = u.floor; p.y = u.floor; spot(p.x, p.z, .34, 0, .8); } });
    const hi = b[4] > 1.32 || wing && w < 1.9; art.visible = !hi; art.scale.setScalar(port ? .56 : .84); go(art, cx - q * (port ? Math.round(w / .76) % 2 ? .38 : 0 : w * .16), b[4] + (port ? .37 : Math.max(.50, 1.44 - b[4])), ZW + .001);
    if (rug) { const W = Math.min(x1 - x0 - .5, Math.max(1.8, w + .95)), z0 = wing ? wing + .5 : .55; const D = port ? 1.5 : 1.7; rug.scale.set(W, 1, D); go(rug, wing ? cx + q * .3 : cx - q * .12, 0, z0 + .85); U.rugB.value.set(rug.position.x, rug.position.z, W / 2, D / 2); } else U.rugB.value.set(0, 0, 0, 0); if (mould) go(mould, art.position.x, 0, ZW);
    { const gap = Math.abs(nearX - (T.flip ? b[0] : b[3])); const open = Math.abs(far(0) - (T.flip ? b[3] : b[0])) > .5; plant.visible = gap > .5 || open; const s = port ? .82 : 1.02; plant.scale.setScalar(s); if (gap < .5) go(plant, far(port ? .30 : .36), 0, port ? .0 : .06); else go(plant, nearX - q * Math.min(.36, gap * .5), 0, port ? .0 : .06); if (plant.visible) foot(plant); }
    if (chair) { const on = (!port || w < .9) && x1 - x0 > 3.3; chair.visible = on; const [cd, cz, ct] = F.seat || [.90, .58, .61]; chair.rotation.y = q * ct; go(chair, far(port ? .5 : cd), 0, wing + cz); if (on) foot(chair); if (table) { table.visible = on; table.rotation.y = q * .5; go(table, far(.40), 0, wing + cz + .60); if (on) foot(table); } }
    deckAt(b);
  }
  let where = null, still = false;
  /** Deko auf dem Möbel: an den Enden der Hauptreihe, nur auf breiten Fächern, nie dort, wo ein Punkt zum Anbauen sitzt */
  function deckAt(b) { if (!deco.length || !cols) return; if (where !== cols) { where = cols; const main = cols.filter(c => c[3] - c[2] < .4 && c[1] - c[0] > .6).sort((a, c) => a[0] - c[0]), l = main[0], r = main[main.length - 1], top = Math.max(...cols.map(c => c[4])); deco.forEach((o, i) => { const c = T.flip === !i ? r : l, ok = c && c[4] < 1.32 && (b[4] < top + .06); o.userData.on = !!ok; o.scale.setScalar(T.port ? .78 : 1); if (ok) o.position.set(c === l && (l !== r || (T.flip ? i : !i)) ? c[0] + .15 : c[1] - .17, c[4], (c[2] + c[3]) / 2 - .01); }); } }
  /** Möbel in Ruhe? Beim Anbauen und Zerlegen räumt die Deko das Feld. */
  const rest = v => { still = v; };
  /** Licht für das Möbel selbst: dieselbe Sonne, dieselben Leuchten */
  function lamps(b, on, time) {
    const w = (b[3] - b[0]) / 2, cx = (b[0] + b[3]) / 2, r = span(b); U.sunOn.value = on ? 1 : 0; U.wind.value.set(Math.sin(time * .41) * .010 + Math.sin(time * .97) * .004, Math.sin(time * .33 + 1) * .007);
    if (day !== on) { day = on; const t = stock.tex('ausblick-' + (on ? S.view : 'stadt')), u = view.uniforms; u.map.value = t || garden(on); u.raw.value = t ? 0 : 1; dark(); dirty = true; }
    const [s0, s1, si] = S.sky, [n0, n1, ni] = S.night; G.skyC.value.set(on ? s0 : n0).multiplyScalar(on ? si : ni); G.gndC.value.set(on ? s1 : n1).multiplyScalar(on ? si * .62 : ni * .5); U.sunC.value.set(S.sun[0]).multiplyScalar(on ? S.sun[1] : 0); U.skyT.value.copy(G.skyC.value).multiplyScalar(.13); view.uniforms.gain.value = on ? S.seen ?? 1.45 : .5; view.uniforms.haze.value = on ? .10 : 0; { const c = U.skyT.value, l = (c.r + c.g + c.b) / 3; c.setRGB(l * 1.02, l, l * .95); } view.uniforms.bright.value = on ? si * .5 : .55;
    S.lamps.forEach((l, i) => { G.lpC.value[i].set(l.c).lerp(WHITE, .34).multiplyScalar(on ? 0 : l.i); G.lpS.value[i].set(...(l.s || [1, 1, 1, .5])); }); for (let i = S.lamps.length; i < 3; i++) G.lpC.value[i].setRGB(0, 0, 0);
    const p = on ? U.sunP.value : G.lpP.value[0], d = key.target.position.set(cx, b[4] * .45, (b[6] || 0) / 2 + .1).distanceTo(X.set(p.x, p.y, p.z)); key.position.copy(X); key.target.updateMatrixWorld(); key.angle = Math.min(1.2, Math.atan((on ? r * .62 + 1.55 : r * .75 + .8) / d)); key.penumbra = on ? .05 : .5; key.decay = on ? 0 : 2; key.color.copy(on ? U.sunC.value : G.lpC.value[0]); { const c = key.color, m = Math.max(c.r, c.g, c.b, 1e-4); c.multiplyScalar(1 / m); key.intensity = m * (on ? 1 : 1.0); }
    const e = key.shadow.camera, near = on ? Math.max(1, d - r - 3.2) : .25, fr = on ? d + r + 3.5 : d + r + 3; if (e.near !== near || e.far !== fr) { e.near = near; e.far = fr; e.updateProjectionMatrix(); } key.shadow.radius = on ? 3.2 : 6; key.shadow.bias = on ? -.0006 : -.0016;
    const l = S.lamps[1]; if (l && !on) { const c = G.lpC.value[1], m = Math.max(c.r, c.g, c.b); lampL.color.copy(c).multiplyScalar(1 / m); lampL.intensity = m * (l.k ?? 1); lampL.position.copy(X.copy(G.lpP.value[1])); lampL.target.position.set(cx, .4, .1); lampL.target.updateMatrixWorld(); lampL.angle = 1.5; lampL.penumbra = .6; lampL.distance = 0; lampL.decay = 2; } else lampL.intensity = 0; rim.intensity = 0;
    for (const [m, k, d = 0] of glows) { const v = on ? d : k; if (m.emissive) m.emissiveIntensity = v; else m.color.setScalar(on ? .16 : v); }
    main.value.copy(on ? U.wO.value : X.copy(G.lpP.value[0])); if (on) main.value.addScaledVector(U.wU.value, .5).addScaledVector(U.wV.value, .5);
  }
  /** Das Zimmer als Umgebung: Chrom und Lack spiegeln Fenster, Wände und Boden */
  function mirrorWorld(pm, b, force) {
    if (!force && !(dirty && full.n >= 12) && !(full.n >= LIMIT && envAt < LIMIT)) return envT?.texture; dirty = false; envAt = full.n; const hid = scene.children.filter(o => o !== g && !o.isLight && o.visible); hid.forEach(o => { o.visible = false; }); const v = g.visible, a = R.shadowMap.autoUpdate; g.visible = true; R.shadowMap.autoUpdate = false; U.real.value = 0;
    const t = pm.fromScene(scene, 0, .05, 40, { size: 256, position: X.set((b[0] + b[3]) / 2, Math.min(1.1, b[4] * .55 + .1), .42) }); U.real.value = 1; g.visible = v; R.shadowMap.autoUpdate = a; hid.forEach(o => { o.visible = true; }); envT?.dispose(); envT = t; return t.texture;
  }
  /** Steht Sessel oder Pflanze zwischen Kamera und Möbel, löst sich das Stück auf, bis der Blick wieder frei ist */
  function freeView(cam, dt) {
    const px = cam.position.x, pz = cam.position.z, fx = (box[0] + box[3]) / 2 - px, fz = .1 - pz, D = Math.hypot(fx, fz), ang = (x, z) => Math.atan2((x - px) * fz - (z - pz) * fx, (x - px) * fx + (z - pz) * fz); let lo = 9, hi = -9;
    for (const x of [box[0], box[3]]) for (const z of [-.19, Math.max(.19, box[6] || 0)]) { const a = ang(x, z); lo = Math.min(lo, a); hi = Math.max(hi, a); }
    for (const [o, r] of [[chair, .42], [plant, .30], [table, .26]]) { if (!o) continue; const x = o.position.x, z = o.position.z, d = Math.hypot(x - px, z - pz), a = ang(x, z), h = Math.asin(Math.min(1, r / Math.max(d, r))), over = Math.min(hi, a + h) - Math.max(lo, a - h), u = o.userData, was = u.gone || 0; u.gone = damp(was, d < D - .35 && over > h * (was > .5 ? .35 : .55) ? 1 : 0, 9, dt); if (u.gone < .004) u.gone = 0; if (u.gone !== was) o.traverse(c => { const m = c.material; if (m?.userData.gone) m.userData.gone.value = u.gone; }); if (u.gone > .985) o.visible = false; }
  }
  function decks(dt) { for (const o of deco) { const u = o.userData, was = u.gone; u.gone = damp(was, still && u.on && cols === where ? 0 : 1, still ? 7 : 16, dt); if (u.gone < .004) u.gone = 0; if (u.gone > .985) u.gone = 1; o.visible = u.gone < 1; if (u.gone !== was) o.traverse(c => { const m = c.material; if (m?.userData.gone) m.userData.gone.value = u.gone; }); } }
  /** Von außen gesehen verschwinden Wand und alles, was an ihr hängt */
  function peek(cam, dt = .016) { freeView(cam, dt); decks(dt); const x = cam.position.x, l = x > U.R0.value.x + .04, r = x < U.R1.value.x - .04; side[0].visible = l; side[1].visible = r; if (!S.win.top) win.visible = T.flip ? r : l; else win.visible = true; skirts[1].visible = l; skirts[2].visible = r; }
  /** Farbe hinter einer weggeklappten Wand: wie eine unscharfe Wand direkt vor der Kamera */
  const tone = (c, on) => c.copy(G.alb.value[2]).multiplyScalar(on ? .74 : .13).multiply(on ? WHITE : X3.copy(G.lpC.value[0]).lerp(WHITE, .5).multiplyScalar(1 / Math.max(G.lpC.value[0].r * .5 + .5, .5)));
  let wait = null, cols = null;
  /** Quader des Möbels für das Licht: [x0, x1, z0, z1, Höhe, [r, g, b]]. Sie gelten erst, wenn das neue Modul sitzt. */
  const tall = new Array(CASTS).fill(0); let loft = false;
  /** Zerlegt schweben die Teile einzeln: Der Kasten des Möbels hält dann kein Licht mehr auf. Ebenso mit Strahlen: Die Karte zeigt das leere Zimmer, den Schatten rechnen sie genau */
  const air = on => { if (on === loft) return; loft = on; tall.forEach((y, i) => { G.by.value[i] = on ? 0 : y; }); settle(6); };
  const solids = (list, all) => { wait = list; wait.all = all; }, land = () => { if (!wait) return; const l = wait; wait = null; cols = l.all; let same = true; G.bx.value.forEach((v, i) => { const b = l[i], y = b ? b[4] : 0; if (tall[i] !== y || b && (v.x !== b[0] || v.y !== b[1] || v.z !== b[2] || v.w !== b[3] || Math.abs(G.bc.value[i].r - b[5][0]) + Math.abs(G.bc.value[i].g - b[5][1]) + Math.abs(G.bc.value[i].b - b[5][2]) > .01)) same = false; if (b) { v.set(b[0], b[1], b[2], b[3]); G.bc.value[i].setRGB(...b[5]); } tall[i] = y; G.by.value[i] = loft ? 0 : y; }); if (!same) settle(6); };
  /** Programme im Leerlauf übersetzen, damit der erste Blick ins Zimmer nicht stockt. Gibt eine Frage zurück: Sind sie fertig? */
  /** Alle Programme des Zimmers bestellen, ein Stück nach dem anderen, höchstens ms je Bild. more: was danach noch zu bestellen ist. Gibt eine Frage zurück: Sind sie so weit? */
  const compile = (cam, target, more) => { const left = [() => make(gather, quadCam, full.cur), ...g.children.flatMap(o => o === props ? props.children : o).map(o => () => make(o, cam, target, scene)), more], sent = []; return ms => { const t = performance.now(); while (left.length && performance.now() - t < ms) sent.push(left.shift()()); return left.length ? null : sent.every(f => f()); }; };
  return { g, U, G, rays, rugC, sky: view, things, face, air, get ev() { return S?.ev?.[day ? 0 : 1] ?? 1; }, tone, light, stir, load, ready, fuller, rest, stock, dress, wear, work, compile, layout, lamps, mirrorWorld, peek, sunny, solids, land, first() { first = true; }, reset() { envT = null; brush.clear(); if (style) dress(style); }, get laid() { return !!style && !first; }, get count() { return full.n; }, get style() { return style; } };
}
/** Fußleiste mit kleiner Fase, 1 m lang */
function profile() { const s = new THREE.Shape([[0, 0], [.016, 0], [.016, .92], [.010, 1], [0, 1]].map(q => new V2(...q))); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }
/** Vorhang aus Leinen: unregelmäßige Falten, oben eng gelegt, nach unten weiter. fold: wie offen eine Stelle liegt (1 vorn, 0 tief in der Falte) */
export function curtain(w, h, seed) { const n = Math.round(w * 240), r = i => { const v = Math.sin((i + seed) * 127.1) * 43758.5453; return v - Math.floor(v); }, k = Math.max(3, Math.round(w / .104)), p = new THREE.PlaneGeometry(w, h, n, 28).translate(w / 2, h / 2, 0), a = p.attributes.position, f = new Float32Array(a.count), T = 2 * Math.PI;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i) / w, y = a.getY(i) / h, low = Math.max(0, 1 - y), t = x * k + .30 * Math.sin(x * 7.3 + seed) + .17 * low * Math.sin(x * 17 + seed * 2.1) + .10 * Math.sin(y * 2.3 + x * 5 + seed), j = Math.floor(t), g = 1 + .6 * (r(j) - .5), s = Math.sin(t * T), open = .62 + .38 * Math.sqrt(low);
    a.setZ(i, -(s * .025 * g * open + .011 * low * Math.sin(x * 9 + y * 2.2 + seed))); a.setX(i, a.getX(i) + Math.cos(t * T) * .0045 * open + low * .014 * Math.sin(x * 6 + seed)); f[i] = .5 + .5 * s * Math.min(1, g); }
  p.setAttribute('fold', new THREE.BufferAttribute(f, 1)); p.computeVertexNormals(); return p; }
/** Schattenmuster von Zweigen und Blättern, gekachelt */
function leaves() { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = x.strokeStyle = '#1a1a1a';
  const at = (X, Y, f) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { x.save(); x.translate(X + a, Y + b); f(); x.restore(); } };
  for (let i = 0; i < 9; i++) { let X = r() * N, Y = r() * N, a = r() * 6.28; for (let j = 0; j < 26; j++) { a += (r() - .5) * .5; const l = 11; at(X, Y, () => { x.rotate(a); x.fillRect(0, -1.1, l + 1, 2.2); }); X += Math.cos(a) * l; Y += Math.sin(a) * l; for (const q of [-1, 1]) if (r() < .72) { const b = a + q * (.6 + r() * .6), w = 13 + r() * 12; at(X, Y, () => { x.rotate(b); x.beginPath(); x.ellipse(w * .62, 0, w * .62, w * .25, 0, 0, 6.3); x.fill(); }); } } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
