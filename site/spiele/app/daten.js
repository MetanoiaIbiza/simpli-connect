// Holt Dateien als Bytes. Manche Server liefern nur bekannte Dateiarten aus. Dort liegen dieselben Daten als JSON:
// eine Liste mit einem Eintrag je Teil, { name, lizenz, base64 }. Welche Fassung gilt, sagt <html data-daten="json">.
export const endung = art => globalThis.document?.documentElement.dataset.daten === 'json' ? 'json' : art;

export async function teile(adresse) {
  const a = await fetch(adresse); if (!a.ok) throw new Error(`${adresse.split('/').pop()} ${a.status}`);
  if (!adresse.endsWith('.json')) return [{ name: adresse, daten: new Uint8Array(await a.arrayBuffer()) }];
  return (await a.json()).map(t => ({ name: t.name, daten: entpacken(t.base64) }));
}

function entpacken(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
  const b = atob(s), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d;
}

// Die Körpererkennung erwartet ihre beiden Modelle in einer gemeinsamen Hülle (ZIP ohne Komprimierung). Die entsteht hier im Speicher.
export function huelle(liste) {
  const tab = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const pruef = d => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = tab[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const stuecke = [], verzeichnis = []; let ort = 0;
  const kopf = (kennung, lang, felder, name) => { const k = new Uint8Array(lang), v = new DataView(k.buffer); v.setUint32(0, kennung, true); for (const [o, b, w] of felder) b === 4 ? v.setUint32(o, w, true) : v.setUint16(o, w, true); if (name) k.set(name, kennung === 0x04034b50 ? 30 : 46); return k; };
  for (const { name, daten } of liste) {
    const n = new TextEncoder().encode(name), rand = (4 - (ort + 30 + n.length) % 4) % 4, crc = pruef(daten), g = daten.length;
    const vorn = kopf(0x04034b50, 30 + n.length + rand, [[4, 2, 20], [14, 4, crc], [18, 4, g], [22, 4, g], [26, 2, n.length], [28, 2, rand]], n);
    verzeichnis.push(kopf(0x02014b50, 46 + n.length, [[4, 2, 20], [6, 2, 20], [16, 4, crc], [20, 4, g], [24, 4, g], [28, 2, n.length], [42, 4, ort]], n));
    stuecke.push(vorn, daten); ort += vorn.length + g;
  }
  const vl = verzeichnis.reduce((a, x) => a + x.length, 0);
  stuecke.push(...verzeichnis, kopf(0x06054b50, 22, [[8, 2, liste.length], [10, 2, liste.length], [12, 4, vl], [16, 4, ort]]));
  const alles = new Uint8Array(ort + vl + 22); let o = 0; for (const s of stuecke) { alles.set(s, o); o += s.length; } return alles;
}
