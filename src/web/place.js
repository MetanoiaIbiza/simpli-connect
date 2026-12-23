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
/** Erste Aufstellung: gerade zur Wand, ganz im freien Ausschnitt a zu sehen und so nah wie möglich */
export function settle(p, r, q, b, a) {
  q.turn = p.yaw || 0; q.px = (b[0] + b[3]) / 2; q.pz = (b[2] + b[5]) / 2; const X = a.x + a.w / 2;
  for (q.d = .9; q.d < 7; q.d *= 1.03) { const x0 = toScreen(p, r, 0, q.d).x, x1 = toScreen(p, r, 1, q.d).x; q.u = (X - x0) / (x1 - x0); const o = outline(p, r, q, b); if (o.near > .15 && o.x1 - o.x0 < a.w * .80 && o.x0 > a.x && o.x1 < a.x + a.w && o.y1 < a.y + a.h && o.y0 > a.y) return true; }
  q.d = 3; q.u = 0; return false;
}
/** Rastet auf die Wandrichtung ein: gibt [Winkel, eingerastet] zurück */
export function align(turn, yaw, reach = .085) { const k = Math.round((turn - yaw) / (Math.PI / 2)), t = yaw + k * Math.PI / 2; return Math.abs(turn - t) < reach ? [t, true] : [turn, false]; }
