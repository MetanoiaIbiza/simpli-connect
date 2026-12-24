// Bedienung für Simpli Snake
import { Schlange } from './schlange.js';
import { FARBEN } from './teile.js';

export function verbinde(k) {
  const { $, oben, t, front, ton, wahl, ZEICHEN, zahl, speicher } = k; let s, zug = null;
  wahl.rand = speicher.lies('simpli-snake-rand') || 'fest'; wahl.kopf = speicher.lies('simpli-snake-farbe') || 'gruen';
  const melde = (was, w) => {
    if (was === 'stand') { const p = $('#pk'), e = $('#eb'); if (p) p.textContent = zahl(w.punkte); if (e) e.textContent = `${t('snLang', { n: w.laenge })}${w.serie > 1 ? ` – ${w.serie} ${t('serie')}` : ''}`; }
    if (was === 'plus') { const e = document.createElement('i'); e.className = `plus ${w.gold ? 'gold' : ''}`; e.textContent = `+${w.plus}`; e.style.left = `${w.x * 100}%`; e.style.top = `${w.y * 100}%`; oben.append(e); setTimeout(() => e.remove(), 900); }
    if (was === 'ebene') { const u = $('#urteil'); if (u) { u.style.color = '#fff'; u.innerHTML = `${t('ebene')} ${w}<small>${t('snSchneller')}</small>`; u.classList.remove('zeig'); void u.offsetWidth; u.classList.add('zeig'); } }
    if (was === 'karte') karte(w);
    if (was === 'bums') { $('#karte')?.remove(); $('#hinweis')?.classList.add('aus'); $('.spielknoepfe')?.remove(); }
    if (was === 'ende') ergebnis(w);
  };
  const da = () => { if (!s) { s = new Schlange(k.buehne, k.regal, ton, melde); k.setzeSchlange(s); } k.wechsle(s); return s; };

  function tafel() {
    k.spielt(false); k.koerper.halt(); k.setzeSeite('snake'); da(); if (!s.demo || s.rand !== wahl.rand) s.start({ demo: true, rand: wahl.rand, farbe: wahl.kopf });
    oben.innerHTML = `<div class="tafel"><button class="leise" id="zur">${t('zurueck')}</button><h2 class="breit">${t('snake')}</h2><p>${t('snZiel')}</p>${front('ml', t('snLos'), t(k.grob ? 'snWisch' : 'snTasten'), { farbe: 'gruen', zeichen: k.grob ? 'wischen' : 'tasten' })}
      <div class="wahl"><span>${t('snRand')}</span>${k.segment('rand', [['fest', t('snFest')], ['offen', t('snOffen')]], wahl.rand)}</div><div class="wahl"><span>${t('tempo')}</span>${k.segment('tempo', [['gemuetlich', t('gemuetlich')], ['normal', t('normal')], ['schnell', t('schnell')]], wahl.tempo)}</div>
      <div class="wahl"><span>${t('farbe')}</span><div class="farben" id="farben">${['gruen', 'gelb', 'blau', 'rot', 'orange', 'weiss'].map(f => `<button data-w="${f}" aria-label="${f}" aria-pressed="${f === wahl.kopf}" style="--c:${FARBEN[f]}"></button>`).join('')}</div></div></div>`;
    $('#zur').onclick = () => k.zeige('start'); $('#ml').onclick = () => { ton.wecken(); los(); };
    k.binde('rand', w => { wahl.rand = w; speicher.schreib('simpli-snake-rand', w); s.start({ demo: true, rand: w, farbe: wahl.kopf }); }); k.binde('tempo', w => { wahl.tempo = w; speicher.schreib('simpli-tempo', w); }); k.binde('farben', w => { wahl.kopf = w; speicher.schreib('simpli-snake-farbe', w); s.faerbe(w); });
  }

  function los() {
    da(); k.setzeSeite('snakelauf'); k.spielt(true); zug = null;
    oben.innerHTML = `<div class="anzeige"><span class="punkte" id="pk">0</span><small id="eb"></small></div><canvas id="karte" aria-hidden="true"></canvas><div id="urteil"></div><div id="hinweis">${t(hilfe())}</div><div class="spielknoepfe"><button class="klein" id="ksicht" data-ta="ansicht">${ZEICHEN.auge}</button><button class="klein" id="kpause" data-ta="pause">${ZEICHEN.pause}</button></div>`;
    k.anwenden(oben); $('#kpause').onclick = pause; $('#ksicht').onclick = sicht; hinweisWeg(6500); s.start({ tempo: wahl.tempo, rand: wahl.rand, farbe: wahl.kopf });
  }
  // Kleine Karte beim Mitfahren: Dort sieht man, wo das nächste Modul liegt
  function karte(s) {
    const c = $('#karte'); if (!c) return; const e = 4, B = s.nx * e + 2, H = s.nz * e + 2, d = 3; if (c.width !== B * d || c.height !== H * d) { c.width = B * d; c.height = H * d; c.style.width = B > H ? '132px' : '84px'; }
    c.style.opacity = s.folge; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, B, H); g.fillStyle = 'rgba(9,13,20,.86)'; g.fillRect(0, 0, B, H); const p = (x, z, f, r = 0) => { g.fillStyle = f; g.fillRect(1.4 + x * e - r, 1.4 + z * e - r, e - 0.8 + 2 * r, e - 0.8 + 2 * r); };
    for (let i = s.koerper.length; i >= 1; i--) { const z = s.z(s.k - i); p(z.x, z.z, '#8d97a6'); } const k = s.z(s.k); p(k.x, k.z, FARBEN[s.farbName], 0.6); if (s.essen) p(s.essen.x, s.essen.z, `#${s.essen.f.getHexString()}`, 0.9 + 0.7 * Math.sin(s.echt * 6)); if (s.goldT) p(s.goldT.x, s.goldT.z, '#ffd23c', 1.2 + 0.8 * Math.sin(s.echt * 11)); g.strokeStyle = '#ffffff55'; g.lineWidth = 0.8; g.strokeRect(0.4, 0.4, B - 0.8, H - 0.8);
  }
  const hilfe = () => (s?.ansicht === 'folgen' ? (k.grob ? 'snHilfeFT' : 'snHilfeF') : k.grob ? 'snHilfeT' : 'snHilfe');
  let uhr; const hinweisWeg = ms => { clearTimeout(uhr); uhr = setTimeout(() => $('#hinweis')?.classList.add('aus'), ms); };
  function sicht() { s.wechsleAnsicht(); const h = $('#hinweis'); if (h) { h.textContent = t(hilfe()); h.classList.remove('aus'); hinweisWeg(4500); } $('#ksicht')?.blur(); }

  function pause() {
    if (!s || s.phase !== 'lauf') return; s.phase = 'pause'; ton.halt(); const d = document.createElement('div'); d.className = 'mitte'; d.id = 'pausentafel'; d.innerHTML = `<h2 class="breit">${t('pause')}</h2><div class="knoepfe">${front('pw', t('weiter'), '', { farbe: 'gelb', knapp: true })}${front('pn', t('nochmal'), '', { knapp: true })}${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d);
    $('#pw').onclick = () => { d.remove(); ton.wecken(); s.phase = 'lauf'; s.wartet = 0.6; }; $('#pn').onclick = los; $('#pm').onclick = () => k.zeige('start'); $('#pw').focus({ preventScroll: true });
  }

  function ergebnis(w) {
    const schl = `simpli-rekord-snake-${w.rand}-${w.tempo}`, alt = +(speicher.lies(schl) || 0), neu = w.punkte > alt; if (neu) speicher.schreib(schl, w.punkte); k.setzeSeite('ergebnis'); $('#kopf').hidden = false;
    if (neu && alt) [1, 1.26, 1.5, 2, 2.52].forEach((r, i) => ton.spiel('rohrhoch', { laut: 0.4, rate: r, wann: (ton.ctx?.currentTime || 0) + 0.3 + i * 0.1, hall: 0.5 }));
    oben.innerHTML = `<div class="tafel ergebnis"><h2 class="breit">${w.gewonnen ? t('snVoll') : t('endeTitel', { n: w.n })}</h2><div class="gross">${zahl(w.punkte)}<small>${neu ? t('neuBest') : `${t('best')} ${zahl(alt)}`}</small></div><div class="werte"><span>${t('snGesammelt')} <b>${w.gesammelt}</b></span>${w.serie > 1 ? `<span>${t('snSerie')} <b>${w.serie}</b></span>` : ''}</div>
      ${front('en', t('nochmal'), '', { farbe: 'gruen', knapp: true })}<a class="front knapp" href="${k.PLANER}"><b>${ZEICHEN.planen}${t('planen')}</b></a><div class="reihe"><button class="leise" id="et">${t('teilen')}</button><button class="leise" id="em">${t('menue')}</button></div></div>`;
    $('#en').onclick = () => { ton.wecken(); los(); }; $('#em').onclick = () => k.zeige('start'); $('#et').onclick = e => k.teilen(e.target, w.punkte, t('snake'));
  }

  const TA = { ArrowLeft: 'links', KeyA: 'links', ArrowRight: 'rechts', KeyD: 'rechts', ArrowUp: 'hoch', KeyW: 'hoch', ArrowDown: 'runter', KeyS: 'runter' };
  function taste(e, an) {
    if (!an) return false; if (e.code === 'Escape' || e.code === 'KeyP' || (e.code === 'Space' && !$('#pausentafel'))) { if ($('#pausentafel')) $('#pw').click(); else pause(); return true; }
    if ($('#pausentafel')) return false; if (e.code === 'KeyC') { if (!e.repeat) sicht(); return true; } const b = TA[e.code]; if (!b) return false; if (!e.repeat) s.lenke(b); return true;
  }
  // Wischen lenkt sofort, noch während der Finger liegt. Beim Mitfahren reicht auch ein Tipp links oder rechts.
  function zeiger(was, e) {
    if (was === 'ab') zug = { x: e.clientX, y: e.clientY, weg: false, id: e.pointerId }; if (!zug || zug.id !== e.pointerId) return;
    if (was === 'zieh') { const dx = e.clientX - zug.x, dy = e.clientY - zug.y, a = Math.abs(dx), b = Math.abs(dy), r = a > b ? (dx > 0 ? 'rechts' : 'links') : dy > 0 ? 'runter' : 'hoch'; if (Math.max(a, b) < (zug.weg ? 30 : 18)) return; if (r !== zug.r) s.lenke(r); zug.x = e.clientX; zug.y = e.clientY; zug.r = r; zug.weg = true; }
    if (was === 'auf') { if (!zug.weg && s.ansicht === 'folgen') s.lenke(e.clientX < innerWidth / 2 ? 'links' : 'rechts'); zug = null; }
  }
  return { tafel, los, pause, taste, zeiger };
}
