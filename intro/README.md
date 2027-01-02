# Logo-Intro „SIMPLI CONNECT“

Ein kleines gelbes Klappenmodul hüpft über die Buchstaben, rastet als fehlendes Teil im letzten „I“ ein,
eine Welle färbt SIMPLI, jeder Buchstabe bekommt eine der Originalfarben der Module. Das letzte „I“ ist ein grüner Turm: Die Kamera fährt an ihm hinauf, und
jede Funktion geht einmal auf und wieder zu (Schublade, Doppelschublade, Türen, Klappe nach oben, Klappe des Helden).
Dann springt das Wort hoch, und CONNECT baut sich darunter zusammen: zuerst jede Leiter als ein ganzes, fertiges Teil,
dann Stangen, Flächen und Fronten.
Eine Kamerafahrt ohne Schnitt, 15,4 Sekunden, 30 Bilder je Sekunde, quer (1920 × 1080) und hoch (1080 × 1920).

Danach gibt es keinen Schnitt: Auf dem letzten Filmbild übernehmen dessen Schichten im Browser. Die Kamera zieht zurück
(Dolly-Zoom), das Studio öffnet sich von der Mitte aus und gibt die Seite frei, die Buchstaben fliegen ins Logo der Seite.
Dauer 2,4 Sekunden, der Ton läuft durch.

## Einbauen

Eine Datei, keine Abhängigkeiten, das CSS steckt darin. `start()` darf schon laufen, bevor die 3D-Szene gebaut ist.

```html
<script src="intro.js"></script>
<script>
  SimpliIntro.start({
    base: 'intro/',          // Ordner mit den Filmen und Schichten
    logo: '#logo',           // darin <b>SIMPLI</b> und <i>CONNECT</i> als Ziel der Buchstaben
    ready: szeneGebaut,      // Promise: erst dann beginnt der Übergang, bis dahin steht das letzte Bild (höchstens 15 s)
    onReveal() {},           // der Übergang beginnt, die Seite wird gleich sichtbar
    onFlight(p) {},          // jedes Bild, p von 0 bis 1: Kamera, Möbel, Bedienung einfliegen lassen
    onEnd() {},              // alles angekommen, das Intro ist entfernt
  })
</script>
```

- `onReveal`, `onFlight` und `onEnd` kommen nie, bevor `ready` erfüllt ist, auch nicht beim Überspringen.
- `start()` spielt einmal je Besuch. Bei „Bewegung reduzieren“, im Datensparmodus und beim zweiten Besuch kommen
  `onReveal`, `onFlight(1)` und `onEnd` direkt, sobald `ready` erfüllt ist.
- Beim Überspringen blendet der Film in 0,55 Sekunden aus, `onFlight` läuft danach in 0,8 Sekunden von 0 nach 1.
- `play()` spielt immer, zum Beispiel für einen Knopf „Intro ansehen“. `wanted()` sagt vorab, ob es laufen wird.
  `?intro=1` erzwingt, `?intro=0` unterdrückt.
- Die Deckkraft von `#logo` setzt das Intro selbst und stellt sie am Ende wieder her.
- Fehlt der Film oder hängt das Netz, geht es nach spätestens 6 Sekunden zur Seite. Fehlen nur die Schichten, wird weich geblendet.

Dateien im Ordner `base` (hier `player/intro/`), je für `quer` und `hoch`: `intro-quer.mp4`, `intro-quer.av1.mp4`, `intro-quer-start.webp`
(erstes Bild), `intro-quer-wort.webp`, `intro-quer-studio.webp`, `intro-quer-leer.webp` (letztes Bild in Schichten).
Sind Filme oder Schichten neu, `V` oben in `intro.js` hochzählen: Wer die Seite schon kennt, sieht sonst noch die alten aus dem Zwischenspeicher.

Ausprobieren: Ordner `player/` über einen Webserver öffnen (`index.html` ist eine leere Beispielseite). Prüfen: `node test/t.cjs`
(Verhalten in 13 Fällen) und `node test/flug.cjs 1440 810 quer` (Bilder des Übergangs), beide brauchen Playwright.

## Neu berechnen

1. `blender/import_hi.py` macht aus den Original-CAD-Teilen `parts-hi.blend`. Die Originale und alle `.blend`-Dateien
   liegen absichtlich nicht in diesem öffentlichen Repository.
2. `blender/film.py` baut Szene, Bewegung und beide Kameras und schreibt `intro.blend` und `events.json`.
   `FARBWEISE=buchstabe` (Standard, eine Farbe je Buchstabe), `modul` oder `alles` legt fest, wie `blender/farben.py` die sieben Originalfarben verteilt.
   `TURM=80` (Vorgabe) macht das letzte „I“ zum Funktionsturm, `TURM=0` lässt ihn weg (11,8 Sekunden). Reihenfolge und Zeiten: `TURM_PLAN` in `act.py`.
3. `blender -b intro.blend -P render_pc.py -- Quer 1920 1080 160` (und `Hoch 1080 1920 160`) rendert auf der Grafikkarte.
4. `blender/layers.py` rendert das letzte Bild in Schichten, `blender/plates.py` bearbeitet sie wie den Film,
   `blender/shotjs.py` trägt Kamera und Buchstabenlage in `player/intro.js` ein.
5. `film/sound.py` berechnet den Ton aus `events.json` (mit `solo` ohne den Übergang, für den Film allein), `film/post.py` macht die Nachbearbeitung, `film/encode.sh` die Webfassungen.

`blender/act.py` enthält den ganzen Ablauf als Funktionen der Zeit, `blender/cam.py` die Kamerafahrten,
`blender/words.py` die Buchstaben als Raster aus 80er- und 40er-Modulen.
