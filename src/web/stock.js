// Vorrat der Zimmer: Fotoscans von Holz, Putz und Stoff, Möbel, Pflanzen und Ausblicke (alle frei, siehe src/zimmer/QUELLEN.md).
// Sie liegen neben der Seite in zimmer/ und kommen erst, wenn ein Zimmer gebraucht wird. In der einzelnen Datei zum Weitergeben stecken sie schon drin.
// Fehlt etwas, etwa ohne Netz, springen die gerechneten Oberflächen und Möbel ein.
import * as THREE from 'three';

const bytes = s => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < a.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };

/** Mittlere Farbe eines Bildes, für die Körper im verfolgten Licht */
const tones = new WeakMap();
export function toneOf(t) { if (!t?.image) return [1, 1, 1]; let q = tones.get(t); if (q) return q; q = [.6, .6, .6]; try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'medium'; /* sonst zählen beim entpackten Bild nur 64 einzelne Punkte */ x.drawImage(t.image, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; q = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) q[k] += (d[i + k] / 255) ** 2 / 64; } catch { /* kein Bild: Mittelwert */ } tones.set(t, q); return q; }

/** fine: starke Grafikkarte. Sonst kommen große Bilder in halber Größe in den Speicher. */
export function createStock(R, fine) {
  const IN = globalThis.ZIMMER, BASE = globalThis.ZIMMER_BASE || 'zimmer/', shelf = new Map(), aniso = Math.min(8, R.capabilities.getMaxAnisotropy());
  // Ein Bild mit 2048 Punkten zu entpacken hält die Bühne auf einem schnellen PC rund 50 ms an. Chromium macht das nebenher, alle anderen Browser und die einzelne Datei nehmen den geraden Weg.
  const AHEAD = !IN && typeof createImageBitmap === 'function' && !!navigator.userAgentData;
  const json = n => IN ? IN[n] ? Promise.resolve(IN[n]) : Promise.reject() : fetch(BASE + n).then(r => r.ok ? r.json() : Promise.reject());
  const image = n => new Promise((ok, no) => { const i = new Image(); if (/^https?:/.test(BASE)) i.crossOrigin = 'anonymous'; i.onload = () => (i.decode && !AHEAD ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = IN ? IN[n] || 'data:,' : BASE + n; });
  const half = i => { if (fine || i.width <= 1024) return i; const c = document.createElement('canvas'); c.width = i.width >> 1; c.height = i.height >> 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c; };
  const fetchOne = n => { let e = shelf.get(n); if (e && !(e.done && !e.v && performance.now() - e.at > 4000)) return e; e = { v: null, done: false, at: performance.now() }; shelf.set(n, e); e.p = (/\.json$/.test(n) ? json(n) : image(n)).then(v => { e.v = v; }, () => {}).then(() => { e.done = true; }); return e; };
  const value = n => shelf.get(n)?.v || null;
  /** Bild als Textur. Farben sind als Wurzel gespeichert, deshalb bleibt der Farbraum roh. */
  const tex = (n, wrap = THREE.RepeatWrapping) => { const e = shelf.get(n + '.webp'); if (!e?.v) return null; if (!e.t) { const t = e.t = new THREE.Texture(e.v); t.wrapS = t.wrapT = wrap; t.anisotropy = aniso; t.needsUpdate = true; } return e.t; };
  const sent = t => R.properties.get(t).__version === t.version;
  /** Bild nebenher entpacken lassen. Gibt zurück, ob es so weit ist oder nur der gerade Weg bleibt */
  const open = n => { const e = shelf.get(n + '.webp'); if (!AHEAD || !e?.v || e.b !== undefined || e.t && sent(e.t)) return true; if (e.open) return performance.now() - e.open > 1500; const at = e.open = performance.now(), { naturalWidth: w, naturalHeight: h } = e.v;
    fetch(e.v.src, { cache: 'force-cache' }).then(r => r.ok ? r.blob() : Promise.reject()).then(b => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(fine || w <= 1024 ? {} : { resizeWidth: w >> 1, resizeHeight: h >> 1, resizeQuality: 'high' }) })).then(b => { if (e.open === at) e.b = b; else b.close(); }, () => { if (e.open === at) e.b = null; }); return false; };
  /** Bild auf die Grafikkarte. An der Textur bleibt das Original, falls die Karte es später noch einmal braucht */
  const send = n => { const t = tex(n), e = shelf.get(n + '.webp'); if (!t || sent(t)) return; const b = e.b; t.image = b || half(e.v); R.initTexture(t); if (b) { if (!n.endsWith('-n')) toneOf(t); b.close(); } t.image = e.v; e.b = e.open = undefined; };
  return {
    tex, open, send, load: names => Promise.all(names.map(n => fetchOne(n).p)), ready: names => names.every(n => shelf.get(n)?.done), whole: names => names.every(value),
    /** Fläche für Boden, Wand oder Teppich: Farbe, Relief, Maße, mittlere Farbe */
    surface(n) { const map = tex(n), nrm = tex(n + '-n'), d = value(n + '.json'); return map && nrm && d ? { map, nrm, ...d, free() {} } : null; },
    /** Möbelstück: je Materialgruppe ein Netz, dazu sein weicher Schatten am Boden */
    mesh(n) {
      const e = shelf.get(n + '.json'), j = e?.v; if (!j) return null; if (e.g) return e.g; const N = j.n, q = new Uint16Array(bytes(j.p)), t = new Uint16Array(bytes(j.t)), c = new Uint8Array(bytes(j.c)), P = new Float32Array(N * 3), T = new Float32Array(N * 2), C = new Uint16Array(N * 3), I = new (j.w === 2 ? Uint16Array : Uint32Array)(bytes(j.i));
      for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) { P[i * 3 + k] = j.lo[k] + q[i * 3 + k] / 65535 * j.e[k]; const v = c[i * 4 + k] / 255; C[i * 3 + k] = v * v * 65535; } for (let k = 0; k < 2; k++) T[i * 2 + k] = j.t0[k] + t[i * 2 + k] / 65535 * j.te[k]; }
      const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(new Int8Array(bytes(j.m)), 4, true), uv: new THREE.BufferAttribute(T, 2), color: new THREE.BufferAttribute(C, 3, true), wear: new THREE.BufferAttribute(new Uint8Array(bytes(j.x)), 4, true) };
      const parts = {}; for (const [name, a, n2] of j.g) { const g = parts[name] = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(I.subarray(a, a + n2), 1)); }
      return e.g = { parts, lo: j.lo, size: j.e, con: j.con && { r: j.con.r, n: j.con.n, d: new Uint8Array(bytes(j.con.d)) } };
    },
    /** Nur behalten, was der Stil braucht */
    keep(names) { const s = new Set(names); for (const [n, e] of shelf) if (e.done && !s.has(n)) { e.b?.close(); e.b = e.open = undefined; e.t?.dispose(); if (e.g) Object.values(e.g.parts).forEach(g => g.dispose()); shelf.delete(n); } },
  };
}
