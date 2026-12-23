// Räume: echte Zimmer mit Rückwand, Seitenwänden, Decke, Boden und Fenster.
// Das Licht ist nicht aufgemalt. Eine kleine Lichtkarte (Wände, Boden, Decke) sammelt auf der Grafikkarte Bild für Bild ein, was vom Fenster,
// von den Leuchten und von allen anderen Flächen ankommt, auch vom Möbel. Landet ein Modul, ändert sich das Licht im Zimmer mit.
import * as THREE from 'three'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createSurfaces } from './textures.js'; import { STYLES, picture, garden } from './styles.js'; import { grow, veins, pot, POT } from './plants.js';

const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, ZW = -.30, PI = Math.PI;
const WHITE = new THREE.Color(1, 1, 1), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Flächen: 0 Boden, 1 Rückwand, 2 links, 3 rechts, 4 Decke, 5 vorn. Jede hat ihr Feld in der Lichtkarte. */
const PU = 'uniform vec3 wO,wU,wV,wN,sunP; uniform vec4 wG; uniform vec2 wind; uniform float leafK; uniform sampler2D leafT;', LIB = PU + `
  uniform vec3 R0,R1,sunC; uniform vec2 hp; uniform sampler2D lm;
  const vec4 AT[6]=vec4[6](vec4(0.,0.,.375,.75),vec4(.375,0.,.375,.5),vec4(.75,0.,.25,.5),vec4(.75,.5,.25,.5),vec4(0.,.75,.375,.25),vec4(.375,.5,.375,.25));
  vec3 lmAt(vec3 p,int f){ vec3 q=(p-R0)/(R1-R0); vec2 u=f==0||f==4?q.xz:f==1||f==5?q.xy:q.zy; vec4 a=AT[f]; return texture2D(lm,a.xy+clamp(u*a.zw,hp,a.zw-hp)).rgb; }`;
/** Wie viel Sonne kommt bei p an? Der Strahl geht zurück durchs Fenster: Rahmen, Sprossen, Laub davor. Je länger der Weg, desto weicher die Kante. */
const PANE = `
  float pane(vec3 p){ vec3 s=sunP-p; float k=dot(wO-p,wN)/dot(s,wN); if(k<=0.||k>1.) return 0.; s*=k; vec3 q=p+s-wO; float lu=length(wU), lv=length(wV), b=length(s)*.009+.004; vec2 l=vec2(lu,lv), m=vec2(dot(q,wU)/lu,dot(q,wV)/lv);
    vec2 e=smoothstep(vec2(-b),vec2(b),min(m,l-m)-wG.w); float o=e.x*e.y; if(o<=0.) return 0.; vec2 c=l/wG.xy, g=abs(fract(m/c+.5)-.5)*c; o*=smoothstep(wG.z-b,wG.z+b,g.x)*smoothstep(wG.z-b,wG.z+b,g.y);
    if(leafK>0.){ float L=log2(max(b*150.,1.)); vec2 w=m*.30+wind; float a=textureLod(leafT,w,L).r*textureLod(leafT,w*1.63+vec2(.37,.61)-wind*1.7,L+.8).r; o*=mix(1.,a,leafK); } return o; }`;

export function createRooms(ctx) {
  const { R, scene, key, lampL, rim, res, mirror, rt, pass, quadCam, geo, tier } = ctx, big = tier ? [512, 256] : [384, 192];
  const lmA = rt(...big, { depthBuffer: false }), lmB = rt(...big, { depthBuffer: false }), leaf = leaves(), surf = createSurfaces(R);
  const U = { R0: { value: new V3(-2.4, 0, ZW) }, R1: { value: new V3(1.9, 2.72, 4.9) }, wO: { value: new V3() }, wU: { value: new V3(0, 0, 1.6) }, wV: { value: new V3(0, 2, 0) }, wN: { value: new V3(1, 0, 0) }, wG: { value: new V4(2, 3, .02, .02) }, sunP: { value: new V3(-9, 6, 9) }, sunC: { value: new THREE.Color(0, 0, 0) }, wind: { value: new V2() }, leafK: { value: .8 }, leafT: { value: leaf }, lm: { value: lmA.texture }, hp: { value: new V2(.5 / big[0], .5 / big[1]) }, skyT: { value: new THREE.Color() }, real: { value: 1 }, flip: { value: 1 }, sunOn: { value: 0 }, spot: { value: Array.from({ length: 6 }, () => new V4(0, 0, 0, 0)) } };
  const G = { skyC: { value: new THREE.Color() }, gndC: { value: new THREE.Color() }, lpP: { value: [0, 1, 2].map(() => new V4()) }, lpC: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, lpS: { value: [0, 1, 2].map(() => new V4(1, 1, 1, .5)) }, lpL: { value: [0, 1, 2].map(() => new V3()) }, bx: { value: Array.from({ length: 6 }, () => new V4()) }, by: { value: new Array(6).fill(0) }, bc: { value: Array.from({ length: 6 }, () => new THREE.Color(.5, .5, .5)) }, alb: { value: Array.from({ length: 6 }, () => new THREE.Color(.7, .7, .7)) }, mixK: { value: 1 }, seed: { value: new V2() }, area: { value: 1 } };

  // ---------- Lichtkarte ----------
  const gather = pass({ ...U, ...G }, LIB + PANE + `
    uniform vec3 skyC,gndC,lpC[3],lpL[3],alb[6],bc[6]; uniform vec4 lpP[3],bx[6]; uniform vec4 lpS[3]; uniform vec2 seed; uniform float by[6],mixK,area;
    const vec3 NF[6]=vec3[6](vec3(0.,1.,0.),vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(-1.,0.,0.),vec3(0.,-1.,0.),vec3(0.,0.,-1.));
    // Quader des Möbels: nächster Treffer
    float boxes(vec3 o,vec3 d,float m,out int id,out vec3 n){ id=-1; vec3 inv=1./d; for(int i=0;i<6;i++){ if(by[i]<=0.) break; vec3 a=(vec3(bx[i].x,.045,bx[i].z)-o)*inv, b=(vec3(bx[i].y,by[i],bx[i].w)-o)*inv, l=min(a,b), h=max(a,b); float t0=max(l.x,max(l.y,l.z)), t1=min(h.x,min(h.y,h.z)); if(t0<t1&&t1>1e-4){ float t=t0>1e-4?t0:0.; if(t<m){ m=t; id=i; n=-sign(d)*step(l.yzx,l.xyz)*step(l.zxy,l.xyz); } } } return m; }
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
  let n = 0, cur = lmA, nxt = lmB, q = 0, cold = 0; const LIMIT = 220;
  /** Neu sammeln: Das alte Licht bleibt stehen und geht weich ins neue über */
  const stir = (k = 5) => { n = Math.min(n, k); }, dark = () => { n = 0; cold = 2; };
  function light(times) { if (n >= LIMIT) return; const old = R.getRenderTarget(), z = G.alb.value; for (let i = 0; i < times && n < LIMIT; i++) { q++; G.seed.value.set((q * .754877666) % 1, (q * .569840291) % 1); G.mixK.value = 1 / (n + 1); U.lm.value = cur.texture; R.setRenderTarget(nxt); R.render(gather, quadCam); [cur, nxt] = [nxt, cur]; n++; if (cold && n > 13) { cold--; n = 5; } } U.lm.value = cur.texture; R.setRenderTarget(old); }

  // ---------- Flächen ----------
  const one = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); one.needsUpdate = flat.needsUpdate = true;
  const seen = { value: 1 }, main = { value: new V3() };
  /** Fläche, die ihr Licht aus der Lichtkarte nimmt. o: { face, tile, floor, wall (mit Fensterloch), pic, double } */
  const shell = o => { const own = { tone: { value: new THREE.Color(1, 1, 1) }, mapT: { value: one }, nrmT: { value: flat }, tile: { value: new V3(1, 1, 0) }, relief: { value: 1 }, face: { value: o.face }, gloss: { value: new V3(0, 0, 0) }, thru: { value: 0 } };
    const m = new THREE.ShaderMaterial({ lights: true, side: o.double ? THREE.DoubleSide : THREE.FrontSide, defines: Object.fromEntries(['TILE', 'FLOOR', 'WALL', 'PIC'].filter(k => o[k.toLowerCase()]).map(k => [k, 1])), uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.lights]),
      vertexShader: `#include <common>\n#include <shadowmap_pars_vertex>\nuniform float flip; varying vec3 wP,wM; varying vec2 vUv;
        void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); wM=mat3(modelMatrix)*(normal/max(vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz)),1e-8)); wP=vec3(w.x,w.y*flip,w.z); wM.y*=flip;
        #if NUM_SPOT_LIGHT_COORDS > 0
          vSpotLightCoord[0]=spotLightMatrix[0]*vec4(wP+normalize(wM)*.010,1.);
        #endif
        gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n` + LIB + PANE + `
        uniform vec3 tone,tile,mainP,gloss; uniform sampler2D mapT,nrmT,tM; uniform vec3 skyT; uniform float relief,sunOn,thru,real; uniform int face; uniform vec2 res; uniform vec4 spot[6]; varying vec3 wP,wM; varying vec2 vUv;
        float hs(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
        void main(){ vec3 P=wP, N=normalize(wM), K=vec3(clamp(P.x,R0.x+.004,R1.x-.004),P.yz); float ox=abs(P.x-K.x); // K: Punkt im Zimmer. Hinter einer ausgeblendeten Seitenwand läuft der Boden mit ihrem Licht weiter
        #ifdef WALL
          { vec3 l=P-wO; vec2 w=vec2(dot(l,wU)/dot(wU,wU),dot(l,wV)/dot(wV,wV)); if(abs(dot(l,wN))<.02&&w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.) discard; }
        #endif
          vec3 alb=tone, L=normalize(mainP-P); vec2 nr=vec2(0.); float hi=.5;
        #ifdef TILE
          { vec2 m=face==0||face==4?P.xz:face==1||face==5?P.xy:P.zy, lt=face==0||face==4?L.xz:face==1||face==5?L.xy:L.zy; float c=cos(tile.z), s=sin(tile.z); m=mat2(c,-s,s,c)*m; vec3 a=texture2D(mapT,m*tile.xy).rgb, b=texture2D(nrmT,m*tile.xy).xyz; alb*=a*a; nr=(b.xy*2.-1.)*mat2(c,-s,s,c); hi=b.z; }
        #endif
        #ifdef PIC
          { vec3 a=texture2D(mapT,vUv).rgb; alb*=a; }
        #endif
          vec3 NF=face==0?vec3(0.,1.,0.):face==1?vec3(0.,0.,1.):face==2?vec3(1.,0.,0.):face==3?vec3(-1.,0.,0.):face==4?vec3(0.,-1.,0.):vec3(0.,0.,-1.), TX=abs(NF.x)>.5?vec3(0.,0.,1.):vec3(1.,0.,0.), TY=abs(NF.y)>.5?vec3(0.,0.,1.):vec3(0.,1.,0.), Nd=normalize(N+(TX*nr.x+TY*nr.y)*relief);
          vec3 E=lmAt(K,face)/(1.+ox*.22); float turn=dot(N,NF); E*=mix(1.+.55*dot(N,L),1.,clamp(turn,0.,1.))*max(.35,1.+(dot(Nd,L)-dot(N,L))*.9);
        #ifdef FLOOR
          for(int i=0;i<6;i++){ vec4 s=spot[i]; if(s.z<=0.) continue; vec2 q=(P.xz-s.xy)/s.zw; E*=1.-.62*exp(-dot(q,q)*1.6); }
        #endif
        #if NUM_SPOT_LIGHT_SHADOWS > 0
          if(sunOn>.01){ vec3 s=normalize(sunP-P); float c=dot(Nd,s); c=mix(max(c,0.),abs(c),thru); if(dot(N,s)>0.||thru>0.){ float o=ox>.006?0.:pane(P); if(o>.002){ SpotLightShadow q=spotLightShadows[0]; o*=getShadow(spotShadowMap[0],q.shadowMapSize,q.shadowIntensity,q.shadowBias,q.shadowRadius,vSpotLightCoord[0]); E+=sunC*(c*o*.3183); } } }
        #endif
          vec3 col=alb*(E+skyT*thru), V=normalize(cameraPosition-P);
        #ifdef FLOOR
          if(gloss.x*real>0.){ vec2 uv=gl_FragCoord.xy/res+nr*gloss.z*vec2(1.,2.2); float a0=hs(gl_FragCoord.xy)*6.28, ru=gloss.y*(1.-.35*hi); vec3 r=vec3(0.); for(int i=0;i<10;i++){ float f=float(i)+.5, d=sqrt(f/10.), a=f*2.4+a0; r+=min(textureLod(tM,uv+vec2(cos(a),sin(a)*2.1)*d*ru,1.+ru*90.).rgb,vec3(4.)); } r/=10.; float F=.035+.90*pow(1.-clamp(V.y,0.,1.),4.2); F*=gloss.x*smoothstep(.12,.5,hi); col=mix(col,r,clamp(F,0.,.9)); }
        #else
          if(gloss.x>0.){ vec3 H=normalize(V+L); col+=E*pow(max(dot(Nd,H),0.),gloss.y)*gloss.x; }
        #endif
          gl_FragColor=vec4(col,1.); }` });
    Object.assign(m.uniforms, own, U, { mainP: main, tM: { value: mirror.texture }, res }); m.userData.own = own; return m; };

  const g = new THREE.Group(); g.visible = false; scene.add(g); const plane = new THREE.PlaneGeometry(1, 1), mk = (geom, m, p = g) => { const o = new THREE.Mesh(geom, m); o.frustumCulled = false; p.add(o); return o; };
  const face = [mk(plane.clone().rotateX(-PI / 2), shell({ face: 0, tile: 1, floor: 1 })), mk(plane, shell({ face: 1, tile: 1, wall: 1 })), mk(plane.clone().rotateY(PI / 2), shell({ face: 2, tile: 1, wall: 1 })), mk(plane.clone().rotateY(-PI / 2), shell({ face: 3, tile: 1, wall: 1 })), mk(plane.clone().rotateX(PI / 2), shell({ face: 4, tile: 1, wall: 1 }))];
  const skirts = [1, 2, 3].map(f => mk(profile(), shell({ face: f }))), side = [new THREE.Group(), new THREE.Group()]; g.add(...side); // Dinge an der linken und rechten Wand
  const win = new THREE.Group(); let frame = [], outside = null; g.add(win);

  let style = null, day = null, S = null, tex = {}, first = true, envT = null, envAt = 0, dirty = true; const T = { flip: false, port: false }, props = new THREE.Group(); g.add(props);
  const col = c => new THREE.Color(c), avg = d => col(d.c0).lerp(col(d.c1 || d.c0), d.k === 'terrazzo' ? .35 : d.k === 'knit' ? .4 : .38);
  /** Stil anziehen, Stück für Stück. Im Leerlauf ein Schritt je Bild, beim Wechsel alles auf einmal. */
  function* outfit(id) {
    style = null; S = STYLES[id]; trash.forEach(m => m.dispose()); trash = []; for (const t of Object.values(tex)) t.free(); tex = {}; const put = (m, d, big) => { const t = tex[JSON.stringify(d)] ||= surf(d, tier || big ? 1024 : 512), o = m.userData.own; o.mapT.value = t.map; o.nrmT.value = t.nrm; o.tile.value.set(1 / t.w, 1 / t.h, d.turn || 0); o.relief.value = d.relief ?? 1; o.gloss.value.set(...(d.gloss || [0, 0, 0])); };
    put(face[0].material, S.floor, 1); yield; put(face[1].material, S.back, 1); yield; put(face[2].material, S.side); put(face[3].material, S.side); yield; put(face[4].material, S.ceil); yield; G.alb.value.forEach((c, i) => c.copy(avg([S.floor, S.back, S.side, S.side, S.ceil, S.side][i]))); skirts.forEach(k => { k.material.userData.own.tone.value.set(S.skirt.c); k.userData.h = S.skirt.h; });
    glaze(); yield; furnish(); first = true; dirty = true; dark(); style = id;
  }
  let todo = null, trash = []; const wear = id => { todo = outfit(id); }, work = all => { while (todo) { if (todo.next().done) todo = null; else if (!all) break; } return !!todo; }, dress = id => { wear(id); work(true); };
  /** Alte Teile weg. Die Materialien bleiben bis zum nächsten Umzug, sonst müssten ihre Programme neu gebaut werden. */
  const clear = p => { p.traverse(o => { if (o.geometry && o.geometry !== plane) o.geometry.dispose(); if (o.material) trash.push(o.material); }); p.clear(); };
  /** Fensterrahmen in Fenster-Koordinaten: x längs der Wand, y hoch, z nach draußen */
  function glaze() { clear(win); win.userData.f = 0; const { w, h, grid: [nx, ny], bar, rim: r, c, deep = .16 } = S.win; U.wG.value.set(nx, ny, bar / 2, r); U.leafK.value = S.win.leaf ?? .85; const box = new THREE.BoxGeometry(1, 1, 1), m = shell({ face: 2 }), rv = shell({ face: 2, double: 1 }); m.userData.own.tone.value.set(c); rv.userData.own.tone.value.set(S.win.reveal || '#efece6').multiplyScalar(2.1); const bar3 = (x, y, a, b, d = .05) => { const o = mk(box, m, win); o.position.set(x, y, deep * .62); o.scale.set(a, b, d); o.castShadow = false; };
    for (let i = 1; i < nx; i++) bar3(w * i / nx, h / 2, bar, h - r * 2, .035); for (let j = 1; j < ny; j++) bar3(w / 2, h * j / ny, w - r * 2, bar, .035); if (r > 0) { bar3(r / 2, h / 2, r, h); bar3(w - r / 2, h / 2, r, h); bar3(w / 2, r / 2, w, r); bar3(w / 2, h - r / 2, w, r); }
    for (const [x, y, a, b, ry, rx] of [[0, h / 2, deep, h, PI / 2, 0], [w, h / 2, deep, h, -PI / 2, 0], [w / 2, 0, w, deep, 0, -PI / 2], [w / 2, h, w, deep, 0, PI / 2]]) { const o = mk(plane, rv, win); o.position.set(x, y, deep / 2); o.scale.set(a, b, 1); o.rotation.set(rx, ry, 0); }
    outside = mk(plane, new THREE.MeshBasicMaterial({ map: garden(day), side: THREE.DoubleSide }), win); outside.position.set(w / 2, h * .55, 2.4); outside.scale.set(w * 4.6, h * 2.3, 1); outside.rotation.y = PI;
    for (const s of S.win.curtain ? [0, 1] : []) { const u = curtain(S.win.curtainW || .5, h + .42), o = mk(u, shell({ face: 2, double: 1 }), win); o.material.userData.own.tone.value.set(S.win.curtain); o.material.userData.own.thru.value = .6; o.position.set(s ? w - .02 : -.40, -.04, -.10); if (s) o.position.x = w - .10; }
  }

  // ---------- Einrichtung ----------
  /** Normale Materialien im Zimmer: Sonne nur dort, wo sie durchs Fenster kommt */
  const sunny = s => {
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
    s.fragmentShader = 'varying vec3 vW; uniform float sunOn;\n' + PU + PANE + '\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
      #if UNROLLED_LOOP_INDEX == 0
        if(sunOn>.5) directLight.color*=pane(vW);
      #endif`).replaceAll('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', `RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #ifdef LEAF
        reflectedLight.directDiffuse+=directLight.color*max(dot(-geometryNormal,directLight.direction),0.)*(material.diffuseColor+.02)*vec3(.22,.28,.06);
      #endif`)); };
  const std = (o, glow) => { const m = new THREE.MeshStandardMaterial(o), gone = m.userData.gone = { value: 0 }; m.onBeforeCompile = s => { sunny(s); s.uniforms.gone = gone; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float gone;\nvoid main() {\n if(gone>.004&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<gone)discard;'); if (glow) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=mix(vec3(.62,.40,.20),vec3(1.),pow(abs(dot(normalize(vNormal),normalize(vViewPosition))),.6));'); }; m.customProgramCacheKey = () => glow ? 'rg' : 'r'; if (glow) glows.push([m, glow]); return m; };
  const put3 = (p, geom, m, x = 0, y = 0, z = 0, sh = true) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; }, lathe = (p, n = 56) => new THREE.LatheGeometry(p.map(q => new V2(...q)), n), rod = (r, h, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 20).translate(0, h / 2, 0);
  let glows = [], lampO = [], art = null, rug = null, plant = null, chair = null, vase = null;
  /** Leuchten. Der Ursprung ist die Lichtquelle, cord reicht zur Decke, foot steht am Boden. */
  const DOME = [[.210, -.062], [.2085, -.050], [.200, -.012], [.184, .026], [.160, .062], [.128, .092], [.092, .114], [.056, .128], [.026, .135], [.022, .168], [0, .170]], DOMEIN = [[.2075, -.061], [.198, -.016], [.181, .022], [.157, .057], [.125, .087], [.090, .108], [0, .122]];
  const LAMP = {
    paper(l) { const o = new THREE.Group(), r = l.r, ribs = 15, pts = []; for (let i = 0; i <= ribs * 6; i++) { const t = i / (ribs * 6), a = (.06 + .88 * t) * PI, k = 1 + .012 * Math.abs(Math.sin(t * ribs * PI)); pts.push([Math.sin(a) * r * k, -Math.cos(a) * r * .94]); } put3(o, lathe(pts, 72), std({ color: '#f4ecdd', roughness: .9, emissive: l.c, side: THREE.DoubleSide }, 7)); if (l.stand) { for (let i = 0; i < 3; i++) { const g = put3(o, rod(.007, .22), std({ color: '#2a211a', roughness: .6 }), Math.cos(i * 2.1) * .09, -r - .10, Math.sin(i * 2.1) * .09); g.rotation.set(Math.sin(i * 2.1) * -.12, 0, Math.cos(i * 2.1) * .12); } o.userData.floor = r + .10; } else o.userData.cord = r * .93; return o; },
    globe(l) { const o = new THREE.Group(); put3(o, new THREE.SphereGeometry(l.r, 48, 32), std({ color: '#fbf8f2', roughness: .16, emissive: '#fff2dd' }, 9)); put3(o, lathe([[0, .05], [.045, .045], [.045, 0], [.02, -.01]]), std({ color: '#d5d7da', metalness: 1, roughness: .2 }), 0, l.r - .02, 0); o.userData.cord = l.r + .02; o.userData.rod = 1; return o; },
    globe2(l) { const o = new THREE.Group(), ch = std({ color: '#d5d7da', metalness: 1, roughness: .2 }); put3(o, new THREE.SphereGeometry(l.r, 48, 32), std({ color: '#fbf8f2', roughness: .16, emissive: '#fff2dd' }, 9)); put3(o, lathe([[.05, 0], [.05, .02], [.016, .03], [.0, .03]]), ch, 0, -l.r - .012, 0); o.userData.stem = [ch, .011, .15, l.r]; return o; },
    floor(l) { const o = new THREE.Group(), wood = std({ color: '#b98d5c', roughness: .55 }); put3(o, lathe([[.15, -.13], [.195, -.13], [.150, .13], [.148, .13], [.192, -.129]]), std({ color: '#f1e6d2', roughness: .95, emissive: l.c, side: THREE.DoubleSide }, 3.4)); put3(o, new THREE.SphereGeometry(.035, 20, 14), std({ color: '#fff', emissive: l.c }, 6), 0, -.02, 0, false); o.userData.stem = [wood, .012, .13, .13]; return o; },
    dome(l, c = '#c8862a', metal = .1, k = 1.15) { const o = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(k); o.add(g); const a = put3(g, lathe(DOME, 64), std({ color: c, roughness: .34, metalness: metal })), inn = lathe(DOMEIN, 64); { const p = inn.attributes.position, q = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + .061) / .183; q.set([1, .74 + .10 * t, .44 + .20 * t].map(v => v * (.42 + 1.05 * t * t)), i * 3); } inn.setAttribute('color', new THREE.BufferAttribute(q, 3)); } const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }); glows.push([m, 1.15, .10]); put3(g, inn, m, 0, 0, 0, false); put3(g, new THREE.SphereGeometry(.05, 28, 18), std({ color: '#fff', emissive: l.c }, 5), 0, 0, 0, false); a.renderOrder = 1; o.userData.cord = .168 * k; return o; },
    mush(l) { const o = LAMP.dome(l, '#7a2f1c', .05, .95); delete o.userData.cord; o.userData.stem = [std({ color: '#5a3620', roughness: .5 }), .013, .14, -.10]; return o; },
    brass(l) { const o = LAMP.dome(l, '#c39a52', 1, 1.05); return o; },
    bar(l) { const o = new THREE.Group(), bk = std({ color: '#17181a', roughness: .5, metalness: .4 }); put3(o, new THREE.BoxGeometry(1.25, .045, .035), bk, 0, .03, 0); put3(o, new THREE.BoxGeometry(1.21, .012, .024), std({ color: '#fff', emissive: l.c }, 6), 0, .003, 0, false); for (const x of [-.56, .56]) { const k = put3(o, rod(.0018, 1), bk, x, .05, 0, false); k.userData.up = 1; } o.userData.wires = 1; return o; },
    slit(l) { const o = new THREE.Group(); put3(o, new THREE.BoxGeometry(.014, 1.9, .014), std({ color: '#fff', emissive: l.c }, 5), 0, 0, 0, false); return o; },
    sconce(l) { const o = new THREE.Group(), br = std({ color: '#c39a52', metalness: 1, roughness: .28, side: THREE.DoubleSide }); put3(o, new THREE.CylinderGeometry(.052, .052, .26, 36, 1, true), br); put3(o, new THREE.SphereGeometry(.036, 24, 16), std({ color: '#fff', emissive: l.c }, 6), 0, 0, 0, false); put3(o, new THREE.BoxGeometry(.05, .16, .12), br, 0, 0, -.10); return o; },
  };
  function furnish() {
    clear(props); glows = []; lampO = []; const F = S.set || {};
    S.lamps.forEach(l => { const o = LAMP[l.t](l), u = o.userData; if (u.cord !== undefined) { const c = put3(o, rod(u.rod ? .006 : .0024, 1), std(u.rod ? { color: '#d5d7da', metalness: 1, roughness: .22 } : { color: '#1c1a18', roughness: .7 }), 0, u.cord, 0, false); c.userData.up = 1; put3(o, lathe([[0, 0], [.05, 0], [.05, -.02], [.0, -.022]]), std({ color: u.rod ? '#d5d7da' : '#efece6', metalness: u.rod ? 1 : 0, roughness: .3 }), 0, 0, 0, false).userData.top = 1; } if (u.stem) { const [m, r, base] = u.stem; put3(o, rod(r, 1), m).userData.down = 1; put3(o, lathe([[0, .020], [base * .92, .018], [base, .010], [base, 0], [0, 0]]), m).userData.base = 1; } props.add(o); lampO.push(o); });
    { art = new THREE.Group(); const fw = .70, fh = .90, fm = shell({ face: 1 }), pm = shell({ face: 1, pic: 1 }), t = picture(S.id); fm.userData.own.tone.value.set(F.frame || '#1a1a1c'); fm.userData.own.gloss.value.set(...(F.frameGloss || [.12, 30, 0])); const e = F.edge || .022, bx = (x, y, w, h) => { const o = mk(new THREE.BoxGeometry(w, h, .032), fm, art); o.position.set(x, y, .016); o.castShadow = true; }; bx(0, fh / 2 - e / 2, fw, e); bx(0, -fh / 2 + e / 2, fw, e); bx(-fw / 2 + e / 2, 0, e, fh - e * 2); bx(fw / 2 - e / 2, 0, e, fh - e * 2); pm.userData.own.mapT.value = t; const c = mk(new THREE.PlaneGeometry(fw - e * 2, fh - e * 2), pm, art); c.position.z = .012; props.add(art); }
    if (F.rug) { const m = shell({ face: 0, tile: 1 }), o = m.userData.own, t = tex[JSON.stringify(F.rug)] ||= surf(F.rug, tier ? 1024 : 512); o.mapT.value = t.map; o.nrmT.value = t.nrm; o.tile.value.set(1 / t.w, 1 / t.h, 0); o.relief.value = 1.3; rug = mk(new RoundedBoxGeometry(1, .018, 1, 3, .008), m, props); rug.receiveShadow = true; } else rug = null;
    { const [kind, tub, c] = F.plant, { h, r } = POT[tub], a = grow(kind), lm = std({ color: F.leaf, map: veins(kind), vertexColors: true, roughness: { rubber: .24, ficus: .42, snake: .40, strel: .44, olive: .62 }[kind], side: THREE.DoubleSide }); lm.defines.LEAF = 1; plant = new THREE.Group(); put3(plant, a.leaf, lm, 0, h - .04); put3(plant, a.wood, std({ color: kind === 'strel' ? '#6f8a4d' : kind === 'olive' ? '#8b7f6d' : '#6e5a42', roughness: .85 }), 0, h - .04);
      const pm = std({ color: c, roughness: tub === 'cube' ? .9 : .62, side: THREE.DoubleSide }); put3(plant, pot(tub), pm); const soil = put3(plant, tub === 'cube' ? new THREE.PlaneGeometry(r * 1.86, r * 1.86, 10, 10).rotateX(-PI / 2) : new THREE.CircleGeometry(r - .015, 40).rotateX(-PI / 2), std({ color: '#2b2019', roughness: 1 }), 0, h - .035); soil.castShadow = false; if (tub === 'legs') for (let i = 0; i < 4; i++) { const x = Math.cos(i * PI / 2 + .78) * r * .66, z = Math.sin(i * PI / 2 + .78) * r * .66, l = put3(plant, rod(.009, .19, .014), std({ color: '#8a5a34', roughness: .55 }), x * 1.25, 0, z * 1.25); l.rotation.set(-z * 1.4, 0, x * 1.4); } props.add(plant); }
    chair = F.chair ? seat(F.chair) : null; if (chair) props.add(chair);
  }
  /** Lounge-Sessel: Holzgestell mit zwei Polstern */
  function seat({ c, wood, metal }) { const o = new THREE.Group(), f = std({ color: c, roughness: .96 }), w = std(metal ? { color: wood, metalness: 1, roughness: .24 } : { color: wood, roughness: .5 }), cu = (a, b, d, r) => { const g = new RoundedBoxGeometry(a, b, d, 6, r), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / a * 2, z = p.getZ(i) / d * 2; p.setY(i, p.getY(i) * (1 + .10 * (1 - x * x) * (1 - z * z))); } g.computeVertexNormals(); return g; };
    const s = put3(o, cu(.62, .15, .62, .06), f, 0, .37, .02); s.rotation.x = -.07; const b = put3(o, cu(.62, .15, .58, .06), f, 0, .66, -.33); b.rotation.x = PI / 2 - .30; const bar = (x0, y0, z0, x1, y1, z1, r = .014) => { const a = new V3(x0, y0, z0), d = new V3(x1, y1, z1).sub(a), m = put3(o, rod(r, d.length(), r * .8), w); m.position.copy(a); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); };
    for (const x of [-.345, .345]) { bar(x, 0, .30, x, .56, .24); bar(x, 0, -.36, x, .52, -.28); bar(x, .56, .27, x, .53, -.34, .016); bar(x, .27, .27, x, .24, -.30, .012); } bar(-.345, .27, .27, .345, .27, .27, .012); bar(-.345, .24, -.30, .345, .24, -.30, .012); return o; }

  let box = [0, 0, 0, 1, 1]; const X3 = new THREE.Color(), MB = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), far = 14;
  const span = b => Math.max(b[4], b[3] - b[0], (b[6] || 0) * 1.3);
  /** Zimmer um das Möbel herum bauen. b: Hülle, port: Handy hochkant. Auf der Fensterseite ist Platz für Leuchte und Sessel, auf der anderen rückt die Wand näher. */
  function layout(b, port, dt, k = 1) {
    const wl = b[8] || 0, wr = b[9] || 0, flip = wl > 0 && !wr, near = port ? .60 : 1.15, wide = port ? 1.55 : 2.05, w = b[3] - b[0], cx = (b[0] + b[3]) / 2, wing = Math.max(wl, wr), a0 = U.R0.value, a1 = U.R1.value, f = first ? 1e3 : 3.2 * k, W = S.win; T.flip = flip; T.port = port;
    const to = [b[0] - (wl ? .11 : flip ? near : wide), b[3] + (wr ? .11 : flip ? wide : near), Math.max(2.72, b[4] + .46), Math.max(port ? 5.6 : 5.2, wing + 3.6)], was = [a0.x, a1.x, a1.y, a1.z]; a0.x = damp(a0.x, to[0], f, dt); a1.x = damp(a1.x, to[1], f, dt); a1.y = damp(a1.y, to[2], f, dt); a1.z = damp(a1.z, to[3], f, dt); a0.z = ZW; box = b;
    if (Math.abs(was[0] - a0.x) + Math.abs(was[1] - a1.x) + Math.abs(was[2] - a1.y) + Math.abs(was[3] - a1.z) > .0015) stir(6);
    const x0 = a0.x, x1 = a1.x, H = a1.y, c = (x0 + x1) / 2, B = x1 - x0; const put = (o, x, y, z, a, h, d) => { o.position.set(x, y, z); o.scale.set(a, h, d); };
    const L = 16, zl = ZW + L / 2, BX = B + 18; put(face[0], c, 0, zl, BX, 1, L); put(face[1], c, H / 2, ZW, BX, H, 1); put(face[2], x0, H / 2, zl, 1, H, L); put(face[3], x1, H / 2, zl, 1, H, L); put(face[4], c, H, zl, BX, 1, L);
    skirts.forEach((o, i) => { put(o, i === 0 ? c : i === 1 ? x0 : x1, 0, i ? zl : ZW, 1, S.skirt.h, i ? L : BX); o.rotation.y = [-PI / 2, 0, PI][i]; });
    // Fenster: links, bei Eckmöbeln links auf der rechten Seite, oder als Lichtschlitz in der Decke
    const zc = Math.max(1.55 + W.w / 2 - .55, wing + .45 + W.w / 2); if (W.top) { U.wO.value.set(x1, H, .30); U.wU.value.set(-B, 0, 0); U.wV.value.set(0, 0, W.h); U.wN.value.set(0, -1, 0); X.set(-1, 0, 0); Y.set(0, 0, 1); Z.set(0, 1, 0); } else { const s = flip ? -1 : 1, h = W.h; U.wO.value.set(flip ? x1 : x0, W.y, zc - s * W.w / 2); U.wU.value.set(0, 0, s * W.w); U.wV.value.set(0, h, 0); U.wN.value.set(s, 0, 0); X.set(0, 0, s); Y.set(0, 1, 0); Z.set(-s, 0, 0); }
    G.area.value = U.wU.value.length() * U.wV.value.length(); win.quaternion.setFromRotationMatrix(MB.makeBasis(X, Y, Z)); win.position.copy(U.wO.value); win.scale.x = W.top ? B : 1; const wf = W.top ? 4 : flip ? 3 : 2; if (win.userData.f !== wf) { win.userData.f = wf; win.traverse(o => { if (o.material?.userData.own) o.material.userData.own.face.value = wf; }); }
    // Sonne steht so tief, dass ihr Licht neben und auf das Möbel fällt
    const q = flip ? -1 : 1, aim = X.set(W.top ? cx + q * .12 : cx + q * (w * .22 + .30), W.top ? .42 : .50, W.top ? .19 : -.05), at = Y.set(0, 0, 0).copy(U.wO.value).addScaledVector(U.wU.value, .5).addScaledVector(U.wV.value, .52); if (W.top) at.x = cx - q * .85; U.sunP.value.copy(at.sub(aim).normalize()).multiplyScalar(far).add(aim);
    S.lamps.forEach((l, i) => { const p = G.lpP.value[i]; const x = l.out ? (flip ? b[3] + l.out : b[0] - l.out) : l.from === 'c' ? cx + q * l.x : l.from === 'far' ? (flip ? x1 - l.x : x0 + l.x) : flip ? x0 + l.x : x1 - l.x; const lift = l.from === 'c' && !l.out ? H - 2.72 : 0; p.set(x, l.y + lift, l.z + (l.from === 'c' && !l.out ? Math.max(0, wing - .4) : 0), l.r); G.lpL.value[i].set(...(l.l || [0, 0, 0])); });
    furnishAt(b, port, dt, f); first = false; return { cx, w, q, wing };
  }
  /** Einrichtung rückt weich mit, wenn das Möbel wächst */
  function furnishAt(b, port, dt, f) {
    const x0 = U.R0.value.x, x1 = U.R1.value.x, H = U.R1.value.y, q = T.flip ? -1 : 1, w = b[3] - b[0], cx = (b[0] + b[3]) / 2, wing = b[6] || 0, F = S.set || {}, sp = U.spot.value, go = (o, x, y, z) => { const p = o.position; p.set(damp(p.x, x, f, dt), damp(p.y, y, f, dt), damp(p.z, z, f, dt)); }, far = d => T.flip ? x1 - d : x0 + d, nearX = T.flip ? x0 : x1; sp.forEach(v => v.set(0, 0, 0, 0)); let k = 0; const spot = (x, z, a, c) => { if (k < 6) sp[k++].set(x, z, a, c); };
    lampO.forEach((o, i) => { const p = G.lpP.value[i], u = o.userData; o.position.set(p.x, p.y, p.z); if (S.lamps[i].t === 'sconce') o.position.z = -.17; if (S.lamps[i].t === 'slit') o.position.set(T.flip ? x0 + .012 : x1 - .012, 1.1, ZW + .012); for (const c of o.children) { const v = c.userData; if (v.up) { const y = u.cord ?? .05; c.position.y = y; c.scale.y = Math.max(.01, H - p.y - y); } if (v.top) c.position.y = H - p.y; if (v.down) { c.position.y = -p.y; c.scale.y = p.y - (u.stem[3] || 0); } if (v.base) c.position.y = -p.y; } if (u.stem) spot(p.x, p.z, u.stem[2] * 1.5, u.stem[2] * 1.5); else if (u.floor) { o.position.y = u.floor; p.y = u.floor; spot(p.x, p.z, .26, .26); } });
    const hi = b[4] > 1.32 || wing && w < 1.9; art.visible = !hi; art.scale.setScalar(port ? .56 : .84); go(art, cx - q * (port ? Math.round(w / .76) % 2 ? .38 : 0 : w * .16), b[4] + (port ? .37 : Math.max(.50, 1.44 - b[4])), ZW + .001);
    if (rug) { const W = Math.min(x1 - x0 - .5, Math.max(1.8, w + .95)), z0 = wing ? wing + .5 : .55; rug.scale.set(W, 1, port ? 1.5 : 1.7); go(rug, wing ? cx + q * .3 : cx - q * .12, .009, z0 + .85); }
    { const gap = Math.abs(nearX - (T.flip ? b[0] : b[3])); const open = Math.abs(far(0) - (T.flip ? b[3] : b[0])) > .5; plant.visible = gap > .5 || open; const s = port ? .82 : 1.02; plant.scale.setScalar(s); if (gap < .5) go(plant, far(port ? .30 : .36), 0, port ? .0 : .06); else go(plant, nearX - q * Math.min(.36, gap * .5), 0, port ? .0 : .06); const v = 1 - (plant.userData.gone || 0); if (plant.visible && v > .02) spot(plant.position.x, plant.position.z, .22 * s * v, .22 * s * v); }
    if (chair) { chair.visible = (!port || w < .9) && x1 - x0 > 3.3; go(chair, far(port ? .5 : .86), 0, wing + 1.62); chair.rotation.y = q * (PI / 2 - .55) * 1; const v = 1 - (chair.userData.gone || 0); if (chair.visible && v > .02) spot(chair.position.x, chair.position.z, .46 * v, .46 * v); }
  }
  /** Licht für das Möbel selbst: dieselbe Sonne, dieselben Leuchten */
  function lamps(b, on, time) {
    const w = (b[3] - b[0]) / 2, cx = (b[0] + b[3]) / 2, r = span(b); U.sunOn.value = on ? 1 : 0; U.wind.value.set(Math.sin(time * .41) * .010 + Math.sin(time * .97) * .004, Math.sin(time * .33 + 1) * .007);
    if (day !== on) { day = on; outside.material.map = garden(on); outside.material.needsUpdate = true; dark(); dirty = true; }
    const [s0, s1, si] = S.sky, [n0, n1, ni] = S.night; G.skyC.value.set(on ? s0 : n0).multiplyScalar(on ? si : ni); G.gndC.value.set(on ? s1 : n1).multiplyScalar(on ? si * .62 : ni * .5); U.sunC.value.set(S.sun[0]).multiplyScalar(on ? S.sun[1] : 0); U.skyT.value.copy(G.skyC.value).multiplyScalar(.13); outside.material.color.setScalar(on ? si * .62 : .55);
    S.lamps.forEach((l, i) => { G.lpC.value[i].set(l.c).lerp(WHITE, .34).multiplyScalar(on ? 0 : l.i); G.lpS.value[i].set(...(l.s || [1, 1, 1, .5])); }); for (let i = S.lamps.length; i < 3; i++) G.lpC.value[i].setRGB(0, 0, 0);
    const p = on ? U.sunP.value : G.lpP.value[0], d = key.target.position.set(cx, b[4] * .45, (b[6] || 0) / 2 + .1).distanceTo(X.set(p.x, p.y, p.z)); key.position.copy(X); key.target.updateMatrixWorld(); key.angle = Math.min(1.2, Math.atan((on ? r * .62 + 1.55 : r * .75 + .8) / d)); key.penumbra = on ? .05 : .5; key.decay = on ? 0 : 2; key.color.copy(on ? U.sunC.value : G.lpC.value[0]); { const c = key.color, m = Math.max(c.r, c.g, c.b, 1e-4); c.multiplyScalar(1 / m); key.intensity = m * (on ? 1 : 1.0); }
    const e = key.shadow.camera, near = on ? Math.max(1, d - r - 3.2) : .25, fr = on ? d + r + 3.5 : d + r + 3; if (e.near !== near || e.far !== fr) { e.near = near; e.far = fr; e.updateProjectionMatrix(); } key.shadow.radius = on ? 3.2 : 6; key.shadow.bias = on ? -.0006 : -.0016;
    const l = S.lamps[1]; if (l && !on) { const c = G.lpC.value[1], m = Math.max(c.r, c.g, c.b); lampL.color.copy(c).multiplyScalar(1 / m); lampL.intensity = m * (l.k ?? 1); lampL.position.copy(X.copy(G.lpP.value[1])); lampL.target.position.set(cx, .4, .1); lampL.target.updateMatrixWorld(); lampL.angle = 1.5; lampL.penumbra = .6; lampL.distance = 0; lampL.decay = 2; } else lampL.intensity = 0; rim.intensity = 0;
    for (const [m, k, d = 0] of glows) { const v = on ? d : k; if (m.emissive) m.emissiveIntensity = v; else m.color.setScalar(on ? .16 : v); }
    main.value.copy(on ? U.wO.value : X.copy(G.lpP.value[0])); if (on) main.value.addScaledVector(U.wU.value, .5).addScaledVector(U.wV.value, .5);
  }
  /** Das Zimmer als Umgebung: Chrom und Lack spiegeln Fenster, Wände und Boden */
  function mirrorWorld(pm, b, force) {
    if (!force && !(dirty && n >= 12) && !(n >= LIMIT && envAt < LIMIT)) return envT?.texture; dirty = false; envAt = n; const hid = scene.children.filter(o => o !== g && !o.isLight && o.visible); hid.forEach(o => { o.visible = false; }); const v = g.visible, a = R.shadowMap.autoUpdate; g.visible = true; R.shadowMap.autoUpdate = false; U.real.value = 0;
    const t = pm.fromScene(scene, 0, .05, 40, { size: 256, position: X.set((b[0] + b[3]) / 2, Math.min(1.1, b[4] * .55 + .1), .42) }); U.real.value = 1; g.visible = v; R.shadowMap.autoUpdate = a; hid.forEach(o => { o.visible = true; }); envT?.dispose(); envT = t; return t.texture;
  }
  /** Steht Sessel oder Pflanze zwischen Kamera und Möbel, löst sich das Stück auf, bis der Blick wieder frei ist */
  function freeView(cam, dt) {
    const px = cam.position.x, pz = cam.position.z, fx = (box[0] + box[3]) / 2 - px, fz = .1 - pz, D = Math.hypot(fx, fz), ang = (x, z) => Math.atan2((x - px) * fz - (z - pz) * fx, (x - px) * fx + (z - pz) * fz); let lo = 9, hi = -9;
    for (const x of [box[0], box[3]]) for (const z of [-.19, Math.max(.19, box[6] || 0)]) { const a = ang(x, z); lo = Math.min(lo, a); hi = Math.max(hi, a); }
    for (const [o, r] of [[chair, .42], [plant, .30]]) { if (!o) continue; const x = o.position.x, z = o.position.z, d = Math.hypot(x - px, z - pz), a = ang(x, z), h = Math.asin(Math.min(1, r / Math.max(d, r))), over = Math.min(hi, a + h) - Math.max(lo, a - h), u = o.userData, was = u.gone || 0; u.gone = damp(was, d < D - .35 && over > h * (was > .5 ? .35 : .55) ? 1 : 0, 9, dt); if (u.gone < .004) u.gone = 0; if (u.gone !== was) o.traverse(c => { const m = c.material; if (m?.userData.gone) m.userData.gone.value = u.gone; }); if (u.gone > .985) o.visible = false; }
  }
  /** Von außen gesehen verschwinden Wand und alles, was an ihr hängt */
  function peek(cam, dt = .016) { freeView(cam, dt); const x = cam.position.x, l = x > U.R0.value.x + .04, r = x < U.R1.value.x - .04; side[0].visible = l; side[1].visible = r; if (!S.win.top) win.visible = T.flip ? r : l; else win.visible = true; skirts[1].visible = l; skirts[2].visible = r; }
  /** Farbe hinter einer weggeklappten Wand: wie eine unscharfe Wand direkt vor der Kamera */
  const tone = (c, on) => c.copy(G.alb.value[2]).multiplyScalar(on ? .74 : .13).multiply(on ? WHITE : X3.copy(G.lpC.value[0]).lerp(WHITE, .5).multiplyScalar(1 / Math.max(G.lpC.value[0].r * .5 + .5, .5)));
  let wait = null;
  /** Quader des Möbels für das Licht: [x0, x1, z0, z1, Höhe, [r, g, b]]. Sie gelten erst, wenn das neue Modul sitzt. */
  const solids = list => { wait = list; }, land = () => { if (!wait) return; const l = wait; wait = null; let same = true; G.bx.value.forEach((v, i) => { const b = l[i], y = b ? b[4] : 0; if (G.by.value[i] !== y || b && (v.x !== b[0] || v.y !== b[1] || v.z !== b[2] || v.w !== b[3] || Math.abs(G.bc.value[i].r - b[5][0]) + Math.abs(G.bc.value[i].g - b[5][1]) + Math.abs(G.bc.value[i].b - b[5][2]) > .01)) same = false; if (b) { v.set(b[0], b[1], b[2], b[3]); G.bc.value[i].setRGB(...b[5]); } G.by.value[i] = y; }); if (!same) stir(6); };
  /** Programme im Leerlauf bauen, damit der erste Blick ins Zimmer nicht stockt */
  const compile = (cam, target) => { const old = R.getRenderTarget(); R.setRenderTarget(lmA); R.compile(gather, quadCam); R.setRenderTarget(target); R.compileAsync(g, cam, scene).catch(() => {}); R.setRenderTarget(old); };
  return { g, U, G, face, tone, light, stir, dress, wear, work, compile, layout, lamps, mirrorWorld, peek, sunny, solids, land, first() { first = true; }, reset() { envT = null; if (style) dress(style); }, get laid() { return !!style && !first; }, get count() { return n; }, get style() { return style; } };
}
/** Fußleiste mit kleiner Fase, 1 m lang */
function profile() { const s = new THREE.Shape([[0, 0], [.016, 0], [.016, .92], [.010, 1], [0, 1]].map(q => new V2(...q))); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); }
/** Vorhang mit unregelmäßigen Falten */
function curtain(w, h) { const n = 90, p = new THREE.PlaneGeometry(w, h, n, 14).translate(w / 2, h / 2, 0), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / w, y = a.getY(i) / h, k = .030 + .018 * (1 - y); a.setZ(i, Math.sin(x * 34 + Math.sin(x * 7) * 1.3) * k + Math.sin(x * 13 + y * 1.2) * k * .5); a.setX(i, a.getX(i) + Math.sin(x * 21 + y * .8) * .012); } p.computeVertexNormals(); return p; }
/** Schattenmuster von Zweigen und Blättern, gekachelt */
function leaves() { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647; x.fillStyle = x.strokeStyle = '#1a1a1a';
  const at = (X, Y, f) => { for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { x.save(); x.translate(X + a, Y + b); f(); x.restore(); } };
  for (let i = 0; i < 9; i++) { let X = r() * N, Y = r() * N, a = r() * 6.28; for (let j = 0; j < 26; j++) { a += (r() - .5) * .5; const l = 11; at(X, Y, () => { x.rotate(a); x.fillRect(0, -1.1, l + 1, 2.2); }); X += Math.cos(a) * l; Y += Math.sin(a) * l; for (const q of [-1, 1]) if (r() < .72) { const b = a + q * (.6 + r() * .6), w = 13 + r() * 12; at(X, Y, () => { x.rotate(b); x.beginPath(); x.ellipse(w * .62, 0, w * .62, w * .25, 0, 0, 6.3); x.fill(); }); } } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
