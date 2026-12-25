// Oberflächen für die Räume: Holz, Putz, Beton, Terrazzo, Stoff.
// Nichts davon wird geladen. Jede Kachel entsteht beim Öffnen auf der Grafikkarte aus Rauschen und Maßen in Metern.
import * as THREE from 'three';

const NOISE = `
  uint hh(uvec2 q){ q=q*1664525u+1013904223u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; return q.x; }
  float h1(ivec2 p){ return float(hh(uvec2(p))>>8u)/16777216.; }
  float vn(vec2 p){ ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+ivec2(1,0)),f.x),mix(h1(i+ivec2(0,1)),h1(i+ivec2(1,1)),f.x),f.y); }
  int wr(int a,int n){ return ((a%n)+n)%n; }
  // Rauschen, das an den Kachelrändern zusammenpasst: n Zellen je Kachel
  float pn(vec2 u,ivec2 n,int s){ vec2 p=u*vec2(n); ivec2 i=ivec2(floor(p)); vec2 f=p-vec2(i); f=f*f*f*(f*(f*6.-15.)+10.); int a=wr(i.x,n.x),b=wr(i.x+1,n.x),c=wr(i.y,n.y),d=wr(i.y+1,n.y); ivec2 o=ivec2(s*137,s*71);
    return mix(mix(h1(ivec2(a,c)+o),h1(ivec2(b,c)+o),f.x),mix(h1(ivec2(a,d)+o),h1(ivec2(b,d)+o),f.x),f.y); }
  float fb(vec2 u,ivec2 n,int s,int o){ float a=.5,r=0.,w=0.; for(int k=0;k<o;k++){ r+=a*pn(u,n,s+k); w+=a; a*=.5; n*=2; } return r/w; }
  // Zellen: Abstand zum nächsten Punkt, zum Rand und Nummer
  vec3 cell(vec2 u,ivec2 n,int s){ vec2 p=u*vec2(n); ivec2 i=ivec2(floor(p)); float a=9.,b=9.; float id=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){ ivec2 q=i+ivec2(x,y), w=ivec2(wr(q.x,n.x),wr(q.y,n.y))+s*ivec2(91,57); vec2 c=vec2(q)+vec2(h1(w),h1(w+ivec2(311,17))); float d=length(c-p); if(d<a){ b=a; a=d; id=h1(w+ivec2(7,531)); } else b=min(b,d); } return vec3(a,b-a,id); }`;

const SURFACE = NOISE + `
  // Holz: Brett aus einem Stamm geschnitten. p.x quer, p.y längs (m). Die Jahresringe laufen schräg durch die Schnittfläche, so entstehen die Bögen der Maserung.
  vec4 wood(vec2 p,int id){
    float r0=h1(ivec2(id,1)),r1=h1(ivec2(id,2)),r2=h1(ivec2(id,3)),r3=h1(ivec2(id,4)); vec2 o=vec2(r0,r1)*97.;
    float d=.012+.10*r2+p.y*(r3-.5)*.075+.016*(vn(vec2(p.y*1.7,o.x))-.5), x=p.x+(r0-.5)*.15+.010*(vn(vec2(p.y*2.1+o.y,p.x*8.+o.x))-.5);
    float rad=length(vec2(x,d))+.0040*(vn(vec2(p.x*46.,p.y*3.1)+o)-.5), w=mix(.0034,.0068,r1), g=rad/w, f=fract(g), late=smoothstep(.15,.92,f)*(1.-smoothstep(.93,1.,f))*(.45+.55*h1(ivec2(int(g),id)));
    float fib=vn(vec2(p.x*230.,p.y*7.)+o), pore=smoothstep(.66,.98,vn(vec2(p.x*225.,p.y*26.)+o.yx))*(1.-late*.5), big=vn(vec2(p.x*10.,p.y*1.2)+o);
    vec3 c=mix(c0,c1,clamp(late*.55+(fib-.5)*.34+(big-.5)*.42+.10,0.,1.)); c*=1.-pore*.17; c*=1.+(r2-.5)*.26; c=mix(c,c*vec3(1.05,.985,.90),r3);
    return vec4(c,-pore*.35-late*.12); }
  // Dielen mit zwei Brettern je Reihe
  vec4 boards(vec2 p,float w){ int n=int(round(ts.x/w)); float xi=p.x/ts.x*float(n), lx=fract(xi)*w; int id=wr(int(floor(xi)),n)*2+5; vec4 q=wood(vec2(lx-.5*w,p.y),id); float e=min(lx,w-lx); q.rgb*=1.-smoothstep(.0075,.0015,e)*.78; q.a=q.a*.25-smoothstep(.0085,.0015,e)*4.+(lx/w-.5)*(h1(ivec2(id,8))-.5)*.8; return q; }
  vec4 planks(vec2 p,float w,float gapK){ int n=int(round(ts.x/w)); float xi=p.x/ts.x*float(n), lx=fract(xi)*w; int i=wr(int(floor(xi)),n); float j=h1(ivec2(i,11))*ts.y, y=mod(p.y-j,ts.y), s=ts.y*mix(.36,.64,h1(ivec2(i,12))), len=s; int id=i*2+3; if(y>s){ y-=s; len=ts.y-s; id++; }
    vec4 q=wood(vec2(lx-.5*w,y),id); float e=min(min(lx,w-lx),min(y,len-y)), gap=smoothstep(.0021,.0006,e), bev=smoothstep(.0045,.0,e);
    return vec4(q.rgb*(1.-.80*gap*gapK)*(1.-.12*bev),q.a*.25-bev*1.1-gap*2.2+(lx/w-.5)*(h1(ivec2(id,8))-.5)*1.1); }
  // Fischgrät: Stäbe w breit, 6 w lang
  vec4 bones(vec2 p,float w){ const float n=6.; float k=floor(ts.x/w+.5); vec2 q=p/w, f=floor(q); float a=mod(q.x-f.y,2.*n); vec2 l; int id; if(a<n){ l=vec2(fract(q.y),a); id=wr(int(floor((q.x-f.y)/(2.*n)+.001)*2.*n+f.y),int(k))*131+wr(int(f.y),int(k))*7+1; } else { a=mod(q.y-f.x-1.,2.*n); l=vec2(fract(q.x),a); id=wr(int(f.x),int(k))*113+wr(int(floor((q.y-f.x-1.)/(2.*n)+.001)*2.*n+f.x),int(k))*11+2; }
    l*=w; vec4 c=wood(vec2(l.x-.5*w,l.y),id); float e=min(min(l.x,w-l.x),min(l.y,n*w-l.y)), gap=smoothstep(.0016,.0005,e), bev=smoothstep(.0036,0.,e);
    return vec4(c.rgb*(1.-.75*gap)*(1.-.14*bev),c.a*.25-bev-gap*2.+(l.x/w-.5)*(h1(ivec2(id,8))-.5)*1.2); }
  vec4 plaster(vec2 u,vec2 p){ vec2 w=vec2(fb(u,ivec2(3),1,3),fb(u,ivec2(3),5,3)); float a=fb(u+w*.32,ivec2(4,5),9,5), b=fb(u+w.yx*.10,ivec2(17,9),15,4), g=fb(u,ivec2(150),21,3), t=smoothstep(.38,.74,a);
    return vec4(mix(c0,c1,clamp((t-.5)*.9*k.x+.5+(b-.5)*.8*k.x,0.,1.))*(1.+(g-.5)*.05),(b-.5)*1.4*k.y+(g-.5)*.8*k.y); }
  // Sichtbeton: glatte Schaltafeln mit Fugen, Ankerlöchern und Luftporen
  vec4 concrete(vec2 u,vec2 p){ vec2 w=vec2(fb(u,ivec2(3),1,3),fb(u,ivec2(3),5,3)); float a=fb(u+w*.22,ivec2(4,4),9,5), b=fb(u,ivec2(26,22),15,4), g=fb(u,ivec2(210),21,3), v=fb(u,ivec2(40,3),31,3);
    vec3 c=mix(c1,c0,clamp(.5+(a-.5)*1.5+(b-.5)*.55+(v-.5)*.30,0.,1.))*(1.+(g-.5)*.10); float h=(b-.5)*.5+(g-.5)*.5;
    vec3 q=cell(u,ivec2(92,69),41); float r=q.z<.11?mix(.04,.20,q.z/.11):0., pit=smoothstep(r,r*.55,q.x)*step(.02,r); c*=1.-pit*.45; h-=pit*1.6;
    vec2 s=k.xy, m=mod(p,s), e2=min(m,s-m); float e=min(e2.x,e2.y), jo=smoothstep(.0035,.0012,e); int id=wr(int(floor(p.x/s.x)),8)*17+wr(int(floor(p.y/s.y)),8); c*=1.+(h1(ivec2(id,3))-.5)*.13; c*=1.-jo*.55; c*=1.-smoothstep(.05,0.,e)*.05; h-=jo*3.;
    if(k.z>.5){ vec2 z=abs(abs(m-s*.5)-s*vec2(.25,.29)); float d=length(z), ho=smoothstep(.0145,.0130,d); c*=1.-ho*(.62+.25*smoothstep(.013,.0,d)); h-=ho*3.4; c*=1.-smoothstep(.030,.014,d)*.07; }
    return vec4(c,h); }
  vec4 terrazzo(vec2 u){ vec3 b=c0*(.94+.12*fb(u,ivec2(6),3,4))*(.97+.06*vn(u*900.)); float h=0.; vec4 o=vec4(b,0.); for(int i=0;i<3;i++){ vec3 q=cell(u,ivec2(i==0?58:i==1?120:230),50+i); float th=h1(ivec2(int(q.z*9999.),i)), m=smoothstep(.05,.12,q.y)*step(th,i==0?.075:i==1?.13:.20); float t=fract(q.z*7.31);
      vec3 c=t<.34?mix(c1,c0,.25):t<.50?mix(k3,c0,.3):t<.78?vec3(.84,.81,.76):t<.88?vec3(.26,.25,.25):c0*.66; c*=.86+.28*fract(q.z*31.7); o.rgb=mix(o.rgb,c,m*(i==0?.80:.72)); } return o; }
  // Teppich: dicke Schlaufen in Reihen
  vec4 knit(vec2 u,vec2 p){ vec2 n=round(ts/vec2(.020,.011)); vec2 q=u*n; float r=floor(q.y); q.x+=mod(r,2.)*.5+ (pn(u,ivec2(14),3)-.5)*.8; ivec2 i=ivec2(wr(int(floor(q.x)),int(n.x)),wr(int(r),int(n.y))); vec2 f=fract(vec2(q.x,q.y))-.5; float t=h1(i), d=length(f*vec2(.86,1.)*(1.+.25*t)), h=sqrt(max(0.,1.-d*d*3.1)); float fi=vn(vec2(u*n*vec2(3.,9.)));
    vec3 c=mix(c0,c1,t*.55+(1.-h)*.55)*(.70+.30*h)*(.90+.20*fi); return vec4(c,h*2.2+(t-.5)*.9+fi*.3); }`;

/** Art der Oberfläche: Rechnung (u: Kachel 0 bis 1, p: Meter), Kachel in m */
const KIND = { plaster: ['plaster(u,p)', 2.6, 2.6], planks: ['planks(p,k.x,1.)', 2.28, 2.6], bones: ['bones(p,k.x)', 2.16, 2.16], concrete: ['concrete(u,p)', 3.6, 2.7], terrazzo: ['terrazzo(u)', 1.6, 1.6], knit: ['knit(u,p)', .8, .8], panel: ['boards(p,k.x)', 1.44, 2.6] };

/** Rechnet Farbe (Wurzel gespeichert, spart Streifen im Dunkeln) und Relief einer Oberfläche. */
export function createSurfaces(R) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vs = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', u = { ts: { value: new THREE.Vector2() }, c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, k: { value: new THREE.Vector3() }, k3: { value: new THREE.Color() } };
  const quad = (uniforms, f) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader: 'precision highp float; varying vec2 vUv;\n' + f, depthTest: false, depthWrite: false })); m.frustumCulled = false; s.add(m); s.u = uniforms; return s; };
  // Jede Art hat ihr eigenes kleines Programm. In einem gemeinsamen müsste Windows für einen einzigen Boden alle sieben übersetzen, das dauerte dort fast vier Sekunden
  const pens = {}, pen = k => pens[k] ||= quad(u, `uniform vec2 ts; uniform vec3 c0,c1,k,k3;` + SURFACE + ` void main(){ vec2 u=vUv, p=u*ts; gl_FragColor=${KIND[k][0]}; }`);
  const split = quad({ t: { value: null }, ts: u.ts, q: { value: 0 } }, `uniform sampler2D t; uniform vec2 ts; uniform float q; void main(){ vec4 a=texture2D(t,vUv); if(q<.5){ gl_FragColor=vec4(sqrt(clamp(a.rgb,0.,1.)),1.); return; }
    vec2 e=1./vec2(textureSize(t,0)), m=ts*e; float x=texture2D(t,vUv+vec2(e.x,0.)).a-texture2D(t,vUv-vec2(e.x,0.)).a, y=texture2D(t,vUv+vec2(0.,e.y)).a-texture2D(t,vUv-vec2(0.,e.y)).a; vec3 n=normalize(vec3(-vec2(x,y)*.0011/(2.*m),1.)); gl_FragColor=vec4(n.xy*.5+.5,clamp(a.a*.25+.5,0.,1.),1.); }`);
  const target = (type, mip, size) => { const t = new THREE.WebGLRenderTarget(size, size, { type, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: mip, minFilter: mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter }); t.texture.anisotropy = mip ? 8 : 1; return t; };
  /** d: { k: 'planks', c0, c1, f: [..], tone } */
  const paint = (d, size = 1024) => { const old = R.getRenderTarget(), [, w, h] = KIND[d.k], tmp = target(THREE.HalfFloatType, false, size), map = target(THREE.UnsignedByteType, true, size), nrm = target(THREE.UnsignedByteType, true, size);
    u.ts.value.set(w, h); u.c0.value.set(d.c0); u.c1.value.set(d.c1 || d.c0); u.k.value.set(...(d.f || [1, 1, 0])); u.k3.value.set(d.c2 || d.c1 || d.c0);
    R.setRenderTarget(tmp); R.render(pen(d.k), cam); split.u.t.value = tmp.texture; split.u.q.value = 0; R.setRenderTarget(map); R.render(split, cam); split.u.q.value = 1; R.setRenderTarget(nrm); R.render(split, cam); R.setRenderTarget(old); tmp.dispose();
    return { map: map.texture, nrm: nrm.texture, w, h, free() { map.dispose(); nrm.dispose(); } }; };
  /** Was für eine Art gezeichnet wird, zum Übersetzen vorab */
  paint.pens = k => [pen(k), split]; return paint;
}

/** Feinschichten für die Nähe, kachelnd. rg: Neigung, b: Helligkeit. 0 Körnung einer Farbrolle, 1 Holzfasern entlang x, 2 Leinwandbindung. Mit Pausen dazwischen, sonst steht das Bild */
export function* createFine() {
  const N = 256, M = N - 1; let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const blur = (a, r, dx) => { const o = new Float32Array(N * N), s = dx ? 1 : N, z = dx ? N : 1; for (let j = 0; j < N * z; j += z) { let t = 0; for (let k = -r; k <= r; k++) t += a[j + (k & M) * s]; for (let i = 0; i < N; i++) { o[j + i * s] = t; t += a[j + (i + r + 1 & M) * s] - a[j + (i - r & M) * s]; } } return o; }; // gleitende Summe, kreisförmig
  const noise = (rx, ry) => { let a = new Float32Array(N * N).map(rnd); for (let i = 0; i < 2; i++) { if (rx) a = blur(a, rx, 1); if (ry) a = blur(a, ry, 0); } let m = 0, v = 0; for (const t of a) m += t; m /= a.length; for (const t of a) v += (t - m) * (t - m); v = Math.sqrt(v / a.length) || 1; return a.map(t => (t - m) / v); };
  const gx = Array.from({ length: 32 }, rnd), gy = Array.from({ length: 32 }, rnd), fuzz = noise(1, 1), all = []; yield;
  const weave = new Float32Array(N * N).map((_, i) => { const x = i & M, y = i >> 8, a = Math.cos(((x & 7) + .5) / 8 * Math.PI - Math.PI / 2), b = Math.cos(((y & 7) + .5) / 8 * Math.PI - Math.PI / 2), up = (x >> 3) + (y >> 3) & 1; return (up ? b * (.55 + .45 * a) * (.7 + .6 * gy[y >> 3]) : a * (.55 + .45 * b) * (.7 + .6 * gx[x >> 3])) * 2.6 - 1.5 + fuzz[i] * .35; });
  for (const [k, ...l] of [[1.1, [.55, 2, 2], [.45, 5, 5], [.30, 1, 1]], [.9, [.55, 14, 0], [.45, 9, 1], [.35, 20, 3]], [.8]]) { const h = l.length ? new Float32Array(N * N) : weave; for (const [w, rx, ry] of l) { const a = noise(rx, ry); for (let i = 0; i < h.length; i++) h[i] += w * a[i]; yield; } const d = new Uint8Array(N * N * 4), q = v => Math.max(0, Math.min(255, v * 127.5 + 127.5)); for (let i = 0; i < N * N; i++) { const x = i & M, y = i >> 8; d[i * 4] = q((h[y * N + (x - 1 & M)] - h[y * N + (x + 1 & M)]) * k); d[i * 4 + 1] = q((h[(y - 1 & M) * N + x] - h[(y + 1 & M) * N + x]) * k); d[i * 4 + 2] = q(h[i] * .34); d[i * 4 + 3] = 255; }
    const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; all.push(t); yield; }
  return all;
}
