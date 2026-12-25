// Ablauf: Laden, Auswahl, Einstellungen, Kamera einrichten, Spielen, Ergebnis.
import * as T from '../lib/three.js';
import { Buehne } from './buehne.js';
import { ladeRegal } from './korridor.js';
import { Lauf } from './lauf.js';
import { Ton } from './ton.js';
import { Koerper, zeichneKoerper } from './koerper.js';
import { FARBEN } from './teile.js';
import { ZEICHEN } from './zeichen.js';
import { STIMMEN } from './stimmen.js';
import { t, sprache, setzeSprache, SPRACHEN, anwenden, speicher, zahl, komma } from './sprache.js';

const $ = (s, w = document) => w.querySelector(s), basis = new URL('..', import.meta.url).href;
const oben = $('#oben'), spiel = $('#spiel'), istArtefakt = !!window.claude || /claude(usercontent)?\.(ai|com)/.test(location.hostname);
const grob = matchMedia('(pointer:coarse)').matches, PLANER = document.body.dataset.planer || '../';
const AKTION = { ducken: '--c:var(--blau);--t:#06121a', springen: '--c:var(--gruen);--t:#fff', ausweichen: '--c:var(--gelb);--t:#12161d', schlagen: '--c:var(--rot);--t:#fff' };
const ton = new Ton(), koerper = new Koerper(basis);
let buehne, regal, lauf, stapel, schlange, seite = 'start', letzte = 0, wahl = { tempo: speicher.lies('simpli-tempo') || 'normal', farbe: speicher.lies('simpli-farbe') || 'gelb', modus: 'tasten', feld: 'klein' };

// ---------- Rahmen ----------
$('#tonknopf').innerHTML = ZEICHEN.ton; $('#vollknopf').innerHTML = ZEICHEN.voll;
$('#sprachwahl').innerHTML = Object.keys(SPRACHEN).map(k => `<option value="${k}">${k.toUpperCase()}</option>`).join(''); $('#sprachwahl').value = sprache();
const wege = JSON.parse(document.documentElement.dataset.wege || 'null');
$('#sprachwahl').onchange = e => { if (wege?.[e.target.value]) { speicher.schreib('simpli-sprache', e.target.value); location.href = wege[e.target.value]; return; } setzeSprache(e.target.value); zeige(seite); };
$('#tonknopf').onclick = () => { ton.stumm(ton.an); $('#tonknopf').innerHTML = ton.an ? ZEICHEN.ton : ZEICHEN.stumm; ton.wecken(); };
$('#vollknopf').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : (spiel.requestFullscreen?.() || Promise.resolve()).catch?.(() => {}); };
if (!document.documentElement.requestFullscreen) $('#vollknopf').hidden = true;
document.documentElement.lang = sprache(); anwenden(document);
$('#regalbau').innerHTML = Array.from({ length: 12 }, (_, i) => `<i style="--c:${['#f3f1eb', '#f2c200', '#0caaec', '#26a552', '#e02a20', '#f3f1eb'][(i * 5) % 6]}"></i>`).join('');
const fortschritt = a => [...$('#regalbau').children].forEach((e, i) => e.classList.toggle('da', i < a * 12));

const front = (id, titel, text, { farbe = '', zeichen = '', knapp = false } = {}) => `<button class="front ${farbe} ${knapp ? 'knapp' : ''}" id="${id}"><b>${zeichen ? ZEICHEN[zeichen] : ''}${titel}</b>${text ? `<span>${text}</span>` : ''}</button>`;
/** Die Seite darf man mit zwei Fingern vergrößern, ein Spiel zeigt sie wieder ganz: Solange es läuft, gilt die Grenze maximum-scale. */
const sicht = $('meta[name=viewport]'), weit = sicht?.content;
const spielt = an => { if (sicht) sicht.content = weit + (an ? ',maximum-scale=1' : ''); document.body.classList.toggle('spielt', an); $('#kopf').hidden = an; if (an) window.scrollTo?.(0, 0); };
const versatz = (x = 0, y = 0) => { for (const s of [lauf, stapel]) if (s) s.versatz = { x, y }; };
const schmal = () => innerWidth <= 820 || innerWidth < innerHeight;
const seitlich = () => schmal() ? versatz(0, 0.23) : versatz(0.17, 0);

// ---------- Seiten ----------
function zeige(name) {
  seite = name; snake?.raus();
  if (name === 'start') { spielt(false); koerper.halt(); ton.demoAn = false; wechsle(null); lauf.schau(); seitlich(); oben.innerHTML = `<div class="tafel auswahl"><h2 class="breit">${t('titel')}</h2>${front('w1', t('sprint'), t('sprintText'), { farbe: 'gelb', zeichen: 'schlagen' })}${front('w2', t('vier'), t('vierText'), { farbe: 'blau', zeichen: 'spulen' })}${front('w3', t('snake'), t('snText'), { farbe: 'gruen', zeichen: 'schlange' })}${$('.info') ? `<button class="leise" id="wel">${t('eltern')}</button>` : ''}</div>`; if ($('#wel')) $('#wel').onclick = () => $('.info:not([hidden]) [data-eltern]').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('#w1').onclick = () => { ton.wecken(); zeige('sprint'); }; $('#w2').onclick = () => { ton.wecken(); zeige('vier'); }; $('#w3').onclick = () => { ton.wecken(); zeige('snake'); }; }
  if (name === 'sprint') { spielt(false); wechsle(null); if (!lauf.demo) lauf.schau(); koerper.halt(); seitlich(); sprintTafel(); }
  if (name === 'vier') vierTafel();
  if (name === 'snake') snakeTafel();
}

const segment = (id, werte, jetzt) => `<div class="schalter" id="${id}">${werte.map(([k, n]) => `<button data-w="${k}" aria-pressed="${k === jetzt}">${n}</button>`).join('')}</div>`;
const binde = (id, f) => $('#' + id).addEventListener('click', e => { const b = e.target.closest('[data-w]'); if (!b) return; [...$('#' + id).querySelectorAll('[data-w]')].forEach(x => x.setAttribute('aria-pressed', x === b)); f(b.dataset.w); });

function sprintTafel() {
  oben.innerHTML = `<div class="tafel"><button class="leise" id="zur">${t('zurueck')}</button><h2 class="breit">${t('wie')}</h2>
    ${front('mk', t('kamera'), t('kameraText'), { farbe: 'gelb', zeichen: 'kamera' })}${front('mt', t(grob ? 'wischen' : 'tasten'), t(grob ? 'wischenText' : 'tastenText'), { zeichen: grob ? 'wischen' : 'tasten' })}
    <div class="wahl"><span>${t('tempo')}</span>${segment('tempo', [['gemuetlich', t('gemuetlich')], ['normal', t('normal')], ['schnell', t('schnell')]], wahl.tempo)}</div>
    <div class="wahl"><span>${t('farbe')}</span><div class="farben" id="farben">${['gelb', 'blau', 'gruen', 'rot', 'orange', 'weiss', 'schwarzgrau'].map(f => `<button data-w="${f}" aria-label="${f}" aria-pressed="${f === wahl.farbe}" style="--c:${FARBEN[f]}"></button>`).join('')}</div></div></div>`;
  $('#zur').onclick = () => zeige('start'); $('#mk').onclick = () => { ton.wecken(); kameraFragen('sprint'); }; $('#mt').onclick = () => { ton.wecken(); wahl.modus = 'tasten'; sprintLos(); };
  binde('tempo', w => { wahl.tempo = w; speicher.schreib('simpli-tempo', w); }); binde('farben', w => { wahl.farbe = w; speicher.schreib('simpli-farbe', w); lauf.figur.faerben(w); });
}

// ---------- Kamera einrichten ----------
let nachKamera = 'sprint', wach;
async function kameraFragen(fuer) {
  nachKamera = fuer; seite = 'kamera'; spielt(true); versatz();
  oben.innerHTML = `<div class="kamera"><div><h2 class="breit">${t('kAnfrage')}</h2><p>${t('kAnfrageText')}</p><p>${t('platz')}</p><div class="mitte-knoepfe" style="width:min(340px,82vw);display:grid;gap:12px">${front('kan', t('kStart'), '', { farbe: 'gelb', zeichen: 'kamera', knapp: true })}<button class="leise" id="kzu" style="text-align:center">${t('zurueck')}</button></div></div></div>`;
  $('#kzu').onclick = () => zeige(fuer); $('#kan').onclick = kameraAn;
}
async function kameraAn() {
  ton.wecken(); oben.innerHTML = `<div class="kamera"><div><h2 class="breit" id="kt">${t('kLaedt')}</h2><canvas id="spiegel" width="640" height="480"></canvas><div class="balken"><i id="kb"></i></div><button class="leise" id="kzu" style="text-align:center">${t('ohne')}</button></div></div>`;
  $('#kzu').onclick = () => { koerper.halt(); ohneKamera(); };
  if (!Koerper.moeglich()) return kameraNein();
  if (nachKamera === 'snake') await ladeSnake(); let laeuft = true; const vorschau = () => { const c = $('#spiegel'); if (!laeuft || !c) return; if (!koerper.an) zeichneKoerper(c, koerper.video, null); requestAnimationFrame(vorschau); }; vorschau();
  // In Claude lädt die Seite nach dem Erlauben neu. Der Merker bringt einen danach gleich wieder hierher.
  if (istArtefakt) speicher.schreib('simpli-kamera', `${Date.now()}|${nachKamera}`);
  try { await koerper.start(); } catch (e) { console.warn('Kamera:', e); if (istArtefakt && e.name === 'NotAllowedError') await new Promise(f => setTimeout(f, 1500)); laeuft = false; return kameraNein(e); }
  laeuft = false; try { wach = await navigator.wakeLock?.request('screen'); } catch { /* nicht überall erlaubt */ }
  const c = $('#spiegel'), kt = $('#kt'), kb = $('#kb'); if (!c) return; let alt = '';
  if (koerper.kameras.length > 1) {
    const w = document.createElement('select'); w.className = 'klein'; w.id = 'kwahl'; w.setAttribute('aria-label', t('kWahl')); koerper.kameras.forEach((d, i) => w.add(new Option(d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') || `${t('kWahl')} ${i + 1}`, d.deviceId, false, d.deviceId === koerper.kameraId)));
    w.onchange = () => koerper.wechsle(w.value).catch(e => { console.warn('Kamera:', e); kameraNein(e); }); $('#kzu').before(w);
  }
  const ab = koerper.bei(e => {
    if (e.art === 'weg') { ab(); return kameraNein(); } if (e.art !== 'pose' || !c.isConnected) { if (!c.isConnected) ab(); return; }
    const st = koerper.bewegung.stand(e.punkte); zeichneKoerper(c, koerper.video, e.punkte, { farbe: st === 'gut' ? '#26a552' : '#f2c200' }); c.classList.toggle('gut', st === 'gut');
    const text = t(st === 'gut' ? 'gut2' : st); if (text !== alt) { alt = text; kt.textContent = text; }
    let a = 0; if (st === 'gut') a = koerper.bewegung.einmessen(e.punkte, e.seiten, e.t); else koerper.bewegung.sammeln = []; kb.style.transform = `scaleX(${a})`;
    if (a >= 1) { ab(); ton.spiel('einrasten', { laut: 0.7 }); proben(); }
  });
}
function ohneKamera() { wahl.modus = 'tasten'; nachKamera === 'snake' ? snake.ohne() : nachKamera === 'vier' ? vierLos() : sprintLos(); }
function kameraNein(e, fuer = nachKamera, erneut = kameraAn) {
  nachKamera = fuer; koerper.halt(); oben.innerHTML = `<div class="mitte"><h2 class="breit">${t('kNein')}</h2><p>${t(istArtefakt ? 'kArtefakt' : 'kNeinText')}</p><div class="knoepfe">${front('kohne', t('ohne'), '', { farbe: 'gelb', knapp: true })}${front('knoch', t('erneut'), '', { farbe: 'dunkel', knapp: true })}</div></div>`;
  $('#kohne').onclick = ohneKamera; $('#knoch').onclick = erneut;
}

// Aufwärmen: jede Bewegung einmal zeigen. Die Figur macht alles nach, man sieht sofort, dass die Kamera versteht.
function proben() {
  seite = 'proben'; wahl.modus = 'kamera'; if (nachKamera === 'snake') return snake.koerperProbe(); if (nachKamera === 'vier') return vierLos();
  versatz(0, 0.12); lauf.probe(wahl.farbe); const arten = [['ducken', 'ducken', AKTION.ducken], ['springen', 'springen', AKTION.springen], ['links', 'links', AKTION.ausweichen], ['rechts', 'rechts', AKTION.ausweichen], ['schlagen', 'schlagen', AKTION.schlagen]];
  oben.innerHTML = `<div class="proben"><h2 class="breit" id="pt">${t('probe')}</h2><div class="kacheln">${arten.map(([k, z, f]) => `<div id="p-${k}" style="${f}">${ZEICHEN[z]}${t(k)}</div>`).join('')}</div><button class="front dunkel knapp" id="pdir" style="max-width:300px"><b>${t('direkt')}</b></button></div><canvas id="bildchen" width="320" height="240" style="top:max(16px,env(safe-area-inset-top));bottom:auto"></canvas>`;
  const fertig = new Set(); let los = false; const start = () => { if (los) return; los = true; ab(); ab2(); countdown(() => sprintLos(true)); };
  const gut = k => { const e = $('#p-' + k); if (!e) return; e.classList.add('ok', 'jetzt'); setTimeout(() => e.classList.remove('jetzt'), 260); if (!fertig.has(k)) { fertig.add(k); ton.spiel('rohrhoch', { laut: 0.45, rate: 1 + fertig.size * 0.13, hall: 0.4 }); if (fertig.size === 5) { $('#pt').textContent = t('bereit'); setTimeout(start, 900); } } };
  const ab = koerper.bewegung.bei(e => { if (e.art === 'ducken') gut('ducken'); if (e.art === 'springen') gut('springen'); if (e.art === 'spur' && e.spur) gut(e.spur < 0 ? 'links' : 'rechts'); if (e.art === 'hieb') { gut('schlagen'); lauf.figur.schlag(e.hand); ton.spiel('wusch', { laut: 0.4 }); } });
  const ab2 = koerper.bei(e => { const c = $('#bildchen'); if (e.art === 'pose' && c) { zeichneKoerper(c, koerper.video, e.punkte); lauf.koerper(e.zustand, e.welt, e.t); } });
  $('#pdir').onclick = start;
}

function countdown(f) { oben.innerHTML = '<div id="zaehler"></div>'; let n = 3; const z = () => { const e = $('#zaehler'); if (!e) return; if (!n) { e.remove(); ton.spiel('rohrhoch', { laut: 0.5, rate: 2, hall: 0.5 }); return f(); } e.textContent = n--; e.classList.remove('schlag'); void e.offsetWidth; e.classList.add('schlag'); ton.spiel('rohrhoch', { laut: 0.4, rate: 1 }); setTimeout(z, 720); }; z(); }

// ---------- Sprint spielen ----------
let abKoerper = [], sichtWeg = 0;
const loesen = () => { abKoerper.forEach(f => f()); abKoerper = []; };
function sprintLos(weiter) {
  ladeStimme(); seite = 'lauf'; spielt(true); versatz(); wechsle(null); const kam = wahl.modus === 'kamera';
  oben.innerHTML = `<div class="anzeige"><span class="punkte" id="pk">0</span><small id="eb"></small><div class="lebenreihe" id="lb"></div></div><div id="ansage" class="aus" aria-live="polite"></div><div id="urteil"></div><div id="hinweis">${t(kam ? 'hilfeKamera' : grob ? 'hilfeWisch' : 'hilfeTasten')}</div>
    <div class="spielknoepfe"><button class="klein" id="ksicht" data-ta="ansicht">${ZEICHEN.auge}</button><button class="klein" id="kpause" data-ta="pause">${ZEICHEN.pause}</button></div>${kam ? '<canvas id="bildchen" width="320" height="240"></canvas>' : ''}`;
  anwenden(oben); $('#kpause').onclick = () => pause(); $('#ksicht').onclick = () => { lauf.ansicht = lauf.ansicht === 'hinten' ? 'augen' : 'hinten'; };
  setTimeout(() => $('#hinweis')?.classList.add('aus'), 9000);
  loesen(); lauf.start({ modus: wahl.modus, tempo: wahl.tempo, farbe: wahl.farbe, lernen: true }); ansageAlt = '';
  if (kam) {
    abKoerper = [koerper.bei(e => { if (e.art === 'weg') return pause(); if (e.art !== 'pose') return; lauf.koerper(e.zustand, e.welt, e.t); const c = $('#bildchen'); if (c && (++bildNr & 1)) zeichneKoerper(c, koerper.video, e.punkte); sichtWeg = e.zustand.da ? 0 : sichtWeg || performance.now(); if (sichtWeg && performance.now() - sichtWeg > 1700 && lauf.phase === 'lauf') verloren(); }), koerper.bewegung.bei(e => lauf.koerperEreignis(e))]; sichtWeg = 0;
  }
}
let takt = 0, bildNr = 0, ansageAlt = '';

function pause() {
  if (spieler()) return spieler().pause(); if (lauf.phase !== 'lauf') return; lauf.pause(true);
  const d = document.createElement('div'); d.className = 'mitte'; d.id = 'pausentafel'; d.innerHTML = `<h2 class="breit">${t('pause')}</h2><div class="knoepfe">${front('pw', t('weiter'), '', { farbe: 'gelb', knapp: true })}${front('pn', t('nochmal'), '', { knapp: true })}${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d);
  $('#pw').onclick = () => { d.remove(); ton.wecken(); lauf.pause(false); }; $('#pn').onclick = () => sprintLos(); $('#pm').onclick = () => { loesen(); zeige('start'); }; $('#pw').focus({ preventScroll: true });
}
function verloren() {
  lauf.pause(true); const d = document.createElement('div'); d.className = 'mitte'; d.innerHTML = `<h2 class="breit">${t('weg')}</h2><p>${t('wegText')}</p><div class="knoepfe">${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d); let da = 0;
  const ab = koerper.bei(e => { if (e.art !== 'pose') return; if (e.zustand.da) da = da || performance.now(); else da = 0; if (da && performance.now() - da > 900) { ab(); d.remove(); sichtWeg = 0; lauf.pause(false); } }); $('#pm').onclick = () => { ab(); loesen(); zeige('start'); };
}

function melde(was, w, extra) {
  if (was === 'stand') { const p = $('#pk'), e = $('#eb'); if (p) p.textContent = zahl(w.punkte); if (e) e.textContent = `${t('ebene')} ${w.ebene}${w.serie > 2 ? ` – ${w.serie} ${t('serie')}` : ''}`; }
  if (was === 'leben') { const l = $('#lb'); if (l) l.innerHTML = Array.from({ length: lauf.t.leben }, (_, i) => ZEICHEN.leben.replace('class="z"', `class="z ${i < w ? '' : 'leer'}"`)).join(''); }
  if (was === 'ansage') {
    const e = $('#ansage'); if (!e) return; if (!w) { if (ansageAlt) { e.classList.add('aus'); ansageAlt = ''; } return; }
    const h = w.h; let k = h.art; if (k === 'ausweichen') { const s = lauf.sp.spur, f = h.frei.reduce((a, b) => Math.abs(b - s) < Math.abs(a - s) ? b : a); k = f === s ? (f === 0 ? 'mitte' : f < 0 ? 'links' : 'rechts') : f === 0 && s !== 0 ? 'mitte' : f < s ? 'links' : 'rechts'; }
    const id = h.takt + k; if (id !== ansageAlt) { if (!ansageAlt.startsWith(h.takt)) stimme(k); ansageAlt = id; e.style.cssText = AKTION[h.art]; e.innerHTML = ZEICHEN[k] + `<span>${t(k)}</span>`; e.classList.remove('aus'); } e.style.setProperty('--a', Math.max(0, Math.min(1, w.rest / 2.4)).toFixed(3));
  }
  if (was === 'urteil') { const u = $('#urteil'); if (!u) return; const f = { ducken: '#8fe0ff', springen: '#8df0ae', ausweichen: '#ffe27a', schlagen: '#ffb0a8' }[w.art]; u.style.color = w.g === 'daneben' ? '#fff' : f; u.innerHTML = w.g === 'daneben' ? `${t('daneben')}${w.lern ? `<small>${t('nochmalLern')}</small>` : ''}` : `${t(w.g)}<small>+${w.plus}</small>`; zeig(u); if (w.g === 'perfekt' && w.serie % 6 === 0) stimme('perfekt'); }
  if (was === 'ruf') { const u = $('#urteil'); if (u) { u.style.color = '#fff'; u.textContent = t(w.was); zeig(u); } }
  if (was === 'ebene') { stimme('ebene'); const u = $('#urteil'); if (u) { u.style.color = '#fff'; u.innerHTML = `${t('ebene')} ${w}<small>+500</small>`; zeig(u); } }
  if (was === 'schluss') { loesen(); $('#ansage')?.classList.add('aus'); $('#hinweis')?.classList.add('aus'); }
  if (was === 'ende') ergebnis(w);
}
const zeig = u => { u.classList.remove('zeig'); void u.offsetWidth; u.classList.add('zeig'); };

function ergebnis(b) {
  seite = 'ergebnis'; seitlich(); $('#kopf').hidden = false; const n = b.bau.length, schl = `simpli-rekord-${b.modus}-${b.tempo}`, alt = +(speicher.lies(schl) || 0), neu = b.punkte > alt && b.punkte > 0; if (neu) speicher.schreib(schl, b.punkte);
  const z = b.zeiten.length ? b.zeiten.reduce((a, c) => a + c, 0) / b.zeiten.length : 0; if (neu && alt) [1, 1.26, 1.5, 2, 2.52].forEach((r, i) => ton.spiel('rohrhoch', { laut: 0.4, rate: r, wann: (ton.ctx?.currentTime || 0) + 0.3 + i * 0.1, hall: 0.5 }));
  oben.innerHTML = `<div class="tafel ergebnis"><h2 class="breit">${n === 0 ? t('endeTitel0') : n === 1 ? t('endeTitel1') : t('endeTitel', { n: Math.min(n, 18) })}</h2><div class="gross">${zahl(b.punkte)}<small>${neu ? t('neuBest') : `${t('best')} ${zahl(alt)}`}</small></div>
    <div class="zaehl">${Object.keys(AKTION).map(a => `<div style="${AKTION[a]}">${ZEICHEN[a === 'ausweichen' ? 'rechts' : a]}${b.arten[a]}</div>`).join('')}</div><div class="werte"><span>${t('perfekt').replace(/[!¡]/g, '')} <b>${b.perfekt}</b></span><span>${t('serie')} <b>${b.serie}</b></span>${z ? `<span>${t('reaktion')} <b>${t('sek', { s: komma(z, 2) })}</b></span>` : ''}</div>
    ${front('en', t('nochmal'), '', { farbe: 'gelb', knapp: true })}<a class="front knapp" id="ep" href="${PLANER}"><b>${ZEICHEN.planen}${t('planen')}</b></a><div class="reihe"><button class="leise" id="et">${t('teilen')}</button><button class="leise" id="em">${t('menue')}</button></div></div>`;
  $('#en').onclick = () => { ton.wecken(); if (wahl.modus === 'kamera') { spielt(true); versatz(); lauf.probe(wahl.farbe); countdown(() => sprintLos()); } else sprintLos(); }; $('#em').onclick = () => { zeige('start'); }; $('#et').onclick = e => teilen(e.target, b.punkte, t('sprint'));
}
async function teilen(k, p, g) { const text = t('teilenText', { p: zahl(p), g }), url = istArtefakt ? '' : location.href.split('#')[0]; try { if (navigator.share && !istArtefakt) return await navigator.share({ text, url }); await navigator.clipboard.writeText(`${text} ${url}`.trim()); k.textContent = t('kopiert'); } catch { /* abgebrochen */ } }

// ---------- Ansagen ----------
const stimmen = {}; async function ladeStimme() { const l = sprache(); if (stimmen[l] || !ton.ctx) return; stimmen[l] = {}; try { const plan = STIMMEN[l], roh = await (await fetch(`${basis}daten/stimme_${l}.mp3`)).arrayBuffer(), b = await ton.ctx.decodeAudioData(roh); for (const k in plan) { const [a, d] = plan[k], n = Math.floor(d * b.sampleRate), o = Math.floor(a * b.sampleRate), c = ton.ctx.createBuffer(1, n, b.sampleRate); c.copyToChannel(b.getChannelData(0).subarray(o, o + n), 0); stimmen[l][k] = c; } } catch (e) { console.warn('Stimme:', e); } }
function stimme(k) { const p = stimmen[sprache()]; if (p?.[k]) ton.stimme(p[k], 1.25); }

// ---------- 4D ----------
let vier; async function vierTafel() { seite = 'vier'; await ladeVier(); vier.tafel(); }
async function ladeVier() { if (vier) return; const m = await import('./vier.js'); vier = m.verbinde({ $, oben, t, front, segment, binde, zeige, spielt, versatz, seitlich, schmal, ton, koerper, zeichneKoerper, buehne, regal, wahl, grob, ZEICHEN, zahl, speicher, teilen, kameraFragen, countdown, PLANER, anwenden, wechsle, setzeSeite: s => { seite = s; }, setzeStapel: s => { stapel = s; } }); }
async function vierLos() { await ladeVier(); vier.los(); }

// ---------- Snake ----------
let snake; async function ladeSnake() { if (snake) return; const m = await import('./snake.js'); snake = m.verbinde({ $, oben, t, front, segment, binde, zeige, spielt, ton, koerper, zeichneKoerper, kameraFragen, kameraNein, countdown, basis, buehne, wahl, grob, ZEICHEN, zahl, speicher, teilen, PLANER, anwenden, wechsle, seite: () => seite, setzeSeite: s => { seite = s; }, setzeSchlange: s => { schlange = s; } }); }
async function snakeTafel() { seite = 'snake'; await ladeSnake(); if (seite === 'snake') snake.tafel(); }
// Spiele mit eigener Bedienung, solange sie laufen
const spieler = () => ({ vierlauf: vier, snakelauf: snake })[seite];
let aktiv = null; function wechsle(s) { aktiv = s; const z = s || lauf; if (z && buehne) { buehne.beiGroesse = (w, h) => { lauf.beiGroesse(w, h); stapel?.beiGroesse(w, h); schlange?.beiGroesse(w, h); }; if (buehne.spiegel) { const sp = z.spiegelDaten?.() || { boden: lauf.korridor.bodenM, verstecken: [lauf.korridor.bodenM] }; Object.assign(buehne.spiegel, { dimmen: null, ...sp }); } } }

// ---------- Eingaben ----------
const T1 = { ArrowLeft: 'links', KeyA: 'links', ArrowRight: 'rechts', KeyD: 'rechts', ArrowUp: 'hoch', KeyW: 'hoch', ArrowDown: 'runter', KeyS: 'runter', Space: 'hieb', KeyX: 'hieb', Enter: 'hieb' };
addEventListener('keydown', e => {
  if (e.target.closest?.('select,input,a')) return; if (spieler()) { if (spieler().taste(e, true)) e.preventDefault(); return; }
  if (seite !== 'lauf') return; if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if ($('#pausentafel')) $('#pw').click(); else pause(); return; } if ($('#pausentafel')) return; if (e.code === 'KeyC') $('#ksicht')?.click();
  const a = T1[e.code]; if (a) { e.preventDefault(); if (!e.repeat) lauf.taste(a); }
});
addEventListener('keyup', e => { if (spieler()) return spieler().taste(e, false); if (T1[e.code] === 'runter') lauf?.taste('runter-los'); });
let zug = null;
spiel.addEventListener('pointerdown', e => { if (e.target.closest('button,a,select,.tafel,.mitte,.kamera')) return; if (spieler()) return spieler().zeiger('ab', e); if (seite !== 'lauf') return; zug = { x: e.clientX, y: e.clientY, t: performance.now(), weg: false, id: e.pointerId }; });
spiel.addEventListener('pointermove', e => { if (spieler()) return spieler().zeiger('zieh', e); if (!zug || zug.id !== e.pointerId) return; const dx = e.clientX - zug.x, dy = e.clientY - zug.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; Math.abs(dx) > Math.abs(dy) ? lauf.taste(dx < 0 ? 'links' : 'rechts') : lauf.taste(dy < 0 ? 'hoch' : 'runter'); zug.x = e.clientX; zug.y = e.clientY; if (!zug.weg) zug.runter = dy > Math.abs(dx); zug.weg = true; });
for (const n of ['pointerup', 'pointercancel']) spiel.addEventListener(n, e => { if (spieler()) return spieler().zeiger('auf', e); if (!zug || zug.id !== e.pointerId) return; if (!zug.weg && n === 'pointerup' && performance.now() - zug.t < 400) lauf.taste('hieb'); lauf.taste('runter-los'); zug = null; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (seite === 'lauf' && lauf.phase === 'lauf') pause(); spieler()?.pause(); ton.ctx?.suspend(); } else { letzte = 0; ton.ctx?.resume(); } });
addEventListener('resize', () => { if (['start', 'sprint', 'vier', 'ergebnis'].includes(seite)) seitlich(); });

const SPRUNG = { sprint: 'sprint', '4d': 'vier', snake: 'snake' };
addEventListener('hashchange', () => { const h = location.hash.slice(1), z = SPRUNG[h]; if (z && !document.body.classList.contains('spielt')) { scrollTo(0, 0); zeige(z); } });
document.addEventListener('click', e => { const a = e.target.closest?.('a[href="#sprint"],a[href="#4d"],a[href="#snake"]'); if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); scrollTo(0, 0); zeige(SPRUNG[location.hash.slice(1)]); } });

// ---------- Start ----------
function schleife(z) {
  requestAnimationFrame(schleife); if (window.__halt) return; const ms = letzte ? z - letzte : 16; letzte = z;
  const sichtbar = document.body.classList.contains('spielt') || scrollY < innerHeight; if (!sichtbar || (seite === 'kamera' && (++takt % 12))) return;
  buehne.messen(ms); (aktiv || lauf).tick(ms / 1000);
}
(async () => {
  let n = 0; const plus = () => fortschritt(++n / 6);
  try {
    if (!document.createElement('canvas').getContext('webgl2')) { $('#laden p').textContent = t('keinGL'); return; }
    plus(); buehne = new Buehne($('#leinwand')); regal = await ladeRegal(basis, buehne.stufe, plus); lauf = new Lauf(buehne, regal, ton, melde); lauf.vorwaermen(); plus();
    wechsle(null); const wunsch = document.body.dataset.spiel || location.hash.slice(1); zeige(wunsch === 'sprint' ? 'sprint' : 'start'); if (wunsch === '4d' || wunsch === 'snake') zeige(SPRUNG[wunsch]);
    const [wann, fuer] = (speicher.lies('simpli-kamera') || '').split('|'); if (wann) { speicher.schreib('simpli-kamera', ''); if (Date.now() - wann < 60000) { if (fuer === 'snake') await ladeSnake(); kameraFragen(['vier', 'snake'].includes(fuer) ? fuer : 'sprint'); } }
    if (new URLSearchParams(location.search).has('kamera')) { const fuer = ['vier', 'snake'].includes(seite) ? seite : 'sprint'; if (fuer === 'snake') await ladeSnake(); kameraFragen(fuer); }
    lauf.tick(0.016); requestAnimationFrame(z => { letzte = z; schleife(z); $('#laden').classList.add('weg'); setTimeout(() => $('#laden').remove(), 700); });
    window.bereit = 1; window.__sp = { get lauf() { return lauf; }, get stapel() { return stapel; }, buehne, ton, koerper, zeige, wahl, sprintLos, get vier() { return vier; }, get snake() { return snake; }, get schlange() { return schlange; }, get aktiv() { return aktiv; } };
  } catch (e) { console.error(e); $('#laden p').textContent = t('fehlerLaden'); }
})();
