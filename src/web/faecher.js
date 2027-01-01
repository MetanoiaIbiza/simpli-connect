// Farbfächer: das Bild auf dem Knopf „Farben“. Sieben Lackblätter in den Farben des Herstellers, vorn steht die, die gerade gilt.
// So sieht man ohne ein Wort, dass es das Möbel in mehreren Farben gibt. Gilt gerade Glas, steckt ein achtes, durchsichtiges Blatt davor.
import { COLORS } from './design.js';
const N = COLORS.length, H = N >> 1;
/** Platz der Farbe i, wenn c vorn steht: -3 ganz links, 0 vorn, 3 ganz rechts */
export const seat = (i, c) => (i - c + N + H) % N - H;
/** Alle anderen Farben, so wie sie im Fächer von links nach rechts liegen */
export const others = c => COLORS.map((_, k) => k - H).filter(o => o).map(o => (c + o + N) % N);
/** box: das leere Bild auf dem Knopf. shut: Der Fächer bleibt zu, bis ihn die Farbprobe öffnet */
export function createFan(box, shut) {
  const leaf = [...COLORS, null].map(q => { const e = document.createElement('i'); if (q) e.style.background = q.hex; return box.appendChild(e); }), glass = leaf.pop(); let was = '', wide = 0;
  const f = {
    /** c: Farbe vorn, m: Glas davor, 0 ist Metall */
    set(c, m) {
      if (was === (was = `${c} ${m}`)) return; glass.hidden = !m; glass.className = m ? `glas m${m}` : 'glas';
      leaf.forEach((e, i) => { const o = seat(i, c); e.style.setProperty('--o', o); e.style.zIndex = 9 - Math.abs(o) * 2 - (o < 0); e.classList.toggle('vorn', !o && !m); });
    },
    /** Zu: alle Blätter liegen unter dem vorderen. deal: Blatt i klappt heraus */
    fold() { leaf.forEach(e => e.classList.add('zu')); }, deal(i) { leaf[i].classList.remove('zu'); }, open() { leaf.forEach(e => e.classList.remove('zu')); },
    /** Kurz weiter aufklappen: Hier gibt es etwas zu wählen */
    wink() { clearTimeout(wide); box.classList.add('weit'); wide = setTimeout(() => box.classList.remove('weit'), 300); },
  };
  if (shut) f.fold(); return f;
}
