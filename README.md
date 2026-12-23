# simpli-connect
simpli connect konfigurator

3D-Website für Desktop und Smartphone in einer einzigen Datei: `site/index.html`. Sie läuft auf jedem Webserver und auch offline per Doppelklick.

## Bedienung
- Modul im Karussell wählen, leuchtenden Punkt antippen: Das Modul fliegt genau dorthin und verbindet sich Teil für Teil.
- Tippen auf das mittlere Modul baut rechts an. Hochziehen dockt am nächsten Punkt an.
- Tippen auf das Möbel: Öffnen, Tauschen, Entfernen. Ziehen dreht, zwei Finger zoomen.
- Tastatur: Pfeile blättern, Enter baut an, Strg+Z zurück, M schaltet den Ton.

## Aufbau
| Ordner | Inhalt |
|---|---|
| `src/engine` | C++-Kern: Teileliste, geteilte Leitern, Montageablauf, Federn. Wird zu WebAssembly. |
| `src/blender` | Blender-Skript und `.blend` für alle Bauteile samt gebackener Schatten |
| `src/web` | Oberfläche, Licht, Karussell (three.js) |
| `src/domain`, `config` | Stückliste und Endkundenpreise (Stand 29.10.2026) |

## Bauen
```sh
npm install
npm run engine   # nur nach Änderungen am C++-Kern (clang, wasm-ld)
npm run build    # schreibt site/index.html
npm test
```
Bauteile neu erzeugen: `python src/blender/build_parts.py src/assets` (Paket `bpy`), danach `ao.png` als `ao.webp` speichern.

Die Kasse ist noch nicht mit einem Shop verbunden.
