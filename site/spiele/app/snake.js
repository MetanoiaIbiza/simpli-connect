// Bedienung für Simpli Snake: Tasten, Wischen, das eigene Zimmer im Kamerabild und der eigene Körper
import { ladeSchlange, STRAFE, VERLUST } from './schlange.js';
import { LACK } from './original.js';
import { Umgebung, armRichtung } from './umgebung.js';

export function verbinde(k) {
  const { $, oben, t, front, ton, wahl, ZEICHEN, zahl, speicher, koerper } = k; let s, laedt, zug = null, finger = new Map(), art = 'tasten', um = null, ab = [], versuch = 0;
  const FARBE = ['gruen', 'gelb', 'blau', 'rot', 'orange', 'weiss']; wahl.rand = speicher.lies('simpli-snake-rand') || 'fest'; wahl.kopf = FARBE.find(f => f === speicher.lies('simpli-snake-farbe')) || 'gruen';
  const fliegt = (w, html, art) => { const e = document.createElement('i'); e.className = `plus ${art}`; e.innerHTML = html; e.style.left = `${Math.min(0.86, Math.max(0.14, w.x)) * 100}%`; e.style.top = `${Math.min(0.9, Math.max(0.16, w.y)) * 100}%`; oben.append(e); setTimeout(() => e.remove(), art === 'minus' ? 1500 : 900); };
  const melde = (was, w) => {
    if (was === 'stand') { const p = $('#pk'), e = $('#eb'); if (p) p.textContent = zahl(w.punkte); if (e) e.textContent = `${t('snLang', { n: w.laenge })}${w.serie > 1 ? ` – ${w.serie} ${t('serie')}` : ''}`; }
    if (was === 'plus') fliegt(w, `+${w.plus}`, w.gold ? 'gold' : '');
    if (was === 'glas') fliegt(w, `${w.minus ? `−${w.minus}` : ''}<small>${t('snWeg', { n: w.module })}</small>`, 'minus');
    if (was === 'glasda') { const h = $('#hinweis'); if (h) { h.textContent = t('snGlasDa', { p: STRAFE, n: VERLUST }); h.classList.remove('aus'); hinweisWeg(5200); } }
    if (was === 'ebene') { const u = $('#urteil'); if (u) { u.style.color = '#fff'; u.innerHTML = `${t('ebene')} ${w}<small>${t('snSchneller')}</small>`; u.classList.remove('zeig'); void u.offsetWidth; u.classList.add('zeig'); } }
    if (was === 'karte') karte(w);
    if (was === 'bums') { $('#karte')?.remove(); $('#bildchen')?.remove(); $('#hinweis')?.classList.add('aus'); $('.spielknoepfe')?.remove(); loesen(); }
    if (was === 'ende') ergebnis(w);
  };
  // Die Bauteile des Konfigurators kommen erst, wenn jemand Snake öffnet
  const lade = () => laedt ||= ladeSchlange(k.buehne, k.basis, ton, melde).then(x => { s = x; k.setzeSchlange(s); return s; }).catch(e => { laedt = null; throw e; });
  const loesen = () => { ab.forEach(f => f()); ab = []; }, runde = () => ({ tempo: wahl.tempo, rand: wahl.rand, farbe: wahl.kopf, ruhe: art === 'koerper' ? 0.62 : art === 'raum' ? 0.85 : 1 });
  /** Kamera aus, zurück ins Studio */
  function raus() { versuch++; loesen(); um?.aus(); um = null; art = 'tasten'; s?.umgib(null); }

  async function tafel() {
    raus(); k.spielt(false); koerper.halt(); k.setzeSeite('snake');
    oben.innerHTML = `<div class="tafel eng"><button class="leise" id="zur">${t('zurueck')}</button><h2 class="breit">${t('snake')}</h2><p>${t('snZiel')}</p>${front('ml', t('snLos'), t(k.grob ? 'snWisch' : 'snTasten'), { farbe: 'gruen', zeichen: k.grob ? 'wischen' : 'tasten' })}${front('mk', t('kamera'), t('snKamText'), { zeichen: 'kamera' })}
      <div class="wahl"><span>${t('snRand')}</span>${k.segment('rand', [['fest', t('snFest')], ['offen', t('snOffen')]], wahl.rand)}</div><div class="wahl"><span>${t('tempo')}</span>${k.segment('tempo', [['gemuetlich', t('gemuetlich')], ['normal', t('normal')], ['schnell', t('schnell')]], wahl.tempo)}</div>
      <div class="wahl"><span>${t('farbe')}</span><div class="farben" id="farben">${FARBE.map(f => `<button data-w="${f}" aria-label="${f}" aria-pressed="${f === wahl.kopf}" style="--c:${LACK[f].hex}"></button>`).join('')}</div></div></div>`;
    $('#zur').onclick = () => k.zeige('start'); $('#ml').onclick = () => { ton.wecken(); los(); }; $('#mk').onclick = () => { ton.wecken(); kameraWahl(); }; const demo = () => s?.start({ demo: true, rand: wahl.rand, farbe: wahl.kopf });
    k.binde('rand', w => { wahl.rand = w; speicher.schreib('simpli-snake-rand', w); demo(); }); k.binde('tempo', w => { wahl.tempo = w; speicher.schreib('simpli-tempo', w); }); k.binde('farben', w => { wahl.kopf = w; speicher.schreib('simpli-snake-farbe', w); s?.faerbe(w); });
    try { await lade(); } catch (e) { console.error(e); if (k.seite() === 'snake') $('#ml span').textContent = t('fehlerLaden'); return; }
    if (k.seite() !== 'snake') return; k.wechsle(s); if (!s.demo || s.rand !== wahl.rand) demo(); s.faerbe(wahl.kopf);
  }

  // ---------- Kamera ----------
  function kameraWahl() {
    const raum = front('kr', t('snRaum'), t(k.grob ? 'snRaumText' : 'snRaumTextPC'), { farbe: k.grob ? 'gruen' : '', zeichen: 'raum' }), leib = front('kl', t('snKoerper'), t('snKoerperText'), { farbe: k.grob ? '' : 'gruen', zeichen: 'armrechts' });
    oben.innerHTML = `<div class="tafel"><button class="leise" id="zur">${t('zurueck')}</button><h2 class="breit">${t('snKamTitel')}</h2>${k.grob ? raum + leib : leib + raum}<p>${t('kAnfrageText')}</p></div>`;
    $('#zur').onclick = tafel; $('#kr').onclick = raumAn; $('#kl').onclick = () => { ton.wecken(); k.kameraFragen('snake'); };
  }
  async function raumAn() {
    ton.wecken(); const lage = Umgebung.lageFragen(), nr = ++versuch; k.setzeSeite('snakekamera'); k.spielt(true);
    oben.innerHTML = `<div class="kamera"><div><h2 class="breit">${t('snKStart')}</h2><p>${t('kAnfrageText')}</p><button class="leise" id="kzu" style="text-align:center">${t('zurueck')}</button></div></div>`; $('#kzu').onclick = tafel; let u;
    try { if (!Umgebung.moeglich()) throw new Error('keine Kamera'); await lage; await lade(); u = new Umgebung(k.buehne); await u.an(() => { if (um !== u) return; loesen(); raus(); k.kameraNein(null, 'snake', raumAn); }); } catch (e) { u?.aus(); if (nr !== versuch) return; console.warn('Kamera:', e); return k.kameraNein(e, 'snake', raumAn); }
    if (nr !== versuch) return u.aus(); um = u; art = 'raum'; s.umgib(um); k.wechsle(s); s.start(runde()); stellen();
  }
  // Das Feld hinlegen: Es folgt dem Blick, bis man „Hier spielen“ drückt
  function stellen() {
    s.phase = 'stellen'; um.fest = false; k.setzeSeite('snakelauf'); k.spielt(true); const m = n => Math.round(n * 0.38 / s.masstab);
    oben.innerHTML = `<div class="stellen"><p id="stelltext" aria-live="polite"></p><div class="reihe"><button class="klein" id="gk" aria-label="${t('snKleiner')}">−</button><button class="klein" id="gg" aria-label="${t('snGroesser')}">+</button><button class="klein weit" id="ge" aria-pressed="${um.echt}" hidden>${t('snEcht', { b: m(s.nx), l: m(s.nz) })}</button></div>${front('hier', t('snHier'), '', { farbe: 'gruen', zeichen: 'ort', knapp: true })}<button class="leise" id="kzu">${t('zurueck')}</button></div>`;
    const gr = f => { um.echt = false; um.gross = Math.min(2.2, Math.max(0.45, um.gross * f)); $('#ge').setAttribute('aria-pressed', false); }; $('#gk').onclick = () => gr(1 / 1.18); $('#gg').onclick = () => gr(1.18); $('#ge').onclick = e => { um.echt = !um.echt; um.gross = 1; e.target.setAttribute('aria-pressed', um.echt); }; $('#kzu').onclick = tafel;
    const sag = () => { const p = $('#stelltext'); if (!p || !um) return clearInterval(uhr2); $('#ge').hidden = !um.lage; const x = t(um.zuFlach ? 'snFlach' : um.lage ? 'snStell' : 'snStellPC'); if (p.textContent !== x) p.textContent = x; }, uhr2 = setInterval(sag, 200); sag();
    $('#hier').onclick = () => { ton.wecken(); um.fest = true; s.raumSpiegeln(um.spiegelung()); ton.spiel('schiene', { laut: 0.6 }); s.welle(0, 0, s.kopfF, 1.6); leiste(); s.phase = 'lauf'; s.wartet = 1.1; };
  }

  // Mit dem Körper: erst jede Richtung einmal zeigen, dann geht es los
  const PFEIL = { links: 'armlinks', rechts: 'armrechts', hoch: 'armhoch', runter: 'ducken' };
  function lenker(f) {
    let alt = null, neu = null, n = 0; return [koerper.bei(e => { if (e.art !== 'pose' || !e.zustand.da) return; const r = armRichtung(e.zustand.haende); n = r === neu ? n + 1 : 1; neu = r; if (n >= 2 && r !== alt) { alt = r; if (r) f(r); } }),
      koerper.bewegung.bei(e => { if (e.art === 'springen') f('hoch'); if (e.art === 'ducken') f('runter'); if (e.art === 'spur' && e.spur) f(e.spur < 0 ? 'links' : 'rechts'); })];
  }
  async function koerperProbe() {
    const nr = ++versuch; try { await lade(); } catch (e) { console.error(e); return tafel(); } if (nr !== versuch) return; loesen(); um?.aus(); art = 'koerper'; um = new Umgebung(k.buehne).mitKoerper(koerper.video); s.umgib(um); k.wechsle(s); s.start(runde()); s.phase = 'stellen'; k.setzeSeite('snakelauf'); k.spielt(true);
    oben.innerHTML = `<div class="proben"><h2 class="breit" id="pt">${t('snProbe')}</h2><div class="kacheln vier">${Object.keys(PFEIL).map(r => `<div id="p-${r}" style="--c:var(--gruen);--t:#04130a">${ZEICHEN[PFEIL[r]]}${t(`sn_${r}`)}</div>`).join('')}</div><button class="front dunkel knapp" id="pdir" style="max-width:300px"><b>${t('direkt')}</b></button></div>`;
    const fertig = new Set(); let weg = false; const start = () => { if (weg) return; weg = true; loesen(); k.countdown(los); };
    ab = lenker(r => { const e = $(`#p-${r}`); if (!e) return; e.classList.add('ok', 'jetzt'); setTimeout(() => e.classList.remove('jetzt'), 260); if (fertig.has(r)) return; fertig.add(r); ton.spiel('rohrhoch', { laut: 0.45, rate: 1 + fertig.size * 0.13, hall: 0.4 }); if (fertig.size === 4) { $('#pt').textContent = t('bereit'); setTimeout(start, 900); } }); $('#pdir').onclick = start;
  }
  function mitKoerper() {
    let fehlt = 0; ab = [...lenker(r => s.lenke(r)), koerper.bei(e => {
      if (e.art === 'weg') return pause(); if (e.art !== 'pose') return; const c = $('#bildchen'); if (c) k.zeichneKoerper(c, koerper.video, e.punkte, { farbe: '#26a552' }); const jetzt = performance.now(); fehlt = e.zustand.da ? 0 : fehlt || jetzt;
      if (fehlt && jetzt - fehlt > 1700 && s.phase === 'lauf') { fehlt = 0; verloren(); }
    })];
  }
  function verloren() {
    s.phase = 'pause'; ton.halt(); const d = document.createElement('div'); d.className = 'mitte'; d.id = 'fehlt'; d.innerHTML = `<h2 class="breit">${t('weg')}</h2><p>${t('wegText')}</p><div class="knoepfe">${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d); let da = 0;
    const los = koerper.bei(e => { if (e.art !== 'pose') return; da = e.zustand.da ? da || performance.now() : 0; if (da && performance.now() - da > 900) { los(); d.remove(); s.phase = 'lauf'; s.wartet = 0.8; } }); ab.push(los); $('#pm').onclick = () => k.zeige('start');
  }

  // ---------- Runde ----------
  function leiste() {
    loesen(); const kam = art !== 'tasten'; oben.innerHTML = `<div class="anzeige"><span class="punkte" id="pk">0</span><small id="eb"></small></div>${kam ? '' : '<canvas id="karte" aria-hidden="true"></canvas>'}<div id="urteil"></div><div id="hinweis">${t(hilfe())}</div><div class="spielknoepfe">${art === 'raum' ? `<button class="klein" id="kort" data-ta="snOrt">${ZEICHEN.ort}</button>` : art === 'tasten' ? `<button class="klein" id="ksicht" data-ta="ansicht">${ZEICHEN.auge}</button>` : ''}<button class="klein" id="kpause" data-ta="pause">${ZEICHEN.pause}</button></div>${art === 'koerper' ? '<canvas id="bildchen" width="320" height="240"></canvas>' : ''}`;
    k.anwenden(oben); $('#kpause').onclick = pause; if ($('#ksicht')) $('#ksicht').onclick = sicht; if ($('#kort')) $('#kort').onclick = () => { if (s.phase !== 'lauf') return; ton.halt(); stellen(); }; hinweisWeg(art === 'koerper' ? 11000 : 6500); s.stand(); if (art === 'koerper') mitKoerper();
  }
  async function los() {
    const nr = versuch; try { await lade(); } catch (e) { console.error(e); return; } if (nr !== versuch) return; k.wechsle(s); k.setzeSeite('snakelauf'); k.spielt(true); zug = null; finger.clear(); if (art !== 'tasten') s.ansicht = 'oben'; leiste(); s.start(runde()); if (um) s.wartet = 1;
  }
  // Kleine Karte beim Mitfahren: Dort sieht man, wo das nächste Modul und die Glaswürfel liegen
  function karte(s) {
    const c = $('#karte'); if (!c) return; const e = 4, B = s.nx * e + 2, H = s.nz * e + 2, d = 3; if (c.width !== B * d || c.height !== H * d) { c.width = B * d; c.height = H * d; c.style.width = B > H ? '132px' : '84px'; }
    c.style.opacity = s.folge; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, B, H); g.fillStyle = 'rgba(9,13,20,.86)'; g.fillRect(0, 0, B, H); const p = (x, z, f, r = 0) => { g.fillStyle = f; g.fillRect(1.4 + x * e - r, 1.4 + z * e - r, e - 0.8 + 2 * r, e - 0.8 + 2 * r); };
    for (let i = s.koerper.length; i >= 1; i--) { const z = s.z(s.k - i); p(z.x, z.z, '#8d97a6'); } const h = s.z(s.k); p(h.x, h.z, LACK[s.farbName].hex, 0.6); g.strokeStyle = '#ff5140'; g.lineWidth = 1.1; for (const q of s.glaeser) g.strokeRect(1.6 + q.x * e, 1.6 + q.z * e, e - 1.2, e - 1.2); if (s.essen) p(s.essen.x, s.essen.z, `#${s.essen.f.getHexString()}`, 0.9 + 0.7 * Math.sin(s.echt * 6)); if (s.goldT) p(s.goldT.x, s.goldT.z, '#ffd23c', 1.2 + 0.8 * Math.sin(s.echt * 11)); g.strokeStyle = '#ffffff55'; g.lineWidth = 0.8; g.strokeRect(0.4, 0.4, B - 0.8, H - 0.8);
  }
  const hilfe = () => art === 'koerper' ? 'snHilfeK' : art === 'raum' ? (k.grob ? 'snHilfeR' : 'snHilfeRPC') : s?.ansicht === 'folgen' ? (k.grob ? 'snHilfeFT' : 'snHilfeF') : k.grob ? 'snHilfeT' : 'snHilfe';
  let uhr; const hinweisWeg = ms => { clearTimeout(uhr); uhr = setTimeout(() => $('#hinweis')?.classList.add('aus'), ms); };
  function sicht() { if (art !== 'tasten') return; s.wechsleAnsicht(); const h = $('#hinweis'); if (h) { h.textContent = t(hilfe()); h.classList.remove('aus'); hinweisWeg(4500); } $('#ksicht')?.blur(); }

  function pause() {
    if (!s || s.phase !== 'lauf') return; s.phase = 'pause'; ton.halt(); const d = document.createElement('div'); d.className = 'mitte'; d.id = 'pausentafel'; d.innerHTML = `<h2 class="breit">${t('pause')}</h2><div class="knoepfe">${front('pw', t('weiter'), '', { farbe: 'gelb', knapp: true })}${front('pn', t('nochmal'), '', { knapp: true })}${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d);
    $('#pw').onclick = () => { d.remove(); ton.wecken(); s.phase = 'lauf'; s.wartet = 0.6; }; $('#pn').onclick = los; $('#pm').onclick = () => k.zeige('start'); $('#pw').focus({ preventScroll: true });
  }

  function ergebnis(w) {
    const schl = `simpli-rekord-snake-${w.rand}-${w.tempo}`, alt = +(speicher.lies(schl) || 0), neu = w.punkte > alt; if (neu) speicher.schreib(schl, w.punkte); k.setzeSeite('ergebnis'); $('#kopf').hidden = !!um;
    if (neu && alt) [1, 1.26, 1.5, 2, 2.52].forEach((r, i) => ton.spiel('rohrhoch', { laut: 0.4, rate: r, wann: (ton.ctx?.currentTime || 0) + 0.3 + i * 0.1, hall: 0.5 }));
    oben.innerHTML = `<div class="tafel ergebnis"><h2 class="breit">${w.gewonnen ? t('snVoll') : w.n === 1 ? t('endeTitel1') : t('endeTitel', { n: w.n })}</h2><div class="gross">${zahl(w.punkte)}<small>${neu ? t('neuBest') : `${t('best')} ${zahl(alt)}`}</small></div><div class="werte"><span>${t('snGesammelt')} <b>${w.gesammelt}</b></span>${w.serie > 1 ? `<span>${t('snSerie')} <b>${w.serie}</b></span>` : ''}${w.zersprungen ? `<span>${t('snZersprungen')} <b>${w.zersprungen}</b></span>` : ''}</div>
      ${front('en', t('nochmal'), '', { farbe: 'gruen', knapp: true })}<a class="front knapp" id="ep" href="${k.PLANER}#m-${w.code}"><b>${ZEICHEN.planen}${t('snPlanen')}</b></a><div class="reihe"><button class="leise" id="et">${t('teilen')}</button><button class="leise" id="em">${t('menue')}</button></div></div>`;
    $('#en').onclick = () => { ton.wecken(); if (art === 'koerper') { k.spielt(true); s.start(runde()); s.phase = 'stellen'; k.setzeSeite('snakelauf'); k.countdown(los); } else los(); }; $('#em').onclick = () => k.zeige('start'); $('#et').onclick = e => k.teilen(e.target, w.punkte, t('snake'));
  }

  const TA = { ArrowLeft: 'links', KeyA: 'links', ArrowRight: 'rechts', KeyD: 'rechts', ArrowUp: 'hoch', KeyW: 'hoch', ArrowDown: 'runter', KeyS: 'runter' };
  function taste(e, an) {
    if (!an || s.phase === 'stellen') return false; if (e.code === 'Escape' || e.code === 'KeyP' || (e.code === 'Space' && !$('#pausentafel'))) { if ($('#pausentafel')) $('#pw').click(); else pause(); return true; }
    if ($('#pausentafel')) return false; if (e.code === 'KeyC') { if (!e.repeat) sicht(); return true; } const b = TA[e.code]; if (!b) return false; if (!e.repeat) s.lenke(b); return true;
  }
  // Wischen lenkt sofort, noch während der Finger liegt. Beim Mitfahren reicht auch ein Tipp links oder rechts.
  function zeiger(was, e) {
    if (s?.phase === 'stellen') return legen(was, e); if (was === 'ab') zug = { x: e.clientX, y: e.clientY, weg: false, id: e.pointerId }; if (!zug || zug.id !== e.pointerId) return;
    if (was === 'zieh') { const dx = e.clientX - zug.x, dy = e.clientY - zug.y, a = Math.abs(dx), b = Math.abs(dy), r = a > b ? (dx > 0 ? 'rechts' : 'links') : dy > 0 ? 'runter' : 'hoch'; if (Math.max(a, b) < (zug.weg ? 30 : 18)) return; if (r !== zug.r) s.lenke(r); zug.x = e.clientX; zug.y = e.clientY; zug.r = r; zug.weg = true; }
    if (was === 'auf') { if (!zug.weg && s.ansicht === 'folgen') s.lenke(e.clientX < innerWidth / 2 ? 'links' : 'rechts'); zug = null; }
  }
  // Beim Hinlegen: ein Finger kippt das Feld (ohne Lagesensor), zwei Finger ändern die Größe
  function legen(was, e) {
    if (!um?.fuehrt) return; if (was === 'auf') return finger.delete(e.pointerId); const alt = finger.get(e.pointerId), weite = () => { const [a, b] = [...finger.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }; if (was === 'zieh' && !alt) return; const vor = finger.size === 2 ? weite() : 0; finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (was !== 'zieh') return;
    if (finger.size === 2 && vor > 20) { um.echt = false; um.gross = Math.min(2.2, Math.max(0.45, um.gross * weite() / vor)); $('#ge')?.setAttribute('aria-pressed', false); } else if (finger.size === 1) um.ziehe(e.clientY - alt.y);
  }
  return { tafel, los, pause, taste, zeiger, raus, koerperProbe, ohne: () => { raus(); koerper.halt(); los(); }, get s() { return s; }, get um() { return um; } };
}
