// Übersicht und Suche in einem Fenster: alle Module, Ecken und Extras mit kleinen 3D-Bildern, dazu Möbel, Einzelteile und Fragen.
// Was zu einer Eingabe passt, entscheidet find.js. Was mit der Auswahl geschieht, entscheidet main.js.
import * as D from './design.js'; import { find, index, plain } from './find.js'; import { hue, article } from './shop-data.js'; import { HUES, priceOf } from './shop.js'; import { CINE_ON } from './film-data.js'; import { $, $$, esc, euro, fold, icon, dialog } from './ui.js'; import { T } from './i18n.js';

const W = 264, H = 184, FEET = ['schwarz', 'fuss', 'rollen'];
const ROWS = [T('80 cm breit'), T('40 cm breit'), T('Ecken'), T('Extras')], KINDS = { module: T('Module'), piece: T('Möbel im Shop'), part: T('Einzelteile'), film: T('Filme und Anleitung'), help: T('Fragen und Antworten') };
/** Vorschläge unter dem Suchfeld: beim Bauen und im Shop */
const TAGS = [T('Türen'), T('Schubladen'), T('Klappen'), T('Ecke'), T('Glas'), T('Rollen'), T('Abschließbar'), ...(CINE_ON ? [T('Aufbau')] : [])], WARES = [T('Lowboard'), T('Sideboard'), T('Regal'), T('Türen'), T('Schubladen'), T('Klappen'), T('Glas'), ...(CINE_ON ? [T('Aufbau')] : [])];

/** host: now() was gerade eingestellt ist { row, direct, color, mat, type, w, shop }, extra(e) zweite Zeile eines Extras,
 *  take(e, { color, mat, direct }, bild) Modul gewählt, piece(it, code, kasten) Möbel gewählt, part(it, o, c) Einzelteil gewählt, film(ziel, knopf) Film oder Heft öffnen */
export function createFinder({ shop, host }) {
  let now, ask, bare, more, hits;
  /** Material, in dem es den Eintrag gibt: am liebsten das getippte, sonst das gewählte */
  const matOf = e => { const m = ask?.mat ?? now.mat; return e.mats[+(m > 0)] ? m : m ? 0 : 1; }, hueOf = () => ask?.color ?? now.color;
  const cell = (e, c, m) => `${e.w === 80 ? 'A' : 'B'}${e.t.toString(16)}${c}${m}`;
  /** Bild und zweite Zeile eines Eintrags. Ecken stehen neben einem offenen Modul, sonst sähe man nicht, dass es eine Ecke ist. */
  function card(e) {
    const c = hueOf();
    if (e.kind === 'part') { const k = e.c ?? ask?.color ?? shop.color ?? HUES[e.it.id] ?? 0, a = article(e.it.sku(e.o, D.COLORS[e.it.paint ? k : 0].key)); return [{ part: e.it.id, o: e.o, c: k, paint: !!e.it.paint }, [...e.it.opts.map(([o, , l]) => l.find(q => q[0] === e.o[o])[1]), euro(a.price)]]; }
    if (e.kind === 'piece') { const k = ask?.color ?? shop.color, code = k === null ? e.it.code : hue(e.it.code, k); return [{ code }, [`${e.it.size} cm`, euro(priceOf(code))]]; }
    if (e.foot >= 0) return [{ part: FEET[e.foot], o: {}, c: 0 }, [host.extra(e)]];
    const m = matOf(e); if (e.row === 3) return [{ code: `A4${c}0e${c}${m}` }, [host.extra(e)]];
    if (e.nook) return [{ code: `${bare ? `A4${c}0K0` : `B4${c}0C4${c}0`}${cell(e, c, m)}`, yaw: -.86, pitch: .38, zoom: 1.3 }, [T`${e.w} cm`, ...e.mats[0] ? [] : [T('Glas')]]];
    const code = cell(e, c, m); return [{ code }, [...ask ? [T`${e.w} cm`] : [], euro(priceOf(code))]];
  }
  const views = new Map(), here = e => !ask && !now.shop && e.row === now.row && e.t === now.type && e.w === now.w && (e.row !== 2 || bare === now.direct);
  function tile(e) {
    if (e.kind === 'film') return `<button class="hit" data-a="take" data-v="${e.i}"><span class="pic"><img src="${e.pic}" alt="" loading="lazy" decoding="async">${icon(e.secs ? 'play' : 'book')}</span><b>${fold(e.name)}</b><small><span>${esc(e.sub)}</span><span>${e.long}</span></small></button>`;
    const [v, sub] = card(e); views.set(e.i, v);
    return `<button class="hit" data-a="take" data-v="${e.i}"${here(e) ? ' aria-current="true"' : ''}><canvas width="0" height="0" aria-hidden="true"></canvas><b>${fold(e.name)}</b><small>${sub.map(s => `<span>${esc(s)}</span>`).join('')}</small></button>`;
  }
  /** Nach dem Preis, der dasteht. Lackiert kostet manches Modul mehr als in Weiß. */
  const cheap = l => l.map(e => [e.nook || e.row === 3 ? 0 : priceOf(cell(e, hueOf(), matOf(e))), e]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  const grid = l => `<div class="grid">${l.map(tile).join('')}</div>`, field = () => `<button class="pill" data-a="bare">${T(bare ? 'ohne Eckfeld' : 'mit Eckfeld')}${icon('swap')}</button>`;
  /** So viele Kacheln passen nebeneinander */
  const across = () => { const e = $('.hits'), q = getComputedStyle(e), gap = parseFloat(q.getPropertyValue('--gap')); return Math.max(2, Math.floor((e.clientWidth - parseFloat(q.paddingLeft) * 2 + gap) / (parseFloat(q.getPropertyValue('--tile')) + gap))); };
  function group(kind, l) {
    if (kind === 'help') return `<section><h3>${KINDS.help}</h3>${l.slice(0, 3).map(e => `<details${hits[0] === e ? ' open' : ''}><summary>${esc(e.name)}</summary><p>${esc(e.text)}</p></details>`).join('')}</section>`;
    const n = across(), max = n * Math.max(1, Math.round((kind === 'module' && !now.shop ? 9 : 5) / n)), all = more.has(kind) || l.length <= max;
    return `<section><h3>${KINDS[kind]}${kind === 'module' && l.some(e => e.nook) ? field() : ''}</h3>${grid(all ? l : l.slice(0, max))}${all ? '' : `<button class="btn w" data-a="more" data-v="${kind}">${T`Alle ${l.length} zeigen`}</button>`}</section>`;
  }
  /** Ohne Eingabe steht beim Bauen jede Reihe des Karussells da, im Shop das ganze Sortiment */
  function paint() {
    const box = $('.hits'), text = $('#q').value; ask = find(text); if (ask && ask.direct !== null) bare = ask.direct; views.clear();
    hits = ask ? ask.list : index().filter(e => now.shop ? e.kind !== 'help' && e.kind !== 'film' && !(e.row > 1) : e.kind === 'module').map(e => e.kind === 'part' ? { ...e, o: Object.fromEntries(e.it.opts.map(([k, , , v]) => [k, v])), c: null } : e);
    if (!ask && !now.shop) box.innerHTML = ROWS.map((name, r) => `<section data-row="${r}"><h3>${name}${r === 2 ? field() : ''}</h3>${grid(cheap(hits.filter(e => e.row === r)))}</section>`).join('') + `<p>${T('Die Preise gelten für ein Modul allein. Angebaut kostet es weniger, weil es sich eine Leiter mit seinem Nachbarn teilt.')}</p>`;
    else {
      const best = k => hits.findIndex(e => e.kind === k), kinds = (now.shop ? ['piece', 'part', 'module', 'film', 'help'] : ['module', 'piece', 'part', 'film', 'help']).filter(k => best(k) >= 0);
      if (ask && (!now.shop || ['film', 'help'].includes(hits[0]?.kind))) kinds.sort((a, b) => best(a) - best(b));
      box.innerHTML = kinds.map(k => group(k, hits.filter(e => e.kind === k))).join('') || `<p class="none">${T('Dazu gibt es nichts. Probier es mit einem Wort von oben.')}</p>`;
    }
    $('.seek .clear').hidden = !text; $$('.tags button').forEach(b => b.setAttribute('aria-pressed', plain(b.dataset.v) === plain(text.trim())));
    $('.find .sr').textContent = !ask ? '' : hits.length === 1 ? T('1 Treffer') : T`${hits.length} Treffer`;
    // Zuerst entstehen die Bilder in der Mitte des Fensters
    const r = box.getBoundingClientRect(), y = r.y + r.height * .42; shop.fill($$('.hits .hit canvas').map(cv => [cv, views.get(+cv.parentNode.dataset.v)]), W, H, cv => { const q = cv.getBoundingClientRect(); return Math.abs(q.y + q.height / 2 - y) + q.x * .01; });
  }
  const type = v => { $('#q').value = v; more.clear(); paint(); $('.hits').scrollTop = 0; };
  function take(v, b) {
    const e = hits.find(e => e.i === +v), cv = b.firstChild, view = views.get(e.i); if (e.kind === 'film') return host.film(e.open, b); if (e.kind === 'part') return host.part(e.it, e.o, view.c);
    if (e.kind === 'module') return host.take(e, { color: ask?.color ?? null, mat: e.mats && e.row < 3 ? matOf(e) : null, direct: e.nook ? bare : null }, cv);
    host.piece(e.it, view.code, shop.spot(cv));
  }
  function turn() {
    const q = $('#q'), box = $('.hits'), y = box.scrollTop; bare = !bare; if (ask && ask.direct !== null) q.value = T(bare ? 'ohne Eckfeld' : 'mit Eckfeld'); paint(); box.scrollTop = y; $('.hits .pill')?.focus({ preventScroll: true });
  }
  /** Öffnet das Fenster bei der Reihe, die gerade im Karussell steht, oder mit dem Suchwort text */
  function open(text = '') {
    now = host.now(); bare = now.direct; more = new Set();
    dialog(`<div class="seek"><label>${icon('search')}<input id="q" type="text" inputmode="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" placeholder="${T('Modul, Möbel, Frage')}" aria-label="${T('Suchen')}"></label><button class="rd clear" data-a="tag" data-v="" aria-label="${T('Eingabe löschen')}" data-i="x" hidden></button></div>
      <div class="tags" role="group" aria-label="${T('Vorschläge')}">${(now.shop ? WARES : TAGS).map(t => `<button data-a="tag" data-v="${t}" aria-pressed="false">${t}</button>`).join('')}</div><div class="hits"></div><p class="sr" role="status"></p>`,
    { take, bare: turn, more: k => { more.add(k); paint(); }, tag: v => type(plain(v) === plain($('#q').value) ? '' : v) }, 'find', T('Alle Module und Suche'));
    const q = $('#q'), box = $('.hits'); q.value = text; paint(); if (matchMedia('(hover:hover) and (pointer:fine)').matches) q.focus({ preventScroll: true });
    if (!text && !now.shop) box.scrollTop = now.row ? $(`.hits [data-row="${now.row}"]`).offsetTop - box.offsetTop - 4 : 0;
    q.addEventListener('input', () => { more.clear(); paint(); box.scrollTop = 0; }); box.addEventListener('touchmove', () => q.blur(), { passive: true }); // die Tastatur geht weg, sobald jemand rollt
    q.addEventListener('keydown', e => { const b = box.querySelector('.hit, summary'); if (e.key === 'Enter' && !e.isComposing && ask) { e.preventDefault(); b?.click(); } else if (e.key === 'ArrowDown') { e.preventDefault(); b?.focus(); } });
  }
  return { open };
}
