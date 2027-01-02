// 3D-Karussell: fünf Reihen (80er, 40er, Eckstücke mit Eckfeld und ohne, Extras: 20er-Aufsatz und Füße), Mitte scharf, außen weich. Die vorderen Module spiegeln sich im Boden.
// Das mittlere Modul zeigt kurz, wie es aufgeht, und lässt sich mit dem Finger ans Möbel ziehen.
// Ein zweites Karussell zeigt ein Modul in jeder Ausführung: Dort bringt jedes Stück seine eigene Farbe (c) und sein eigenes Material (m) mit, und es gibt nur eine Reihe.
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { damp, FOOT } from './scene.js';
import { COLORS } from './design.js';
const KIND = { paint: 0, chrome: 1, steel: 2, inlay: 2, foot: 3, cast: 4, messing: 1 }, POSES = 10;
const LAYER = THREE => ({ transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
/** Weicher Schatten auf dem Boden, auch für den Ring der Farbmuster (ring.js) */
export const shadeOf = THREE => new THREE.ShaderMaterial({ ...LAYER(THREE), uniforms: { half_: { value: new THREE.Vector2() }, k: { value: 0 }, fall: { value: 9 }, tight: { value: 0 } },
  vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: 'varying vec2 p; uniform vec2 half_; uniform float k,fall,tight; void main(){ vec2 q=abs(p*(half_*2.+.94))-half_; float d=length(max(q,0.))+min(max(q.x,q.y),0.); float e=max(d,0.); gl_FragColor=vec4(0.,0.,0.,k*(exp(-e*fall)+tight*.55*exp(-e*34.)*smoothstep(-.16,-.01,d))*smoothstep(.45,.15,d)); }' });
export function createCarousel(stage) {
  const { THREE, carScene, M } = stage; let rows = [], todo = [], look = 0, color = 3, tick = 0; const pos = [], target = [], cur = new THREE.Color(COLORS[color].hex), want = cur.clone();
  /** held 0..1: am Finger · snap 0..1: am Magneten · fade: Rest des Karussells ausgeblendet */
  let row = 0; const c = { rowPos: 0, rowGo: 0, take: 0, fade: 0, tfade: 0, drag: null, held: 0, snap: 0, dock: null, mirror: false, out: false, slim: false, enter: 1, airy: 0, inside: 0, ink: 0,
    get pos() { return pos[row]; }, set pos(v) { pos[row] = v; }, get target() { return target[row]; }, set target(v) { target[row] = v; },
    get row() { return row; }, set row(v) { todo = todo.filter(([r, q]) => r !== v || !rows[r].push(make(q, look))); row = v; } };
  const SHINY = new Set(['paint', 'chrome', 'steel', 'inlay']), quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadeM = shadeOf(THREE);
  /** Angedeutetes Nachbarfach am Eckstück: nur gestrichelte Kanten, die sich nach zwei Handbreit verlieren. So sieht man, wo es ansetzt, und hält es nicht für einen Teil davon.
   *  lo, hi: das Eckstück selbst, je weiter weg davon, desto blasser. k: wie weit die Kanten schon herausgewachsen sind. */
  const hintM = new THREE.ShaderMaterial({ ...LAYER(THREE), uniforms: { lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, near: { value: .014 }, k: { value: 0 }, dim: { value: 0 }, ink: { value: 0 } },
    vertexShader: 'attribute vec2 dash; varying vec3 p; varying vec2 d; void main(){ p=position; d=dash; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; varying vec2 d; uniform vec3 lo,hi; uniform float near,k,dim,ink; void main(){ float r=length(max(max(lo-p,p-hi),0.)), x=d.x/.045, w=fwidth(x)*.75, a=(1.-smoothstep(.05,.24,r/max(k,.01)))*smoothstep(near,near*2.1+1e-4,r)*dim; a*=d.y>.5?.85*(1.-smoothstep(.31-w,.31+w,abs(fract(x)-.5))):.09; gl_FragColor=vec4(vec3(mix(.60,.02,ink))*a,a); }' });
  for (const m of [shadeM, hintM]) { const o = new THREE.Mesh(quad, m); o.visible = false; carScene.add(o); } // unsichtbar: So übersetzt es die Karte schon beim Laden
  const box = g => { if (!g.bb) { g.bb = new THREE.Box3(); for (const k of Object.keys(M)) if (g[k]) { g[k].computeBoundingBox(); g.bb.union(g[k].boundingBox); } } return g.bb; };
  const hint = (g, direct, out) => {
    const { min: a, max: b } = box(g); if (!g.hint) {
      const [x0, x1] = direct ? [b.x - .765, b.x - .01] : [a.x - .30, a.x - .012], [z0, z1] = direct ? out ? [b.z + .001, b.z + .37] : [a.z - .37, a.z - .001] : out ? [b.z - .39, b.z - .01] : [a.z + .01, a.z + .39], y = .19, t = .009, list = []; // die Stäbe sitzen 19 cm über und unter der Mitte
      const add = (s, x, y, z, along) => { s.translate(x, y, z); const p = s.attributes.position, d = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { d[i * 2] = along < 0 ? 0 : p.getComponent(i, along); d[i * 2 + 1] = along < 0 ? 0 : 1; } s.setAttribute('dash', new THREE.BufferAttribute(d, 2)); s.deleteAttribute('normal'); s.deleteAttribute('uv'); list.push(s); };
      for (const v of [-y, y]) { for (const z of [z0, z1]) add(new THREE.BoxGeometry(x1 - x0, t, t), (x0 + x1) / 2, v, z, 0); for (const x of [x0, x1]) add(new THREE.BoxGeometry(t, t, z1 - z0), x, v, (z0 + z1) / 2, 2); add(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), (x0 + x1) / 2, v, (z0 + z1) / 2, -1); }
      for (const x of [x0, x1]) for (const z of [z0, z1]) add(new THREE.BoxGeometry(t, 2 * y, t), x, 0, z, 1); g.hint = mergeGeometries(list);
    }
    const o = new THREE.Mesh(g.hint, hintM.clone()); o.material.uniforms.lo.value.copy(a); o.material.uniforms.hi.value.copy(b); if (direct) o.material.uniforms.near.value = 0; o.frustumCulled = false; return o;
  };
  const make = (q, all) => {
    const m = q.m ?? all, { type, w, nook, direct, low, foot } = q, wide = w === 80, kind = (wide ? 1 : 0) | (nook ? 2 : 0) | (direct ? 16 : 0), shapes = foot >= 0 ? [stage.footGeometry(foot)] : low ? [5, 4].map(k => stage.moduleGeometry(1, k, m)) : [stage.moduleGeometry(type, kind, m)], g = shapes[0], twins = [], node = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group(), hints = [], mats = [], fronts = [], lit = []; // lit: das Licht im Studio je Form, siehe klein.js
    const light = g => lit.find(q => q.g === g) || (lit.push({ g, u: stage.klein.uniforms() }), lit.at(-1));
    const fill = (src, into, low, root = src) => { for (const k of Object.keys(M)) if (src[k] && !(low && !SHINY.has(k))) {
      const mt = stage.patch(M[k].clone(), k === 'glass', true); mt.color.set(k === 'glass' ? 0xffffff : M[k].color); mats.push({ mt, k, lit: k === 'glass' ? null : light(root), base: k === 'glass' ? new THREE.Color(...src.tint) : foot >= 0 && k === 'foot' ? new THREE.Color('#1d1e21') : M[k].color.clone(), low, env: M[k].envMapIntensity * (foot >= 0 && k === 'foot' ? 2.2 : 1) });
      const me = new THREE.Mesh(src[k], mt); me.frustumCulled = false; into.add(me);
    } };
    /** Den Aufsatz gibt es breit und schmal, je nach Spalte. Beide Formen liegen bereit. */
    const form = (into, ...a) => { if (!low) return fill(g, into, ...a); shapes.forEach((s, i) => { const h = new THREE.Group(); h.visible = !i; fill(s, h, ...a); into.add(h); twins.push({ h, slim: !!i }); }); };
    if (nook) { const o = hint(g, direct, false); hints.push(o); inner.add(o); } form(inner); g.fronts.forEach(f => { const h = new THREE.Group(); fill(f, h, false, g); inner.add(h); fronts.push({ poses: f.poses, on: [h] }); }); body.add(inner); node.add(body);
    /** Dasselbe Eckstück für eine Außenecke, der Flügel geht nach hinten ab. Es entsteht erst, wenn es gebraucht wird. */
    const outer = () => { const o = stage.moduleGeometry(type, kind | 8, m), h = new THREE.Group(), s = hint(o, direct, true); hints.push(s); h.add(s); fill(o, h); o.fronts.forEach(f => fill(f, h, false, o)); body.add(h); return { h, mid: centre(o) }; };
    /** Ein Eckstück steht mit seiner eigenen Mitte im Karussell, nicht mit der Mitte der ganzen Ecke */
    const centre = g => nook ? box(g).getCenter(new THREE.Vector3()).setY(0) : new THREE.Vector3(), mid = centre(g); box(g);
    /** Spiegelbild und weicher Schatten unter dem Modul, erst wenn es nach vorn kommt */
    const ground = () => { const low = new THREE.Group(), y = g.bb.min.y; low.scale.y = -1; low.position.set(-mid.x, 2 * y, -mid.z); form(low, true); g.fronts.forEach((f, i) => { const h = new THREE.Group(); fill(f, h, true, g); low.add(h); fronts[i].on.push(h); }); for (const m of mats) if (m.low) m.mt.userData.sink.value.set(y, 1);
      const s = new THREE.Mesh(quad, shadeM.clone()), a = g.bb.getSize(new THREE.Vector3()); s.material.uniforms.half_.value.set(a.x / 2 - .02, a.z / 2 - .02); s.position.set((g.bb.min.x + g.bb.max.x) / 2 - mid.x, y, (g.bb.min.z + g.bb.max.z) / 2 - mid.z); s.scale.set(a.x + .9, 1, a.z + .9); s.frustumCulled = false; node.add(low, s); return { low, s, w: a.x }; };
    const holder = new THREE.Group(); holder.add(node); holder.visible = false; carScene.add(holder); return { ...q, hue: q.c >= 0 ? new THREE.Color(COLORS[q.c].hex) : null, holder, node, body, inner, hints, mid, bb: g.bb, outer, ground, mats, lit, fronts, twins, thin: 0, fold: 1, size: direct ? wide ? .88 : 1.06 : nook ? wide ? .72 : .88 : wide ? 1 : 1.18, mir: 1, d: 9, s: 0, open: 0, wait: .5, was: 0 };
  };
  c.fill = (lists, m) => { rows.flat().forEach(i => { carScene.remove(i.holder); i.mats.forEach(q => q.mt.dispose()); i.hints.forEach(q => q.material.dispose()); i.earth?.s.material.dispose(); }); look = m; todo = [2, 3].flatMap(r => (lists[r] || []).map(q => [r, q])); rows = lists.map((l, r) => r === 2 || r === 3 ? [] : l.map(q => make(q, m))); lists.forEach((_, r) => { pos[r] = target[r] = 0; }); }; // Eckstücke entstehen nach und nach, spätestens wenn sie gebraucht werden, die ohne Eckfeld erst, wenn jemand bei den Ecken ist
  c.list = () => rows[row]; c.color = i => { want.set(COLORS[i].hex); };
  /** Farbprobe: Das mittlere Modul geht einmal durch die Farben list und kehrt zu seiner zurück. Jedes rechts davon ist einen Schritt voraus, jedes links einen hinterher: Die Farben wandern durch die Reihe.
   *  on(i): Farbe i steht gerade vorn, -1: Die eigene ist wieder da. Ohne list hört die Probe sofort auf. c.play zählt mit, wie weit sich Farben bewegt haben, siehe ruhe.js */
  let trial = null; const BEAT = .30; c.play = 0; c.parade = (list, on) => { if (list) trial = { list, hues: list.map(i => new THREE.Color(COLORS[i].hex)), on, t: 0, k: -1, end: 1e9 }; else if (trial) trial.end = Math.min(trial.end, trial.t); };
  c.index = () => { const n = rows[row].length; return ((Math.round(c.target) % n) + n) % n; };
  /** Steht in der Reihe nur ein Modul, federt es beim Blättern kurz und bleibt */
  c.solo = () => rows[row].length < 2; c.go = i => { const n = rows[row].length, a = c.index(); let d = i - a; if (d > n / 2) d -= n; if (d < -n / 2) d += n; c.target = Math.round(c.target) + d; };
  /** Front des mittleren Moduls noch einmal zeigen */
  c.peek = () => { const it = rows[row][c.index()]; it.wait = 0; it.was = 1; };
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), scl = new THREE.Vector3(), P = new THREE.Vector3(), F = new THREE.Vector3(), camQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), YT = [null, ...[-.5, 1, .5].map(a => new THREE.Quaternion().setFromAxisAngle(UP, a * Math.PI))]; // so steht eine Reihe nach 1, 2 und 3 Vierteldrehungen
  const swing = (it, v) => { for (const f of it.fronts) { const t = v * (POSES - 1), i = Math.min(POSES - 2, t | 0), a = f.poses[i], b = f.poses[i + 1]; for (const h of f.on) { h.position.lerpVectors(a.p, b.p, t - i); h.quaternion.slerpQuaternions(a.q, b.q, t - i); } } };
  let vx = 0, vy = 0, px0 = 0, py0 = 0;
  /** L = {cx, y, unit, gap, step, rowGap, phone}: Pixelmaße aus dem Layout */
  c.update = (dt, L, time, day, inside) => {
    const calmDown = c.first === undefined ? 1e3 : 6; c.first = 0; c.airy = damp(c.airy, day || inside ? 1 : 0, calmDown, dt); c.inside = damp(c.inside, inside ? 1 : 0, calmDown, dt); c.ink = damp(c.ink, day ? 1 : 0, calmDown, dt); const photoLike = stage.photoOn || c.inside > .5, haze = stage.haze;
    const R = rows.length; if (todo.length && (todo[0][0] === 2 || row === 2) && !c.tfade && c.fade < .05 && !c.drag && ++tick % 5 === 0) { const [r, q] = todo.shift(); rows[r].push(make(q, look)); }
    pos.forEach((v, r) => { pos[r] = damp(v, target[r], 9, dt); }); { let k = ((row - Math.round(c.rowGo)) % R + R) % R; if (k > R / 2) k -= R; c.rowGo += k; } c.rowPos = damp(c.rowPos, c.rowGo, 8, dt); // reihum: nach den Eckstücken kommen wieder die 80er
    c.take = damp(c.take, 0, 3.2, dt); c.fade = damp(c.fade, c.tfade, 8, dt); cur.lerp(want, 1 - Math.exp(-7 * dt));
    if (trial) { const k = Math.floor((trial.t += dt) / BEAT) - 1, n = trial.list.length; if (k > trial.k && trial.t < trial.end) { trial.k = k; if (k <= n) trial.on(trial.list[k] ?? -1); if (k > n + 2) trial.end = trial.t; } if (trial.t > trial.end + .3) { rows.flat().forEach(it => { it.own = null; }); trial = null; } }
    c.held = damp(c.held, c.drag ? 1 : 0, c.drag ? 13 : 9, dt); c.snap = damp(c.snap, c.drag && c.dock ? 1 : 0, 15, dt);
    if (c.drag) { const k = 1 - Math.exp(-16 * dt), s = Math.max(dt, .004); vx += ((c.drag.x - px0) / s - vx) * k; vy += ((c.drag.y - py0) / s - vy) * k; px0 = c.drag.x; py0 = c.drag.y; } else { vx = damp(vx, 0, 6, dt); vy = damp(vy, 0, 6, dt); }
    const { W, H } = stage.size, el = stage.carCam.projectionMatrix.elements, fl = stage.flyCam.projectionMatrix.elements, D9 = 9, away = Math.max(9, stage.view.dist * .8), centre = rows[row][c.index()], photo = stage.photoOn; /* away: So weit vor der Kamera schwebt das Modul am Finger, bis es am Möbel ist */ stage.cam.getWorldQuaternion(camQ).invert();
    let turned = false; rows.forEach((list, r) => { const n = list.length, slots = Math.max(n, 5); let dr = ((r - c.rowPos) % R + R) % R; if (dr > R - 1) dr -= R; list.forEach((it, i) => {
      let d = i - pos[r]; d -= Math.round(d / slots) * slots; if (n < 5) { d = i - pos[r]; d -= Math.round(d / n) * n; }
      const a = Math.abs(d), ar = Math.abs(dr), mine = it === centre, tight = L.phone && r === 0; /* auf dem Handy sind die 80er sonst so breit, dass sie sich berühren */ it.d = a; it.dr = ar;
      const near = Math.exp(-a * a * 1.1) * (1 - Math.min(1, ar)), off = c.fade * (1 - (mine ? c.held : 0)), size = L.unit * (photoLike ? 1 - off : 1) * (a < 1 ? 1 - .36 * a : Math.max(0, .64 - .11 * (a - 1))) * (1 - .45 * Math.min(1, ar)) * it.size * (tight ? .92 : 1);
      const X = L.cx + Math.sign(d) * (a < 1 ? a * L.gap : L.gap + (a - 1) * L.step) * (it.nook ? 1.05 : tight ? 1.06 : 1) * (1 - .25 * Math.min(1, ar)), Y = L.y + Math.min(a, 1.4) * L.unit * .11 + dr * L.rowGap;
      const air = c.airy, side = .76 + .10 * air + (day ? .07 : .02) * c.inside; let dim = (a < 1 ? 1 - (1 - side) * a : a < 1.5 ? side : side - (.34 + (.13 + .8 * c.inside) * air) * Math.min(2, (a - 1.5) * 2)) * (ar > 0 ? 1 - Math.min(1, ar * 1.4) : 1); dim = Math.max(0, dim); if (a > 2.4) dim *= Math.max(0, 1 - (a - 2.4) * 4); dim *= 1 - .75 * stage.klein.film * Math.min(1, Math.max(0, (a - 1.2) * 2)); /* die hintersten wären im Fotostudio nur bunte Flecken */ if (n === 4) dim *= Math.min(1, Math.max(0, (1.95 - a) * 2.2)); /* bei vier Stücken wechselt das hinterste die Seite, solange man es nicht sieht */ if (ar > 1.4) dim = 0; if (dr < 0) dim *= Math.max(0, 1 + dr * 1.5); // nach oben verschwindet eine Reihe ganz
      const taken = near > .6 ? c.take : 0, held = mine ? c.held : 0; dim *= 1 - Math.min(1, taken * 1.6); dim = dim * (photoLike ? 1 : 1 - off) + (1 - dim) * held; if (photoLike && off > .97) dim = 0; const en = c.enter >= 1 ? 1 : 1 - (1 - Math.min(1, Math.max(0, c.enter * 1.7 - Math.min(4, a) * .15 - Math.min(1, ar) * .10))) ** 3; dim *= Math.min(1, en * 2.2); it.holder.visible = dim > .02; // auf dem Foto schrumpft das Karussell weg statt dunkel zu werden
      it.dimmed = dim; it.held = held;
      // kurz öffnen, sobald ein Modul in der Mitte ankommt
      if (mine && a < .12 && !c.drag && taken < .1) it.wait -= dt; else if (a > .4 || c.drag) { it.wait = .45; it.was = 0; }
      if (it.wait < 0 && !it.was) it.was = 1; if (it.was) it.was += dt; const show = it.was && it.was < 2.1 ? it.type === 5 ? .50 : .72 : 0; it.open = damp(it.open, show, show ? 4.5 : 6, dt); if (it.fronts.length) swing(it, it.open < .002 ? 0 : it.open);
      if (!it.holder.visible) return;
      if (trial && r === row) { const o = it.own ||= cur.clone(), { r: x, g: y, b: z } = o; o.lerp(trial.t < trial.end && trial.hues[trial.k + Math.round(d)] || cur, 1 - Math.exp(-24 * dt)); c.play += Math.abs(o.r - x) + Math.abs(o.g - y) + Math.abs(o.b - z); }
      const nx = X / W * 2 - 1, ny = 1 - Y / H * 2, D = held > .001 ? away : D9, E = held > .001 ? fl : el, P1 = E[5], P0 = E[0], cx = -E[8], cy = -E[9], px = 2 * D / (P1 * H); it.at = [nx, ny, size]; it.holder.position.set((nx - cx) * D / P0, (ny - cy) * D / P1, -D - a * .8); const s = size * px / .75 * (1 - .5 * Math.min(1, taken)); it.s = s; it.holder.scale.setScalar(s * (1 + a * .8 / D)); if (en < 1) { const f = 1 - en, w = (d + .4) * 1.1 + f * 2.6, o = f * f; it.holder.position.x += Math.sin(w) * o * 5; it.holder.position.y -= o * 1.6; it.holder.position.z -= f * 9 + Math.cos(w) * o * 2; } // Einstieg: die Module kommen in einer Spirale aus der Tiefe
      const sway = near * (it.foot >= 0 ? .26 + Math.sin(time * .8) * .42 : Math.sin(time * .5) * .10) + d * .05 + (1 - en) * 4.2; // ein Fuß dreht sich weiter, die verchromte Haube bleibt vorn
      if (it.nook) { // Eckstück von der offenen Seite, für die linke Ecke gespiegelt, für eine Außenecke nach hinten geklappt. Nur in der Mitte wächst das angedeutete Nachbarfach heraus, am Finger zieht es sich wieder ein
        it.mir = damp(it.mir, c.mirror ? -1 : 1, 15, dt); const g = it.mir < 0 ? Math.min(-.04, it.mir) : Math.max(.04, it.mir), k = Math.max(0, 1 - a * 2.2) * Math.max(0, 1 - held * 1.5) * (1 - Math.min(1, taken * 1.6)), z = it.fold = damp(it.fold, c.out && mine ? -1 : 1, 15, dt); if (z < 0) it.back ||= it.outer(); it.inner.visible = z >= 0; if (it.back) it.back.h.visible = z < 0; e.set(.46, g * z * .62 + sway, 0, 'XYZ'); it.node.scale.x = g; it.node.scale.z = Math.max(.04, Math.abs(z)); for (const s of it.hints) { const u = s.material.uniforms; s.visible = k > .02; u.k.value = k * (2 - k); u.dim.value = dim * Math.min(1, k * 2); u.ink.value = c.ink; }
        { const h = 1 - held * held * (3 - 2 * held), m = z < 0 && it.back ? it.back.mid : it.mid; it.body.position.set(-m.x * h, 0, -m.z * h); if (it.earth) { it.earth.low.position.x = -it.mid.x * h; it.earth.low.position.z = -it.mid.z * h; } } // am Finger sitzt es wieder so wie in der ganzen Ecke
      } else e.set(.32, -.56 + sway, 0, 'XYZ');
      if (it.low) { // beim Wechsel zwischen breiter und schmaler Spalte zieht sich der Aufsatz zusammen
        const t = it.thin = damp(it.thin, c.slim ? 1 : 0, 15, dt), f = 1 - t * .493; for (const q of it.twins) { q.h.visible = q.slim === t >= .5; q.h.scale.x = q.slim ? f / .507 : f; }
        if (it.earth) { const { s, w } = it.earth; s.material.uniforms.half_.value.x = w * f / 2 - .02; s.scale.x = w * f + .9; }
      }
      it.node.quaternion.setFromEuler(e);
      if (held > .001) { // am Finger: echte Größe in der Entfernung des Möbels, neigt sich mit der Bewegung
        const T = c.drag || c.last || { x: X, y: Y }, z = stage.view.dist; c.last = T; F.set((T.x / W * 2 - 1 - cx) * z / P0, (1 - T.y / H * 2 - cy) * z / P1, -z); const k = it.foot >= 0 ? .5 + (1 / FOOT - .5) * c.snap : 1; q2.copy(camQ); // ein Fuß bleibt am Finger groß und wird erst unter der Leiter echt
        const tilt = 1 - c.snap; e.set(Math.max(-.5, Math.min(.5, vy * .00045)) * tilt, Math.max(-.6, Math.min(.6, vx * .00040)) * tilt, Math.max(-.45, Math.min(.45, -vx * .00032)) * tilt, 'XYZ'); q.setFromEuler(e); q2.premultiply(q);
        if (c.dock && c.snap > .001) { P.set(c.dock.x, c.dock.y, c.dock.z).applyMatrix4(stage.cam.matrixWorldInverse); F.lerp(P, c.snap); q.copy(camQ); if (c.dock.turn) q.multiply(YT[c.dock.turn]); q2.slerp(q, c.snap); }
        const h = held * held * (3 - 2 * held); it.holder.position.lerp(F, h); it.holder.scale.setScalar(it.holder.scale.x + (k - it.holder.scale.x) * h); it.node.quaternion.slerp(q2, h);
      }
      const soft = it.soft = (a > 1.5 || ar > .5 || c.fade > .04 && c.tfade > 0) && held < .01, glow = soft ? 0 : Math.max(0, 1 - held * 3) * (1 - c.inside) * (1 - Math.min(1, taken * 1.6)); if ((glow > .01 || c.inside > .01 && !soft && dim > .02) && !it.earth) it.earth = it.ground();
      if (stage.klein.ready) { // im Fotostudio: dasselbe Licht wie auf dem Möbel, ein Modul nach dem anderen stellt um. Im Zimmer und ohne Strahlen setzt place() es auf null
        if (it.nook && !it.back && it.film && a < .5 && !stage.klein.busy) it.back = it.outer(), it.back.h.visible = false; // die Form für die Außenecke steht bereit, bevor sie beim Ziehen gebraucht wird
        if (stage.klein.film > 0 && !it.film && !turned) { it.film = turned = true; } if (it.film) for (const m of it.mats) if (m.lit && !m.on) { m.on = true; m.mt.defines.KLEIN = 1; m.mt.userData.klein = { ...m.lit.u, kK: { value: KIND[m.k] } }; m.mt.needsUpdate = true; }
        if (it.film) for (const l of it.lit) { l.v ||= stage.klein.want(l.g); stage.klein.place(l.u, l.v, { body: it.body, holder: it.holder, tilt: it.nook ? .46 : .32, yaw: .38 + stage.view.yaw * .35, cam: stage.cam, held, film: stage.klein.film, shut: 1 - Math.min(1, it.open * 1.6), color: it.hue || it.own || cur, dt, rank: held > .001 ? -1 : it.d + (l.g !== it.lit[0].g ? 2 : 0) }); } }
      it.glow = glow; if (it.earth) { const u = it.earth.s.material.uniforms, i = c.inside; u.k.value = dim * Math.max(0, 1 - held * 3) * ((.55 - .15 * air) * (1 - i) + .86 * i) * (1 - .25 * air * stage.klein.film); u.fall.value = 9 - 4.8 * i - 2 * stage.klein.film; u.tight.value = stage.klein.film; } // auf Teppich und Dielen: ein breiter, weicher Schatten
      for (const m of it.mats) { const f = 1 + .35 * held, u = m.mt.userData; // am Finger so hell wie das Möbel
        if (m.k === 'paint') m.mt.color.copy(it.hue || it.own || cur).multiplyScalar(f); else m.mt.color.copy(m.base).multiplyScalar(f); m.mt.envMapIntensity = m.env * f;
        // hintere Module werden durchsichtig, vordere gehen in den Hintergrund über
        if (m.low) { u.vis.value = dim * glow; u.sink.value.y = .34 - .14 * air; u.haze.value.w = 0; } else { u.vis.value = soft ? dim : 1; u.haze.value.set(haze.r, haze.g, haze.b, soft ? 0 : 1 - dim); } }
    }); });
    if (!c.drag && c.held < .01) { c.last = null; c.dock = null; }
  };
  /** Weicher Durchgang: hintere Module. Scharfer Durchgang: nur die vorderen.
   *  Auf dem Foto hat das Modul am Finger die Perspektive des Zimmers und bekommt einen eigenen Durchgang. */
  c.show = mode => { let any = false; const own = stage.own; rows.forEach(l => l.forEach(it => { if (it.dimmed === undefined) return; const fly = own && it.held > .001, soft = it.soft, now = mode === 'soft', on = it.dimmed > .02, e = it.earth, low = now && on && !soft && it.held < .3;
    it.body.visible = mode === 'held' ? fly : !fly && soft === now; if (e) { e.low.visible = low && it.glow > .01 && it.fold > 0; e.s.visible = low; } it.holder.visible = on && (it.body.visible || !!e && low); any ||= it.holder.visible; })); return any; };
  /** Lage des mittleren Moduls in der Möbelwelt: von hier startet das neue Modul. side: beim Eckstück [links -1 oder rechts 1, außen -1 oder innen 1], dann gilt die Lage für die Mitte der ganzen Ecke */
  c.origin = (io, side) => {
    const it = rows[row][c.index()], off = it.body.position.clone().multiply(it.node.scale), lay = () => new THREE.Matrix4().compose(it.holder.position, it.node.quaternion, it.holder.scale).premultiply(stage.cam.matrixWorld);
    if (it.at && !(it.held > .001)) {
      const F = stage.flyCam.projectionMatrix.elements, [nx, ny, size] = it.at, far = Math.max(9, stage.view.dist * .8), put = D => { it.holder.position.set((nx + F[8]) * D / F[0], (ny + F[9]) * D / F[5], -D); it.holder.scale.setScalar(size * 2 * D / (F[5] * stage.size.H) / .75); }; put(far);
      if (side) { const [l, o] = side; e.setFromQuaternion(it.node.quaternion, 'XYZ'); e.y += (l * o - it.mir * it.fold) * .62; it.node.quaternion.setFromEuler(e); off.set(-it.mid.x * l, 0, -it.mid.z * o); } // gespiegelt so, wie es das Karussell für diese Seite zeigen würde
      // So weit weg läge es unter dem Boden und wäre die ersten Augenblicke verdeckt. Näher an der Kamera ist es im Bild genauso groß und fliegt sichtbar über dem Boden los
      const m = lay(), eye = stage.cam.matrixWorld.elements[13], { min: a, max: b } = it.bb; let y = eye; for (let i = 0; i < 8; i++) y = Math.min(y, P.set((b.x - a.x) * ((i & 1) - .5), i & 2 ? a.y : b.y, (b.z - a.z) * (i >> 2) - (b.z - a.z) / 2).applyMatrix4(m).y); if (y < .03) put(Math.max(.8, stage.flyCam.near * 1.1, far * (eye - .03) / (eye - y)));
    }
    const m = lay(), p = new THREE.Vector3(); m.decompose(p, q, scl); p.copy(off).applyMatrix4(m); c.away = it.held > .001 ? 0 : scl.x * .5 - it.holder.position.z;
    io[0] = p.x; io[1] = p.y; io[2] = p.z; io[3] = q.x; io[4] = q.y; io[5] = q.z; io[6] = q.w; io[7] = scl.x; c.take = 1; c.drag = c.dock = c.last = null; c.held = c.snap = 0; it.open = 0; it.wait = 1.6; it.was = 0;
  };
  return c;
}
