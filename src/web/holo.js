// Hologramm: zeigt den Platz für das erste Modul, solange die Bühne leer ist.
// Punktwolke, Drahtkanten und Flächen des gewählten Moduls, darum ein Vorhang aus Zeichen und ein Projektor am Boden.
// Beim Einstieg steht die Kamera in einer Stadt aus Drahtregalen, die sich von der Mitte her auflöst.
import * as THREE from 'three';
import { damp } from './scene.js';
import { H, Z, Y0, W80, W40 } from './engine.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x, a, b) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const FREE = [new THREE.Color(.07, .90, .70), new THREE.Color(0, .20, .175)], LOCK = [new THREE.Color(1, .60, .05), new THREE.Color(.42, .24, 0)]; // Nacht, Tag
const HEAD = `uniform float time,day,lock,gl; uniform vec3 ink; float hs(float n){ return fract(sin(n*127.1)*43758.5453); } float sq(float x){ return x*x; } float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  vec3 slip(vec3 p){ float s=floor(p.y*36.)+floor(time*17.)*7.; p.x+=gl*(hs(s)-.5)*.17*step(.60,hs(s+9.)); return p; }
  vec4 lit(float a){ a=max(a,0.); float k=mix(a,min(a,1.),day); return vec4(ink*k,k*day); }\n`; // nachts strahlt es, am Tag deckt es
const BLEND = { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

export function createHolo(stage, few) {
  const U = { time: { value: 0 }, day: { value: 0 }, lock: { value: 0 }, gl: { value: 0 }, ink: { value: FREE[0].clone() }, res: stage.res, px: { value: 1 }, top: { value: 9 }, cut: { value: -1 }, band: { value: -1 }, sz: { value: new THREE.Vector3(W80 / 2, H / 2, Z) } };
  const group = new THREE.Group(), body = new THREE.Group(), flat = new THREE.Group(); body.position.y = Y0 + H / 2; group.add(body); group.visible = false; stage.scene.add(group); stage.flips.push(group); stage.scene.add(flat); flat.visible = false;
  const mat = (u, vs, fs, o = {}) => new THREE.ShaderMaterial({ ...BLEND, uniforms: { ...U, ...u }, vertexShader: HEAD + vs, fragmentShader: HEAD + fs, ...o });
  const put = (g, m, into, order = 8) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; into.add(o); return o; };

  // ---------- Punkte: kommen aus dem ganzen Raum und formen sich zum Modul, beim Blättern fließen sie ins nächste ----------
  const N = few ? 2600 : 4200, pg = new THREE.BufferGeometry(), pa = new Float32Array(N * 3), pb = new Float32Array(N * 3), pr = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) pr[i] = Math.random();
  pg.setAttribute('position', new THREE.BufferAttribute(pb, 3)); pg.setAttribute('a', new THREE.BufferAttribute(pa, 3)); pg.setAttribute('r', new THREE.BufferAttribute(pr, 4));
  const pu = { gather: { value: 0 }, flow: { value: 1 }, burst: { value: 0 } };
  const points = new THREE.Points(pg, mat(pu, `attribute vec3 a; attribute vec4 r; uniform float gather,flow,burst,px,band; varying float f;
    void main(){ float k=clamp(flow*1.7-r.x*.7,0.,1.); k=k*k*(3.-2.*k); vec3 p=mix(a,position,k)+(r.yzw-.5)*vec3(.55,.40,.55)*sin(k*3.14159);
      float loose=step(.90,r.w), rise=fract(time*(.10+.12*r.y)+r.x); p.y+=loose*rise*.42; p.xz+=loose*vec2(sin(time*.9+r.x*40.),cos(time*.8+r.z*40.))*.02; p=slip(p);
      float g=clamp(gather*1.55-r.y*.55,0.,1.); g=1.-pow(1.-g,3.2); float th=r.x*6.2832, R=.9+6.5*r.z*r.z; vec3 far=vec3(cos(th)*R,(r.w*1.35-.32)*(1.+R*.3),sin(th)*R); p=mix(far,p,g); float w=(1.-g)*(1.-g)*2.1, c=cos(w), s=sin(w); p.xz=mat2(c,-s,s,c)*p.xz;
      float b=clamp(burst*1.5-r.z*.5,0.,1.); p+=normalize(p+vec3(0.,.25,0.)+1e-3)*b*b*(.25+.8*r.x)+vec3(0.,b*b*.35,0.);
      vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float tw=.55+.45*sin(time*(2.+5.*r.x)+r.y*40.); f=(.30+.55*tw*r.z+.25*(1.-g))*(1.-b)*mix(1.,1.-rise,loose)*(1.+2.2*exp(-sq((p.y-band)/.022)))*smoothstep(.10,.5,-m.z);
      gl_PointSize=clamp(px*(1.0+1.5*r.z*r.z)*projectionMatrix[1][1]/3.7*2.4/max(-m.z,.2),px*.8,px*5.); }`,
    `varying float f; void main(){ vec2 q=abs(gl_PointCoord-.5); float a=smoothstep(.5,.34,max(q.x,q.y))*f*(1.+lock*.5); if(a<.004) discard; gl_FragColor=lit(a*1.05); }`)); points.frustumCulled = false; points.renderOrder = 9; body.add(points);

  // ---------- Drahtkanten: Linien mit fester Breite in Pixeln, sie zeichnen sich nacheinander ----------
  const eg = new THREE.InstancedBufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); eg.setIndex([0, 1, 2, 0, 2, 3]);
  const eu = { draw: { value: 0 }, w: { value: 1 } };
  const edges = put(eg, mat(eu, `attribute vec3 A,B; attribute vec2 s; uniform vec2 res; uniform float draw,w,px; varying vec3 v; varying float e;
    void main(){ vec3 P=slip(A), Q=slip(B); float q=clamp(draw*1.9-s.x*.9,0.,1.); q=q*q*(3.-2.*q); vec3 L=mix(P,Q,position.x*q); vec4 a=modelViewMatrix*vec4(P,1.), b=modelViewMatrix*vec4(Q,1.), m=modelViewMatrix*vec4(L,1.); a.z=min(a.z,-.12); b.z=min(b.z,-.12); a=projectionMatrix*a; b=projectionMatrix*b; vec4 p=projectionMatrix*m;
      vec2 d=(b.xy/b.w-a.xy/a.w)*res; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.); float W=w*px*(.8+s.y*.9)+1.; p.xy+=vec2(-d.y,d.x)*position.y*W/res*p.w; gl_Position=p; e=position.y*W; vec4 o=modelViewMatrix*vec4(0.,0.,0.,1.); v=vec3(L.y,(.30+.95*s.y)*mix(.42,1.25,smoothstep(-.28,.28,m.z-o.z)),w*px*(.8+s.y*.9)); }`,
    `uniform float top,cut,band; varying vec3 v; varying float e; void main(){ if(v.x>top||v.x<cut) discard; float a=clamp(v.z*.5+.5-abs(e)*.5,0.,1.)*v.y; a*=1.+2.4*exp(-sq((v.x-band)/.020))+3.*exp(-sq((v.x-cut)/.016))+3.*exp(-sq((v.x-top)/.016)); gl_FragColor=lit(a*(1.+lock*.9)); }`, { side: THREE.DoubleSide }), body, 9);

  // ---------- Flächen: durchscheinend, am Rand heller, mit Zeilen ----------
  const skin = put(new THREE.BufferGeometry(), mat({}, `varying vec3 n,p; varying float y; void main(){ vec3 q=slip(position); y=q.y; vec4 m=modelViewMatrix*vec4(q,1.); p=m.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*m; }`,
    `uniform float top,cut,band,px; varying vec3 n,p; varying float y; void main(){ if(y>top||y<cut) discard; float r=pow(max(1.-abs(dot(normalize(n),normalize(p))),0.),2.4), z=.62+.38*sin(gl_FragCoord.y/px*2.1-time*7.); float a=(r*.20+.014)*z+.09*exp(-sq((y-band)/.030))+.35*exp(-sq((y-cut)/.02)); gl_FragColor=lit(a*(1.+lock*1.1)); }`, { side: THREE.DoubleSide }), body, 7);

  // ---------- Vorhang: Zeichen steigen vom Projektor auf ----------
  const glyphs = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; // 64 Zeichen aus einem Raster von 4 × 5 Punkten
    for (let i = 0; i < 64; i++) { const gx = i % 8 * 32, gy = (i >> 3) * 32; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) if (Math.random() < (b === 0 || a === 0 || a === 4 ? .62 : .34)) x.fillRect(gx + 6 + b * 5.2, gy + 3 + a * 5.4, 4.6, 4.6); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; })();
  const veil = { on: { value: 0 }, tG: { value: glyphs } }, wall = new THREE.BufferGeometry(); { const p = [], u = [], ix = []; let s = 0; [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]].forEach(([a, b, c, d], i) => { for (const [x, z, t] of [[a, b, 0], [c, d, 1]]) for (const y of [0, 1]) { p.push(x, y, z); u.push(i, t); } ix.push(s, s + 2, s + 1, s + 1, s + 2, s + 3); s += 4; }); wall.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); wall.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); wall.setIndex(ix); }
  put(wall, mat(veil, `uniform vec3 sz; varying vec3 v; varying float d; void main(){ vec3 p=vec3(position.x*(sz.x+.035),position.y*.70,position.z*(sz.z+.035)); float l=mod(uv.x,2.)<.5?sz.x*2.:sz.z*2.; v=vec3(uv.y*l+uv.x*3.7,p.y,uv.x); vec4 m=modelViewMatrix*vec4(p,1.), o=modelViewMatrix*vec4(0.,0.,0.,1.); d=m.z-o.z; gl_Position=projectionMatrix*m; }`,
    `uniform sampler2D tG; uniform float on; varying vec3 v; varying float d; void main(){ vec2 g=v.xy*vec2(48.,37.); float c=floor(g.x), sp=2.2+5.*hs(c+v.z*31.); g.y-=time*sp; float r=floor(g.y), id=floor(h2(vec2(c,r+floor(time*1.7+hs(c)*9.)*step(.85,h2(vec2(r,c)))))*64.); vec2 q=(vec2(mod(id,8.),floor(id/8.))+fract(g))/8.;
      float run=fract(r/11.+hs(c*1.3+v.z)), seg=smoothstep(.25,1.,run)*step(.42,hs(c*3.1+floor(r/11.+hs(c*1.3+v.z))+v.z)), tip=smoothstep(.90,1.,run); float y=v.y/.70, a=texture2D(tG,q).r*seg*(.30+1.3*tip)*pow(max(1.-y,0.),1.5)*smoothstep(0.,.05,y); a+=.20*exp(-v.y*13.)+.030*exp(-v.y*4.); gl_FragColor=lit(a*on*(d>0.?.62:.34)*(1.+lock*.7)); }`, { side: THREE.DoubleSide }), group, 8);

  // ---------- Projektor: Rahmen mit Lineal am Boden, Wellen laufen nach außen ----------
  const fu = { on: { value: 0 } }, plate = put(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), mat(fu, 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    `uniform vec3 sz; uniform float on,px; varying vec2 p; float ln(float d,float w){ return 1.-smoothstep(w-.6,w+.6,abs(d)/max(fwidth(d),1e-5)/px*1.); }
     void main(){ vec2 a=abs(p), h=sz.xz+vec2(.045), q=a-h; float d=length(max(q,0.))+min(max(q.x,q.y),0.), o=0.; float edge=ln(d,.55)*.55; vec2 e=h+.050-a; float arm=.085+.03*lock, br=max(ln(a.x-h.x-.050,1.0)*step(a.y,h.y+.052)*step(e.y,arm),ln(a.y-h.y-.050,1.0)*step(a.x,h.x+.052)*step(e.x,arm));
       vec2 t=fract(p/.05+.5)-.5; float tick=max(step(abs(t.x),.06)*step(0.,q.y)*step(q.y,.020)*step(a.x,h.x),step(abs(t.y),.06)*step(0.,q.x)*step(q.x,.020)*step(a.y,h.y))*.5;
       vec2 c=p/.0475, l=abs(fract(c-.5)-.5)/fwidth(c); float grid=(1.-min(min(l.x,l.y),1.))*step(d,0.)*.16; float w=fract(time*(.30+.35*lock)), w2=fract(time*(.30+.35*lock)+.5); o+=exp(-sq((d-w*1.15)/.010))*sq(1.-w)*.8+exp(-sq((d-w2*1.15)/.010))*sq(1.-w2)*.8;
       float s=on*on*(3.-2.*on); o+=edge+br*1.5+tick+grid+exp(-max(d,0.)*4.2)*.11; float R=s*2.9-.25, D=length(p); o*=smoothstep(0.,.25,on)*(1.-smoothstep(R,R+.32,D)); o+=(1.-s)*s*4.*.30*exp(-sq((D-R-.10)/.07))*smoothstep(0.,.2,on); o*=1.-smoothstep(1.7,2.15,D); gl_FragColor=lit(o*(1.+lock*.6)); }`), flat, -4); plate.position.y = .002; plate.layers.set(1);

  // ---------- Stadt aus Regalen für den Einstieg ----------
  const cu = { ring: { value: 0 }, fade: { value: 1 } }; let town = null;
  function city() {
    const V = [], O = []; let sd = 23; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, L = (a, b, c, x, y, z, o) => { V.push(a, b, c, x, y, z); O.push(o, o); };
    for (let i = -24; i <= 24; i++) for (let j = -20; j <= 8; j++) {
      const x = i * .75, z = j * 1.14, r = Math.hypot(x, z), k = rnd(), t = rnd(), u = rnd(); if (r < 1.75 || k > .50 || z > 1 && Math.abs(x + z * .5) < 1.3) continue; // Platz in der Mitte und der Weg der Kamera bleiben frei
      const w = t > .72 ? .19 : .375, n = 1 + Math.floor(u * u * (2.2 + r * .85)); for (const a of [-1, 1]) for (const b of [-1, 1]) L(x + a * w, 0, z + b * .19, x + a * w, Y0 + n * H, z + b * .19, k * 2);
      for (let y = 0; y <= n; y++) { const h = Y0 + y * H; for (const s of [-1, 1]) { L(x - w, h, z + s * .19, x + w, h, z + s * .19, k * 2); L(x + s * w, h, z - .19, x + s * w, h, z + .19, k * 2); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('o', new THREE.Float32BufferAttribute(O, 1));
    town = new THREE.LineSegments(g, mat(cu, `attribute float o; uniform float ring,fade; varying float f; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); float r=length(position.xz), k=r-ring+o*.9-position.y*.35; f=smoothstep(0.,1.4,k)*(1.+2.6*exp(-sq((k-.5)/.45))*step(.02,ring))*exp(-length(m.xyz)*.085)*smoothstep(.15,.9,-m.z)*fade*(.55+.45*o); vec3 p=position; p.y*=smoothstep(-.6,1.1,k); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      'varying float f; void main(){ if(f<.004) discard; gl_FragColor=lit(f*.55); }')); town.frustumCulled = false; town.renderOrder = 6; const G = new THREE.Group(); G.add(town);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), mat(cu, 'varying vec3 p; varying float z; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); z=length(m.xyz); gl_Position=projectionMatrix*m; }', `uniform float ring,fade; varying vec3 p; varying float z; void main(){ vec2 c=p.xz/.38+.5, w=fwidth(c), l=abs(fract(c-.5)-.5)/w; float g=(1.-min(min(l.x,l.y),1.))*(1.-smoothstep(.25,.7,max(w.x,w.y))), k=length(p.xz)-ring; gl_FragColor=lit((g*.30*exp(-z*.14)*smoothstep(0.,1.6,k)+.9*g*exp(-sq((k-.4)/.4))*step(.02,ring)*exp(-z*.10))*fade); }`)); net.position.y = .001; net.frustumCulled = false; net.renderOrder = -4; net.layers.set(1); G.add(net); stage.scene.add(G); stage.flips.push(G); town.userData.g = G; return G;
  }

  const h = { group, k: 0, out: 0, wait: 0, drive: null, lockT: 0, world: 0, id: '', key: '', flow: 1, build: 1, next: 3, fast: false,
    /** Stadt aus Drahtregalen auf- oder abbauen */
    set town(on) { if (on && !town) city(); if (!on && town) { const G = town.userData.g; stage.scene.remove(G); stage.flips.splice(stage.flips.indexOf(G), 1); G.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); town = null; } },
    /** Rand der sich auflösenden Stadt: 0 ganz da, 1 weg */
    melt(e) { cu.ring.value = e * 24; cu.fade.value = 1 - ss(e, .75, 1); },
    /** Welches Modul das Hologramm zeigt */
    set({ type, w }, m) {
      const key = [type, w, m].join(); if (key === h.key) return; const first = !h.key; h.key = key; const g = stage.holoGeometry(type, w === 80 ? 1 : 0, m, N); U.sz.value.set((w === 80 ? W80 : W40) / 2, H / 2, Z);
      { const t = clamp(h.flow); for (let i = 0; i < N * 3; i++) { const q = i / 3 | 0, k = clamp(t * 1.7 - pr[q * 4] * .7); pa[i] = first ? g.points[i] : pa[i] + (pb[i] - pa[i]) * (k * k * (3 - 2 * k)); } } pb.set(g.points); pg.attributes.position.needsUpdate = pg.attributes.a.needsUpdate = true;
      skin.geometry = g.body; for (const k of ['A', 'B', 's']) eg.setAttribute(k, g[k]); eg.instanceCount = g.s.count; h.flow = first ? 1 : 0; h.build = first ? 1 : 0; if (!first) h.next = .02;
    },
    update(dt, time, want, day) {
      if (want) { h.out = 0; h.wait = .95; if (h.drive !== null) h.k = h.drive; else h.k = Math.min(1, h.k + dt / 1.5); } else if (h.k > 0) { if (h.fast) h.wait = 0; h.wait -= dt; if (h.wait <= 0) h.out += dt / (h.fast ? .55 : 1.15); if (h.out >= 1) { h.k = h.out = 0; h.fast = false; } }
      const on = h.k > .001; group.visible = on; flat.visible = on && h.out < 1; if (!on && !town) return;
      const k = h.k, d = day ? 1 : 0, e = 1 - (1 - h.out) ** 2; U.time.value = time % 600; U.day.value = d; U.lock.value = damp(U.lock.value, h.lockT, 14, dt); U.ink.value.lerpColors(FREE[d], LOCK[d], U.lock.value); U.px.value = stage.size.dpr;
      h.flow = Math.min(1, h.flow + dt / .85); h.build = Math.min(1, h.build + dt / .60);
      h.next -= dt; if (h.next < 0) h.next = 3.5 + Math.random() * 4; U.gl.value = h.next < .20 ? .5 + .5 * Math.sin(h.next * 90) : 0; // kurzes Bildflackern
      const b = (time * (.42 + .5 * U.lock.value)) % 1.35; U.band.value = -H * .62 + b * H * 1.25; U.top.value = -H * .62 + H * 1.3 * Math.min(ss(k, .62, 1), h.build) + (k >= 1 && h.build >= 1 ? 9 : 0); U.cut.value = h.out > 0 ? -H * .62 + H * 1.3 * e : -9;
      pu.gather.value = ss(k, 0, .80); pu.flow.value = h.flow; pu.burst.value = ss(h.out, .1, 1); eu.draw.value = Math.min(ss(k, .60, 1), h.build); fu.on.value = ss(k, .42, .72) * (1 - ss(h.out, .35, 1)); veil.on.value = ss(k, .62, 1) * (1 - ss(h.out, 0, .7));
    } };
  return h;
}
