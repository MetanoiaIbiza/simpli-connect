// Sprache der Seite. Deutsch ist die Vorlage: Der deutsche Satz ist zugleich der Schlüssel zu seiner Übersetzung in en.js.
// BOTH setzt tools/build.mjs. Die Seite kann beide Sprachen, die Spiele bleiben deutsch und laden die Übersetzung nicht mit.
import { EN } from './en.js';

/** Zuerst zählt ?lang= im Link, dann die eigene Wahl, dann die Sprachen des Geräts: Steht Deutsch darunter, bleibt es Deutsch, sonst Englisch */
function pick() {
  const ok = l => l === 'de' || l === 'en' ? l : ''; let own = ''; try { own = JSON.parse(localStorage.getItem('simpli.lang')); } catch { /* Speicher gesperrt */ }
  return ok(new URLSearchParams(location.search).get('lang')) || ok(own) || ((navigator.languages || [navigator.language || 'de']).some(l => /^de\b/i.test(l)) ? 'de' : 'en');
}
export const LANG = typeof BOTH === 'undefined' || !BOTH ? 'de' : pick(), LOCALE = LANG === 'de' ? 'de-DE' : 'en-GB';
const WORDS = typeof BOTH === 'undefined' || !BOTH || LANG === 'de' ? {} : EN;

/** T`Noch ${n} Module` oder T('Noch nichts'). Im Schlüssel heißen die Werte ${0}, ${1} … Die Übersetzung darf nach einer Zahl unterscheiden: ${0|module|modules} */
/* @__NO_SIDE_EFFECTS__ */ export function T(s, ...v) {
  const key = typeof s === 'string' ? s : s.reduce((a, t, i) => `${a}\${${i - 1}}${t}`);
  return (WORDS[key] ?? key).replace(/\$\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => one === undefined ? v[i] : String(v[i]) === '1' ? one : many);
}
/** Kann die Seite das in ihrer Sprache sagen? Für Sätze, die von anderswo kommen */
export const known = s => LANG === 'de' || s in WORDS;
/** Ein Name mitten im Satz: Im Englischen steht er klein, im Deutschen bleibt er groß */
export const low = s => LANG === 'de' ? s : s[0].toLowerCase() + s.slice(1);

/** Übersetzt, was fest in index.html steht */
export function localize() {
  document.documentElement.lang = LANG; if (LANG === 'de') return;
  const tidy = s => s.replace(/\s+/g, ' ').trim(), all = new Map(Object.entries(WORDS).map(([k, v]) => [tidy(k), v])), find = s => all.get(tidy(s)), ATTR = ['aria-label', 'title', 'placeholder', 'data-drop'];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = walk.nextNode());) { const t = n.length < 600 && find(n.data); if (t) n.data = t; } // Länger ist nur das Programm selbst
  for (const e of document.querySelectorAll(ATTR.map(a => `[${a}]`).join())) for (const a of ATTR) { const t = e.hasAttribute(a) && find(e.getAttribute(a)); if (t) e.setAttribute(a, t); }
}
