// Unter dem Konfigurator geht die Seite weiter: zuerst der Shop mit drei Möbelideen, das Prinzip am eigenen Möbel, Filme, Fragen und zuletzt die Spiele, ganz unten der Fuß mit den Rechtstexten.
// Am unteren Rand schaut immer ein Streifen davon heraus. Er ist die Oberkante der Seite selbst: antippen, hochziehen oder weiterrollen öffnet sie.
// #below rollt und lässt in seiner Lücke (#gap) alle Griffe zur Bühne durch, erst #page nimmt sie an.
import { $, esc, euro, icon, icons } from './ui.js'; import { LANG, T } from './i18n.js'; import { pieces } from './shop-data.js'; import { priceOf } from './shop.js'; import { FAQ } from './help.js'; import { CINE_ON, films, reels, BOOK, clock } from './film-data.js'; import * as D from './design.js';
import sprint from '../../site/spiele/bilder/sprint.webp'; import vier from '../../site/spiele/bilder/vier.webp'; import snake from '../../site/spiele/bilder/snake.webp';

/** Liegen die anderen Seiten (Spiele, Rechtstexte) neben dieser hier? PLAY: wo die Spiele liegen, neben der Seite oder, in Vorschau und einzelner Datei, auf der Testadresse */
export const near = GAMES && /^http/.test(location.protocol) && !/claude/.test(location.hostname), PLAY = near ? 'spiele/' : LIVE && `${LIVE}spiele/`;
/** In der einzelnen Datei stecken die Bilder mit drin, sonst liegen sie daneben */
const SHOTS = SINGLE ? { sprint, vier, snake } : { sprint: 'spiele/bilder/sprint.webp', vier: 'spiele/bilder/vier.webp', snake: 'spiele/bilder/snake.webp' };
const games = [['sprint', 'sprint', 3, 'Simpli Sprint', T('Renn durchs endlose Regal.')], ['4d', 'vier', 2, 'Simpli 4D', T('Stapel Module im Raum.')], ['snake', 'snake', 4, 'Simpli Snake', T('Aus der Schlange wird am Ende ein Möbel.')]];
/** Das Prinzip: welche Teile zu welchem Satz gehören, steht in main.js bei peep */
const parts = [[T('Leitern'), T('Sie geben deinem Möbel Halt.')], [T('Stangen'), T('Sie verbinden die Elemente.')], [T('Flächen'), T('Sie geben deiner Idee Farbe.')]];
const ideas = ['SR-SIDEBOARD-MIX-1x3', 'SR-KLARLINIE-80-2x3', 'SR-TREPPE-80-GESTAFFELT'].map(s => pieces.find(p => p.sku === s));
/** Die Fragen, die am häufigsten kommen: Gruppe und Platz in FAQ */
const asks = [[0, 0], [0, 4], [1, 1], [2, 0], [2, 1], [2, 2], [3, 0]].map(([g, i]) => FAQ[g][1][i]);
/** So weit ist das Fenster durchgerollt, wenn der erste, zweite und dritte Satz an der Reihe ist */
export const CUES = [.26, .46, .66, .84];
/** Adressen, die auf einen Abschnitt zeigen */
export const PLACES = /^#(?:ideen|prinzip|filme|fragen|spiele|fuss)$/;

/** Eine Zeile bricht am liebsten zwischen zwei Sätzen um */
const lines = t => t.replace(/([.?!]) /g, '$1|').split('|').map(s => `<span>${s}</span>`).join(' ');

const html = () => `<section id="ideen"><div class="in"><h2>${lines(T('Eine gute Idee. Bereit für dein Zuhause.'))}</h2><button class="cta" data-go="shop">${T`Alle ${pieces.length} Möbel ansehen`}</button></div>
  <div class="reihe">${ideas.map((p, i) => { const { w, h } = D.size(D.decode(p.code)); return `<button data-idea="${i}"><i><canvas width="0" height="0" aria-hidden="true"></canvas></i><span><b>${esc(p.name)}</b><small>${w} × ${h} cm</small><em>${euro(priceOf(p.code))}</em></span></button>`; }).join('')}</div></section>
<section id="prinzip"><div class="blick"><h2>${lines(T('Das Prinzip ist klar. Was daraus wird, entscheidest du.'))}</h2><div class="frei"></div><ul>${parts.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul></div></section>
${CINE_ON ? `<section id="filme"><div class="in"><h2>${T('Filme und Aufbauanleitung')}</h2></div><div class="wand">${[['spot', 'filme/werbefilm.webp', reels.watch.rows[0].name, clock(films.werbefilm.secs)], ['steps', 'filme/aufbau.webp', reels.steps.name, clock(films.aufbau.secs)], ['book', 'heft/deckblatt.webp', BOOK.name, T`${BOOK.pages} Seiten`]].map(([k, pic, name, long]) => `<button data-film="${k}"><img src="${pic}" alt="" loading="lazy" decoding="async"><span>${icon(k === 'book' ? 'book' : 'play')}<b>${name}</b><small>${long}</small></span></button>`).join('')}</div></section>` : ''}
<section id="fragen"><div class="in"><h2>${lines(T('Fragen? Antworten.'))}</h2><div class="liste">${asks.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}<p class="mehr"><button class="weiter" data-go="help">${T('Alle Fragen und die Hilfe')}</button></p></div></div></section>
${PLAY ? `<section id="spiele"><div class="in"><h2>${T('Drei Spiele aus echten Simpli-Modulen')}</h2></div>
  <div class="regal">${games.map(([to, pic, c, name, text]) => `<a class="fach" href="${PLAY}#${to}"${near ? '' : ' target="_blank" rel="noopener"'} style="--c:${D.COLORS[c].hex}"><span class="bild"><img src="${SHOTS[pic]}" alt="" loading="lazy" decoding="async" width="1200" height="675"></span><span class="front"><b>${name}</b><small>${text}</small><i>${icon('play')}${T('Spielen')}</i></span></a>`).join('')}</div></section>` : ''}`;

/** host: blocked() verbietet das Öffnen, whole() ob das ganze Möbel zu sehen ist, idle() ob auf der Bühne gerade nichts los ist, turn(auf, fort) nach dem Umschalten (fort: nicht zurück zum Entwurf, sondern weiter in den Shop oder zu einer Idee), wake() zeichnet die Bühne einmal, peep(k, Fläche) das Fenster zur Bühne, dazu fill, pick, film, shop, help, legal, speak */
export function createPage({ calm, host }) {
  const box = $('#below'), gap = $('#gap'), page = $('#page'), tab = $('#tab'), grip = $('#tab button'), main = $('#more'), cls = document.body.classList;
  let p = 0, busy = false, view = null, inside = false, due = 0, drag = null, told = false;
  const reach = () => gap.offsetHeight, top = e => page.offsetTop + e.offsetTop, on = () => p > .5;

  /** Der Inhalt entsteht erst, wenn ihn jemand braucht */
  function furnish() {
    if (view) return; main.insertAdjacentHTML('afterbegin', html()); icons(main); const l = $('#prinzip'); view = { el: l, pane: l.querySelector('.blick'), free: l.querySelector('.frei'), says: [...l.querySelectorAll('li')] };
    for (const a of tab.querySelectorAll('nav a')) a.hidden = !$(a.getAttribute('href'));
  }
  /** Die drei Ideen stehen im selben Maßstab nebeneinander, gezeichnet von der Bühne, eine nach der anderen. Solange die Seite zu ist, wartet das, bis dort nichts los ist. So stehen sie meist schon da, wenn sie aufgeht. Nach einem Wechsel von Tag und Nacht oder der Größe entstehen sie neu. */
  function paint() {
    clearTimeout(due); due = 0; if (!view) return; if (!p && !host.idle()) return later(400); const k = Math.min(devicePixelRatio || 1, 2);
    for (const b of main.querySelectorAll('[data-idea]')) { const cv = b.querySelector('canvas'), w = Math.round(cv.clientWidth * k), h = Math.round(cv.clientHeight * k), is = `${cls.contains('day')} ${w} ${h}`; if (w < 40 || cv.dataset.is === is) continue; cv.dataset.is = is; host.fill([[cv, { code: ideas[b.dataset.idea].code, open: 0 }]], w, h); return later(140); }
  }
  const later = ms => { due ||= setTimeout(paint, ms); };
  /** Zustand aus der Rollstrecke. p: 0 zu, 1 ganz auf. */
  function update() {
    if (busy) return; const h = reach(), was = p, y = box.scrollTop; p = h > 0 ? Math.min(1, y / h) : 0; if (p > 0) { furnish(); if (!was) paint(); } cls.toggle('down', p > .02); cls.toggle('under', p > .995); if (!p && was > 0) roll.tail = true; if (told !== on()) turn(); if (view) look(y);
  }
  function turn(gone) { told = on(); main.inert = !told; tab.classList.toggle('on', told); grip.setAttribute('aria-expanded', told); host.turn(told, gone); }
  /** Das Fenster zur Bühne: Kurz bevor es zu sehen ist, stellt sich die Bühne darauf ein, danach ist dort alles wie vorher */
  function look(y) {
    const H = box.clientHeight, a = top(view.el), b = a + view.el.offsetHeight, see = p > .995 && a - y < H + (y > reach() + 2 ? 90 : -1) && b - y > -90; if (see !== inside) { inside = see; if (!see) host.peep(null); } if (!see) return;
    const k = b - a > H + 40 ? Math.max(0, Math.min(1, (y - a) / (b - a - H))) : .5, f = view.free, still = b - a <= H + 40; host.peep(k, still, { x: f.offsetLeft, y: f.offsetTop, w: f.offsetWidth, h: f.offsetHeight }); view.says.forEach((e, i) => e.classList.toggle('now', still || k >= CUES[i] && k < CUES[i + 1]));
  }
  /** Auf und zu als eine Bewegung, von jeder Stelle aus: Das ganze Rollfeld fährt, so wie es gerade steht. Was oben schon hinausgerollt war, bleibt abgeschnitten, und das Einrasten merkt davon nichts. */
  async function slide(up, to) {
    const y = up ? to : box.scrollTop; busy = roll.tail = true; if (up) { box.scrollTop = y; cls.add('down'); p = 1; paint(); } else { p = 0; if (inside) host.peep(null, false, null, true); inside = false; cls.remove('under'); host.wake(); } turn(); if (up && !box.contains(document.activeElement)) box.focus({ preventScroll: true });
    if (!calm) { page.style.pointerEvents = 'none'; const l = [{ transform: `translateY(${reach()}px)` }, { transform: 'none' }], m = box.animate(up ? l : l.reverse(), { duration: up ? 620 : 520, easing: up ? 'cubic-bezier(.2,.9,.25,1)' : 'cubic-bezier(.4,0,.15,1)', fill: 'both' }); await m.finished.catch(() => {}); if (!up) box.scrollTop = 0; m.cancel(); page.style.pointerEvents = ''; } else if (!up) box.scrollTop = 0;
    busy = false; p = -1; update(); if (!up && box.contains(document.activeElement)) grip.focus({ preventScroll: true });
  }
  /** id: Abschnitt, bei dem es losgeht, sonst oben */
  function open(id) { if (busy || on() || host.blocked()) return; furnish(); const e = id && $(id); slide(true, e ? Math.min(box.scrollHeight - box.clientHeight, top(e) - (e.id === 'fuss' ? 0 : tab.offsetHeight - 1)) : reach()); }
  function close() { if (!busy && on()) slide(false); }
  const go = id => on() ? $(id) && box.scrollTo({ top: Math.min(box.scrollHeight - box.clientHeight, id === '#page' ? reach() : top($(id)) - tab.offsetHeight + 1), behavior: calm ? 'auto' : 'smooth' }) : open(id);
  /** Etwas aus der Seite fliegt auf die Bühne: Das Blatt blendet aus, statt zu fahren */
  function leave() { host.peep(null); inside = false; cls.remove('under', 'down'); cls.add('off'); busy = true; p = 0; turn(true); setTimeout(() => { box.scrollTop = 0; busy = false; update(); requestAnimationFrame(() => cls.remove('off')); }, calm ? 0 : 460); }

  /** Tasten auf der offenen Seite: blättern, an den Anfang, ans Ende. Gerollt wird von hier aus, weil Chrome bei „Ende“ über das Blatt hinaus zielt und dann an dessen Anfang einrastet. Wer oben noch weiter nach oben will, kommt zurück zum Konfigurator. */
  const jump = { to: 0, at: -1e9 };
  function key(e) {
    const k = e.key; if (k === 'Escape') return close(); if (busy || e.ctrlKey || e.metaKey || e.altKey || k === ' ' && e.target.closest?.('button,summary')) return;
    const H = box.clientHeight - tab.offsetHeight - 40, a = reach(), z = box.scrollHeight - box.clientHeight, y = e.timeStamp - jump.at < 400 ? jump.to : box.scrollTop, way = { PageDown: H, PageUp: -H, ' ': e.shiftKey ? -H : H, End: z, Home: -z, ArrowUp: y > a + 1 ? 0 : -1 }[k]; if (!way) return;
    e.preventDefault(); if (way < 0 && y <= a + 1) return e.repeat ? 0 : close(); jump.at = e.timeStamp; box.scrollTo({ top: jump.to = Math.max(a, Math.min(z, y + way)), behavior: calm ? 'auto' : 'smooth' });
  }

  /** Mausrad und Touchpad: Ein Schwung endet, wenn das Rad kurz ruht oder neu angeschoben wird. Gemessen wird an der Uhr des Ereignisses, ein stockendes Bild macht aus einem Schwung also nicht zwei. Neu angeschoben heißt mehr Weg und mehr Tempo: Fasst der Browser mehrere Schritte zusammen, wächst nur der Weg. Der Rest eines Schwungs, der die Seite auf- oder zugemacht hat, bewegt danach nichts mehr. */
  const roll = { at: -1e9, d: 0, v: 0, sum: 0, mine: false, tail: false, feed(e) { const t = e.timeStamp, dt = t - this.at, d = e.deltaY * [1, 34, innerHeight][e.deltaMode], v = Math.abs(d) / Math.max(4, Math.min(200, dt)), push = Math.abs(d) > Math.abs(this.d) * 1.6 + 6 && v > this.v * 1.6; if (this.tail && !busy && (dt > 140 || push)) this.tail = false; this.at = t; this.d = d; this.v = v; return { d, fresh: dt > 240 }; } };
  /** Über der Bühne: Nach oben geht es wie immer näher heran. Nach unten erst zurück, bis das ganze Möbel zu sehen ist, und wer dann neu ansetzt, kommt auf die Seite. true: Das Rad gehört der Seite. bare: Auf einer Leiste gibt es nichts zu vergrößern. */
  function wheel(e, bare = false) {
    const { d, fresh } = roll.feed(e); if (busy || roll.tail) return true; if (fresh || !roll.sum) { roll.mine = d > 0 && Math.abs(e.deltaX) < d && (bare || host.whole()) && !host.blocked(); roll.sum = 0; } if (!roll.mine) { roll.sum ||= 1e-9; return bare; } roll.sum += d; if (roll.sum > 26) open(); return true;
  }
  box.addEventListener('wheel', e => { if (e.ctrlKey) return; const { d, fresh } = roll.feed(e); if (busy || roll.tail) return e.preventDefault(); if (!on()) { e.preventDefault(); if (d > 0) open(); } else if (box.scrollTop <= reach() + 1 && d < 0) { e.preventDefault(); if (fresh) close(); } }, { passive: false }); // oben angekommen hält das Blatt an, erst ein neuer Schwung schließt es
  // Finger: hochziehen geht auch auf den Leisten über dem Streifen, dort folgt das Blatt dem Finger
  const snap = v => { box.style.scrollSnapType = v ? '' : 'none'; }, still = () => { drag = null; };
  addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || !e.isPrimary || busy || p > 0 || !e.target.closest?.('#rail,#price,#nav') || host.blocked()) return still(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e.clientY, at: e.timeStamp, v: 0, go: false }; }, { passive: true });
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const dy = drag.y - e.clientY; if (!drag.go) { if (Math.abs(e.clientX - drag.x) > 14 && Math.abs(e.clientX - drag.x) > dy) return still(); if (dy < 12) return; drag.go = true; drag.y = e.clientY; furnish(); snap(false); }
    const dt = Math.max(4, e.timeStamp - drag.at); drag.v = .6 * drag.v + .4 * (drag.last - e.clientY) / dt; drag.last = e.clientY; drag.at = e.timeStamp; box.scrollTop = Math.max(0, Math.min(reach(), drag.y - e.clientY));
  }, { passive: true });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; still(); if (!d.go) return; if (e.timeStamp - d.at > 90) d.v = 0; const up = n === 'pointerup' && (d.v > .3 || p > .42 && d.v > -.3), to = up ? reach() : 0, t0 = performance.now();
    box.scrollTo({ top: to, behavior: calm ? 'auto' : 'smooth' }); const wait = () => { if (Math.abs(box.scrollTop - to) < 2 || performance.now() - t0 > 900) return snap(true); requestAnimationFrame(wait); }; wait();
  });

  box.addEventListener('scroll', update, { passive: true }); new ResizeObserver(() => { update(); later(60); }).observe(box);
  grip.addEventListener('click', () => on() ? close() : open()); const end = $('#fuss > p'); end.innerHTML = lines(end.textContent); $('#jahr').textContent = new Date().getFullYear(); for (const b of page.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === LANG);
  if (!CINE_ON) tab.querySelector('.u').textContent = T('Shop, Fragen, Impressum'); for (const a of page.querySelectorAll('#fuss a[href^="#"]')) a.hidden = !(a.getAttribute('href') === '#spiele' ? PLAY : CINE_ON);
  (window.requestIdleCallback || (f => setTimeout(f, 3e3)))(() => { furnish(); later(0); }, { timeout: 9e3 });
  // Die Rechtstexte gehen als Fenster auf, auch aus dem Shop. Mit gedrückter Taste öffnet sich die eigene Seite des Textes.
  addEventListener('click', e => { const b = e.target.closest?.('a[data-law]'); if (!b || near && (e.ctrlKey || e.metaKey || e.shiftKey)) return; e.preventDefault(); host.legal(b.dataset.law); });
  page.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), b = e.target.closest('[data-idea],[data-film],[data-go],[data-lang]'); if (a) { e.preventDefault(); return go(a.getAttribute('href')); } if (!b) return; const q = b.dataset;
    if (q.idea) return host.pick(ideas[q.idea], b.querySelector('canvas'), leave); if (q.film) return host.film({ spot: { reel: 'watch', i: 0 }, steps: { reel: 'steps', i: 0 }, book: { page: 1 } }[q.film], b); if (q.lang) return host.speak(q.lang);
    ({ shop: () => { leave(); host.shop(); }, help: host.help, top: () => go('#page'), plan: close })[q.go]?.();
  });
  return {
    open, close, go, leave, wheel, key, /** Tag und Nacht haben gewechselt: Die Bilder der Ideen ziehen nach */ paint: () => later(60), get on() { return on() || !!busy; }, /** offen oder auf dem Weg dorthin */ get up() { return told; }, get p() { return p; }, get busy() { return !!busy; },
    /** Die Seite deckt die Bühne ganz zu, dann muss niemand zeichnen */
    get covers() { return !busy && p > .995 && !inside; },
  };
}
