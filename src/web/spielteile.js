// Die Original-Bauteile für die Spiele unter site/spiele: derselbe Teile-Leser, derselbe C++-Kern, dieselben Farben wie im Konfigurator.
// tools/build.mjs packt daraus site/spiele/lib/konfigurator.js und legt Teile, Kern und Schatten daneben ab.
export { readParts, mirrored, mat, SMALL } from './parts.js';
export { createEngine, palette, centre } from './engine.js';
export { COLORS, encode, MAX_COLS, MAX_ROWS } from './design.js';
