// Texte der Hilfe: Handgriffe, Fragen und die Schritte der Anleitung. Die Fragen findet auch die Suche.
import { T } from './i18n.js'; import { TIMES, SHIP, FREE } from './delivery.js'; import { CINE_ON } from './film-data.js';

/** [Überschrift, [[Frage, Antwort, andere Wörter]]] */
export const FAQ = [
  [T('Planen'), [
    [T('Wie groß kann mein Möbel werden?'), T('Bis zu 24 Spalten breit und 10 Module hoch. Mit Ecken hat jede Reihe bis zu 12 Spalten.'), 'Größe maximal Höhe Breite wie viele size maximum height width many'],
    [T('Wo passt der Aufsatz mit 20 cm?'), T('Auf Spalten, die 40 oder 80 cm hoch sind. Links und rechts daneben darf nichts höher sein.'), '+20 60 100 Leiter halb Extras ladder half'],
    [T('Gehen auch Ecken?'), T('Ja, nach innen und nach außen, auch mehrere hintereinander. Unter „Ecke“ wählst du, ob mit oder ohne Eckfeld. Ohne Eckfeld steht der Endpreis erst im Angebot.'), 'Eckmöbel über Eck U-Form L-Form Winkel direkt corner shape angle'],
    [T('Wie nehme ich meinen Entwurf mit?'), T('„Teilen“ gibt dir einen Link, „Speichern“ eine Datei. Beides öffnet genau dieses Möbel.'), 'sichern laden verschicken Code exportieren save load send export'],
    [T('Kann ich später umbauen?'), T('Ja. Fächer und Flächen lassen sich neu anordnen. Welche Teile dazukommen, hängt vom alten und vom neuen Aufbau ab.'), 'erweitern ändern vergrößern anbauen extend change enlarge add'],
  ]],
  [T('Maße und Material'), [
    [T('Wie groß ist ein Modul?'), T('Ein 80er ist im Raster 75 cm breit, ein 40er 38 cm. Beide sind 38 cm hoch und 38 cm tief.'), 'Maße Tiefe Breite Höhe Raster Abmessungen dimensions depth width height size'],
    [T('Welche Oberflächen gibt es?'), T('Metall in sieben Farben. Offene Fächer gibt es auch mit Glas: satiniert, klar oder schwarz.'), 'Farben Material Lack Glas colors paint'],
    [T('Welche Füße gibt es?'), T('Zwei schwarze Füße gehören zu jeder Leiter. Chromfüße und Rollen findest du unter „Extras“. Mit Ecke gibt es nur die schwarzen.'), 'Stellfüße Räder Chrom wheels casters'],
    [T('Wo darf mein Möbel stehen?'), T('In trockenen Innenräumen. Für draußen und dauerhaft feuchte Räume ist es nicht gedacht.'), 'Bad Küche Garten Terrasse Balkon Rost außen bathroom kitchen garden terrace balcony rust outside'],
  ]],
  [T('Lieferung'), [
    [T('Wohin liefert ihr?'), T('Nur innerhalb Deutschlands.'), 'Österreich Schweiz Ausland Land Versand Austria Switzerland abroad country shipping'],
    [T('Was kostet der Versand?'), T`${SHIP} €. Ab ${FREE} € Warenwert ist er gratis. Alle Preise enthalten 19 % MwSt.`, 'Versandkosten Porto Lieferung Steuer costs postage delivery tax'],
    [T('Wie lange dauert die Lieferung?'), TIMES.long, 'Lieferzeit wann Dauer Bestand vorrätig time duration stock'],
    [T('Ist mein Entwurf schon eine Bestellung?'), T('Nein. Planen, speichern und teilen bestellt nichts und kostet nichts.'), 'kaufen bezahlen Angebot buy pay quote'],
  ]],
  [T('Aufbau'), [
    [T('Wie wird das Möbel aufgebaut?'), CINE_ON ? T('Du verschraubst Leitern und Stangen und setzt dann Böden und Wände ein. Türen, Klappen und Schubladen kommen zum Schluss. „Zerlegen“ zeigt dir alle Teile, „Aufbau“ daneben die Filme dazu.') : T('Du verschraubst Leitern und Stangen und setzt dann Böden und Wände ein. Türen, Klappen und Schubladen kommen zum Schluss. „Zerlegen“ zeigt dir alle Teile.'), 'Montage Anleitung zusammenbauen Schrauben assembly instructions build screws'],
    [T('Welches Werkzeug brauche ich?'), T('Unter anderem einen Inbusschlüssel und einen Kreuzschlitz-Schraubendreher.'), 'Montage Schraubenzieher Akkuschrauber assembly drill'],
  ]],
];

/** Handgriffe: [Zeichen, was, wie]. touch: am Handy oder Tablet */
export const moves = touch => touch ? [
  ['turn', T('Drehen'), T('mit einem Finger ziehen')], ['fit', T('Näher ran und verschieben'), T('mit zwei Fingern')], ['module', T('Modul ansetzen'), T('ans Möbel ziehen oder einen Punkt antippen')], ['swap', T('Modul ändern'), T('Modul am Möbel antippen')],
] : [
  ['turn', T('Drehen'), T('mit der Maus ziehen')], ['fit', T('Näher ran'), T('mit dem Mausrad, verschieben mit der rechten Taste')], ['module', T('Modul ansetzen'), T('ans Möbel ziehen oder einen Punkt anklicken')], ['swap', T('Modul ändern'), T('Modul am Möbel anklicken')],
];
/** Schritte der Anleitung auf der Bühne. more: der Satz, sobald ein Modul ausgewählt ist */
export const steps = touch => ({
  pick: { name: T('Modul wählen'), text: T('Blättere durch die Reihe und wechsle zwischen 80 und 40 cm, Ecken und Extras. Die Lupe zeigt alles auf einmal.') },
  dock: { name: T('Modul ansetzen'), text: touch ? T('Tipp auf den leuchtenden Punkt. Das Modul fliegt genau an diese Stelle.') : T('Klick auf den leuchtenden Punkt. Das Modul fliegt genau an diese Stelle.') },
  edit: { name: T('Modul ändern'), text: touch ? T('Tipp ein Modul an deinem Möbel an.') : T('Klick ein Modul an deinem Möbel an.'), more: T('Hier öffnest, tauschst oder entfernst du es. Auch die Breite lässt sich ändern.') },
  color: { name: T('Material wählen'), text: T('„Material“ öffnet einen Ring aus allen Farben und Gläsern. Was vorn steht, gilt für das ganze Möbel oder das gewählte Modul.') },
  view: { name: T('Genau ansehen'), text: T('Hier stehen die Maße, alle Einzelteile und dein Möbel im Raum, auf Wunsch in deinem eigenen Zimmer.') },
  cart: { name: T('Preis und Warenkorb'), text: T('Der Preis rechnet bei jedem Handgriff mit. Im Warenkorb findest du die Stückliste.') },
});
/** Tasten am Computer */
export const KEYS = [['← →', T('Modul wechseln')], ['/', T('Suchen')], ['V, O', T('Von vorn, von oben')], ['+ − 0', T('Näher, weiter, alles zeigen')], [T('Entf'), T('Modul entfernen')], [T('Strg Z'), T('Zurück')], ['M', T('Ton an oder aus')], [T('Bild ↓'), T('Seite darunter öffnen')], ['?', T('Hilfe')]];
