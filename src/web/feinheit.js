/**
 * Wählt, wie fein Möbel, Boden und Hintergrund der Bauansicht gezeichnet werden (Anteil der Bildpunkte je Richtung), damit 60 Bilder in der Sekunde zusammenkommen.
 * Die fehlenden Bildpunkte kommen aus den letzten Bildern dazu, siehe aaP in scene.js. Karussell, Schrift und Ausgabe bleiben immer voll aufgelöst.
 * Nach unten geht es auf Probe: Wird das Bild auch auf der gröbsten Stufe nicht schneller, lag es nicht an der Grafikkarte, dann gilt wieder die alte Feinheit. Eine Stufe allein sagt noch nichts:
 * Der Bildschirm wartet auf den nächsten Takt, 31 ms und 19 ms Rechenzeit sehen an 60 Hz beide nach 33 ms aus.
 */
/** Steht hier, damit sich die Schärfe der ganzen Leinwand (sharp.js) danach richtet. an: Die Bauansicht läuft mit verfolgtem Licht, offen: Hier ist noch etwas zu holen, die Leinwand wartet */
export const lage = { an: false, offen: false };
export function feinheit({ steps = [1, .77, .62], slow = 18.3, fast = 17.5, size = 48, pause = 6e4 } = {}) {
  let i = 0, from = 0, w = [], sum = 0, skip = 0, was = 0, up = false, next = 0, again = pause, hold = 0, held = pause, good = 0;
  const clear = () => { w = []; sum = 0; }, settle = (ms = 250) => { clear(); skip = Math.max(skip, ms); }, to = j => { i = j; good = 0; settle(); return steps[i]; };
  const mean = () => { const s = w.sort((a, b) => a - b), c = s.length >> 3, q = s.length < 8 ? [s[s.length >> 1]] : s.slice(c, -c); return q.reduce((a, b) => a + b, 0) / q.length; };
  return {
    get k() { return steps[i]; },
    /** Gröber geht es nicht, oder es hilft nicht: Jetzt darf das Licht sparen */
    get end() { return i === steps.length - 1 || hold > 0; },
    settle,
    /** d: Dauer des letzten Bildes in ms, now: Uhrzeit in ms, calm: Möbel in Ruhe. Gibt den Anteil zurück */
    feed(d, now, calm = true) {
      if (d <= 0) return steps[i]; if (d > 3000) { clear(); return steps[i]; } if (skip > 0) { skip -= d; return steps[i]; }
      if (hold && now > hold) hold = 0; w.push(d); sum += Math.min(d, 900); if (w.length < size && (w.length < 8 || sum < 1200)) return steps[i]; const ms = mean(); clear();
      if (up) { up = false; if (ms > slow) { next = now + again; again *= 3; return to(i + 1); } again = pause; return steps[i]; }       // feiner war zu viel
      if (was) { const help = ms < was * .94; if (!help && ms > slow && i < steps.length - 1) return to(i + 1); was = 0; if (!help) { hold = now + held; held *= 3; return to(from); } } // gröber hat nichts gebracht
      if (ms > slow) { good = 0; if (!hold && i < steps.length - 1) { was = ms; from = i; next = now + again; return to(i + 1); } return steps[i]; }
      if (ms < fast && calm && i && now > next) { if (++good > 1) { up = true; return to(i - 1); } } else good = 0;
      return steps[i];
    },
  };
}
