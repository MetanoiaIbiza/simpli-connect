# simpli-connect
simpli connect konfigurator

3D-Website für Desktop und Smartphone in einer einzigen Datei: `site/index.html`. Sie läuft auf jedem Webserver und auch offline per Doppelklick.

## Bedienung
- Modul im Karussell wählen, leuchtenden Punkt antippen: Das Modul fliegt genau dorthin und verbindet sich Teil für Teil.
- Tippen auf das mittlere Modul baut rechts an. Mit dem Finger ans Möbel ziehen: Es rastet magnetisch am nächsten Punkt ein.
- Der Eckpunkt rechts baut über Eck weiter, auch dort landet jedes Modul genau am gewählten Punkt.
- Tippen auf das Möbel: Öffnen, Tauschen, Entfernen. Ziehen dreht, zwei Finger zoomen, Doppeltippen holt nah heran.
- Tastatur: Pfeile blättern, Enter baut an, Strg+Z zurück, M schaltet den Ton.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `src/engine` | C++-Kern: Teileliste, geteilte Leitern, Ecken, Montageablauf, Federn. Wird zu WebAssembly. |
| `src/blender` | Blender-Skript, das die Original-Bauteile (GLB) aufbereitet, und die Schatten einbackt |
| `src/web` | Oberfläche, Licht, Karussell, Neigen, Klang (three.js) |
| `src/domain`, `config` | Stückliste und Endkundenpreise (Stand 29.10.2026) |

## Bauen
```sh
npm install
npm run engine   # nur nach Änderungen am C++-Kern (clang, wasm-ld)
npm run build    # schreibt site/index.html
npm test
```
Bauteile neu aufbereiten (Paket `bpy`; die Originaldateien und die aufbereitete `.blend` liegen absichtlich nicht im öffentlichen Repository):
```sh
python -I src/blender/import_parts.py <Ordner mit den GLB-Dateien> <Korpus.blend> <Zielordner>
```
Danach `parts.bin` nach `src/assets` kopieren und `ao.png` dort als `ao.webp` speichern. Raster der Originalteile: 75 oder 38 cm breit, 38 cm hoch und tief. Funktionswand-Lochung, Klappenmechanik und Scharniere sind nach den Aufbauvideos ergänzt, weil sie in den GLB-Dateien fehlen.

Die Kasse ist noch nicht mit einem Shop verbunden.
