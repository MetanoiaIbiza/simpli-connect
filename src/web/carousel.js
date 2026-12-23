// 3D-Karussell: zwei Formatreihen (80er, 40er), Mitte scharf, außen dunkel und weich
import { damp } from './scene.js';
import { COLORS } from './design.js';
export function createCarousel(stage) {
  const { THREE, carScene, M } = stage; let rows = [], color = 3; const cur = new THREE.Color(COLORS[color].hex), want = cur.clone();
  const c = { pos: 0, target: 0, row: 0, rowPos: 0, take: 0, lift: 0, pointer: null };
  const make = (type, wide, m) => {
    const g = stage.moduleGeometry(type, wide, m), node = new THREE.Group(), refl = new THREE.Group(), mats = [];
    for (const k of Object.keys(M)) if (g[k]) for (const r of [node, refl]) {
      const mt = stage.patch(M[k].clone(), k === 'glass'); mt.color.set(k === 'glass' ? 0xffffff : M[k].color); mats.push({ mt, k, base: k === 'glass' ? new THREE.Color(...g.tint) : M[k].color.clone(), r: r === refl, env: M[k].envMapIntensity });
      const me = new THREE.Mesh(g[k], mt); me.frustumCulled = false; r.add(me);
    }
    refl.scale.y = -1; const holder = new THREE.Group(); holder.add(node, refl); holder.visible = false; carScene.add(holder); return { type, wide, holder, node, refl, mats, d: 9, s: 0 };
  };
  c.fill = (lists, m) => { rows.flat().forEach(i => { carScene.remove(i.holder); i.mats.forEach(q => q.mt.dispose()); }); rows = lists.map((l, r) => l.map(t => make(t, r === 0, m))); };
  c.list = () => rows[c.row]; c.color = i => { want.set(COLORS[i].hex); };
  c.index = () => { const n = rows[c.row].length; return ((Math.round(c.target) % n) + n) % n; };
  c.go = i => { const n = rows[c.row].length, a = c.index(); let d = i - a; if (d > n / 2) d -= n; if (d < -n / 2) d += n; c.target = Math.round(c.target) + d; };
  const q = new THREE.Quaternion(), e = new THREE.Euler(), up = new THREE.Vector3(), scl = new THREE.Vector3();
  /** L = {cx, y, unit, gap, step, rowGap, phone}: Pixelmaße aus dem Layout */
  c.update = (dt, L, time) => {
    c.pos = damp(c.pos, c.target, 9, dt); c.rowPos = damp(c.rowPos, c.row, 8, dt); c.take = damp(c.take, 0, 3.2, dt); cur.lerp(want, 1 - Math.exp(-7 * dt));
    const { W, H } = stage.size, P1 = stage.carCam.projectionMatrix.elements[5], P0 = stage.carCam.projectionMatrix.elements[0], D = 9, px = 2 * D / (P1 * H);
    rows.forEach((list, r) => { const n = list.length, slots = Math.max(n, 5); list.forEach((it, i) => {
      let d = i - c.pos; d -= Math.round(d / slots) * slots; if (n < 5) { d = i - c.pos; d -= Math.round(d / n) * n; }
      const a = Math.abs(d), dr = r - c.rowPos, ar = Math.abs(dr); it.d = a; it.dr = ar;
      const near = Math.exp(-a * a * 1.1) * (1 - Math.min(1, ar)), size = L.unit * (a < 1 ? 1 - .36 * a : Math.max(0, .64 - .11 * (a - 1))) * (1 - .45 * Math.min(1, ar)) * (it.wide ? 1 : 1.18);
      const X = L.cx + Math.sign(d) * (a < 1 ? a * L.gap : L.gap + (a - 1) * L.step) * (1 - .25 * Math.min(1, ar)), Y = L.y + Math.min(a, 1.4) * L.unit * .11 + dr * L.rowGap - near * c.lift;
      let dim = (a < 1 ? 1 - .46 * a : .54 - .27 * Math.min(2, a - 1)) * (ar > 0 ? (L.two ? 1 - .72 * Math.min(1, ar) : 1 - Math.min(1, ar * 1.4)) : 1); if (a > 2.4) dim *= Math.max(0, 1 - (a - 2.4) * 4); if (ar > 1.4) dim = 0;
      const taken = near > .6 ? c.take : 0; dim *= 1 - Math.min(1, taken * 1.6); it.holder.visible = dim > .02; if (!it.holder.visible) return;
      const cx = stage.view.cx, cy = stage.view.cy, nx = X / W * 2 - 1, ny = 1 - Y / H * 2;
      it.holder.position.set((nx - cx) * D / P0, (ny - cy) * D / P1, -D - a * .8); const s = size * px / .77 * (1 - .5 * Math.min(1, taken)); it.s = s; it.holder.scale.setScalar(s * (1 + a * .8 / D));
      e.set(.32, -.56 + near * Math.sin(time * .5) * .10 + d * .05, 0, 'XYZ'); it.node.quaternion.setFromEuler(e); it.mirror = !L.phone && ar < .3;
      // Spiegelbild unterhalb der Standfläche
      it.refl.position.set(0, -.60, 0); e.set(-.32, e.y, 0, 'XYZ'); it.refl.quaternion.setFromEuler(e);
      for (const m of it.mats) { const f = m.r ? dim * .05 : dim; if (m.k === 'paint') m.mt.color.copy(cur).multiplyScalar(f); else m.mt.color.copy(m.base).multiplyScalar(f); m.mt.envMapIntensity = m.env * (m.r ? dim * .25 : dim); if (m.k !== 'chrome') m.mt.roughness = M[m.k].roughness; }
      it.dimmed = dim;
    }); });
  };
  /** Weicher Durchgang: hintere Module und die Spiegelbilder der vorderen. Scharfer Durchgang: nur die vorderen. */
  c.show = (mode, mirror) => rows.forEach(l => l.forEach(it => { if (it.dimmed === undefined) return; const soft = it.d > 1.5 || it.dr > .5, now = mode === 'soft'; it.node.visible = soft === now; it.refl.visible = now && !soft && mirror && it.mirror; it.holder.visible = it.dimmed > .02 && (it.node.visible || it.refl.visible); }));
  /** Lage des mittleren Moduls in der Möbelwelt: von hier startet das neue Modul */
  c.origin = io => {
    const it = rows[c.row][c.index()], m = new THREE.Matrix4().compose(it.holder.position, it.node.quaternion, it.holder.scale); m.premultiply(stage.cam.matrixWorld); const p = new THREE.Vector3(); m.decompose(p, q, scl);
    io[0] = p.x; io[1] = p.y; io[2] = p.z; io[3] = q.x; io[4] = q.y; io[5] = q.z; io[6] = q.w; io[7] = scl.x; c.take = 1; c.lift = 0;
  };
  return c;
}
