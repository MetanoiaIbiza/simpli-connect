// 3D-Karussell: drei Reihen (80er, 40er, Eckstücke), Mitte scharf, außen dunkel und weich. Die nächste Reihe steht darunter.
// Das mittlere Modul zeigt kurz, wie es aufgeht, und lässt sich mit dem Finger ans Möbel ziehen.
import { damp } from './scene.js';
import { COLORS } from './design.js';
const POSES = 10, ARM = .185; // so weit rechts der Mitte eines Eckstücks sitzt das angedeutete Nachbarfach am Eckfeld
export function createCarousel(stage) {
  const { THREE, carScene, M } = stage; let rows = [], todo = [], look = 0, color = 3, tick = 0; const pos = [], target = [], arm = new THREE.Color('#74777e'), cur = new THREE.Color(COLORS[color].hex), want = cur.clone();
  /** held 0..1: am Finger · snap 0..1: am Magneten · fade: Rest des Karussells ausgeblendet */
  let row = 0; const c = { rowPos: 0, rowGo: 0, take: 0, fade: 0, tfade: 0, drag: null, held: 0, snap: 0, dock: null, mirror: false, enter: 1,
    get pos() { return pos[row]; }, set pos(v) { pos[row] = v; }, get target() { return target[row]; }, set target(v) { target[row] = v; },
    get row() { return row; }, set row(v) { if (v === 2) while (todo.length) rows[2].push(make(todo.shift(), look)); row = v; } };
  const make = (q, m) => {
    const { type, w, nook } = q, wide = w === 80, g = stage.moduleGeometry(type, (wide ? 1 : 0) | (nook ? 2 : 0), m), node = new THREE.Group(), refl = new THREE.Group(), side = new THREE.Group(), mats = [], fronts = [];
    const fill = (src, into, r, a) => { for (const k of Object.keys(M)) if (src[k]) {
      const mt = stage.patch(M[k].clone(), k === 'glass', true); mt.color.set(k === 'glass' ? 0xffffff : M[k].color); mats.push({ mt, k, base: k === 'glass' ? new THREE.Color(...src.tint) : M[k].color.clone(), r, a, env: M[k].envMapIntensity });
      const me = new THREE.Mesh(src[k], mt); me.frustumCulled = false; into.add(me);
    } };
    if (g.arm) { fill(g.arm, side, false, true); node.add(side); } for (const root of nook ? [node] : [node, refl]) { fill(g, root, root === refl); g.fronts.forEach((f, i) => { const h = new THREE.Group(); fill(f, h, root === refl); root.add(h); (fronts[i] ??= { poses: f.poses, on: [] }).on.push(h); }); }
    refl.scale.y = -1; const holder = new THREE.Group(); holder.add(node, refl); holder.visible = false; carScene.add(holder); return { ...q, holder, node, refl, side, mats, fronts, size: nook ? wide ? .66 : .74 : wide ? 1 : 1.18, mir: 1, d: 9, s: 0, open: 0, wait: .5, was: 0 };
  };
  c.fill = (lists, m) => { rows.flat().forEach(i => { carScene.remove(i.holder); i.mats.forEach(q => q.mt.dispose()); }); look = m; todo = [...lists[2]]; rows = [lists[0].map(q => make(q, m)), lists[1].map(q => make(q, m)), []]; lists.forEach((_, r) => { pos[r] = target[r] = 0; }); }; // Eckstücke entstehen nach und nach, spätestens wenn sie gebraucht werden
  c.list = () => rows[row]; c.color = i => { want.set(COLORS[i].hex); };
  c.index = () => { const n = rows[row].length; return ((Math.round(c.target) % n) + n) % n; };
  c.go = i => { const n = rows[row].length, a = c.index(); let d = i - a; if (d > n / 2) d -= n; if (d < -n / 2) d += n; c.target = Math.round(c.target) + d; };
  /** Front des mittleren Moduls noch einmal zeigen */
  c.peek = () => { const it = rows[row][c.index()]; it.wait = 0; it.was = 1; };
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), scl = new THREE.Vector3(), P = new THREE.Vector3(), F = new THREE.Vector3(), camQ = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), YT = [null, new THREE.Quaternion().setFromAxisAngle(UP, -Math.PI / 2), new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2)];
  const swing = (it, v) => { for (const f of it.fronts) { const t = v * (POSES - 1), i = Math.min(POSES - 2, t | 0), a = f.poses[i], b = f.poses[i + 1]; for (const h of f.on) { h.position.lerpVectors(a.p, b.p, t - i); h.quaternion.slerpQuaternions(a.q, b.q, t - i); } } };
  let vx = 0, vy = 0, px0 = 0, py0 = 0;
  /** L = {cx, y, unit, gap, step, rowGap, phone}: Pixelmaße aus dem Layout */
  c.update = (dt, L, time) => {
    const R = rows.length; if (todo.length && !c.tfade && c.fade < .05 && !c.drag && ++tick % 5 === 0) rows[2].push(make(todo.shift(), look));
    pos.forEach((v, r) => { pos[r] = damp(v, target[r], 9, dt); }); { let k = ((row - Math.round(c.rowGo)) % R + R) % R; if (k > R / 2) k -= R; c.rowGo += k; } c.rowPos = damp(c.rowPos, c.rowGo, 8, dt); // reihum: nach den Eckstücken kommen wieder die 80er
    c.take = damp(c.take, 0, 3.2, dt); c.fade = damp(c.fade, c.tfade, 8, dt); cur.lerp(want, 1 - Math.exp(-7 * dt));
    c.held = damp(c.held, c.drag ? 1 : 0, c.drag ? 13 : 9, dt); c.snap = damp(c.snap, c.drag && c.dock ? 1 : 0, 15, dt);
    if (c.drag) { const k = 1 - Math.exp(-16 * dt), s = Math.max(dt, .004); vx += ((c.drag.x - px0) / s - vx) * k; vy += ((c.drag.y - py0) / s - vy) * k; px0 = c.drag.x; py0 = c.drag.y; } else { vx = damp(vx, 0, 6, dt); vy = damp(vy, 0, 6, dt); }
    const { W, H } = stage.size, el = stage.carCam.projectionMatrix.elements, fl = stage.flyCam.projectionMatrix.elements, D = 9, centre = rows[row][c.index()], photo = stage.photoOn; stage.cam.getWorldQuaternion(camQ).invert();
    rows.forEach((list, r) => { const n = list.length, slots = Math.max(n, 5); let dr = ((r - c.rowPos) % R + R) % R; if (dr > R - 1) dr -= R; list.forEach((it, i) => {
      let d = i - pos[r]; d -= Math.round(d / slots) * slots; if (n < 5) { d = i - pos[r]; d -= Math.round(d / n) * n; }
      const a = Math.abs(d), ar = Math.abs(dr), mine = it === centre; it.d = a; it.dr = ar;
      const near = Math.exp(-a * a * 1.1) * (1 - Math.min(1, ar)), off = c.fade * (1 - (mine ? c.held : 0)), size = L.unit * (photo ? 1 - off : 1) * (a < 1 ? 1 - .36 * a : Math.max(0, .64 - .11 * (a - 1))) * (1 - .45 * Math.min(1, ar)) * it.size;
      const X = L.cx + Math.sign(d) * (a < 1 ? a * L.gap : L.gap + (a - 1) * L.step) * (1 - .25 * Math.min(1, ar)), Y = L.y + Math.min(a, 1.4) * L.unit * .11 + dr * L.rowGap;
      let dim = (a < 1 ? 1 - .46 * a : .54 - .27 * Math.min(2, a - 1)) * (ar > 0 ? (L.two ? 1 - .72 * Math.min(1, ar) : 1 - Math.min(1, ar * 1.4)) : 1); if (a > 2.4) dim *= Math.max(0, 1 - (a - 2.4) * 4); if (ar > 1.4) dim = 0; if (dr < 0) dim *= Math.max(0, 1 + dr * 1.5); // nach oben verschwindet eine Reihe ganz
      const taken = near > .6 ? c.take : 0, held = mine ? c.held : 0; dim *= 1 - Math.min(1, taken * 1.6); dim = dim * (photo ? 1 : 1 - off) + (1 - dim) * held; if (photo && off > .97) dim = 0; const en = c.enter >= 1 ? 1 : 1 - (1 - Math.min(1, Math.max(0, c.enter * 1.7 - Math.min(4, a) * .15 - Math.min(1, ar) * .10))) ** 3; dim *= Math.min(1, en * 2.2); it.holder.visible = dim > .02; // auf dem Foto schrumpft das Karussell weg statt dunkel zu werden
      it.dimmed = dim; it.held = held;
      // kurz öffnen, sobald ein Modul in der Mitte ankommt
      if (mine && a < .12 && !c.drag && taken < .1) it.wait -= dt; else if (a > .4 || c.drag) { it.wait = .45; it.was = 0; }
      if (it.wait < 0 && !it.was) it.was = 1; if (it.was) it.was += dt; const show = it.was && it.was < 2.1 ? .72 : 0; it.open = damp(it.open, show, show ? 4.5 : 6, dt); if (it.fronts.length) swing(it, it.open < .002 ? 0 : it.open);
      if (!it.holder.visible) return;
      const nx = X / W * 2 - 1, ny = 1 - Y / H * 2, E = held > .001 ? fl : el, P1 = E[5], P0 = E[0], cx = -E[8], cy = -E[9], px = 2 * D / (P1 * H); it.at = [nx, ny, size]; it.holder.position.set((nx - cx) * D / P0, (ny - cy) * D / P1, -D - a * .8); const s = size * px / .75 * (1 - .5 * Math.min(1, taken)); it.s = s; it.holder.scale.setScalar(s * (1 + a * .8 / D)); if (en < 1) { const f = 1 - en, w = (d + .4) * 1.1 + f * 2.6, o = f * f; it.holder.position.x += Math.sin(w) * o * 5; it.holder.position.y -= o * 1.6; it.holder.position.z -= f * 9 + Math.cos(w) * o * 2; } // Einstieg: die Module kommen in einer Spirale aus der Tiefe
      const sway = near * Math.sin(time * .5) * .10 + d * .05 + (1 - en) * 4.2;
      if (it.nook) { // Eckstück von der offenen Seite, für die linke Ecke gespiegelt; am Finger zieht sich das angedeutete Nachbarfach ein
        it.mir = damp(it.mir, c.mirror ? -1 : 1, 15, dt); const g = it.mir < 0 ? Math.min(-.04, it.mir) : Math.max(.04, it.mir), k = Math.max(0, 1 - held * 1.5); e.set(.46, g * .62 + sway, 0, 'XYZ'); it.node.scale.x = g; it.side.visible = k > .02; it.side.scale.x = Math.max(.02, k); it.side.position.x = ARM * (1 - k);
      } else e.set(.32, -.56 + sway, 0, 'XYZ');
      it.node.quaternion.setFromEuler(e); it.mirror = !it.nook && !L.phone && ar < .3 && a > .5 && !c.drag;
      if (held > .001) { // am Finger: echte Größe in der Entfernung des Möbels, neigt sich mit der Bewegung
        const T = c.drag || c.last || { x: X, y: Y }, z = stage.view.dist; c.last = T; F.set((T.x / W * 2 - 1 - cx) * z / P0, (1 - T.y / H * 2 - cy) * z / P1, -z); let k = 1; q2.copy(camQ);
        const tilt = 1 - c.snap; e.set(Math.max(-.5, Math.min(.5, vy * .00045)) * tilt, Math.max(-.6, Math.min(.6, vx * .00040)) * tilt, Math.max(-.45, Math.min(.45, -vx * .00032)) * tilt, 'XYZ'); q.setFromEuler(e); q2.premultiply(q);
        if (c.dock && c.snap > .001) { P.set(c.dock.x, c.dock.y, c.dock.z).applyMatrix4(stage.cam.matrixWorldInverse); F.lerp(P, c.snap); q.copy(camQ); if (c.dock.turn) q.multiply(YT[c.dock.turn]); q2.slerp(q, c.snap); }
        const h = held * held * (3 - 2 * held); it.holder.position.lerp(F, h); it.holder.scale.setScalar(it.holder.scale.x + (k - it.holder.scale.x) * h); it.node.quaternion.slerp(q2, h);
      }
      // Spiegelbild unterhalb der Standfläche
      it.refl.position.set(0, -.60, 0); e.set(-.32, -.56 + d * .05, 0, 'XYZ'); it.refl.quaternion.setFromEuler(e);
      for (const m of it.mats) { const f = m.r ? dim * .05 : dim * (1 + .35 * held); // am Finger so hell wie das Möbel
        if (m.k === 'paint') m.mt.color.copy(m.a ? arm : cur).multiplyScalar(f); else m.mt.color.copy(m.base).multiplyScalar(m.a ? f * .5 : f); m.mt.envMapIntensity = m.env * (m.r ? dim * .25 : dim * (m.a ? .5 : 1 + .35 * held)); }
    }); });
    if (!c.drag && c.held < .01) { c.last = null; c.dock = null; }
  };
  /** Weicher Durchgang: hintere Module und die Spiegelbilder der vorderen. Scharfer Durchgang: nur die vorderen.
   *  Auf dem Foto hat das Modul am Finger die Perspektive des Zimmers und bekommt einen eigenen Durchgang. */
  c.show = (mode, mirror) => { let any = false; const own = stage.photoOn; rows.forEach(l => l.forEach(it => { if (it.dimmed === undefined) return; const fly = own && it.held > .001, soft = (it.d > 1.5 || it.dr > .5) && it.held < .01, now = mode === 'soft'; it.node.visible = mode === 'held' ? fly : !fly && soft === now; it.refl.visible = now && !soft && mirror && it.mirror; it.holder.visible = it.dimmed > .02 && (it.node.visible || it.refl.visible); any ||= it.holder.visible; })); return any; };
  /** Lage des mittleren Moduls in der Möbelwelt: von hier startet das neue Modul */
  c.origin = io => {
    const it = rows[row][c.index()]; if (it.at && !(it.held > .001)) { const F = stage.flyCam.projectionMatrix.elements, [nx, ny, size] = it.at; it.holder.position.set((nx + F[8]) * 9 / F[0], (ny + F[9]) * 9 / F[5], -9); it.holder.scale.setScalar(size * 18 / (F[5] * stage.size.H) / .75); }
    const m = new THREE.Matrix4().compose(it.holder.position, it.node.quaternion, it.holder.scale); m.premultiply(stage.cam.matrixWorld); const p = new THREE.Vector3(); m.decompose(p, q, scl);
    io[0] = p.x; io[1] = p.y; io[2] = p.z; io[3] = q.x; io[4] = q.y; io[5] = q.z; io[6] = q.w; io[7] = scl.x; c.take = 1; c.drag = c.dock = c.last = null; c.held = c.snap = 0; it.open = 0; it.wait = 1.6; it.was = 0;
  };
  return c;
}
