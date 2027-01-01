// Strahlen: Licht, Schatten und Spiegelungen werden auf der Grafikkarte verfolgt, auch während gebaut und gedreht wird.
// Jedes Bauteil geht als Quader oder Zylinder in einen Suchbaum. Pro Bildpunkt laufen wenige Strahlen: einer zum Fenster oder zur Leuchte, einer in eine
// zufällige Richtung, bei Lack einer in Spiegelrichtung. Das Ergebnis sammelt sich über die Bilder und wird dort geglättet, wo es noch rauscht.
// Chrom verfolgt seine Spiegelbilder selbst, in voller Schärfe. Ohne passende Grafikkarte bleibt alles beim Licht aus scene.js und rooms.js.
import * as THREE from 'three';
import { tempo } from './tempo.js';
import { feinheit, lage } from './feinheit.js'; import { SMALL, mat } from './parts.js'; import { LM, PU, PANE } from './rooms.js'; import { NA, PANELS, createPanels } from './studiolicht.js'; import { toneOf } from './stock.js'; import { GRIFF } from './blech.js';

/** Rauheit des Lacks im Studio: So weich spiegelt Pulverlack auf den Vorlagenfotos */
export const GLANZ = .26;
const V3 = THREE.Vector3, WIDE = 256, MAXP = 2048, ROWS = 32; // Zeilen 0 bis 31: Baum, danach Körper

/** Suchbaum, Zimmer und Umgebung, wie ein Strahl sie sieht. RAUM: Zimmer, sonst Studio. */
const CORE = `
  uniform sampler2D tB,hG,hE; uniform int nB; uniform mat4 hV,shM; uniform vec2 hR; uniform highp sampler2DShadow shT; uniform float shB;
  vec3 wkN,wkC; float wkM;
  /* Nächster Treffer von o in Richtung d. any: Hauptsache etwas im Weg. off: diese Gruppe überspringen. Körper, in denen der Strahl beginnt, zählen nicht. */
  float walk(vec3 o,vec3 d,float far,bool any,int off,float h){
    d=mix(d,vec3(1e-7),lessThan(abs(d),vec3(1e-7))); vec3 inv=1./d; float t=far; int hit=-1, i=0; vec3 hn=vec3(0.); wkM=-1.;
    for(int s=0;s<420;s++){ if(i>=nB) break; int j=i*2; vec4 a=texelFetch(tB,ivec2(j&255,j>>8),0), b=texelFetch(tB,ivec2((j+1)&255,j>>8),0);
      vec3 l=(a.xyz-o)*inv, m=(b.xyz-o)*inv, lo=min(l,m), hi=max(l,m); float t0=max(max(lo.x,lo.y),max(lo.z,0.)), t1=min(min(hi.x,hi.y),min(hi.z,t)); if(t0>t1){ i=int(a.w); continue; }
      i++; if(b.w<0.) continue; int c=int(b.w), p=c&4095; if(off>0&&((c>>12)&15)==off) continue; if((c&65536)!=0&&fract(h+float(p)*.618034)<.55) continue;
      j=p*4; ivec2 at=ivec2(j&255,${ROWS}+(j>>8)); vec4 r0=texelFetch(tB,at,0), r1=texelFetch(tB,at+ivec2(1,0),0), r2=texelFetch(tB,at+ivec2(2,0),0);
      vec3 q=vec3(dot(r0.xyz,o)+r0.w,dot(r1.xyz,o)+r1.w,dot(r2.xyz,o)+r2.w), e=vec3(dot(r0.xyz,d),dot(r1.xyz,d),dot(r2.xyz,d)); e=mix(e,vec3(1e-6),lessThan(abs(e),vec3(1e-6))); float x=-1.; vec3 n=vec3(0.);
      if((c&131072)==0){ vec3 v=1./e, k=abs(v), u=-q*v-k, w=-q*v+k; x=max(u.x,max(u.y,u.z)); if(x>min(w.x,min(w.y,w.z))) continue; n=-sign(e)*step(u.yzx,u.xyz)*step(u.zxy,u.xyz); }
      else { float A=dot(e.xz,e.xz), B=dot(q.xz,e.xz), C=dot(q.xz,q.xz)-1., D=B*B-A*C; if(D>0.){ float y=(-B-sqrt(D))/A; if(abs(q.y+y*e.y)<=1.){ x=y; n=vec3(q.x+y*e.x,0.,q.z+y*e.z); } }
        if(x<0.){ float y=(-sign(e.y)-q.y)/e.y; vec2 k=q.xz+e.xz*y; if(dot(k,k)>1.) continue; x=y; n=vec3(0.,-sign(e.y),0.); } }
      if(x<.0012||x>=t) continue; t=x; hit=p; if(any) return t; hn=r0.xyz*n.x+r1.xyz*n.y+r2.xyz*n.z; }
    if(hit<0) return far; wkN=normalize(hn); hit*=4; vec4 c=texelFetch(tB,ivec2((hit+3)&255,${ROWS}+(hit>>8)),0); wkC=c.rgb; wkM=c.a; return t; }
  /* Was am Punkt p schon an Licht gesammelt ist, wenn er im Bild zu sehen war */
  bool seen(vec3 p,vec3 n,out vec3 e){ e=vec3(0.); vec4 q=hV*vec4(p,1.); if(q.w<=0.) return false; vec2 u=q.xy/q.w*.5+.5; if(u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.) return false; ivec2 a=ivec2(u*hR); vec4 g=texelFetch(hG,a,0); if(abs(g.w-q.w)>.012*q.w+.004||dot(g.xyz,n)<.8) return false; vec4 k=texelFetch(hE,a,0); e=max(k.rgb,0.); return k.a>2.5; }
  /* Dasselbe für einen Treffer. Verdeckt das spiegelnde Teil selbst die Stelle, zählt die Fläche ein Stück weiter */
  bool near(vec3 p,vec3 n,vec3 d,out vec3 e){ if(seen(p,n,e)) return true; vec3 s=d-n*dot(d,n); float l=length(s); return l>.05&&seen(p+s*(.026/l),n,e); }
  float lit(vec3 p){ vec4 q=shM*vec4(p,1.); q.xyz/=q.w; if(q.w<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.; return texture(shT,vec3(q.xy,q.z+shB)); }
#ifdef RAUM
  uniform vec3 skyC,gndC,lpC[3],lpL[3],alb[6],rugC; uniform vec4 lpP[3],lpS[3],rugB; uniform vec2 hull; uniform sampler2D skM; uniform vec3 skK; uniform float dayK;
  const vec3 NF[6]=vec3[6](vec3(0.,1.,0.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(0.,-1.,0.),vec3(0.,0.,-1.));
  vec3 sunS(vec3 p,vec3 n,bool had){ if(dayK<.5){ if(had) return vec3(0.); vec3 s=lpP[0].xyz-p; float r2=dot(s,s), c=dot(n,s)/sqrt(r2); if(c<=0.) return vec3(0.); float y=s.y/sqrt(r2); return lpC[0]*mix(lpS[0].y,y>0.?lpS[0].z:lpS[0].x,smoothstep(lpS[0].w-.06,lpS[0].w+.08,abs(y)))*(c/max(r2,.02)*.3183*lit(p+n*.012)); }
    vec3 s=sunP-p; float c=dot(n,s)/length(s); if(c<=0.) return vec3(0.); float o=pane(p); if(o<.004) return vec3(0.); return sunC*(c*o*.3183*lit(p+n*.012)); }
  /* Licht auf einem Teil, das die Kamera nicht sieht: wie auf Wand und Boden, die in dieselbe Richtung schauen */
  vec3 amb(vec3 p,vec3 n){ vec3 q=n*n; return q.x*lmAt(p,n.x>0.?2:3)+q.y*(n.y>0.?lmAt(vec3(p.x,0.,max(p.z,hull.x)),0):lmAt(p,4)*.8)+q.z*(n.z>0.?lmAt(vec3(p.x,max(p.y,hull.y),R0.z),1):lmAt(p,5)); }
  vec3 skin(vec3 p,vec3 n,vec3 c,float t,vec3 d){ vec3 e; bool k=near(p,n,d,e); if(!k) e=amb(p,n)*(.28+.72*smoothstep(0.,.8,t)); return c*(e+sunS(p,n,k)); }
  /* Licht im leeren Zimmer auf Wand, Boden und Decke */
  vec3 skyAt(vec3 d){ vec3 o=abs(wN.y)>.5?vec3(0.,0.,-1.):-wN, r=cross(o,vec3(0.,1.,0.)); float a=atan(dot(d,r),dot(d,o)), e=asin(clamp(d.y,-1.,1.)); vec3 b=textureLod(skM,vec2(.5+a/2.0246,clamp((e+.5934)/1.2915,.01,.99)),3.).rgb, c=mix(b*b*2.,b,skK.x); c=mix(c,vec3(1.,1.02,1.03),skK.y); return mix(vec3(dot(c,vec3(.3,.59,.11))),c,.45)*vec3(1.05,1.,.93)*skK.z; }
  /* Wände, Boden, Decke, Fenster. glass: Spiegelbild, das Fenster und die Leuchten zählen mit */
  vec3 rest(vec3 o,vec3 d,bool glass,float ru){ d=mix(d,vec3(1e-6),lessThan(abs(d),vec3(1e-6))); vec3 m=(mix(R0,R1,step(vec3(0.),d))-o)/d; float t=min(m.x,min(m.y,m.z)); int g=t==m.y?(d.y>0.?4:0):t==m.z?(d.z>0.?5:1):(d.x>0.?3:2); vec3 k=o+d*t;
    if(glass&&dayK<.5) for(int i=0;i<3;i++){ if(lpC[i].r<=0.) continue; float R=max(lpP[i].w,.05); vec3 s=lpP[i].xyz-o; float b=dot(s,d), c=dot(s,s)-b*b, w=R+ru*b; if(b>0.&&c<w*w) return min(lpC[i]*(.3183/(w*w)),vec3(14.))*smoothstep(1.,.86,c/(w*w)); }
    vec3 l=k-wO; vec2 L=vec2(length(wU),length(wV)), w=vec2(dot(l,wU)/L.x,dot(l,wV)/L.y); if(abs(dot(l,wN))<.01&&w.x>0.&&w.x<L.x&&w.y>0.&&w.y<L.y){ if(!glass) return vec3(0.); float b=.004+ru*t; vec2 e=smoothstep(vec2(-b),vec2(b),min(w,L-w)-wG.w), c=L/wG.xy, q=abs(fract(w/c+.5)-.5)*c; e*=smoothstep(vec2(wG.z-b),vec2(wG.z+b),q); return mix(alb[g]*lmAt(k,g)*.6,skyAt(d),e.x*e.y); }
    vec3 a=alb[g]; if(g==0&&rugB.z>0.){ vec2 q=abs(k.xz-rugB.xy)-rugB.zw; if(max(q.x,q.y)<0.) a=rugC; } vec3 e; if(!seen(k,NF[g],e)) e=lmAt(k,g); return a*(e+(dayK>.5?sunS(k,NF[g],true):vec3(0.))); }
#else
  vec3 skin(vec3 p,vec3 n,vec3 c,float t,vec3 d){ vec3 e; if(!near(p,n,d,e)) e=tentAt(n,false)*(.28+.72*smoothstep(0.,.8,t))+panelE(p,n)*lit(p+n*.012); return c*e; }
  vec3 rest(vec3 o,vec3 d,bool glass,float ru){ vec3 c=tentAt(d,false); if(d.y<-.01){ vec3 k=o+d*(o.y/-d.y); c=mix(c,ground(k),exp(-dot(k.xz-aP[1].xz,k.xz-aP[1].xz)*.04)); } return glass?c+panels(o,d,ru,false):c; }
#endif
`;
const RND = `
  uniform int frame; uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
  vec3 rnd(int k){ return fract(vec3(pcg(uvec3(uvec2(gl_FragCoord.xy),uint(k)))>>8u)/16777216.+float(frame&1023)*vec3(.8191725134,.6710436067,.5497004779)); }`;
const VIEWER = `uniform vec3 eC,eB,eX,eY; vec3 ahead(vec2 u){ return eB+u.x*eX+u.y*eY; }`;

/** Schreibt Licht (E) und Glanz (S) zusammen in ein einziges Ziel, je zwei halbe Zahlen in einer ganzen. Mit zwei Zielen übersetzt Windows ein Programm beim ersten Zeichnen
 *  noch einmal, egal wie gut es vorbereitet war. Bei diesem hier stand die Seite dann mehrere Sekunden still. */
const TRACE = `precision highp int; layout(location=0) out uvec4 oP; uniform sampler2D tG,tC,tD; uniform vec2 zK; uniform int spp;
  ` + VIEWER + RND + `
  void base(vec3 n,out vec3 t,out vec3 b){ float s=n.z<0.?-1.:1., a=-1./(s+n.z), c=n.x*n.y*a; t=vec3(1.+s*n.x*n.x*a,s*c,-s*n.x); b=vec3(c,s+n.y*n.y*a,-n.y); }
  void main(){ ivec2 px=ivec2(gl_FragCoord.xy); vec4 g=texelFetch(tG,px,0), c=texelFetch(tC,px,0); oP=uvec4(0u); if(c.w<.5) return;
    vec3 V=ahead(vUv), P=eC+V*(zK.y/(texelFetch(tD,px,0).r*2.-1.+zK.x)), N=normalize(g.xyz); V=-normalize(V); vec3 o=P+N*.0015+V*.0006, E=vec3(0.), S=vec3(0.), T,B; base(N,T,B); int off=c.w>=3.?int(c.w-2.5):0; bool gl=c.w<2.; float ru=max(c.w-1.,.04);
    #ifdef RAUM
      bool sh=c.w>1.9&&c.w<2.1; // Wand und Boden: Dieselben Strahlen einmal mit Möbeln (E) und einmal ohne (S). Das Verhältnis der beiden ändert das Licht des leeren Zimmers, siehe rooms.js
    #else
      bool fl=c.w>2.2&&c.w<2.8; if(gl) off=7; // den Schatten der Griffe rechnet der Lack selbst, ohne Rauschen (blech.js)
    #endif
    for(int i=0;i<spp*3;i++){ int k=i%3, q=i/3; vec3 h=rnd(i), d, f=vec3(0.); float far=1e3;
      if(k==0){ // ein Strahl zu einer Stelle im Fenster oder auf einer Leuchte, nach Beitrag ausgewählt
        #ifdef RAUM
          float W=0., w=0., r=h.z; vec3 to=vec3(0.); float A=length(wU)*length(wV)*.3183/3.;
          for(int j=0;j<6;j++){ vec3 e, l; if(j<3){ vec2 u=fract(h.xy+float(j)*vec2(.3333,.618034)); l=wO+wU*u.x+wV*u.y-o; float r2=dot(l,l), a=dot(N,l), b=-dot(wN,l); if(a<=0.||b<=0.) continue; e=mix(gndC,skyC,smoothstep(-.12,.22,l.y/sqrt(r2)))*min(a*b/(r2*r2)*A,.8); }
            else { int m=j-3; if(lpC[m].r<=0.) continue; vec3 u=fract(h+float(m)*vec3(.31,.57,.73)); float z=u.x*2.-1., t=u.y*6.2832; l=lpP[m].xyz+lpP[m].w*vec3(sqrt(1.-z*z)*vec2(cos(t),sin(t)),z).xzy+lpL[m]*(u.z*2.-1.)-o; float r2=dot(l,l), r1=sqrt(r2), a=dot(N,l)/r1, y=l.y/r1; if(a<=0.) continue; e=lpC[m]*mix(lpS[m].y,y>0.?lpS[m].z:lpS[m].x,smoothstep(lpS[m].w-.06,lpS[m].w+.08,abs(y)))*(a/max(r2,.02)*.3183); }
            float v=dot(e,vec3(.3,.5,.2)); if(v<=0.) continue; W+=v; if(r*W<v){ r=r*W/v; f=e; to=l; w=v; } else r=(r*W-v)/max(W-v,1e-6); }
          if(w<=0.) continue; far=length(to); d=to/far; far-=.03; f*=W/w;
        #else
          // Wie hell es ohne Schatten wäre, steht fest. Der Strahl klärt nur, ob die Leuchte zu sehen ist: Es rauscht also höchstens im Halbschatten
          float W=0., v[${NA}]; for(int j=0;j<${NA};j++){ v[j]=aK[j].y<=0.?0.:lampE(j,P,N); f+=aC[j]*v[j]; v[j]*=dot(aC[j],vec3(.3,.5,.2)); W+=v[j]; } if(W<=0.) continue; if(fl) S+=f;
          float r=h.z*W; int j=0; for(;j<${NA-1};j++){ if(r<v[j]) break; r-=v[j]; } r/=max(v[j],1e-9); /* der Rest der Auswahl ist wieder gleichmäßig verteilt: So rauscht der Halbschatten nur ein Drittel so stark wie mit einer neuen Zufallszahl */ vec3 to=vec3(0.,1.,0.); float best=-1.; for(int q=0;q<2;q++){ vec2 u=fract(h.xy+float(q)*vec2(.7548777,.5698403))*2.-1.; vec3 l=aP[j]+aU[j]*u.x+aV[j]*u.y-o; float r2=dot(l,l), m=max(dot(N,l),0.)*max(-dot(aN[j].xyz,l),0.)/(r2*r2); if(q==0||r*(best+m)<m){ to=l; } best=q==0?m:best+m; }
          if(dot(N,to)<=0.) continue; far=length(to); d=to/far; far-=.02;
        #endif
      } else if(k==1){ float r=sqrt(h.x), a=h.y*6.2832; d=normalize(T*(r*cos(a))+B*(r*sin(a))+N*sqrt(max(1.-h.x,1e-4))); }
      else { if(!gl) continue; // sichtbare Mikroflächen des Lacks (GGX)
        float a=ru*ru; vec3 v=normalize(vec3(a*dot(V,T),a*dot(V,B),max(dot(V,N),.02))); vec3 t1=v.z<.9999?normalize(cross(vec3(0.,0.,1.),v)):vec3(1.,0.,0.), t2=cross(v,t1); float r=sqrt(h.x), p=h.y*6.2832, x=r*cos(p), y=r*sin(p), s=.5*(1.+v.z); y=(1.-s)*sqrt(max(0.,1.-x*x))+s*y; vec3 m=x*t1+y*t2+sqrt(max(0.,1.-x*x-y*y))*v; m=normalize(vec3(a*m.x,a*m.y,max(m.z,0.))); d=reflect(-V,T*m.x+B*m.y+N*m.z); if(dot(d,N)<.01) d=normalize(d-N*(dot(d,N)-.02)); }
      float t=walk(o,d,far,k==0,k==2&&off==7?0:off,h.z); vec3 L;
      
      #ifdef RAUM
        if(sh){ if(k==0){ S+=f; if(t>=far) E+=f; continue; } bool hit=wkM>=0.; vec3 wn=wkN, wc=wkC; L=min(rest(o,d,false,0.),vec3(9.)); S+=L; E+=hit?min(skin(o+d*t,wn,wc,t,d),vec3(9.)):L; continue; }
      #endif
      if(k==0){ if(t>=far) E+=f;
        #ifndef RAUM
          else if(gl) E+=f*.27*smoothstep(.09,.03,t); // dicht vor dem Lack steht nur blankes Chrom, etwa ein Griff: Es wirft Licht zurück, sein Schatten bleibt durchsichtig
        #endif
        continue; }
      
      #ifdef RAUM
        L=wkM>=0.?skin(o+d*t,wkN,wkC,t,d):rest(o,d,k==2,ru*ru*.6);
      #else
        L=wkM>=0.?skin(o+d*t,wkN,wkC,t,d):rest(o,d,false,0.); if(k==2&&wkM<0.) L+=panels(o,reflect(-V,N),ru*ru*1.35,false); // Glanz der Leuchten: Form und Helligkeit stehen fest, der Strahl klärt nur, ob etwas davor ist
      #endif
      L*=min(1.,9./max(max(L.r,L.g),max(L.b,1e-3)));
      if(k==2) S+=L; else { E+=L;
        #ifndef RAUM
          if(fl) S+=wkM>=0.?rest(o,d,false,.3):L;
        #endif
      } }
    E=clamp(E/float(spp),0.,6e4); S=clamp(S/float(spp),0.,6e4); /* kaputte Werte blieben sonst über alle Bilder stehen */ oP=uvec4(packHalf2x16(E.xy),packHalf2x16(vec2(E.z,1.)),packHalf2x16(S.xy),packHalf2x16(vec2(S.z,1.))); }`;

/** Ergebnis der letzten Bilder an die neue Stelle holen und weiter mitteln */
const GATHER = `layout(location=0) out vec4 oE; layout(location=1) out vec4 oS; uniform highp usampler2D tP; uniform sampler2D tG,tC,tD,pG,pE,pS; uniform vec2 zK,rs; uniform vec3 pC,pB,pX,pY; uniform mat4 pV; uniform float cap,capS; uniform vec2 prs;
  ` + VIEWER + `
  float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
  void main(){ ivec2 px=ivec2(gl_FragCoord.xy); uvec4 raw=texelFetch(tP,px,0); vec4 g=texelFetch(tG,px,0), c=texelFetch(tC,px,0), e=vec4(unpackHalf2x16(raw.x),unpackHalf2x16(raw.y)), s=vec4(unpackHalf2x16(raw.z),unpackHalf2x16(raw.w)); oE=oS=vec4(0.); if(e.a<.5) return; bool sh=c.w>1.9&&c.w<2.1; // mit und ohne Möbel: gleich gemittelt, damit sich das Rauschen im Verhältnis aufhebt
    vec3 P=eC+ahead(vUv)*(zK.y/(texelFetch(tD,px,0).r*2.-1.+zK.x))-c.xyz; vec4 q=pV*vec4(P,1.); vec2 u=(q.xy/q.w*.5+.5)*prs-.5, f=fract(u); ivec2 b=ivec2(floor(u)); vec4 hE=vec4(0.), hS=vec4(0.); float w=0.;
    if(q.w>0.) for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1), p=b+o; if(p.x<0||p.y<0||p.x>=int(prs.x)||p.y>=int(prs.y)) continue; vec4 h=texelFetch(pE,p,0); if(h.a<.5) continue; vec4 m=texelFetch(pG,p,0); vec2 uv=(vec2(p)+.5)/prs; vec3 Q=pC+(pB+uv.x*pX+uv.y*pY)*m.w; if(abs(dot(g.xyz,Q-P))>.008+.004*q.w||dot(m.xyz,g.xyz)<.88||abs(m.w-q.w)>.08*q.w+.03) continue;
      vec2 k=mix(1.-f,f,vec2(o)); float v=k.x*k.y+1e-4; w+=v; hE+=h*v; hS+=texelFetch(pS,p,0)*v; }
    float n=0.; if(w>.03){ hE/=w; hS/=w; n=min(hE.a,cap-1.); } else hE=hS=vec4(0.);
    vec3 x=e.rgb, y=s.rgb; if(n>3.){ float m=lum(hE.rgb), k=abs(lum(x)-m), j=abs(m)*5.+.6; if(k>j){ x=hE.rgb+(x-hE.rgb)*j/k; if(sh) y=hS.rgb+(y-hS.rgb)*j/k; } } // einzelne Ausreißer
    float l=lum(x); oE=vec4(mix(hE.rgb,x,1./(n+1.)),n+1.); oS=vec4(mix(hS.rgb,y,1./(sh?n+1.:min(n+1.,capS))),mix(hS.a,l*l,1./(n+1.))); }`;

/** Glätten entlang der Flächen. Wo schon viele Strahlen gesammelt sind, bleibt jede Einzelheit stehen. */
const SMOOTH = `layout(location=0) out vec4 oE; layout(location=1) out vec4 oS; uniform sampler2D tG,tC,tE,tS; uniform int gap; uniform vec2 rs; uniform float even;
  ` + VIEWER + `
  float lum(vec3 c){ return dot(c,vec3(.3,.55,.15)); }
  vec3 at(ivec2 p,float z){ return ahead((vec2(p)+.5)/rs)*z; }
  void main(){ ivec2 px=ivec2(gl_FragCoord.xy), M=ivec2(rs)-1; vec4 g=texelFetch(tG,px,0), e=texelFetch(tE,px,0), s=texelFetch(tS,px,0); oE=oS=vec4(0.); if(e.a<=0.) return; vec3 P=at(px,g.w); float l=lum(e.rgb), sg=e.a, m=lum(s.rgb); float cd=texelFetch(tC,px,0).w; bool sh=cd>1.9&&cd<2.1;
    if(gap==1){ float v=0., k=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 p=clamp(px+ivec2(x,y),ivec2(0),M); vec4 a=texelFetch(tE,p,0); if(a.a<=0.||dot(texelFetch(tG,p,0).xyz,g.xyz)<.9) continue; float q=lum(a.rgb), d=a.a<5.?abs(q-l)*1.2+q*.5/a.a:0.; v+=max(texelFetch(tS,p,0).a-q*q,0.)/a.a+d*d; k+=1.; } sg=sqrt(v/max(k,1.))+1e-4; }
    float ev=gap==1?even:even*.35, I=1./(sg*2.2+abs(l)*(.013+ev)+1e-4), J=1./(sg*3.+m*(.10+ev)+.004), w=0., u=0., q2=0.; vec3 A=vec3(0.), B=vec3(0.); float tol=1./(.004+.0022*g.w*float(gap));
    for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 p=px+ivec2(x,y)*gap; if(p.x<0||p.y<0||p.x>M.x||p.y>M.y) continue; vec4 a=texelFetch(tE,p,0); if(a.a<=0.) continue; vec4 h=texelFetch(tG,p,0); float n=max(dot(h.xyz,g.xyz),0.); n*=n; n*=n; n*=n; n*=n; n*=n; float d=abs(dot(g.xyz,at(p,h.w)-P))*tol, k=(x==0?1.:.55)*(y==0?1.:.55)*n*exp(-d*d); vec3 c=texelFetch(tS,p,0).rgb;
      float v=k*exp(-abs(lum(a.rgb)-l)*I), r=sh?v:k*exp(-abs(lum(c)-m)*J); A+=a.rgb*v; w+=v; q2+=v*v; B+=c*r; u+=r; }
    oE=vec4(A/max(w,1e-5),max(sg*sqrt(q2)/max(w,1e-5),1e-5)); oS=vec4(B/max(u,1e-5),s.a); }`;

/** Spiegelstrahlen für Chrom, je Bildpunkt über die Krümmung verteilt, die er abdeckt. Trifft einer wieder auf Chrom, geht er noch einmal weiter. */
const CHROME = `
  uniform int most; vec3 mirrorRays(vec3 P,vec3 V,vec3 N,float ru){ vec3 nx=dFdx(N), ny=dFdy(N); float lx=length(nx), ly=length(ny), bend=lx+ly; nx*=min(1.,1./max(lx,1e-4)); ny*=min(1.,1./max(ly,1e-4)); int K=clamp(int(bend*18.)+RAYS/2,2,most), i=0, b=0; float h0=rnd(7).x, wide=ru+.8*min(bend,1.6)/float(K); vec3 sum=vec3(0.), o=P, d=N, thr=vec3(1.); float path=0.;
    // festes Muster statt Zufall: So steht das Spiegelbild ruhig, auch auf Rohren, die nur zwei Bildpunkte breit sind
    for(int s=0;s<RAYS*2;s++){ if(i>=K) break; if(b==0){ vec2 h=vec2((float(i)+.5)/float(K),fract(float(i)*.618034+.309))-.5; vec3 m=normalize(N+nx*h.x+ny*h.y); if(dot(m,V)<.02) m=normalize(m+V*(.04-dot(m,V))); d=reflect(-V,m); o=P+N*.0012; thr=vec3(1.); path=0.; }
      float t=walk(o,d,1e3,false,0,h0); if(wkM>=0.){ vec3 q=o+d*t; if(mod(floor(wkM*.5),2.)>.5&&b==0){ thr*=wkC*.94; o=q+wkN*.001; d=reflect(d,wkN); b=1; path=t; continue; } sum+=thr*min(skin(q,wkN,wkC,t,d),vec3(12.)); }
      #ifdef RAUM
        else sum+=thr*min(rest(o,d,true,wide),vec3(16.));
      #else
        else sum+=thr*restC(o,d,wide);
      #endif
      i++; b=0; }
    return sum/float(max(i,1)); }`;

/** Zerlegt eine Form in zusammenhängende Stücke und beschreibt jedes als Quader oder Zylinder: [Typ, Mitte, drei Halbachsen] */
export function solidsOf(g) {
  const P = g.attributes.position.array, I = g.index.array, at = new Map(), id = [], up = [], find = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  for (let i = 0; i < P.length; i += 3) { const k = Math.round(P[i] * 5e3) + '_' + Math.round(P[i + 1] * 5e3) + '_' + Math.round(P[i + 2] * 5e3); let n = at.get(k); if (n === undefined) { at.set(k, n = up.length); up.push(n); } id.push(n); }
  for (let i = 0; i < I.length; i += 3) { const a = find(id[I[i]]); up[find(id[I[i + 1]])] = a; up[find(id[I[i + 2]])] = find(a); }
  const C = new Map(); id.forEach((q, v) => { const r = find(q); let c = C.get(r); if (!c) C.set(r, c = { lo: [9, 9, 9], hi: [-9, -9, -9], v: [] }); c.v.push(v); for (let k = 0; k < 3; k++) { const x = P[v * 3 + k]; if (x < c.lo[k]) c.lo[k] = x; if (x > c.hi[k]) c.hi[k] = x; } });
  const out = []; for (const { lo, hi, v } of C.values()) {
    const h = lo.map((l, k) => (hi[k] - l) / 2), m = lo.map((l, k) => (hi[k] + l) / 2); if (Math.max(...h) < .006) continue; let type = 0, axis = 1, best = 9;
    // Zylinder: Quer zur Achse liegen fast alle Punkte des Umrisses auf einem Kreis
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; if (Math.abs(h[b] - h[c]) > .06 * Math.max(h[b], h[c]) || h[b] < .003) continue; let out4 = 0, n = 0; for (const i of v) { const x = (P[i * 3 + b] - m[b]) / h[b], y = (P[i * 3 + c] - m[c]) / h[c], r = Math.hypot(x, y); if (r > 1.09) out4++; n++; } if (out4 / n < .02 && n > 20) { const k = Math.abs(h[b] - h[c]); if (k < best) { best = k; axis = a; type = 1; } } }
    out.push({ type, m, h, axis, size: h[0] * h[1] + h[1] * h[2] + h[0] * h[2] }); }
  return out.sort((a, b) => b.size - a.size).slice(0, 14);
}

/** Einrichtung aus Fotoscans: Oberfläche in Würfel zählen und zu wenigen Quadern verbinden, jeder mit seiner mittleren Farbe */
function* chunks(obj, cell, limit) {
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), a = new V3(), b = new V3(), c = new V3(), tris = [], list = []; let z = 0;
  obj.traverse(o => { const m = o.material; if (o.isMesh && m && m.userData.gone && !m.transparent && o.geometry?.attributes.position) list.push([o, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)]); });
  for (const [o, M] of list) { const m = o.material, g = o.geometry, q = g.attributes.position, x = g.index, col = g.attributes.color, n = x ? x.count : q.count, t = toneOf(m.map), k = m.color, leaf = m.defines?.LEAF ? 1 : 0; yield;
    for (let i = 0; i < n; i += 3) { if (!(++z & 511)) yield; const u = x ? x.getX(i) : i, v = x ? x.getX(i + 1) : i + 1, w = x ? x.getX(i + 2) : i + 2; a.fromBufferAttribute(q, u).applyMatrix4(M); b.fromBufferAttribute(q, v).applyMatrix4(M); c.fromBufferAttribute(q, w).applyMatrix4(M); tris.push([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z, k.r * t[0] * (col ? col.getX(u) : 1), k.g * t[1] * (col ? col.getY(u) : 1), k.b * t[2] * (col ? col.getZ(u) : 1), leaf]); } }
  for (let turn = 0; turn < 7; turn++, cell *= 1.35) {
    const V = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
    for (const t of tris) { if (!(++z & 511)) yield; const e = Math.max(Math.hypot(t[3], t[4], t[5]), Math.hypot(t[6], t[7], t[8]), Math.hypot(t[3] - t[6], t[4] - t[7], t[5] - t[8])), n = Math.min(40, Math.max(1, Math.ceil(e / cell * 1.6))); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, v = j / n, x = t[0] + t[3] * u + t[6] * v, y = t[1] + t[4] * u + t[7] * v, z = t[2] + t[5] * u + t[8] * v, X = Math.floor(x / cell), Y = Math.floor(y / cell), Z = Math.floor(z / cell), k = key(X, Y, Z); let q = V.get(k); if (!q) V.set(k, q = { X, Y, Z, n: 0, l: 0, c: [0, 0, 0], lo: [x, y, z], hi: [x, y, z] }); q.n++; q.l += t[12]; for (let s = 0; s < 3; s++) { q.c[s] += t[9 + s]; const w = s ? s > 1 ? z : y : x; if (w < q.lo[s]) q.lo[s] = w; if (w > q.hi[s]) q.hi[s] = w; } } }
    const out = [], left = new Set(V.keys()); for (const [k, q] of V) { if (!(++z & 127)) yield; if (!left.has(k)) continue; const leaf = q.l * 2 > q.n, ok = (x, y, z) => { const j = key(x, y, z); return left.has(j) && (V.get(j).l * 2 > V.get(j).n) === leaf; }; let x1 = q.X, y1 = q.Y, z1 = q.Z; const row = (y, z) => { for (let x = q.X; x <= x1; x++) if (!ok(x, y, z)) return false; return true; }, slab = z => { for (let y = q.Y; y <= y1; y++) if (!row(y, z)) return false; return true; };
      while (ok(x1 + 1, q.Y, q.Z)) x1++; while (row(y1 + 1, q.Z)) y1++; while (slab(z1 + 1)) z1++; const r = { lo: [9, 9, 9], hi: [-9, -9, -9], c: [0, 0, 0], leaf }; let n = 0;
      for (let x = q.X; x <= x1; x++) for (let y = q.Y; y <= y1; y++) for (let z = q.Z; z <= z1; z++) { const j = key(x, y, z), w = V.get(j); left.delete(j); n += w.n; for (let s = 0; s < 3; s++) { r.c[s] += w.c[s]; r.lo[s] = Math.min(r.lo[s], w.lo[s]); r.hi[s] = Math.max(r.hi[s], w.hi[s]); } } r.c = r.c.map(v => Math.min(.95, v / n)); for (let s = 0; s < 3; s++) if (r.hi[s] - r.lo[s] < .004) { r.lo[s] -= .002; r.hi[s] += .002; } out.push(r); }
    if (out.length <= limit || turn === 6) return out.slice(0, limit * 2); }
}

export function createRays({ R, scene, inst, furniture, floor, rooms, key, env, rt, pass, quadCam, geo, M, patch, make, main, res, boxes, tier }) {
  const gl = R.getContext(), able = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  // ---------- Suchbaum ----------
  const D = new Float32Array(WIDE * ROWS * 2 * 4), tree = new THREE.DataTexture(D, WIDE, ROWS * 2, THREE.RGBAFormat, THREE.FloatType); tree.needsUpdate = true;
  const LO = new Float32Array(MAXP * 3), HI = new Float32Array(MAXP * 3), CODE = new Float64Array(MAXP), ids = new Uint16Array(MAXP); let np = 0, nn = 0;
  /** Ein Körper: Mitte m, Halbachsen als Spalten von A (3 × 3), Farbe, Typ 1 = Zylinder um die zweite Achse */
  function body(mx, my, mz, A, type, r, g, b, metal, leaf, group) {
    if (np >= MAXP) return; const i = np++, o = (WIDE * ROWS + i * 4) * 4, q = i * 3;
    for (let k = 0; k < 3; k++) { const x = A[k * 3], y = A[k * 3 + 1], z = A[k * 3 + 2], l = 1 / Math.max(x * x + y * y + z * z, 1e-12); D[o + k * 4] = x * l; D[o + k * 4 + 1] = y * l; D[o + k * 4 + 2] = z * l; D[o + k * 4 + 3] = -(x * mx + y * my + z * mz) * l; }
    D[o + 12] = r; D[o + 13] = g; D[o + 14] = b; D[o + 15] = type + 2 * metal + 4 * leaf + 8 * group; CODE[i] = i + 4096 * group + 65536 * leaf + 131072 * type;
    for (let c = 0; c < 3; c++) { const a = A[c], s = A[3 + c], t = A[6 + c], e = (type ? Math.hypot(a, t) + Math.abs(s) : Math.abs(a) + Math.abs(s) + Math.abs(t)) + 1e-4, v = c ? c > 1 ? mz : my : mx; LO[q + c] = v - e; HI[q + c] = v + e; }
  }
  function split(a, b) {
    const i = nn++, o = i * 8; let l0 = 1e9, l1 = 1e9, l2 = 1e9, h0 = -1e9, h1 = -1e9, h2 = -1e9; for (let j = a; j < b; j++) { const q = ids[j] * 3; l0 = Math.min(l0, LO[q]); l1 = Math.min(l1, LO[q + 1]); l2 = Math.min(l2, LO[q + 2]); h0 = Math.max(h0, HI[q]); h1 = Math.max(h1, HI[q + 1]); h2 = Math.max(h2, HI[q + 2]); }
    D[o] = l0; D[o + 1] = l1; D[o + 2] = l2; D[o + 4] = h0; D[o + 5] = h1; D[o + 6] = h2; D[o + 7] = -1;
    if (b - a === 1) D[o + 7] = CODE[ids[a]]; else {
      const s = [1e9, 1e9, 1e9], t = [-1e9, -1e9, -1e9]; for (let j = a; j < b; j++) for (let c = 0, q = ids[j] * 3; c < 3; c++) { const v = LO[q + c] + HI[q + c]; if (v < s[c]) s[c] = v; if (v > t[c]) t[c] = v; }
      const c = t[0] - s[0] > t[1] - s[1] ? t[0] - s[0] > t[2] - s[2] ? 0 : 2 : t[1] - s[1] > t[2] - s[2] ? 1 : 2, cut = (s[c] + t[c]) / 2; let m = a; for (let j = a; j < b; j++) { const q = ids[j]; if (LO[q * 3 + c] + HI[q * 3 + c] < cut) { ids[j] = ids[m]; ids[m++] = q; } } if (m === a || m === b) m = a + b >> 1; split(a, m); split(m, b); }
    D[o + 3] = nn;
  }
  const forms = {}, form = n => forms[n] ||= solidsOf(geo[n]), A9 = new Float32Array(9), KIND = { chrome: [.69, .70, .72, 1], steel: [.44, .46, .50, 0], cast: [.26, .27, .28, 0], foot: [.004, .004, .004, 0] };
  const names = inst.map(m => m.userData.name), solid = inst.map((m, k) => !SMALL.has(names[k]) && mat(names[k]) !== 'glass' && !/^(conn|cin|cout|clip|gside|gs|gb)/.test(names[k]));
  const was = inst.map(() => ({ n: -1, m: null, c: null })); let props = [], propsAt = '';
  /** Hat sich ein Teil bewegt oder die Farbe gewechselt? Federn klingen aus, ohne je ganz bei null zu sein (1e-28 m). Erst ab einem Hundertstel Millimeter gilt etwas als bewegt, sonst sammelt das Licht nie mehr als zwölf Bilder und bleibt fleckig. */
  function changed() { let any = false; inst.forEach((m, k) => { if (!solid[k]) return; const w = was[k], n = m.count, a = m.instanceMatrix.array, c = m.instanceColor?.array; let same = w.n === n; if (same) for (let i = 0; i < n * 16; i++) if (Math.abs(w.m[i] - a[i]) > 1e-5) { same = false; break; } if (same && c) for (let i = 0; i < n * 3; i++) if (Math.abs(w.c[i] - c[i]) > 1e-4) { same = false; break; } if (!same) { any = true; w.n = n; w.m = a.slice(0, n * 16); w.c = c?.slice(0, n * 3); } }); return any; }
  function collect(room, day) {
    np = nn = 0; const q = new V3(), put = (e, o, x, tint, metal, leaf, group) => { // e: Körper, x: Matrix ab Stelle o
      const [a, b, c] = e.type ? [(e.axis + 1) % 3, e.axis, (e.axis + 2) % 3] : [0, 1, 2]; [a, b, c].forEach((s, k) => { A9[k * 3] = x[o + s * 4] * e.h[s]; A9[k * 3 + 1] = x[o + s * 4 + 1] * e.h[s]; A9[k * 3 + 2] = x[o + s * 4 + 2] * e.h[s]; });
      q.set(x[o] * e.m[0] + x[o + 4] * e.m[1] + x[o + 8] * e.m[2] + x[o + 12], x[o + 1] * e.m[0] + x[o + 5] * e.m[1] + x[o + 9] * e.m[2] + x[o + 13], x[o + 2] * e.m[0] + x[o + 6] * e.m[1] + x[o + 10] * e.m[2] + x[o + 14]); body(q.x, q.y, q.z, A9, e.type, tint[0], tint[1], tint[2], metal, leaf, group); };
    if (room) for (const [o, group, list] of props) { if (!list || !o.visible || (o.userData.gone || 0) > .5 || group === 6 && !day) continue; o.updateWorldMatrix(true, false); for (const e of list) put(e, 0, o.matrixWorld.elements, e.c, 0, e.leaf ? 1 : 0, group); }
    for (let pass = 0; pass < 2; pass++) inst.forEach((m, k) => { if (!solid[k]) return; const kind = mat(names[k]), x = m.instanceMatrix.array, c = m.instanceColor?.array, t = KIND[kind]; if ((kind === 'paint' || kind === 'steel') !== !pass) return; for (let i = 0; i < m.count; i++) for (const e of form(names[k])) put(e, i * 16, x, t || [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]], t ? t[3] : 0, 0, GRIFF.has(names[k]) ? 7 : 0); });
    for (let i = 0; i < np; i++) ids[i] = i; if (np) split(0, np); tree.needsUpdate = true; U.nB.value = nn;
  }
  /** Einrichtung in Quader fassen, höchstens ms je Bild, damit nichts stockt. Gibt zurück, ob alles gefasst ist. Lampen kommen erst dran, wenn layout() Stange und Fuß an ihren Platz gestellt hat */
  let job = null, grown = false;
  function gather(ms) {
    if (off) return true; const things = rooms.things(), id = things.map(q => q[0].uuid).join(), end = performance.now() + ms; if (id !== propsAt) { propsAt = id; props = things.map(q => [...q, null]); job = null; }
    for (;;) { if (!job) { const next = props.find(q => !q[2] && (q[1] !== 6 || rooms.laid)); if (!next) return true; const [o, g] = next; o.updateWorldMatrix(true, true); job = [chunks(o, g === 6 ? .03 : g > 3 ? .02 : .036, g === 1 ? 110 : g === 3 ? 90 : 40), next]; } let r; do r = job[0].next(); while (!r.done && performance.now() < end); if (!r.done) return false;
      const next = job[1]; job = null; grown = true; next[2] = r.value.map(r => ({ type: 0, axis: 1, m: r.lo.map((l, i) => (l + r.hi[i]) / 2), h: r.lo.map((l, i) => (r.hi[i] - l) / 2), c: r.c, leaf: r.leaf })); }
  }

  // ---------- Uniforms ----------
  const panels = createPanels();
  const v3 = () => ({ value: new V3() }), m4 = () => ({ value: new THREE.Matrix4() }), tx = () => ({ value: null });
  const U = { tB: { value: tree }, nB: { value: 0 }, hG: tx(), hE: tx(), hV: m4(), hR: { value: new THREE.Vector2(1, 1) }, shT: tx(), shM: { value: key.shadow.matrix }, shB: { value: 0 }, frame: { value: 0 }, eC: v3(), eB: v3(), eX: v3(), eY: v3(), zK: { value: new THREE.Vector2() }, rs: { value: new THREE.Vector2(1, 1) },
    hull: { value: new THREE.Vector2() }, rugC: rooms.rugC, skM: tx(), skK: v3(), dayK: { value: 0 }, ...panels.U };
  const F = rooms.rays; // was die Materialien lesen: ryG, ryE, ryS, ryR, rayK, rayD
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, pair = depth => { const t = rt(4, 4, { count: 2, ...near, depthBuffer: !!depth, ...(depth ? { depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) } : {}) }); return t; };
  let Gb = [], T = null, H = [], S = [];
  // ---------- Durchgänge ----------
  const g3 = { glslVersion: THREE.GLSL3 };
  const G = rooms.G, RU = { ...rooms.U, ...G, lm: rooms.U.lm0 /* leeres Zimmer: Die Schatten der Möbel kommen von den Strahlen */ }, core = room => (room ? '#define RAUM\n' + PU + LM + PANE : PANELS) + CORE;
  const traceU = { ...RU, ...U, tG: tx(), tC: tx(), tD: tx(), spp: { value: 1 } }, trace = [false, true].map(room => pass(traceU, core(room) + TRACE, g3));
  const gathU = { ...U, tG: traceU.tG, tC: traceU.tC, tD: traceU.tD, tP: tx(), pG: tx(), pE: tx(), pS: tx(), pC: v3(), pB: v3(), pX: v3(), pY: v3(), pV: U.hV, cap: { value: 1 }, capS: { value: 1 }, prs: { value: new THREE.Vector2(1, 1) } }, gath = pass(gathU, GATHER, g3);
  const smU = { ...U, tG: traceU.tG, tC: traceU.tC, tE: tx(), tS: tx(), gap: { value: 1 }, even: { value: 0 } }, smooth = pass(smU, SMOOTH, g3);
  // ---------- Was wo liegt: Richtung, Tiefe, Bewegung, Art der Fläche ----------
  const tick = { value: 0 }, gmats = new Map(), gmat = (code, side, wall, gone) => { const id = [code, side, wall, gone ? gone.uid ||= ++uid : 0].join(); let m = gmats.get(id); if (m) return m;
    m = new THREE.ShaderMaterial({ ...g3, side, defines: { ...(wall ? { WALL: 1 } : {}), ...(code === 2 ? { SHELL: 1 } : {}), ...(code === 2.5 ? { GROUND: 1 } : {}) }, uniforms: { ...rooms.U, code: { value: code }, tick, gone: gone || { value: 0 }, ...boxes }, vertexShader: `out vec3 vN,vP,vM; uniform float tick;
      #ifdef USE_INSTANCING
        in vec3 aVel;
      #endif
      void main(){ mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=m*instanceMatrix; vM=aVel*tick;
      #else
        vM=vec3(0.);
      #endif
      vec4 w=m*vec4(position,1.); vP=w.xyz; vN=mat3(m)*(normal/max(vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)),1e-8)); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `layout(location=0) out vec4 a; layout(location=1) out vec4 b; in vec3 vN,vP,vM; uniform float code,gone; uniform vec3 wO,wU,wV,wN,R0,R1; uniform vec4 area[12]; uniform int areas; float bx(vec4 b){ vec2 q=abs(vP.xz-b.xy)-b.zw; return length(max(q,0.)); }
      void main(){ if(gone>.004&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<gone) discard; float k=code;
      #ifdef WALL
        { vec3 l=vP-wO; vec2 w=vec2(dot(l,wU)/dot(wU,wU),dot(l,wV)/dot(wV,wV)); if(abs(dot(l,wN))<.02&&w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.) discard; }
      #endif
      #ifdef SHELL
        if(vP.x<R0.x-.004||vP.x>R1.x+.004||vP.z>R1.z) k=0.;
      #endif
      #ifdef GROUND
        float d=1e3; for(int i=0;i<12;i++){ if(i>=areas) break; d=min(d,bx(area[i])); } if(d>1.7) k=0.;
      #endif
        a=vec4(normalize(vN)*(gl_FrontFacing?1.:-1.),1./gl_FragCoord.w); b=vec4(vM,k); }` }); gmats.set(id, m); return m; }; let uid = 0;
  const swap = [];
  let inRoom = false; const dress = o => { const m = o.material; if (!o.isMesh || !m) return; let g = null; const u = m.userData;
    if (o.userData.name !== undefined) { const k = mat(o.userData.name); g = k === 'glass' ? null : gmat(k === 'chrome' ? 0 : 1 + (k === 'paint' && !inRoom ? GLANZ : M[k].roughness), m.side); }
    else if (o === floor) g = gmat(2.5, THREE.FrontSide); else if (u.own) g = gmat(m.defines.PLAIN ? 0 : 2, m.side, m.defines.WALL ? 1 : 0);
    else if (u.gone && !m.transparent) { const k = o.userData.ray || 0; g = gmat(k && !m.defines.PLAIN ? 3 + k : 0, m.side, 0, u.gone); } else if (!m.transparent) g = gmat(0, m.side);
    swap.push([o, m, o.visible]); if (g) o.material = g; else o.visible = false; };
  const dressed = (room, run) => { swap.length = 0; inRoom = room; inst.forEach(dress); if (room) rooms.g.traverse(dress); else dress(floor); run(); for (const [o, m, v] of swap) { o.material = m; o.visible = v; } };
  const outline = (cam, room) => dressed(room, () => { const fv = floor.visible; R.setRenderTarget(Gb[0]); R.setClearColor(0, 0); R.clear(); R.render(furniture, cam); if (room) R.render(rooms.g, cam); else { floor.visible = true; R.render(floor, cam); floor.visible = fv; } R.setClearColor(0, 1); });
  /** Diese Materialien vorab übersetzen. Im Zimmer geht das erst, wenn es eingerichtet ist */
  function marks(room, cam) { if (off) return () => true; if (!T) size(); if (room) rooms.things(); let f; const had = new Set(), fresh = o => { const id = o.material.uuid + (o.isInstancedMesh ? o.instanceColor ? 2 : 1 : 0); return !had.has(id) && had.add(id); }; dressed(room, () => { f = make(swap.filter(([o, m]) => o.material !== m && fresh(o)).map(q => q[0]), cam, Gb[0]); }); return f; }

  // ---------- Chrom ----------
  const RAYS = tier ? 8 : 4, most = { value: RAYS } /* so viele Strahlen höchstens je Bildpunkt: gröber gezeichnet weniger, die übrigen kommen aus den nächsten Bildern */, chrome = [false, true].map(room => { const m = patch(new THREE.MeshStandardMaterial({ color: '#d9dbdf', roughness: .17, metalness: 1 })), f = m.onBeforeCompile; m.defines.CHROM = 1; m.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, RU, U, { most }); s.fragmentShader = s.fragmentShader.replace('/*STRAHLEN*/', () => (room ? '#define RAUM\n' + LM : PANELS) + CORE + RND + `\n#define RAYS ${RAYS}\n` + CHROME).replace('/*CHROM*/', () => `if(rayK>0.){ vec3 a=mirrorRays(vW,inverseTransformDirection(geometryViewDir,viewMatrix),inverseTransformDirection(geometryNormal,viewMatrix),.09); radiance=mix(radiance,a,rayK); iblIrradiance=mix(iblIrradiance,a*PI,rayK); ryW=rayK;${room ? '' : ' reflectedLight.directSpecular*=1.-rayK;'} }`); }; m.customProgramCacheKey = () => 'c' + +room; return m; });
  const ready = [false, false], asked = [null, null]; let refused = false;
  /** Programme fürs Studio oder fürs Zimmer im Hintergrund übersetzen. Bis sie fertig sind, bleibt das bisherige Licht. Gibt eine Frage zurück: Sind sie so weit?
   *  Kommt eine Grafikkarte mit einem davon nicht zurecht, bleibt es dabei. */
  function ask(room, cam) {
    const i = +room; if (off) return () => true; if (asked[i]) return asked[i]; if (!T) size(); const dummy = new THREE.InstancedMesh(inst.find((m, k) => mat(names[k]) === 'chrome').geometry, chrome[i], 1); dummy.receiveShadow = true;
    const jobs = [make([trace[i], gath, smooth], quadCam), make(dummy, cam, main, scene), ...(room ? [] : [marks(false, cam)])]; const done = () => { if (gl.isContextLost() || asked[i] !== done) return ready[i] || off; if (!ready[i] && !off && jobs.every(f => f())) { if (jobs.every(f => f.fine())) ready[i] = true; else off = refused = true; } return ready[i] || off; }; return asked[i] = done; // Ohne Grafikspeicher (App gewechselt) sieht jedes Programm abgelehnt aus: dann nicht urteilen
  }

  // ---------- Ablauf ----------
  /** Stufen: Anteil der Bildpunkte je Richtung, Strahlensätze, Glättungen, höchste Zahl der Bildpunkte */
  const LEVEL = [[.30, 1, 3, 3.2e5], [.40, 1, 4, 3.2e5], [.50, 1, 4, tier ? 9e5 : 3.2e5], [.50, 2, 4, tier ? 9e5 : 3.6e5], [.72, 1, 4, 1.5e6], [1, 1, 4, 2.4e6]]; let level = 1, off = !able, w = 0, h = 0, fresh = true, last = '', then = 0, forced = false;
  function size() { const f = LEVEL[level][0], k = Math.min(1, Math.sqrt(LEVEL[level][3] / (res.value.x * res.value.y * f * f))); if (!T) { Gb = [pair(1), pair(1)]; T = rt(4, 4, { ...near, depthBuffer: false, type: THREE.UnsignedIntType, format: THREE.RGBAIntegerFormat, internalFormat: 'RGBA32UI' }); H = [pair(), pair()]; S = [pair(), pair()]; fresh = true; } w = Math.max(8, Math.round(res.value.x * f * k)); h = Math.max(8, Math.round(res.value.y * f * k)); }
  /** Erst beim Beschreiben auf die neue Größe bringen: Das letzte Bild bleibt lesbar, darum rauscht es beim Wechsel der Stufe nicht */
  const fit = t => { if (t.width !== w || t.height !== h) t.setSize(w, h); };
  const eye = (cam, C, B, X, Y) => { const e = cam.projectionMatrix.elements, m = cam.matrixWorld.elements, x0 = (-1 + e[8]) / e[0], y0 = (-1 + e[9]) / e[5]; C.setFromMatrixPosition(cam.matrixWorld); B.set(m[0] * x0 + m[4] * y0 - m[8], m[1] * x0 + m[5] * y0 - m[9], m[2] * x0 + m[6] * y0 - m[10]); X.set(m[0], m[1], m[2]).multiplyScalar(2 / e[0]); Y.set(m[4], m[5], m[6]).multiplyScalar(2 / e[5]); };
  const prev = m4().value, now = m4().value, before = new Float32Array(16); let fade = 0, age = 0;
  /** Hat sich etwas von der Einrichtung bewegt, ist verschwunden oder dazugekommen? */
  const shifted = () => { let any = false; for (const q of props) { const o = q[0], p = o.position, on = o.visible && (o.userData.gone || 0) <= .5, w = q[3] ||= [9, 9, 9, 9, 9, 0], v = [p.x, p.y, p.z, o.rotation.y, o.scale.x, +on]; if (v.some((x, i) => Math.abs(x - w[i]) > .003)) { q[3] = v; any = true; } } return any; };
  /** Zu langsam? Dann weniger Bildpunkte, zuletzt aus. Hilft das nicht, kommt die alte Stufe zurück (tempo.js). Die ersten Bilder nach dem Übersetzen und nach einem Größenwechsel zählen nicht. */
  const speed = tempo({ level, max: tier ? 5 : 3, slow: tier ? 25 : 30, quick: tier ? 18.3 : 30 }), grain = feinheit(), begun = [false, false]; let spent = 0, out = false, sized = 0, set = 0, sparse = 5;
  function pace(t, i, rest) { const d = then ? t - then - spent : 0, n = res.value.x * res.value.y; then = t; spent = 0; if (forced) return 0; if (!begun[i]) { begun[i] = true; speed.settle(1, 1500); grain.settle(1500); } if (n !== sized) { sized = n; speed.settle(); grain.settle(); }
    // Zu langsam: erst die feinsten Stufen des Lichts aufgeben, dann gröber zeichnen, das sieht man am wenigsten, und erst danach das Licht verringern. Solange gröber gezeichnet wird, wird das Licht nicht feiner
    const own = !i && tier, coarse = own && !out && level < 2; lage.an = own; if (coarse) { const k = grain.k; if (grain.feed(d, t, rest) !== k) speed.settle(); } const open = lage.offen = coarse && !grain.end; if (open && grain.k < 1) return d / 1e3;
    const l = speed.feed(d, t, rest && (!own || out || grain.k === 1), open); out = l < 0; if (!out) level = l; return d / 1e3; }
  /** Vor dem Hauptbild aufrufen. Gibt zurück, ob verfolgtes Licht bereitsteht.
   *  s: { ok, room, day, style, env, hull, rest: Möbel in Ruhe, dt, slow: Tempo der Teile } */
  function step(cam, s) {
    F.rayK.value = 0; lage.an = lage.offen = false; if (off || !s.ok) { fresh = true; fade = then = 0; return false; } size(); const i = +s.room; if (!ready[i]) { ask(s.room, cam)(); if (!ready[i]) { then = 0; return false; } } const real = pace(performance.now(), i, s.rest); if (out) { if (fade > 0) { speed.settle(); fade -= Math.max(s.dt, real) * 3.5; } if (fade <= 0) { fade = 0; fresh = true; return false; } }
    const id = [s.room, s.day, s.style].join(); U.dayK.value = s.day ? 1 : 0; F.rayD.value = s.room && s.day ? 0 : 1; F.atelier.value = s.room ? 0 : 1; if (id !== last) { last = id; fresh = true; was.forEach(q => { q.n = -1; }); } if (s.room) gather(4); const moved = [changed(), s.room && grown, s.room && shifted()].some(Boolean); if (s.room && grown || fade < 1) age = 0; else age++; const more = s.room && grown; if (s.room) grown = false; if (moved || fresh) collect(s.room, s.day);
    U.shT.value = key.shadow.map?.depthTexture || null; U.shB.value = key.shadow.bias; U.frame.value++;
    if (s.room) { U.hull.value.set(Math.max(.19, s.hull[6] || 0) + .35, Math.min(s.hull[4] + .28, rooms.U.R1.value.y - .1)); const q = rooms.sky.uniforms; U.skM.value = q.map.value; U.skK.value.set(q.raw.value, q.haze.value, q.bright.value); }
    else panels.place(s.hull, s.yaw, s.pitch, s.dayV, fresh ? 1e3 : s.dt);
    now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let turn = 0; now.elements.forEach((v, j) => { turn = Math.max(turn, Math.abs(v - before[j])); before[j] = v; }); U.hV.value.copy(prev); [Gb[0], Gb[1]] = [Gb[1], Gb[0]]; [H[0], H[1]] = [H[1], H[0]];
    gathU.pC.value.copy(U.eC.value); gathU.pB.value.copy(U.eB.value); gathU.pX.value.copy(U.eX.value); gathU.pY.value.copy(U.eY.value); eye(cam, U.eC.value, U.eB.value, U.eX.value, U.eY.value); U.zK.value.set(cam.projectionMatrix.elements[10], cam.projectionMatrix.elements[14]); tick.value = s.dt * s.slow; const old = R.getRenderTarget(), shadows = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; [Gb[0], T, H[0], ...S].forEach(fit); U.rs.value.set(w, h); gathU.prs.value.set(Gb[1].width, Gb[1].height); U.hR.value.copy(gathU.prs.value); if (H[1].width !== Gb[1].width || H[1].height !== Gb[1].height) { H[1].setSize(Gb[1].width, Gb[1].height); fresh = true; } outline(cam, s.room);
    traceU.tG.value = Gb[0].textures[0]; traceU.tC.value = Gb[0].textures[1]; traceU.tD.value = Gb[0].depthTexture; U.hG.value = Gb[1].textures[0]; U.hE.value = H[1].textures[0]; if (fresh) { R.setRenderTarget(H[1]); R.setClearColor(0, 0); R.clear(); R.setClearColor(0, 1); }
    const run = (p, t) => { R.setRenderTarget(t); R.render(p, quadCam); }; traceU.spp.value = LEVEL[level][1]; run(trace[i], T);
    gathU.tP.value = T.texture; gathU.pG.value = Gb[1].textures[0]; gathU.pE.value = H[1].textures[0]; gathU.pS.value = H[1].textures[1]; gathU.cap.value = more ? 4 : moved ? 12 : s.rest ? 200 : 40; gathU.capS.value = turn > .004 ? 14 : gathU.cap.value; run(gath, H[0]);
    smU.even.value = Math.max(.11, .5 * Math.max(0, 1 - w / res.value.x)); let a = H[0]; for (let k = 0; k < LEVEL[level][2]; k++) { const b = S[k & 1]; smU.tE.value = a.textures[0]; smU.tS.value = a.textures[1]; smU.gap.value = 1 << k; run(smooth, b); a = b; }
    F.ryG.value = Gb[0].textures[0]; F.ryE.value = a.textures[0]; F.ryS.value = a.textures[1]; F.ryR.value.set(w, h, w / res.value.x, h / res.value.y); U.hG.value = Gb[0].textures[0]; U.hE.value = H[0].textures[0]; U.hR.value.set(w, h); U.hV.value.copy(now); prev.copy(now); F.rayK.value = fade = out ? fade : Math.min(1, fade + s.dt * 3.5); fresh = false; R.setRenderTarget(old); R.shadowMap.autoUpdate = shadows; return true;
  }
  /** Fürs Hauptbild: Chrom gegen das spiegelnde tauschen und wieder zurück */
  const shiny = inst.filter((m, k) => mat(names[k]) === 'chrome'), wear = (on, room) => { for (const m of shiny) m.material = on ? chrome[+room] : M.chrome; };
  return { step, wear, ask, marks, /** Anteil der Bildpunkte je Richtung für die Bauansicht, siehe feinheit.js */ get fine() { return set || (tier ? grain.k : 1); }, set fine(k) { set = k; }, /** So viele Bildpunkte hat das Hauptbild: Danach richtet sich, welche Stelle des Lichts zu welchem gehört */ share(a, b) { F.ryR.value.z = w / a; F.ryR.value.w = h / b; most.value = a < res.value.x ? sparse : RAYS; }, get sparse() { return sparse; }, set sparse(n) { sparse = n; }, gather, /** Rechenzeit, die nicht am Licht liegt, zählt beim Tempo nicht mit */ idle(ms) { spent += ms; }, /** Dieses Bild fällt aus */ hold() { then = 0; }, panels, form, U, F, get depth() { return Gb[0]?.textures[0]; }, get drift() { return Gb[0]?.textures[1]; },
    /** Möbel und Kamera sind zusammen um dz gerückt: Was schon gesammelt ist, rückt mit */ move(dz) { prev.multiply(new THREE.Matrix4().makeTranslation(0, 0, -dz)); U.eC.value.z += dz; panels.move(dz); }, get able() { return able; }, /** So viele Bilder lang steht das Licht schon: 0, solange es einblendet oder Einrichtung dazukommt */ get age() { return age; }, get off() { return off || out && fade <= 0; }, set off(v) { off = v || !able; fresh = true; }, get level() { return level; }, set level(v) { level = v; forced = true; }, get ready() { return ready; }, get stats() { return { np, nn, w, h, ms: speed.ms, level: out ? -1 : level }; }, reset() { if (refused) off = !able; refused = false; asked.fill(null); ready.fill(false); fresh = true; tree.needsUpdate = true; }, debug: { trace, T: () => T, H: () => H, S: () => S, G: () => Gb } };
}
