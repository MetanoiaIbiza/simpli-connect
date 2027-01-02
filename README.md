# simpli-connect
simpli connect konfigurator

3D-Website für Desktop und Smartphone in einer einzigen Datei: `site/index.html`. Sie läuft auf jedem Webserver und auch offline per Doppelklick. Liegt daneben `site/intro/` mit den Logo-Filmen, beginnt der erste Besuch mit dem Film. In `site/zimmer/` liegen Oberflächen, Möbel und Ausblicke der sechs Zimmer; jedes Zimmer lädt seine 1,5 bis 2,8 MB erst, wenn es gebraucht wird. In `site/filme/`, `site/heft/` und `site/farben/` liegen Aufbaufilme, Werbefilm, Aufbauanleitung und Farbbilder, auch sie laden erst beim Ansehen. Ohne diesen Ordner und beim Öffnen per Doppelklick zeichnet die Seite einfachere Zimmer und einen glatten Studioboden.

## Bedienung
- Einstieg: Der Logo-Film geht ohne Schnitt in die Szene über, die Kamera fährt mit Dolly-Zoom aus einer Stadt aus Drahtregalen zurück, Bedienung und Module fliegen ein. Ohne Film beginnt die Seite gleich mit der Kamerafahrt. Geteilte Links öffnen direkt das Möbel, bei „Bewegung reduzieren“ entfällt die Fahrt.
- Leere Bühne: Ein Hologramm zeigt den Platz für das erste Modul. Antippen, Punkt antippen oder Modul hinziehen setzt es genau dorthin. „Weiterbauen“ holt den letzten Entwurf zurück.
- Modul im Karussell wählen, leuchtenden Punkt antippen: Das Modul fliegt genau dorthin und verbindet sich Teil für Teil. Das günstigste Modul steht am Anfang in der Mitte, die nächsten abwechselnd rechts und links davon.
- Leitern folgen der Stückliste. Kommt ein Fach dazu oder weg, geht die alte Leiter als Ganzes und die passende Größe kommt: 40, 80, 120, 160 oder 200 cm, darüber geht es mit 40er-Aufbaumodulen weiter. Der 20er-Aufsatz sitzt einzeln auf jeder Spalte mit 40 oder 80 cm, dort kommen links und rechts die Sonderleitern 60 oder 100 cm. Sie stehen nur neben gleich hohen oder kleineren Spalten, nie neben einer höheren. An Eckmöbeln trägt das Eckfeld keinen Aufsatz und die erste Spalte eines Flügels auch nicht. In „Zerlegen“ leuchtet beim Antippen einer Leiter genau diese Größe.
- Tippen auf das mittlere Modul baut rechts an. Mit dem Finger ans Möbel ziehen: Es rastet magnetisch am nächsten Punkt ein.
- „80“, „40“, „Ecke“ und „Extras“ stehen direkt unter dem Karussell. Ecken gehen nach innen und nach außen, beliebig viele hintereinander, mit bis zu 12 Spalten je Reihe und 24 zusammen. Der Knopf neben dem Namen schaltet zwischen „mit Eckfeld“ und „ohne Eckfeld“ um (Ecke 80er direkt). Ohne Eckfeld steht ein Teilpreis da, Beschläge und Bearbeitung kommen mit dem Angebot.
- „Extras“ hält den 20er-Aufsatz („+20 cm“) und die Füße bereit: schwarz (dabei), verchromte Stellfüße (SIM030) und Rollen (SIM029). Ein Punkt an einer Leiter genügt, dann hebt das Möbel ab und der Wechsel läuft als Welle durch alle Leitern. Gerechnet wird in Vierersets. Eckmöbel stehen nach der Originalregel immer auf schwarzen Füßen. Passt ein Extra gerade nicht, steht der Grund daneben.
- Dass es Farben gibt, sieht man sofort: Auf dem Knopf „Farben“ steckt ein Farbfächer mit allen sieben Lackfarben, die gewählte steht vorn. Beim Start führt das vordere Modul im Karussell sie einmal vor, und der Fächer geht im selben Takt Blatt für Blatt auf. Die erste Berührung beendet das sofort.
- „Farben“ öffnet einen Ring aus zehn Farbmustern, jedes eine echte Leiter mit ihrer Seitenwand: sieben Farben, satiniertes Glas, Klarglas und Schwarzglas. Was vorn steht, sitzt sofort am Möbel, am ganzen oder nur am ausgewählten Modul. Solange er offen ist, ist es Tag, damit die Farben stimmen. „Zoom“ zeigt die Oberfläche aus der Nähe und zwei Farben nebeneinander. „Fertig“ führt zurück zu den Modulen.
- Tippen auf das Möbel: Öffnen, Tauschen, Breite der Spalte zwischen 80 und 40 umschalten, Entfernen. Ziehen dreht, zwei Finger zoomen und verschieben, Doppeltippen holt nah heran, „Alles zeigen“ führt zurück.
- Die beiden Würfel über dem Möbel zeigen es genau von vorn und von oben, mit Maßen je Spalte und Ebene. Bei Eckmöbeln geht „Vorn“ reihum durch die Flügel.
- Die Lupe neben dem Modulnamen öffnet die Übersicht mit Suche: alle Module, Ecken, Extras, Möbel, Einzelteile und Fragen. Sie versteht Tippfehler, andere Wörter für dasselbe, Farben, Glas, Maße und Artikelnummern.
- Das Fragezeichen öffnet die Hilfe. „Rundgang starten“ führt in sechs Schritten über die Bühne und zeigt dort, was man antippt.
- Filme und Anleitung stehen dort, wo man sie braucht: im Shop unter „Filme“, in „Zerlegen“ (Knopf „Aufbau“), bei Einzelteilen, im Produktfenster, im Warenkorb, in Hilfe, Suche und Kamera. „Aufbau“ stellt zu jedem Möbel die passenden Abschnitte in der Reihenfolge der Montage zusammen, das Gestell in seiner Leiterzahl und Höhe. Was die Filme noch nicht zeigen (Ecken, Glas, Chromfüße, Rollen), steht dabei. Die Aufbauanleitung lässt sich blättern, vergrößern und als PDF sichern.
- „Speichern“ merkt sich Entwürfe auf dem Gerät und sichert sie als Datei. Dateien und Links aus dem früheren Konfigurator öffnen auch hier. Die Stückliste gibt es als Tabelle (CSV).
- Versand und Lieferzeit stehen am Preis und im Warenkorb. Die Regel (49 €, ab 500 € gratis, nur innerhalb Deutschlands) stammt aus dem früheren Warenkorb und steht in `src/web/delivery.js`.
- Deutsch und Englisch: Die Seite richtet sich nach der Sprache des Geräts, umschalten lässt sie sich oben in der Hilfe oder mit `?lang=de` und `?lang=en` im Link. Die Spiele gibt es auf Deutsch, Englisch und Spanisch.
- „Shop“ zeigt 41 fertige Möbel, 16 Module und 21 Einzelteile als 3D-Kacheln mit Preis, dazu die Filme. Eine Farbe färbt die ganze Wand. Ein Möbel fliegt aus seiner Kachel auf die Bühne und lässt sich dort umbauen, „Shop“ bringt es zurück. Plus legt es in den Warenkorb, zusammen mit dem eigenen Entwurf. Die Adresse `#shop` öffnet den Shop direkt.
- „Im Raum“ stellt das Möbel in echter Größe in eines von sechs Zimmern: Nordic, Bauhaus, Soft Minimal, Mid-Century, Monolith und Noir, je bei Tag und bei Nacht. Böden, Wände, Teppiche, Sessel, Pflanzen und der Blick aus dem Fenster beruhen auf freien Fotoscans, das Licht darin wird live berechnet. Raum, Fenster und Einrichtung richten sich nach dem Möbel, auch bei Ecke, U-Form und hohen Regalen. Die Wahl bleibt gemerkt.
- „Dein Zimmer“: Ein Foto vom eigenen Zimmer öffnen oder aufnehmen. Perspektive, Brennweite und Licht werden aus dem Bild gelesen, das Möbel steht maßstäblich darin. Ist die Wand im Foto zu erkennen, gleitet das Möbel davor, wirft Schatten darauf und lässt sich daran entlang schieben; an einer Seitenwand dreht es sich mit dem Rücken zur Wand. Ein Finger schiebt, zwei Finger drehen und skalieren, Tippen neben das Möbel zeigt nur das Bild. Das Foto bleibt auf dem Gerät. Die Größe beruht auf der Kamerahöhe (1,45 m), sie lässt sich unter „Anpassen“ ändern.
- „Live-Kamera“ (im Raum, neben „Dein Zimmer“) stellt das Möbel in echter Größe in den eigenen Raum. Auf Android läuft sie direkt in Chrome: Boden und Wände werden erkannt, das Möbel rastet mit dem Rücken an der Wand ein und lässt sich schieben, drehen, öffnen, zerlegen, messen und umfärben. iPhone und iPad zeigen es in Apples Kameraansicht; das Modell dafür entsteht auf dem Gerät. Am Computer erscheint ein QR-Code, der dasselbe Möbel auf dem Handy öffnet (`?ar=1#m-…`). Angezeigt werden die echten Außenmaße, „Maße“ auf der Bühne zeigt dagegen das Raster. Kamerabild und Raumdaten bleiben auf dem Gerät. Nötig ist eine Adresse mit https, beim Öffnen per Doppelklick bleibt der Weg über den QR-Code oder ein Foto.
- Tag oder Nacht richtet sich nach der Uhr des Besuchers: hell von 7 bis 19 Uhr. Wer selbst umschaltet, behält seine Wahl, zurückgeschaltet folgt die Seite wieder der Uhr (`src/web/daylight.js`).
- Unter dem Konfigurator geht die Seite weiter: zuerst der Shop mit drei Möbelideen, das Prinzip am eigenen Möbel, Filme, Fragen, zuletzt die Spiele und der Footer mit Kontakt und Rechtstexten. Am Handy zieht man dafür den Streifen am unteren Rand oder eine der Leisten hoch, am PC rollt das Mausrad weiter, sobald das Möbel ganz zu sehen ist. Ein Finger auf dem Möbel dreht nur das Möbel.
- Die Unterseite `/spiele/` hat drei Spiele aus echten Simpli-Teilen: Simpli Sprint (Lauf durch einen endlosen Regal-Korridor, mit Kamera, Tasten oder Wischen), Simpli 4D (Module im Schacht stapeln, die vierte Dimension ist die Zeit: bremsen und zurückspulen) und Simpli Snake (eine Schlange aus den Original-Bauteilen des Konfigurators sammelt Module ein, weicht Glaswürfeln aus und wird am Ende selbst zum Möbel; Sicht von oben, zum Mitfahren, im Kamerabild des eigenen Zimmers oder mit dem Arm gelenkt vor der Kamera). `/spiele/#sprint`, `/spiele/#4d` und `/spiele/#snake` öffnen ein Spiel direkt. Das Kamerabild bleibt auf dem Gerät.
- Tastatur: Pfeile blättern, Enter baut an, Strg+Z zurück, M schaltet den Ton, das Fragezeichen öffnet die Hilfe. Alle Tasten stehen dort. Im Filmfenster springen die Pfeile fünf Sekunden oder eine Heftseite weiter, die Leertaste hält an, F schaltet das große Bild.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `src/engine` | C++-Kern: Teileliste, geteilte Leitern und ihr Tausch, Ecken, Montageablauf, Federn. `room.cpp` liest Kanten, Fluchtpunkte, Neigung und Wände aus einem Zimmerfoto. Beides wird zu WebAssembly. |
| `src/blender` | `import_parts.py` bereitet in Blender die Original-Bauteile (GLB) auf und backt die Schatten ein. `bleche.py` baut, was in den Originaldateien fehlt oder offen ist: das Innenblech der Fronten und Türen, die Funktionswand mit ihren Löchern, Klemmschrauben, Klappenbeschlag, Scharnier und Dämpferhalter |
| `src/web` | Oberfläche, Licht, Karussell, Hologramm, Neigen, Klang, Fotobühne (three.js). Räume: `rooms.js` baut und beleuchtet das Zimmer, `styles.js` beschreibt die sechs Stile, `stock.js` lädt die Fotoscans. `textures.js` und `plants.js` rechnen feine Struktur, Terrazzo und die einfacheren Zimmer ohne Fotoscans. `page.js` und `page.css` sind die Seite unter dem Konfigurator. Shop: `shop.js` zeichnet die Kacheln nacheinander auf dieselbe Leinwand, `shop-data.js` enthält das Sortiment, `shop-parts.js` baut die Einzelteile. Sprache: Der deutsche Satz im Programm ist der Schlüssel, `en.js` enthält die englische Fassung dazu, `tests/english.test.mjs` meldet jeden fehlenden Text. `sharp.js` passt die Schärfe an langsame Geräte an. Live-Kamera: `camera.js` wählt den Weg je Gerät, `live.js` ist die Kamera auf Android (WebXR), `model.js` schreibt die Modell-Datei für iPhone und iPad (USDZ), `qr.js` den QR-Code |
| `site/filme`, `site/heft`, `site/farben` | 23 Filme mit Standbildern, 28 Seiten der Aufbauanleitung mit PDF, ein Sideboard in sieben Farben. `src/web/film-data.js` sagt, was darin an welcher Stelle beginnt und wozu es passt, `src/web/filme.js` ist das Fenster dazu. Fehlen die Ordner, baut `tools/build.mjs` die Seite ohne Filme. `tests/film.test.mjs` vergleicht Längen, Bilder und Kapitel mit den Dateien |
| `src/zimmer` | Skripte, die aus freien Fotoscans (CC0) die Dateien in `src/assets/zimmer` machen. Quellen und Urheber: `src/zimmer/QUELLEN.md` |
| `intro` | Logo-Film: Abspieler mit Übergang in die Seite, Blender-Quellen, Ton (siehe `intro/README.md`) |
| `src/web/legal.js`, `tools/legal.mjs` | Die sechs Rechtstexte auf Deutsch und Englisch, einmal geschrieben: als Fenster im Konfigurator und als feste Seiten ohne JavaScript (`site/impressum`, `datenschutz`, `widerruf`, `versand`, `produktsicherheit`, `barrierefreiheit`, legt der Bau ab). Was noch niemand bestätigt hat, steht als `gap` darin und ist auf der Seite gelb markiert. Wer Speicher, Kamera, Hosting oder Versand ändert, ändert auch den Text, `tests/legal.test.mjs` passt darauf auf |
| `site/spiele` | Die drei Spiele, eine eigene Seite aus einfachen Modulen ohne Bauschritt: Änderungen direkt dort. Nur die Bauteile für Snake (`lib/konfigurator.js`, `daten/teile.bin`, `daten/kern.wasm`, `daten/schatten.webp`) legt `tools/build.mjs` ab, damit Spiel und Konfigurator dieselben zeigen. `app` Spiellogik (Snake: `schlange.js` Spiel und Bild, `original.js` Module aus den Original-Bauteilen, `bahn.js` Weg, `glas.js` Glaswürfel und Scherben, `umgebung.js` Kamerabild und Lage des Handys, `snake.js` Bedienung), `daten` gebackenes Regal, Stimmen und Körpererkennung, `lib` three.js und MediaPipe (Lizenzen in `LIZENZEN.txt`) |
| `src/domain`, `config` | Stückliste und Endkundenpreise (Stand 29.10.2026). Die Modulfarben in `src/web/design.js` sind die Materialfarben aus den Original-Dateien. |

## Bauen
```sh
npm install
npm run engine   # nur nach Änderungen am C++-Kern (clang, wasm-ld)
npm run build    # schreibt site/index.html und site/zimmer/; die Filme liegen in site/intro/ und site/filme/
node tools/build.mjs simpli.html    # eine einzelne Datei ohne Film, zum Weitergeben
LIVE_URL=https://… node tools/build.mjs simpli.html    # dieselbe Datei, ihr QR-Code führt zur Seite unter dieser Adresse
npm test
```
Bauteile neu aufbereiten (Paket `bpy`; die Originaldateien und die aufbereitete `.blend` liegen absichtlich nicht im öffentlichen Repository):
```sh
python -I src/blender/import_parts.py <Ordner mit den GLB-Dateien> <Korpus.blend> <Zielordner>
```
Für die Einzelteile im Shop (Schloss, Kappe, Dämpfer und andere; Rollen und Stellfüße entstehen in `src/web/feet.js`) schreibt ein zweites Skript `detail.bin`:
```sh
python -I src/blender/import_details.py <Ordner mit den GLB-Dateien> src/assets/detail.bin
```
Nach dem ersten Skript `parts.bin` nach `src/assets` kopieren und `ao.png` dort als `ao.webp` speichern. Wer nur Bleche oder Beschläge ändert, braucht weder Blender noch die Originaldateien: `python -I src/blender/bleche.py` setzt sie in die vorhandene `parts.bin` ein, danach `npm run build`. Raster der Originalteile: 75 oder 38 cm breit, 38 cm hoch und tief. Funktionswand-Lochung, Klappenmechanik und Scharniere sind nach den Aufbauvideos und Fotos ergänzt (auf etwa 3 mm genau, keine Bohrschablone), weil sie in den GLB-Dateien fehlen.

## Veröffentlichen (Cloudflare Workers)
Die Testadresse holt sich neue Stände selbst aus dem Zweig `testadresse`. Alles, was dort landet, geht ohne weitere Rückfrage online, deshalb kommt nur ein freigegebener Stand dorthin:

```sh
git push origin <Commit>:testadresse
```

Von Hand geht es weiterhin:

```sh
npx wrangler deploy    # lädt site/ hoch, Adresse: simpli-connect.<Konto>.workers.dev
```

`src/host/worker.js` schickt die Filme aus `site/intro` und `site/filme` abschnittsweise, sonst spielt Safari sie nicht ab und niemand kann darin springen. Eine Datei darf höchstens 25 MB haben. `src/host/_headers` sperrt die Testadresse für Suchmaschinen (`noindex`); vor dem Umzug auf die eigene Domain in beiden Dateien entfernen.

Die Kasse ist noch nicht verbunden: Der Warenkorb rechnet und merkt sich alles auf dem Gerät, bestellt wird nichts.
