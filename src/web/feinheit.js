/**
 * Spart in der Bauansicht am PC so viel, dass 60 Bilder in der Sekunde zusammenkommen, und nicht mehr. Eine Leiter, von oben nach unten: Was man am wenigsten sieht, geht zuerst.
 * k: Anteil der Bildpunkte je Richtung für Möbel, Boden und Hintergrund. Die fehlenden kommen aus den letzten Bildern dazu, siehe aaP in scene.js. Karussell, Schrift und Ausgabe bleiben voll aufgelöst.
 * c: höchstens so viele Bildpunkte je CSS-Punkt für die ganze Leinwand (sharp.js führt das aus), l: höchste Stufe des verfolgten Lichts (strahlen.js).
 * Der Bildschirm wartet auf den nächsten Takt: 31 ms und 19 ms Rechenzeit sehen an 60 Hz beide nach 33 ms aus. Darum wird erst ganz unten geurteilt. Reicht es auch dort nicht,
 * gilt die feinste Sprosse, die genauso schnell war. Liegt es gar nicht an der Grafikkarte, ist das wieder die oberste.
 * Nach dem Öffnen wird mit weniger Bildern geurteilt (brisk), solange die Leinwand noch voll ist: Sonst ruckeln die ersten Sekunden. Was dabei zu viel gespart wurde, kommt nach 4 Sekunden zurück.
 * Eine größere Leinwand kostet auf der Radeon beim Wechsel einen Hänger von 0,1 bis 0,3 s, eine kleinere 0,05 s. Darum gibt es dort wenige Sprossen, und größer wird seltener probiert.
 */
const STEPS = [[1, 9, 9], [.77, 9, 9], [.62, 9, 9], [.62, 1.25, 9], [.62, 1.25, 0], [.62, 1, 0], [.5, 1, 0]];
/** Steht hier, damit sich die Leinwand (sharp.js) danach richtet. an: Die Bauansicht läuft mit verfolgtem Licht, soll: höchstens so viele Bildpunkte je CSS-Punkt (0: so viele wie möglich), top: so viele sind möglich */
export const lage = { an: false, soll: 0, top: 9 };
export function feinheit({ slow = 18.3, fast = 17.5, size = 48, brisk = 20, pause = 15e3 } = {}) {
  const last = STEPS.length - 1, rec = new Map(); let i = 0, w = [], sum = 0, skip = 0, up = false, next = 0, again = pause, hold = 0, held = 45e3, good = 0, start = true;
  /** Leinwand der Sprosse. Ganz unten nie unter 1, auf Bildschirmen mit wenig Punkten ein Fünftel weniger */
  const wide = j => STEPS[j][1] > 8 ? 0 : STEPS[j][1] === 1 ? Math.min(1, .8 * lage.top) : STEPS[j][1], same = (a, b) => STEPS[a][0] === STEPS[b][0] && STEPS[a][2] === STEPS[b][2] && Math.min(wide(a) || 9, lage.top) === Math.min(wide(b) || 9, lage.top);
  /** n Sprossen weiter, d: Richtung. Sprossen, die auf diesem Bildschirm nichts ändern, zählen nicht */
  const walk = (d, n = 1) => { let j = i; while (n-- > 0 && j + d >= 0 && j + d <= last) { const a = j; do j += d; while (same(a, j) && j + d >= 0 && j + d <= last); } return j; };
  const clear = () => { w = []; sum = 0; }, settle = (ms = 250) => { clear(); skip = Math.max(skip, ms); }, to = j => { i = j; good = 0; settle(); };
  const mean = () => { const s = w.sort((a, b) => a - b), c = s.length >> 3, q = s.length < 8 ? [s[s.length >> 1]] : s.slice(c, -c); return q.reduce((a, b) => a + b, 0) / q.length; };
  return {
    get i() { return i; }, get k() { return STEPS[i][0]; }, get soll() { return wide(i); }, get light() { return STEPS[i][2]; },
    /** Hier ist nichts mehr zu holen: Jetzt darf das Licht aufgeben */
    get end() { return i === last || hold > 0; },
    settle,
    /** d: Dauer des letzten Bildes in ms, now: Uhrzeit in ms, calm: Möbel in Ruhe. Gibt die Sprosse zurück, 0 ist oben */
    feed(d, now, calm = true) {
      if (d <= 0) return i; if (d > 3000) { clear(); return i; } if (skip > 0) { skip -= d; return i; } if (hold && now > hold) { hold = 0; rec.clear(); }
      w.push(d); sum += Math.min(d, 900); if (w.length < (start && STEPS[i][1] > 8 ? brisk : size) && (w.length < 3 || sum < 1200)) return i; const ms = mean(); clear();
      if (up) { up = false; if (ms > slow) { const a = wide(i); to(walk(1)); next = now + again * (a === wide(i) ? 1 : 2); again *= 3; } else again = pause; return i; }                       // feiner war zu viel
      if (ms <= slow) { if (start) { start = false; next = Math.min(next, now + 4e3); } rec.clear(); if (ms < fast && calm && i && now > next) { if (++good > 1) { up = true; to(walk(-1)); } } else good = 0; return i; }
      good = 0; if (hold) return i; rec.set(i, ms); next = now + again;
      if (i < last) to(walk(1, ms > 100 ? 9 : ms > 36 ? 2 : 1)); else { start = false; hold = now + held; held *= 3; to([...rec].sort((a, b) => a[0] - b[0]).find(q => q[1] <= ms * 1.06)[0]); } // ganz unten und immer noch zu langsam
      return i;
    },
  };
}
/**
 * Lässt die Leiter und die Stufen des Lichts (tempo.js) nacheinander arbeiten, nie gleichzeitig: erst die feinsten Stufen des Lichts aufgeben, dann die Leiter hinunter, und erst an ihrem Ende darf das Licht ganz aus.
 * Solange gespart wird, wird das Licht nicht feiner. own: Bauansicht am PC, sonst entscheidet allein das Tempo. Gibt die Stufe zurück, −1 heißt aus
 */
export function regler(speed, grain) {
  let level = speed.level;
  return (d, now, calm, own) => {
    const mine = own && level >= 0 && level < 2; lage.an = own && level >= 0;
    if (mine) { const n = grain.i; if (grain.feed(d, now, calm) !== n) speed.settle(); lage.soll = grain.soll; if (grain.i && !grain.end) return level = Math.min(speed.level, grain.light); }
    const l = speed.feed(d, now, calm && (!mine || !grain.i), mine && !grain.end); return level = own ? Math.min(l, grain.light) : l;
  };
}
