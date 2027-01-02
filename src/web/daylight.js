// Tag oder Nacht: Beim Öffnen richtet sich die Seite nach der Uhr auf dem Gerät. Wer selbst umschaltet, behält seine Wahl, bis er sie wieder zurücknimmt.
export const RISE = 7, SET = 19;
/** Ist es auf der Uhr des Geräts gerade Tag? */
export const sunny = (now = new Date()) => { const h = now.getHours(); return h >= RISE && h < SET; };
/** own: gemerkte Wahl (true Tag, false Nacht), alles andere heißt: der Uhr folgen */
export const lit = (own, now) => typeof own === 'boolean' ? own : sunny(now);
/** Was sich die Seite merkt: nur eine Wahl gegen die Uhr. Wer auf die Uhrzeit zurückschaltet, folgt ihr wieder. */
export const wish = (day, now) => day === sunny(now) ? null : day;
