import { lage } from './feinheit.js';

/**
 * Hält das Bild flüssig. Zu langsame Geräte bekommen weniger Bildpunkte, aber nur, solange das wirklich etwas bringt:
 * Im Stromsparmodus oder in einem gedrosselten Fenster ist nicht die Grafik der Engpass, dort bleibt das Bild scharf.
 */
export function sharpness({ low = .8, step = .84, slow = 24, size = 64 } = {}) {
  const w = []; let sum = 0, skip = 0, top = 0, was = 0, from = 0, tries = 0, rest = -1, pause = 45e3, good = 0, ups = 2, soll = -1;
  const clear = () => { w.length = 0; sum = 0; };
  return {
    /** raw: Dauer des letzten Bildes in ms, now: Uhrzeit in ms, ratio: Schärfe jetzt. Gibt die neue Schärfe zurück. */
    feed(raw, now, ratio) {
      lage.top = top = Math.max(top, ratio); if (lage.an) { clear(); was = 0; if (soll === lage.soll) return ratio; soll = lage.soll; return soll ? Math.min(top, soll) : top; } soll = -1; // In der Bauansicht am PC entscheidet die Leiter in feinheit.js
      if (raw > 450) { clear(); return ratio; }
      if (skip > 0) { skip--; return ratio; } sum += raw; if (w.push(raw) < size && (w.length < 12 || sum < 3500)) return ratio;
      const cut = w.length >> 3, s = w.sort((a, b) => a - b).slice(cut, -cut), ms = s.reduce((n, v) => n + v, 0) / s.length; clear();
      const to = v => { skip = 6; good = 0; return v; }, less = () => to(Math.max(low, ratio * Math.max(.6, Math.min(step, Math.sqrt(22 / ms)))));
      if (was) {
        if (ms < was * .88) was = 0;                                                             // hat geholfen
        else if (tries < 2 && ratio > low) { tries++; return less(); }
        else { was = 0; rest = now + pause; pause *= 3; return to(from); }                       // hat nichts gebracht: wieder scharf
      }
      if (ms > slow && ratio > low) { if (now > rest) { was = ms; from = ratio; tries = 1; return less(); } good = 0; }
      else if (ms < 18 && ratio < top && ups > 0) { if (++good > 8) { ups--; return to(Math.min(top, ratio / step)); } }
      else good = 0;
      return ratio;
    },
  };
}
