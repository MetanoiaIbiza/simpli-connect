// Sortiment aus der vorigen Website: 16 Möbel der Kollektion, 25 weitere Aufbauten, 15 Module und die Einzelteile.
// Ein Möbel ist ein Kurzcode wie beim Teilen. Der Preis kommt aus derselben Stückliste wie im Konfigurator (design.js).
import * as D from './design.js'; import { T } from './i18n.js'; import { CINE_ON, tiles, SHOT } from './film-data.js';
import { allProducts, getFlaechensetArtNr, getFlaechensetGlasArtNr, getTuerArtNr, getKlapptuerArtNr, getSchubladenFrontArtNr, getEinzelschubladeArtNr } from '../domain/catalog.mjs';

/** Alle Fächer in Farbe c. Glas behält seine Farbziffer, sie ist dort nicht zu sehen. */
export const hue = (code, c) => code.replace(/([ABCDGH])([0-9a-e]+)/g, (_, w, b) => w + b.replace(/(.)(.)(.)/g, `$1${c}$3`));
/** Aufbau ohne Farbe: daran erkennt der Shop ein Möbel wieder */
export const shape = code => hue(code, 0).replace(/F\d$/, '');
const x = (n, s) => s.repeat(n);

// Größe im Raster: L groß, W breit, H hoch, S klein · Name · Artikelnummer der Kollektion · Aufbau in der gezeigten Farbe · Text
const RANGE = [
  ['L', T('Die Treppe'), 'SR-TREPPE-80-GESTAFFELT', hue('A100A400100A900100100Ac00100100100', 3), T('Ein architektonisches Statement für Showrooms und moderne Wohnräume. Die gestaffelte Treppenform steigt von einer Ebene bis auf vier Ebenen an und kombiniert offene Präsentationsflächen mit verschlossenen Stauräumen. Unten rechts sicher abschließbar, oben offen für deine schönsten Stücke.')],
  ['S', T('Sideboard mit Klappen'), '', 'A550550', T('Zwei Klappen übereinander, die sich nach unten öffnen. Schmal genug für den Flur.')],
  ['S', T('Lowboard'), '', x(2, 'A400'), T('Zwei offene Fächer nebeneinander, eine Ebene hoch.')],
  ['W', T('Die Klarlinie'), 'SR-KLARLINIE-80-2x3', x(3, 'A440140'), T('Reduktion auf das Wesentliche. Die Klarlinie kombiniert offene Fächer mit stabilen Rückwänden und schafft eine ruhige, architektonische Ordnung. Perfekt für Wohnräume, in denen Struktur sichtbar sein darf, ohne dominant zu wirken.')],
  ['H', T('Die Vertikale Klarheit'), 'SR-VERTIKALE-KLARHEIT-80-5x2', x(2, 'A920420120120120'), T('Architektonische Ruhe in vertikaler Form. Dieses schlanke, hohe Regal schafft klare Linien und einen ruhigen Rhythmus im Raum. Unten geschlossen für Ordnung, oben offen für deine schönsten Stücke. Ein Statement für minimalistische Ästhetik.')],
  ['S', T('Das Sideboard'), 'SR-SIDEBOARD-MIX-1x3', 'B400A760B400', T('Kompakt und funktional. Das Sideboard vereint schlanke 40er-Fächer mit einem zentralen Doppelschubladen-Element. Ideal als TV-Lowboard, Flurkommode oder stilvolle Ablage im Wohnbereich.')],
  ['S', T('Sideboard mit Fächern'), '', 'A430430', T('Zwei offene Fächer mit Rückwand übereinander.')],
  ['L', T('Der Hocharchivator'), 'SR-HOCHARCHIVATOR-80-4x3', x(3, 'Ac00900400100'), T('Das ultimative Ordnungssystem für Archivräume, Büros und Lager. Vier Ebenen bieten maximale Staufläche: unten abschließbar für Wertvolles, darüber Türen für den täglichen Zugriff, Rückwände für stabile Ablage und oben offene Fächer für schnellen Zugriff auf häufig benötigte Dinge.')],
  ['W', T('Das Schaufenster'), 'SR-SCHAUFENSTER-80-2x3', x(3, 'A960160'), T('Präsentiere deine Lieblingsstücke im oberen Bereich und verstau alles andere diskret hinter Türen unten. Das Schaufenster vereint offene Ausstellungsfläche mit praktischem, verschlossenem Stauraum. Ideal für Wohnzimmer, Büros oder Geschäftsräume.')],
  ['S', T('Sideboard mit Türen'), '', x(2, 'A920920'), T('Mehrere Türen bilden die geschlossene Front dieses Sideboards. Der sichtbare Metallrahmen ordnet die einzelnen Felder.')],
  ['S', T('Sideboard mit Schubladen'), '', 'A750750', T('Zwei Doppelschubladen übereinander, vier Auszüge auf 80 cm Breite.')],
  ['L', T('Die Komposition'), 'SR-KOMPOSITION-80-5x3', 'A900400100100100A900100530100100A900400100100100', T('Design trifft Funktion in perfekter Harmonie. Die Komposition vereint verschiedene Modultypen zu einem durchdachten Gesamtkunstwerk. Die zentrale Klapptür in der Mitte setzt einen funktionalen Akzent, während Türen, Rückwände und offene Fächer ein ausgewogenes Spiel aus Zeigen und Verbergen schaffen.')],
  ['H', T('Regal'), '', 'A440440440440', T('Vier offene Fächer mit Rückwand auf 80 cm Breite.')],
  ['S', T('Klappen nach oben'), '', 'A620620', T('Zwei Klappen, die sich nach oben öffnen und offen stehen bleiben.')],
  ['S', T('Lowboard Milchglas'), '', 'B101A101B101', T('Böden aus satiniertem Glas in einem offenen Metallrahmen.')],
  ['W', T('Die Bücherwand'), 'SR-BUECHERWAND-80-3x3', x(3, 'A450150150'), T('Der zeitlose Klassiker für Bibliophile und Dekoliebhaber. Die Bücherwand bietet großzügige offene Flächen in den oberen zwei Ebenen für Bücher, Pflanzen und Lieblingsstücke. Die Rückwand unten sorgt für einen aufgeräumten Abschluss und zusätzliche Stabilität.')],
  ['L', T('Regalwand mit Schubladen'), '', 'A750400750400400400A750400400400750400A750750400750400400', T('Sieben Doppelschubladen wechseln sich innerhalb einer Regalwand mit offenen Fächern ab.')],
  ['S', T('Sideboard mit Klappen'), '', x(2, 'A530530'), T('Vier Klappen, die sich nach unten öffnen, in zwei Spalten und zwei Ebenen.')],
  ['S', T('Lowboard offen'), '', x(2, 'A160'), T('Nur Rahmen, Boden und Deckel. Zwei Spalten, eine Ebene.')],
  ['W', T('Das Wohnsideboard'), 'SR-WOHNSIDEBOARD-80-2x4', x(4, 'A900100'), T('Die perfekte Symbiose aus Wohnen und Dekorieren. Das Wohnsideboard bietet unten geschlossenen Stauraum hinter eleganten Türen, während die offene obere Ebene Platz für Pflanzen, Vasen, Bilderrahmen und Lieblingsstücke schafft. Ein vielseitiger Begleiter für jeden Wohnraum.')],
  ['L', T('Der Showtower'), 'SR-SHOWTOWER-80-5x3', 'A940440140140140A940140140140140A940440140140140', T('Das ultimative Präsentationsregal für Showrooms, Galerien und stilbewusste Räume. Eine sichere Basis aus Türen unten, gerahmt von Rückwänden auf der zweiten Ebene mit offenem Highlight in der Mitte, und darüber drei Ebenen offener Präsentationsfläche für deine besten Stücke.')],
  ['S', T('Regalwand'), '', x(2, 'A420420420420'), T('Acht offene Fächer mit Rückwand, zwei Spalten und vier Ebenen.')],
  ['S', T('Sideboard mit Fächern'), '', x(2, 'A450450'), T('Vier offene Fächer mit Rückwand, zwei Spalten und zwei Ebenen.')],
  ['W', T('Highboard Schwarzglas'), '', x(3, 'A103103103'), T('Schwarze Glasflächen treffen auf ein offenes Metallgestell. Drei Spalten und mehrere Ablageebenen geben der breiten Komposition einen gleichmäßigen Rhythmus.')],
  ['L', T('Turmwand'), '', x(3, 'A460460450450430430'), T('Achtzehn offene Fächer mit Rückwand, drei Spalten und sechs Ebenen.')],
  ['S', T('Lowboard'), '', 'A430', T('Ein offenes Fach mit Rückwand. Der kleinste Anfang.')],
  ['S', T('Sideboard mit Türen'), '', 'A900900', T('Vier Türen in zwei Ebenen auf 80 cm Breite.')],
  ['W', T('Das Lowboard Klassik'), 'SR-LOWBOARD-KLASSIK-80-1x4', x(4, 'A920'), T('Zeitlose Eleganz in ihrer pursten Form. Das Lowboard Klassik bietet eine durchgehend geschlossene Front mit vier Türelementen: ruhig, aufgeräumt und perfekt als TV-Unterschrank, Sideboard oder Flurgarderobe. Ein Klassiker, der nie aus der Mode kommt.')],
  ['L', T('Der Familien-Tower'), 'SR-FAMILIEN-TOWER-80-4x4', x(2, 'Ac20900100100') + x(2, 'A900900100100'), T('Das ideale Regal für Familien mit Kindern. Die abschließbaren Fächer links unten schützen Wertvolles und Gefährliches vor neugierigen Kinderhänden, während der Rest des Regals flexibel für alle zugänglich bleibt. Oben offen für Spielzeug und Bücher, unten sicher verschlossen.')],
  ['H', T('Tower'), '', 'A460460460460460', T('Fünf offene Fächer mit Rückwand übereinander, zwei Meter hoch.')],
  ['S', T('Sideboard mit Schubladen'), '', x(2, 'A700700'), T('Vier Doppelschubladen in zwei Spalten, acht Auszüge.')],
  ['S', T('Sideboard offen'), '', x(2, 'A140140'), T('Nur Rahmen, Böden und Deckel. Zwei Spalten, zwei Ebenen.')],
  ['W', T('Das Medienboard'), 'SR-MEDIENBOARD-80-1x4', 'A430A130A130A430', T('Das perfekte Board für TV und Technik. Die Rückwände links und rechts schaffen einen stabilen Rahmen und verbergen Kabel elegant, während die offenen Fächer in der Mitte Platz für Receiver, Konsolen und Streaming-Boxen bieten, mit optimaler Belüftung und einfachem Zugang.')],
  ['L', T('Regalwand mit Türen'), '', x(3, 'A700400400920400400'), T('Offene Ablagen, drei Doppeltüren und drei Doppelschubladen verbinden sich zu einer Regalwand. Sichtbare Lieblingsstücke und geschlossene Bereiche wechseln sich innerhalb derselben Gliederung ab.')],
  ['S', T('Highboard mit Türen'), '', x(2, 'A940940940'), T('Zwölf Türen in zwei Spalten und drei Ebenen.')],
  ['S', T('Sideboard offen'), '', 'A130130', T('Nur Rahmen, Böden und Deckel auf 80 cm Breite.')],
  ['W', T('Der Ordnungshüter'), 'SR-ORDNUNGSHUETER-80-2x3', x(3, 'Ac10910'), T('Maximaler Stauraum trifft auf maximale Sicherheit. Der Ordnungshüter kombiniert abschließbare Fächer im unteren Bereich mit klassischen Türelementen oben. Perfekt für Büros, Archive oder überall dort, wo Ordnung und Schutz Hand in Hand gehen sollen.')],
  ['L', T('Der System-Monolith'), 'SR-SYSTEM-MONOLITH-80-5x3', x(3, 'A720920420120120'), T('Maximaler Stauraum mit klarer Logik. Der System-Monolith folgt einem durchdachten Aufbau: Schubladen unten für schnellen Zugriff, Türen darüber für geschlossenen Stauraum, Rückwände für stabile Ablage und offene Fächer oben für Präsentation. Ein Monument der Ordnung.')],
  ['W', T('Highboard offen'), '', x(3, 'A150150150'), T('Nur Rahmen, Böden und Deckel. Drei Spalten, drei Ebenen.')],
  ['W', T('Lowboard'), '', x(3, 'A460'), T('Drei offene Fächer nebeneinander, eine Ebene hoch.')],
  ['L', T('Der Loft-Riese'), 'SR-LOFT-RIESE-80-4x3', 'A910310310310A710110110110A910310310310', T('Urban, offen, brutal ehrlich. Der Loft-Riese verkörpert den industriellen Charme moderner Loftwohnungen. Offene Module ohne Rückwand lassen Licht durch und schaffen Durchsicht, während die zentrale Achse mit offenen Fächern Akzente setzt. Unten praktisch mit Türen und Schubladen.')],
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
const cm = l => l.map(v => [v, `${v} cm`]), glass = [['clear', T('Klar')], ['satin', T('Satiniert')], ['black', T('Schwarz')]];
/** opts: Auswahl im Fenster, [Schlüssel, Name, Werte, Vorauswahl]. sku(o, farbe): Artikelnummer dazu */
export const parts = [
  { id: 'leiter', name: T('Regalleiter'), cat: 'frame', span: 'H', opts: [['h', T('Höhe'), cm([40, 60, 80, 100, 120, 160, 200]), 160]], sku: o => ({ 40: 'SIM001', 60: 'SIM060', 80: 'SIM002', 100: 'SIM100', 120: 'SIM003', 160: 'SIM004', 200: 'SIM005' })[o.h], text: T('Trägt das ganze Möbel. Zwei schwarze Standardfüße gehören dazu.') },
  { id: 'flaeche', name: T('Flächenset'), cat: 'panel', span: 'W', paint: true, opts: [['w', T('Breite'), cm([80, 40]), 80]], sku: (o, c) => getFlaechensetArtNr(o.w, c), text: o => o.w === 80 ? T('Für Böden oder Rückwände.') : T('Für Böden, Rückwände oder Seitenwände.') },
  { id: 'rollen', name: T('Rollenset'), cat: 'extra', sku: () => 'SIM029', text: T('Rollen in Chrom und Schwarz statt der Standardfüße.') },
  { id: 'klapp', name: T('Klapptür'), cat: 'front', paint: true, sku: (o, c) => getKlapptuerArtNr(c), text: T('Komplette Klapptür für 80er-Module, Front mit Scharnier.') },
  { id: 'stangen', name: T('Stangenset'), cat: 'frame', opts: [['w', T('Breite'), cm([80, 40]), 80]], sku: o => o.w === 80 ? 'SIM007' : 'SIM006', text: T('Verbindet zwei Regalleitern.') },
  { id: 'tuer', name: T('Tür 40'), cat: 'front', paint: true, sku: (o, c) => getTuerArtNr(c), text: T('Einzelne Tür, 40 cm breit.') },
  { id: 'glas', name: T('Glasflächen'), cat: 'panel', span: 'W', opts: [['w', T('Breite'), cm([80, 40]), 80], ['f', T('Glas'), glass, 'clear']], sku: o => getFlaechensetGlasArtNr(o.w, o.f), text: T('Böden und Rückwände aus Glas.') },
  { id: 'fuss', name: T('Stellfüße verchromt'), cat: 'extra', sku: () => 'SIM030', text: T('Verchromte Tellerfüße statt der schwarzen Standardfüße.') },
  { id: 'korpus', name: T('Schubladenkorpus'), cat: 'front', sku: () => 'SIM018', text: T('Zwei gleiche Schubladenkorpusse. Die Fronten bestellst du dazu.') },
  { id: 'sfront', name: T('Schubladenfront'), cat: 'front', paint: true, sku: (o, c) => getSchubladenFrontArtNr(c), text: T('Einzelne Front, 80 × 20 cm. Der Korpus gehört nicht dazu.') },
  { id: 'eck', name: T('Eckverbinder'), cat: 'frame', sku: () => 'SIM101', text: T('Verbinder für Möbel über Eck.') },
  { id: 'front', name: T('Front 80 × 40'), cat: 'front', paint: true, sku: (o, c) => getEinzelschubladeArtNr(c), text: T('Einzelne Front, 40 cm hoch. Korpus und Klappenmechanik gehören nicht dazu.') },
  { id: 'wand', name: T('Funktionswand'), cat: 'panel', sku: () => 'SIM023', text: T('Seitenwand aus Edelstahl. Sie trägt Türen, Klappen und Auszüge.') },
  { id: 'aufsatz', name: T('40er-Aufbaumodul'), cat: 'frame', sku: () => 'SIM001A', text: T('Macht eine Regalleiter 40 cm höher.') }, // ein 20er gibt es nicht, 60 und 100 cm sind ganze Leitern
  { id: 'daempfer', name: T('Gasdruckdämpfer'), cat: 'extra', sku: () => 'SIM033', text: T('Für Klappen, die nach oben öffnen. Du brauchst zwei pro Klappe.') },
  { id: 'griff', name: T('Griff'), cat: 'extra', sku: () => 'SIM0011', text: T('Für Klappen und Schubladen.') },
  { id: 'schloss', name: T('Schloss'), cat: 'extra', opts: [['k', T('Schließung'), [['a', T('Gleich')], ['b', T('Verschieden')]], 'a']], sku: o => o.k === 'a' ? 'SIM1000a' : 'SIM1000b', text: o => o.k === 'a' ? T('Typ A: Ein Schlüssel passt für alle Schlösser.') : T('Typ B: Jedes Schloss hat seinen eigenen Schlüssel.') },
  { id: 'glasecke', name: T('Glasecken verchromt'), cat: 'panel', sku: () => 'SIM0004', text: T('Halten eine Glasfläche an ihren vier Ecken.') },
  { id: 'kappe', name: T('Abdeckkappe'), cat: 'extra', sku: () => 'SIM0009', text: T('Schließt eine Regalleiter oben ab, verchromt.') },
  { id: 'schiene', name: T('Schiene für Hängeregister'), cat: 'extra', plain: true, sku: () => 'SIM031', text: T('Für Hängeregister im Fach.') },
  { id: 'duebel', name: T('Spreizdübel weiß'), cat: 'extra', plain: true, sku: () => 'SIM094', text: T('Befestigt 80er-Böden mittig an den Stangen.') },
].map(p => ({ kind: 'part', opts: [], ...p, span: SPAN[p.span || 'S'] }));
/** Vorauswahl eines Einzelteils */
export const defaults = p => Object.fromEntries(p.opts.map(([k, , , v]) => [k, v]));
/** Alle Artikel, die ein Teil in Farbe c sein kann */
export const variants = (p, c) => p.opts.reduce((l, [k, , v]) => l.flatMap(o => v.map(([w]) => ({ ...o, [k]: w }))), [{}]).map(o => item.get(p.sku(o, c)));
/** Zu einer Artikelnummer: das Teil, seine Auswahl und Farbe. Für Bilder im Warenkorb. */
const where = new Map(); for (const p of parts) for (const [i, { key }] of (p.paint ? D.COLORS : [{ key: 'weiss' }]).entries()) for (const o of p.opts.reduce((l, [k, , v]) => l.flatMap(q => v.map(([w]) => ({ ...q, [k]: w }))), [{}])) where.set(p.sku(o, key), { part: p, o, c: i });
export const origin = sku => where.get(sku) || null, origins = where;

export const TABS = [['piece', T('Möbel'), [['', T('Alle')], ['low', T('Lowboards')], ['side', T('Sideboards')], ['high', T('Highboards')], ['wall', T('Regale')]]], ['module', T('Module'), [['', T('Alle')], ['w80', T('80 breit')], ['w40', T('40 breit')]]], ['part', T('Einzelteile'), [['', T('Alle')], ['frame', T('Rahmen')], ['panel', T('Flächen')], ['front', T('Fronten')], ['extra', T('Zubehör')]]], ...(CINE_ON ? [['film', T('Filme'), [['', T('Alle')], ['see', T('Ansehen')], ['build', T('Aufbauen')]]]] : [])];
export const goods = { piece: pieces, module: modules, part: parts, ...(CINE_ON && { film: tiles }) };
/** So liegt es im Regal. Zwischen den Möbeln stehen der Werbefilm und eines von ihnen als Bild in allen Farben. Beide gehören zu keiner Gruppe, beim Eingrenzen bleiben nur Möbel. */
const shot = pieces.find(p => p.code === SHOT.code), between = l => [l[0], { ...tiles[0], cat: '' }, ...l.slice(1, 9), { kind: 'shot', of: shot, name: shot.name, size: shot.size, cat: '', span: SPAN.W }, ...l.slice(9)];
export const shelf = { ...goods, piece: CINE_ON ? between(pieces) : pieces };

/** Kacheln auf ein Raster mit n Spalten legen, dicht an dicht. Bleibt eine Zeile offen, teilen sich ihre Kacheln den Platz, die schmalsten zuerst. Am Ende verteilen sich die letzten zwei Zeilen neu, damit keine Kachel allein über die ganze Breite geht.
 *  @returns {{ at: [x, y, w, h][], rows: number }} */
export function pack(spans, n) {
  const g = [], free = (X, Y, w, h) => { for (let y = Y; y < Y + h; y++) for (let i = X; i < X + w; i++) if (i >= n || g[y]?.[i] !== undefined) return false; return true; }, fill = (k, X, Y, w, h) => { for (let y = Y; y < Y + h; y++) for (let i = X; i < X + w; i++) (g[y] ??= [])[i] = k; };
  const at = spans.map(([w, h], k) => { w = Math.min(w, n); for (let y = 0; ; y++) for (let i = 0; i + w <= n; i++) if (free(i, y, w, h)) { fill(k, i, y, w, h); return [i, y, w, h]; } });
  const rows = g.length, E = rows - 1, only = l => [...new Set(l)].filter(k => k !== undefined), low = k => k === undefined || at[k][3] === 1, sum = l => l.reduce((a, k) => a + at[k][2], 0);
  /** Die flachen Kacheln l füllen in Zeile y die w Felder ab X */
  const spread = (y, X, w, l) => { const W = l.map(k => at[k][2]); for (let f = w - sum(l); f > 0; f--) W[W.reduce((m, v, i) => v < W[m] || !(y % 2) && v === W[m] ? i : m, 0)]++; g[y].fill(undefined, X, X + w); l.forEach((k, i) => { at[k] = [X, y, W[i], 1]; fill(k, X, y, W[i], 1); X += W[i]; }); };
  if (E > 0 && only(g[E]).length && sum(only(g[E])) < n && [...g[E], ...g[E - 1]].every(low)) {
    const all = [...only(g[E - 1]), ...only(g[E])]; let best; for (let i = 1; i < all.length; i++) { const l = [all.slice(0, i), all.slice(i)], rest = l.map(q => (n - sum(q)) / q.length); if (Math.min(...rest) >= 0 && !(best?.c < Math.abs(rest[0] - rest[1]))) best = { l, c: Math.abs(rest[0] - rest[1]) }; }
    best.l.forEach((l, i) => spread(E - 1 + i, 0, n, l));
  }
  for (let y = 0; y < rows; y++) for (let i = 0, e; i < n; i = e + 1) { for (e = i; e < n && low(g[y][e]); ) e++; const l = only(g[y].slice(i, e)); if (l.length) spread(y, i, e - i, l); }
  for (let y = 0; y < rows; y++) for (let i = 0; i < n; i++) if (g[y][i] === undefined) { // Loch ohne flache Kachel daneben: erst nach links, dann nach rechts, dann nach oben
    const side = [i > 0 && g[y][i - 1], i < n - 1 && g[y][i + 1]].filter(k => k !== false && k !== undefined).map(k => at[k]).find(a => { const X = a[0] < i ? i : i; return a[1] <= y && (() => { for (let q = a[1]; q < a[1] + a[3]; q++) if (g[q]?.[X] !== undefined) return false; return true; })(); });
    if (side) { const k = at.indexOf(side), left = side[0] < i; fill(k, i, side[1], 1, side[3]); if (!left) side[0] = i; side[2]++; continue; }
    const k = y > 0 ? g[y - 1][i] : undefined, a = at[k]; if (a && free(a[0], y, a[2], 1)) { fill(k, a[0], y, a[2], 1); a[3]++; }
  }
  return { at, rows };
}
