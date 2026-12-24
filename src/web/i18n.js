// Sprache der Seite. Deutsch ist die Vorlage: Der deutsche Satz ist zugleich der Schlüssel zu seiner Übersetzung.
export const LANG = 'de', WORDS = {};
/** T`Noch ${n} Module` oder T('Noch nichts'). Im Schlüssel heißen die Werte ${0}, ${1} … */
export function T(s, ...v) { const key = typeof s === 'string' ? s : s.reduce((a, t, i) => `${a}\${${i - 1}}${t}`); return (WORDS[key] ?? key).replace(/\$\{(\d)\}/g, (_, i) => v[i]); }
