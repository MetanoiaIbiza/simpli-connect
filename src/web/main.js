import wasm from '../assets/engine.wasm'; import roomWasm from '../assets/room.wasm'; import parts from '../assets/parts.bin'; import ao from '../assets/ao.webp';
import nordic from '../assets/raum/nordic.webp'; import bauhaus from '../assets/raum/bauhaus.webp'; import soft from '../assets/raum/soft.webp'; import mid from '../assets/raum/mid.webp'; import mono from '../assets/raum/mono.webp'; import noir from '../assets/raum/noir.webp';
import { createEngine, palette, centre, solids, outer, high as tall, base, PARTS, W80, W40, H, H20, Z, Y0 } from './engine.js'; import { createStage, damp } from './scene.js'; import { createCarousel } from './carousel.js'; import { createRing } from './ring.js'; import { createFan, others } from './faecher.js'; import { createHolo } from './holo.js'; import { createTilt } from './tilt.js';
import { createReader, loadPhoto } from './photo.js'; import * as PL from './place.js'; import * as D from './design.js'; import { runs, runOf, place, plots, hull, cuts, hanging, into, box as plot, HEAD } from './chain.js'; import * as audio from './audio.js'; import { delivery, beside, TIMES, FREE } from './delivery.js'; import { STYLES } from './styles.js'; import { createShop, stepper, priceOf } from './shop.js'; import { createPage, CUES, PLACES, near as served } from './page.js'; import { FIRM, LEGAL, WORDS, legal } from './legal.js'; import { createFinder } from './finder.js'; import { createTour } from './tour.js'; import { FAQ, KEYS, moves, steps as STEPS } from './help.js'; import { T, LANG, LOCALE, low, localize } from './i18n.js'; import { lookup, shape, hue, article, origin, pieces, modules, parts as spares } from './shop-data.js'; import { $, $$, euro, esc, fold, icon, icons, clip, toast, hush, dialog, closeDialog, zoomed, fitPage, copy, store, num } from './ui.js'; import { sharpness } from './sharp.js'; import { lit, wish } from './daylight.js'; import { createCamera } from './camera.js'; import { createCinema } from './filme.js'; import { CINE_ON, STEPS as REEL, BOOK, SHOT, clock as length } from './film-data.js'; import { read, toFile, csv, LIMIT, LINK } from './files.js'; import '../../intro/player/intro.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, desk = matchMedia('(min-width:1000px) and (min-height:620px)');
const S = { d: D.EMPTY(), x0: -W80 / 2, gone: 0, color: 3, mat: 0, row: 0, direct: false, sel: null, swap: false, finish: null, dims: false, explode: false, room: false, day: false, bullet: !!store.get('bullet'), hold: false, flying: 0, adding: 0, kino: true, lift: false, turning: false, focus: null, cell: null, look: null, face: 0, from: [-.47, .20], L: 0, wings: [0, 0], outs: [false, false], z: 0, open: new Set(), past: [], next: [], parked: [], extra: {}, prod: null, hero: null, picked: false, bought: false,
  photo: null, place: { u: 0, d: 2, turn: 0, px: 0, pz: 0, h: 1.45 }, scan: null, hide: false, tune: false, clean: false, grip: 0, guide: { grid: 0, ring: 0, r: 1, wave: -9, foot: 0, hit: 0 }, dock: {}, slip: [0, 0], swing: null, glide: null };
const tilt = createTilt(), tint = [.8, .6, .06], tintT = [.8, .6, .06];
let engine, stage, car, tones, holo, shop, finder, tour, camera, page, chosen = null, L, rect, wide, high, linked = false, intro = false, dolly = null, landed = false, air = 0, skip = false, near = 0, vyaw = 0, kinoUntil = 0, sheenT = 2, sheenK = 0, slow = 1, back = 0, sweep = 0, sweepT = 0, punch = 0, lift = 0, price = 0, shown = 0, holdUntil = 0, hot = null, drag = null, hov = 1, settled = true, clock = 0;

// ---------- Start ----------
/** Ein Link auf #shop öffnet direkt den Shop, einer auf #ideen, #spiele, #fuss und so weiter die Seite darunter an dieser Stelle */
localize();
const aimed = PLACES.test(location.hash) ? location.hash : '', direct = location.hash === '#shop' || !!aimed;
/** Möbel aus der Adresse. Links aus dem früheren Konfigurator öffnen genauso. broken: Der Link geht nicht auf, das sagt der Satz darin. */
let sent = null, broken = ''; try { sent = read(location.href); } catch (e) { if (LINK.test(location.href)) broken = e.message; } const given = sent?.designs[0];
/** Was zum Link zu sagen ist, sobald der Einstieg vorbei ist */
const greet = () => { const t = broken || sent && opened(sent); if (!t) return; toast(t); if (hintAt < 1e9) hintAt = clock + 5; }; // der Tipp für den ersten Besuch wartet so lange
async function boot() {
  if (film) await new Promise(ok => { film.video.addEventListener('playing', ok, { once: true }); setTimeout(ok, 1200); }); // erst soll der Film flüssig laufen
  engine = await createEngine(wasm); const c = document.createElement('canvas'), small = !desk.matches;
  palette(engine);
  stage = await createStage($('#gl'), engine, { parts, ao, wasm }, !small); car = createCarousel(stage); tones = createRing(stage); tones.calm = calm; holo = createHolo(stage, small);
  shop = createShop({ stage, wasm, tilt, calm, hooks: { day: () => S.day, turn: () => refresh(), tick: () => { audio.unlock(); audio.tick(); }, pick: showPiece, module: pickModule, add: toCart, film: watch, later: () => { cam(1e-4); draw(1e-4); } } });
  finder = createFinder({ shop, host: { now: () => ({ row: S.row, direct: S.direct, color: S.color, mat: S.mat, type: type(), w: mod().w, shop: shop.on }), extra: e => extra(e.foot >= 0 ? e : { low: true }), take: lay, piece: (it, code, box) => { closeDialog(); showPiece({ it }, code, box); }, part: (it, o, c) => { if (!shop.on) openShop(); shop.find(it); shop.sheet(it, o, c); }, film: watch } });
  tour = createTour({ calm, safe: () => { const q = getComputedStyle($('#safe')); return [parseFloat(q.paddingTop) || 0, parseFloat(q.paddingBottom) || 0]; }, end: () => $('#help').focus({ preventScroll: true }) });
  camera = createCamera({ here: web, home: web ? location.origin + location.pathname : LIVE, calm, kit: () => ({ wasm, geo: stage.geo, ao }), design: () => S.d, code: () => D.encode(S.d), name: () => title(S.d, true), size: outside, portrait: (w, h, foot) => shop.portrait(S.d, w, h, foot), open: () => [...S.open].map(k => k.split(' ').map(Number)), photo: () => $('#file').click(), film: CINE_ON ? b => watch({ reel: 'watch', i: 0 }, b) : null, pause: on => { S.live = on; if (on) tour.stop(); if (!on) { measure(); refresh(); } },
    paint: i => { if (S.d.cols.every(q => q.cells.every(m => m.m || m.c === i))) return S.d; remember(); S.d.cols.forEach(q => q.cells.forEach(m => { m.c = i; })); S.color = i; car.color(i); apply(2); return S.d; } });
  page = createPage({ calm, host: { blocked: () => !ready || still() || shop.on || tour.on || kinoNow() || !!theatre?.on || !!$('dialog[open]'), whole: () => !inPhoto() && stage.view.tzoom <= 1.001, idle: () => !trial && !S.flying && !S.turning && !document.hidden && vacantStage(), peep, fill: shop.fill, film: watch, help: helpDialog, legal: legalDialog, speak, shop: () => openShop(), pick: (it, cv, leave) => { const box = shop.spot(cv); leave(); showPiece({ it }, it.code, box); },
    wake: () => { prev = 0; cam(.016); draw(.001); }, turn: (on, gone) => { if (on) { finishing(false); audio.unlock(); audio.whoosh(true, .05); release(); setHot(null); S.turning = false; vyaw = 0; chosen = S.sel && { ...S.sel, code: D.encode(S.d) }; if (S.sel) select(null); } else { fitPage(); if (chosen && !gone && chosen.code === D.encode(S.d)) select({ r: chosen.r, c: chosen.c }); chosen = null; } refresh(); } } }); // wer zurückkommt, findet sein Modul wieder ausgewählt
  S.day = lit(store.get('light')); S.style = Object.hasOwn(STYLES, store.get('style')) ? store.get('style') : 'nordic'; stage.setStyle(S.style); S.parked = (store.get('cart') || []).filter(D.decode); S.extra = Object.fromEntries(Object.entries(store.get('parts') || {}).filter(([k, n]) => article(k) && origin(k) && Number.isInteger(n) && n > 0 && n < 100)); const from = given; // ein geteilter Link zeigt sofort sein Möbel, sonst beginnt es auf der leeren Bühne
  if (from) { linked = true; S.d = from; S.x0 = centre(from); look(); if (!calm) { intro = true; car.fade = 1; } } else if (direct) { const l = D.decode(store.get('last') || ''); if (l) { S.d = l; S.x0 = centre(l); look(); } }
  build(); match(); fillCar(); // das günstigste zuerst
  let span = innerWidth; addEventListener('resize', () => { measure(); if (ready && span !== innerWidth) refresh(); span = innerWidth; }); desk.addEventListener('change', measure); $('#dlg').addEventListener('close', fitPage); window.visualViewport?.addEventListener('resize', () => { const k = document.documentElement.classList, was = k.contains('zoomed'), z = zoomed(); k.toggle('zoomed', z); if (was && !z) { measure(); if (ready) refresh(); } }); new ResizeObserver(measure).observe($('#stage')); await document.fonts?.ready; measure(); snug();
  apply(direct || calm ? 3 : 1); if (S.bullet && !calm && !direct && S.d.cols.some(q => q.cells.some(m => D.hasFront(m.t)))) { S.hold = true; engine.x.jump_hover(1); holdUntil = 13; }
  if (from) stage.view.yaw = calm ? stage.view.tyaw : stage.view.tyaw - 1.23; else if (calm || direct) { holo.drive = 1; stage.view.yaw = stage.view.tyaw; } else { dolly = { t: 0, p: 0, rate: 1 }; holo.town = true; } kinoClass(); refresh(); if (!calm && self === top && matchMedia('(pointer:coarse)').matches) tilt.auto().then(on => setTimeout(() => { $('#tilt').hidden = tilt.on; snug(); }, on ? 1600 : 0)); shown = price - .01;
  await stage.prepare(S.day, !direct); // einmal alles zeichnen, damit der Einstieg nicht stockt
  if (dolly) { dollyTo(.6); step(.02); cam(.02); draw(.02); dollyTo(0); } else { const v = { ...stage.view }; cam(1e-4); draw(1e-4); Object.assign(stage.view, v); } stage.view.first = true;
  ready = true; built(); begin(); if (aimed) page.open(aimed); else if (direct) openShop(); else if (from && /[?&]ar\b/.test(location.search)) camera.open(false);
}
/** Extras: der 20er-Aufsatz und die Füße. foot: Nummer in D.FEET */
const EXTRAS = [{ type: D.LOW, w: 80, low: true, name: '+20 cm' }, ...[1, 2, 0].map(foot => ({ type: `fuss${foot}`, w: 80, foot, name: D.FEET[foot].name }))], isFoot = q => q.foot >= 0;
/** Reihe im Karussell: Die Eckstücke gibt es zweimal, mit Eckfeld und ohne */
const lane = () => S.row < 2 ? S.row : S.row === 2 ? 2 + S.direct : 4;
/** Platz des Moduls q in der Reihe, sonst der erste mit demselben Typ */
const seek = (q = {}) => { const l = car.list(), i = l.findIndex(k => k.type === q.type && k.w === q.w); return Math.max(0, i < 0 ? l.findIndex(k => k.type === q.type) : i); };
function fillCar(q) {
  const nooks = D.nookTypes(S.mat).map(([type, w, name]) => ({ type, w, name, nook: true, brief: type === 4 ? name : w === 40 ? T('Klein, mit Tür') : D.TYPES[type].name }));
  car.fill([...[80, 40].map(w => D.carouselTypes(w, S.mat).map(t => ({ type: t, w }))), nooks, nooks.map(q => ({ ...q, direct: true })), EXTRAS], S.mat); car.row = lane(); car.pos = car.target = seek(q); car.color(S.color);
}
// ---------- Einstieg ----------
let built, ready = false, revealed = false, begun = false; const done = new Promise(ok => { built = ok; });
/** Der Logo-Film läuft einmal je Besuch, während im Hintergrund die Szene entsteht. Geteilte Links gehen direkt zum Möbel. */
const film = !calm && !direct && !given && !broken && FILMS[innerWidth < innerHeight ? 'hoch' : 'quer'] && SimpliIntro.wanted() ? SimpliIntro.play({ base: 'intro/', text: { skip: T('Überspringen'), on: T('Ton an'), off: T('Ton aus') }, ready: done, onReveal() { revealed = true; begin(); }, onFlight(p) { if (dolly?.film) dolly.p = p; }, onEnd() { if (dolly?.film) dolly.p = 1; } }) : null;
/** Sobald Szene und Film so weit sind. Fehlt der Film oder wurde er übersprungen, fährt die Kamera allein. */
function begin() {
  if (!ready || film && !revealed || begun) return; begun = true; const ran = film && film.phase !== 'raus'; document.body.classList.remove('loading');
  if (dolly && ran) { dolly.film = true; document.body.classList.add('film'); $('#load').remove(); } else if (dolly) { if (film?.video.currentTime > .5) dolly.rate = 2.2; logoFlight(); }
  requestAnimationFrame(loop); if (!dolly) setTimeout(greet, calm ? 0 : 1400);
}
const span = (x, a, b) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** Einstieg von 0 bis 1: Die Kamera fährt aus einer Stadt aus Drahtregalen zurück und zieht dabei das Objektiv zu, das Hologramm sammelt sich,
 *  dann fliegen Bedienung und Module ein. Läuft davor der Logo-Film, gibt er p vor. */
function dollyTo(p) {
  const v = stage.view, a = 1 - span(p ** .8, 0, .93), b = 1 - span(p ** .85, .03, 1); v.fov = 30 + 58 * a; v.near = 1 + .9 * b * b; v.hold = p < 1; v.yaw = v.tyaw = -.47 - .95 * b; v.pitch = v.tpitch = .20 - .15 * b;
  holo.drive = p < 1 ? span(p, .10, .86) : null; if (p >= 1) holo.k = 1; holo.melt(span(p, .30, .98)); car.enter = p < 1 ? span(p, .42, 1.25) : Math.max(car.enter, .001);
}
function dollyStep(real) {
  if (!dolly) { if (car.enter < 1) car.enter = Math.min(1, car.enter + real * (landed ? .9 : 0)); return; }
  if (!dolly.film) { dolly.t += real * dolly.rate; dolly.p = Math.min(1, dolly.t / 3.3); } dollyTo(dolly.p); if (dolly.p >= 1) { dolly = null; holo.town = false; shine(.6); greet(); }
}
/** Ohne Film fliegt der Schriftzug vom Ladebild an seinen Platz in der Kopfzeile */
function logoFlight() {
  const a = $('#load b'), b = $('#logo b'), top = $('#top'); let x = top.offsetLeft + top.clientLeft, y = top.offsetTop + top.clientTop; for (let e = b; e && e !== top; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } $('#load').classList.add('go');
  const r = a.getBoundingClientRect(), s = b.offsetHeight / r.height, f = `translate(${x - r.left}px,${y - r.top}px) scale(${s})`; a.style.transformOrigin = '0 0'; $('#logo').style.opacity = 0;
  a.animate([{ transform: 'none', offset: 0 }, { transform: 'none', offset: .12, easing: 'cubic-bezier(.6,0,.1,1)' }, { transform: f }], { duration: 1750, fill: 'forwards' }).finished.catch(() => {}).then(() => { $('#logo').style.opacity = ''; $('#load').remove(); });
}
/** Das Modul in der Mitte des Karussells: { type, w, nook, name } */
const mod = () => car.list()[car.index()], type = () => mod().type, wNow = () => wid(mod()), nameOf = q => q.name || D.TYPES[q.type].name;

// ---------- Maße der freien Flächen ----------
let ratio = 0;
function measure() {
  const w = innerWidth, h = innerHeight, ph = !desk.matches, side = getComputedStyle($('#safe')), top = parseFloat(side.paddingTop) || 0, free = h - top - (parseFloat(side.paddingBottom) || 0), land = ph && w > h && h < 620;
  // Handy hoch: so hoch wie im Entwurf, mit Browserleisten, sehr niedrig
  const tier = !ph || land ? 0 : free >= 780 ? 1 : free >= 600 ? 2 : 3, inPhoto = S.room && !!S.photo; [1, 2, 3].forEach(k => document.body.classList.toggle('p' + k, k === tier)); document.body.classList.toggle('photo', inPhoto); document.body.classList.toggle('one', tier === 3 || tier > 0 && inPhoto || land && h < 325);
  const inn = S.room && !inPhoto, bar = $(inn ? '#rooms' : '#chip'); const r = $('#stage').getBoundingClientRect(), q = $('#car').getBoundingClientRect(), g = $('#ring').getBoundingClientRect(), o = S.finish ? g : q, short = q.height < 130;
  wide = ph && !land ? { x: 6, y: top + free * .13, w: w - 12, h: free * .72 } : ph ? { x: 24, y: 24, w: w - 48, h: h - 52 } : { x: w * .17, y: h * .16, w: w * .66, h: h * .60 };
  high = ph && !land ? { x: 16, y: top + free * .07, w: w - 32, h: free * .52 } : null;
  if (!ratio) ratio = Math.min(devicePixelRatio || 1, ph ? 2 : 1.75); if (w * h * ratio * ratio > 4.2e6) ratio = Math.sqrt(4.2e6 / (w * h));
  if (!shop?.covers) stage.resize(w, h, ratio); rect = { x: r.x, y: r.y, w: Math.max(40, r.width), h: Math.max(40, r.height) };
  // Zerlegt gehört die Fläche bis zur Teileliste ganz dem Möbel, im Fenster der Seite unten der Platz zwischen Überschrift und Text
  if (lent) { rect = { ...lent.rect }; spread(ph); } else if (S.explode) { const a = $('#parts').offsetTop - 16, t0 = land ? 46 : $('#chip').offsetTop + $('#chip').offsetHeight + (ph ? 10 : 16); rect = { x: ph ? land ? 20 : 12 : r.x - 70, y: t0, w: ph ? land ? rect.w + 30 : w - 24 : r.width + 140, h: Math.max(80, a - t0) }; spread(ph); }
  const unit = ph ? Math.min(short ? 96 : 150, q.height * (short ? .94 : .84)) : Math.min(180, q.width / 4.3);
  L = { cx: q.x + q.width / 2, y: ph ? q.y + (short ? q.height * .48 : unit * .47) : q.y + q.height * .47, unit, gap: unit * (ph ? .98 : 1.17), step: unit * (ph ? .64 : .86), rowGap: unit * (ph && !short ? .70 : 1.5), phone: ph, top: o.y - 6, bottom: o.y + o.height + (ph ? 0 : 20), left: o.x, right: o.right, box: { x: g.x, y: g.y, w: g.width, h: g.height }, lying: land, inn, under: bar.offsetTop + bar.offsetHeight, roof: ph && (inn || !land) ? bar.offsetTop + bar.offsetHeight + 20 : 24 };
  { const z = $('#rail'); L.see = !ph ? [$('#top').offsetLeft + 24, $('#top').offsetTop + $('#top').offsetHeight + 26, z.offsetLeft - 24, L.top + 34] : land ? [rect.x - 24, L.roof, rect.x + rect.w + 24, L.top + 34] : [-8, L.roof, w + 8, L.top + 34]; } // hier dürfen im Ausschnitt Punkte stehen
  if (shop?.on) shop.layout(); { const f = $('#fit').style; f.left = L.cx + 'px'; f.top = L.top - (ph ? 34 : 44) + 'px'; f.setProperty('--dip', L.bottom - L.top + 'px'); }
  // Foto: am Handy von der Kopfzeile bis zur Modulzeile, am PC über das ganze Fenster. Decke wird eher beschnitten als Boden.
  if (S.photo) { const full = !ph || land || S.clean, b = full ? h : $('#nav').offsetTop + 30, aw = land && !S.clean ? q.right : w, { w: pw, h: phh } = S.photo, k = Math.min(Math.max(aw / pw, b / phh), Math.min(aw / pw, b / phh) * 1.4), over = phh * k - b, r = S.prectT = { x: (aw - pw * k) / 2, y: 0, w: pw * k, h: phh * k, soft: full ? 1 : 64 }, foot = S.photo.foot && PL.toScreen(S.photo, r, ...S.photo.foot).y;
    r.y = over > 0 ? Math.max(-over, Math.min(-over * .62, foot ? L.top - 18 - foot : 0)) : -over / 2; S.prect ||= { ...r }; } // steht das Möbel an der Wand, bleibt es über den Modulen
}

// ---------- Zerlegen ----------
/** Seitlich und nach oben so weit auseinander, dass das Möbel die freie Fläche füllt */
function spread(ph) {
  const w = S.b[3] - S.b[0] - 0, h = S.b[4], x = ph ? .62 : 1, see = (w * (1 + .42 * x) + .69 * x) * .9 + .55 + S.L * .4, y = Math.max(1, Math.min(2.7, (see * rect.h / rect.w * .84 - h - .55) / (.34 * h))); S.sp = [x, y]; engine.x.set_spread(x, y);
}
const BIT = Object.fromEntries(PARTS.map((p, i) => [p, 1 << i])), bits_ = (...l) => l.reduce((n, k) => n | BIT[k], 0);
/** Artikel der Stückliste und welche Teile im 3D-Modell dazugehören */
const SORT = [[/^SIM(001[AB]?|00[2-5]|060|100)$/, bits_('base', 'seg40', 'seg20', 'cap')], [/^SIM007/, BIT.tube80], [/^SIM006/, BIT.tube40], [/^SIM(011|013|015)/, bits_('shelf80', 'back80')], [/^SIM(010|012|014)/, bits_('shelf40', 'back40', 'side')], [/^SIM032/, bits_('flap', 'flapup')], [/^SIM033/, BIT.flapup], [/^SIM018$/, bits_('drawh', 'drawf')], [/^SIM018-/, BIT.drawh], [/^SIM025/, BIT.drawf], [/^SIM019/, BIT.door], [/^SIM1000/, BIT.door], [/^SIM023/, BIT.wall], [/^SIM0(29|30)$/, 1 << 30]]; // das letzte Bit steht im Kern für die Füße
const CHROME = bits_('base', 'seg40', 'seg20', 'cap', 'tube80', 'tube40') | 1 << 30;
/** Größe einer Leiter im 3D-Modell, in Schritten von 20 cm. 21 und 22 sind die Aufsätze (src/engine/engine.cpp) */
const RUNGS = { SIM001: 2, SIM060: 3, SIM002: 4, SIM100: 5, SIM003: 6, SIM004: 8, SIM005: 10, SIM001A: 22 };
const TONE = { white: 0, grey: 1, blue: 2, yellow: 3, green: 4, orange: 5, red: 6 }, GLASS = { SIM012s: 3, SIM013: 3, SIM014: 1, SIM015: 1, SIM014K: 2, SIM015K: 2 };
let marked = null; const STEEL = 'linear-gradient(135deg,#f3f4f6,#8b9097 55%,#dfe2e6)';
/** Der Rand einer Leiste verläuft nur auf der Seite, auf der es noch weitergeht */
const STRIPS = ['#parts .row', '#swaps .row'], edges = row => { const l = row.scrollLeft, r = row.scrollWidth - row.clientWidth - l; row.style.setProperty('--fl', `${Math.max(0, Math.min(14, l))}px`); row.style.setProperty('--fr', `${Math.max(0, Math.min(26, r))}px`); };
function listParts() {
  const items = D.bom(S.d).items.map(q => { const t = TONE[q.id.split('-').pop()], g = GLASS[q.id]; return { ...q, mask: (SORT.find(([r]) => r.test(q.id)) || [0, 0])[1], color: t ?? RUNGS[q.id] ?? -1, mat: g ?? (t === undefined ? -1 : 0), look: t !== undefined ? D.COLORS[t].hex : g ? ['', '#cfd8dd', 'linear-gradient(135deg,#e8f1f6,#a9c0cc)', '#15171a'][g] : STEEL }; }), n = k => (k % 1 ? `${Math.floor(k) || ''}½` : k) + ' ×';
  const row = $('#parts .row'), key = items.map(q => q.id).join(), left = key === S.partKey ? row.scrollLeft : 0; S.partKey = key; S.items = items; if (marked && !items.some(q => q.id === marked)) marked = null;
  row.innerHTML = items.map(q => { const t = q.mask ? 'button' : 'span'; return `<${t}${q.mask ? ` data-part="${q.id}" aria-pressed="${q.id === marked}"` : ''}><i style="--c:${q.look}"></i><b>${n(q.quantity)} ${esc(T(q.name))}</b><small>${euro(q.total)}</small></${t}>`; }).join('') + D.asked(S.d).map(([name, k]) => `<span><i style="--c:${STEEL}"></i><b>${k} × ${esc(T(name))}</b><small>${T('auf Anfrage')}</small></span>`).join(''); row.scrollLeft = left; edges(row); say();
}
const say = () => { const q = S.items?.find(q => q.id === marked); $('#partSay').textContent = T(q ? q.name : 'Antippen zeigt dir, wo sie sitzen'); };
function markPart(id) { marked = marked === id ? null : id; audio.unlock(); audio.tick(); press($$('[data-part]'), e => e.dataset.part === marked); say(); const e = $(`[data-part="${marked}"]`); e?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); }

// ---------- Entwurf ändern ----------
/** Leere Bühne: Das Hologramm steht mittig und ist so groß wie das gewählte Modul */
const hollow = () => D.empty(S.d);
function vacant() { if (S.row > 1) { S.row = car.row = 0; } const w = wNow(); S.x0 = -w / 2; S.b = [-w / 2, 0, -Z, w / 2, Y0 + H, Z]; S.wings = [0, 0]; S.outs = [false, false]; S.L = S.z = 0; stage.plots = [[-w / 2, w / 2, -Z, Z]]; S.open.clear(); level(null); if (S.room || S.dims || S.explode) S.room = S.dims = S.explode = false; }
const blocked = () => hollow() && (toast(T('Setz zuerst dein erstes Modul')), true);
const wid = q => q.w === 80 ? W80 : W40, colX = c => S.d.cols.slice(0, c).reduce((x, q) => x + wid(q), S.x0), wOf = c => wid(S.d.cols[c]);
/** Die Reihen des Möbels um seine Ecken (chain.js), neu gerechnet nur, wenn sich Breiten, Ecken oder der Standort ändern */
let rowKey = '', rowList = []; const lines = () => { const k = S.x0 + S.d.cols.map(q => `${q.w}${q.k || ''}${q.j ?? ''}`).join(); if (k !== rowKey) { rowKey = k; rowList = runs(S.d, S.x0); } return rowList; };
/** Nummer der Reihe einer Spalte: 0 Grundreihe, 1, 2 … rechts davon, -1, -2 … links. arm: die Reihe mit dieser Nummer, turnOf: ihre Vierteldrehungen */
const wing = c => runOf(lines(), c) - lines().base, arm = f => lines()[lines().base + f] || lines()[lines().base], turnOf = c => arm(wing(c)).t;
/** Höchstens zwei Ecken, beide in dieselbe Richtung: Dann ist außen um das Möbel Platz für die Maße jeder Reihe */
const plain = () => { const C = cuts(S.d); return C.length < 3 && (C.length < 2 || C[0].out === C[1].out); };
/** Punkt aus der abgewickelten Reihe in den Raum: x längs der Spalten, z nach vorn aus dem Fach heraus */
const at = (c, x, y, z = 0) => { const [a, b] = place(arm(wing(c)), x, z); return [a, y, b]; };
/** Reihe f bis zur Außenkante ihrer Ecken: mit den Eckfeldern, in die sie hineinreicht, und ohne Eckfeld mit der Tiefe des Schenkels, an den sie stößt. Spalten, Leiterpunkte in der Abwicklung und Länge in cm */
const stretch = f => { const R = lines(), C = cuts(S.d), i = R.base + f, w = R[i], [a, b] = into(R, C, i), butt = (k, c) => k?.field < 0 && hanging(k) === c ? [{ w: 40, cells: [] }] : [], s = butt(C[i - 1], w.from), e = butt(C[i], w.to - 1), q = [...s, ...S.d.cols.slice(w.from - !!a, w.to + !!b), ...e]; let x = w.X - a - s.length * W40; return { w, q, xs: [x, ...q.map(c => x += wid(c))], sum: q.reduce((n, c) => n + c.w, 0) }; };
/** Wohin die Reihen schauen: 0 nach vorn, 1 nach links, 2 nach hinten, 3 nach rechts */
const turns = () => lines().map(w => w.t);
/** Eckmöbel von der offenen Seite und etwas von oben zeigen */
function look() {
  if (!D.bent(S.d)) return; if (S.look === 'front') level(null); // von vorn stünde der neue Flügel nur als Kante da
  const v = stage.view, T = turns(), u = T.includes(2) || T.includes(1) && T.includes(3), a = S.look ? S.from : [v.tyaw, v.tpitch], s = u ? Math.sign(a[0]) || -1 : T.includes(1) ? -1 : 1, b = [s * Math.min(u ? .30 : .62, Math.max(u ? .14 : .32, s * a[0])), Math.max(u ? .56 : .42, a[1])];
  if (S.look) S.from = b; else [v.tyaw, v.tpitch] = b; vyaw = 0; sweepT = s * (u ? .22 : .30);
}
// ---------- Von vorn und von oben, ohne Fluchten wie auf einer Zeichnung ----------
/** Wie gerade das Bild schon ist, von 0 (räumlich) bis 1. TOP liegt knapp unter 90 Grad, damit die Kamera weiß, wo hinten ist. TURN: So steht die Kamera vor einer Reihe, je nach deren Vierteldrehungen */
let flat = 0; const TOP = 1.5693, TURN = [0, -Math.PI / 2, Math.PI, Math.PI / 2];
/** Reihen, die sich von vorn ansehen lassen: erst die Grundreihe, dann nach rechts weiter, dann nach links */
const faces = () => lines().map((_, i) => i - lines().base).sort((a, b) => (a < 0) - (b < 0) || Math.abs(a) - Math.abs(b));
/** Kamera vor die Reihe f. Weiter hinten im Verlauf geht es auf dem kürzeren Weg herum. */
const facing = f => { const v = stage.view, a = TURN[arm(f).t]; v.tyaw = Math.abs(f) < 2 ? a : a + Math.round((v.tyaw - a) / (2 * Math.PI)) * 2 * Math.PI; unwind(); };
const FACE = f => { const n = f < 0 ? lines().base : lines().length - 1 - lines().base, k = Math.abs(f); return !f ? T('Die Reihe von vorn') : n > 1 ? f < 0 ? T`Der ${k}. Flügel links von vorn` : T`Der ${k}. Flügel rechts von vorn` : f < 0 ? T('Der linke Flügel von vorn') : T('Der rechte Flügel von vorn'); };
/** k: 'front', 'top' oder null für räumlich. Noch einmal „Vorn“ zeigt bei Eckmöbeln erst die Flügel, dann geht es zurück. */
function level(k) {
  const v = stage.view, was = S.look; if (!k && !was) return; if (!was) S.from = [v.tyaw, v.tpitch];
  if (k && k === was) { const f = faces(), n = k === 'front' && f[f.indexOf(S.face) + 1]; if (n) S.face = n; else k = null; } else S.face = 0;
  S.look = k; vyaw = 0; S.focus = null; if (k === 'front') { facing(S.face); v.tpitch = 0; } else [v.tyaw, v.tpitch] = k ? [0, TOP] : S.from;
}
function show(k) { if (blocked()) return; release(); audio.unlock(); level(k); audio.whoosh(!!S.look, .08); if (S.look === 'front' && S.L) toast(FACE(S.face)); refresh(); }
/** Punkte an Seiten, die gerade wegschauen, lägen von vorn alle übereinander */
const turned = p => S.look === 'front' && !p.side && p.kind !== 'first' && p.kind !== 'foot' && wing(p.kind === 'left' ? 0 : p.kind === 'right' ? S.d.cols.length - 1 : p.c) !== S.face;
const levelY = r => base(S.d) + r * H, cellAt = ({ r, c }) => S.d.cols[c].cells[r];
/** Hülle eines Moduls im Raum, mit Rand: [min, max] */
const cellBox = ({ r, c }, pad) => { const a = at(c, colX(c), levelY(r), -Z), b = at(c, colX(c) + wOf(c), levelY(r) + tall(cellAt({ r, c })), Z + .015); return [0, 1, 2].map(i => Math.min(a[i], b[i]) - pad).concat([0, 1, 2].map(i => Math.max(a[i], b[i]) + pad)); };
/** Wer hinter dem Möbel steht, wird zum Verbinden nach vorn geholt, außer er baut gerade an einer Reihe, die nach hinten schaut */
const front = c => { const v = stage.view; if (!S.look && Math.abs(v.tyaw) > 1.2 && !(c >= 0 && turnOf(c) === 2)) v.tyaw = Math.sign(v.tyaw) * .47; vyaw = 0; };
function remember() { S.past.push({ c: D.encode(S.d), x0: S.x0 }); if (S.past.length > 80) S.past.shift(); S.next = []; }
/** Mittlere Farbe einer Spalte, damit sie im Zimmer auf Wand und Boden abfärbt */
const toneOf = q => { const o = [0, 0, 0]; q.cells.forEach(m => { const h = parseInt(D.COLORS[m.c].hex.slice(1), 16); [h >> 16, h >> 8 & 255, h & 255].forEach((v, i) => { o[i] += (v / 255) ** 2.2 / q.cells.length * .62; }); }); return o; };
/** mode wie im Kern. Haben sich die Füße geändert, hebt das Möbel kurz ab und der Wechsel läuft von der angetippten Leiter aus durch. */
function apply(mode, r = 0, c = 0) {
  const R = lines(), z = R[R.base].z, dz = z - S.z, B = hull(R); S.z = z; // Eine Reihe nach hinten schiebt die Grundreihe nach vorn. Im Studio merkt das niemand, weil die Kamera mitgeht, im Zimmer rückt das Möbel von der Wand ab
  if (Math.abs(dz) > 1e-6 && !(mode & 1)) { const still = !S.room; engine.x.shift_all(0, dz, still ? 1 : 0); if (still) { stage.move(dz); engine.io[2] += dz; } }
  engine.setGrid(S.d, S.x0, calm || mode === 3 ? null : [S.footAt ?? (S.b ? (S.b[0] + S.b[3]) / 2 : 0), Z, 4.5]); S.footAt = null; engine.x.rebuild(mode, r, c); engine.x.bounds(); S.b = [...engine.io.subarray(0, 6)]; S.L = engine.io[9]; const edge = (t, i) => R.map(w => w.t === t ? plot(w) : null).filter(q => q && (i ? q[1] > B[1] - .01 : q[0] < B[0] + .01)); S.wings = [3, 1].map((t, i) => Math.max(0, ...edge(t, i).map(q => q[3] - Z))); S.outs = [1, 3].map((t, i) => edge(t, i).length > 0); settled = false; stage.plots = plots(S.d, S.x0);
   stage.solids = solids(S.d, S.x0).map(q => [...q.slice(0, 5), toneOf(S.d.cols[q[5]])]); if (lent) return; const code = D.encode(S.d); if (!code) vacant(); else store.set('last', code); if (linked && ready) try { window.history.replaceState(null, '', location.pathname + location.search + (code && '#m-' + code)); } catch { linked = false; } store.set('cart', S.parked); } // wer über einen Link kam, findet nach dem Neuladen seinen Umbau wieder
/** Hülle des Möbels für Kamera, Licht und Zimmer: Kasten, Tiefe über eine Reihe hinaus, Mitte in der Tiefe, wie weit links und rechts eine Reihe mit dem Rücken zur Wand steht, Standort der Grundreihe, ob links und rechts Fronten nach außen schauen */
const hullNow = () => [...S.b, S.L, S.L ? (S.b[2] + S.b[5]) / 2 : 0, ...S.wings, S.z, ...S.outs];
function release() { if (S.hold) { S.hold = false; holdUntil = 0; } }
function opens() { engine.x.clear_open(); for (const k of S.open) { const [r, c] = k.split(' '); const m = S.d.cols[c]?.cells[r]; if (m && D.hasFront(m.t)) engine.x.set_open(+r, +c, 1); else S.open.delete(k); } }
const moveOpen = f => { S.open = new Set([...S.open].map(k => f(...k.split(' ').map(Number))).filter(Boolean)); opens(); };

/** Punkt p = {kind:'left'|'right'|'top', c}, bei Eckstücken dazu side: 1 rechts, 2 links, und out: Die Ecke geht nach außen. Das Modul landet genau dort. */
function connect(p) {
  if (!p) return toast(S.row === 3 ? noExtra() : S.d.cols.length > D.MAX_COLS - (S.row === 2 && !S.direct ? 2 : 1) ? T`Mehr als ${D.MAX_COLS} Spalten gehen nicht` : S.row === 2 ? S.direct && mod().w === 40 ? T('Ohne Eckfeld braucht die Ecke ein 80er ohne Klappe und Schublade') : !D.bent(S.d) && S.d.cols.length > 12 ? T('Mit einer Ecke hat jede Reihe höchstens 12 Spalten') : T('Hier passt keine Ecke mehr') : T('Hier passt kein Modul mehr')); if (!allowed(p)) return; if (mod().nook) return connectNook(p); if (isFoot(mod())) return connectFoot(p); release(); if (S.explode) toggleView('explode'); audio.unlock(); remember(); select(null); setHot(null);
  const m = p.kind === 'top' && S.d.cols[p.c].k ? { t: 4, c: S.color, m: 0 } : { t: type(), c: S.color, m: S.mat }; let r = 0, c;
  if (p.kind === 'first') { c = 0; S.x0 = -wNow() / 2; S.d.cols.push({ w: mod().w, cells: [m] }); } else if (p.kind === 'top') { c = p.c; r = D.stack(S.d.cols[c], m); trim(c); } else if (p.kind === 'left') { c = 0; S.d.cols.unshift({ w: mod().w, cells: [m] }); S.x0 -= wNow(); engine.x.shift_open(0, 1); moveOpen((a, b) => `${a} ${b + 1}`); } else { c = S.d.cols.push({ w: mod().w, cells: [m] }) - 1; }
  fly(r, c, p.kind === 'left');
}
function fly(r, c, left, nook = 0, out = false) {
  car.origin(engine.io, nook && [left ? -1 : 1, out ? -1 : 1]); engine.io[8] = nook; apply(0, r, c); stage.rise(car.away, S.b); opens(); S.adding++; S.picked = true; S.bought = false; audio.whoosh(true, .18); navigator.vibrate?.(12);
  S.cell = { r, c }; S.focus = null; air = 0; skip = false; front(c); if (S.bullet) { sweepT = left ? -.62 : .62; if (Math.abs(stage.view.tyaw + sweepT) > 1.15) sweepT *= -1; punch = 1; }
  if (nook) look(); else if (S.look === 'front' && wing(c) !== S.face) { S.face = wing(c); facing(S.face); } follow(r, c); refresh();
}
/** Andere Füße: immer am ganzen Möbel, der Wechsel beginnt an der angetippten Leiter */
function connectFoot(p) {
  const q = mod(); release(); if (S.explode) toggleView('explode'); audio.unlock(); remember(); select(null); setHot(null); car.origin(engine.io); if (q.foot) S.d.foot = q.foot; else delete S.d.foot; S.footAt = colX(p.c); S.picked = true; S.bought = false;
  audio.whoosh(true, .10); navigator.vibrate?.(12); front(); apply(2); refresh(); status(T`${q.name} montiert`); setTimeout(refresh, 2200);
}
/** Nach einem Umbau an Spalte c: Aufsätze, die nicht mehr passen, gehen weg */
function trim(c) { const gone = D.tidy(S.d); D.mend(S.d); if (gone.length) toast(gone.some(i => i !== c) ? T('Neben einer höheren Leiter geht kein Aufsatz') : T('Den Aufsatz gibt es nur bei 60 cm und 1 m')); }
/** Passt dieses Extra gerade irgendwo? */
const fits = q => isFoot(q) ? !D.bent(S.d) && q.foot !== (S.d.foot || 0) : D.lowSpots(S.d).length > 0;
/** Warum das gewählte Extra gerade nirgends passt */
const noExtra = () => { const q = mod(); if (isFoot(q)) return D.bent(S.d) && q.foot ? BLACK : T`${q.name} sind schon dran`; const l = S.d.cols.filter(c => !c.k); return l.every(c => D.own(c) > 2) ? T('Den Aufsatz gibt es nur auf 40 und 80 cm Höhe') : l.some(c => !D.lifted(c) && D.own(c) < 3) ? T('Neben einer höheren Leiter geht kein Aufsatz') : T('Mehr Aufsätze passen hier nicht'); };
/** Blättert jemand zu einem Extra, das nirgends passt, steht der Grund dabei */
const why = () => { if (S.row === 3 && !S.pts.length) toast(noExtra()); }, BLACK = T('Mit Ecke gibt es nur die schwarzen Füße');
/** Entwurf mit dem gewählten Eckstück an Punkt p: Eckfeld plus Flügel, ohne Eckfeld nur der Flügel. Dann trägt ein 80er die Ecke: möglichst das, was schon dasteht. Darf es das nicht, trägt das neue und ist gleich so hoch wie sein Nachbar.
 *  Stoßen dort Griffe zusammen, bleibt das neue Fach offen (Originalregel). */
function nook(p) {
  const q = mod(), left = p.side === 2, top = p.kind === 'top', field = () => ({ t: 4, c: S.color, m: 0 });
  for (const t of q.type === 4 ? [4] : [q.type, 4]) for (const far of top ? [!!p.far] : q.direct && q.w === 80 ? [false, true] : [false]) {
    const d = D.clone(S.d), m = { t: left ? D.flip(t) : t, c: S.color, m: S.mat }; let gone = []; delete d.foot;
    if (top) { const k = d.cols[p.c], w = d.cols[p.c + (left ? -1 : 1)]; if (!far && D.own(k) === D.own(w)) D.stack(k, field()); D.stack(w, m); } // steht das Eckfeld oder das tragende Modul auf dieser Ebene schon, kommt nur der Flügel dazu
    else {
      const open = (left ? d.cols[0] : d.cols.at(-1)).cells.filter(m => m.t !== D.LOW).map(field), more = q.direct ? [{ w: q.w, j: (p.out ? 1 : 0) | (far ? 2 : 0) | (left ? 4 : 0), cells: far ? [m, ...open.slice(1)] : [m] }] : [{ w: 40, k: left ? p.out ? 'L' : 'l' : p.out ? 'R' : true, cells: open }, { w: q.w, cells: [m] }];
      left ? d.cols.unshift(...more.reverse()) : d.cols.push(...more);
    }
    if (top || q.direct) gone = D.tidy(d); if (D.valid(d) && D.roomy(d)) return { d, open: t !== q.type, gone, far };
  } return null;
}
function connectNook(p) {
  const n = nook(p), left = p.side === 2, top = p.kind === 'top', plus = mod().direct ? 1 : 2; if (n.open) toast(T('An der Ecke bleibt das Fach offen, damit sich die Griffe nicht stoßen')); else if (S.d.foot) toast(BLACK); else if (n.gone.length) toast(n.far ? T('An dieser Seite der Ecke geht kein Aufsatz') : T('Neben einer höheren Leiter geht kein Aufsatz'));
  release(); if (S.explode) toggleView('explode'); audio.unlock(); remember(); select(null); setHot(null); S.d = n.d; if (left && !top) { S.x0 -= (plus - 1) * W40 + wNow(); engine.x.shift_open(0, plus); moveOpen((a, b) => `${a} ${b + plus}`); }
  const c = top ? p.c + (left ? -1 : 1) : left ? 0 : S.d.cols.length - 1; fly(top ? D.own(S.d.cols[c]) - 1 : 0, c, left, p.side, p.out);
}
/** Darf das Möbel nach der Änderung f so stehen? Prüft gegen die Originalregeln. mend: An einem direkten Eckanschluss darf dafür das andere Modul tragen. */
const could = (f, mend) => { if (!D.bent(S.d)) return true; const d = D.clone(S.d); f(d); D.tidy(d); if (mend) D.mend(d); return D.valid(d) && D.roomy(d); };
/** Direkter Eckanschluss an Spalte c, falls es dort einen gibt. bears: Diese Spalte trägt ihn. */
const joint = c => { const k = cuts(S.d).find(k => k.field < 0 && (k.b === c || k.b - 1 === c)); return k && { bears: hanging(k) !== c }; };
function allowed(p) {
  if (!p) return false; if (hollow()) return p.kind === 'first' && !mod().nook; const q = mod();
  if (isFoot(q)) return p.kind === 'foot' && fits(q);
  if (q.low) return p.kind === 'top' && !D.lifted(S.d.cols[p.c]) && D.fitsLow(S.d, p.c);
  if (q.nook) { // Ecke: an ein freies Ende oder als weitere Ebene auf eine vorhandene Ecke
    if (!p.side) return false; if (p.kind === 'top') { const w = S.d.cols[p.c + (p.side === 2 ? -1 : 1)], n = D.own(w); if (w.w !== q.w || !p.far && n > D.own(S.d.cols[p.c]) || n >= D.MAX_ROWS) return false; } else if (S.d.cols.length > D.MAX_COLS - (q.direct ? 1 : 2)) return false;
    const n = nook(p); p.far = !!n?.far; return !!n;
  }
  if (p.kind === 'top' && D.bent(S.d) && !could(d => { const q = d.cols[p.c]; D.stack(q, q.k ? { t: 4, c: S.color, m: 0 } : { t: type(), c: S.color, m: S.mat }); })) return false;
  return p.kind === 'top' ? (S.d.cols[p.c].k || S.d.cols[p.c].w === q.w) && D.own(S.d.cols[p.c]) < D.MAX_ROWS : S.d.cols.length < D.MAX_COLS && could(d => { const n = { w: q.w, cells: [{ t: type(), c: S.color, m: S.mat }] }; p.kind === 'left' ? d.cols.unshift(n) : d.cols.push(n); });
}
function sockets() {
  if (hollow()) return [{ kind: 'first' }].filter(allowed); if (mod().nook) return [{ kind: 'left', side: 2 }, ...cuts(S.d).filter(k => k.field < 0 === !!mod().direct).map(k => ({ kind: 'top', c: k.field < 0 ? k.left ? k.b : k.b - 1 : k.field, side: k.left ? 2 : 1, out: k.out, far: k.far })), { kind: 'right', side: 1 }, { kind: 'left', side: 2, out: true }, { kind: 'right', side: 1, out: true }].filter(allowed); // jedes freie Ende kann nach innen oder nach außen abbiegen
  if (isFoot(mod())) { const n = S.d.cols.length, m = Math.min(n, 4); return Array.from({ length: m + 1 }, (_, i) => ({ kind: 'foot', c: Math.round(i * n / m) })).filter(allowed); } // c: Leiter von links, bei breiten Möbeln nicht jede
  return [{ kind: 'left' }, ...S.d.cols.map((_, c) => ({ kind: 'top', c })), { kind: 'right' }].filter(allowed);
}
function socketBox(p) {
  if (p.kind === 'first') { const y = Y0 + H / 2; return { x: 0, y, z: 0, e: 0, h: H, w: wNow(), turn: 0, dock: { x: 0, y, z: 0, turn: 0 } }; }
  if (p.kind === 'foot') { const x = colX(p.c), y = stage.footGeometry(mod().foot).mid; return { x, y, z: Z, e: 0, h: .07, w: .07, turn: 0, dock: { x, y, z: Z, turn: 0 } }; }
  const n = S.d.cols.length, top = p.kind === 'top', left = p.kind === 'left', r = top ? D.own(S.d.cols[p.side ? p.c + (p.side === 2 ? -1 : 1) : p.c]) : 0, h = mod().low ? H20 : H, y = levelY(r) + h / 2; let w = wNow();
  if (p.side && mod().direct) { // Ohne Eckfeld stößt der Flügel vor oder hinter das tragende Modul. Trägt das neue, steht es quer neben dem alten.
    const s = p.side === 2 ? 1 : -1, o = p.out ? -1 : 1, f = p.far ? -1 : 1, c = top ? p.c : left ? 0 : n - 1, k = p.far && !top ? D.own(S.d.cols[c]) : 1, x = colX(s > 0 ? c : c + 1) + s * f * Z, z = o * (w / 2 + f * Z), a = at(c, x, y, z), b = at(c, x + s * .185, y, z - o * Z), t = turnOf(c);
    return { x: a[0], y: y + (k - 1) * H / 2, z: a[2], e: 0, h: h + (k - 1) * H, w, turn: t + 1, dock: { x: b[0], y, z: b[2], turn: t, mirror: s > 0 } };
  }
  if (p.side) { const s = p.side === 2 ? 1 : -1, c = top ? p.c : left ? 0 : n - 1, x = top ? colX(p.c) + W40 / 2 : left ? S.x0 - W40 / 2 : colX(n) + W40 / 2, z = (p.out ? -1 : 1) * w / 2, a = at(c, x, y, z), b = at(c, x + s * W80 / 2, y, z), t = turnOf(c); return { x: a[0], y, z: a[2], e: 0, h, w: w + W40, turn: t + 1, dock: { x: b[0], y, z: b[2], turn: t, mirror: s > 0 } }; } // Eckfeld und Flügel bilden zusammen einen Kasten nach vorn oder nach hinten
  const c = top ? p.c : left ? 0 : n - 1; if (top) w = wOf(c); const [x, , z] = at(c, left ? S.x0 - w / 2 : top ? colX(c) + w / 2 : colX(n) + w / 2, y), turn = turnOf(c), e = top && D.lifted(S.d.cols[c]) ? H20 : 0; return { x, y, z, e, h, w, turn, dock: { x, y: y + (r < 2 ? e * .5 : 0), z, turn } }; // e: Aufsatz über dem Punkt. Auf 1 m geht er weg, das Modul sitzt dann genau dort
}
function remove(r, c) {
  const col = S.d.cols[c], cap = col.cells[r].t === D.LOW; if (!cap && D.count(S.d) === 1) { load(D.EMPTY()); return; } // das letzte Modul: zurück zum Hologramm
  if (!cap && r < D.own(col) - 1) return toast(T('Nimm zuerst das Modul darüber weg'));
  const last = !cap && r === 0, side = wing(c), w = wOf(c), i = lines().base + side, mates = S.d.cols.filter((q, j) => !q.k && wing(j) === side).length;
  if (last && D.bent(S.d) && (col.k || mates === 1 && (!side || i > 0 && i < lines().length - 1))) return toast(T('Die Ecke braucht auf beiden Seiten ein Modul'));
  const cut = d => { const q = d.cols[c]; q.cells.splice(r, 1); if (!last) return; if (q.j !== undefined && mates > 1) d.cols[c + (q.j & 4 ? -1 : 1)].j = q.j; d.cols.splice(c, 1); delete d.cols[0].k; delete d.cols.at(-1).k; }; if (!could(cut, true)) return toast(T('Hier hält das Modul die Ecke')); // ohne Flügel ist das Eckfeld wieder ein gewöhnliches Fach, ein direkter Anschluss geht auf die nächste Spalte über
  remember(); select(null); S.open.delete(`${r} ${c}`); engine.x.set_open(r, c, 0); cut(S.d); trim(c);
  if (last) { if (side < 0 || c === 0) S.x0 += w; if (side || c) engine.x.shift_from(c, -w); engine.x.shift_open(c, -1); moveOpen((a, b) => b === c ? null : `${a} ${b > c ? b - 1 : b}`); }
  audio.whoosh(false); apply(2); opens(); refresh();
}
/** Tauschen: Statt des Karussells steht unten, was an die gewählte Stelle passt. Jeder Tipp setzt es gleich ein, das Möbel bleibt dabei im Blick. */
let swapKey = '', swapList = [], swapRow = '', swapAt = ''; const choices = () => { const s = S.sel, k = s && `${D.encode(S.d)} ${s.r} ${s.c}`; if (k && k !== swapKey) { swapKey = k; swapList = D.swaps(S.d, s.r, s.c); } return s ? swapList : []; };
const tuning = () => S.tune && S.room && !!S.photo && L.phone; // am Handy nimmt „Anpassen“ den Platz der Modulauswahl ein
function swapping(on) {
  if (on) finishing(false);
  const l = on ? choices() : [], was = S.swap; S.swap = l.length > 1; document.body.classList.toggle('swap', S.swap); $('#swaps').inert = !S.swap; if (S.swap && L.phone && S.tune) { S.tune = false; $('#tuneBox').hidden = true; press([$('#tune')], () => false); } $('#nav').inert = S.swap || S.explode || tuning(); if (was && !S.swap) popover(); if (!S.swap) return;
  const q = S.d.cols[S.sel.c], m = cellAt(S.sel), row = $('#swaps .row'), key = l.map(v => v[0]).join(), fresh = key !== swapRow; // solange dieselben Module zur Wahl stehen, bleiben die Kacheln stehen
  if (fresh) { swapRow = key; row.innerHTML = l.map(([t]) => `<button data-t="${t}"><canvas width="0" height="0" aria-hidden="true"></canvas><b>${fold(D.TYPES[t].name)}</b><small></small></button>`).join(''); row.scrollLeft = 0; $('#swaps').style.setProperty('--n', l.length); }
  const tiles = [...row.children]; tiles.forEach((b, i) => { const [t, x] = l[i], here = t === m.t; b.setAttribute('aria-pressed', here); b.lastChild.textContent = here ? T('aktuell') : x ? `${x < 0 ? '−' : '+'}${euro(Math.abs(x))}` : T('gleicher Preis'); });
  $('#swaps span').textContent = l.length < D.carouselTypes(q.w, m.m).length ? T('passend zur Ecke') : T('Preisunterschied');
  shop.fill(tiles.map((b, i) => [b.firstChild, { code: `${q.w === 80 ? 'A' : 'B'}${l[i][0].toString(16)}${m.c}${m.m}`, open: D.hasFront(l[i][0]) ? .5 : 0 }]), 264, 184);
  const at = `${S.sel.r} ${S.sel.c} ${m.t}`; if (fresh || !was || at !== swapAt) $('#swaps [aria-pressed=true]').scrollIntoView({ block: 'nearest', inline: 'center', behavior: fresh || !was || calm ? 'auto' : 'smooth' }); swapAt = at; edges(row); if (!was) popover();
}
function swap(t) {
  const { r, c } = S.sel, m = cellAt(S.sel); if (m.t === t) return; release(); audio.unlock(); remember(); m.t = t; D.mend(S.d); S.open.delete(`${r} ${c}`); opens(); audio.whoosh(); navigator.vibrate?.(10); S.bought = false; apply(2); refresh();
}
/** Mit den Pfeiltasten ein Modul nach dem anderen ausprobieren */
function swapNext(n) { const l = choices(), i = l.findIndex(([t]) => t === cellAt(S.sel).t), [t] = l[(i + n + l.length) % l.length]; swap(t); }
/** Eine fertige Spalte auf die andere Breite umschalten. Wer gleich wieder zurückschaltet, bekommt seine Module unverändert zurück. */
function widen(r, c) {
  const q = S.d.cols[c], was = wid(q), p = D.decode(S.past.at(-1)?.c || ''), back = p?.cols[c] && p.cols[c].w !== q.w && D.encode({ ...p, cols: p.cols.map((k, i) => i === c ? q : k) }) === D.encode(S.d);
  if (!could(d => D.widen(d, c), true)) return toast(joint(c) ? T('Ohne Eckfeld braucht die Ecke hier ein 80er') : T('Zwischen den beiden Ecken müssen es 80 cm bleiben'));
  release(); audio.unlock(); remember(); const made = back ? [] : D.widen(S.d, c); if (back) S.d.cols[c] = p.cols[c]; else D.mend(S.d); const w = S.d.cols[c].w, dx = wOf(c) - was, lost = made.find(([t]) => t < 9);
  S.open.forEach(k => { if (+k.split(' ')[1] === c) S.open.delete(k); }); if (wing(c) < 0) S.x0 -= dx; engine.x.shift_from(c, dx); audio.whoosh(w > 40); navigator.vibrate?.(12); apply(2); opens(); S.bought = false; refresh(); select({ r, c }); status(T`${w} cm breit`); setTimeout(refresh, 2200);
  if (lost) toast(T`„${D.TYPES[lost[0]].name}“ gibt es nur in 80 cm. Hier sitzt jetzt „${D.TYPES[lost[1]].name}“.`);
}
function toggleOpen(r, c) { release(); const k = `${r} ${c}`; S.open.has(k) ? S.open.delete(k) : S.open.add(k); engine.x.set_open(r, c, S.open.has(k) ? 1 : 0); audio.whoosh(S.open.has(k), .07); popover(); }
function history(a, b) { const h = a.pop(), s = (S.swap || S.finish) && S.sel; if (!h) return; if (S.finish) S.finish.kept = false, S.finish.due = 0; b.push({ c: D.encode(S.d), x0: S.x0 }); S.d = h.c ? D.decode(h.c) : D.EMPTY(); holo.fast = !hollow(); S.x0 = h.x0; select(s && S.d.cols[s.c]?.cells[s.r] ? s : null); S.open.clear(); opens(); match(); audio.whoosh(false); apply(2); refresh(); }
function load(d) { release(); remember(); whole(false); level(null); S.d = d; S.x0 = centre(d); match(); look(); S.open.clear(); opens(); select(null); holo.fast = !hollow(); apply(hollow() ? 2 : 1); audio.whoosh(!hollow()); refresh(); }
/** Neu starten: leere Bühne mit Hologramm. „Zurück“ holt das Möbel wieder. */
const single = () => ({ cols: [{ w: 80, cells: [{ t: 4, c: S.color, m: 0 }] }] });
function restart() {
  audio.unlock(); if (hollow()) return toast(T('Schon am Anfang. Setz dein erstes Modul auf das Hologramm.'));
  if (S.explode) toggleView('explode'); S.dims = false; S.look = S.focus = null; Object.assign(stage.view, { tzoom: 1, tyaw: -.47, tpitch: .20 }); vyaw = 0; load(D.EMPTY()); S.picked = false; refresh(); toast(T('Neu gestartet. „Zurück“ holt dein Möbel wieder.'));
}
/** Ist das Möbel einfarbig, liegen auch die nächsten Module in dieser Farbe bereit */
function match() { const c = new Set(S.d.cols.flatMap(q => q.cells.filter(m => !m.m).map(m => m.c))); if (c.size === 1 && !c.has(S.color)) { S.color = [...c][0]; car?.color(S.color); } }
/** Farbleiste im Shop: färbt alle Kacheln */
function setColor(i) { audio.unlock(); audio.tick(); shop.setColor(i, $(`#colors [data-c="${i}"]`)); refresh(); }

// ---------- Material und Farbe: ein Knopf, daraus springt ein Ring aus echten Farbmustern (ring.js) ----------
/** Farbprobe: Steht das Karussell zum ersten Mal frei, geht das vordere Modul einmal durch alle Farben. Im selben Takt klappt auf dem Knopf „Farben“ der Fächer auf (faecher.js). So merkt man sofort, dass es Farben gibt, und wo.
 *  trial: 1 steht noch aus, 2 läuft, 0 vorbei. nudge: So oft meldet sich der Fächer noch, wenn ein Modul sitzt oder ausgewählt wird, bis ihn jemand benutzt */
let fan, trial = +!calm, trialAt = 0, nudge = 5; const beckon = () => { if (nudge-- > 0) fan.wink(); };
const vacantStage = () => !still() && !dolly && !intro && settled && car.enter >= 1 && car.fade < .05 && !S.room && !shop.on && !page.on && !tour.on && !$('#dlg').open;
function tryColors(stop) {
  if (stop || trial === 1 && (S.mat || S.row === 3)) { trial = 0; car.parade(); return fan.open(); } if (trial === 2) return;
  if (!vacantStage()) trialAt = clock + .35; else if (clock > trialAt) { trial = 2; fan.fold(); car.parade(others(S.color), i => { if (i >= 0) return fan.deal(i); trial = 0; fan.open(); }); }
}
/** Jede Ausführung einmal: die sieben Farben in Metall, dahinter die drei Gläser */
const FINISH = [...D.COLORS.map((q, c) => ({ c, m: 0, name: q.name })), ...D.MATERIALS.slice(1).map((q, i) => ({ c: -1, m: i + 1, name: q.name }))];
/** Was gerade gilt: für das gewählte Modul, sonst für das nächste */
const wears = () => { const m = S.sel && cellAt(S.sel), g = m ? m.m : S.mat; return g ? D.COLORS.length - 1 + g : m ? m.c : S.color; };
/** Welches Karussell unten steht */
const deck = () => S.finish ? tones : car;
/** Hell oder dunkel. Solange man Farben wählt, ist es Tag, sonst sieht Blau nachts aus wie Schwarz. Der Schalter oben gilt so lange nur für die Auswahl. */
const bright = () => S.finish && !inPhoto() ? S.finish.day : S.day;
/** Was zur Wahl steht: für das gewählte Modul, sonst für das, das gerade im Karussell steht. Glas gibt es nur für offene Fächer, das Eckfeld nur aus Metall. */
function dress() {
  const F = S.finish, s = S.sel, col = s && S.d.cols[s.c], q = s ? null : mod(), t = s ? cellAt(s).t : isFoot(q) ? 4 : q.type, w = s ? col.w : isFoot(q) ? 80 : q.w, low = t === D.LOW, glass = low || D.carouselTypes(w, 1).includes(t), all = !s || glass && !col.k, key = String(all), who = s ? [s.c, s.r].join() : '-', now = wears(), spot = () => Math.max(0, F.list.findIndex(q => q.f === now));
  if (who !== F.who) { F.who = who; F.was = now; F.due = 0; } // so sah es vorher aus, der Punkt darunter findet zurück
  if (key !== F.key) {
    const first = !F.key; F.key = key; F.due = 0; F.list = FINISH.map((q, f) => ({ ...q, f })).filter(q => all || !q.m); tones.fill(F.list, first); if (first) { tones.pos = tones.target = spot(); tones.enter = calm ? 1 : 0; } else if (tones.index() !== spot()) tones.go(spot());
    $('#dots').innerHTML = F.list.map((q, i) => `<button data-f="${i}" aria-label="${q.name}" title="${q.name}"><i ${q.m ? `class="m${q.m}"` : `style="background:${D.COLORS[q.c].hex}"`}></i></button>`).join('');
  } else if (!F.due && tones.index() !== spot()) tones.go(spot());
  press($$('#dots button'), e => +e.dataset.f === tones.index()); $$('#dots button').forEach((e, i) => { const q = F.list[i], was = q.f === F.was; if (was !== e.classList.contains('was')) { e.classList.toggle('was', was); e.title = e.ariaLabel = was ? T`Bisher: ${q.name}` : q.name; } });
}
/** Auswahl öffnen und schließen. Was in der Mitte steht, gilt sofort, „Fertig“ räumt nur auf. Das ganze Ausprobieren ist ein Schritt für „Zurück“. */
function finishing(on) {
  const F = S.finish; if (on === !!F || on && (shop.on || S.scan || S.lift)) return; audio.unlock(); audio.tick();
  if (on) { nudge = 0; if (S.swap) swapping(false); if (S.explode) toggleView('explode'); S.tune = false; S.focus = null; S.finish = { key: '', list: [], due: 0, kept: false, day: true }; { const b = $('#rail [data-mode=mat]').getBoundingClientRect(); tones.from = { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } if (!store.get('tone') && D.count(S.d) > 1 && !S.sel) { store.set('tone', 1); toast(T('Nur ein Modul färben? Wähl es vorher am Möbel aus.')); } }
  else { if (F.due) paint(); if (F.kept && S.past.at(-1)?.c === D.encode(S.d)) S.past.pop(); S.finish = null; }
  tones.open = on; tones.close = false; if (on) tones.fade = tones.near = 0;
  document.body.classList.toggle('finish', on); document.body.classList.remove('nah'); captioned = ''; setHot(null); measure(); refresh(); popover(); if (on) audio.whoosh(true, .06);
}
/** Zoom: Der Ring rollt sich zu einer Wand ab, Farbe an Farbe und so nah, dass man den Lack sieht */
function loupe(on = !tones.close) { if (!S.finish || on === tones.close) return; tones.close = on; audio.unlock(); audio.whoosh(on, .08); document.body.classList.toggle('nah', on); captioned = ''; refresh(); }
/** Weiterblättern. Gefärbt wird, sobald das Karussell kurz steht. */
function tone(n, now) { audio.unlock(); audio.tick(); now ? tones.go(n) : tones.target = Math.round(tones.target) + n; S.finish.due = clock + (now ? .06 : .18); refresh(); }
/** Die Ausführung aus der Mitte anwenden: auf das gewählte Modul. Ohne Auswahl färbt eine Farbe das ganze Möbel, Glas gilt für das nächste Modul. */
function paint() {
  const F = S.finish, q = F.list[tones.index()], s = S.sel, m = s && cellAt(s); F.due = 0;
  const change = (cells, to) => { if (!F.kept) { remember(); F.kept = true; } cells.forEach(to); apply(2); navigator.vibrate?.(8); if (q.m) return; const x = s ? at(s.c, colX(s.c) + wOf(s.c) / 2, 0)[0] : S.x0, y = s ? levelY(s.r) + tall(m) / 2 : 0; engine.x.color_wave(x, y, 2.6); };
  if (!q.m && q.c !== S.color) { S.color = q.c; car.color(q.c); if (!m) { const l = S.d.cols.flatMap(k => k.cells); if (l.some(k => k.c !== q.c && !k.m)) change(l, k => { k.c = q.c; }); } }
  if (m) { if (m.m !== q.m || !q.m && m.c !== q.c) change([m], k => { if (k.m && !q.m && k.t !== D.LOW && !D.carouselTypes(S.d.cols[s.c].w, 0).includes(k.t)) k.t = 4; k.m = q.m; if (!q.m) k.c = q.c; }); }
  else if (S.mat !== q.m) { const was = mod(); S.mat = q.m; fillCar(was); }
  refresh();
}
/** Wofür die Auswahl gilt, klein neben dem Namen */
const whom = q => S.sel ? T('dieses Modul') : hollow() ? T('erstes Modul') : q.m ? T('nächstes Modul') : T('ganzes Möbel');
/** Passt das Eckstück in der Mitte gerade an keine Ecke, kommt das günstigste, das passt */
function suit() { const n = car.list().length, i = car.index(); for (const k of [i, ...Array.from({ length: n }, (_, k) => (k & 1 ? (k + 1) / 2 : n - k / 2) % n)]) { car.go(k); if (sockets().some(p => !nook(p).open)) return; } car.go(i); }
/** Ecken mit Eckfeld oder ohne: Dasselbe Modul liegt danach in der anderen Bauart bereit */
function rejoin() { if (hollow()) return; audio.unlock(); audio.tick(); const q = mod(); S.direct = !S.direct; car.row = lane(); car.pos = car.target = seek(q); suit(); S.picked = true; refresh(); if (!S.pts.length) connect(); }
const FIRST = ['', '', T('Ecken kommen an dein erstes Modul'), T('Extras gibt es für dein erstes Modul')];
/** Knopf unter dem Karussell: 0 = 80er, 1 = 40er, 2 = Eckstücke, 3 = Extras */
function setFormat(row) {
  if (S.row === row) { if (row === 2) rejoin(); return; } audio.unlock(); if (row > 1 && hollow()) return toast(FIRST[row]); audio.tick(); const q = mod(); S.row = row; car.row = lane(); car.go(row === 3 ? Math.max(0, car.list().findIndex(fits)) : seek({ type: q.type })); if (row === 2) suit();
  if (row === 3) { select(null); front(); } refresh(); why();
}
function go(n) { if (S.finish) return tone(n); audio.unlock(); audio.tick(); if (car.solo()) car.pos += n * .16; else car.target = Math.round(car.target) + n; S.picked = true; refresh(); why(); }
function toggleView(k) { if (blocked()) return; if (k === 'explode') finishing(false); release(); audio.unlock(); if (k === 'room') level(null); S[k] = !S[k]; if (S[k] && partial()) whole(false); if (k === 'room') { S.clean = S.tune = false; const v = stage.view; if (S.room) { S.out = [v.tyaw, v.tpitch]; const T = turns(); v.tyaw = T.includes(3) ? T.includes(1) ? -.10 : .34 : -.34; v.tpitch = S.L ? .24 : .10; } else if (S.out) [v.tyaw, v.tpitch] = S.out; vyaw = 0; } if (k === 'explode') { audio.whoosh(S.explode, .16); select(null); if (S.explode && L.phone) S.tune = false; } refresh(); if (k === 'room' && S.room) inView(true); }
function tune() { finishing(false); S.tune = !S.tune; audio.tick(); if (tuning()) { select(null); if (S.explode) { S.explode = false; audio.whoosh(false, .16); } } refresh(); }
function select(s) { const was = S.sel; S.sel = s; if (S.swap) swapping(!!s); popover(); if (s && (s.c !== was?.c || s.r !== was.r)) beckon(); }

// ---------- Shop ----------
let opener = null; const bits = () => Object.entries(S.extra).map(([k, n]) => [article(k), n]), keep = () => { store.set('cart', S.parked); store.set('parts', S.extra); };
const total = () => D.cost(S.d).sum + S.parked.reduce((n, c) => n + priceOf(c), 0) + bits().reduce((n, [a, k]) => n + a.price * k, 0);
/** Der Inhalt der Kopfzeile wechselt weich */
const swapTop = () => { if (!calm) $$('#top > :not(#logo)').forEach(e => e.animate([{ opacity: 0 }, { opacity: 1 }], 320)); };
function openShop(b) {
  if (shop.on || S.scan || S.lift) return; fitPage(); tour.stop(); finishing(false); audio.unlock(); audio.whoosh(true, .10); opener = b || null; release(); skip = true; select(null); setHot(null); S.turning = false; vyaw = 0; S.hero = null;
  $('#tip').getAnimations().forEach(a => a.cancel()); hush(); shop.open(b); kinoClass(); swapTop(); refresh(); $('#tabs [aria-pressed=true]').focus({ preventScroll: true });
}
/** Bühne wieder übernehmen: Sie zeichnet einmal fertig, dann erst blendet der Shop darüber aus */
function closeShop(hero = null) {
  if (!shop.on && !hero) return; fitPage(); const covered = shop.covers || !shop.on; shop.close(); S.hero = hero; hov = near = sweep = punch = vyaw = 0; lift = S.explode ? 1 : 0; sheenT = 2; measure(); refresh(); swapTop();
  if (covered) { stage.view.first = true; if (hero) car.fade = 1; cam(.016); draw(2, true); cam(.016); draw(.001); } if (!hero) audio.whoosh(false, .08); opener?.focus?.({ preventScroll: true }); opener = null;
}
/** Ein Möbel aus dem Regal: Es steht sofort fertig da und fliegt aus seiner Kachel auf die Bühne. „Zurück“ holt den eigenen Entwurf wieder. */
function showPiece(t, code, box = shop.box(t)) {
  finishing(false);
  audio.unlock(); const v = stage.view; release(); engine.x.jump_hover(0); remember(); S.d = D.decode(code); S.x0 = centre(S.d); S.focus = S.cell = null; S.whole = S.dims = S.explode = false; S.adding = 0; S.open.clear(); opens(); holo.fast = true; S.gone = 0; S.prod = t.it; S.bought = false; match(); S.look = null; flat = 0; Object.assign(v, { tzoom: 1, tyaw: -.47, tpitch: .20 }); look(); apply(3); settled = true; intro = false;
  if (calm || S.room) { if (shop.on) closeShop(); else refresh(); return; } closeShop({ t: 0, dur: .95, box, yaw: v.tyaw, pitch: v.tpitch }); audio.whoosh(true, .14);
}
/** Und zurück an seinen Platz im Regal */
async function backToShop() {
  if (S.hero || shop.on || !S.prod) return; const p = S.prod, v = stage.view; audio.unlock(); audio.whoosh(false, .12); if (calm || S.room) { openShop(); shop.find(p); return; } select(null); setHot(null); vyaw = 0; if (S.look) { level(null); flat = 0; [v.yaw, v.pitch] = S.from; } S.dims = S.explode = false; S.focus = null; shop.open(null, true); const t = shop.find(p); kinoClass(); swapTop();
  S.hero = { t: 0, dur: .85, back: true, box: shop.box(t), yaw: v.yaw, pitch: v.pitch, zoom: v.zoom, done: () => shop.cover() }; refresh();
}
/** Kamera zwischen Kachel und Bühne. Brennweite, Bildausschnitt und Blickwinkel stimmen am Anfang genau mit dem Bild der Kachel überein. */
function heroCam(real, b, hull) {
  const h = S.hero, v = stage.view, raw = hullNow(); h.t = Math.min(1, h.t + real * (h.rush || 1) / h.dur); const x = h.t, e = x * x * x * (x * (6 * x - 15) + 10), k = h.back ? 1 - e : e, mix = (p, q) => p + (q - p) * k, c = innerHeight / 2 * 3.7320508, from = h.box.h / 2 * 3.7320508, r = h.box.free;
  v.fov = 2 * Math.atan(innerHeight / 2 / (from * (c / from) ** k)) * 180 / Math.PI; v.min = h.box.min * (1 - k); v.hold = true; v.tzoom = mix(1, h.zoom || 1); v.tyaw = mix(h.box.yaw, h.yaw) - v.sweep - v.gx; v.tpitch = mix(h.box.pitch, h.pitch) - v.gy; car.tfade = x < (h.back ? 2 : .5) ? 1 : 0;
  stage.frame(b.map((q, i) => mix(raw[i], q)), { x: mix(r.x, rect.x), y: mix(r.y, rect.y), w: mix(r.w, rect.w), h: mix(r.h, rect.h) }, Math.max(real, .016), hull, true); if (h.back && x > .68) $('#shop').classList.add('on');
  if (x >= 1) { S.hero = null; v.min = 0; v.tzoom = 1; if (!h.back) { v.tyaw = h.yaw; v.tpitch = h.pitch; audio.snap(); shine(1); } h.done?.(); }
}
/** Ein Modul aus dem Shop liegt danach im Karussell bereit */
const pickModule = (it, c) => lay({ row: it.w === 80 ? 0 : 1, t: it.t, w: it.w }, { color: c, mat: 0, direct: null });
/** Dasselbe aus der Übersicht. e: Eintrag aus find.js, null lässt Farbe, Material oder Eckbauart, wie sie sind. cv: sein Bild, es fliegt ins Karussell. */
function lay(e, { color, mat, direct }, cv) {
  finishing(false);
  if (hollow() && e.row > 1) return toast(FIRST[e.row]); audio.unlock(); audio.whoosh(true, .08); const r = cv?.getBoundingClientRect(); if ($('#dlg').open) closeDialog(); closeShop(); if (S.explode) toggleView('explode');
  const q = { type: e.t, w: e.w }, was = S.mat; S.row = e.row; S.direct = direct ?? S.direct; S.mat = mat ?? S.mat; S.picked = true; if (color !== null) { S.color = color; car.color(color); }
  if (S.mat !== was) fillCar(q); else { car.row = lane(); car.go(seek(q)); } if (e.row === 3) { select(null); front(); } refresh(); if (r) hop(cv, r);
  if (S.pts.length) toast(hollow() ? T('Zieh das Modul auf das Hologramm') : T('Jetzt einen leuchtenden Punkt antippen')); else connect();
}
/** Das kleine Bild aus der Übersicht fliegt an seinen Platz im Karussell */
function hop(cv, r) {
  if (calm || !cv.width) return; const c = document.createElement('canvas'), k = Math.min(1.3, L.unit * 1.25 / r.width); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = 'toss'; c.style.cssText = `width:${r.width}px;height:${r.height}px`; document.body.append(c);
  c.animate([{ transform: `translate(${r.x}px,${r.y}px)`, opacity: 1 }, { opacity: .9, offset: .6 }, { transform: `translate(${L.cx - r.width / 2}px,${L.y - r.height / 2}px) scale(${k})`, opacity: 0 }], { duration: 460, easing: 'cubic-bezier(.3,.6,.2,1)' }).finished.catch(() => {}).then(() => c.remove());
}
/** Alle Module mit Bild und Preis, dazu die Suche */
function openFinder(text) { if (S.scan || S.lift || S.hero || S.live || !landed) return; audio.unlock(); audio.tick(); release(); setHot(null); finder.open(text); }
// ---------- Filme und Heft ----------
/** Das Fenster entsteht beim ersten Öffnen. Solange es offen ist, ruht die Bühne. Beim Schließen steht darunter wieder, wo man herkam. */
let theatre = null; const cinema = () => theatre ||= createCinema({ sound: audio.sound, calm, saver, tell: on => { if (!on) prev = 0; }, build: () => { closeDialog(); closeShop(); page.close(); }, room: () => { closeDialog(); closeShop(); page.close(); if (!blocked()) camera.open(); } });
const still = () => S.scan || S.lift || S.hero || S.live || !landed;
/** to: siehe open in filme.js, from: das Element, aus dem das Fenster wächst */
function watch(to, from) { if (still()) return; audio.unlock(); audio.tick(); release(); setHot(null); tour.stop(); cinema().open(to, from); }
/** Wie dieses Möbel aufgebaut wird. part: { part, o } aus origin(), dann beginnt es bei diesem Teil. */
function assembly(from, part) { if (still()) return; audio.unlock(); audio.tick(); release(); setHot(null); tour.stop(); cinema().guide(S.d, title(S.d), part?.part.id, part?.o, from); }
// ---------- Rechtstexte ----------
/** Knöpfe zu den Rechtstexten, ohne den, der gerade offen ist */
const laws = (open, more = '') => `<nav class="laws" aria-label="${T('Rechtliches')}">${more}${LEGAL.filter(e => e !== open).map(e => `<button data-a="law" data-v="${e.id}">${e.name[LANG === 'de' ? 0 : 1]}</button>`).join('')}</nav>`;
/** Einer der sechs Texte aus legal.js. Dieselben Worte stehen auf eigenen Seiten, /impressum/ und so weiter. */
function legalDialog(id) {
  audio.unlock(); audio.tick(); release(); setHot(null); tour.stop(); const l = LANG === 'de' ? 0 : 1, q = LEGAL.find(q => q.id === id), link = 'target="_blank" rel="noopener"';
  dialog(`<h2 tabindex="-1">${q.name[l]}</h2>${l ? `<p class="fine">${WORDS.binding[l]}</p>` : ''}${legal(id, l, { notice: SINGLE ? null : 'versand/' })}${laws(q)}${served ? `<p class="fine"><a class="ln" href="${id}/" ${link}>${WORDS.own[l]}</a></p>` : ''}`, { law: legalDialog }, 'law');
  const i = $('#dlgIn'); i.scrollTop = 0; i.querySelector('h2').focus({ preventScroll: true }); i.querySelector('figure img')?.addEventListener('error', e => e.target.closest('figure').remove()); // die private Vorschau nimmt keine SVG-Dateien an, der Text darunter bleibt
}
// ---------- Hilfe ----------
const coarse = () => matchMedia('(pointer:coarse)').matches;
function helpDialog() {
  if (S.scan || S.lift || S.hero || S.live || !landed) return; audio.unlock(); audio.tick(); release(); setHot(null); tour.stop(); const touch = coarse();
  dialog(`<h2>${T('Hilfe')}</h2><div class="lang" role="group" aria-label="Sprache, language">${[['de', 'Deutsch'], ['en', 'English']].map(([l, name]) => `<button data-a="lang" data-v="${l}" lang="${l}" aria-pressed="${l === LANG}">${name}</button>`).join('')}</div>${CINE_ON ? `<div class="two fit"><button class="cta" data-a="tour" data-i="play">${T('Rundgang starten')}</button><button class="btn" data-a="mount" data-i="film">${T('Aufbau ansehen')}</button></div>` : `<button class="cta w" data-a="tour" data-i="play">${T('Rundgang starten')}</button>`}<ul class="moves">${moves(touch).map(([i, a, b]) => `<li>${icon(i)}<span><b>${a}</b><small>${b}</small></span></li>`).join('')}</ul>
    ${FAQ.map(([name, l], k) => `<h3>${name}</h3>${CINE_ON && k === FAQ.length - 1 ? clip('film', 'steps', 'filme/aufbau.webp', REEL.name, REEL.sub, length(REEL.rows[13].b)) + clip('film', 'book', 'heft/offen.webp', BOOK.name, T`${BOOK.pages} Seiten zum Blättern`, '', 'book') : ''}${l.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}`).join('')}${touch ? '' : `<h3>${T('Tasten')}</h3><dl class="keys">${KEYS.map(([k, t]) => `<div><dt><kbd>${k}</kbd></dt><dd>${t}</dd></div>`).join('')}</dl>`}<h3>${T('Rechtliches und Kontakt')}</h3>${laws(null, `<a href="mailto:${FIRM.mail}">${FIRM.mail}</a>`)}`, { tour: startTour, lang: speak, law: legalDialog, mount: (v, b) => assembly(b), film: (v, b) => watch(v === 'book' ? { page: 1 } : { reel: v, i: 0 }, b) }, 'help');
}
/** Sprache wechseln: Die Seite lädt neu, das Möbel steht im Link und bleibt. Darf der Browser sich nichts merken, steht auch die Sprache im Link. */
function speak(l) {
  if (l === LANG) return; const q = new URLSearchParams(location.search), kept = store.set('lang', l), code = D.encode(S.d); q.delete('lang'); q.delete('ar'); if (!kept) q.set('lang', l);
  const to = `${location.pathname}${String(q) && '?' + q}${code ? '#m-' + code : shop.on ? '#shop' : ''}`; if (!kept) { location.href = to; return; }
  try { window.history.replaceState(null, '', to); } catch { location.hash = to.split('#')[1] || ''; } location.reload();
}
/** Rahmen um Bedienelemente und um Punkte im Raum, als Stelle auf dem Bildschirm */
const enclose = l => l.length ? [0, 1, 2, 3].map(i => Math[i < 2 ? 'min' : 'max'](...l.map(q => q[i]))) : null;
const around = (...l) => enclose(l.map(s => $(s)).filter(e => e?.offsetWidth).map(e => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }));
const onScreen = l => enclose(l.map(p => { const q = stage.project(...p); return [q.x, q.y, q.x, q.y]; }));
/** Sechs Schritte auf der Bühne, vom Karussell bis zum Warenkorb */
function startTour() {
  finishing(false); page.close();
  closeDialog(); closeShop(); if (S.lift || S.scan) return; if (S.room) toggleView('room'); if (S.explode) toggleView('explode'); S.dims = false; if (S.look) level(null); whole(false); select(null); if (!sockets().length) { S.row = 0; car.row = lane(); car.go(0); } refresh();
  const t = STEPS(coarse()), piece = () => { const [x0, y0, z0, x1, y1, z1] = S.b; return onScreen([0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0])); }; let n, foot, p = null;
  const seen = q => { const i = S.pts.indexOf(q); return i >= 0 && q.x !== undefined && !S.els[i].classList.contains('thin'); }, docked = () => D.count(S.d) !== n || (S.d.foot || 0) !== foot;
  const cell = ({ r, c }) => onScreen([0, 1, 2, 3].map(i => at(c, colX(c) + (i & 1 ? wOf(c) : 0), levelY(r) + (i & 2 ? tall(cellAt({ r, c })) : 0), Z)));
  // Quer am Handy liegen Reihe und Knöpfe auseinander, dann gilt der Fleck den Knöpfen
  const reel = () => { const a = around('#car'), b = around('#nav'); return a && b && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) < 40 ? b : enclose([a, b].filter(Boolean)); };
  tour.start([
    { ...t.pick, at: reel },
    { ...t.dock, rest: 1, enter() { n = D.count(S.d); foot = S.d.foot || 0; }, done: () => docked() && !S.adding, next() { if (hollow()) connect(best()); },
      at() { if (docked()) return piece(); if (!p || !seen(p)) p = S.pts.find(q => q.kind === 'right' && seen(q)) || S.pts.find(seen); return p ? [p.x - 21, p.y - 21, p.x + 21, p.y + 21, true] : reel(); } },
    { ...t.edit, enter: () => select(null), leave: () => select(null), text: () => S.sel ? t.edit.more : t.edit.text, at: () => S.sel ? enclose([around('#pop'), S.swap && around('#swaps'), cell(S.sel)].filter(Boolean)) : piece() },
    { ...t.color, at: () => around('#rail [data-mode=mat]') },
    { ...t.view, at: () => around('#rail [data-view=dims]', '#rail [data-view=room]') },
    { ...t.cart, at: () => around('#price') },
  ]);
}
/** what: { code } für Möbel und Module, { sku, n } für Einzelteile */
function toCart(what, t) {
  audio.unlock(); audio.snap(); navigator.vibrate?.(12); if (what.code) S.parked.push(what.code); else S.extra[what.sku] = Math.min(99, (S.extra[what.sku] || 0) + what.n); keep(); if (t) { shop.toss(t, desk.matches ? $('#cartTop') : $('#bag')); setTimeout(refresh, calm ? 0 : 640); } else { closeDialog(); refresh(); } toast(T`Im Warenkorb: ${what.name}`);
}
function aboutDialog() {
  const p = S.prod, q = D.size(S.d), c = S.d.cols[0].cells[0].c, shot = CINE_ON && D.encode(S.d) === D.encode(D.decode(hue(SHOT.code, c))) ? SHOT.pics[c] : ''; dialog(`<div${shot ? ` class="ware"><img class="cover" src="${shot}" width="1440" height="810" alt="${esc(p.name)}, ${low(D.COLORS[c].name)}"` : ''}><h2>${esc(p.name)}</h2><p>${esc(p.text)}</p><dl class="facts"><div><dt>${T('Maße')}</dt><dd>${q.w} × ${q.h} × 40 cm</dd></div><div><dt>${T('Module')}</dt><dd>${D.count(S.d)}</dd></div>${p.sku ? `<div><dt>${T('Artikel')}</dt><dd>${p.sku}</dd></div>` : ''}</dl></div>${partsList(S.d)}${mount()}${WHEN}<div class="due"><div class="sum"><span>${T('Preis')}</span><b>${worth(S.d)}</b></div><small class="fine">${T`inkl. 19 % MwSt., ${beside(D.cost(S.d).sum)[1]}`}</small><button class="cta w" data-a="add" data-i="cart">${T('In den Warenkorb')}</button></div>`, { add: cartDialog, csv: saveTable, mount: (v, b) => assembly(b) });
}

// ---------- Dein Zimmer: Möbel im eigenen Foto ----------
/** Raumstil wechseln. Die Wahl bleibt gemerkt. */
function setRoom(k) { if (S.style === k) return; S.style = k; store.set('style', k); audio.unlock(); audio.whoosh(true, .10); stage.setStyle(k); refresh(); inView(); }
/** Der gewählte Raum rutscht in der Leiste in die Mitte */
function inView(quick) { const r = $('#rooms .row'), e = $(`[data-room=${S.style}]`); r.scrollTo({ left: e.offsetLeft - r.offsetLeft - (r.clientWidth - e.offsetWidth) / 2, behavior: quick || calm ? 'auto' : 'smooth' }); }
let reader = null, G = null, snapped = false, swiped = false; const inPhoto = () => stage.photoOn && S.room && !!S.photo;
const middle = () => [(S.b[0] + S.b[3]) / 2, (S.b[2] + S.b[5]) / 2];
/** Freier Ausschnitt des Fotos zwischen Kopfzeile und Karussell */
const clear = () => { const r = S.prectT, ph = !desk.matches, y0 = Math.max(r.y, ph ? L.roof - 8 : 176), y1 = Math.min(r.y + r.h * .97, L.top + (ph ? 6 : 0)), x0 = Math.max(r.x, L.phone ? 0 : 130) + 10, x1 = Math.min(r.x + r.w, L.phone ? L.right : innerWidth - 230) - (L.phone ? 14 : 0); return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
async function openPhoto(file) {
  if (!file || S.scan) return; audio.unlock(); warm(); stage.expectPhoto(); if (shop.on) closeShop(); if (!/^image\//.test(file.type || 'image/')) return toast(T('Das ist kein Bild')); document.body.classList.add('reading'); let p;
  try { reader ||= await createReader(roomWasm); p = await loadPhoto(file, reader, desk.matches ? 2048 : 1800); } catch (e) { console.warn(e); return toast(T('Dieses Bild kann der Browser nicht öffnen. Nimm ein JPG oder PNG.')); } finally { document.body.classList.remove('reading'); }
  if (hollow()) { holo.fast = true; S.d = single(); apply(3); } release(); select(null); setHot(null); S.explode = S.tune = S.clean = false; S.focus = null; S.photo = p; p.walls = !!p.room; S.prect = null; S.room = true; S.place.h = 1.45; loosen(); stage.setPhoto(p); refresh(); measure(); const put = () => PL.settle(p, S.prectT, S.place, S.b, clear()); goal = put(); if (goal) { p.foot = PL.ground({ ...S.place, u: goal[0], d: goal[1] }, S.place.px, S.b[5]); S.prect = null; measure(); goal = put(); }
  if (goal && Math.hypot(goal[0] - S.place.u, goal[1] - S.place.d) < .01) { S.dock = { back: 1e-6 }; goal = null; } S.guide.wave = -9;
  if (calm) { S.hide = false; return arrive(); } S.hide = true; S.scan = { t: -.42 }; audio.whoosh(true, .12);
}
/** Erkannte Kanten leuchten auf, sobald der Lichtbalken sie erreicht */
function trace(on) {
  const r = S.prect; $('#trace').innerHTML = !on || !S.photo ? '' : S.photo.lines.slice(0, 70).map(([a, b, c, d, k]) => `<path d="M${(r.x + a * r.w).toFixed(1)} ${(r.y + b * r.h).toFixed(1)}L${(r.x + c * r.w).toFixed(1)} ${(r.y + d * r.h).toFixed(1)}" pathLength="1" class="k${k}" style="animation-delay:${(((b + d) / 2) * 1.05).toFixed(2)}s"/>`).join('') + footline();
}
/** Fußlinie der erkannten Wände: von links nach vorn hinten herum bis rechts */
function footline() {
  const p = S.photo, o = p.room, r = S.prect; if (!o) return ''; const l = Math.max(o.left, -9), h = Math.min(o.right, 9), at = (a, b) => PL.toScreen(p, r, ...PL.across(o.yaw, a, b)), pts = []; const run = (a0, b0, a1, b1) => { for (let i = 0; i <= 40; i++) { const q = at(a0 + (a1 - a0) * i / 40, b0 + (b1 - b0) * i / 40); if (q.z > .2) pts.push(q); } };
  if (o.left > -9) run(l, .1, l, o.back); run(l, o.back, h, o.back); if (o.right < 9) run(h, o.back, h, .1); return pts.length < 2 ? '' : `<path d="M${pts.map(q => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join('L')}" pathLength="1" class="foot"/>`;
}
const atWall = (k, a, b) => k === 'back' || apart(a, b) < 12;
/** Das Möbel baut sich vorn groß auf und gleitet dann an seinen Platz an der Wand */
let goal = null, glideAt = 0;
function arrive() { S.scan = null; S.hide = false; S.guide.wave = 0; if (goal) { if (calm) { [S.place.u, S.place.d] = goal; goal = null; hug(atWall); } else glideAt = clock + 1.25; } if (!calm) { intro = false; apply(1); audio.whoosh(true, .2); } if (S.photo.sure) toast(matchMedia('(pointer:coarse)').matches ? T('Ein Finger schiebt, zwei Finger drehen') : T('Ziehen schiebt das Möbel, am Ring drehst du es')); else { S.tune = true; refresh(); toast(T('Stell den Blickwinkel ein, bis das Raster auf dem Boden liegt')); } }
function closePhoto() { loosen(); S.photo = null; S.scan = null; S.hide = S.tune = S.clean = false; trace(false); stage.setPhoto(null); audio.whoosh(false); refresh(); measure(); }
/** Alles loslassen, was das Möbel gerade von selbst bewegt */
function loosen() { S.dock = {}; S.slip = [0, 0]; S.swing = S.glide = goal = null; }
/** Standort ohne das weiche Nachgleiten */
const spot = () => ({ ...S.place, u: S.place.u - S.slip[0], d: S.place.d - S.slip[1], turn: S.swing ?? S.place.turn });
const apart = (a, b) => { const p = PL.toScreen(S.photo, S.prect, ...a), q = PL.toScreen(S.photo, S.prect, ...b); return Math.hypot(p.x - q.x, p.y - q.y); };
/** Neuer Standort. Beim Ein- und Ausrasten gleitet das Möbel hin, sonst klebt es am Finger. */
function stay(q, on, soft) {
  const fresh = Object.keys(on).some(k => !S.dock[k]); if (soft || fresh || Object.keys(S.dock).some(k => !on[k])) S.slip = [S.place.u - q.u, S.place.d - q.d];
  S.place.u = q.u + S.slip[0]; S.place.d = q.d + S.slip[1]; S.dock = on; if (fresh) thud();
}
function thud() { S.guide.hit = 1; navigator.vibrate?.(14); audio.snap(); }
/** Wächst, dreht oder skaliert das Möbel, bleibt es an der Wand und ragt nie hinein */
function hug(near = k => S.dock[k]) { const room = S.photo?.room; if (!room) return; const q = spot(), a = [q.u, q.d], on = PL.dock(q, S.b, room, near); if (Math.hypot(q.u - a[0], q.d - a[1]) > 1e-6) { S.slip[0] += a[0] - q.u; S.slip[1] += a[1] - q.d; } if (Object.keys(on).some(k => !S.dock[k])) thud(); S.dock = on; }
function grab(x, y) { S.glide = goal = null; PL.pivot(S.place, ...middle()); const q = spot(), a = PL.toScreen(S.photo, S.prect, q.u, q.d); G = { x, y, ax: a.x, ay: a.y, turn: q.turn, push: 0 }; }
/** Der Fußpunkt des Möbels folgt dem Finger, der Rest ergibt sich aus der Perspektive */
function shove(x, y) { const r = S.prect, X = Math.max(Math.max(0, r.x) + 12, Math.min(Math.min(innerWidth, r.x + r.w) - 12, G.ax + x - G.x)), Y = Math.min(r.y + r.h * 1.05, G.ay + y - G.y), room = S.photo.room, q = spot(), off = PL.lead(S.photo, r, q, S.b, room, X, Y); if (!room) { S.place.u = q.u; S.place.d = q.d; return; }
  const on = PL.dock(q, S.b, room, (k, a, b) => apart(a, b) < (S.dock[k] ? 30 : 18)), k = Object.keys(on).sort((a, b) => (off[b] || 0) - (off[a] || 0))[0], pull = off[k] || 0;
  if (pull > 56) { // kräftig gezogen: an der Seitenwand dreht sich der Rücken zur Wand, die Wand im Rücken gibt irgendwann nach
    const rear = S.L || Math.cos(q.turn - room.yaw - PL.facing[k]) > .99; stay(q, on);
    if (!rear) { const t = room.yaw + PL.facing[k], n = spot(); n.turn = t + Math.round((n.turn - t) / (2 * Math.PI)) * 2 * Math.PI; S.swing = n.turn; const o = PL.dock(n, S.b, room, j => j === k || on[j]); stay(n, o, true); audio.whoosh(true, .10); thud(); regrab(x, y); return; }
    G.push = pull > 96 ? G.push || clock : 0; Object.assign(G, { lx: x, ly: y }); return; // wer weiter drückt, löst die Wand: moveIn()
  }
  G.push = 0; stay(q, on);
}
/** Rasten an Wänden an oder aus. Aus schaltet auch, wer fast eine Sekunde lang gegen eine Wand drückt, die vielleicht gar keine ist. */
function cling(on) { const p = S.photo; p.free = !on; p.room = on ? reader.room(p) : null; S.dock = {}; if (on) hug((k, a, b) => apart(a, b) < 90); navigator.vibrate?.([6, 40, 6]); audio.tick(); tuneText(); }
/** Der Zug beginnt am jetzigen Platz von vorn */
function regrab(x, y) { const q = spot(), a = PL.toScreen(S.photo, S.prect, q.u, q.d); Object.assign(G, { x, y, ax: a.x, ay: a.y, turn: q.turn, push: 0 }); }
function twist(da) { S.swing = null; G.turn += da; const [t, on] = PL.align(G.turn, S.photo.yaw || 0); S.place.turn = t; if (on && !snapped) { navigator.vibrate?.(9); audio.tick(); hug((k, a, b) => S.dock[k] || apart(a, b) < 34); } snapped = on; }
const rescale = k => { S.place.h = Math.max(.7, Math.min(2.6, S.place.h * k)); tuneText(); };
function tuneText() { if (!S.photo) return; const a = $('#tPitch'), b = $('#tHigh'), d = S.photo.pitch * 180 / Math.PI; a.value = d; b.value = S.place.h; $('#tPitchV').textContent = `${Math.round(d)}°`; $('#tHighV').textContent = `${num(S.place.h, 2)} m`; $('#walls').hidden = !S.photo.walls; $('#walls').setAttribute('aria-checked', !S.photo.free); }
/** Neigung nachstellen: Das Möbel bleibt dabei an seinem Platz im Bild */
function setPitch(deg) { S.slip = [0, 0]; S.dock = {}; S.swing = S.glide = goal = null; S.photo.room = null; PL.pivot(S.place, ...middle()); const a = PL.toScreen(S.photo, S.prect, S.place.u, S.place.d); S.photo.pitch = deg * Math.PI / 180; [S.place.u, S.place.d] = PL.toFloor(S.photo, S.prect, a.x, a.y); tuneText(); }

// ---------- Oberfläche ----------
function build() {
  if (!CINE_ON) $('#mount').remove();
  icons(); fan = createFan($('#fan'), trial && !direct);
  $('#colors').insertAdjacentHTML('beforeend', D.COLORS.map((c, i) => swatch(c, i)).join(''));
  { const views = { nordic, bauhaus, soft, mid, mono, noir }; $('#rooms .row').innerHTML = Object.keys(views).map(k => `<button data-room="${k}" style="background-image:url(${views[k]})"><b>${STYLES[k].name}</b></button>`).join(''); }
  for (const id of ['#rail', '#acts']) $$(id + ' .tb').forEach((e, i) => e.style.setProperty('--n', i)); // Reihenfolge beim Einfliegen
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('dialog, #live, #below')) return; const q = b.dataset;
    if (q.part) return markPart(q.part); if (b.closest('#shop, #tabs')) return; if (b.id !== 'tilt') wake(); if (q.do === 'shop') return shop.on ? closeShop() : openShop(b);
    if (S.finish && q.mode) return finishing(false); if (q.mode === 'mat' && !shop.on) return finishing(true); if (q.mode === 'module' && !shop.on && (desk.matches || !(S.dims || S.explode || S.room))) return openFinder(); // am Handy führt der erste Tipp zurück zum Bauen
    if (shop.on && (q.view || q.mode || q.do)) { closeShop(); if (S[q.view]) return; }
    if (q.f) tone(+q.f, true); else if (q.c) setColor(+q.c); else if (q.w) setFormat(+q.w); else if (q.view) toggleView(q.view); else if (q.look) show(q.look); else if (q.room) setRoom(q.room); else if (q.do === 'save') saveDialog();
    else if (q.mode) { audio.tick(); if (!calm) $('#nav').animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], 700); if (!desk.matches) { S.dims = S.explode = S.room = false; } refresh(); popover(); }
    else if (q.t) swap(+q.t); else if (q.p) { const { r, c } = S.sel; ({ open: () => toggleOpen(r, c), swap: () => { audio.unlock(); audio.tick(); swapping(!S.swap); }, wide: () => widen(r, c), del: () => remove(r, c) })[q.p](); }
    else ({ undo: () => history(S.past, S.next), redo: () => history(S.next, S.past), day: () => { if (S.finish && !inPhoto()) S.finish.day = !S.finish.day; else { S.day = !S.day; store.set('light', wish(S.day)); } audio.tick(); refresh(); if (shop.on) shop.wave(b); }, share: shareDialog, save: saveDialog, cartTop: cartDialog, cartBig: cartDialog, bag: cartDialog, back: backToShop, about: aboutDialog, prev: () => go(-1), next: () => go(1), modName: () => S.finish ? finishing(false) : connect(best()), toned: () => finishing(false), loupe: () => loupe(), all: () => openFinder(), seek: () => openFinder(), help: helpDialog, swapEnd: () => { audio.tick(); select(null); }, mount: () => assembly($('#mount'), marked && origin(marked)), joint: rejoin, fresh: restart,
      tilt: async e => { const on = $('#tilt').getAttribute('aria-pressed') !== 'true'; if (on && !await tilt.start()) return toast(T('Der Browser gibt die Bewegung nicht frei')); if (!on) tilt.stop(); $('#tilt').setAttribute('aria-pressed', on); if (on) toast(T('Neige dein Handy, das Möbel dreht sich mit')); },
      camera: () => { if (!blocked()) camera.open(); }, photo: () => $('#file').click(), again: () => $('#file').click(), noPhoto: closePhoto, tune, tuneEnd: tune, keep: pictureDialog, walls: () => cling(S.photo.free),
      fit: () => { audio.unlock(); audio.whoosh(false, .07); whole(); },
      last: () => { const d = D.decode(store.get('last') || ''); audio.unlock(); wake(); load(d || D.START()); },
      bullet: () => { S.bullet = !S.bullet; store.set('bullet', S.bullet); audio.tick(); toast(S.bullet ? T('Zeitlupe an, ab dem nächsten Modul') : T('Zeitlupe aus')); refresh(); } })[b.id]?.();
  });
  const sb = $('#sockets'); const of = e => { const b = e.target.closest?.('button'); return b && S.pts[+b.dataset.k]; };
  sb.addEventListener('click', e => { const p = of(e); if (p) { e.stopPropagation(); if (!swiped) connect(p); swiped = false; } }); sb.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') setHot(of(e) || null); }); sb.addEventListener('pointerout', () => setHot(null)); sb.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) setHot(of(e)); }); sb.addEventListener('focusout', () => setHot(null));
  for (const k of ['pointerdown', 'keydown', 'wheel']) addEventListener(k, () => { if (trial === 2 || trial && vacantStage()) tryColors(true); }, { capture: true, passive: true }); // wer selbst loslegt, braucht keine Vorführung
  addEventListener('keydown', e => {
    if ($('dialog[open]') || e.target.matches('input')) return; const k = e.key.toLowerCase(), z = e.ctrlKey || e.metaKey; if (page?.on) return page.key(e); if (z ? k === 'k' : k === '/') { e.preventDefault(); return openFinder(); } if (k === '?') return helpDialog(); if (tour.on && k === 'escape') return tour.stop(); if (shop.on) { if (k === 'escape') closeShop(); return; }
    if (z && k === 'z') { e.preventDefault(); e.shiftKey ? history(S.next, S.past) : history(S.past, S.next); } else if (z && k === 'y') { e.preventDefault(); history(S.next, S.past); } else if (z || e.altKey) return;
    else if (k === 'arrowleft' || k === 'arrowright') { const n = k === 'arrowleft' ? -1 : 1; if (S.swap) { e.preventDefault(); swapNext(n); } else go(n); } else if (k === 'escape') S.swap ? swapping(false) : tones.close ? loupe(false) : S.finish ? finishing(false) : select(null); else if ((k === 'delete' || k === 'backspace') && S.sel) remove(S.sel.r, S.sel.c); else if (k === 'enter' && e.target === $('#gl')) S.finish ? finishing(false) : connect(best()); else if ((k === 'pagedown' || k === ' ') && (e.target === $('#gl') || e.target === document.body)) { e.preventDefault(); page?.open(); } else if ('+-=0'.includes(k) && !inPhoto()) k === '0' ? whole() : zoomAt(k === '-' ? .8 : 1.25); else if ((k === 'v' || k === 'o') && !S.room) show(k === 'v' ? 'front' : 'top'); else if (k === 'm') { audio.sound.on = !audio.sound.on; toast(audio.sound.on ? T('Ton an') : T('Ton aus')); }
  });
  for (const s of STRIPS) $(s).addEventListener('scroll', e => edges(e.currentTarget), { passive: true }), $(s).addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); e.currentTarget.scrollLeft += e.deltaY; } }, { passive: false });
  $('#file').addEventListener('click', () => stage.expectPhoto()); $('#file').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; openPhoto(f); }); $('#plan').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; openFile(f); }); // Foto oder Entwurf wählen, ins Fenster ziehen oder das Foto einfügen
  addEventListener('dragover', e => { if ([...e.dataTransfer?.types || []].includes('Files')) { e.preventDefault(); document.body.classList.add('drop'); } }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', e => { document.body.classList.remove('drop'); const f = e.dataTransfer?.files[0]; if (f) { e.preventDefault(); wake(); /\.json$/i.test(f.name) || f.type === 'application/json' ? openFile(f) : openPhoto(f); } }); addEventListener('paste', e => { const f = [...e.clipboardData?.files || []].find(f => /^image\//.test(f.type)); if (f) { wake(); openPhoto(f); } });
  $('#tPitch').addEventListener('input', e => setPitch(+e.target.value)); $('#tPitch').addEventListener('change', () => { if (S.photo) { const o = reader.room(S.photo); S.photo.walls = !!o; S.photo.room = S.photo.free ? null : o; hug((k, a, b) => apart(a, b) < 34); tuneText(); } }); $('#tHigh').addEventListener('input', e => { PL.pivot(S.place, ...middle()); S.place.h = +e.target.value; tuneText(); });
  // Griff am Ring: dreht das Möbel um seine Mitte
  const sp = $('#spin'); let a0 = null; const ang = e => { const [u, d] = PL.toFloor(S.photo, S.prect, e.clientX, e.clientY); return Math.atan2(d - S.place.d, u - S.place.u); };
  sp.addEventListener('pointerdown', e => { e.preventDefault(); sp.setPointerCapture(e.pointerId); grab(e.clientX, e.clientY); a0 = ang(e); S.spin = true; });
  sp.addEventListener('pointermove', e => { if (a0 === null) return; const a = ang(e); let da = a - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; a0 = a; twist(da); }); for (const k of ['pointerup', 'pointercancel']) sp.addEventListener(k, () => { a0 = null; S.spin = false; });
  sp.addEventListener('keydown', e => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.stopPropagation(); e.preventDefault(); grab(0, 0); G.turn += (e.key === 'ArrowLeft' ? 1 : -1) * .12; twist(0); });
  pointer();
  document.addEventListener('visibilitychange', sun); setInterval(sun, 3e4); // bleibt die Seite offen, wird es auf ihr zur selben Zeit hell und dunkel wie auf der Uhr
}
const swatch = (c, i) => `<button class="sw" data-c="${i}" style="background:${c.hex};--c:${c.hex};--n:${i}" aria-label="${c.name}" title="${c.name}"></button>`;
const best = () => { const l = sockets(); return l.find(p => p.kind === 'right') || (isFoot(mod()) ? l[l.length >> 1] : l[0]); };
/** Das Modul im Karussell zeigt sich so, wie es an Punkt p landet: Eckstücke gespiegelt, der Aufsatz auf einer 40er-Spalte schmal */
function lean(p) { const q = mod(); car.mirror = !!q.nook && p?.side === 2; car.out = !!q.nook && !!p?.out; car.slim = !!q.low && !!p && S.d.cols[p.c].w === 40; }
function setHot(p) { hot = p; const first = p?.kind === 'first'; holo.lockT = first ? 1 : 0; lean(p || best()); if (p) { const b = socketBox(p), all = p.kind === 'foot'; stage.ghost.position.set(all ? (S.b[0] + S.b[3]) / 2 : b.x, all ? .034 : b.y, all ? 0 : b.z); stage.ghost.rotation.y = b.turn & 1 ? -Math.PI / 2 : 0; if (all) stage.ghost.scale.set(S.b[3] - S.b[0] + .06, .066, 2 * Z + .08); else stage.ghost.scale.set(b.w + .012, b.h + .012, 2 * Z + .02); } stage.ghost.visible = !!p && !first; }
let captioned = '';
/** Unter dem Karussell: Name des Moduls, daneben der Zähler oder an Ecken der Schalter fürs Eckfeld. Reicht der Platz nicht, wird erst die Schrift schmaler, dann der Text kürzer und nur zuletzt die Schrift kleiner. */
function caption(q, nr) {
  const b = $('#modName b'), box = $('#modName'), more = $('#modName small'), j = $('#joint'), F = S.finish, f = F && F.list[tones.index()], nook = !f && q.nook, t = f ? f.name : nameOf(q), tight = () => box.scrollWidth > box.clientWidth;
  more.textContent = f ? whom(f) : S.row === 3 ? extra(q) : ''; box.ariaLabel = f ? T`${t} übernehmen` : T`${t} hinzufügen`; $('#all').hidden = !!f || !!q.nook; $('#toned').hidden = $('#loupe').hidden = !f; $('#all span').textContent = nr; // neben dem Schalter ist kein Platz mehr
  const key = [t, more.textContent, nr.length, nook && S.direct, S.room, $('#what').clientWidth].join(); if (key === captioned) return; captioned = key;
  const side = T(S.direct ? 'ohne Eckfeld' : 'mit Eckfeld'); j.hidden = !nook; j.ariaLabel = T`Ecke ${side}, umschalten`; b.style.fontSize = '';
  for (const [name, text] of nook ? [[t, side], [q.brief, side], [q.brief, T(S.direct ? 'direkt' : 'Eckfeld')]] : [[t, '']]) {
    b.textContent = name; j.innerHTML = text && text + icon('swap'); for (const w of [125, 112, 100, 88, 75]) { b.style.fontStretch = w + '%'; if (!tight()) return; }
  }
  b.style.fontStretch = '62%'; for (let s = 14; tight() && s > 9; s -= .5) b.style.fontSize = s + 'px';
}
/** Folgt die Seite der Uhr, geht das Licht von selbst an und aus */
function sun() { if (document.hidden || !landed || S.live) return; const day = lit(store.get('light')); if (day !== S.day) { S.day = day; refresh(); if (shop.on) shop.wave($('#day')); } }
/** Kopfzeile: der längste Name, der neben die Knöpfe passt */
function headline(names, size) { const el = $('#infoText'), room = $('#acts').offsetLeft - 22; for (const n of names) { el.textContent = n + size; if (desk.matches ? el.scrollWidth <= el.clientWidth : el.offsetWidth <= room) break; } }
const press = (els, f) => els.forEach(e => e.setAttribute('aria-pressed', f(e)));
/** Anzeige oben. Wird sie auf schmalen Handys zu lang, geht zuerst „Connect“ davor, dann gehen die Schieber neben Bullet Time und Neigen. */
function status(text, lead) {
  const b = $('#status'); if (b.textContent !== (lead ? 'Connect · ' : '') + text) { const i = document.createElement('i'); i.textContent = 'Connect · '; b.replaceChildren(...lead ? [i] : [], text); }
  snug();
}
const snug = () => { const b = $('#status'), i = b.firstElementChild, c = $('#chip').classList, cut = () => b.scrollWidth > b.clientWidth + 1; c.remove('slim'); if (i) { i.hidden = false; i.hidden = cut(); } if (cut()) c.add('slim'); };
function refresh() {
  const none = hollow(); if (none) vacant(); document.body.classList.toggle('none', none);
  const { w, h, side } = D.size(S.d), n = D.count(S.d), t = nameOf(mod()), i = car.index(), len = car.list().length, deal = D.cost(S.d); price = deal.sum;
  const loose = bits().reduce((q, [, k]) => q + k, 0), all = n + loose + S.parked.reduce((q, c) => q + D.count(D.decode(c)), 0), add = Math.min(S.adding, n), selling = !!shop?.on, known = none ? null : lookup(S.d), prod = S.prod && !none && shape(D.encode(S.d)) === shape(S.prod.code) ? S.prod : null, sum = +!none + S.parked.length + loose;
  press($$('[data-do=shop]'), () => selling); const under = !!page?.up; for (const id of ['#gl', '#price', '#steps', '#chip', '#prod', '#sockets', '#pop', '#last', '#rooms', '#ptools', '#tuneBox', '#fit', '#spin']) $(id).inert = selling || under; for (const id of ['#top', '#rail']) $(id).inert = under; document.body.classList.toggle('prod', !!prod); if (prod) $('#prod b').textContent = prod.name; $('#bag i').textContent = sum || '';
  const light = bright(); if (light !== document.body.classList.contains('day')) page?.paint(); document.body.classList.toggle('day', light); document.body.classList.toggle('room', S.room); document.body.classList.toggle('busy', S.adding > 0); { const on = S.room && !!S.photo, inn = S.room && !on; $('#rooms').hidden = !inn; if (on !== document.body.classList.contains('photo') || inn !== L?.inn) measure(); press($$('[data-room]'), e => e.dataset.room === S.style); $('#ptools').hidden = !on; $('#tuneBox').hidden = !on || !S.tune; press([$('#tune')], () => S.tune); if (on) tuneText(); } press([$('#day')], () => light); press([$('#loupe')], () => tones.close); $('meta[name=theme-color]').content = light ? '#e4e3dd' : '#0a0b0f';
  { const on = S.explode && !selling; if (on !== document.body.classList.contains('apart')) { document.body.classList.toggle('apart', on); if (on) listParts(); else marked = null; measure(); } else if (on) { listParts(); spread(!desk.matches); } } $('#parts').inert = !S.explode || selling || under; $('#nav').inert = selling || under || S.explode || S.swap || crowded || tuning(); if (S.swap) swapping(true);
  document.body.classList.toggle('bent', !!side); { const on = selling && shop.tab === 'film'; document.body.classList.toggle('films', on); $('#colors').inert = on || !selling; } if (selling) $('#infoText').textContent = `Shop · ${{ piece: T`${pieces.length} Möbel`, module: T`${modules.length} Module`, part: T`${spares.length} Einzelteile`, film: T('Filme und Anleitung') }[shop.tab]}`; else headline(none ? [T('Noch leer')] : [...known?.sku ? [known.name + ' · '] : [], D.kind(S.d) + ' · ', side ? D.shape(S.d) + ' · ' : '', ''], none ? '' : `${w} × ${side ? side + ' × ' : ''}${h}`); const hue = selling ? shop.color : S.color; $('#colName').textContent = hue === null ? T('Bunt') : D.COLORS[hue].key === 'grau' ? T('Grau') : D.COLORS[hue].name;
  if (S.finish) dress(); { const q = FINISH[wears()]; fan.set(q.m ? S.color : q.c, q.m); } press($$('#colors .sw'), e => +e.dataset.c === hue); press($$('#size [data-w]'), e => +e.dataset.w === S.row); $('#size').dataset.at = S.row; press($$('[data-view]'), e => !selling && S[e.dataset.view]); if (S.look === 'front' && !faces().includes(S.face)) { S.face = 0; facing(0); } press($$('[data-look]'), e => S.look === e.dataset.look); press([$('#bullet')], () => S.bullet);
  const anyView = S.dims || S.explode || S.room; $$('[data-mode]').forEach(e => e.classList.toggle('on', !selling && (e.dataset.mode === 'mat' ? !!S.finish : !S.finish && !anyView))); press([$('[data-mode=mat]')], () => !!S.finish);
  $('#undo').disabled = !S.past.length; $('#redo').disabled = !S.next.length;
  $$('.cartN').forEach(e => { e.textContent = T`Warenkorb · ${selling || S.parked.length || loose ? sum : all - (S.row === 3 ? 0 : add)}`; }); $('#cartSub').textContent = selling ? sum ? euro(total()) : T('Noch leer') : add ? T`+${add} wird verbunden` : S.parked.length || loose ? [S.parked.length + !none ? T`${S.parked.length + !none} Möbel` : '', loose ? loose > 1 ? T`${loose} Teile` : T('1 Teil') : ''].filter(Boolean).join(', ') : none ? T('Noch leer') : T('Alles verbunden');
  $('#price').classList.toggle('long', price >= 1e4); $('#price .lab').textContent = deal.open ? T('Teilpreis') : T('Dein Möbel'); $('.pv small').innerHTML = none ? T('inkl. 19 % MwSt.') : (deal.open ? [T('inkl. MwSt.,'), T('Rest auf Anfrage')] : beside(total())).map(q => `<span>${q}</span>`).join(' '); $('#elems').textContent = tally(n); none ? status(T('Setz dein erstes Modul')) : status(add ? t : `${n} ${low(n === 1 ? D.TYPES[S.d.cols[0].cells[0].t].name : D.names(S.d))}`, true);
  caption(mod(), S.row < 2 ? `${i + 1}/${len}` : '');
  { let k = 0; tintT.fill(0); S.d.cols.forEach(q => q.cells.forEach(m => { const h = parseInt(D.COLORS[m.c].hex.slice(1), 16), g = m.m ? .4 : 1; [h >> 16, h >> 8 & 255, h & 255].forEach((v, i) => { tintT[i] += (v / 255) ** 2.2 * g; }); k += g; })); if (none) [.05, .42, .34].forEach((v, i) => { tintT[i] = v; }); else tintT.forEach((v, i) => { tintT[i] = v / k; }); }
  const step = S.bought ? 3 : S.past.length && S.picked ? 2 : 1; $$('#steps li').forEach((e, k) => { e.className = k < step ? 'done' : k === step ? 'now' : ''; });
  if (none) { holo.set(mod(), S.mat); const l = D.decode(store.get('last') || ''); $('#last b').textContent = l ? T('Weiterbauen') : T('Beispiel öffnen'); $('#last small').textContent = title(l || D.START()); }
  S.pts = sockets(); lean(S.pts.find(p => p.kind === 'right') || S.pts[0]); $('#sockets').innerHTML = S.pts.map((p, k) => `<button data-k="${k}" aria-label="${none ? T`${t} auf das Hologramm setzen` : offer(p, t)}" style="transform:translate(-99px,0)"></button>`).join(''); S.els = [...$('#sockets').children];
}
/** Was ein Punkt mit dem gewählten Modul macht, für Vorleseprogramme */
const offer = (p, t) => p.kind === 'foot' ? T`${t} ab Leiter ${p.c + 1} montieren` : p.kind === 'top' ? p.side ? T`${t} oben auf der Ecke verbinden` : T`${t} oben auf Spalte ${p.c + 1} verbinden`
  : p.kind === 'left' ? !p.side ? T`${t} links verbinden` : p.out ? T`${t} links über Eck nach außen verbinden` : T`${t} links über Eck nach innen verbinden` : !p.side ? T`${t} rechts verbinden` : p.out ? T`${t} rechts über Eck nach außen verbinden` : T`${t} rechts über Eck nach innen verbinden`;
/** Kleingedrucktes neben dem Namen eines Extras: was es kostet oder wo es passt */
const extra = q => hollow() ? !isFoot(q) ? T('auf 40 oder 80\u00a0cm') : q.foot ? T`ab ${euro(D.footPrice(single(), q.foot))}` : T('immer dabei') : !isFoot(q) ? fits(q) ? T('auf 40 oder 80\u00a0cm') : T('passt hier nicht') : q.foot === (S.d.foot || 0) ? T('montiert') : !fits(q) ? T('nicht mit Ecke') : (n => `${n < 0 ? '−' : '+'}${euro(Math.abs(n))}`)(D.footPrice(S.d, q.foot));
function popover() {
  const p = $('#pop'), s = S.sel; p.hidden = !s || !!S.finish; stage.select.visible = !!s; if (S.finish) refresh(); if (!s) return; const m = cellAt(s), col = S.d.cols[s.c], w = wOf(s.c), h = tall(m);
  stage.select.position.set(...at(s.c, colX(s.c) + w / 2, levelY(s.r) + h / 2, .003)); stage.select.rotation.y = turnOf(s.c) & 1 ? -Math.PI / 2 : 0; stage.select.scale.set(w + .012, h + .012, 2 * Z + .02);
  p.innerHTML = `<div class="row">${D.hasFront(m.t) ? `<button class="tb" data-p="open" data-i="open">${S.open.has(`${s.r} ${s.c}`) ? T('Schließen') : T('Öffnen')}</button>` : ''}${choices().length > 1 ? `<button class="tb" data-p="swap" data-i="swap" aria-pressed="${S.swap}">${T('Tauschen')}</button>` : ''}${col.k ? '' : `<button class="tb" data-p="wide" data-i="wide" aria-label="${T`Spalte auf ${120 - col.w} cm Breite umschalten`}">${T`Auf ${120 - col.w} cm`}</button>`}<button class="tb" data-p="del" data-i="trash">${T('Entfernen')}</button></div>`; icons(p);
}

// ---------- Fenster ----------
/** Ausschnitt um das Möbel, wie es gerade zu sehen ist */
const seen = () => { if (!inPhoto()) return rect; const o = PL.outline(S.photo, S.prect, S.place, S.b); return { x: o.x0, y: o.y0, w: o.x1 - o.x0, h: o.y1 - o.y0 }; };
function snap() { const q = seen(), c = document.createElement('canvas'), k = q.w / q.h > 1.44 ? q.w : q.h * 1.44; c.width = 276; c.height = 192; draw(0, true); const s = stage.size.dpr; c.getContext('2d').drawImage($('#gl'), (q.x + q.w / 2 - k * .55) * s, (q.y + q.h / 2 - k * .55 / 1.44) * s, k * 1.1 * s, k * 1.1 / 1.44 * s, 0, 0, 276, 192); return c.toDataURL('image/jpeg', .8); }
/** Echte Außenmaße, etwas kleiner als das Rastermaß 160 × 80 × 40 */
const outside = () => outer(engine).map(v => Math.round(v * 100)).join(' × ') + ' cm';
/** Läuft die Seite unter eigener Adresse? In der Vorschau und als einzelne Datei nicht. Woher jemand kommt, zählt nicht: Auch ein Link aus der Claude-App führt hierher. */
const web = /^https?:/.test(location.protocol) && !/claude/.test(location.hostname) && self === top;
const title = (d, bare) => { const q = D.size(d), known = lookup(d), n = known?.sku ? known.name : D.count(d) === 1 ? D.TYPES[d.cols[0].cells[0].t].name : D.kind(d); return bare ? n : `${n} ${q.w}\u00a0×\u00a0${q.side ? q.side + '\u00a0×\u00a0' : ''}${q.h}`; };
const partsList = d => `<details><summary>${T('Stückliste')}</summary><table>${D.bom(d).items.map(i => `<tr><td>${i.quantity.toLocaleString(LOCALE)}</td><td>${esc(T(i.name))}</td><td>${euro(i.total)}</td></tr>`).join('')}${D.asked(d).map(([name, k]) => `<tr><td>${k}</td><td>${esc(T(name))}</td><td>${T('auf Anfrage')}</td></tr>`).join('')}</table><button class="btn w" data-a="csv" data-i="save">${T('Als Tabelle sichern')}</button></details>`;
/** Weg zu den Filmen, die den Aufbau des Möbels auf der Bühne zeigen */
const mount = () => CINE_ON ? clip('mount', '', 'heft/am-regal.webp', T('So baust du es auf'), T('Filme und Anleitung')) : '';
const WHEN = `<details><summary>${T`Lieferzeit: ${TIMES.short}`}</summary><p>${TIMES.long}</p></details>`;
/** Preis eines Entwurfs in Worten */
const worth = d => { const { sum, open } = D.cost(d); return euro(sum) + (open ? T(', Rest auf Anfrage') : ''); };
const tally = n => n === 1 ? T('1 Modul') : T`${n} Module`;
/** Zweite Zeile im Warenkorb: Anzahl und, wenn alles gleich ist, die Farbe */
const about = d => { const n = D.count(d), c = new Set(d.cols.flatMap(q => q.cells.map(m => m.m ? 9 : m.c))); return tally(n) + (c.size === 1 && !c.has(9) ? `, ${low(D.COLORS[[...c][0]].name)}` : '') + (d.foot ? `, ${low(D.FEET[d.foot].name)}` : ''); };
/** Warenkorb: das Möbel auf der Bühne, fertige Möbel aus dem Shop und Einzelteile */
function cartDialog() {
  const none = hollow(), loose = bits(); if (none && !S.parked.length && !loose.length) return shop.on ? toast(T('Dein Warenkorb ist noch leer')) : blocked(); S.bought = !none; refresh(); const all = delivery(total()), open = [S.d, ...S.parked.map(D.decode)].some(d => D.cost(d).open); // ein direkter Eckanschluss macht aus der Bestellung eine Anfrage
  const views = [], pic = v => v ? `<canvas width="184" height="128" data-pic="${views.push(v) - 1}" aria-hidden="true"></canvas>` : '<i class="nopic"></i>', sets = [...S.parked.reduce((m, c) => m.set(c, (m.get(c) || 0) + 1), new Map())], y = $('#dlg').open ? $('#dlgIn').scrollTop : 0;
  const row = (v, name, sub, sum, act = '') => `<div class="line">${pic(v)}<div><b>${esc(name)}</b><small>${sub}</small></div><div class="n"><span>${euro(sum)}</span>${act}</div></div>`;
  dialog(`<h2>${T('Warenkorb')}</h2>${none ? '' : row({ code: D.encode(S.d) }, title(S.d), T`${about(S.d)}, auf der Bühne${D.cost(S.d).open ? T(', Teilpreis') : ''}`, price)}${sets.map(([c, n], i) => { const d = D.decode(c); return row({ code: c }, title(d), about(d) + (D.cost(d).open ? T(', Teilpreis') : ''), priceOf(c) * n, stepper(`s${i}`, n, true)); }).join('')}${loose.map(([a, n]) => { const { part: q, o, c } = origin(a.artNr); return row(q.plain ? null : { part: q.id, o, c, paint: !!q.paint }, T(a.name), a.packSize > 1 ? T`${a.packSize} Stück je Set` : a.artNr, a.price * n, stepper(a.artNr, n, true)); }).join('')}
    ${none ? '' : partsList(S.d) + mount()}<button class="btn w" data-a="more" data-i="${shop.on ? 'shop' : 'plus'}">${shop.on ? T('Weiter einkaufen') : T('Weiteres Möbel bauen')}</button>${open ? `<small class="fine">${T('Dazu kommen Eckbeschläge und Bearbeitung, Preis auf Anfrage. Versand, Lieferzeit und Gesamtpreis bestätigen wir im Angebot.')}</small>` : `${WHEN}<dl class="cost"><div><dt>${T('Warenwert')}</dt><dd>${euro(all.goods)}</dd></div><div><dt>${T('Versand')}${all.gap ? `<small>${T`Ab ${FREE}\u00a0€ gratis, dir fehlen ${euro(all.gap)}`}</small>` : ''}</dt><dd>${all.ship ? euro(all.ship) : T('gratis')}</dd></div></dl>`}
    <div class="due"><div class="sum"><span>${open ? T('Bekannte Teile') : T('Gesamt')}</span><b>${euro(open ? all.goods : all.all)}</b></div><small class="fine">${T`inkl. 19 % MwSt. ${open ? '' : T('Lieferung nur innerhalb Deutschlands.')}`}</small><button class="cta w" data-a="pay">${open ? T('Angebot anfragen') : T('Zur Kasse')}</button><p id="pay" hidden role="status">${T`Vorschau: ${open ? T('Die Anfrage ist noch nicht mit dem Shop verbunden. Es wurde nichts verschickt.') : T('Die Kasse ist noch nicht mit dem Shop verbunden. Es wurde nichts bestellt.')}`}</p></div>`,
  { csv: saveTable, mount: (v, b) => assembly(b), qty: (v, b) => {
    const k = b.dataset.k; if (/^s\d/.test(k)) { const c = sets[+k.slice(1)][0]; if (+v > 0) S.parked.push(c); else S.parked.splice(S.parked.lastIndexOf(c), 1); } else { const n = Math.min(99, S.extra[k] + +v); if (n > 0) S.extra[k] = n; else delete S.extra[k]; }
    keep(); audio.tick(); refresh(); if (hollow() && !S.parked.length && !bits().length) { closeDialog(); return toast(T('Dein Warenkorb ist leer')); } cartDialog(); $(`#dlgIn [data-k="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  }, more: () => { closeDialog(); if (shop.on) return; if (!hollow()) S.parked.push(D.encode(S.d)); S.past = []; load(D.EMPTY()); S.past = []; S.next = []; S.bought = false; refresh(); }, pay: () => { $('#pay').hidden = false; } });
  $('#dlgIn').scrollTop = y; shop.fill($$('#dlgIn [data-pic]').map((cv, i) => [cv, views[i]]));
}
function saveDialog() {
  const none = hollow(), code = D.encode(S.d), list = (store.get('designs') || []).filter(q => q && D.decode(q.code) && q.code !== code); if (!none) list.unshift({ code, img: snap() }); const ok = store.set('designs', list.slice(0, 12)); warm(); const show = () => {
    const l = store.get('designs') || []; dialog(`<h2>${none ? T('Deine Entwürfe') : ok ? T('Gespeichert') : T('Nur bis zum Schließen gemerkt')}</h2>${l.map((q, i) => `<div class="line">${/^data:image\/jpeg;base64,[\w+/=]+$/.test(q.img) ? `<img src="${q.img}" alt="">` : `<canvas width="184" height="128" data-code="${q.code}" aria-hidden="true"></canvas>`}<div><b>${title(D.decode(q.code))}</b><small>${worth(D.decode(q.code))}</small></div>${q.code === D.encode(S.d) ? '' : `<button class="btn" data-a="load" data-v="${i}">${T('Laden')}</button>`}<button class="rd" data-a="del" data-v="${i}" aria-label="${T('Löschen')}">${icon('trash')}</button></div>`).join('') || `<p>${T('Noch keine Entwürfe.')}</p>`}${none ? OPEN : `<button class="btn w" data-a="share" data-i="share">${T('Entwurf teilen')}</button><div class="two"><button class="btn" data-a="file" data-i="save">${T('Datei sichern')}</button><button class="btn" data-a="plan" data-i="load">${T('Datei öffnen')}</button></div>`}<p>${T('Deine Entwürfe bleiben auf diesem Gerät. Mit einer Datei nimmst du sie auf ein anderes mit.')}</p>`,
    { share: shareDialog, file: savePlan, plan: choosePlan, load: i => { closeDialog(); load(D.decode(l[i].code)); }, del: i => { l.splice(+i, 1); store.set('designs', l); show(); } }); shop.fill($$('#dlgIn [data-code]').map(cv => [cv, { code: cv.dataset.code }])); }; show();
}
const OPEN = `<button class="btn w" data-a="plan" data-i="load">${T('Datei öffnen')}</button>`, choosePlan = () => $('#plan').click();
/** Sichert Text als Datei auf dem Gerät */
async function put(end, text, type, ok) {
  const save = await saver(); if (!save) return toast(T('Hier lässt sich nichts sichern. Nimm „Entwurf teilen“.'));
  try { await save(named(end), new Blob([text], { type })); toast(ok); } catch (e) { if (e?.code !== 'declined') toast(T('Die Datei ließ sich nicht sichern')); }
}
const named = end => `SIMPLI-${title(S.d).replace(/[^\wäöüÄÖÜß]+/g, '-')}.${end}`;
const saveTable = () => put('csv', csv(S.d, outer(engine)), 'text/csv;charset=utf-8', T('Stückliste gesichert')), savePlan = () => put('json', toFile(S.d, title(S.d).replace(/\u00a0/g, ' ')), 'application/json', T('Entwurf als Datei gesichert'));
/** Öffnet einen Entwurf aus Datei, Link oder Code */
function openPlan(text) {
  let r; try { r = read(text); } catch (e) { return toast(e.message); }
  if (shop.on) closeShop(); if ($('#dlg').open) closeDialog(); load(r.designs[0]); toast(opened(r) || T('Entwurf geöffnet'));
}
/** Legt weitere Möbel aus derselben Datei oder demselben Link zu den gespeicherten Entwürfen und sagt, was dabei anders ist als erwartet */
function opened(r) {
  const more = r.designs.slice(1).map(q => ({ code: D.encode(q), img: '' })), n = r.lost, k = more.length;
  if (k) store.set('designs', [...more, ...(store.get('designs') || []).filter(q => !more.some(m => m.code === q?.code))].slice(0, 12));
  return k ? T`Geöffnet. ${k === 1 ? T('Ein weiteres Möbel liegt') : T`${k} weitere Möbel liegen`} unter „Speichern“.` : n ? T`Geöffnet. ${n === 1 ? T('Ein Aufsatz passt so nicht und fehlt') : T`${n} Aufsätze passen so nicht und fehlen`}.` : r.flat ? T('Geöffnet. Doppelt hohe Fächer sind jetzt 40 cm hoch.') : '';
}
/** Fügt jemand einen Link in die offene Seite ein, lädt der Browser sie nicht neu. Dann kommt das Möbel gleich auf die Bühne, und „Zurück“ holt das eigene wieder. */
addEventListener('hashchange', () => {
  const shopping = location.hash === '#shop', place = PLACES.test(location.hash); if (!shopping && !place && !LINK.test(location.hash) || location.hash === '#m-' + D.encode(S.d)) return; if (!landed || S.live || S.scan || S.hero || S.lift) return location.reload();
  if (place) { if ($('#dlg').open) closeDialog(); closeShop(); page.go(location.hash); } else if (!shopping) { linked = true; openPlan(location.href); } else if (!shop.on) { if ($('#dlg').open) closeDialog(); if (page.up) page.leave(); openShop(); }
});
async function openFile(f) { if (!f) return; audio.unlock(); if (f.size > LIMIT) return toast(T('Diese Datei ist zu groß für einen Entwurf')); openPlan(await f.text().catch(() => '')); }
function shareDialog() {
  const code = D.encode(S.d), link = location.origin + location.pathname + '#m-' + code;
  const code_ = `<div class="field"><input id="code" placeholder="${T('Code oder Link einfügen')}" aria-label="${T('Code oder Link einfügen')}" autocomplete="off" spellcheck="false"><button class="btn" data-a="load">${T('Öffnen')}</button></div>`;
  dialog(hollow() ? `<h2>${T('Entwurf öffnen')}</h2><p>${T('Hast du einen Code bekommen? Hier öffnet er genau dieses Möbel.')}</p>${code_}${OPEN}` : `<h2>${T('Entwurf teilen')}</h2><div class="line"><img src="${snap()}" alt=""><div><b>${title(S.d)}</b><small>${worth(S.d)}</small></div></div><div class="field"><input readonly value="${web ? esc(link) : code}" aria-label="${web ? 'Link' : 'Code'}"><button class="btn" data-a="copy" data-i="copy">${T('Kopieren')}</button></div>
    <p>${web ? T('Wer den Link öffnet, sieht genau dieses Möbel.') : T('Mit diesem Code öffnet jeder im Konfigurator genau dieses Möbel.')}</p>${code_}`,
  { copy: () => copy(web ? link : code, web ? T('Link kopiert') : T('Code kopiert')), load: typed, plan: choosePlan }); $('#code').addEventListener('keydown', e => { if (e.key === 'Enter') typed(); });
}
const typed = () => { const v = $('#code').value; if (v.trim()) openPlan(v); else $('#code').focus(); };

/** Fertiges Bild in der Größe des Fotos */
function picture() {
  const p = S.photo, k = Math.min(1, (desk.matches ? 2048 : 1600) / Math.max(p.w, p.h)), w = Math.round(p.w * k), h = Math.round(p.h * k), c = document.createElement('canvas'), o = stage.size; c.width = w; c.height = h; select(null); setHot(null);
  stage.resize(w, h, 1); stage.framePhoto(S.place, { x: 0, y: 0, w, h }, hullNow(), rect, 1); draw(0, true); c.getContext('2d').drawImage($('#gl'), 0, 0, w, h); stage.resize(o.W, o.H, o.dpr); return c;
}
async function pictureDialog() {
  const blob = await new Promise(ok => picture().toBlob(ok, 'image/jpeg', .93)), url = URL.createObjectURL(blob), name = named('jpg'), file = new File([blob], name, { type: 'image/jpeg' });
  const share = self === top && navigator.canShare?.({ files: [file] }), save = await saver();
  dialog(`<h2>${T('Dein Zimmer')}</h2><img class="shot" src="${url}" alt="${T('Dein Möbel in deinem Zimmer')}"><div class="two">${save ? `<button class="cta" data-a="save" data-i="save">${T('Bild sichern')}</button>` : ''}${share ? `<button class="btn" data-a="share" data-i="share">${T('Teilen')}</button>` : ''}</div>${save ? '' : `<p>${T('Halte das Bild gedrückt, um es zu sichern.')}</p>`}`,
    { save: async () => { try { await save(name, blob); toast(T('Bild gesichert')); } catch (e) { if (e?.code !== 'declined') toast(T('Halte das Bild gedrückt, um es zu sichern')); } }, share: () => navigator.share({ files: [file] }).catch(() => {}) });
  $('#dlg').addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(url), 1000), { once: true });
}
let host = null; const warm = () => host ||= window.claude?.use ? claude.use('downloads').catch(() => null) : Promise.resolve(null);
/** Wo die Seite selbst nichts herunterladen darf, übernimmt es die Umgebung */
async function saver() {
  if (window.claude?.use) { const d = await Promise.race([warm(), new Promise(ok => setTimeout(ok, 2500))]); return d && ((filename, data) => d.save({ filename, data })); }
  return self === top ? (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } : null;
}

// ---------- Zeigen, ziehen, wischen ----------
/** Handy: Die Bedienung gleitet weg, solange gedreht, gezogen oder verbunden wird */
const kinoNow = () => !shop?.on && !S.hero && playing(), playing = () => intro || !!dolly && dolly.p < (dolly.film ? .18 : .44) || !!S.scan || S.room && S.clean && !!S.photo || !desk.matches && (S.turning || S.lift || S.bullet && S.adding > 0 || clock < kinoUntil) && !$('#dlg').open;
function kinoClass() { const on = kinoNow(); if (on === S.kinoIs) return; S.kinoIs = on; document.body.classList.toggle('kino', on); if (!on && !landed) { landed = true; document.body.classList.replace('fly', 'land'); setTimeout(() => document.body.classList.remove('land', 'film'), 3200); setTimeout(() => stage.warm(), 2600); } }
/** Berührung beendet den Vorspann, sonst wartet niemand */
function wake() { if (intro) { intro = false; skip = true; } if (dolly) dolly.rate = 5; $('#tip').getAnimations().forEach(a => a.cancel()); }
/** Beim ersten Besuch am Handy zeigt ein Fingerabdruck einmal, wie ein Modul ans Möbel kommt */
let hintAt = calm || store.get('hint') || !matchMedia('(pointer:coarse)').matches ? 1e9 : 0;
function hint() {
  hintAt = 1e9; const p = S.pts.find(p => p.kind === 'top') || S.pts[0]; if (p?.x === undefined) return; store.set('hint', 1); toast(hollow() ? T('Zieh ein Modul auf das Hologramm') : T('Zieh ein Modul ans Möbel'));
  const f = (x, y, s, opacity, offset, easing = 'ease') => ({ transform: `translate(${x}px,${y}px) scale(${s})`, opacity, offset, easing }), a = [L.cx, L.y], b = [p.x, p.y];
  $('#tip').animate([f(...a, 1.6, 0, 0), f(...a, 1, 1, .16), f(...a, .86, 1, .26, 'cubic-bezier(.55,0,.2,1)'), f(...b, .86, 1, .72), f(...b, 1, 1, .82), f(...b, 1.9, 0, 1)], { duration: 2000, iterations: 2 });
}
// ---------- Ausschnitt: heranzoomen, verschieben, alles zeigen ----------
/** Bildmitte neben der Mitte des Möbels, in Metern: weich nachgeführt und Ziel */
const pan = [0, 0, 0], panT = [0, 0, 0]; let regrip = null;
/** Ist gerade nur ein Ausschnitt zu sehen? */
const partial = () => !inPhoto() && !S.hero && stage.view.tzoom > 1.04;
/** Herangezoomt reicht eine offene Front leicht bis unter die Module. Dann machen die Module und die Punkte Platz, bis sie nichts mehr davon verdecken: Front zu, weiter weg oder verschoben. Der kleine Abstand zwischen Gehen und Kommen verhindert, dass sie an der Grenze flackern. */
let crowded = false;
function crowd() {
  const m = crowded ? 4 : 12, on = partial() && !(lent || S.explode || S.swap || S.finish || S.lift || shop.on) && [...S.open].some(k => {
    const [r, c] = k.split(' ').map(Number), q = S.d.cols[c]?.cells[r]; if (!q) return false;
    const y = levelY(r) + (q.t === 6 ? H - .02 : 0), l = [0, 1, 2, 3].map(i => stage.project(...at(c, colX(c) + (i & 1 ? wOf(c) : 0), y, i & 2 ? Z + .38 : Z))), X = l.map(p => p.x), Y = l.map(p => p.y);
    return Math.max(...Y) > L.top + m && Math.min(...Y) < L.bottom - m && Math.max(...X) > L.left + m && Math.min(...X) < L.right - m;
  });
  if (on !== crowded) { crowded = on; document.body.classList.toggle('crowd', on); refresh(); }
}
/** So nah, dass ein einzelnes Modul das Bild füllt */
const most = () => Math.max(2.8, (S.b[3] - S.b[0]) / .62, S.b[4] / .62, S.L / .62);
/** Der Ausschnitt verlässt das Möbel nicht */
function hem() { const z = stage.view.tzoom, s = stage.base * z, k = Math.max(0, Math.min(1, (z - 1) * 5)), see = [rect.w, rect.h, Math.min(rect.w, rect.h)]; [S.b[3] - S.b[0], S.b[4], S.L].forEach((q, i) => { const m = (Math.max(0, q - see[i] / s * .8) / 2 + (S.lift && !i ? .5 : 0)) * k; panT[i] = Math.max(-m, Math.min(m, panT[i])); }); }
/** Was dx, dy Bildpunkte neben der Bildmitte liegt, kommt in die Mitte. Der Ausschnitt fährt an der Front entlang, über Eck auch in die Tiefe. */
function slide(dx, dy, s = stage.base * stage.view.tzoom) {
  const { yaw, pitch } = stage.view, c = Math.cos(yaw), n = Math.sin(yaw), q = Math.sin(pitch), u = dx / s, w = -dy / s;
  if (S.L || S.look === 'top') { panT[0] += u * c - w * n * q; panT[1] += w * Math.cos(pitch); panT[2] -= u * n + w * c * q; } else { panT[0] += u / Math.max(.35, Math.abs(c)) * (c < 0 ? -1 : 1); panT[1] += w / Math.max(.35, Math.cos(pitch)); } hem();
}
/** Um den Faktor k heranzoomen. Der Punkt x, y bleibt dabei unter dem Finger. */
function zoomAt(k, x, y) { const v = stage.view, was = v.tzoom, z = v.tzoom = Math.max(.6, Math.min(most(), was * k)), m = stage.centre, f = 1 - was / z; S.whole = z < 1.04; if (x === undefined) hem(); else slide((x - m.x) * f, (y - m.y) * f, stage.base * was); }
/** Das ganze Möbel zeigen */
function whole(stay = true) { stage.view.tzoom = 1; panT.fill(0); S.focus = null; S.whole = stay; }
/** Modul r, c in die Mitte holen, bei Bedarf so nah, dass ein 80er want Bildpunkte breit ist */
function aim(r, c, want) { if (want) stage.view.tzoom = Math.max(1, Math.min(most(), want / (W80 * stage.base))); const q = cellBox({ r, c }, 0); for (let i = 0; i < 3; i++) panT[i] = (q[i] + q[i + 3] - S.b[i] - S.b[i + 3]) / 2; hem(); }
/** Breite Möbel: Wäre ein Modul im Ganzen kleiner als eine Fingerkuppe, geht die Kamera mit zur Baustelle und bleibt dort, bis jemand „Alles zeigen“ drückt */
function follow(r, c) { if (inPhoto()) return; if (partial()) aim(r, c); else if (!S.whole && W80 * stage.base < 44) aim(r, c, desk.matches ? 84 : 62); }
const clampPitch = v => Math.max(.02, Math.min(S.room && !S.photo ? .36 : 1.15, v));
function unwind() { const v = stage.view; if (Math.abs(v.tyaw) > Math.PI + 1e-6) { const d = Math.sign(v.tyaw) * 2 * Math.PI; v.tyaw -= d; v.yaw -= d; } }
function wrap() { const v = stage.view; if (S.room) v.tyaw = Math.max(-1.2, Math.min(1.2, v.tyaw)); else unwind(); }
/** Nächster Landeplatz für das Modul am Finger: Es zählt, was näher liegt, die Mitte seines Kastens oder sein leuchtender Punkt. Der Punkt gilt auch für den Finger selbst (tip), über dem das Modul schwebt. Der aktuelle Platz hält etwas fester. Ist der Finger seinem Ausgangspunkt im Karussell (home) näher als jedem Landeplatz, legt er das Modul zurück. */
function magnet(x, y, tip, home) {
  let b = null, best = home; const m = stage.project(...S.mid), n = stage.project(S.mid[0] + wNow(), S.mid[1], S.mid[2]), reach = Math.max(74, Math.min(190, Math.hypot(n.x - m.x, n.y - m.y) * .85));
  S.pts.forEach((p, i) => { if (turned(p)) return; const q = socketBox(p), c = stage.project(q.x, q.y + (q.e || 0) * .5, q.z), l = [[c.x - x, c.y - y]]; if (!S.els[i].classList.contains('thin')) l.push([p.x - x, p.y - y], [p.x - x, p.y - tip]); const d = Math.min(...l.map(v => Math.hypot(...v))) * (p === hot ? .72 : 1) * (p.kind === 'first' ? .62 : 1); if (d < reach && d < best) { best = d; b = p; } }); return b;
}
/** Liegt der Finger auf dem Hologramm? */
const onHolo = (x, y) => { const q = [0, 1, 2, 3, 4, 5, 6, 7].map(i => stage.project(S.b[i & 1 ? 3 : 0], i & 2 ? S.b[4] : 0, S.b[i & 4 ? 5 : 2])), X = q.map(p => p.x), Y = q.map(p => p.y); return x > Math.min(...X) - 8 && x < Math.max(...X) + 8 && y > Math.min(...Y) - 8 && y < Math.max(...Y) + 8; };
function pointer() {
  const el = $('#gl'), P = new Map(); let mode = null, sx, sy, lx, ly, lt, moved, start, pinch, v = 0, hold = 0, tap = { t: 0, x: 0, y: 0 }, touch = false, soft = 0, mid = null, slid = false;
  const inCar = (x, y) => !S.explode && !S.swap && !crowded && !(tuning() && !L.lying) && y > L.top && y < L.bottom && x > L.left && x < L.right;
  const raise = (x, y) => { mode = 'lift'; S.lift = true; S.picked = true; moved = true; select(null); if (S.explode) toggleView('explode'); S.focus = null; front(); stage.zones(hollow() || isFoot(mod()) ? [] : S.pts.map(p => { const b = socketBox(p); return { ...b, y: b.y + (b.e || 0) * .5 }; })); audio.whoosh(true, .10); navigator.vibrate?.(10); drag(x, y); };
  const drag = (x, y) => {
    const T = { x, y: y - (touch ? 54 : 0) }, b = magnet(T.x, T.y, y, Math.hypot(x - sx, y - sy)); car.drag = T;
    if (b !== hot) { setHot(b); if (b) { const q = socketBox(b); car.dock = q.dock; audio.snap(); navigator.vibrate?.(16); if (!calm) engine.x.nudge(q.x, q.y, q.z, .045); } else car.dock = null; }
  };
  regrip = () => { if (mode === 'lift') drag(lx, ly); };
  const down = e => {
    audio.unlock(); wake(); if (S.hero) S.hero.rush = 3; touch = e.pointerType !== 'mouse'; swiped = false; soft = e.currentTarget === el ? 0 : e.pointerId; if (!soft) el.setPointerCapture(e.pointerId); P.set(e.pointerId, e); vyaw = 0; if (S.adding && S.bullet && !desk.matches) skip = true;
    if (P.size === 2) { if (mode === 'lift') return void P.delete(e.pointerId); clearTimeout(hold); swiped = true; soft = 0; if (zoomed()) return void (mode = 'none'); const [a, b] = [...P.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); mid = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]; mode = 'pinch'; if (inPhoto()) { S.turning = true; moved = true; grab((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); G.a = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX); G.free = false; G.big = false; G.d0 = pinch; } return; }
    sx = lx = e.clientX; sy = ly = e.clientY; lt = e.timeStamp; moved = false; start = deck().target; v = 0; slid = false; mode = !soft && !kinoNow() && inCar(sx, sy) ? 'car' : !touch && !inPhoto() && (e.button === 2 || e.shiftKey) ? 'slide' : 'orbit';
    if (mode === 'car' && !S.finish && Math.abs(sx - L.cx) < L.unit * .55) { car.peek(); hold = setTimeout(() => requestAnimationFrame(() => { if (!moved && mode === 'car') raise(lx, ly); }), 300); } // erst das nächste Bild abwarten: vielleicht wischt der Finger schon
  };
  const move = e => {
    if (!P.has(e.pointerId)) { el.style.cursor = L && inCar(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; } P.set(e.pointerId, e); const x = e.clientX, y = e.clientY;
    if (mode === 'pinch' && P.size > 1 && inPhoto()) { // Foto: drehen, vergrößern und schieben in einem Griff
      const [a, b] = [...P.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), t = Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX); let da = t - G.a; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      if (G.free) { twist(-da); G.a = t; } else if (Math.abs(da) > .09) { G.free = true; G.a = t; } if (!G.big && Math.abs(q / G.d0 - 1) > .07) { G.big = true; pinch = q; } if (G.big) { rescale(pinch / q); pinch = q; } shove((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); return; }
    if (mode === 'pinch' && P.size > 1) { const [a, b] = [...P.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), m = [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2]; stage.view.grip = true; S.focus = null; zoomAt(q / pinch, ...m); slide(mid[0] - m[0], mid[1] - m[1]); pinch = q; mid = m; return; } // zwei Finger: zoomen und schieben in einem Griff
    if (!moved && Math.hypot(x - sx, y - sy) > 7) { clearTimeout(hold); moved = swiped = true; if (soft) { soft = 0; setHot(null); el.setPointerCapture(e.pointerId); } if (mode === 'car' && !S.finish && sy - y > Math.abs(x - sx) * .8) raise(x, y); if (mode === 'orbit') { release(); if (S.look && partial()) mode = 'slide'; else { if (S.look) { S.look = null; refresh(); } S.turning = true; if (inPhoto()) grab(sx, sy); } } }
    if (!moved) return; const dt = Math.max(.004, (e.timeStamp - lt) / 1000); lt = e.timeStamp;
    if (mode === 'orbit' && inPhoto()) { if (e.shiftKey || e.buttons === 2) { twist(-(x - lx) * .008); G.x = x; G.y = y; regrab(x, y); } else shove(x, y); el.style.cursor = 'grabbing'; }
    else if (mode === 'orbit') { const k = 2.5 / Math.min(innerWidth, 900), d = -(x - lx) * Math.max(.0052, k); stage.view.tyaw += d; vyaw = vyaw * .6 + d / dt * .4; stage.view.tpitch = clampPitch(stage.view.tpitch + (y - ly) * .0045); wrap(); el.style.cursor = 'grabbing'; }
    if (mode === 'slide') { slid = true; stage.view.grip = true; slide(lx - x, ly - y); el.style.cursor = 'move'; }
    if (mode === 'car') { const q = deck(), i = q.index(), old = Math.exp(-dt / .045); v = old * v + (1 - old) * (x - lx) * .016 / dt; q.target = start - (x - sx) / (S.finish ? tones.gap : L.gap) * (q.solo() ? .2 : 1); if (q.index() !== i) { audio.tick(); S.finish ? S.finish.due = clock + .18 : S.picked = true; refresh(); } }
    if (mode === 'lift') drag(x, y);
    lx = x; ly = y;
  };
  const up = e => {
    if (!P.delete(e.pointerId)) return; clearTimeout(hold); if (P.size < 2) stage.view.grip = false; const x = e.clientX, y = e.clientY; if (soft === e.pointerId) { soft = 0; mode = null; return; }
    if (mode === 'car') { if (moved) { const q = deck(); if (e.timeStamp - lt > 70) v = 0; // Finger steht: kein Schwung mehr
      q.target = q.solo() ? start : S.finish && tones.close && v * (x - sx) > 120 ? Math[v < 0 ? 'ceil' : 'floor'](q.target) : Math.round(q.target - (S.finish ? tones.close ? 0 : Math.max(-3, Math.min(3, v / tones.gap * 5)) : v / L.gap * 2.2)); // aus der Nähe blättert jeder Wisch eine Farbe weiter
      if (S.finish) S.finish.due = clock + .18; refresh(); why(); } else if (S.finish) { const i = tones.at(x, y); if (i === tones.index()) loupe(); else if (i >= 0) tone(i, true); } /* das vordere Muster kommt näher, ein anderes nach vorn */ else { const d = x - L.cx, a = Math.abs(d); if (a < L.unit * .55) connect(best()); else go(Math.sign(d) * (a > L.gap + L.step * .5 ? 2 : 1)); } }
    if (mode === 'lift') { const p = hot; S.lift = false; stage.zones([]); setHot(null); if (p && e.type === 'pointerup') connect(p); else { car.drag = null; kinoUntil = 0; } }
    if (mode === 'orbit' && !moved && hollow()) { if (onHolo(x, y)) connect(S.pts[0]); } else if (mode === 'orbit' && !moved) {
      const k = engine.x.pick(...stage.ray(x, y)), r = k >> 5, c = k & 31, m = k < 0 ? null : S.d.cols[c]?.cells[r], twice = e.timeStamp - tap.t < 330 && Math.hypot(x - tap.x, y - tap.y) < 34; release(); tap = { t: twice ? 0 : e.timeStamp, x, y };
      if (inPhoto() && (S.clean || !m && !S.sel)) { S.clean = !S.clean; measure(); audio.tick(); } else // Tippen neben das Möbel blendet die Bedienung aus und wieder ein
      if (inPhoto() && twice) select(null); else
      if (twice) { const near = Math.abs(stage.view.tzoom - 1) > .04, back = S.focus || !m || near; select(null); whole(near); if (back) front(); else if (W80 * stage.base < 90) aim(r, c, desk.matches ? 190 : 120); else S.focus = { r, c }; audio.whoosh(!back, .07); }
      else if (!m || S.sel && S.sel.r === r && S.sel.c === c) select(null); else { select({ r, c }); engine.x.pulse_cell(r, c, .6); audio.tick(); navigator.vibrate?.(6); }
    }
    if (mode === 'orbit' && moved && (e.timeStamp - lt > 70 || calm) || inPhoto()) vyaw = 0;
    if (S.turning && !P.size) { S.turning = false; kinoUntil = clock + .55; } if (!P.size) mode = null; else if (mode !== 'lift') mode = 'none'; el.style.cursor = 'grab';
  }; for (const n of [el, $('#sockets')]) { n.addEventListener('pointerdown', down); n.addEventListener('pointermove', move); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); } // Wischen geht auch von einem Punkt aus
  // Der zweite Finger darf auch auf einer Leiste landen
  for (const [t, f] of Object.entries({ pointerdown: down, pointermove: move, pointerup: up, pointercancel: up })) addEventListener(t, e => { if (e.pointerType === 'touch' && !e.target.closest?.('#gl,#sockets') && (f === down ? P.size === 1 && mode !== 'lift' && !shop.on && !$('#dlg').open : P.has(e.pointerId))) f(e); });
  // Touchpad: Zwei Finger zusammen oder auseinander kommen als Mausrad mit Strg an, auch auf einer Leiste vergrößern sie das Möbel statt der Seite
  const squeeze = (e, ...at) => { const k = Math.max(-25, Math.min(25, e.deltaY)) * .01; e.preventDefault(); wake(); if (inPhoto()) { P.size || PL.pivot(S.place, ...middle()); rescale(Math.exp(k)); } else zoomAt(Math.exp(-k), ...at); };
  for (const n of $$('body>.card,#nav')) n.addEventListener('wheel', e => { if (shop.on || e.defaultPrevented) return; if (!e.ctrlKey) { if (page.wheel(e, true) && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) e.preventDefault(); } else if (!zoomed()) squeeze(e); }, { passive: false }); // sonst rollt der Browser die eben geöffnete Seite mit demselben Dreh gleich weiter
  let acc = 0, wt = 0; const wheel = e => { if (e.ctrlKey) return zoomed() ? 0 : squeeze(e, e.clientX, e.clientY); e.preventDefault(); if (page.on) return; wake(); if (inCar(e.clientX, e.clientY)) { acc += e.deltaY + e.deltaX; if (Math.abs(acc) > 40 && performance.now() - wt > 130) { go(Math.sign(acc)); acc = 0; wt = performance.now(); } } else if (inPhoto()) { P.size || PL.pivot(S.place, ...middle()); rescale(Math.exp(e.deltaY * .0006)); } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) slide(e.deltaX, 0); else if (!page.wheel(e)) { const k = Math.exp(-e.deltaY * .0012); zoomAt(k < 1 ? Math.max(k, Math.min(1, 1 / stage.view.tzoom)) : k, e.clientX, e.clientY); } }; for (const n of [el, $('#sockets')]) n.addEventListener('wheel', wheel, { passive: false }); // kleiner als das ganze Möbel wird es mit dem Rad nicht, dort geht es auf der Seite weiter
  el.addEventListener('contextmenu', e => { if (inPhoto() || slid) e.preventDefault(); });
}

// ---------- Fenster zur Bühne auf der Seite unten (page.js) ----------
/** Das eigene Möbel zerlegt sich beim Weiterrollen, zeigt der Reihe nach Leitern, Stangen und Flächen und setzt sich wieder zusammen. Solange ist die Bühne verliehen: lent merkt sich, wie sie vorher stand. Ist sie leer, steht dort ein Beispiel. */
const PHASE = [bits_('base', 'seg40', 'seg20', 'cap'), bits_('tube80', 'tube40'), bits_('shelf80', 'back80', 'shelf40', 'back40', 'side', 'wall', 'flap', 'flapup', 'drawh', 'drawf', 'door')], SAMPLE = 'A430A530'; let lent = null;
/** Wie weit das Möbel gerade zerlegt ist, 0 bis 1 */
const apartAt = () => lent.quiet ? 1 : span(lent.k, .06, .24) * (1 - span(lent.k, CUES[3], .97));
/** So viel mehr Platz als jetzt (e) braucht es gleich in der Höhe und in der Breite. Die Kamera folgt verzögert, die Teile fliegen nacheinander los, Fronten zuerst: Ohne diesen Vorsprung stoßen die obersten kurz an Überschrift oder Kopfleiste und die äußeren an den Bildrand. */
const soon = e => { const q = (lent ? apartAt() : S.explode ? 1 : 0) - e, v = e + q * (q > 0 ? .8 : .35); return [span(v, .18, .76) - e, span(v, .05, .65) + Math.max(0, q) * .5 - e]; };
/** Ohne Ablauf steht alles in einem Bild: Die Leitern treten hervor, die anderen Teile nur halb zurück */
const CALM = .5;
/** Die Blickrichtung dazu: schräg auf die Leitern, damit man ihre Sprossen und die Luft unter jedem Aufsatz sieht, von vorn auf die Stangen, von der anderen Seite auf die Flächen */
const swivel = () => lent.quiet ? -.55 : -.70 + .2 * Math.min(1, lent.k / CUES[1]) + span(lent.k, .40, .86);
/** k: 0 bis 1 durch das Fenster, null gibt die Bühne zurück. quiet: ohne Ablauf, einfach zerlegt. r: freie Fläche. seen: Beim Zurückgeben ist die Bühne zu sehen, dann fährt die Kamera, statt zu springen. */
function peep(k, quiet, r, seen) {
  const v = stage.view; if (k === null) { if (!lent) return; const l = lent; lent = null; Object.assign(S, l.kept); [v.tyaw, v.tpitch, v.tzoom] = l.view; l.pan.forEach((x, i) => { panT[i] = x; }); engine.x.mark(0, -1, -1, 0); if (l.empty) { S.d = l.empty; S.x0 = l.x0; apply(3); S.gone = holo.k = seen ? 0 : 1; }
    if (!seen) { stage.mark.value = 0; lift = S.explode ? 1 : 0; flat = S.look ? 1 : 0; roomK = S.room && !S.photo ? 1 : 0; pan.forEach((_, i) => { pan[i] = panT[i]; }); engine.x.set_targets(lift, 0); for (let i = 0; i < 60; i++) engine.x.update(.05, 9); v.first = true; } measure(); return; }
  const first = !lent; if (first) { lent = { mask: 0, view: [v.tyaw, v.tpitch, v.tzoom], pan: [...panT], kept: { look: S.look, room: S.room, dims: S.dims, explode: S.explode, whole: S.whole, focus: null }, rect: r }; Object.assign(S, { look: null, room: false, dims: false, explode: false, whole: false, focus: null }); if (hollow()) { lent.empty = S.d; lent.x0 = S.x0; S.d = D.decode(SAMPLE); S.x0 = centre(S.d); apply(3); S.gone = holo.k = holo.out = 0; } }
  const l = lent.rect, moved = first || ['x', 'y', 'w', 'h'].some(i => Math.abs(l[i] - r[i]) > 1); Object.assign(lent, { k, quiet, rect: r }); if (moved) measure();
  if (first) { v.tzoom = 1; panT.fill(0); pan.fill(0); v.tpitch = .2; v.tyaw = swivel(); flat = roomK = 0; lift = apartAt(); v.first = true; prev = 0; if (quiet) { stage.mark.value = CALM; stage.mark.fog = 1; } }
}

// ---------- Bild für Bild ----------
/** Was sich im Foto von selbst bewegt: Gleiten an die Wand, Nachrutschen, Drehen */
function moveIn(real) {
  if (goal && clock > glideAt && !S.hide) { const q = spot(); S.glide = { from: [q.u, q.d], to: goal, t: 0 }; goal = null; audio.whoosh(true, .07); }
  if (S.glide) { const g = S.glide; g.t = Math.min(1, g.t + real / 1.05); const e = g.t * g.t * g.t * (g.t * (6 * g.t - 15) + 10); S.place.u = g.from[0] + (g.to[0] - g.from[0]) * e; S.place.d = 1 / (1 / g.from[1] + (1 / g.to[1] - 1 / g.from[1]) * e); if (g.t === 1) { S.glide = null; hug(atWall); } return; }
  if (S.turning && G?.push && clock - G.push > .85) { cling(false); regrab(G.lx, G.ly); toast(T('Wand gelöst. Unter „Anpassen“ schaltest du sie wieder ein.')); }
  const k = 1 - Math.exp(-15 * real); S.place.u -= S.slip[0] * k; S.place.d -= S.slip[1] * k; S.slip[0] *= 1 - k; S.slip[1] *= 1 - k;
  if (S.swing !== null) { const t = damp(S.place.turn, S.swing, 11, real), done = Math.abs(t - S.swing) < .003; S.place.turn = done ? S.swing : t; if (done) S.swing = null; } hug();
}
/** Alle nicht gemeinten Teile treten zurück, so weit wie v. thin: Gemeint ist dünnes Chrom, das sieht man bei Tag nur vor Hellem, Flächen und Edelstahl leuchten vor Dunklem */
function veil(v, thin, speed, real) { const m = stage.mark; if (m.value < .01) m.fog = thin ? 1 : 0; else if (v) m.fog = damp(m.fog, thin ? 1 : 0, speed, real); m.value = damp(m.value, v, speed, real); }
let prev = 0, held = false, roomK = 0, finer = 0, finerAt = 0; const sharp = sharpness();
function step(real) {
  clock += real; if (S.hold && clock > holdUntil) release(); if (S.finish?.due && clock > S.finish.due) paint(); if (tones.enter < 1) tones.enter = Math.min(1, tones.enter + real * 1.1); tones.lean = tilt.x;
  // Tempo beim Verbinden: normal. Mit Bullet Time schnell heran, in der Luft fast stehen, dann zügig einrasten
  const film = S.bullet && S.adding > 0; if (S.adding) air += real * slow;
  slow = damp(slow, skip ? 2.1 : intro && S.bullet ? .92 : film ? (air < .46 ? 1.05 : air < .98 ? .30 : .80) : 1, 10, real); const dt = real * slow;
  engine.x.set_targets(lent ? apartAt() : S.explode ? 1 : 0, S.hold ? 1 : 0); S.flying = engine.x.update(dt, S.sel ? 12 : 9);
  for (let i = 0, n = engine.x.event_count(); i < n; i++) { const [k, x, y, z, f] = engine.events.subarray(i * 5, i * 5 + 5); if (k < 8) audio.click(k, f); if (!calm && !S.room) stage.spark(x + (k === 7 ? 0 : (Math.random() - .5) * .3), y, z + (k === 6 ? .02 : 0), k === 6 ? 16 : k === 7 ? 2 : 3, k === 6 ? .8 : .45); if (k === 6) punch = Math.max(punch, .5); }
  if (!S.flying && !settled) { settled = true; skip = false; if (!calm) shine(S.adding || intro ? 1 : .6); if (intro) kinoUntil = 0; if (S.adding) { S.adding = 0; beckon(); if (S.bullet) kinoUntil = clock + .45; refresh(); status(T('Verbunden')); setTimeout(refresh, 1300); } }
  if (intro && (settled || clock > 5)) intro = false; dollyStep(real); { const e = hollow(); S.gone = damp(S.gone, e ? 1 : 0, 5, real); holo.update(real, clock, e, bright()); } kinoClass(); if (trial) tryColors(); if (hintAt < 1e9) { if (trial || intro || dolly || !settled || S.finish || shop?.on || page?.on || kinoNow() || S.lift || tour.on || $('#dlg').open) hintAt = Math.max(hintAt, clock + 1.4); else if (clock > hintAt) hint(); }
  if (S.scan) { const a = S.scan.t; S.scan.t += real; if (a < 0 && S.scan.t >= 0) trace(true); if (S.scan.t > 1.35) { trace(false); arrive(); } }
  { const g = S.guide, on = inPhoto(), move = on && (S.turning || S.spin), b = S.b; g.grid = damp(g.grid, on && (move || S.tune) ? 1 : 0, move ? 9 : 4, real); g.ring = damp(g.ring, on && !S.clean && !S.scan ? (move ? 1 : .5) : 0, 7, real); g.r = damp(g.r, Math.hypot(b[3] - b[0], b[5] - b[2]) / 2 + .09, 6, real); g.wave = g.wave < 4.5 && g.wave >= 0 ? g.wave + real * 2.6 : -9; g.hit = damp(g.hit, 0, 2.4, real); g.foot = damp(g.foot, on && !S.scan ? Math.max(g.hit * 1.4, move ? Object.keys(S.dock).length ? .95 : .4 : 0) : 0, 12, real); if (on) moveIn(real); S.solid = S.hide ? 0 : damp(S.solid ?? 1, 1, 3, real);
    if (S.prectT && S.prect) for (const k of ['x', 'y', 'w', 'h', 'soft']) S.prect[k] = calm ? S.prectT[k] : damp(S.prect[k], S.prectT[k], 7, real); }
  if (lent) { const i = lent.quiet ? 0 : CUES.findLastIndex(t => lent.k >= t); veil(lent.quiet ? CALM : i >= 0 && i < 3 ? .74 : 0, true, 6, real); if (i >= 0 && i < 3) lent.mask = PHASE[i]; engine.x.mark(lent.mask, -1, -1, i < 0 || i > 2 ? 0 : .34); stage.view.tyaw = swivel(); }
  else { const q = S.explode && marked && S.items.find(q => q.id === marked); veil(q ? .80 : 0, !q || !(q.mask & ~CHROME), 7, real); engine.x.mark(q?.mask || 0, q ? q.color : -1, q ? q.mat : -1, q ? .42 + (calm ? 0 : .16 * Math.sin(clock * 5)) : 0); }
  sweep = damp(sweep, film ? sweepT : 0, S.adding ? 1.5 : 2.4, real); punch = damp(punch, 0, 3, real); lift = damp(lift, lent ? apartAt() : S.explode ? 1 : 0, 3, real); stage.view.sweep = (1 - flat) * (sweep + (calm ? 0 : Math.sin(clock * .33) * .025)); stage.stepSparks(dt);
  // Schwung nach dem Loslassen, Neigung des Handys
  if (Math.abs(vyaw) > .01) { stage.view.tyaw += Math.max(-9, Math.min(9, vyaw)) * real; vyaw = damp(vyaw, 0, 2.7, real); wrap(); }
  tilt.step(real); stage.view.gx = tilt.x * (1 - flat); stage.view.gy = tilt.y * (1 - flat); tintT.forEach((v, i) => { tint[i] = damp(tint[i], v, 3, real); });
  // Lichtstreifen fährt einmal über den Lack; beim Neigen wandert er mit
  sheenT += real / 1.25; const x0 = S.b[0] - .5 - S.wings[0], x1 = S.b[3] + S.wings[1] + 1.1, run = sheenT < 1 ? Math.sin(Math.PI * sheenT) * sheenK : 0, lean = Math.min(1, Math.abs(tilt.x) * 4) * .5; stage.sheen.x = run > lean ? x0 + (x1 - x0) * sheenT : (x0 + x1) / 2 + tilt.x * 2.6; stage.sheen.y = .15; stage.sheen.z = Math.max(run, lean) * (bright() ? .5 : .85);
}
/** Von vorn auf die gewählte Reihe geschaut: Steht eine andere davor, beginnt das Bild erst dahinter (cut: Abstand vom Blickpunkt zur Kamera hin, null ohne Hindernis). Die Höhen stehen links neben der Reihe. Ist dort eine andere zu sehen, stehen sie rechts, sonst ganz außen (gauge: Seite und Ort in der Abwicklung). */
function facade(v) {
  const i = lines().base + S.face, [hx, hz] = HEAD[arm(S.face).t], along = (q, x, z) => { const l = [0, 1, 2, 3].map(k => q[k & 1] * x + q[2 + (k >> 1)] * z); return [Math.min(...l), Math.max(...l)]; }, P = lines().map(w => plot(w)), me = P[i] || P[0], to = along(me, -hz, hx)[1], [a, b] = along(me, hx, hz);
  const wall = Math.min(...P.map((q, k) => { const [p] = along(q, -hz, hx), [s, t] = along(q, hx, hz); return Math.abs(k - i) > 1 && p > to - .01 && s < b - .01 && t > a + .01 ? p : Infinity; }));
  const { w, xs } = stretch(S.face), off = w.X - (w.x * hx + w.z * hz), see = P.filter(q => along(q, -hz, hx)[0] < wall - .01).flatMap(q => along(q, hx, hz)).map(x => x + off), l = Math.min(...see), r = Math.max(...see), right = l < xs[0] - .02 && r < xs.at(-1) + .02;
  return { cut: v && wall < 1e9 ? wall + v.tx * hz - v.tz * hx - .05 : null, gauge: { right, x: right ? xs.at(-1) : Math.min(l, xs[0]) } };
}
function shine(k) { sheenT = 0; sheenK = k; }
function cam(real) {
  const b = hullNow(), e = lift, [wl, wr] = S.wings, w = b[3] - b[0], h = b[4], ph = !desk.matches, [ex, ey] = S.sp || [1, 1], grow = (k, x = k) => { const o = (w * .21 + .33) * ex * x; b[0] -= o; b[3] += o; b[4] += (h * .34 * ey + .24) * k; b[2] -= .30 * k; b[5] += (.36 + S.L * .2) * k; }; grow(e);
  back = damp(back, S.adding && !S.bullet && !calm ? 1 : 0, S.adding ? 5 : 2.6, real); b[0] -= .20 * back; b[3] += .20 * back; b[4] += .30 * back; // Platz für anfliegende Teile
  hov = damp(hov, S.hold ? 1 : 0, 2, real); b[1] -= .10 * hov; b[5] += .30 * hov; b[3] += .06 * hov; const hull = [...b]; grow(...soon(e));
  if (S.lift && car.drag && partial()) { const [l, t, r] = L.see, e = L.phone ? 56 : 90, q = car.drag, n = k => Math.max(0, Math.min(1, k)), dx = n((q.x - Math.min(r, innerWidth) + e) / e) - n((Math.max(l, 0) + e - q.x) / e), dy = -n((t + 30 - q.y) / 60); if (dx || dy) { slide(dx * 520 * real, dy * 360 * real); regrip?.(); } } // am Rand fährt das Bild mit
  hem(); for (let i = 0; i < 3; i++) { pan[i] = damp(pan[i], panT[i], stage.view.grip ? 40 : 8, real); b[i] += pan[i]; b[i + 3] += pan[i]; } b[7] += pan[2]; // Ausschnitt verschieben, Licht und Schatten bleiben beim ganzen Möbel
  // Im Zimmer: weiteres Objektiv, die Kamera fährt dabei hinein (Dolly-Zoom)
  const inside = S.room && !S.photo, port = innerHeight > innerWidth * 1.05; roomK = damp(roomK, inside ? 1 : 0, calm ? 1e3 : 3.4, real); flat = damp(flat, S.look ? 1 : 0, calm ? 1e3 : 5.5, real); if (Math.abs(flat - !!S.look) < .001) flat = +!!S.look; if (!dolly) { const v = stage.view, t = Math.tan((30 + (port ? 30 : 16) * roomK) * Math.PI / 360), f = Math.atan(t * (.0349 / t) ** flat) * 360 / Math.PI; v.flat = flat; v.cut = S.look === 'front' ? facade(v).cut : null; v.hold = Math.abs(v.fov - f) > 1e-4; v.fov = f; }
  if (roomK > .001) { const k = roomK, l = wl && !wr; if (port) { b[0] -= (l ? .42 : .26) * k; b[3] += (l ? .26 : .42) * k; b[4] += .34 * k; } else { b[0] -= .55 * k; b[3] += .55 * k; b[4] += .55 * k; } } if (S.dims && !S.look) { b[3] += .12; b[0] -= .12; b[4] += .10; }
  if (S.dims && S.look) { const m = Math.min(1.6, 72 / stage.base), i = S.look === 'top' ? 0 : [0, 2, 3, 5][arm(S.face).t + 2 * facade().gauge.right & 3], C = cuts(S.d); b[i] += i > 2 ? m : -m; if (S.look === 'top') { b[2] -= m; if (wr || C.length > 2 || C.some(k => k.out)) b[3] += m; if (C.length > 2 || C.some(k => k.out)) b[5] += m; } else b[4] += m; b[7] = (b[2] + b[5]) / 2; } // Platz für die Maßketten
  if (S.gone > .002) { const g = S.gone; b[0] -= .13 * g; b[3] += .13 * g; b[2] -= .10 * g; b[5] += .10 * g; b[4] += .20 * g; } // Platz für Projektor und Zeichenvorhang
  if (S.lift && !isFoot(mod())) { const n = mod().nook, x = n ? .46 : .30; b[0] -= x; b[3] += x; b[4] += .26; if (n) { b[5] += wNow() * .8; if (S.pts.some(p => p.out && p.kind !== 'top')) b[2] -= wNow() * .8; b[7] = (b[2] + b[5]) / 2; } }
  // näher an das Modul, das gerade andockt oder doppelt angetippt wurde
  const go = S.focus || S.cell, film = S.bullet && S.adding > 0 && !S.focus; near = damp(near, S.focus ? 1 : film ? ph ? .82 : .24 : 0, S.focus ? 5 : ph ? 3.4 : 2.6, real);
  if (near > .002 && go && S.d.cols[go.c]?.cells[go.r]) { const q = cellBox(go, S.focus ? .07 : ph ? .27 : .30); if (!S.focus && !wing(go.c)) { const n = S.d.cols.length - 1; if (n && go.c === n) q[3] += .20; else if (n && !go.c) q[0] -= .20; } /* außen fliegen die Teile ein */ for (let i = 0; i < 6; i++) b[i] += (q[i] - b[i]) * near; b[7] += ((q[2] + q[5]) / 2 - b[7]) * near; }
  S.mid = [(S.b[0] + S.b[3]) / 2, S.b[4] / 2, S.z]; const kino = kinoNow(); stage.view.swing = kino ? 3.2 : 4.6; { const off = !!lent || S.explode || S.swap || tuning() && !L.lying || !dolly && kino && (ph || intro || S.scan || S.clean); car.tfade = off || S.finish || crowded ? 1 : 0; tones.tfade = off || !S.finish ? 1 : 0; } if (S.hero) return heroCam(real, b, hull);
  if (stage.photoOn && S.prect) stage.framePhoto(S.place, S.prect, hull, rect, real); else stage.frame(b, S.lift && high || (kino && !dolly ? wide : flat ? flatRect(b) : rect), real, hull);
}
/** Von vorn und oben füllt das Möbel die freie Fläche. Rundherum bleibt so viel Platz, dass kein Punkt auf den Farben, der Leiste darüber oder den Modulen liegt. */
function flatRect(b) {
  const side = S.pts.some(p => p.side), x = L.phone || S.dims ? 8 : Math.max(8, Math.min(44, (side ? W40 / 2 : .15) * stage.base) + 1 - Math.min(rect.x - L.see[0], L.see[2] - rect.x - rect.w)); let y = S.dims ? 6 : 24, h = rect.h - (S.dims ? 14 : 34);
  // Punkte vor und hinter dem Möbel gibt es nur an Ecken und in der Ansicht von oben: k Bildpunkte je Meter, dann passen auch sie zwischen Leiste und Module
  if (S.look === 'top' && !S.dims && (S.L || side)) { const free = L.top - L.under, d = b[5] - b[2], o = AWAY - Z; let k = (free - 44) / (d + 2 * o); if (k * o > 44) k = (free - 132) / d; if (k * d < h) { h = Math.max(40, k * d); y = L.under + (free - h) / 2 - rect.y; } }
  return { x: rect.x + x * flat, y: rect.y + y * flat, w: rect.w - 2 * x * flat, h: rect.h + (h - rect.h) * flat };
}
/** Beide Karussells stehen in derselben Szene. Zu sehen ist immer nur eins, beim Wechsel kurz beide. */
const both = { show: k => { const a = car.show(k), b = tones.show(k); return a || b; }, get play() { return car.play; } };
function draw(real, still) {
  const q = S.scan && Math.max(0, S.scan.t) / 1.15, ease = q === null ? 2 : q < 1 ? -.06 + 1.12 * (q * q * (3 - 2 * q)) : 1.2, y = k => 1 - k / innerHeight; const moving = !calm && engine.x.max_speed() > .12, light = bright(); if (!still) { car.update(real, L, clock, light, S.room); if (S.finish || tones.fade < .99) tones.update(real, L, clock, light, S.room, inPhoto()); } stage.carry(S.adding > 0); stage.sync(); // erst das Karussell, dann das Möbel: Beide teilen sich die Puffer des Kerns
  document.body.classList.toggle('fetch', stage.waits);
  stage.render({ day: light, room: S.room, hollow: S.gone, lift, dt: real, time: clock, rest: settled, zoom: punch, car: still ? null : both, shutter: moving ? Math.max(.25, slow) / 34 : 0, tint,
    photo: S.room && !!S.photo, hide: S.hide, solid: S.solid, guide: still ? { grid: 0, ring: 0, r: 1, wave: -9 } : S.guide, scan: ease, scrim: still ? null : [y(L.bottom), y(L.top - (L.phone ? 34 : 70)), .80 * Math.max((1 - car.fade) * Math.min(1, car.enter * 2), (1 - tones.fade) * Math.min(1, tones.enter * 2))] });
}
/** Stehen die Punkte dichter als eine Fingerkuppe, bleiben so viele, wie Platz haben: erst die Enden, dann rund um die letzte Baustelle. Näher heran erscheinen die übrigen, und ein gezogenes Modul findet auch die ausgeblendeten. */
function thin(pts) {
  const n = S.d.cols.length, mid = S.cell && S.cell.c < n ? S.cell.c : (n - 1) / 2, was = i => S.els[i]?.classList.contains('thin'), rank = (p, i) => (p.kind === 'top' ? 2 + Math.abs(p.c - mid) : 0) + (was(i) ? .6 : 0), kept = [];
  S.pts.map((p, i) => [rank(p, i), i]).sort((a, b) => a[0] - b[0]).forEach(([, i]) => { const q = pts[i], gap = was(i) ? 42 : 36; q.away ||= kept.some(k => Math.hypot(k.x - q.x, k.y - q.y) < gap); if (!q.away) kept.push(q); });
}
const AWAY = .40; // so weit vor oder hinter der Reihe sitzt der Punkt einer Ecke: mitten auf dem ersten Modul des neuen Flügels
/** Abstand eines Punktes vom Ende der Reihe in Metern. Flach betrachtet ist das Möbel viel größer im Bild, dort sind es höchstens 44 Bildpunkte */
const gapOf = m => flat ? m + (Math.min(m, 44 / stage.base) - m) * flat : m;
/** So weit darf das Menü am Modul nach links und rechts, ohne Farben, Ansichten, Zimmer oder die Werkzeuge am Foto zu verdecken */
function gutter(photo) {
  const big = desk.matches, t = $('#ptools'), lying = !big && $('#price').offsetLeft > innerWidth / 3, z = big ? photo ? t : S.room ? $('#rooms') : $('#rail') : lying ? $('#price') : photo ? t : null;
  return [big ? $('#top').offsetLeft : photo && lying ? t.offsetLeft + t.offsetWidth + 8 : 10, z?.offsetWidth ? z.offsetLeft - 8 : innerWidth - 10];
}
function overlay() {
  crowd(); const kino = kinoNow(), photo = inPhoto(), off = S.scan || !!lent || S.explode || S.swap || S.finish || crowded || S.dims && !S.lift || S.hold && clock < 2.2 || kino && !S.lift || !!S.focus || !!dolly && dolly.p < .84 || shop.on || !!S.hero && S.hero.t < .8, box = $('#sockets'), part = partial(); box.classList.toggle('off', off || tuning() && !L.lying); box.classList.toggle('busy', S.adding > 0);
  // Punkte bleiben auf der Bühne: zwischen Farben und Leiste, quer am Handy links der Bedienung, und neben den Werkzeugen am Foto oder der Zimmerwahl
  const bar = photo ? $('#ptools') : S.room && !L.phone ? $('#rooms') : null, shelf = bar ? bar.offsetTop + bar.offsetHeight + 24 : 0, [lo, hi] = L.lying ? [rect.x - 16, L.right - 22] : L.phone ? [24, innerWidth - 24] : [L.see[0], L.see[2]];
  const pts = S.pts.map(p => {
    const b = socketBox(p), n = S.d.cols.length, left = p.kind === 'left', far = p.side ? gapOf(W40 / 2) : gapOf(.15) + (left || b.turn ? 0 : .34 * hov); let q;
    if (p.kind === 'top' && p.side) q = stage.project(...at(p.c, colX(p.c) + W40 / 2, b.y - .09)); else if (p.kind === 'first') q = stage.project(b.x, b.y, 0); else if (p.kind === 'foot') q = stage.project(b.x, .03, Z + .02); else if (p.kind === 'top') q = stage.project(b.x, b.y - .09 + b.e + (!p.side && D.lifted(S.d.cols[p.c]) ? .12 : 0), b.z); /* über einem Aufsatz etwas höher, damit er selbst antippbar bleibt */ else q = stage.project(...at(left ? 0 : n - 1, left ? S.x0 - far : colX(n) + far, .13, p.side ? (Z + gapOf(AWAY - Z)) * (p.out ? -1 : 1) : b.turn ? 0 : .06)); // eine Ecke nach innen hat ihren Punkt vor dem Ende der Reihe, eine nach außen dahinter
    q.away = turned(p) || part && (q.x < L.see[0] || q.x > L.see[2] || q.y < L.see[1] - 70 || q.y > L.see[3]); q.y = Math.max(part ? L.see[1] : L.roof, q.y); const by = q.y < shelf; q.x = Math.max(by && L.lying ? bar.offsetLeft + bar.offsetWidth + 24 : lo, Math.min(by && !L.lying ? bar.offsetLeft - 24 : hi, q.x)); return q;
  });
  thin(pts);
  for (let n = 0; n < 3; n++) for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const a = pts[i], b = pts[j]; if (a.away || b.away) continue; const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, m = 46 - l; if (m > 0) { b.x += dx / l * m / 2; b.y += (dy / l || 1) * m / 2; a.x -= dx / l * m / 2; a.y -= dy / l * m / 2; } }
  let menu = null; // Platz des Menüs am gewählten Modul. Punkte darunter kann niemand antippen, und sie schimmerten durch
  if (S.sel) { const p = $('#pop'), s = S.sel, q = stage.project(...at(s.c, colX(s.c) + wOf(s.c) / 2, levelY(s.r) + tall(cellAt(s)), Z)), w = p.offsetWidth, h = p.offsetHeight, [lo, hi] = gutter(photo), x = Math.max(lo, Math.min(hi - w, q.x - w / 2)) | 0, y = Math.max(desk.matches ? $('#chip').offsetTop + $('#chip').offsetHeight + 8 : Math.max(rect.y - 8, L.lying ? 0 : L.under + 6), q.y - h - 12) | 0; p.style.transform = `translate(${x}px,${y}px)`; if (w && !S.lift) menu = [x - 12, y - 12, x + w + 12, y + h + 12]; }
  S.pts.forEach((p, i) => { const q = pts[i]; p.x = q.x; p.y = q.y; const el = S.els[i]; el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; el.classList.toggle('hot', p === hot); el.classList.toggle('thin', q.away); el.classList.toggle('bed', !!menu && q.x > menu[0] && q.x < menu[2] && q.y > menu[1] && q.y < menu[3]); });
  $('#fit').classList.toggle('off', !part || kino || S.lift || !!dolly || shop.on);
  document.body.classList.toggle('near', part);
  { const sp = $('#spin'), on = photo && !off && !kino && !S.sel && !S.lift; sp.classList.toggle('off', !on && !S.spin); if (on || S.spin && photo) { // Griff am Ring, vorn dort, wo kein Punkt im Weg ist
      const c = Math.cos(S.place.turn), s = Math.sin(S.place.turn), m = middle(), spot = k => { const a = [.62, -.62, 0][k], b = -Math.sqrt(1 - a * a), q = stage.project(m[0] + (a * c + b * s) * S.guide.r, 0, m[1] + (a * s - b * c) * S.guide.r); q.x = Math.max(30, Math.min(innerWidth - 30, q.x)); q.y = Math.min(L.top - 2, q.y); q.free = Math.min(...pts.map(p => Math.hypot(p.x - q.x, p.y - q.y)), 99); return q; };
      if (!S.spin && spot(S.grip).free < 46) S.grip = [0, 1, 2].sort((a, b) => spot(b).free - spot(a).free)[0]; const q = spot(S.grip); sp.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; } }
  const D3 = $('#dims'); if (!S.dims) { if (D3.firstChild) D3.innerHTML = ''; return; }
  if (S.look) { D3.innerHTML = flat > .75 ? plan() : ''; return; }
  const { w, h, side } = D.size(S.d), [x0, , , x1, y1] = S.b, right = photo ? stage.cam.position.x > (x0 + x1) / 2 : stage.view.yaw < 0; let o = '';
  const line = (a, b, t, up) => { const p = stage.project(...a), q = stage.project(...b), dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 6, ny = dx / l * 6, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2; if (l < 24) return;
    o += `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" class="dl"/><path d="M${p.x - nx} ${p.y - ny}l${nx * 2} ${ny * 2}M${q.x - nx} ${q.y - ny}l${nx * 2} ${ny * 2}" class="dt"/><text class="tag" x="${up ? Math.max(36, Math.min(innerWidth - 36, mx)) : Math.max(10, Math.min(innerWidth - 62, mx + 12))}" y="${my - (up ? 15 : 0)}" ${up ? '' : 'style="text-anchor:start"'}>${t}<tspan class="cm"> cm</tspan></text>`; };
  const yT = y1 + .10, back = right ? -Z : S.z + Z; line([x0, yT, back], [x1, yT, back], w, true);
  if (side) { // Höhe an der Seite ohne rechten Flügel, dazu die Länge jeder Reihe, die am linken oder rechten Rand in die Tiefe läuft. Gibt es dort keine oder geht es verwinkelt zu, steht rechts die ganze Tiefe
    const R = lines(), P = R.map(q => plot(q)), rim = i => P.map((q, k) => (i ? q[1] > x1 - .01 : q[0] < x0 + .01) ? k : -1).filter(k => k >= 0), e = R.length - 1 > R.base ? 0 : 1, X = e ? x1 + .10 : x0 - .10, F = Math.max(...rim(e).map(k => P[k][3])); line([X, .02, F], [X, y1 - .012, F], h);
    let deep = false; if (plain()) [x0, x1].forEach((x, i) => rim(i).filter(k => R[k].t & 1).forEach(k => { const { w: q, xs, sum } = stretch(k - R.base); deep = true; line([x, yT, place(q, xs[0])[1]], [x, yT, place(q, xs.at(-1))[1]], sum, true); })); if (!deep) line([x1, yT, -Z], [x1, yT, S.L + Z], side, true); }
  else { const X = right ? x1 + .10 : x0 - .10; line([X, .02, .19], [X, y1 - .012, .19], h); const E = right ? x0 : x1; line([E, yT, -Z], [E, yT, Z], 40, true); } D3.innerHTML = o;
}
/** Maßketten wie auf einer Zeichnung: innen jede Spalte und jede Ebene, außen das Ganze */
function plan() {
  const y1 = S.b[4]; let o = '';
  const chain = (pts, num, sum, [dx, dy]) => { // Punkte im Raum, Zahlen dazwischen, Summe, Richtung nach außen
    const P = pts.map(p => stage.project(...p)), one = num.length < 2, off = (p, k) => [p.x + dx * k, p.y + dy * k], a = P[0], b = P.at(-1), text = (p, q, k, t, c) => { const x = (p.x + q.x) / 2 + dx * k, y = (p.y + q.y) / 2 + dy * k; o += `<text class="tag ${c}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})${dy ? '' : ' rotate(-90)'}">${t}</text>`; };
    const rail = (l, k) => { const q = l.map(p => off(p, k)); o += `<path d="M${q[0].join(' ')}L${q.at(-1).join(' ')}" class="dl"/><path d="${q.map(([x, y]) => `M${x - dy * 5 - dx * 5} ${y - dx * 5 - dy * 5}l${dy * 10 + dx * 10} ${dx * 10 + dy * 10}`).join('')}" class="dt"/>`; };
    if (Math.hypot(b.x - a.x, b.y - a.y) < 12) return; o += `<path d="${(one ? [a, b] : P).map(p => `M${off(p, 5).join(' ')}L${off(p, one ? 22 : 18).join(' ')}`).join('')}${one ? '' : [a, b].map(p => `M${off(p, 18).join(' ')}L${off(p, 48).join(' ')}`).join('')}" class="dx"/>`;
    if (!one) { rail(P, 18); num.forEach((t, i) => { if (Math.hypot(P[i + 1].x - P[i].x, P[i + 1].y - P[i].y) > 25) text(P[i], P[i + 1], 28, t, 'k'); }); } rail([a, b], one ? 22 : 48); text(a, b, one ? 37 : 63, `${sum}<tspan class="cm"> cm</tspan>`, '');
  };
  if (S.look === 'top' && !plain()) { // verwinkelt: außen nur das Ganze, die Breiten stehen auf den Spalten
    const { w, side } = D.size(S.d), [x0, x1, z0, z1] = hull(lines()); chain([[x0, y1, z0], [x1, y1, z0]], [w], w, [0, -1]); chain([[x1, y1, z0], [x1, y1, z1]], [side], side, [1, 0]);
    S.d.cols.forEach((q, c) => { const x = colX(c), [a, m, b] = [0, .5, 1].map(k => stage.project(...at(c, x + wid(q) * k, y1))); if (Math.hypot(b.x - a.x, b.y - a.y) > 15) o += `<text class="tag k" x="${m.x.toFixed(1)}" y="${m.y.toFixed(1)}">${q.w}</text>`; }); return o; }
  if (S.look === 'top') { // jede Reihe hinter ihrem Rücken, eine mit Ecken nur nach außen vor den Fronten: So liegen die Ketten immer außen um das Möbel
    const R = lines(), C = cuts(S.d); R.forEach((_, i) => { const { w, q, xs, sum } = stretch(i - R.base), [hx, hz] = HEAD[w.t], k = [C[i - 1], C[i]].filter(Boolean), s = k.length && k.every(k => k.out) ? 1 : -1; chain(xs.map(x => { const [a, b] = place(w, x, s * Z); return [a, y1, b]; }), q.map(q => q.w), sum, [-hz * s, hx * s]); });
    if (!R.base) { const e = [-Z, Z].map(z => { const [a, b] = place(R[0], R[0].X, z); return [a, y1, b]; }); chain(e, [40], 40, [-1, 0]); } return o; }
  const { w, q, xs, sum } = stretch(S.face), k = q.reduce((a, b) => D.tall(b) > D.tall(a) ? b : a), P = xs.map(x => { const [a, b] = place(w, x); return [a, y1, b]; }), { right, x } = facade().gauge, [gx, gz] = place(w, x), ys = [0]; for (let i = 1; i <= D.own(k); i++) ys.push(levelY(i)); if (D.lifted(k)) ys.push(ys.at(-1) + H20);
  chain(P, q.map(q => q.w), sum, [0, -1]); chain(ys.map(y => [gx, y, gz]), ys.slice(1).map((_, i) => i < D.own(k) ? 40 : 20), D.tall(k), [right ? 1 : -1, 0]); { const y = stage.project(gx, 0, gz).y; o += `<path d="M${L.see[0]} ${y}H${L.see[2]}" class="dx"/>`; } return o;
}
function loop(t) {
  requestAnimationFrame(loop); const raw = prev ? t - prev : 16; if (document.hidden || S.live || theatre?.on) { prev = t; return; }
  if (shop?.covers) { prev = t; shop.frame(t, raw); return; } if (page?.covers) { prev = t; return; }
  if ($('#dlg').open && raw < 45) return; prev = t; const real = Math.min(.05, raw / 1000);
  step(real); cam(real); draw(real); overlay(); if (tour.on) tour.frame(real);
  if (Math.abs(shown - price) > .004) { shown = Math.abs(price - shown) < .6 ? price : damp(shown || price * .6, price, 9, real); $('#priceV').textContent = euro(shown); }
  // Schärfe an das Gerät anpassen, aber nicht, während Teile fliegen: Unter Last kann der Wechsel stocken
  if (finer) { if (!S.adding || t - finerAt > 3000) { ratio = finer; finer = 0; measure(); } }
  else if (!held && !$('#dlg').open) { const r = sharp.feed(raw, t, ratio); if (r !== ratio) { finer = r; finerAt = t; } }
}
window.simpli = { S, tilt, get shop() { return shop; }, get camera() { return camera; }, get page() { return page; }, get lent() { return lent; }, get cinema() { return cinema(); }, watch, assembly, openShop, closeShop, showPiece, backToShop, get holo() { return holo; }, get dolly() { return dolly; }, set dolly(v) { dolly = v; }, dollyTo, get stage() { return stage; }, get car() { return car; }, get ring() { return tones; }, connect, best, load, D, engine: () => engine, step(sec, n = 60) { held = true; for (let t = 0; t < sec; t += 1 / n) { step(1 / n); cam(1 / n); } } };
boot().catch(e => { console.error(e); $('#load').innerHTML = `<b>SIMPLI</b><span>${T('3D startet in diesem Browser nicht. Bitte einmal neu laden.')}</span>${served ? `<nav class="laws"><a href="impressum/">${T('Impressum')}</a><a href="datenschutz/">${T('Datenschutz')}</a></nav>` : ''}`; });
