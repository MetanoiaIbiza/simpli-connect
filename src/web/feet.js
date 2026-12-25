// Die beiden Füße, die es statt der schwarzen gibt: verchromter Stellfuß (SIM030) und Rolle (SIM029), nach den Produktfotos gebaut.
// y = 0 ist der Boden, +z zeigt nach vorn, die Achse der Schraube liegt bei x = z = 0. Endungen: _c verchromt, _b schwarz.
// Nur three selbst, keine Zusätze: Die Spiele laden diese Datei auch.
import { BufferGeometry, BufferAttribute } from 'three';

const TAU = Math.PI * 2, WHITE = [4.5 / 1536, 2 / 1536]; // heller Punkt im Bild der gebackenen Schatten: Diese Teile haben keine
/** Sammelt Flächen zu einer Form */
function form() {
  const P = [], N = [], I = [], f = {
    /** Profil aus [Radius, Höhe] um die Hochachse gedreht. Es läuft außen von unten nach oben, dann zeigt die Fläche nach außen. soft: runde Wölbung, flat: ebene Seiten (Sechskant), arc: Ausschnitt [Anfang, Länge], move: Lage */
    turn(profile, n, { soft = false, flat = false, arc = [0, TAU], move = (x, y, z) => [x, y, z] } = {}) {
      const dir = profile.slice(1).map(([r, h], i) => { const a = h - profile[i][1], b = profile[i][0] - r, l = Math.hypot(a, b) || 1; return [a / l, b / l]; }), o = move(0, 0, 0);
      const put = (r, h, t, [nr, nh], face) => { const c = Math.cos(t), s = Math.sin(t), fc = Math.cos(face), fs = Math.sin(face), q = move(nr * fc, nh, nr * fs); P.push(...move(r * c, h, r * s)); N.push(q[0] - o[0], q[1] - o[1], q[2] - o[2]); return P.length / 3 - 1; };
      const mean = (a, b) => { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
      for (let j = 0; j < dir.length; j++) {
        const [r0, h0] = profile[j], [r1, h1] = profile[j + 1], n0 = soft && j ? mean(dir[j - 1], dir[j]) : dir[j], n1 = soft && j + 1 < dir.length ? mean(dir[j], dir[j + 1]) : dir[j], row = [];
        for (let i = 0; i <= n; i++) { const t = arc[0] + arc[1] * i / n; if (flat && i) { const m = arc[0] + arc[1] * (i - .5) / n, u = arc[0] + arc[1] * (i - 1) / n; row.push([put(r0, h0, u, n0, m), put(r1, h1, u, n1, m), put(r0, h0, t, n0, m), put(r1, h1, t, n1, m)]); } else if (!flat) row.push([put(r0, h0, t, n0, t), put(r1, h1, t, n1, t)]); }
        const quad = (a, d, b, c) => { if (r1 > 1e-7) I.push(b, d, c); if (r0 > 1e-7) I.push(a, d, b); }; // a unten, d oben, b und c daneben
        if (flat) row.forEach(([a, d, b, c]) => quad(a, d, b, c)); else for (let i = 0; i < n; i++) quad(row[i][0], row[i][1], row[i + 1][0], row[i + 1][1]);
      } return f;
    },
    /** Quader, um die Querachse gekippt */
    box(w, h, d, x, y, z, tilt = 0) {
      const c = Math.cos(tilt), s = Math.sin(tilt); for (const [ax, u, v] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const k of [-1, 1]) {
        const at = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], m = [0, 0, 0]; q[ax] = k; q[u] = a; q[v] = b; m[ax] = k; const e = [q[0] * w / 2, q[1] * h / 2, q[2] * d / 2]; P.push(x + e[0], y + e[1] * c - e[2] * s, z + e[1] * s + e[2] * c); N.push(m[0], m[1] * c - m[2] * s, m[1] * s + m[2] * c); }
        I.push(...(k > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => at + i));
      } return f;
    },
    done() {
      const g = new BufferGeometry(), n = P.length / 3, U = new Float32Array(n * 2); for (let i = 0; i < n; i++) U.set(WHITE, i * 2);
      g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('uv', new BufferAttribute(U, 2)); g.setIndex(new BufferAttribute(new Uint16Array(I), 1)); return g;
    },
  }; return f;
}
/** Scheibe oder Mutter von y0 bis y1 mit kleiner Fase */
const disc = (r, y0, y1, e = .0004) => [[0, y0], [r - e, y0], [r, y0 + e], [r, y1 - e], [r - e, y1], [0, y1]];
/** Gewinde: Rillen im Abstand p */
const thread = (r, y0, y1, p = .0019, t = .00045) => { const o = [[0, y0], [r, y0]], n = Math.round((y1 - y0) / p); for (let i = 0; i < n; i++) o.push([r + t, y0 + (i + .5) * p], [r, y0 + (i + 1) * p]); o.push([0, y0 + n * p]); return o; };
const arch = (r0, h0, r1, h1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [r0 + (r1 - r0) * (1 - Math.cos(a)), h0 + (h1 - h0) * Math.sin(a)]; }); // Viertelbogen von (r0, h0) nach (r1, h1)

export function feet() {
  // Stellfuß: Gummi unten, Bördelrand, gewölbter Teller, Mutter, Gewindestange, Kontermutter am Rohr
  const plate = form().turn([[.0244, .0028], [.0258, .0030], [.0261, .0036], [.0256, .0043], ...arch(.0252, .0045, .0085, .0112, 7)], 36, { soft: true }).turn(disc(.011, .0104, .0126), 24).turn(disc(.0082, .0126, .0190), 6, { flat: true }).turn(thread(.0040, .0188, .0410), 14).turn(disc(.0082, .0405, .0455), 6, { flat: true }).turn([[.0042, .0454], [.0042, .0600], [0, .0600]], 14);
  // Rolle: zwei Räder auf einer Achse vor der Schraube, darüber die verchromte Haube. s = 1 rechts, -1 links, die Außenseite des Rads ist der Anfang des Profils
  const Y = .025, Z = .012, across = s => (x, y, z) => [s * (.0138 - y), Y + s * x, Z + z], flank = arch(.0250, -.0024, .0212, -.0060, 3).reverse();
  const tread = [[0, -.0046], [.0150, -.0046], [.0166, -.0060], ...flank, ...flank.map(([r, h]) => [r, -h]).reverse(), [.0120, .0060]], wheels = form(); for (const s of [-1, 1]) wheels.turn(tread, 32, { move: across(s) });
  wheels.box(.0130, .0150, .0250, 0, .0320, .0110);
  const hood = form().turn([[.0256, .0200], [.0256, -.0200], [.0264, -.0200], [.0264, .0200], [.0256, .0200]], 32, { arc: [-Math.PI * 7 / 12, Math.PI * 7 / 6], move: (x, y, z) => [-y, Y + x, Z + z] }) // Bogen über den Rädern, vorn und hinten bis knapp unter die Achse
    .turn([[.0085, .0480], [.0100, .0480], [.0090, .0545], [0, .0545]], 24).turn(disc(.0086, .0544, .0560, .0003), 24).turn(disc(.0078, .0560, .0600), 6, { flat: true }).turn([[.0040, .0595], [.0040, .0800], [0, .0800]], 14);
  // Bremse, nur vorn: Hebel unter der Mutter, daran das geriffelte Pedal, leicht nach oben gestellt
  const brake = form().box(.0080, .0036, .0280, 0, .0490, .0225, -.10).box(.0220, .0040, .0140, 0, .0512, .0430, -.20); for (let i = 0; i < 4; i++) brake.box(.0196, .0010, .0009, 0, .0525 + i * .00058, .0386 + i * .0029, -.20);
  return { rolle_c: hood.done(), rolle_b: wheels.done(), bremse_b: brake.done(), teller_c: plate.done(), teller_b: form().turn(disc(.0256, 0, .0032, .0006), 36).done() };
}
