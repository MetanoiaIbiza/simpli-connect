# Logo-Intro „SIMPLI CONNECT“

Ein kleines gelbes Klappenmodul hüpft über die Buchstaben, rastet als fehlendes Teil im letzten „I“ ein,
SIMPLI wird gelb, springt hoch, und CONNECT baut sich darunter aus Einzelteilen zusammen.
Eine Kamerafahrt ohne Schnitt, 11,8 Sekunden, 30 Bilder je Sekunde, quer (1920 × 1080) und hoch (1080 × 1920).

## Einbauen

```html
<link rel="stylesheet" href="intro.css">
<script src="intro.js"></script>
<script>
  SimpliIntro.start({ base: 'intro/', onReveal() { /* Seite darf loslegen */ }, onEnd() {} })
</script>
```

- `start()` spielt einmal je Besuch. Bei „Bewegung reduzieren“ und im Datensparmodus kommt gleich die Seite.
- `play()` spielt immer, zum Beispiel für einen Knopf „Intro ansehen“. `?intro=1` erzwingt, `?intro=0` unterdrückt.
- `onReveal` kommt knapp eine Sekunde vor dem Ende oder beim Überspringen, `onEnd` nach dem Ausblenden.
- Für eine Seite aus einer einzigen Datei: `src: { quer: { av1, h264, poster }, hoch: { … } }` mit Daten- oder Blob-Adressen.
- Hängt das Netz oder fehlt der Film, geht es nach spätestens 6 Sekunden zur Seite.

## Neu berechnen

1. `blender/import_hi.py` macht aus den Original-CAD-Teilen `parts-hi.blend`. Die Originale und alle `.blend`-Dateien
   liegen absichtlich nicht in diesem öffentlichen Repository.
2. `blender/film.py` baut Szene, Bewegung und beide Kameras und schreibt `intro.blend` und `events.json`.
3. `blender -b intro.blend -P render_pc.py -- Quer 1920 1080 160` (und `Hoch 1080 1920 160`) rendert auf der Grafikkarte.
4. `film/sound.py` berechnet den Ton aus `events.json`, `film/post.py` macht die Nachbearbeitung, `film/encode.sh` die Webfassungen.

`blender/act.py` enthält den ganzen Ablauf als Funktionen der Zeit, `blender/cam.py` die Kamerafahrten,
`blender/words.py` die Buchstaben als Raster aus 80er- und 40er-Modulen.
