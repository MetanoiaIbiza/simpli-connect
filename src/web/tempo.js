/**
 * Wählt, wie fein das verfolgte Licht rechnet (Stufe 0 bis max, −1 heißt aus), damit das Bild flüssig bleibt.
 * Jeder Schritt nach unten ist eine Probe: Bleibt das Bild so langsam wie vorher, lag es nicht am Licht (das Gerät war kurz beschäftigt, Stromsparmodus),
 * dann kommt die alte Stufe zurück. Nichts gilt für immer: Nach einer Pause wird neu versucht, auch wenn das Licht aus war.
 */
export function tempo({ level = 1, max = 3, slow = 30, quick = slow, off = 36, fast = 19, size = 48 } = {}) {
  let w = [], sum = 0, skip = 0, skipT = 0, was = 0, from = 0, climbed = false, good = 0, cap = max, capAt = 0, capPause = 45e3, rest = 0, pause = 45e3, back = 0, outPause = 45e3, long = false, last = 0;
  const limit = () => level > 1 ? quick : slow; // die feinsten Stufen nur, wenn sie das Bild nicht bremsen
  const clear = () => { w = []; sum = 0; }, settle = (n = 1, ms = 250) => { clear(); skip = Math.max(skip, n); skipT = Math.max(skipT, ms); }, to = l => { settle(); good = 0; return level = l; };
  /** Mittel ohne die Ausreißer an beiden Enden, bei wenigen Bildern der mittlere Wert */
  const mean = () => { const s = w.sort((a, b) => a - b); if (s.length < 8) return s[s.length >> 1]; const c = s.length >> 3, q = s.slice(c, -c); return q.reduce((a, b) => a + b, 0) / q.length; };
  return {
    get level() { return level; },
    /** Zuletzt gemessene Bilddauer in ms */
    get ms() { return last; },
    /** Etwas Neues wird geladen oder übersetzt: die nächsten Bilder nicht mitzählen */
    settle,
    /** d: Dauer des letzten Bildes in ms, now: Uhrzeit in ms, calm: Möbel in Ruhe, keep: nicht verringern, erst ist etwas anderes dran (feinheit.js). Gibt die Stufe zurück */
    feed(d, now, calm = true, keep = false) {
      if (d <= 0) return level; const gap = d > 3000 && !long; long = d > 3000; if (gap) { clear(); return level; } if (skip > 0 || skipT > 0) { skip--; skipT -= d; return level; }
      w.push(d); sum += Math.min(d, 900); if (w.length < size && (w.length < 2 || sum < 1800)) return level; const ms = last = mean(); clear();
      if (climbed) { climbed = false; if (ms > limit() || ms > Math.max(was * 1.22, 14)) { cap = level - 1; capAt = now + capPause; capPause *= 3; was = 0; return to(cap); } was = 0; capPause = 45e3; } // eine Stufe höher war zu viel
      if (was) {
        if (level < 0 ? ms < was * .8 : ms < was * .9) { was = 0; if (level < 0) { back = now + outPause; outPause *= 3; } }          // hat geholfen
        else if (level > 0) return to(0);
        else if (level === 0 && was > off) return to(-1);
        else { was = 0; rest = now + pause; pause *= 3; return to(from); }                                                                 // hat nichts gebracht: zurück
      }
      if (level < 0) return now > back && calm && ms < fast ? to(0) : level;                                                                       // Luft genug: noch einmal versuchen
      if (ms > (level ? limit() : off)) { good = 0; if (now > rest && !keep) { was = ms; from = level; return to(ms > 60 || !level ? Math.min(0, level - 1) : level - 1); } return level; }
      if (now > capAt) cap = max; if (ms < fast && calm && level < cap) { if (++good > 1) { was = ms; climbed = true; return to(level + 1); } } else good = 0;
      return level;
    },
  };
}
