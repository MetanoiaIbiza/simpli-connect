// Sortiment aus der vorigen Website: 16 Möbel der Kollektion, 25 weitere Aufbauten, 15 Module und die Einzelteile.
// Ein Möbel ist ein Kurzcode wie beim Teilen. Der Preis kommt aus derselben Stückliste wie im Konfigurator (design.js).
import * as D from './design.js';
import { allProducts, getFlaechensetArtNr, getFlaechensetGlasArtNr, getTuerArtNr, getKlapptuerArtNr, getSchubladenFrontArtNr, getEinzelschubladeArtNr } from '../domain/catalog.mjs';

/** Alle Fächer in Farbe c. Glas behält seine Farbziffer, sie ist dort nicht zu sehen. */
export const hue = (code, c) => code.replace(/([ABCD])([0-9a-d]+)/g, (_, w, b) => w + b.replace(/(.)(.)(.)/g, `$1${c}$3`));
/** Aufbau ohne Farbe: daran erkennt der Shop ein Möbel wieder */
export const shape = code => hue(code, 0);
const x = (n, s) => s.repeat(n);

// Größe im Raster: L groß, W breit, H hoch, S klein · Name · Artikelnummer der Kollektion · Aufbau in der gezeigten Farbe · Text
const RANGE = [
  ['L', 'Die Treppe', 'SR-TREPPE-80-GESTAFFELT', hue('A100A400100A900100100Ac00100100100', 3), 'Ein architektonisches Statement für Showrooms und moderne Wohnräume. Die gestaffelte Treppenform steigt von einer Ebene bis auf vier Ebenen an und kombiniert offene Präsentationsflächen mit verschlossenen Stauräumen. Unten rechts sicher abschließbar, oben offen für deine schönsten Stücke.'],
  ['S', 'Sideboard mit Klappen', '', 'A550550', 'Zwei Klappen übereinander, die sich nach unten öffnen. Schmal genug für den Flur.'],
  ['S', 'Lowboard', '', x(2, 'A400'), 'Zwei offene Fächer nebeneinander, eine Ebene hoch.'],
  ['W', 'Die Klarlinie', 'SR-KLARLINIE-80-2x3', x(3, 'A440140'), 'Reduktion auf das Wesentliche. Die Klarlinie kombiniert offene Fächer mit stabilen Rückwänden und schafft eine ruhige, architektonische Ordnung. Perfekt für Wohnräume, in denen Struktur sichtbar sein darf, ohne dominant zu wirken.'],
  ['H', 'Die Vertikale Klarheit', 'SR-VERTIKALE-KLARHEIT-80-5x2', x(2, 'A920420120120120'), 'Architektonische Ruhe in vertikaler Form. Dieses schlanke, hohe Regal schafft klare Linien und einen ruhigen Rhythmus im Raum. Unten geschlossen für Ordnung, oben offen für deine schönsten Stücke. Ein Statement für minimalistische Ästhetik.'],
  ['S', 'Das Sideboard', 'SR-SIDEBOARD-MIX-1x3', 'B400A760B400', 'Kompakt und funktional. Das Sideboard vereint schlanke 40er-Fächer mit einem zentralen Doppelschubladen-Element. Ideal als TV-Lowboard, Flurkommode oder stilvolle Ablage im Wohnbereich.'],
  ['S', 'Sideboard mit Fächern', '', 'A430430', 'Zwei offene Fächer mit Rückwand übereinander.'],
  ['L', 'Der Hocharchivator', 'SR-HOCHARCHIVATOR-80-4x3', x(3, 'Ac00900400100'), 'Das ultimative Ordnungssystem für Archivräume, Büros und Lager. Vier Ebenen bieten maximale Staufläche: unten abschließbar für Wertvolles, darüber Türen für den täglichen Zugriff, Rückwände für stabile Ablage und oben offene Fächer für schnellen Zugriff auf häufig benötigte Dinge.'],
  ['W', 'Das Schaufenster', 'SR-SCHAUFENSTER-80-2x3', x(3, 'A960160'), 'Präsentiere deine Lieblingsstücke im oberen Bereich und verstau alles andere diskret hinter Türen unten. Das Schaufenster vereint offene Ausstellungsfläche mit praktischem, verschlossenem Stauraum. Ideal für Wohnzimmer, Büros oder Geschäftsräume.'],
  ['S', 'Sideboard mit Türen', '', x(2, 'A920920'), 'Mehrere Türen bilden die geschlossene Front dieses Sideboards. Der sichtbare Metallrahmen ordnet die einzelnen Felder.'],
  ['S', 'Sideboard mit Schubladen', '', 'A750750', 'Zwei Doppelschubladen übereinander, vier Auszüge auf 80 cm Breite.'],
  ['L', 'Die Komposition', 'SR-KOMPOSITION-80-5x3', 'A900400100100100A900100530100100A900400100100100', 'Design trifft Funktion in perfekter Harmonie. Die Komposition vereint verschiedene Modultypen zu einem durchdachten Gesamtkunstwerk. Die zentrale Klapptür in der Mitte setzt einen funktionalen Akzent, während Türen, Rückwände und offene Fächer ein ausgewogenes Spiel aus Zeigen und Verbergen schaffen.'],
  ['H', 'Regal', '', 'A440440440440', 'Vier offene Fächer mit Rückwand auf 80 cm Breite.'],
  ['S', 'Klappen nach oben', '', 'A620620', 'Zwei Klappen, die sich nach oben öffnen und offen stehen bleiben.'],
  ['S', 'Lowboard Milchglas', '', 'B101A101B101', 'Böden aus satiniertem Glas in einem offenen Metallrahmen.'],
  ['W', 'Die Bücherwand', 'SR-BUECHERWAND-80-3x3', x(3, 'A450150150'), 'Der zeitlose Klassiker für Bibliophile und Dekoliebhaber. Die Bücherwand bietet großzügige offene Flächen in den oberen zwei Ebenen für Bücher, Pflanzen und Lieblingsstücke. Die Rückwand unten sorgt für einen aufgeräumten Abschluss und zusätzliche Stabilität.'],
  ['L', 'Regalwand mit Schubladen', '', 'A750400750400400400A750400400400750400A750750400750400400', 'Sieben Doppelschubladen wechseln sich innerhalb einer Regalwand mit offenen Fächern ab.'],
  ['S', 'Sideboard mit Klappen', '', x(2, 'A530530'), 'Vier Klappen, die sich nach unten öffnen, in zwei Spalten und zwei Ebenen.'],
  ['S', 'Lowboard offen', '', x(2, 'A160'), 'Nur Rahmen, Boden und Deckel. Zwei Spalten, eine Ebene.'],
  ['W', 'Das Wohnsideboard', 'SR-WOHNSIDEBOARD-80-2x4', x(4, 'A900100'), 'Die perfekte Symbiose aus Wohnen und Dekorieren. Das Wohnsideboard bietet unten geschlossenen Stauraum hinter eleganten Türen, während die offene obere Ebene Platz für Pflanzen, Vasen, Bilderrahmen und Lieblingsstücke schafft. Ein vielseitiger Begleiter für jeden Wohnraum.'],
  ['L', 'Der Showtower', 'SR-SHOWTOWER-80-5x3', 'A940440140140140A940140140140140A940440140140140', 'Das ultimative Präsentationsregal für Showrooms, Galerien und stilbewusste Räume. Eine sichere Basis aus Türen unten, gerahmt von Rückwänden auf der zweiten Ebene mit offenem Highlight in der Mitte, und darüber drei Ebenen offener Präsentationsfläche für deine besten Stücke.'],
  ['S', 'Regalwand', '', x(2, 'A420420420420'), 'Acht offene Fächer mit Rückwand, zwei Spalten und vier Ebenen.'],
  ['S', 'Sideboard mit Fächern', '', x(2, 'A450450'), 'Vier offene Fächer mit Rückwand, zwei Spalten und zwei Ebenen.'],
  ['W', 'Highboard Schwarzglas', '', x(3, 'A103103103'), 'Schwarze Glasflächen treffen auf ein offenes Metallgestell. Drei Spalten und mehrere Ablageebenen geben der breiten Komposition einen gleichmäßigen Rhythmus.'],
  ['L', 'Turmwand', '', x(3, 'A460460450450430430'), 'Achtzehn offene Fächer mit Rückwand, drei Spalten und sechs Ebenen.'],
  ['S', 'Lowboard', '', 'A430', 'Ein offenes Fach mit Rückwand. Der kleinste Anfang.'],
  ['S', 'Sideboard mit Türen', '', 'A900900', 'Vier Türen in zwei Ebenen auf 80 cm Breite.'],
  ['W', 'Das Lowboard Klassik', 'SR-LOWBOARD-KLASSIK-80-1x4', x(4, 'A920'), 'Zeitlose Eleganz in ihrer pursten Form. Das Lowboard Klassik bietet eine durchgehend geschlossene Front mit vier Türelementen: ruhig, aufgeräumt und perfekt als TV-Unterschrank, Sideboard oder Flurgarderobe. Ein Klassiker, der nie aus der Mode kommt.'],
  ['L', 'Der Familien-Tower', 'SR-FAMILIEN-TOWER-80-4x4', x(2, 'Ac20900100100') + x(2, 'A900900100100'), 'Das ideale Regal für Familien mit Kindern. Die abschließbaren Fächer links unten schützen Wertvolles und Gefährliches vor neugierigen Kinderhänden, während der Rest des Regals flexibel für alle zugänglich bleibt. Oben offen für Spielzeug und Bücher, unten sicher verschlossen.'],
  ['H', 'Tower', '', 'A460460460460460', 'Fünf offene Fächer mit Rückwand übereinander, zwei Meter hoch.'],
  ['S', 'Sideboard mit Schubladen', '', x(2, 'A700700'), 'Vier Doppelschubladen in zwei Spalten, acht Auszüge.'],
  ['S', 'Sideboard offen', '', x(2, 'A140140'), 'Nur Rahmen, Böden und Deckel. Zwei Spalten, zwei Ebenen.'],
  ['W', 'Das Medienboard', 'SR-MEDIENBOARD-80-1x4', 'A430A130A130A430', 'Das perfekte Board für TV und Technik. Die Rückwände links und rechts schaffen einen stabilen Rahmen und verbergen Kabel elegant, während die offenen Fächer in der Mitte Platz für Receiver, Konsolen und Streaming-Boxen bieten, mit optimaler Belüftung und einfachem Zugang.'],
  ['L', 'Regalwand mit Türen', '', x(3, 'A700400400920400400'), 'Offene Ablagen, drei Doppeltüren und drei Doppelschubladen verbinden sich zu einer Regalwand. Sichtbare Lieblingsstücke und geschlossene Bereiche wechseln sich innerhalb derselben Gliederung ab.'],
  ['S', 'Highboard mit Türen', '', x(2, 'A940940940'), 'Zwölf Türen in zwei Spalten und drei Ebenen.'],
  ['S', 'Sideboard offen', '', 'A130130', 'Nur Rahmen, Böden und Deckel auf 80 cm Breite.'],
  ['W', 'Der Ordnungshüter', 'SR-ORDNUNGSHUETER-80-2x3', x(3, 'Ac10910'), 'Maximaler Stauraum trifft auf maximale Sicherheit. Der Ordnungshüter kombiniert abschließbare Fächer im unteren Bereich mit klassischen Türelementen oben. Perfekt für Büros, Archive oder überall dort, wo Ordnung und Schutz Hand in Hand gehen sollen.'],
  ['L', 'Der System-Monolith', 'SR-SYSTEM-MONOLITH-80-5x3', x(3, 'A720920420120120'), 'Maximaler Stauraum mit klarer Logik. Der System-Monolith folgt einem durchdachten Aufbau: Schubladen unten für schnellen Zugriff, Türen darüber für geschlossenen Stauraum, Rückwände für stabile Ablage und offene Fächer oben für Präsentation. Ein Monument der Ordnung.'],
  ['W', 'Highboard offen', '', x(3, 'A150150150'), 'Nur Rahmen, Böden und Deckel. Drei Spalten, drei Ebenen.'],
  ['W', 'Lowboard', '', x(3, 'A460'), 'Drei offene Fächer nebeneinander, eine Ebene hoch.'],
  ['L', 'Der Loft-Riese', 'SR-LOFT-RIESE-80-4x3', 'A910310310310A710110110110A910310310310', 'Urban, offen, brutal ehrlich. Der Loft-Riese verkörpert den industriellen Charme moderner Loftwohnungen. Offene Module ohne Rückwand lassen Licht durch und schaffen Durchsicht, während die zentrale Achse mit offenen Fächern Akzente setzt. Unten praktisch mit Türen und Schubladen.'],
];
const SPAN = { L: [2, 2], W: [2, 1], H: [1, 2], S: [1, 1] };
/** Regal nach Höhe und Breite einsortieren, wie auf der vorigen Website */
const group = s => s.h <= 40 ? 'low' : s.h <= 80 ? 'side' : s.h <= 120 ? 'high' : 'wall';
export const pieces = RANGE.map(([k, name, sku, code, text], i) => { const d = D.decode(code), s = D.size(d); return { kind: 'piece', id: `m${i}`, name, sku, code, text, span: SPAN[k], d, size: `${s.w} × ${s.h}`, cat: group(s) }; });
const known = new Map(pieces.map(p => [shape(p.code), p]));
/** Steht dieses Möbel im Shop? Gleicher Aufbau in jeder Farbe zählt. */
export const lookup = d => known.get(shape(D.encode(d))) || null;

// Module: Typ, Breite, Farbe im Schaufenster, Artikelnummer
export const modules = [
  [5, 80, 3, 'MOD-80-006'], [9, 80, 0, 'MOD-80-005'], [4, 80, 2, 'MOD-80-004'], [7, 80, 6, 'MOD-80-008'], [8, 80, 5, 'MOD-80-009'], [6, 80, 4, 'MOD-80-007'], [12, 80, 0, 'MOD-80-010'], [1, 80, 3, 'MOD-80-001'], [2, 80, 2, 'MOD-80-002'], [3, 80, 5, 'MOD-80-003'],
  [4, 40, 3, 'MOD-40-003'], [10, 40, 4, 'MOD-40-005'], [11, 40, 6, 'MOD-40-004'], [13, 40, 0, 'MOD-40-007'], [2, 40, 5, 'MOD-40-002'], [1, 40, 2, 'MOD-40-001'],
].map(([t, w, c, sku]) => { const code = `${w === 80 ? 'A' : 'B'}${t.toString(16)}${c}0`; return { kind: 'module', id: sku, name: D.TYPES[t].name, sku, code, span: [1, 1], d: D.decode(code), size: `${w} × 40`, cat: 'w' + w, t, w }; });

// Einzelteile: Artikelnummern, Preise und Packungen aus dem Katalog
const item = new Map(allProducts.filter(p => !p.includedOnly && p.price > 0).map(p => [p.artNr, p]));
export const article = sku => item.get(sku) || null;
const cm = l => l.map(v => [v, `${v} cm`]), glass = [['clear', 'Klar'], ['satin', 'Satiniert'], ['black', 'Schwarz']];
/** opts: Auswahl im Fenster, [Schlüssel, Name, Werte, Vorauswahl]. sku(o, farbe): Artikelnummer dazu */
export const parts = [
  { id: 'leiter', name: 'Regalleiter', cat: 'frame', span: 'H', opts: [['h', 'Höhe', cm([40, 60, 80, 100, 120, 160, 200]), 160]], sku: o => ({ 40: 'SIM001', 60: 'SIM060', 80: 'SIM002', 100: 'SIM100', 120: 'SIM003', 160: 'SIM004', 200: 'SIM005' })[o.h], text: 'Trägt das ganze Möbel. Zwei schwarze Standardfüße gehören dazu.' },
  { id: 'flaeche', name: 'Flächenset', cat: 'panel', span: 'W', paint: true, opts: [['w', 'Breite', cm([80, 40]), 80]], sku: (o, c) => getFlaechensetArtNr(o.w, c), text: o => o.w === 80 ? 'Für Böden oder Rückwände.' : 'Für Böden, Rückwände oder Seitenwände.' },
  { id: 'rollen', name: 'Rollenset', cat: 'extra', sku: () => 'SIM029', text: 'Rollen in Chrom und Schwarz statt der Standardfüße.' },
  { id: 'klapp', name: 'Klapptür', cat: 'front', paint: true, sku: (o, c) => getKlapptuerArtNr(c), text: 'Komplette Klapptür für 80er-Module, Front mit Scharnier.' },
  { id: 'stangen', name: 'Stangenset', cat: 'frame', opts: [['w', 'Breite', cm([80, 40]), 80]], sku: o => o.w === 80 ? 'SIM007' : 'SIM006', text: 'Verbindet zwei Regalleitern.' },
  { id: 'tuer', name: 'Tür 40', cat: 'front', paint: true, sku: (o, c) => getTuerArtNr(c), text: 'Einzelne Tür, 40 cm breit.' },
  { id: 'glas', name: 'Glasflächen', cat: 'panel', span: 'W', opts: [['w', 'Breite', cm([80, 40]), 80], ['f', 'Glas', glass, 'clear']], sku: o => getFlaechensetGlasArtNr(o.w, o.f), text: 'Böden und Rückwände aus Glas.' },
  { id: 'fuss', name: 'Stellfüße verchromt', cat: 'extra', sku: () => 'SIM030', text: 'Verchromte Tellerfüße statt der schwarzen Standardfüße.' },
  { id: 'korpus', name: 'Schubladenkorpus', cat: 'front', sku: () => 'SIM018', text: 'Zwei gleiche Schubladenkorpusse. Die Fronten bestellst du dazu.' },
  { id: 'sfront', name: 'Schubladenfront', cat: 'front', paint: true, sku: (o, c) => getSchubladenFrontArtNr(c), text: 'Einzelne Front, 80 × 20 cm. Der Korpus gehört nicht dazu.' },
  { id: 'eck', name: 'Eckverbinder', cat: 'frame', sku: () => 'SIM101', text: 'Verbinder für Möbel über Eck.' },
  { id: 'front', name: 'Front 80 × 40', cat: 'front', paint: true, sku: (o, c) => getEinzelschubladeArtNr(c), text: 'Einzelne Front, 40 cm hoch. Korpus und Klappenmechanik gehören nicht dazu.' },
  { id: 'wand', name: 'Funktionswand', cat: 'panel', sku: () => 'SIM023', text: 'Seitenwand aus Edelstahl. Sie trägt Türen, Klappen und Auszüge.' },
  { id: 'aufsatz', name: 'Erweiterung', cat: 'frame', opts: [['h', 'Höhe', cm([40, 20]), 40]], sku: o => o.h === 40 ? 'SIM001A' : 'SIM001B', text: o => o.h === 40 ? 'Macht eine Regalleiter 40 cm höher.' : '20 cm hohes Aufbaumodul. Lieferzeit: 12 Wochen.' },
  { id: 'daempfer', name: 'Gasdruckdämpfer', cat: 'extra', sku: () => 'SIM033', text: 'Für Klappen, die nach oben öffnen. Du brauchst zwei pro Klappe.' },
  { id: 'griff', name: 'Griff', cat: 'extra', sku: () => 'SIM0011', text: 'Für Klappen und Schubladen.' },
  { id: 'schloss', name: 'Schloss', cat: 'extra', opts: [['k', 'Schließung', [['a', 'Gleich'], ['b', 'Verschieden']], 'a']], sku: o => o.k === 'a' ? 'SIM1000a' : 'SIM1000b', text: o => o.k === 'a' ? 'Typ A: Ein Schlüssel passt für alle Schlösser.' : 'Typ B: Jedes Schloss hat seinen eigenen Schlüssel.' },
  { id: 'glasecke', name: 'Glasecken verchromt', cat: 'panel', sku: () => 'SIM0004', text: 'Halten eine Glasfläche an ihren vier Ecken.' },
  { id: 'kappe', name: 'Abdeckkappe', cat: 'extra', sku: () => 'SIM0009', text: 'Schließt eine Regalleiter oben ab, verchromt.' },
  { id: 'schiene', name: 'Schiene für Hängeregister', cat: 'extra', plain: true, sku: () => 'SIM031', text: 'Für Hängeregister im Fach.' },
  { id: 'duebel', name: 'Spreizdübel weiß', cat: 'extra', plain: true, sku: () => 'SIM094', text: 'Befestigt 80er-Böden mittig an den Stangen.' },
].map(p => ({ kind: 'part', opts: [], ...p, span: SPAN[p.span || 'S'] }));
/** Vorauswahl eines Einzelteils */
export const defaults = p => Object.fromEntries(p.opts.map(([k, , , v]) => [k, v]));
/** Alle Artikel, die ein Teil in Farbe c sein kann */
export const variants = (p, c) => p.opts.reduce((l, [k, , v]) => l.flatMap(o => v.map(([w]) => ({ ...o, [k]: w }))), [{}]).map(o => item.get(p.sku(o, c)));
/** Zu einer Artikelnummer: das Teil, seine Auswahl und Farbe. Für Bilder im Warenkorb. */
const where = new Map(); for (const p of parts) for (const [i, { key }] of (p.paint ? D.COLORS : [{ key: 'weiss' }]).entries()) for (const o of p.opts.reduce((l, [k, , v]) => l.flatMap(q => v.map(([w]) => ({ ...q, [k]: w }))), [{}])) where.set(p.sku(o, key), { part: p, o, c: i });
export const origin = sku => where.get(sku) || null;

export const TABS = [['piece', 'Möbel', [['', 'Alle'], ['low', 'Lowboards'], ['side', 'Sideboards'], ['high', 'Highboards'], ['wall', 'Regale']]], ['module', 'Module', [['', 'Alle'], ['w80', '80 breit'], ['w40', '40 breit']]], ['part', 'Einzelteile', [['', 'Alle'], ['frame', 'Rahmen'], ['panel', 'Flächen'], ['front', 'Fronten'], ['extra', 'Zubehör']]]];
export const goods = { piece: pieces, module: modules, part: parts };

/** Kacheln auf ein Raster mit n Spalten legen, dicht an dicht. Bleibt ein Loch, wächst eine Nachbarkachel hinein.
 *  @returns {{ at: [x, y, w, h][], rows: number }} */
export function pack(spans, n) {
  const g = [], free = (X, Y, w, h) => { for (let y = Y; y < Y + h; y++) for (let i = X; i < X + w; i++) if (i >= n || g[y]?.[i] !== undefined) return false; return true; }, fill = (k, X, Y, w, h) => { for (let y = Y; y < Y + h; y++) for (let i = X; i < X + w; i++) (g[y] ??= [])[i] = k; };
  const at = spans.map(([w, h], k) => { w = Math.min(w, n); for (let y = 0; ; y++) for (let i = 0; i + w <= n; i++) if (free(i, y, w, h)) { fill(k, i, y, w, h); return [i, y, w, h]; } });
  const rows = g.length; for (let y = 0; y < rows; y++) for (let i = 0; i < n; i++) if (g[y][i] === undefined) { // Loch: erst nach links, dann nach rechts, dann nach oben
    const side = [i > 0 && g[y][i - 1], i < n - 1 && g[y][i + 1]].filter(k => k !== false && k !== undefined).map(k => at[k]).find(a => { const X = a[0] < i ? i : i; return a[1] <= y && (() => { for (let q = a[1]; q < a[1] + a[3]; q++) if (g[q]?.[X] !== undefined) return false; return true; })(); });
    if (side) { const k = at.indexOf(side), left = side[0] < i; fill(k, i, side[1], 1, side[3]); if (!left) side[0] = i; side[2]++; continue; }
    const k = y > 0 ? g[y - 1][i] : undefined, a = at[k]; if (a && free(a[0], y, a[2], 1)) { fill(k, a[0], y, a[2], 1); a[3]++; }
  }
  return { at, rows };
}
