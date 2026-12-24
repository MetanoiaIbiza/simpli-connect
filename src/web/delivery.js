// Versand und Lieferzeit nach den Regeln des bisherigen Warenkorbs. Alle Beträge sind brutto.
import { T } from './i18n.js';
const cents = n => Math.round((n + Number.EPSILON) * 100) / 100;
/** Ab diesem Warenwert kostet der Versand nichts, darunter pauschal */
export const FREE = 500, SHIP = 49;
/** Warenwert, Versand, was bis zum kostenlosen Versand fehlt, und der Endbetrag */
export const delivery = sum => { const goods = cents(sum), ship = goods >= FREE ? 0 : SHIP; return { goods, ship, gap: ship ? cents(FREE - goods) : 0, all: cents(goods + ship) }; };
/** Ob ein Teil auf Lager ist, weiß nur das Warenlager. Die Seite nennt deshalb beide Fristen und behauptet keinen Bestand. */
export const TIMES = { short: T('5 Tage bis 12 Wochen'), long: T('Vorrätige Teile: bis zu 5 Tage. Nicht vorrätige Teile: Nachlieferung innerhalb von 12 Wochen. Den Bestand prüfen wir vor der Zahlung.') };
/** Hinweis am Preis in zwei Hälften, damit er auf dem Handy sauber umbricht */
export const beside = sum => [T('inkl. MwSt.,'), delivery(sum).ship ? T('zzgl. Versand') : T('Versand gratis')];
