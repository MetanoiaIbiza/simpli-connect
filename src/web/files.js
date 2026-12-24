// Entwurf und Stückliste als Datei. Liest auch Dateien und Links aus dem früheren Konfigurator.
import * as D from './design.js';
import { toCornerChain } from '../domain/reference-bom.mjs'; import { T, LANG, known } from './i18n.js';

/** Größte Entwurfsdatei in Bytes, wie im früheren Konfigurator */
export const LIMIT = 150000;
const NONE = T('Darin steckt kein Simpli-Entwurf'), fail = text => { throw Object.assign(new Error(text), { plain: true }); }; // plain: ein Satz für den Menschen davor

/** Entwurf als Datei. Eckmöbel stehen darin so, wie sie auch der frühere Konfigurator öffnet. code ist unser Kurzcode, config das Raster der Stückliste. */
export const toFile = (d, name) => JSON.stringify({ format: D.bent(d) ? 'simpli-connect-corner' : 'simpli-connect', version: 1, name, code: D.encode(d), config: D.bent(d) ? D.toCorner(d) : D.toConfig(d) }, null, 1);

// ---------- Lesen ----------
const KEYS = new Map(D.TYPES.slice(0, D.LOW).map((q, i) => [q?.key, i])), COLORS = new Map([...D.COLORS.map((q, i) => [q.key, i]), ['schwarz', 1]]);
/** So heißen die Module im Raster des früheren Konfigurators. Achtung: „ohne-seitenwaende“ ist dort der Rahmen. */
const OLD = { 'ohne-seitenwaende': 'offenes-fach', 'rueckwand-ohne-seiten': 'ohne-seitenwaende', 'mit-tuer-links': 'mit-tuere-links', 'mit-tuer-rechts': 'mit-tuere-rechts', 'mit-abschliessbarer-tuer-links': 'abschliessbar-rechts' };
const GLASS = { satin: 1, clear: 2, black: 3, satiniert: 1, klar: 2, schwarz: 3 }, FEET = { 'chrome-adjustable': 1, adjustable: 1, casters: 2 };
const full = q => q && q.type !== 'empty' && q.type !== 'ghost';
/** Ein Modul aus dem Raster. Farbe und Material stehen am Modul oder am ganzen Möbel. */
function cell(q, all, old, low) {
  const t = low ? D.LOW : KEYS.get(old ? OLD[q.type] ?? q.type : q.type), c = COLORS.get(q.color ?? (all.accentColor && all.accentColor !== 'none' ? all.accentColor : all.baseColor));
  const glass = /^gla/.test(q.material ?? q.shelfMaterial ?? all.material ?? all.shelfMaterial), m = glass ? GLASS[q.glassFinish ?? all.glassFinish ?? (all.baseColor === 'schwarz' ? 'schwarz' : 'satiniert')] : 0;
  if (!t || c === undefined || m === undefined) fail(NONE); return { t: q.reverseFront ? D.flip(t) : t, c, m };
}
/** Gerade Möbel. Das Raster der Stückliste zählt die Ebenen von unten, das des früheren Konfigurators von oben. Leere Spalten trennen zwei Möbel. */
function straight(all) {
  const old = all.material === undefined, up = l => old ? [...l].reverse() : l, grid = up(all.grid), high = up(all.rowHeights || grid.map(() => 38)), parts = []; let part = null, lost = 0, flat = false;
  all.columnWidths.forEach((w, i) => {
    const q = { w: w > 60 ? 80 : 40, cells: [] }; let gap = false; if (![38, 40, 75, 80].includes(w)) fail(NONE);
    grid.forEach((row, r) => { if (!full(row[i])) gap = true; else if (gap) fail(T('In der Datei schwebt ein Modul ohne Halt')); else if (D.lifted(q)) lost++; else { q.cells.push(cell(row[i], all, old, high[r] === 20)); if (high[r] > 40) flat = true; } });
    if (all.top20?.[i]) q.cells.push(cell(all.top20[i], all, old, true));
    if (!q.cells.length) part = null; else { if (!part) parts.push(part = { cols: [] }); part.cols.push(q); }
  });
  const foot = FEET[all.footType]; if (foot) parts.forEach(d => { d.foot = foot; });
  return { parts: parts.sort((a, b) => D.count(b) - D.count(a)), lost, flat };
}
/** Eckmöbel. Dort läuft der Verlauf von einem Ende zum anderen, hier geht es von einer Grundreihe aus nach links und nach rechts. Die Form bleibt gleich, egal welche Reihe das ist.
 *  Genommen wird die, zu der die Eckfelder gehören (davon hängt die Zahl der Eckverbinder ab), sonst die mit der Front zum Betrachter, sonst die längste. */
function corner(raw) {
  const all = toCornerChain(raw), back = all.facing === 'left', swap = q => q && back ? { a: 'b', b: 'a' }[q] : q, order = l => back ? l.reverse() : l; let turn = all.orientation ?? 0; // back: Die Fronten liegen links der Laufrichtung, also vom anderen Ende her lesen
  const ahead = order([turn, ...all.joints.map(k => turn = turn + (k.direction === 'left' ? 1 : 3) & 3)].map(t => t === (back ? 2 : 0)));
  const rows = order(all.runs.map((r, i) => order(r.columns.map((q, k) => ({ ...q, top20: raw.runs?.[i]?.columns[k]?.top20 }))))), joints = order(all.joints.map(k => ({ ...k, out: k.direction === (back ? 'right' : 'left'), host: swap(k.hostArm), owner: k.hostArm ? null : swap(k.fieldArm ?? (k.direction === 'left' ? 'b' : 'a')) })));
  const fits = b => joints.filter((k, i) => k.owner === (i < b ? 'b' : 'a')).length, wide = i => rows[i].reduce((n, q) => n + q.width, 0), base = rows.map((_, i) => i).sort((a, b) => fits(b) - fits(a) || ahead[b] - ahead[a] || wide(b) - wide(a))[0];
  const cols = [], metal = { material: 'metal' };
  rows.forEach((row, i) => {
    const k = joints[i], left = i < base, before = joints[i - 1], mark = (q, left) => (q.out ? 1 : 0) | ((q.host === 'a') === left ? 2 : 0) | (left ? 4 : 0), n = cols.length;
    for (const q of row) cols.push({ w: q.width === 75 ? 80 : 40, cells: [...q.cells.map(m => cell({ ...m, material: m.material ?? q.material, glassFinish: m.glassFinish ?? q.glassFinish, reverseFront: !!q.reverseFront !== back }, metal)), ...(q.top20 ? [cell(q.top20, metal, false, true)] : [])] });
    if (before?.host && i > base) cols[n].j = mark(before, false); if (!k) return;
    if (k.host) { if (left) cols.at(-1).j = mark(k, true); } else cols.push({ w: 40, k: left ? k.out ? 'L' : 'l' : k.out ? 'R' : true, cells: k.cornerColors.map(color => cell({ type: 'mit-rueckwand', color }, metal)) });
  });
  return { parts: [{ cols }], lost: 0, flat: false };
}
/** Das Raster steckt je nach Herkunft verschieden tief in der Datei */
function find(v, deep = 6) {
  if (!v || typeof v !== 'object' || !deep) return null; if (v.layout === 'corner' || Array.isArray(v.grid) && Array.isArray(v.columnWidths)) return v;
  for (const q of Object.values(v)) { const f = find(q, deep - 1); if (f) return f; } return null;
}
/** Liest Datei, Link oder Code. designs: die Möbel darin, das größte zuerst. lost: Aufsätze, die es so nicht gibt und die deshalb fehlen. flat: Ein doppelt hohes Fach von früher ist jetzt 40 cm hoch.
 *  Geht es nicht, sagt der Fehler in einem Satz, warum. */
export function read(text) {
  text = String(text).replace(/^\uFEFF/, '').trim(); const one = d => ({ designs: [d], lost: 0, flat: false }), own = D.decode(text); if (own) return one(own);
  const link = /[#?&](reference|eckentwurf)=([^&#\s]+)/.exec(text); let v;
  try { v = JSON.parse(!link ? text : link[1] === 'reference' ? atob(link[2].replace(/-/g, '+').replace(/_/g, '/')) : decodeURIComponent(link[2])); } catch { fail(NONE); }
  const mine = typeof v?.code === 'string' && D.decode(v.code), all = find(v); if (mine) return one(mine); if (!all) fail(NONE);
  try {
    const { parts, ...r } = all.layout === 'corner' ? corner(all) : straight(all); if (!parts.length) fail(T('Der Entwurf in der Datei ist leer'));
    return { ...r, designs: parts.map(d => { const n = d.cols.length; if (n > D.MAX_COLS) fail(T`Der Entwurf hat ${n} Spalten, hier gehen bis zu ${D.MAX_COLS}`); r.lost += D.tidy(d).length; D.bom(d); return D.decode(D.encode(d)) || fail(NONE); }), lost: r.lost };
  } catch (e) { return fail(e.plain ? e.message : e.name === 'ConfigValidationError' && known(e.message) ? T(e.message) : NONE); }
}

// ---------- Stückliste ----------
const [SPLIT, DOT] = LANG === 'de' ? [';', ','] : [',', '.'], money = v => v.toFixed(2).replace('.', DOT), amount = v => String(v).replace('.', DOT);
/** Stückliste als Tabelle für Excel und Co.: Trennzeichen und Komma so, wie Excel sie in der Sprache erwartet, und die Kennung am Anfang, damit Umlaute stimmen */
export function csv(d) {
  const b = D.bom(d), open = b.totalPrice === null, rows = [[T('Artikel'), T('Bezeichnung'), T('Menge'), T('Einheit'), T('Einzelpreis in EUR'), T('Summe in EUR'), T('Hinweis')],
    ...b.items.map(i => [i.id, T(i.name), amount(i.quantity), i.packSize > 1 ? T('Set') : T('Stück'), money(i.pricePerUnit), money(i.total), i.manufacturingPieces ? T`${i.standardPieces} Standardstangen und ${i.manufacturingPieces} Stangen mit Durchgangsbohrung, in den Sets enthalten` : i.usage.map(u => `${T(u.label)}: ${amount(u.quantity)}`).join(' / ')]),
    ...D.asked(d).map(([name, n]) => ['', T(name), amount(n), T('Stück'), '', '', T('Preis auf Anfrage')]),
    ['', open ? T('Bekannte Teile inkl. 19 % MwSt.') : T('Gesamt inkl. 19 % MwSt., zzgl. Versand'), '', '', '', money(open ? b.knownSubtotal : b.totalPrice), '']];
  return '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(SPLIT)).join('\r\n') + '\r\n';
}
