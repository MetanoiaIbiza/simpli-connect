// Möbel auf dem Boden eines Fotos: rechnet zwischen Bildpunkt und Zimmerboden.
// p: Foto { w, f, pitch, roll }, r: Lage des Fotos auf dem Schirm in px.
// Bodenpunkte zählen in Kamerahöhen: u nach rechts, d nach vorn. So bleibt jeder Punkt im Bild, wo er ist, wenn sich nur der Maßstab ändert.
const axes = p => { const ct = Math.cos(p.pitch), st = Math.sin(p.pitch), cr = Math.cos(p.roll), sr = Math.sin(p.roll); return { R: [cr, -sr, 0], F: [sr * st, cr * st, -ct], U: [sr * ct, cr * ct, st] }; };
/** Bodenpunkt (u, d), y Kamerahöhen über dem Boden, als Punkt auf dem Schirm */
export function toScreen(p, r, u, d, y = 0) { const { R, F, U } = axes(p), c = [0, 1, 2].map(i => u * R[i] + d * F[i] + (y - 1) * U[i]), k = p.f * r.w / p.w / Math.max(.02, -c[2]); return { x: r.x + r.w / 2 + c[0] * k, y: r.y + r.h / 2 - c[1] * k, z: -c[2] }; }
/** Punkt auf dem Schirm als Bodenpunkt [u, d], höchstens far Kamerahöhen entfernt */
export function toFloor(p, r, x, y, far = 7) { const { R, F, U } = axes(p), k = p.f * r.w / p.w, v = [(x - r.x - r.w / 2) / k, (r.y + r.h / 2 - y) / k, -1], dot = a => a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a = dot(R), c = dot(F), b = Math.min(dot(U), -Math.hypot(a, c) / far); return [a / -b, c / -b]; }
/** Drehpunkt an eine andere Stelle des Möbels legen, ohne dass sich im Bild etwas bewegt */
export function pivot(q, x, z) { [q.u, q.d] = ground(q, x, z); q.px = x; q.pz = z; }
/** Punkt (x, z) des Möbels auf dem Zimmerboden */
export function ground(q, x, z) { const c = Math.cos(q.turn), s = Math.sin(q.turn), X = x - q.px, Z = z - q.pz; return [q.u + (c * X + s * Z) / q.h, q.d + (s * X - c * Z) / q.h]; }
/** Umriss des Möbels auf dem Schirm: b = [x0, y0, z0, x1, y1, z1] */
export function outline(p, r, q, b) { const o = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, near: 1e9 }; for (let i = 0; i < 8; i++) { const [u, d] = ground(q, b[i & 1 ? 3 : 0], b[i & 2 ? 5 : 2]), s = toScreen(p, r, u, d, b[i & 4 ? 4 : 1] / q.h); o.x0 = Math.min(o.x0, s.x); o.x1 = Math.max(o.x1, s.x); o.y0 = Math.min(o.y0, s.y); o.y1 = Math.max(o.y1, s.y); o.near = Math.min(o.near, s.z); } return o; }
/** Erste Aufstellung: gerade zur Wand, ganz im freien Ausschnitt a zu sehen und so nah wie möglich.
 *  Ist die Wand bekannt, kommt ihr Platz [u, d] mitten im Ausschnitt zurück, sonst null. Liegt sie zu nah für einen Anlauf, steht das Möbel gleich dort. */
export function settle(p, r, q, b, a) {
  q.turn = p.yaw || 0; q.px = (b[0] + b[3]) / 2; q.pz = (b[2] + b[5]) / 2; const X = a.x + a.w / 2, inside = (k, m = 0, o = outline(p, r, q, b)) => o.near > .15 && o.x1 - o.x0 < a.w * k && o.x0 > a.x - m && o.x1 < a.x + a.w + m && o.y1 < a.y + a.h + m && o.y0 > a.y - m;
  let free = null, wall = null; for (q.d = .9; q.d < 7 && !free; q.d *= 1.03) { const x0 = toScreen(p, r, 0, q.d).x, x1 = toScreen(p, r, 1, q.d).x; q.u = (X - x0) / (x1 - x0); if (inside(.80)) free = [q.u, q.d]; }
  if (Number.isFinite(p.room?.back)) { const t = p.room.back - (q.pz - b[2] + .01) / q.h; let best = 1e9; for (let i = -240; i <= 240; i++) { const [u, d] = across(p.room.yaw, i * .025, t), s = toScreen(p, r, u, d); if (s.z > .2 && Math.abs(s.x - X) < best) { best = Math.abs(s.x - X); q.u = u; q.d = d; } } if (best < 1e9) { dock(q, b, p.room); const gap = free ? along(p.room.yaw, q.u, q.d)[1] - along(p.room.yaw, ...free)[1] : 0; if (gap < .1 || inside(1, a.h * .12)) wall = [q.u, q.d]; if (wall && gap < .35) free = null; } }
  [q.u, q.d] = free || wall || [0, 3]; if (p.room) dock(q, b, p.room); return wall;
}
/** Rastet auf die Wandrichtung ein: gibt [Winkel, eingerastet] zurück */
export function align(turn, yaw, reach = .085) { const k = Math.round((turn - yaw) / (Math.PI / 2)), t = yaw + k * Math.PI / 2; return Math.abs(turn - t) < reach ? [t, true] : [turn, false]; }

// ---------- Wände ----------
// room: { yaw, back, left, right } in Kamerahöhen. a läuft an der hinteren Wand entlang nach rechts, b auf sie zu.
export const along = (yaw, u, d) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [u * c + d * s, d * c - u * s]; };
export const across = (yaw, a, b) => { const c = Math.cos(yaw), s = Math.sin(yaw); return [a * c - b * s, a * s + b * c]; };
/** Drehung, bei der das Möbel mit dem Rücken an dieser Wand steht */
export const facing = { back: 0, left: Math.PI / 2, right: -Math.PI / 2 };
/** Wie weit das Möbel vom Drehpunkt aus reicht, mit 1 cm Luft: nach links, nach rechts, zur hinteren Wand */
function reach(q, b, room) {
  const w = q.turn - room.yaw, c = Math.cos(w), s = Math.sin(w), A = [], B = [], g = .01 / q.h;
  for (const x of [b[0], b[3]]) for (const z of [b[2], b[5]]) { const X = x - q.px, Z = z - q.pz; A.push((c * X + s * Z) / q.h); B.push((s * X - c * Z) / q.h); }
  return { a0: Math.min(...A) - g, a1: Math.max(...A) + g, b1: Math.max(...B) + g, straight: Math.abs(Math.sin(2 * w)) < .02 };
}
/** Zieht das Möbel zum Punkt (x, y) auf dem Schirm. Liegt er hinter einer Wand, gleitet es an ihr entlang dorthin, wo es dem Finger im Bild am nächsten ist.
 *  Zurück kommt je Wand, wie viele px der Finger dahinter ist. */
export function lead(p, r, q, b, room, x, y) {
  [q.u, q.d] = toFloor(p, r, x, y); const off = {}; if (!room) return off; const { a0, a1, b1 } = reach(q, b, room), T = room.back - b1, l = room.left - a0, h = room.right - a1; let [a, t] = along(room.yaw, q.u, q.d);
  const slide = (k, a2, t2, da, dt) => { const s = i => toScreen(p, r, ...across(room.yaw, a2 + da * i, t2 + dt * i)); let o = s(0), n = s(.5); if (n.z < .2) n = s(-.5); if (o.z < .2 || n.z < .2) return; const X = n.x - o.x, Y = n.y - o.y, m = ((x - o.x) * X + (y - o.y) * Y) / (X * X + Y * Y || 1), fx = o.x + X * m, fy = o.y + Y * m; off[k] = Math.hypot(x - fx, y - fy); const f = along(room.yaw, ...toFloor(p, r, fx, fy)); if (da) a = f[0]; else t = f[1]; };
  if (t > T) { t = T; slide('back', a, T, 1, 0); }
  if (l < h) { if (a < l) { a = l; slide('left', l, T, 0, 1); } else if (a > h) { a = h; slide('right', h, T, 0, 1); } }
  [q.u, q.d] = across(room.yaw, a, Math.min(t, T)); return off;
}
/** Hält das Möbel im Zimmer: Was in der Wand steckt, kommt heraus, was gerade steht und nah ist, rastet mit 1 cm Luft an.
 *  Ändert q.u und q.d. near(Wand, von, nach) sagt, ob der Weg kurz genug ist. Zurück kommt, welche Wände berührt werden und wie weit das Möbel darin steckte. */
export function dock(q, b, room, near = () => false) {
  const on = {}; if (!room) return on; let [a, t] = along(room.yaw, q.u, q.d); const { a0, a1, b1, straight } = reach(q, b, room);
  const touch = (k, over, na, nt) => { if (over > -1e-4 || straight && Number.isFinite(over) && near(k, across(room.yaw, a, t), across(room.yaw, na, nt))) { a = na; t = nt; on[k] = Math.max(over, 1e-6); } };
  touch('back', t + b1 - room.back, a, room.back - b1);
  if (a1 - a0 < room.right - room.left) { touch('left', room.left - a - a0, room.left - a0, t); touch('right', a + a1 - room.right, room.right - a1, t); }
  [q.u, q.d] = across(room.yaw, a, t); return on;
}
/** Wände als Halbebenen im Maß des Möbels: [nx, nz, c], im Zimmer gilt nx * x + nz * z < c */
export function planes(q, room) {
  if (!room) return []; const [a, t] = along(room.yaw, q.u, q.d), w = q.turn - room.yaw, c = Math.cos(w), s = Math.sin(w), one = (nx, nz, gap) => [nx, nz, gap * q.h + nx * q.px + nz * q.pz];
  return [one(s, -c, room.back - t), one(-c, -s, a - room.left), one(c, s, room.right - a)];
}
