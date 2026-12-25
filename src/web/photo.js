// Zimmerfoto lesen: Brennweite, Haltung der Kamera, Wände und Licht.
// Alles wird auf dem Gerät gerechnet, das Foto verlässt es nicht.
const RAD = Math.PI / 180, lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), soft = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

/** Brennweite (auf Kleinbild umgerechnet) und Lage des Handys aus den Bilddaten. Fehlt etwas, bleibt es leer. */
export function readExif(buf) {
  const d = new DataView(buf), out = {}; let turn = 1, acc = null;
  const apple = b => { if (d.getUint32(b) !== 0x4170706C) return; const le = d.getUint16(b + 12) === 0x4949, n = d.getUint16(b + 14, le); for (let i = 0, e = b + 16; i < n; i++, e += 12) if (d.getUint16(e, le) === 8 && d.getUint16(e + 2, le) === 10) { const v = b + d.getUint32(e + 8, le); acc = [0, 8, 16].map(k => d.getInt32(v + k, le) / d.getInt32(v + k + 4, le)); } };
  const tiff = o => { const le = d.getUint16(o) === 0x4949, u16 = a => d.getUint16(a, le), u32 = a => d.getUint32(a, le), dir = (a, f) => { for (let n = u16(a), i = 0; i < n; i++) f(u16(a + 2 + i * 12), a + 10 + i * 12); };
    dir(o + u32(o + 4), (t, v) => { if (t === 0x0112) turn = u16(v); if (t === 0x8769) dir(o + u32(v), (t, v) => { if (t === 0xA405) out.f35 = u16(v) || undefined; if (t === 0x927C) try { apple(o + u32(v)); } catch { /* unvollständig */ } }); }); };
  try { if (d.getUint16(0) === 0xFFD8) for (let p = 2; p + 10 < d.byteLength;) { const m = d.getUint16(p); if (m < 0xFF00 || m === 0xFFDA) break; if (m === 0xFFE1 && d.getUint32(p + 4) === 0x45786966) { tiff(p + 10); break; } p += 2 + d.getUint16(p + 2); } } catch { /* unvollständig */ }
  // Schwerkraft in Geräteachsen (x rechts, y oben, z zum Gesicht), gedreht wie das fertige Bild
  if (acc?.every(Number.isFinite) && Math.abs(Math.hypot(...acc) - 1) < .25) { const [x, y, z] = acc, [r, u] = { 1: [y, -x], 3: [-y, x], 8: [x, y] }[turn] || [-x, -y], q = Math.hypot(r, u); if (u > .3 * q) { out.pitch = Math.atan2(-z, q); out.roll = Math.atan2(r, u); } }
  return out;
}
/** Kleinbild-Brennweite in Pixel eines w x h großen Fotos. Handyfotos sind Ausschnitte eines 4:3-Sensors. */
export function focal(w, h, f35) { const l = Math.max(w, h), s = Math.min(w, h), a = l / s; return f35 * (a < 1.2 ? s * 5 / 3 : l * (a > 1.42 && a < 1.6 ? 1.2019 : 1.25)) / 43.27; }

/** Perspektive aus dem Graubild. Ohne Brennweite probiert die Suche mehrere: nur bei der richtigen passen alle Richtungen zusammen. */
export async function createReader(bytes) {
  const { instance: { exports: x } } = await WebAssembly.instantiate(bytes, {}), buf = x.memory.buffer, out = new Float32Array(buf, x.result(), 32); let size = null;
  /** Boden und Wände des zuletzt gelesenen Fotos für die Kamera p, in Kamerahöhen. Ohne erkennbare Wand null, fehlende Seitenwände liegen im Unendlichen. */
  const room = p => { if (!size) return null; const o = new Float32Array(buf, x.walls(size.tw, size.th, focal(size.w, size.h, p.f35), p.pitch, p.roll, p.yaw), 9); return o[6] ? { yaw: p.yaw, back: o[0], left: o[7] ? o[1] : -Infinity, right: o[8] ? o[2] : Infinity } : null; };
  const read = async (gray, w, h, exif = {}, pause = async () => {}, tone = null) => {
    new Uint8Array(buf, x.input(), w * h).set(gray); size = tone && { w, h, tw: tone.w, th: tone.h }; if (tone) new Uint8Array(buf, x.tones(), tone.w * tone.h * 4).set(tone.data); const n = x.analyse(w, h); await pause(); const known = exif.pitch !== undefined, look = (f35, k) => { x.solve(focal(w, h, f35), k ? 1 : 0, exif.pitch || 0, exif.roll || 0); return { f35, pitch: out[0], roll: out[1], yaw: out[2], fit: out[3], up: out[4], a: out[6], b: out[7] }; };
    let best = null; const list = exif.f35 ? [exif.f35] : [26, 20, 22, 24, 28, 30, 33, 37, 45], worth = q => q.fit * (1 - .12 * (Math.log(q.f35 / 26) / Math.log(1.5)) ** 2);
    for (const f of list) { const q = look(f); if (!best || worth(q) > worth(best) + .012) best = q; await pause(); }
    let sure = n > 24 && best.fit > .55 && (best.up > .4 || best.a > 1 && best.b > .5);
    // Der Lagesensor zählt, wenn das Bild zu wenig Kanten zeigt oder beide sich widersprechen
    if (known && (!sure || Math.abs(best.pitch - exif.pitch) > 7 * RAD || Math.abs(best.roll - exif.roll) > 7 * RAD)) { best = look(best.f35, true); if (best.fit < .4) best.yaw = 0; sure = true; }
    if (!sure) best = { ...best, f35: exif.f35 || 26, pitch: 11 * RAD, roll: 0, yaw: 0 }; else look(best.f35, known && best.pitch === exif.pitch);
    const L = x.lines(), F = new Float32Array(buf, L, n * 10), K = new Int32Array(buf, L, n * 10), lines = []; for (let i = 0; i < n && lines.length < 90; i++) if (K[i * 10 + 9]) lines.push([F[i * 10 + 5] / w, F[i * 10 + 6] / h, F[i * 10 + 7] / w, F[i * 10 + 8] / h, K[i * 10 + 9]]);
    return { ...best, sure, lines: sure ? lines : [], room: sure ? room(best) : null };
  };
  read.room = room; return read;
}

/** Datei öffnen, auf max px verkleinern und auswerten */
export async function loadPhoto(file, read, max = 2048) {
  const exif = readExif(await file.slice(0, 300000).arrayBuffer()), url = URL.createObjectURL(file), img = new Image(); img.src = url; try { await img.decode(); } finally { URL.revokeObjectURL(url); }
  const W = img.naturalWidth, H = img.naturalHeight; if (Math.min(W, H) < 200) throw new Error('Bild zu klein');
  const part = m => { const k = Math.min(1, m / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d', { willReadFrequently: m < 700 }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height); return [c, x, c.width, c.height]; };
  const [canvas, , w, h] = part(max), [, x, sw, sh] = part(640), rgba = x.getImageData(0, 0, sw, sh).data, gray = new Uint8Array(sw * sh); for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  const [, z, tw, th] = part(160), seen = await read(gray, sw, sh, exif, () => new Promise(ok => setTimeout(ok)), { data: z.getImageData(0, 0, tw, th).data, w: tw, h: th }), [, y, lw, lh] = part(72);
  return { ...seen, canvas, w, h, f: focal(w, h, seen.f35), light: readLight(y.getImageData(0, 0, lw, lh).data, lw, lh, focal(lw, lh, seen.f35), seen.pitch) };
}

/** Licht im Zimmer: Helligkeit, Farbton, Richtung und eine Rundumsicht für die Spiegelungen. px: RGBA, w x h klein. */
export function readLight(px, w, h, f, pitch) {
  const n = w * h, rgb = new Float32Array(n * 3), L = new Float32Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) rgb[i * 3 + k] = lin(px[i * 4 + k] / 255); L[i] = .2126 * rgb[i * 3] + .7152 * rgb[i * 3 + 1] + .0722 * rgb[i * 3 + 2]; }
  const sorted = Float32Array.from(L).sort(), at = q => sorted[Math.min(n - 1, q * n | 0)], p60 = at(.6), p93 = at(.93), p97 = at(.97), wall = clamp((at(.75) + at(.85)) / 2, .06, .8); // so hell ist im Foto eine helle Wand
  // Farbton: helle, wenig bunte Flächen (Wand, Decke) verraten die Lichtfarbe
  const t = [0, 0, 0]; let tw = 0, bx = 0, bw = 0; for (let i = 0; i < n; i++) { const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], m = Math.max(r, g, b), s = m > 0 ? 1 - Math.min(r, g, b) / m : 0; if (L[i] >= p60 && L[i] <= p97 && m < .97) { const q = Math.max(0, 1 - s * 1.7); t[0] += r * q; t[1] += g * q; t[2] += b * q; tw += q; } if (L[i] >= p93 && (i / w | 0) < h * .75) { bx += (i % w + .5) / w * L[i]; bw += L[i]; } }
  const m = Math.max(...t, 1e-6), tint = tw > n * .01 ? t.map(v => 1 + (v / m - 1) * .75) : [1, 1, 1], side = bw ? clamp((bx / bw - .5) * 2.8, -1, 1) : 0;
  // Rundumsicht: Das Foto füllt den Blick nach vorn, seitlich spiegelt es sich weiter, oben und unten laufen Decke und Boden aus
  const EW = 128, EH = 64, env = new Float32Array(EW * EH * 4), H2 = Math.atan(w / 2 / f), up = Math.atan(h / 2 / f), row = y => { const c = [0, 0, 0]; for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) c[k] += rgb[(y * w + x) * 3 + k] / w; return c; }, top = row(0), low = row(h - 1), c = [0, 0, 0]; let sum = 0;
  const N = [0, .55, .835]; // Fläche schräg nach oben und zur Kamera: so viel Licht bekommt die Front
  for (let j = 0; j < EH; j++) { const el = ((j + .5) / EH - .5) * Math.PI, y = Math.sin(el), r = Math.cos(el); for (let i = 0; i < EW; i++) {
    const az = ((i + .5) / EW - .5) * 2 * Math.PI, X = Math.cos(az) * r, Z = Math.sin(az) * r; let be = Math.atan2(X, -Z), q = ((be + H2) / (2 * H2)) % 2; if (q < 0) q += 2; if (q > 1) q = 2 - q; // Dreieckswelle
    const e = el + pitch, px = clamp(q * w, 0, w - 1) | 0, py = clamp((.5 - Math.tan(clamp(e, -1.3, 1.3)) * f / h) * h, 0, h - 1) | 0, o = (py * w + px) * 3, over = soft(up * .8, up + .35, Math.abs(e)); for (let k = 0; k < 3; k++) c[k] = rgb[o + k] * (1 - over) + (e > 0 ? top[k] * 1.15 : low[k]) * over;
    const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2], boost = 1 + 5 * soft(Math.max(.55, p93 * .9), 1, l), a = (j * EW + i) * 4; for (let k = 0; k < 3; k++) env[a + k] = c[k] * boost; env[a + 3] = 1; const cos = y * N[1] + Z * N[2]; if (cos > 0) sum += l * boost * cos * r * (Math.PI / EH) * (2 * Math.PI / EW) / Math.PI;
  } }
  return { env, EW, EH, tint, side, wall, fill: Math.max(sum, .01) };
}
