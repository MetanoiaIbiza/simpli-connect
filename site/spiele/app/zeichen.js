// Piktogramme: ein Strichmännchen aus Rohren, vier Bewegungen.
const s = (i, k = '') => `<svg viewBox="0 0 64 64" aria-hidden="true" class="z ${k}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${i}</svg>`;
const kopf = (x, y, r = 5.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;
export const ZEICHEN = {
  ducken: s(`<path d="M8 8h48" stroke-width="7"/>${kopf(24, 28)}<path d="M28 36l14 8-12 4 4 9M28 36l-8 9 8 3"/>`),
  springen: s(`<path d="M8 57h48" stroke-width="7"/>${kopf(32, 9)}<path d="M32 18v14M32 21l-12-8M32 21l12-8M32 32l-9 7 5 8M32 32l10 5-3 9"/>`),
  links: s(`${kopf(40, 12)}<path d="M39 21l-3 16M38 25l-10 6M38 25l9 8M36 37l-10 8-2 11M36 37l7 9 5 10"/><path d="M19 14L7 24l12 10" stroke-width="6"/>`),
  rechts: s(`${kopf(24, 12)}<path d="M25 21l3 16M26 25l10 6M26 25l-9 8M28 37l10 8 2 11M28 37l-7 9-5 10"/><path d="M45 14l12 10-12 10" stroke-width="6"/>`),
  mitte: s(`${kopf(32, 12)}<path d="M32 21v18M32 25l-8 9M32 25l8 9M32 39l-6 17M32 39l6 17"/><path d="M8 18l8 8-8 8M56 18l-8 8 8 8"/>`),
  armrechts: s(`${kopf(22, 12)}<path d="M22 21v18M22 26h26M22 26l-9 11M22 39l-6 17M22 39l6 17"/><path d="M45 15l12 11-12 11" stroke-width="6"/>`), armlinks: s(`${kopf(42, 12)}<path d="M42 21v18M42 26H16M42 26l9 11M42 39l-6 17M42 39l6 17"/><path d="M19 15L7 26l12 11" stroke-width="6"/>`),
  armhoch: s(`${kopf(24, 20)}<path d="M24 29v14M24 33l10-20M24 33l-9 9M24 43l-6 14M24 43l6 14"/><path d="M42 20L52 8l10 12M52 9v18" stroke-width="5"/>`),
  schlagen: s(`${kopf(17, 12)}<path d="M18 21l1 18M18 25h23M18 25l7 9 6-4M19 39l-9 17M19 39l10 7-1 10"/><circle cx="43" cy="25" r="6.5" fill="currentColor" stroke="none"/><path d="M54 13l5-4M57 25h5M54 37l5 4" stroke-width="4"/>`),
  schlange: s('<path d="M10 52h32a10 10 0 000-20H24a10 10 0 010-20h20" stroke-width="9"/><circle cx="48" cy="12" r="8.5" fill="currentColor" stroke="none"/>'),
  raum: s('<path d="M32 9v24M32 33L9 50M32 33l23 17M9 18l23-9 23 9"/><path d="M32 41l11 8-11 7-11-7z" fill="currentColor" stroke-width="3"/>'), ort: s('<path d="M32 56S14 39 14 25a18 18 0 0136 0c0 14-18 31-18 31z"/><circle cx="32" cy="25" r="6" fill="currentColor" stroke="none"/>'),
  kamera: s('<rect x="7" y="17" width="36" height="30" rx="5"/><path d="M43 28l14-8v24l-14-8"/>'),
  tasten: s('<rect x="24" y="10" width="16" height="16" rx="3"/><rect x="6" y="32" width="16" height="16" rx="3"/><rect x="24" y="32" width="16" height="16" rx="3"/><rect x="42" y="32" width="16" height="16" rx="3"/>'),
  wischen: s('<path d="M26 58V26a5 5 0 0110 0v14l12 3a6 6 0 015 7l-2 8M12 20h-6l5-6M6 20l5 6M40 14h16M56 14l-5-5M56 14l-5 5" stroke-width="4.5"/>'),
  pause: s('<path d="M22 14v36M42 14v36" stroke-width="8"/>'), ton: s('<path d="M10 25v14h9l13 11V14L19 25zM42 23q7 9 0 18M50 16q13 16 0 32"/>'), stumm: s('<path d="M10 25v14h9l13 11V14L19 25zM43 25l14 14M57 25L43 39"/>'),
  voll: s('<path d="M10 24V10h14M54 24V10H40M10 40v14h14M54 40v14H40"/>'), auge: s('<path d="M6 32q26-34 52 0q-26 34-52 0z"/><circle cx="32" cy="32" r="7" fill="currentColor" stroke="none"/>'), zurueck: s('<path d="M38 12L18 32l20 20"/>'),
  drehen: s('<path d="M50 24A20 20 0 1052 36M52 12v13H39"/>'), kippen: s('<path d="M12 40l20 12 20-12-20-12zM32 6v15M24 14l8 8 8-8"/>'), fallen: s('<path d="M32 6v34M18 28l14 14 14-14M10 56h44"/>'), lupe: s('<path d="M18 8h28M18 56h28M22 8c0 14 20 16 20 24S22 42 22 56M42 8c0 14-20 16-20 24s20 10 20 24" stroke-width="4.5"/>'), spulen: s('<path d="M30 16L10 32l20 16zM54 16L34 32l20 16z" fill="currentColor"/>'), sicht: s('<ellipse cx="32" cy="34" rx="25" ry="10"/><path d="M32 6v28M46 47l-4-6 7-2"/>'), planen: s('<path d="M10 14h44v36H10zM32 14v36M10 32h44"/>'), teilen: s('<path d="M32 40V8M20 19L32 8l12 11M12 34v20h40V34"/>'), haken: s('<path d="M12 34l14 14 26-32" stroke-width="7"/>'),
  leben: '<svg viewBox="0 0 64 64" aria-hidden="true" class="z"><circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="15"/></svg>',
};
