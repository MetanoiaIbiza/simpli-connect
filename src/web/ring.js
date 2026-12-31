// Material-Ring: zehn echte Farbmuster auf einer Drehscheibe. Jedes ist eine 40er Leiter mit ihrer Seitenwand, so wie sie am Möbel sitzt: sieben Lacke, drei Gläser.
// Er springt aus dem Knopf „Material“ heraus und dreht mit dem Finger. Was vorn steht, gilt.
// Aus der Nähe (near) rollt er sich zu einer Wand ab: Farbe an Farbe, so groß, dass man die Struktur des Lacks sieht.
import { damp } from './scene.js';
import { shadeOf } from './carousel.js';
/** Lacke in der Reihenfolge von COLORS (design.js). Angemischt so, dass das vordere Muster bei Tageslicht genau den Farbwert des Herstellers zeigt: am gezeichneten Bild gemessen, höchstens 3 von 255 daneben, nur Grün behält einen Hauch mehr Rot. */
export const MIX = ['#eaebe6', '#2d2d2c', '#00b5f4', '#f4e200', '#008e1e', '#f06900', '#d2210c'];
const TAU = Math.PI * 2, WIDE = .38, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), soft = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Abstand auf dem Ring auf dem kürzesten Weg, in Plätzen */
export const apart = (slot, pos, n) => { const d = slot - pos; return d - Math.round(d / n) * n; };
/** Platz jedes Musters. Verschwindet eins (Glas gibt es nicht für jedes Modul), schrumpft sein Anteil w auf null und der Ring schließt sich. */
export function slots(w) { let n = 0; const at = w.map(k => { const s = n; n += k; return s; }); return { at, n: Math.max(n, 1) }; }
/** Aufstellung in einer Fläche box (Bildpunkte): Höhe eines Musters, Radius, Neigung der Scheibe. Vorn steht es unten in der Fläche, hinten schauen die übrigen wie eine Krone darüber.
 *  tall: Höhe eines Musters in Metern, yc: Mitte des Bilds, auf die alles zuläuft, unit: Meter je Bildpunkt in der vorderen Ebene, deep: ihr Abstand */
export function plan(box, { tall, yc, unit, deep, n = 10, reach = 2 }) {
  const high = Math.min(box.h * .58, box.w * .385), k = high / tall, R = reach * WIDE * Math.sqrt(n / 10), foot = box.y + box.h - high * .05, p = deep / (deep + 2 * R * k * unit * .97), up = foot - box.y - high * p - 4;
  return { k, R, foot, tilt: Math.asin(clamp((up - (foot - yc) * (1 - p)) / (2 * R * k * p), .05, .42)) };
}

export function createRing(stage) {
  const { THREE, carScene, M } = stage, U = { lens: { value: 0 }, vivid: { value: 0 }, lamp: { value: new THREE.Vector4(.3, 9, .12, 0) } }, D = 9, quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadeM = shadeOf(THREE);
  let list = [], N = 10; const P = new THREE.Vector3(), O = new THREE.Vector3(), W1 = new THREE.Vector3();
  /** from: Knopf, aus dem der Ring springt und in den er zurückfällt · close: aus der Nähe · open: Auswahl offen, sonst fällt er in den Knopf zurück, solange fade steigt */
  const r = { pos: 0, target: 0, fade: 1, tfade: 1, enter: 1, near: 0, close: false, open: false, from: null, gap: 120, row: 0, slim: false, calm: false, lean: 0 };
  const forms = [0, 1, 2, 3].map(m => stage.sampleGeometry(m)), low = new THREE.Box3(), size = new THREE.Vector3(); for (const k of Object.keys(M)) if (forms[0][k]) { forms[0][k].computeBoundingBox(); low.union(forms[0][k].boundingBox); } low.getSize(size); const base = low.min.y, tall = size.y, top = low.max.y;
  shadeM.uniforms.half_.value.set(WIDE / 2 - .01, .012); shadeM.uniforms.fall.value = 13; shadeM.uniforms.tight.value = .8;
  /** Lack, Glas, Chrom und Füße eines Musters. under: Spiegelbild im Boden */
  const wear = (g, into, mats, hue, under, matt) => { for (const k of Object.keys(M)) if (g[k] && !(under && k === 'foot')) {
    const lack = k === 'paint', pane = k === 'glass', m = (lack || pane || k === 'chrome') && !under ? stage.coat(M[k].clone(), { ...U, metal: { value: +(pane ? matt : !lack) } }, pane) : stage.patch(M[k].clone(), pane, true); m.color.set(pane ? 0xffffff : M[k].color); if (hue && lack) m.color.copy(hue); if (g.tint && pane) m.color.setRGB(...g.tint); mats.push({ m, k, under, base: m.color.clone(), env: M[k].envMapIntensity }); const o = new THREE.Mesh(g[k], m); o.frustumCulled = false; into.add(o); if (under) m.userData.sink.value.set(base, 1);
  } };
  const tiles = Array.from({ length: 10 }, (_, f) => {
    const g = forms[f < 7 ? 0 : f - 6], hue = f < 7 ? new THREE.Color(MIX[f]) : null, holder = new THREE.Group(), body = new THREE.Group(), twin = new THREE.Group(), mats = [], s = new THREE.Mesh(quad, shadeM);
    wear(g, body, mats, hue, false, f === 7); wear(g, twin, mats, hue, true); twin.scale.y = -1; twin.position.y = 2 * base; s.position.y = base + .0005; s.scale.set(WIDE + .92, 1, .964); s.frustumCulled = false; holder.add(body, twin, s); holder.visible = false; carScene.add(holder); return { f, holder, body, twin, s, mats, w: 1, on: true, seen: false, x: 0, y: 0, half: 0, z: 0 };
  });
  /** l: was zur Wahl steht, f nennt das Muster · first: beim Öffnen steht der Ring gleich in der neuen Zahl */
  r.fill = (l, first) => { const n = list.length || l.length; list = l; const turns = Math.floor(r.target / n) * n; r.pos -= turns; r.target -= turns; tiles.forEach(t => { t.on = l.some(q => q.f === t.f); if (first) t.w = +t.on; }); };
  r.list = () => list; r.solo = () => false; r.color = () => {};
  r.index = () => { const n = list.length || 1; return ((Math.round(r.target) % n) + n) % n; };
  r.go = i => { const n = list.length || 1; r.target = Math.round(r.target) + Math.round(apart(i, r.index(), n)); };
  /** Welches Muster liegt unter dem Finger? Das vorderste gewinnt. -1: keins */
  r.at = (x, y) => { let best = null; for (const t of tiles) if (t.seen && Math.abs(x - t.x) < t.half && y > t.top && y < t.bottom && (!best || t.z > best.z)) best = t; return best ? list.findIndex(q => q.f === best.f) : -1; };
  /** Auf dem eigenen Foto bleibt es bei Nacht dunkel, die Muster stehen trotzdem im Tageslicht */
  let noon = false; const lit = on => { if (on !== noon) { noon = on; U.vivid.value = +on; for (const t of tiles) for (const { m } of t.mats) { m.envMap = on ? stage.noon : null; m.envMapIntensity = 1; } } };
  /** L: Maße aus dem Layout (box: Fläche des Rings), day: Tageslicht, inside: im Zimmer, photo: auf dem eigenen Foto */
  r.update = (dt, L, time, day, inside, photo) => {
    lit(!!photo && !day);
    const { W, H } = stage.size, el = stage.carCam.projectionMatrix.elements, P0 = el[0], P1 = el[5], cx = -el[8], cy = -el[9], unit = 2 * D / (P1 * H), haze = stage.haze, calm = r.calm, B = L.box, spot = (x, y, o) => o.set((x / W * 2 - 1 - cx) * D / P0, (1 - y / H * 2 - cy) * D / P1, -D);
    r.pos = damp(r.pos, r.target, r.near > .4 ? 7.5 : 8.5, dt); r.near = damp(r.near, r.close && r.open ? 1 : 0, calm ? 1e3 : 5.2, dt); if (r.near < .0005) r.near = 0; r.fade = damp(r.fade, r.tfade, r.open ? 9 : 11, dt); if (r.fade < .001) r.fade = 0;
    tiles.forEach(t => { t.w = damp(t.w, t.on ? 1 : 0, calm ? 1e3 : 7, dt); if (Math.abs(t.w - t.on) < .002) t.w = +t.on; }); const q = slots(tiles.map(t => t.w)); N = q.n;
    const A = plan(B, { tall, yc: (1 - cy) / 2 * H, unit, deep: D, n: N, reach: L.phone && !L.lying ? 1.98 : 2.2 }), sa = Math.sin(A.tilt), ca = Math.cos(A.tilt), s0 = A.k * unit;
    // Wand aus der Nähe: auf dem Handy ist das Muster breiter als das Bild, die Naht zur nächsten Farbe steht rechts im Bild
    const e = r.near ? soft(r.near) : 0, per = Math.max(W < 700 ? 2050 : 2300, Math.min(3400, W * 1.7)), span = WIDE * per, s1 = per * unit, S = s0 * Math.pow(s1 / s0, e), g = e ? (S - s0) / (s1 - s0) : 0, wallX = span > W * .8 ? (L.lying || !L.phone ? L.cx + W * .2 : W * .80) - span / 2 : L.cx, wallY = B.y + 14;
    r.gap = A.k * A.R * TAU / N * (1 - e) + span * .62 * e; spot(L.cx, A.foot, P); if (r.from) spot(r.from.x, r.from.y, O); else O.copy(P);
    // Leuchte: Im Ring streift sie über das vordere Muster, aus der Nähe wandert ein schmaler Streifen über den Lack. Beim Neigen des Handys zieht sie mit.
    U.lens.value = clamp((r.near - .25) * 2.5, 0, 1); { const t = Math.sin(calm ? 1.1 : time * (.55 + .1 * e)); U.lamp.value.set(.32, (.34 - .30 * t) * (1 - e) + (calm ? -.03 : .02 + .17 * t) * e + r.lean * .5, .12 - .065 * e, (day ? 7 : 6) * (1 - .25 * e)); }
    const away = r.fade * r.fade * (3 - 2 * r.fade); shadeM.uniforms.k.value = (day ? .42 : .8) * (1 - away) * Math.min(1, r.enter * 1.4) * (1 - Math.min(1, e * 4));
    tiles.forEach((t, i) => {
      const d = apart(q.at[i] + (t.w - 1) / 2, r.pos, N), a = d * TAU / N, near = Math.exp(-d * d * 2.2), far = (1 - Math.cos(a)) / 2, X = A.R * Math.sin(a), Z = A.R * (Math.cos(a) - 1), lift = .022 * near;
      // Auftritt: eins nach dem anderen aus dem Knopf, in einem Bogen, mit etwas Schwung
      const k = r.enter >= 1 ? 1 : clamp((r.enter - Math.abs(d) / N * .62) / .62, 0, 1), u = k - 1, pop = k >= 1 ? 1 : 1 + 2.3 * u * u * u + 1.3 * u * u, turn = Math.sin(a) * .66 + (calm ? 0 : near * Math.sin(time * .7) * .07 * (1 - e)) + u * u * 3.4;
      const back = r.open ? 0 : away, scale = S * t.w * Math.max(.001, r.enter >= 1 ? 1 : pop * .92 + .08 * k) * (1 - back) * (1 - (r.open ? .25 * away : 0)) * (1 + .07 * near * (1 - e));
      const h = t.holder; h.position.set(P.x + s0 * X, P.y + s0 * (lift * ca - Z * sa), P.z + s0 * (lift * sa + Z * ca)); // Fußpunkt auf der Scheibe
      if (e) { spot(wallX + d * span, wallY, W1); W1.y -= (top - base) * s1; h.position.lerp(W1, g); }
      if (pop !== 1) { h.position.lerpVectors(O, h.position, pop); h.position.y += Math.sin(Math.PI * k) * .7; h.position.z += Math.sin(Math.PI * k) * .9; }
      if (back) h.position.lerp(O, back); else if (away) h.position.y -= away * (B.h + H - B.y - B.h) * unit * .9; // zurück in den Knopf, sonst taucht er unter den Rand
      h.scale.setScalar(scale); h.rotation.set(A.tilt * (1 - e), turn * (1 - e), 0, 'XYZ'); W1.set(0, -base, 0).applyEuler(h.rotation).multiplyScalar(scale); h.position.add(W1); // gedreht wird um den Fußpunkt
      const zf = D / -(h.position.z), px = zf / unit; t.x = ((h.position.x * P0 / -h.position.z + cx + 1) / 2) * W; const yq = (1 - (h.position.y * P1 / -h.position.z + cy)) / 2 * H; t.half = Math.max(8, WIDE / 2 * scale * px * Math.cos(turn * (1 - e))); t.top = yq - top * scale * px; t.bottom = yq - base * scale * px; t.z = h.position.z; t.scale = scale * px;
      h.visible = t.seen = t.w > .01 && r.fade < .97 && k > .01 && scale > .02 * s0 && t.x + t.half > -20 && t.x - t.half < W + 20 && t.top < H + 20; if (!h.visible) return;
      t.glow = clamp(1.25 - Math.abs(a) * .95, 0, 1) * (1 - Math.min(1, e * 4)) * (1 - away) * Math.min(1, k * k) * (inside ? 0 : 1);
      const fog = (day ? .05 : .12) * far * (1 - e); for (const m of t.mats) { const v = m.m.userData; if (m.under) { v.vis.value = t.glow; v.sink.value.y = day ? .22 : .36; v.haze.value.w = 0; } else { v.vis.value = 1; v.haze.value.set(haze.r, haze.g, haze.b, fog); } }
    });
  };
  /** Weicher Durchgang: Spiegelbilder und Schatten. Scharfer Durchgang: die Muster selbst. */
  r.show = mode => { let any = false; for (const t of tiles) { const ground = mode === 'soft', on = t.seen && mode !== 'held'; t.body.visible = on && !ground; t.twin.visible = on && ground && t.glow > .02; t.s.visible = on && ground && shadeM.uniforms.k.value > .01; t.holder.visible = on && (t.body.visible || t.twin.visible || t.s.visible); any ||= t.holder.visible; } return any; };
  r.tiles = tiles; r.U = U; r.size = { base, tall, top };
  return r;
}
