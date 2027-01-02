// Vorgerechnetes Licht für die Bauansicht: dasselbe Fotostudio wie bei den Strahlen (strahlen.js), nur entsteht es nicht in jedem Bild neu.
// Ein Raster aus Würfeln von drei Zentimetern umgibt das Möbel. In jedem Würfel steht, welche Leuchten dort zu sehen sind, aus welcher Richtung es offen ist
// und welche Farbe die Teile ringsum zurückwerfen. Für den Boden gibt es eine eigene Karte. Beides rechnet ein Helfer neben der Seite, und zwar schon in dem Moment,
// in dem ein Modul gewählt ist. Landet es, blendet das neue Licht ein. Beim Drehen ändert sich nichts daran, darum rauscht und flackert es nicht.
// Gebraucht wird das überall, wo die Strahlen fehlen: auf schwächeren Handys, und bis die Strahlen übersetzt sind.
import * as THREE from 'three';
import { NA, PANELS, createPanels } from './studiolicht.js'; import { SMALL, mat } from './parts.js'; import { blech, BLECH, FRONTS, FUGE_V, GRIFF } from './blech.js';

/** Rechnet Raster und Bodenkarte. Steht für sich allein, denn der Quelltext geht als Text an den Helfer: Hier darf nichts von außen vorkommen.
 *  M: je Quader drei Halbachsen und die Mitte, C: Farben, lo/n/step: das Raster, lamp: Leuchten, tent: Helligkeit des Zelts unten, ringsum, oben, floor: { lo, n, step } */
export function* bake({ M, C, K, lo, n, step, lamp, tent, floor }) {
  const [nx, ny, nz] = n, N = nx * ny * nz, L = lamp.length / 16, D = 56, abs = Math.abs, R = new Float64Array(K * 12), side = new Uint8Array(K * 6), BL = new Float32Array(K * 6);
  for (let s = 0; s < K; s++) { const m = s * 12; for (let c = 0; c < 3; c++) { const e = abs(M[m + c]) + abs(M[m + 3 + c]) + abs(M[m + 6 + c]) + 1e-4; BL[s * 6 + c] = M[m + 9 + c] - e; BL[s * 6 + 3 + c] = M[m + 9 + c] + e; }
    for (let k = 0; k < 3; k++) { const a = M[m + k * 3], b = M[m + k * 3 + 1], c = M[m + k * 3 + 2], l = 1 / Math.max(a * a + b * b + c * c, 1e-12), o = m + k * 4; R[o] = a * l; R[o + 1] = b * l; R[o + 2] = c * l; R[o + 3] = -(a * M[m + 9] + b * M[m + 10] + c * M[m + 11]) * l; const x = abs(a) > abs(b) ? abs(a) > abs(c) ? 0 : 2 : abs(b) > abs(c) ? 1 : 2, neg = [a, b, c][x] < 0 ? 1 : 0; side[s * 6 + k * 2] = x * 2 + neg; side[s * 6 + k * 2 + 1] = x * 2 + 1 - neg; } } // in welche der sechs Richtungen schaut jede Seite
  // ---------- Suchbaum ----------
  const ids = Array.from({ length: K }, (_, i) => i), box = new Float32Array(Math.max(1, K * 2) * 6), skip = new Int32Array(Math.max(1, K * 2)), leaf = new Int32Array(Math.max(1, K * 2)).fill(-1); let nodes = 0;
  const split = (a, b) => { const i = nodes++, o = i * 6; for (let c = 0; c < 3; c++) { box[o + c] = 1e9; box[o + 3 + c] = -1e9; } for (let j = a; j < b; j++) for (let c = 0; c < 3; c++) { box[o + c] = Math.min(box[o + c], BL[ids[j] * 6 + c]); box[o + 3 + c] = Math.max(box[o + 3 + c], BL[ids[j] * 6 + 3 + c]); }
    if (b - a === 1) leaf[i] = ids[a]; else { let c = 0; for (let k = 1; k < 3; k++) if (box[o + 3 + k] - box[o + k] > box[o + 3 + c] - box[o + c]) c = k; const part = ids.slice(a, b).sort((p, q) => BL[p * 6 + c] + BL[p * 6 + 3 + c] - BL[q * 6 + c] - BL[q * 6 + 3 + c]); for (let j = a; j < b; j++) ids[j] = part[j - a]; const m = a + b >> 1; split(a, m); split(m, b); } skip[i] = nodes; }; if (K) split(0, K);
  let hs = -1, hf = 0, tf = 0;
  /** Eintritt des Strahls in den Quader s, oder −1. Beginnt er darin, zählt der Quader nicht */
  const enter = (s, x, y, z, dx, dy, dz) => { let a = -1e30, b = 1e30, f = 0; for (let k = 0, o = s * 12; k < 3; k++, o += 4) { const q = R[o] * x + R[o + 1] * y + R[o + 2] * z + R[o + 3]; let e = R[o] * dx + R[o + 1] * dy + R[o + 2] * dz; if (abs(e) < 1e-12) e = 1e-12; const v = 1 / e, u = (e > 0 ? -1 - q : 1 - q) * v, w = (e > 0 ? 1 - q : -1 - q) * v; if (u > a) { a = u; f = k * 2 + (e > 0 ? 1 : 0); } if (w < b) b = w; if (a >= b) return -1; } tf = f; return a > 0 ? a : -1; };
  /** Weg bis zum nächsten Quader, höchstens far. any: Hauptsache etwas im Weg */
  const walk = (x, y, z, dx, dy, dz, far, any) => { const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); hs = -1; for (let i = 0; i < nodes;) { const o = i * 6; let a = (box[o] - x) * ix, b = (box[o + 3] - x) * ix, t; if (a > b) { t = a; a = b; b = t; } let c = (box[o + 1] - y) * iy, d = (box[o + 4] - y) * iy; if (c > d) { t = c; c = d; d = t; } if (c > a) a = c; if (d < b) b = d; c = (box[o + 2] - z) * iz; d = (box[o + 5] - z) * iz; if (c > d) { t = c; c = d; d = t; } if (c > a) a = c; if (d < b) b = d; if (a > b || b < 0 || a > far) { i = skip[i]; continue; } if (leaf[i] >= 0) { t = enter(leaf[i], x, y, z, dx, dy, dz); if (t > 1e-4 && t < far) { far = t; hs = leaf[i]; hf = tf; if (any) return far; } } i++; } return far; };
  // ---------- Leuchten ----------
  /** Licht der Leuchte l auf einer Fläche am Punkt mit Richtung (a, b, c), ohne Schatten: wie lampE in studiolicht.js */
  const lit = (l, x, y, z, a, b, c) => { const o = l * 16; let s = 0; for (let k = 0; k < 4; k++) { const u = k & 1 ? .577 : -.577, v = k < 2 ? -.577 : .577, X = lamp[o] + lamp[o + 3] * u + lamp[o + 6] * v - x, Y = lamp[o + 1] + lamp[o + 4] * u + lamp[o + 7] * v - y, Z = lamp[o + 2] + lamp[o + 5] * u + lamp[o + 8] * v - z, r = X * X + Y * Y + Z * Z, p = a * X + b * Y + c * Z, q = -(lamp[o + 9] * X + lamp[o + 10] * Y + lamp[o + 11] * Z); if (p > 0 && q > 0) s += p * q / (r * (r + lamp[o + 12] * .02)); } return s * .25 * lamp[o + 13]; };
  const SPOT = Array.from({ length: 32 }, (_, i) => [(.5 + i * .7548777) % 1 * 2 - 1, (.5 + i * .5698403) % 1 * 2 - 1]), last = new Int32Array(L * 32).fill(-1);
  /** Ist die Stelle i der Leuchte l von hier zu sehen? Meist verdeckt sie derselbe Quader wie nebenan */
  const sees = (l, i, x, y, z) => { const o = l * 16, [u, v] = SPOT[i], X = lamp[o] + lamp[o + 3] * u + lamp[o + 6] * v - x, Y = lamp[o + 1] + lamp[o + 4] * u + lamp[o + 7] * v - y, Z = lamp[o + 2] + lamp[o + 5] * u + lamp[o + 8] * v - z, c = l * 32 + i; if (last[c] >= 0) { const t = enter(last[c], x, y, z, X, Y, Z); if (t > 1e-4 && t < .99) return 0; } walk(x, y, z, X, Y, Z, .99, true); last[c] = hs; return hs < 0 ? 1 : 0; };
  const sky = y => { const s = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); }; return y < 0 ? tent[1] + (tent[0] - tent[1]) * s(0, .5, -y) : tent[1] + (tent[2] - tent[1]) * s(0, .85, y); };
  // ---------- Raster: aus welcher Richtung ist es offen, was steht im Weg ----------
  // Entlang einer Zeile von Würfeln trifft ein Strahl fester Richtung einen Quader genau in einem zusammenhängenden Stück. Darum wird nicht jeder Würfel geprüft, sondern je Zeile Anfang und Ende dieses Stücks ausgerechnet.
  // Vier Zeilen nebeneinander haben jeweils andere Richtungen, und acht Würfel andere Stellen auf den Leuchten. Beim Glätten hebt sich das genau auf: viermal so fein für dieselbe Zeit
  const DIR = Array.from({ length: D * 4 }, (_, i) => { const y = 1 - (i + .5) * 2 / (D * 4), r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; }), who = new Uint16Array(N * D), way = new Uint16Array(N * D), inside = new Uint8Array(N), F = new Float32Array(N * 4), V = new Float32Array(N * 5), B = new Float32Array(N * 3), T = new Float32Array(nx), W = new Int32Array(nx), q = new Float64Array(K * 3), LV = [0, 1, 2, 3, 5];
  const U = new Float64Array(K * 3 * D * 4), g = new Float64Array(K * 3); for (let s = 0; s < K; s++) for (let k = 0; k < 3; k++) { g[s * 3 + k] = R[s * 12 + k * 4] * step; for (let d = 0; d < D * 4; d++) { const v = R[s * 12 + k * 4] * DIR[d][0] + R[s * 12 + k * 4 + 1] * DIR[d][1] + R[s * 12 + k * 4 + 2] * DIR[d][2]; U[(d * K + s) * 3 + k] = 1 / (abs(v) < 1e-9 ? 1e-9 : v); } } yield;
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++, i += nx) {
    const px = lo[0] + .5 * step, py = lo[1] + (y + .5) * step, pz = lo[2] + (z + .5) * step, set = y & 1 | (z & 1) << 1;
    for (let s = 0, o = 0; s < K; s++, o += 3) { for (let k = 0, r = s * 12; k < 3; k++, r += 4) q[o + k] = R[r] * px + R[r + 1] * py + R[r + 2] * pz + R[r + 3]; if (abs(q[o + 1]) > 1 && abs(g[o + 1]) < 1e-9 || abs(q[o + 2]) > 1 && abs(g[o + 2]) < 1e-9) continue; for (let x = 0; x < nx; x++) if (abs(q[o] + g[o] * x) < 1 && abs(q[o + 1] + g[o + 1] * x) < 1 && abs(q[o + 2] + g[o + 2] * x) < 1) inside[i + x] = 1; }
    for (let d = 0; d < D; d++) { T.fill(1e9); W.fill(-1); const at = d * 4 + set, [dx, dy, dz] = DIR[at];
      for (let s = 0, o = 0, e = at * K * 3; s < K; s++, o += 3, e += 3) { let a = 0, b = nx - 1; const u0 = U[e], u1 = U[e + 1], u2 = U[e + 2], w0 = -q[o] * u0, w1 = -q[o + 1] * u1, w2 = -q[o + 2] * u2, m0 = -g[o] * u0, m1 = -g[o + 1] * u1, m2 = -g[o + 2] * u2, h0 = abs(u0), h1 = abs(u1), h2 = abs(u2);
        for (let k = 0; k < 3; k++) { const w = k ? k > 1 ? w2 - w0 : w1 - w2 : w0 - w1, m = k ? k > 1 ? m2 - m0 : m1 - m2 : m0 - m1, h = k ? k > 1 ? h2 + h0 : h1 + h2 : h0 + h1; if (abs(m) < 1e-12) { if (abs(w) >= h) { b = -1; break; } continue; } const p = (-h - w) / m, r = (h - w) / m, x0 = p < r ? p : r, x1 = p < r ? r : p; if (x0 >= a) a = Math.floor(x0) + 1; if (x1 <= b) b = Math.ceil(x1) - 1; if (a > b) break; }
        for (let x = a; x <= b; x++) { const t0 = w0 - h0 + m0 * x, t1 = w1 - h1 + m1 * x, t2 = w2 - h2 + m2 * x; let t = t0, f = 0; if (t1 > t) { t = t1; f = 1; } if (t2 > t) { t = t2; f = 2; } if (t > 1e-4 && t < T[x]) { T[x] = t; W[x] = s * 6 + f * 2 + ((f ? f > 1 ? u2 : u1 : u0) > 0 ? 1 : 0); } } }
      for (let x = 0; x < nx; x++) { const o = (i + x) * 4; if (W[x] < 0) { F[o] += dx; F[o + 1] += dy; F[o + 2] += dz; F[o + 3]++; } else { who[(i + x) * D + d] = W[x] + 1; way[(i + x) * D + d] = Math.min(65535, T[x] * 8e3); } } }
    for (let x = 0; x < nx; x++) { const o = (i + x) * 4; F[o] *= 3 / D; F[o + 1] *= 3 / D; F[o + 2] *= 3 / D; F[o + 3] /= D; if (inside[i + x]) continue; const p = lo[0] + (x + .5) * step, k = (x & 1 | (y & 1) << 1 | (z & 1) << 2) * 4; for (let c = 0; c < 5; c++) { let v = 0; for (let j = 0; j < 4; j++) v += sees(LV[c], k + j, p, py, pz); V[(i + x) * 5 + c] = v / 4; } } yield;
  }
  // ---------- Glätten, aber nie durch ein Blech hindurch ----------
  const st = [1, nx, nx * ny], wall = new Uint8Array(N); for (let s = 0; s < K; s++) { const h = [0, 1, 2].map(k => Math.hypot(M[s * 12 + k * 3], M[s * 12 + k * 3 + 1], M[s * 12 + k * 3 + 2])); if (h.filter(v => v > step).length < 2) continue; const a = [], b = []; for (let c = 0; c < 3; c++) { a[c] = Math.max(0, Math.floor((BL[s * 6 + c] - lo[c]) / step - 1.5)); b[c] = Math.min(n[c] - 1, Math.ceil((BL[s * 6 + 3 + c] - lo[c]) / step + .5)); }
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) for (let c = 0; c < 3; c++) { const t = enter(s, lo[0] + (x + .5) * step, lo[1] + (y + .5) * step, lo[2] + (z + .5) * step, c === 0 ? step : 0, c === 1 ? step : 0, c === 2 ? step : 0); if (t > 0 && t < 1) wall[z * st[2] + y * nx + x] |= 1 << c; } }
  /** Würfel im Blech übernehmen das Mittel ihrer Nachbarn, danach einmal je Achse glätten */
  const calm = (A, w) => { const s = new Float64Array(w); for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = z * st[2] + y * nx + x; if (!inside[i]) continue; s.fill(0); let k = 0; for (let v = 0; v < 27; v++) { const X = x + v % 3 - 1, Y = y + (v / 3 | 0) % 3 - 1, Z = z + (v / 9 | 0) - 1; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) continue; const j = Z * st[2] + Y * nx + X; if (inside[j]) continue; for (let c = 0; c < w; c++) s[c] += A[j * w + c]; k++; } for (let c = 0; c < w; c++) A[i * w + c] = k ? s[c] / k : 0; }
    const G = new Float32Array(Math.max(nx, ny, nz) * w); for (let c = 0; c < 3; c++) { const S = st[c], [u, v] = c ? c > 1 ? [0, 1] : [0, 2] : [1, 2]; for (let a = 0; a < n[u]; a++) for (let b = 0; b < n[v]; b++) { const o = a * st[u] + b * st[v]; for (let i = 0; i < n[c]; i++) { const j = o + i * S, l = i && !inside[j - S] && !inside[j] && !(wall[j - S] >> c & 1) ? j - S : j, r = i < n[c] - 1 && !inside[j + S] && !inside[j] && !(wall[j] >> c & 1) ? j + S : j; for (let k = 0; k < w; k++) G[i * w + k] = (A[l * w + k] + A[j * w + k] * 2 + A[r * w + k]) / 4; } for (let i = 0; i < n[c]; i++) for (let k = 0; k < w; k++) A[(o + i * S) * w + k] = G[i * w + k]; } } };
  calm(F, 4); yield; calm(V, 5); yield;
  // ---------- Was die Teile zurückwerfen ----------
  const E = new Float32Array(N * 6), AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; // Licht auf Flächen in die sechs Richtungen
  for (let z = 0, i = 0; z < nz; z++) { for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) { const X = lo[0] + (x + .5) * step, Y = lo[1] + (y + .5) * step, Z = lo[2] + (z + .5) * step; for (let a = 0; a < 6; a++) { const [ax, ay, az] = AX[a]; let e = sky(ay) * Math.max(0, Math.min(1, F[i * 4 + 3] + .6667 * (F[i * 4] * ax + F[i * 4 + 1] * ay + F[i * 4 + 2] * az))); for (let l = 0; l < L; l++) { const v = V[i * 5 + (l > 4 ? 4 : l === 4 ? 2 : l)]; if (v > 0) e += v * lit(l, X, Y, Z, ax, ay, az); } E[i * 6 + a] = e; } } yield; }
  const cell = (x, y, z) => { const a = Math.max(0, Math.min(nx - 1, Math.floor((x - lo[0]) / step))), b = Math.max(0, Math.min(ny - 1, Math.floor((y - lo[1]) / step))), c = Math.max(0, Math.min(nz - 1, Math.floor((z - lo[2]) / step))); return c * st[2] + b * nx + a; };
  for (let z = 0, i = 0; z < nz; z++) { for (let y = 0; y < ny; y++) { const set = y & 1 | (z & 1) << 1; for (let x = 0; x < nx; x++, i++) { let k = 0, r = 0, s = 0, t = 0; for (let d = 0; d < D; d++) { const w = who[i * D + d]; if (!w) continue; const b = (w - 1) / 6 | 0, f = side[w - 1], v = DIR[d * 4 + set], l = way[i * D + d] / 8e3, a = AX[f], e = E[cell(lo[0] + (x + .5) * step + v[0] * l + a[0] * step * .8, lo[1] + (y + .5) * step + v[1] * l + a[1] * step * .8, lo[2] + (z + .5) * step + v[2] * l + a[2] * step * .8) * 6 + f]; r += C[b * 3] * e; s += C[b * 3 + 1] * e; t += C[b * 3 + 2] * e; k++; } if (k) { B[i * 3] = r / k; B[i * 3 + 1] = s / k; B[i * 3 + 2] = t / k; } } } yield; }
  calm(B, 3); yield;
  // ---------- Boden: Licht mit Möbel im Verhältnis zu Licht ohne ----------
  const [fw, fd] = floor.n, P = new Float32Array(fw * fd * 3), FD = 24, UP = Array.from({ length: FD * 4 }, (_, i) => { const r = Math.sqrt((i + .5) / (FD * 4)), a = i * 2.399963; return [r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]; });
  for (let z = 0; z < fd; z++) { for (let x = 0; x < fw; x++) { const X = floor.lo[0] + (x + .5) * floor.step, Z = floor.lo[1] + (z + .5) * floor.step, set = x & 1 | (z & 1) << 1; let all = 0, r = 0, s = 0, t = 0; for (let l = 0; l < L; l++) { const e = lit(l, X, .002, Z, 0, 1, 0); if (e <= 1e-5) continue; let v = 0; for (let j = 0; j < 8; j++) v += sees(l, set * 8 + j, X, .002, Z); v *= e / 8; all += e; r += v; s += v; t += v; }
    for (let d = 0; d < FD; d++) { const [a, b, c] = UP[d * 4 + set], far = walk(X, .002, Z, a, b, c, 9, false), e = sky(b) / FD; all += e; if (hs < 0) { r += e; s += e; t += e; continue; } const f = side[hs * 6 + hf], w = E[cell(X + a * far + AX[f][0] * step * .8, b * far + AX[f][1] * step * .8, Z + c * far + AX[f][2] * step * .8) * 6 + f] / FD, o = hs * 3; r += C[o] * w; s += C[o + 1] * w; t += C[o + 2] * w; }
    const o = (z * fw + x) * 3; P[o] = r / all; P[o + 1] = s / all; P[o + 2] = t / all; } yield; }
  for (const [S, a, b] of [[3, fd, fw], [fw * 3, fw, fd]]) { const O = S === 3 ? fw * 3 : 3, G = new Float32Array(b * 3); for (let i = 0; i < a; i++) { for (let j = 0; j < b; j++) for (let k = 0; k < 3; k++) { const o = i * O + j * S + k; G[j * 3 + k] = (P[j ? o - S : o] + P[o] * 2 + P[j < b - 1 ? o + S : o]) / 4; } for (let j = 0; j < b; j++) for (let k = 0; k < 3; k++) P[i * O + j * S + k] = G[j * 3 + k]; } }
  // ---------- Einpacken: drei Raster hintereinander in ein Bild ----------
  const by = v => Math.round(Math.max(0, Math.min(1, v)) * 255), vol = new Uint8Array(N * 12), map = new Uint8Array(fw * fd * 4);
  for (let i = 0; i < N; i++) { for (let c = 0; c < 3; c++) { vol[i * 4 + c] = by(F[i * 4 + c] / 3 + .5); vol[(N * 2 + i) * 4 + c] = by(Math.sqrt(B[i * 3 + c])); } vol[i * 4 + 3] = by(F[i * 4 + 3]); for (let c = 0; c < 4; c++) vol[(N + i) * 4 + c] = by(V[i * 5 + c]); vol[(N * 2 + i) * 4 + 3] = by(V[i * 5 + 4]); }
  for (let i = 0; i < fw * fd; i++) { for (let c = 0; c < 3; c++) map[i * 4 + c] = by(Math.sqrt(P[i * 3 + c] / 1.5)); map[i * 4 + 3] = 255; }
  return { vol, map };
}

/** Läuft im Helfer: rechnet in Happen und lässt liegen, was ein neuerer Auftrag überholt hat */
function helper(bake) {
  let now = 0; onmessage = async e => { const { id, job } = e.data, g = bake(job); now = id; let r, t = performance.now(); for (;;) { r = g.next(); if (r.done) break; if (performance.now() - t > 40) { await new Promise(k => setTimeout(k)); if (now !== id) return; t = performance.now(); } } postMessage({ id, ...r.value }, [r.value.vol.buffer, r.value.map.buffer]); };
}

/** Licht aus dem Raster an der Stelle p mit Richtung n. a: offene Richtung und Offenheit, b: Leuchten 0 bis 3, c: Licht der Teile ringsum und Leuchte 5 */
const LOOK = `precision highp sampler3D; uniform sampler3D rV,rW; uniform vec4 rVa,rVb,rWa,rWb; uniform float rN;
  void block(sampler3D t,vec4 lo,vec4 n,vec3 p,vec3 d,out vec4 a,out vec4 b,out vec4 c){ vec3 q=(p+d*lo.w*.95-lo.xyz)/lo.w, o=max(max(-q,q-n.xyz),0.); float in_=smoothstep(5.,0.,length(o)); q=clamp(q,vec3(.5),n.xyz-.5)/n.xyz; q.z/=3.; a=texture(t,q); q.z+=1./3.; b=texture(t,q); q.z+=1./3.; c=texture(t,q); a=mix(vec4(.5,.5,.5,1.),a,in_); b=mix(vec4(1.),b,in_); c=mix(vec4(0.,0.,0.,1.),c,in_); }
  void look(vec3 p,vec3 d,out vec4 a,out vec4 b,out vec4 c){ if(rN<.999) block(rV,rVa,rVb,p,d,a,b,c); if(rN>.001){ vec4 x,y,z; block(rW,rWa,rWb,p,d,x,y,z); if(rN<.999){ a=mix(a,x,rN); b=mix(b,y,rN); c=mix(c,z,rN); } else { a=x; b=y; c=z; } } a.xyz=(a.xyz-.5)*3.; c.rgb*=c.rgb*(1.+.8*(1.-a.w)); }` /* in Fächern springt das Licht mehrmals hin und her, gerechnet ist nur der erste Sprung */;
/** Dasselbe für den Boden: Licht mit Möbel im Verhältnis zu Licht ohne. Außerhalb der Karte ist es 1 */
export const RASTER_AT = `uniform sampler2D rF,rG; uniform vec4 rFa,rGa; uniform float rN,rK;
  vec3 sheet(sampler2D t,vec4 a,vec2 p){ vec2 q=(p-a.xy)*a.zw, m=smoothstep(0.,.10,min(q,1.-q)); vec3 c=texture2D(t,q).rgb; return mix(vec3(1.),c*c*1.5,m.x*m.y); }
  vec3 rasterAt(vec2 p){ return rN<.001?sheet(rF,rFa,p):rN>.999?sheet(rG,rGa,p):mix(sheet(rF,rFa,p),sheet(rG,rGa,p),rN); }\n`;

const V3 = THREE.Vector3, V4 = THREE.Vector4, TONE = { chrome: [.69, .70, .72], steel: [.44, .46, .50], cast: [.26, .27, .28], foot: [.004, .004, .004], messing: [.74, .52, .19] }, solid = n => !SMALL.has(n) && !GRIFF.has(n) && mat(n) !== 'glass' && !/^(conn|cin|cout|clip|gside|gs|gb)/.test(n);
/** cells, sheet: höchste Zahl der Würfel und der Bildpunkte der Bodenkarte. spare: ein zweiter Kern, der das Möbel schon fertig aufstellt, während die Teile noch fliegen */
export function createRaster({ inst, form, geo, res, wearing, engine, spare, make, ao, sheen, mark, dawn, grit, gloss, panels, cells = 45e3, sheet = 16e3 }) {
  const tex3 = (n, d) => { const t = new THREE.Data3DTexture(d, n[0], n[1], n[2] * 3); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }, tex2 = (n, d) => { const t = new THREE.DataTexture(d, n[0], n[1], THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  const none = () => ({ v: tex3([1, 1, 1], new Uint8Array([128, 128, 128, 255, 255, 255, 255, 255, 0, 0, 0, 255])), f: tex2([1, 1], new Uint8Array([208, 208, 208, 255])), va: new V4(0, 0, 0, .03), vb: new V4(1, 1, 1, 0), fa: new V4(0, 0, 1, 1) });
  const F = { rF: { value: null }, rG: { value: null }, rFa: { value: null }, rGa: { value: null }, rN: { value: 0 }, rK: { value: 0 } }, U = { rV: { value: null }, rW: { value: null }, rVa: { value: null }, rVb: { value: null }, rWa: { value: null }, rWb: { value: null }, rN: F.rN, aoT: { value: ao }, sheen: { value: sheen }, mark, pale: mark.pale, ink: mark.ink, apart: { value: 0 }, dawn, gndC: { value: new V3() }, ...panels.U };
  let old = none(), neu = old, next = null, goal = 1, share = null, loaded = false; const show = () => { U.rV.value = old.v; U.rVa.value = old.va; U.rVb.value = old.vb; U.rW.value = neu.v; U.rWa.value = neu.va; U.rWb.value = neu.vb; F.rF.value = old.f; F.rFa.value = old.fa; F.rG.value = neu.f; F.rGa.value = neu.fa; }, drop = q => { q.v.dispose(); q.f.dispose(); }; show();

  // ---------- Materialien ----------
  const lean = (kind, o = {}) => new THREE.ShaderMaterial({ name: 'Raster ' + kind, defines: { [kind]: 1 }, uniforms: { ...U, tone: { value: new V3(...o.color) }, ...(kind === 'LACK' ? { res, ...blech(geo, o.name) } : {}) }, side: o.side || THREE.FrontSide, polygonOffset: !!o.back, polygonOffsetFactor: 1, polygonOffsetUnits: 4,
    vertexShader: (kind === 'LACK' ? 'uniform vec2 res;' + FUGE_V : '') + `attribute vec4 aExt; varying vec4 vExt; centroid varying vec3 vAo; varying vec3 vW,vLoc,vIns,vCol; centroid varying vec3 vN; varying vec3 vM;
      void main(){ mat4 m=modelMatrix;
      #ifdef USE_INSTANCING
        m=m*instanceMatrix; vIns=instanceMatrix[3].xyz;
      #endif
      vCol=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        vCol=instanceColor;
      #endif
      vec3 at=position;
      #ifdef LACK
        vBx=vec4(m[0].xyz,normal.z); at=spread(at,-(viewMatrix*(m*vec4(position,1.))).z*2./(projectionMatrix[1][1]*res.y));
      #endif
      vec4 w=m*vec4(at,1.); vW=w.xyz; vLoc=at; vExt=aExt; vAo=vec3(uv,normal.y); vN=vM=mat3(m)*(normal/max(vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz)),1e-8)); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: LOOK + PANELS + `uniform sampler2D aoT; uniform vec3 sheen,tone,gndC,dawn,pale; uniform vec4 ink; uniform float mark,apart; varying vec4 vExt; centroid varying vec3 vAo; varying vec3 vW,vLoc,vIns,vCol; centroid varying vec3 vN; varying vec3 vM; float sq(float x){ return x*x; }
      ${kind === 'LACK' ? BLECH + grit : ''}
      float sees(vec4 a,vec3 d){ return smoothstep(.10,1.,a.w+dot(a.xyz,d)); }
      vec3 around(vec3 o,vec3 d,float ru){ vec3 c=tentAt(d,true); if(d.y<-.01) c=mix(c,gndC,exp(-sq(o.y/-d.y)*.04)*smoothstep(-.01,-.16,d.y)); vec3 e=d; float f=1.; if(d.y<0.){ e=normalize(vec3(d.x,-d.y*.35,d.z)); f=smoothstep(-.62,-.30,d.y); } return c+min(panels(o,e,ru,true)*f,vec3(4.5)); }
      void main(){ vec3 n=normalize(vN), e=normalize(cameraPosition-vW), p=vW, k; if(!gl_FrontFacing) n=-n; float aoV=max(mix(1.,texture2D(aoT,vAo.xy).r,mix(vExt.y,vExt.x,step(.5,vAo.z))),0.), crease=smoothstep(0.,.05,aoV)*mix(1.,aoV,.45), nv=1.-clamp(dot(n,e),0.,1.);
        vec4 a,b,c; look(p,n,a,b,c); a=mix(a,vec4(0.,0.,0.,1.),apart); b=mix(b,vec4(1.),apart); c.w=mix(c.w,1.,apart); /* zerlegt steht jedes Teil frei im Licht, auch der Boden eines eben noch geschlossenen Fachs */ float open=clamp(a.w+.6667*dot(a.xyz,n),0.,1.);
      #ifdef CHROM
        vec3 nm=normalize(vM), nx=dFdx(nm), ny=dFdy(nm), s=vec3(0.), near=c.rgb+gndC*.1; float lx=length(nx), ly=length(ny), ru=.09+.30*min(lx+ly,1.6); nx*=min(1.5,1.4/max(lx,1e-4)); ny*=min(1.5,1.4/max(ly,1e-4));
        for(int i=0;i<RAYS;i++){ vec2 h=vec2((float(i)+.5)/float(RAYS),fract(float(i)*.618034+.309))*2.-1.; h=sign(h)*(1.-sqrt(1.-abs(h))); vec3 m=normalize(n+nx*h.x+ny*h.y); if(dot(m,e)<.02) m=normalize(m+e*(.04-dot(m,e))); vec3 d=reflect(-e,m); s+=mix(near,around(p,d,ru),sees(a,d)); }
        vec3 col=tone; k=s/float(RAYS)*col; crease=mix(crease,1.,smoothstep(.15,.9,lx+ly));
      #else
        vec3 E=tentAt(n,false)*open+c.rgb*(1.-open), col=vCol*tone, N=n; float v[7]; v[0]=b.x; v[1]=b.y; v[2]=b.z; v[3]=b.w; v[4]=b.z; v[5]=c.w; v[6]=0.; float bar=0.;
      #ifdef LACK
        vec2 q; vec3 X,Y; bool held=barNear(vLoc,n,q,X,Y); if(held){ E*=1.-barDim(q); for(int i=0;i<6;i++) if(aK[i].y>0.&&v[i]>.004) v[i]*=1.-barLamp(i,p,q,X,Y,n); } // Schatten des Griffs, siehe blech.js
      #endif
        vec3 E0=E; for(int i=0;i<6;i++) if(aK[i].y>0.&&v[i]>.004) E+=aC[i]*(lampE(i,p,n)*v[i]);
        if(dawn.z>0.) E=max(E,E0+vec3(1.,.92,.79)*(dawn.z*(1.-smoothstep(dawn.x,dawn.y,-(viewMatrix*vec4(vW,1.)).z))*max(dot((viewMatrix*vec4(n,0.)).xyz,vec3(-.298,.596,.745)),0.))); // Startlicht, siehe scene.js
        float ru=${(gloss * gloss * 1.35).toFixed(4)}, F=.04+.62*sq(sq(nv))*nv;
      #ifdef LACK
        { float fw=length(fwidth(vLoc)); vec3 kn=grit(vLoc*1100.)*.006*exp(-sq(fw*1100.)*3.)+peel(PT*vLoc*200.)*PT*.0068*exp(-sq(fw*200.)*3.)+grit(vLoc*80.)*.0020+sin(vIns*vec3(7.1,9.3,5.7)+vIns.zxy*5.)*.005; N=normalize(n+kn); E*=1.+dot(kn,vec3(.4,.7,.3));
          float g=log2(max(fw,1e-5)*.9), z=exp2(-floor(g)), t=dot(mix(grit(vLoc*z),grit(vLoc*z*.5),fract(g)),vec3(.6))*smoothstep(.15,.75,1.-nv); E*=1.+t*.05; F*=1.+t*.17; }
      #endif
        vec3 r=reflect(-e,N); float rv=sees(a,r);
      #ifdef LACK
        if(held) bar=barHide(q,vec3(dot(r,X),dot(r,Y),dot(r,n)),vec3(.24,0.,0.),vec3(0.,.24,0.)); // er spiegelt sich weich im Lack
      #endif
       vec3 S=min(panels(p,r,ru,false),vec3(3.))*rv+mix(c.rgb,tentAt(r,false),rv); k=col*E+S*F*shiny*(1.-.7*bar);
      #endif
        k*=crease;
      #ifdef LACK
        k*=seam(vLoc);
      #endif
        float fr=sq(nv); k+=vExt.z*(.10+.9*fr)*(col*.5+.5)*.55;
        { float sd=(dot(vW,vec3(1.,.42,.55))-sheen.x)/sheen.y, sb=exp(-sd*sd)+.35*exp(-sq((sd-2.6)/.5)); k+=sb*sheen.z*.4*(.35+.65*fr)*(col*.75+.25)*aoV; }
        if(mark>.001){ float lit=smoothstep(.02,.16,vExt.z);
      #ifdef CHROM
          k=mix(k,ink.rgb*(.22+dot(k,vec3(.3,.6,.1))),ink.a*lit*min(1.,mark*1.4));
      #endif
          k=mix(k,pale,mark*(1.-lit)); }
        gl_FragColor=vec4(min(k,vec3(2.4)),1.); }`.replaceAll('RAYS', '5').replace('*shiny', kind === 'MATT' ? '*.6' : '') });
  const mats = { ...Object.fromEntries(FRONTS.map(name => [name, lean('LACK', { color: [1, 1, 1], name })])), paint: lean('LACK', { color: [1, 1, 1] }), chrome: lean('CHROM', { color: TONE.chrome }), steel: lean('MATT', { color: TONE.steel, side: THREE.DoubleSide }), inlay: lean('MATT', { color: TONE.steel, side: THREE.DoubleSide, back: true }), foot: lean('MATT', { color: TONE.foot, side: THREE.DoubleSide }), messing: lean('CHROM', { color: TONE.messing }) }; mats.cast = mats.chrome; const worn = n => mats[n] || mats[mat(n)];
  const names = inst.map(m => m.userData.name), firm = names.map(solid); let asked = null, ready = false, refused = false;
  /** Programme im Hintergrund übersetzen. Gibt eine Frage zurück: Sind sie so weit? */
  function ask(cam, main, scene) { if (asked) return asked; const seen = new Set(), l = []; inst.forEach((m, k) => { const q = worn(names[k]), id = q && q.name + !!m.instanceColor; if (!q || seen.has(id)) return; seen.add(id); const d = new THREE.InstancedMesh(m.geometry, q, 1); d.instanceColor = m.instanceColor; l.push(d); }); const f = make(l, cam, main, scene); return asked = () => { if (!ready && !refused && f()) { if (f.fine()) ready = true; else refused = true; } return ready || refused; }; }

  // ---------- Aufträge ----------
  const lampsOf = P => { const u = P.U, out = []; for (let i = 0; i < NA - 1; i++) { const k = u.aK.value[i], c = u.aC.value[i], N = u.aN.value[i]; out.push(...u.aP.value[i].toArray(), ...u.aU.value[i].toArray(), ...u.aV.value[i].toArray(), N.x, N.y, N.z, N.w, k.y * N.w * .3183 * (1 + (k.x - 1) * .33) * (c.x + c.y + c.z) / 3, 0, 0); } return new Float32Array(out); };
  /** Alle großen Teile eines Kerns als Quader. Rohre zählen als Vierkant mit demselben Querschnitt */
  function bodies(e) { const m = [], c = []; names.forEach((name, j) => { if (!firm[j]) return; const { k, matrix: x, color } = e.meshes[j], t = TONE[mat(name)]; for (let i = 0; i < e.count[k]; i++) for (const f of form(name)) { const o = i * 16; for (let a = 0; a < 3; a++) { const h = f.h[a] * (f.type && a !== f.axis ? .886 : 1); m.push(x[o + a * 4] * h, x[o + a * 4 + 1] * h, x[o + a * 4 + 2] * h); } for (let a = 0; a < 3; a++) m.push(x[o + a] * f.m[0] + x[o + 4 + a] * f.m[1] + x[o + 8 + a] * f.m[2] + x[o + 12 + a]); if (t) c.push(...t); else c.push(color[i * 3], color[i * 3 + 1], color[i * 3 + 2]); } }); return { M: new Float32Array(m), C: new Float32Array(c), K: c.length / 3 }; }
  const own = createPanels(); let id = 0, busy = null, worker = null, slow = null, seq = [];
  const start = () => { try { const w = new Worker(URL.createObjectURL(new Blob([`(${helper})(${bake})`], { type: 'text/javascript' }))); w.onmessage = e => { if (busy && e.data.id === busy.id) done(e.data); }; w.onerror = () => { worker = false; if (busy) slow = bake(busy.job); }; return w; } catch { return false; } };
  /** hull: Hülle wie in panels.place(), day: 0 oder 1 */
  function send(e, hull, day, aim, key) {
    const b = bodies(e), job = { ...b }; if (!b.K) { busy = null; id++; return arrive({ ...none(), aim, key }); } own.reset(); own.place(hull, 0, .2, day, 1e3); job.lamp = lampsOf(own); job.tent = own.U.tent.value.map(v => (v.x + v.y + v.z) / 3);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let s = 0; s < b.K; s++) for (let c = 0; c < 3; c++) { const q = b.M, o = s * 12 + c, h = Math.abs(q[o]) + Math.abs(q[o + 3]) + Math.abs(q[o + 6]); lo[c] = Math.min(lo[c], q[o + 9] - h); hi[c] = Math.max(hi[c], q[o + 9] + h); }
    let step = .03; const n = [0, 0, 0], count = () => { for (let c = 0; c < 3; c++) n[c] = Math.ceil((hi[c] - lo[c]) / step) + 4; return n[0] * n[1] * n[2]; }; while (count() > cells) step *= 1.04; job.step = step; job.n = n; job.lo = lo.map((v, c) => (v + hi[c] - n[c] * step) / 2);
    const W = hi[0] - lo[0] + 2.5, T = hi[2] - lo[2] + 2.5, fs = Math.max(.024, Math.sqrt(W * T / sheet)), fn = [Math.ceil(W / fs), Math.ceil(T / fs)]; job.floor = { lo: [lo[0] - 1.25, lo[2] - 1.25], n: fn, step: fs };
    busy = { id: ++id, job, aim, key, dz: 0 }; slow = null; worker ??= start(); if (worker) worker.postMessage({ id, job }); else slow = bake(job);
  }
  function done({ vol, map }) { const { job: j, aim, key, dz } = busy; busy = null; slow = null; arrive({ v: tex3(j.n, vol), f: tex2(j.floor.n, map), va: new V4(j.lo[0], j.lo[1], j.lo[2] + dz, j.step), vb: new V4(...j.n, 0), fa: new V4(j.floor.lo[0], j.floor.lo[1] + dz, 1 / (j.floor.n[0] * j.floor.step), 1 / (j.floor.n[1] * j.floor.step)), aim, key }); }
  function arrive(q) { if (next) drop(next); next = q; }

  // ---------- Ablauf ----------
  const mix = (h, v) => Math.imul(h ^ v, 16777619) ^ h >>> 13, spot = (j, x, o) => mix(mix(mix(j + 7, Math.round(x[o + 12] * 100)), Math.round(x[o + 13] * 100)), Math.round(x[o + 14] * 100));
  /** Fingerabdruck der Stellung aller großen Teile samt Farbe */
  function print(e) { let h = 17; names.forEach((_, j) => { if (!firm[j]) return; const { k, matrix: x, color } = e.meshes[j], n = e.count[k]; h = mix(h, n); for (let i = 0; i < n; i++) { const o = i * 16; h = mix(h, Math.round(x[o + 12] * 400)); h = mix(h, Math.round(x[o + 13] * 400)); h = mix(h, Math.round(x[o + 14] * 400)); h = mix(h, Math.round((x[o] + x[o + 5] * 3 + x[o + 2] * 5) * 200)); h = mix(h, Math.round((color[i * 3] + color[i * 3 + 1] * 3 + color[i * 3 + 2] * 5) * 60)); } }); return h; }
  const spots = e => { const s = new Set(); names.forEach((_, j) => { if (firm[j]) { const { k, matrix: x } = e.meshes[j]; for (let i = 0; i < e.count[k]; i++) s.add(spot(j, x, i * 16)); } }); return s; };
  /** Wie viele der Teile, die noch unterwegs waren, sind angekommen? */
  const landed = a => { let n = 0; names.forEach((_, j) => { if (firm[j]) { const { k, matrix: x } = engine.meshes[j]; for (let i = 0; i < engine.count[k]; i++) if (a.need.has(spot(j, x, i * 16))) n++; } }); return a.need.size ? Math.min(1, n / a.need.size) : 1; };
  let plan = null, last = 0, still = 0, shown = 0; const setGrid = engine.setGrid; let grid = null; if (spare) {
    engine.setGrid = (d, x0, from) => { setGrid(d, x0, from); spare.setGrid(d, x0); plan = grid = 2; };
    const x = engine.x; engine.x = { ...x }; for (const k of ['set_open', 'clear_open', 'shift_open']) engine.x[k] = (...a) => { x[k](...a); spare.x[k](...a); plan ||= grid && 1; }; // Türen und Schubladen: Der zweite Kern weiß sofort, wie sie am Ende stehen
  }
  /** Ein Bild. s: { hull, day, dayV, yaw, pitch, dt, lift: wie weit zerlegt, traced: die Strahlen haben die Leuchten schon gestellt }. Gibt zurück, ob das Licht bereitsteht */
  function step(s) {
    U.apart.value = .9 * (s.lift || 0); const day = s.day ? 1 : 0, h = mix(print(engine), day); if (h === last) still++; else { still = 0; last = h; }
    if (plan) { spare.x.rebuild(3, 0, 0); spare.x.update(9, 9); spare.x.bounds(); const built = plan > 1; plan = null; const io = spare.io, key = mix(print(spare), day); if (key !== shown) { const have = spots(engine), need = new Set([...spots(spare)].filter(q => !have.has(q))); send(spare, [io[0], io[1], io[2], io[3], io[4], io[5], io[9], 0], day, built ? { need } : null, key); } } /* geht nur eine Tür auf, kommt das neue Licht sofort */
    else if (!s.idle && !busy && !next && still > 3 && h !== shown) send(engine, s.hull, day, null, h);
    if (slow) { const t = performance.now(); let r; do r = slow.next(); while (!r.done && performance.now() - t < 5); if (r.done) done(r.value); }
    const n = F.rN; if (next && (!loaded || n.value > .98)) { if (old !== neu) drop(old); old = neu; neu = next; next = null; n.value = loaded ? 0 : 1; loaded = true; shown = neu.key; share = neu.aim; show(); }
    goal = share && !next && h !== shown && still < 4 ? Math.max(share.done || 0, landed(share)) : 1; if (share) share.done = goal; n.value += (goal - n.value) * (1 - Math.exp(-(next ? 14 : 7) * s.dt)); if (goal === 1 && n.value > .995) { n.value = 1; share = null; }
    if (s.idle) return false; if (!s.traced) panels.place(s.hull, s.yaw, s.pitch, s.dayV, s.dt); { const u = panels.U; U.gndC.value.copy(u.beton.value).multiplyScalar((.5 + .8 * u.tent.value[2].y) * u.tentG.value); }
    return ready && loaded;
  }
  return { F, ask, step, get ready() { return ready; }, get refused() { return refused; }, get busy() { return !!(busy || next || plan) || F.rN.value < .995; }, get loaded() { return loaded; }, get stats() { return { cells: neu.vb.toArray().slice(0, 3), step: neu.va.w, blend: F.rN.value, busy: !!busy, worker: !!worker }; },
    /** Materialien fürs Hauptbild tauschen und wieder zurück */ wear(on) { inst.forEach((m, k) => { const q = worn(names[k]); if (q) m.material = on ? q : wearing(names[k]); }); },
    /** Möbel und Kamera sind zusammen um dz gerückt */ move(dz) { for (const q of new Set([old, neu, next])) if (q) { q.va.z += dz; q.fa.y += dz; } if (busy) busy.dz += dz; },
    /** Nach einem Verlust des Grafikspeichers */ reset() { asked = null; ready = refused = false; } };
}
