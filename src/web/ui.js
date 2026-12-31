// Kleine Helfer für die Oberfläche: Symbole, Fenster, Hinweise
import { T, LANG, LOCALE } from './i18n.js';
export const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
export const num = (v, digits) => v.toLocaleString(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }), euro = v => LANG === 'de' ? num(v, 2) + ' €' : '€' + num(v, 2);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Lange Wörter trennen nur an ihrer Fuge, „Lift-up“ bleibt zusammen */
export const fold = s => esc(s).replace(/(Doppel|Schubladen|Gasdruck|Wohn|Funktions|Ordnungs|Hänge|Aufbau|Weiterbau)(?=[a-zäöüß]{4})/g, '$1\u00ad').replace(/lift-(?=up)/gi, '$&\u2060');
const I = {
  zoom: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.300 15.300 5.200 5.200M10.500 7.600v5.800M7.600 10.500h5.800"/>',
  undo: '<path d="M8 5 4 9l4 4M4 9h9a6 6 0 0 1 0 11h-2"/>', redo: '<path d="m16 5 4 4-4 4M20 9h-9a6 6 0 0 0 0 11h2"/>',
  fresh: '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400"/><path d="M19.800 3.200v4h-4"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100"/>',
  share: '<circle cx="6" cy="12" r="2.600"/><circle cx="17.500" cy="5.500" r="2.600"/><circle cx="17.500" cy="18.500" r="2.600"/><path d="m8.300 10.700 7-4M8.300 13.300l7 4"/>', save: '<path d="M12 4v10M8 10.500l4 4 4-4M4 16v3.500h16V16"/>', load: '<path d="M12 14.500V4.500M8 8l4-4 4 4M4 16v3.500h16V16"/>',
  cart: '<path d="M3 4h2.500l2.200 11h10.300L20 7.500H6.300"/><circle cx="9" cy="19" r="1.300"/><circle cx="16.500" cy="19" r="1.300"/>', module: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>',
  color: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.200"/>', layers: '<path d="m12 4 9 4.500-9 4.500-9-4.500zM3 13l9 4.500 9-4.500"/>', ruler: '<path d="M3.500 16 16 3.500 20.500 8 8 20.500zM8 11.500l2 2M11 8.500l2 2M14 5.500l2 2"/>',
  explode: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>', room: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="m12 7.500 4 2.300v4.500l-4 2.300-4-2.300V9.800z"/>',
  live: '<path d="M7.500 3.500H5.800A1.800 1.800 0 0 0 4 5.300V7M16.500 3.500h1.700A1.800 1.800 0 0 1 20 5.300V7M7.500 20.500H5.800A1.800 1.800 0 0 1 4 18.700V17M16.500 20.500h1.700a1.800 1.800 0 0 0 1.800-1.800V17"/><path d="m12 6.800 4.700 2.600v5.200L12 17.200l-4.700-2.600V9.400zM7.300 9.400 12 12l4.700-2.600M12 12v5.200"/>',
  cam: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z"/><circle cx="12" cy="13" r="3.400"/>', tune: '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>', turn: '<path d="M19.500 12a7.500 4 0 1 1-4.200-3.600"/><path d="m12.800 5.800 3 2.600-2.600 3"/>',
  vfront: '<path d="M4 9h11v11H4z" fill="currentColor"/><path d="m4 9 5-5h11v11l-5 5M15 9l5-5"/>', vtop: '<path d="m4 9 5-5h11l-5 5z" fill="currentColor"/><path d="M4 9v11h11V9M15 20l5-5V4"/>',
  fit: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
  left: '<path d="m14.500 6-6 6 6 6"/>', right: '<path d="m9.500 6 6 6-6 6"/>', down: '<path d="m6 9.500 6 6 6-6"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', open: '<path d="M4 5h16v7H4zM4 12l3 7h10l3-7"/>', swap: '<path d="M5 9h13l-3.500-3.500M19 15H6l3.500 3.500"/>', wide: '<path d="M4 5v14M20 5v14M7.500 12h9M10 9.500 7.500 12l2.500 2.500M14 9.500l2.500 2.500-2.500 2.500"/>', trash: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>', copy: '<path d="M8 8h12v12H8zM4 16V4h12"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', info: '<circle cx="12" cy="12" r="8"/><path d="M12 11.200v4.800M12 8v.1"/>',
  games: '<path d="M8 7h8a5 5 0 0 1 4.900 4l.9 4.400a2.200 2.200 0 0 1-3.800 1.900L15.800 15H8.200L6 17.300a2.200 2.200 0 0 1-3.800-1.900L3.100 11A5 5 0 0 1 8 7zM8.500 9.500v3M7 11h3M14.800 12.200v.01M16.800 10v.01"/>',
  search: '<circle cx="10.800" cy="10.800" r="6.300"/><path d="m15.500 15.500 4.700 4.700"/>', help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.450 2.450 0 1 1 3.400 2.250c-.7.300-1 .850-1 1.650M12 16.600v.1"/>',
  play: '<path d="M8.500 5.800v12.400l9.800-6.200z" fill="currentColor"/>',
  pause: '<path d="M7.500 6h3v12h-3zM13.500 6h3v12h-3z" fill="currentColor"/>', sound: '<path d="M4.500 9.500v5h3.300l4.200 3.700V5.800L7.800 9.500zM15 9.300a3.800 3.800 0 0 1 0 5.400M17.300 6.800a7.300 7.300 0 0 1 0 10.400"/>', mute: '<path d="M4.500 9.500v5h3.300l4.200 3.700V5.800L7.800 9.500zM15.500 9.800l4.400 4.400M19.900 9.800l-4.400 4.400"/>', less: '<path d="M4 9h5V4M20 9h-5V4M4 15h5v5M20 15h-5v5"/>',
  book: '<path d="M12 6.300C10 4.900 7 4.300 3.500 4.300v13.400c3.500 0 6.500.600 8.500 2 2-1.400 5-2 8.500-2V4.300C17 4.300 14 4.900 12 6.300zM12 6.300v13.400"/>', film: '<path d="M4 5h16v14H4zM8 5v14M16 5v14M4 9.700h4M4 14.300h4M16 9.700h4M16 14.300h4"/>',
  shop: '<path d="M5.500 4.500h13L20.500 9.500h-17zM3.500 9.500a2.830 2.830 0 0 0 5.660 0 2.830 2.830 0 0 0 5.680 0 2.830 2.830 0 0 0 5.660 0M5.500 13v6.500h13V13M10 19.500V15.500h4v4"/>',
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
export function icons(root = document) { root.querySelectorAll('[data-i]').forEach(e => { if (!e.querySelector('svg')) { if (!e.textContent.trim() || e.classList.contains('tb')) e.ariaLabel ||= e.textContent.trim(); e.insertAdjacentHTML('afterbegin', icon(e.dataset.i)); } }); }
/** Über einem offenen Fenster braucht die Meldung die oberste Ebene */
let tt; export function toast(t) { const e = $('#toast'), top = $('dialog[open]') && e.showPopover; e.popover = null; if (top) { e.popover = 'manual'; e.showPopover(); } e.textContent = t; void e.offsetWidth; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(hush, Math.max(2600, t.length * 62)); } // längere Sätze bleiben länger stehen
/** Hinweis sofort ausblenden */
export const hush = () => { clearTimeout(tt); $('#toast').classList.remove('on'); };
/** cls: Klasse für ein Fenster mit eigener Aufteilung. label: sein Name für Vorleseprogramme, sonst zählt die Überschrift. */
export function dialog(html, on = {}, cls = '', label = '') {
  const d = $('#dlg'), i = $('#dlgIn'); i.className = cls; i.innerHTML = `<span class="grab"></span><button class="rd x" data-a="close" aria-label="${T('Schließen')}">${icon('x')}</button>${html}`; icons(i); d.ariaLabel = label || i.querySelector('h2')?.textContent || T('Fenster');
  i.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'close') d.close(); else on[b.dataset.a]?.(b.dataset.v, b); };
  d.onclick = e => { if (e.target === d) d.close(); }; if (!d.open) { fitPage(); d.showModal(); }
  // Handy: Blatt nach unten ziehen schließt
  const g = i.querySelector('.grab'); let y0 = 0, dy = 0; i.style.transform = '';
  g.onpointerdown = e => { g.setPointerCapture(e.pointerId); y0 = e.clientY; dy = 0; i.style.transition = 'none'; };
  g.onpointermove = e => { if (!g.hasPointerCapture(e.pointerId)) return; dy = Math.max(0, e.clientY - y0); i.style.transform = `translateY(${dy}px)`; };
  g.onpointerup = g.onpointercancel = () => { i.style.transition = 'transform .28s cubic-bezier(.2,.9,.3,1)'; if (dy > 90) { i.style.transform = 'translateY(105%)'; setTimeout(() => { d.close(); i.style.transform = ''; }, 200); } else i.style.transform = ''; };
}
/** Zeile, die zu einem Film oder ins Heft führt: kleines Bild, Name, Zusatz, Länge. a, v: Name und Wert für den Knopf im Fenster */
export const clip = (a, v, pic, name, sub, long = '', sign = 'play') => `<button class="clip" data-a="${a}" data-v="${v}"><span class="pic"><img src="${pic}" alt="" decoding="async">${icon(sign)}</span><span class="tx"><b>${name}</b><small>${sub}</small></span>${long ? `<small class="t">${long}</small>` : ''}</button>`;
export const closeDialog = () => $('#dlg').close();
/** Hat jemand die ganze Seite herangezoomt? */
export const zoomed = () => (window.visualViewport?.scale || 1) > 1.01;
/** Im Shop und in Fenstern dürfen zwei Finger die Seite vergrößern. Wer dort fertig ist, sieht sie wieder ganz: Die Grenze maximum-scale holt sie zurück und gilt, bis das zu sehen ist, höchstens zwei Sekunden. Chrome wendet sie erst an, wenn es die Seite neu aufteilt, deshalb der Rand von einem Bildpunkt. */
export function fitPage() { const m = $('meta[name=viewport]'), was = m.content; if (!zoomed() || was.includes('maximum')) return; const t = performance.now(), s = document.documentElement.style, wait = () => { const on = zoomed() && performance.now() - t < 2000; s.marginBottom = on && !s.marginBottom ? '1px' : ''; void document.documentElement.offsetHeight; if (on) requestAnimationFrame(wait); else m.content = was; }; m.content = was + ',maximum-scale=1'; wait(); }
export async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { const f = $('#dlgIn input[readonly]'); if (f) { f.focus(); f.select(); } toast(T('Bitte markieren und kopieren')); } }
const mem = {}; export const store = { get(k) { try { return JSON.parse(localStorage.getItem('simpli.' + k)); } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('simpli.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
