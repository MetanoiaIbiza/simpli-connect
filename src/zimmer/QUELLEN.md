# Woher die Zimmer kommen

Alle Fotos, Scans und Panoramen stehen unter **CC0 1.0** (gemeinfrei, auch gewerblich ohne Namensnennung nutzbar). Die Namen stehen hier trotzdem, aus Respekt vor der Arbeit und damit man die Originale wiederfindet.

Eigene Arbeit ohne fremde Vorlage: runder Sessel (`sessel-rund`), Bücher, schlichte Töpfe, Leuchten, Bilder an der Wand, Terrazzo, Vorhänge, Fenster.

## Oberflächen (`flaechen.py`)

| Datei in `src/assets/zimmer/` | Vorlage | Urheber |
|---|---|---|
| nordic-boden, mid-boden, noir-boden | [oak_wood_planks](https://polyhaven.com/a/oak_wood_planks) (neu zu Dielen und Fischgrät gelegt) | Dimitrios Savva, Poly Haven |
| nordic-wand, bauhaus-wand, soft-boden | [clay_plaster](https://polyhaven.com/a/clay_plaster) | Amal Kumar, Poly Haven |
| soft-wand, Flecken im Beton | [plaster_grey_04](https://polyhaven.com/a/plaster_grey_04) | Poly Haven |
| mid-panel | [walnut_veneer](https://polyhaven.com/a/walnut_veneer) (zu Paneelen gelegt) | Jenelle van Heerden, Poly Haven |
| mono-boden, mono-wand | [Concrete034](https://ambientcg.com/view?id=Concrete034) (Schaltafeln, Fugen und Ankerlöcher ergänzt) | ambientCG |
| studio-boden (Boden der Bauansicht) | [smooth_concrete_floor](https://polyhaven.com/a/smooth_concrete_floor) | Dimitrios Savva, Poly Haven |
| nordic-teppich, bauhaus-teppich, mono-teppich | [poly_wool_herringbone](https://polyhaven.com/a/poly_wool_herringbone) | colormass, Rico Cilliers, Poly Haven |
| soft-teppich, mid-teppich, noir-teppich | [Carpet011](https://ambientcg.com/view?id=Carpet011) | ambientCG |

## Möbel, Pflanzen und Deko (`moebel.py`, `stoffe.py`)

| Datei | Vorlage | Urheber |
|---|---|---|
| sessel-holz | [modern_arm_chair_01](https://polyhaven.com/a/modern_arm_chair_01) (Stoffe und Hölzer umgefärbt) | Vibrant Nordic, Poly Haven |
| sessel-klassik | [ArmChair_01](https://polyhaven.com/a/ArmChair_01) | Kirill Sannikov, Poly Haven |
| pflanze-hoch, zweige | [potted_plant_01](https://polyhaven.com/a/potted_plant_01) | Rico Cilliers, Poly Haven |
| pflanze-breit | [potted_plant_02](https://polyhaven.com/a/potted_plant_02) | Rico Cilliers, Poly Haven |
| pflanze-klein | [potted_plant_04](https://polyhaven.com/a/potted_plant_04) | James Ray Cock, Poly Haven |
| tisch-holz | [side_table_01](https://polyhaven.com/a/side_table_01) | James Ray Cock, Poly Haven |
| tisch-hoch | [side_table_tall_01](https://polyhaven.com/a/side_table_tall_01) | James Ray Cock, Poly Haven |
| tisch-beton | [modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01) | Amin, Poly Haven |
| vase | [ceramic_vase_01](https://polyhaven.com/a/ceramic_vase_01) | James Ray Cock, Poly Haven |
| vase-messing | [brass_vase_01](https://polyhaven.com/a/brass_vase_01) | Rico Cilliers, Poly Haven |

## Ausblicke (`ausblick.py`)

| Datei | Panorama | Urheber |
|---|---|---|
| ausblick-wiese | [shady_patch](https://polyhaven.com/a/shady_patch) | Greg Zaal, Poly Haven |
| ausblick-hof | [residential_garden](https://polyhaven.com/a/residential_garden) | Greg Zaal, Poly Haven |
| ausblick-park | [killesberg_park](https://polyhaven.com/a/killesberg_park) | Andreas Mischok, Poly Haven |
| ausblick-herbst | [tiergarten](https://polyhaven.com/a/tiergarten) | Greg Zaal, Poly Haven |
| ausblick-baum | [greenwich_park_02](https://polyhaven.com/a/greenwich_park_02) | Andreas Mischok, Poly Haven |
| ausblick-stadt | [hansaplatz](https://polyhaven.com/a/hansaplatz) | Greg Zaal, Poly Haven |

## Bezug

- npm `fitout-assets` 1.2.0: Möbel, Pflanzen, Holz, Putz und Wolle (Poly Haven, Liste der Urheber in `LICENSES.md` des Pakets)
- npm `com.mavrodiev.asset-library` 1.4.0: Beton, Flor und grauer Putz (nur die Zeilen mit CC0 in `Third Party Notices.md`)
- Panoramen: `HDRI_haven` aus Googles Kubric-Sammlung (Lizenz und Urheber je Bild in `HDRI_haven.json`)

Die Originale liegen nicht im Repository. Zum Neubauen die Pakete entpacken und die Skripte in diesem Ordner mit Blenders Python (`bpy`) aufrufen, die Aufrufe stehen jeweils in der zweiten Zeile.
