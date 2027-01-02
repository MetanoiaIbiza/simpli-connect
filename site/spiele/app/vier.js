// Bedienung für Simpli 4D
import { Stapel } from './stapel.js';

export function verbinde(k) {
  const { $, oben, t, front, ton, wahl, ZEICHEN, zahl, speicher } = k; let s, halten = {}, zug = null, ab = [];
  const melde = (was, w) => {
    if (was === 'stand') { const p = $('#pk'), e = $('#eb'), z = $('#zl'); if (p) p.textContent = zahl(w.punkte); if (e) e.textContent = `${t('s4Ebenen')} ${w.ebenen}`; if (z) { z.style.transform = `scaleX(${w.energie.toFixed(3)})`; $('.zeitleiste').classList.toggle('leer', w.energie < 0.02); } }
    if (was === 'ebene') { const u = $('#urteil'); if (u) { u.style.color = '#ffe27a'; u.innerHTML = `${t(w.k > 1 ? 's4Doppelt' : 's4Voll')}<small>+${zahl(w.plus)}</small>`; u.classList.remove('zeig'); void u.offsetWidth; u.classList.add('zeig'); } }
    if (was === 'voll') voll(w);
  };
  const da = () => { if (!s) { s = new Stapel(k.buehne, k.regal, ton, melde); k.setzeStapel(s); s.korpus = k.koerper; } k.wechsle(s); return s; };

  function tafel() {
    loesen(); k.spielt(false); k.koerper.halt(); k.setzeSeite('vier'); da(); if (!s.demo || s.phase !== 'lauf') s.start({ feld: wahl.feld, demo: true }); s.aziZ = 0; k.seitlich();
    oben.innerHTML = `<div class="tafel"><button class="leise" id="zur">${t('zurueck')}</button><h2 class="breit">${t('vier')}</h2><p>${t('s4Ziel')}</p>${front('mt', t(k.grob ? 'wischen' : 'tasten'), t(k.grob ? 'wischenText' : 's4Tasten'), { farbe: 'blau', zeichen: k.grob ? 'wischen' : 'tasten' })}${front('mk', t('kamera'), t('s4HilfeK'), { zeichen: 'kamera' })}
      <div class="wahl"><span>${t('s4Feld')}</span>${k.segment('feld', [['klein', t('klein') + ' 3 × 3'], ['gross', t('gross') + ' 4 × 4']], wahl.feld)}</div><div class="wahl"><span>${t('tempo')}</span>${k.segment('tempo', [['gemuetlich', t('gemuetlich')], ['normal', t('normal')], ['schnell', t('schnell')]], wahl.tempo)}</div></div>`;
    $('#zur').onclick = () => k.zeige('start'); $('#mt').onclick = () => { ton.wecken(); wahl.modus = 'tasten'; los(); }; $('#mk').onclick = () => { ton.wecken(); k.kameraFragen('vier'); };
    k.binde('feld', w => { wahl.feld = w; s.start({ feld: w, demo: true }); }); k.binde('tempo', w => { wahl.tempo = w; speicher.schreib('simpli-tempo', w); });
  }

  function los() {
    loesen(); da(); k.setzeSeite('vierlauf'); k.spielt(true); k.versatz(k.schmal() ? -0.055 : 0, 0); const kam = wahl.modus === 'kamera'; halten = {};
    oben.innerHTML = `<div class="anzeige"><span class="punkte" id="pk">0</span><small id="eb"></small></div><div id="urteil"></div><div class="zeitleiste ${k.grob ? 'eng' : ''}"><span>${t('s4Weg')}</span><div class="rohr"><i id="zl"></i></div>${k.grob || kam ? '' : `<div class="reihe"><button data-h="lupe">${ZEICHEN.lupe}${t('s4Lupe')}<small>${t('tUm')} ${t('tHalten')}</small></button><button data-h="spult">${ZEICHEN.spulen}${t('s4Rueck')}<small>R ${t('tHalten')}</small></button></div>`}</div><div class="naechste">${t('s4Naechste')}</div><div id="hinweis" class="oben4">${t(kam ? 's4HilfeK' : k.grob ? 's4HilfeT' : 's4Hilfe')}</div><div class="spielknoepfe"><button class="klein" id="kpause" data-ta="pause">${ZEICHEN.pause}</button></div>
      ${k.grob && !kam ? `<div class="tasten4"><button data-b="sicht+">${ZEICHEN.sicht}${t('kSicht')}</button><button data-b="kippen">${ZEICHEN.kippen}${t('kKipp')}</button><button data-b="drehen">${ZEICHEN.drehen}${t('kDreh')}</button><button class="zeit" data-h="spult">${ZEICHEN.spulen}${t('kRueck')}</button><button class="zeit" data-h="lupe">${ZEICHEN.lupe}${t('kLupe')}</button><button class="haupt" data-b="fallen">${ZEICHEN.fallen}${t('kFall')}</button></div>` : ''}${kam ? '<canvas id="bildchen" width="320" height="240"></canvas>' : ''}`;
    k.anwenden(oben); $('#kpause').onclick = pause; setTimeout(() => $('#hinweis')?.classList.add('aus'), kam ? 24000 : 13000);
    oben.querySelectorAll('[data-b]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); s.befehl(b.dataset.b); })); oben.querySelectorAll('[data-h]').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); s[b.dataset.h] = true; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { s[b.dataset.h] = false; }); });
    s.start({ feld: wahl.feld, tempo: kam && wahl.tempo === 'normal' ? 'gemuetlich' : wahl.tempo }); if (kam) ab = [k.koerper.bei(e => { s.haende(e); const c = $('#bildchen'); if (e.art === 'pose' && c) k.zeichneKoerper(c, k.koerper.video, e.punkte, { farbe: '#0caaec' }); if (e.art === 'weg') pause(); })];
  }
  const loesen = () => { ab.forEach(f => f()); ab = []; if (s) { s.lupe = s.spult = false; s.ziel = null; } };

  function pause() {
    if (!s || s.phase !== 'lauf') return; s.phase = 'pause'; ton.halt(); const d = document.createElement('div'); d.className = 'mitte'; d.id = 'pausentafel'; d.innerHTML = `<h2 class="breit">${t('pause')}</h2><div class="knoepfe">${front('pw', t('weiter'), '', { farbe: 'gelb', knapp: true })}${front('pn', t('nochmal'), '', { knapp: true })}${front('pm', t('menue'), '', { farbe: 'dunkel', knapp: true })}</div>`; oben.append(d);
    $('#pw').onclick = () => { d.remove(); ton.wecken(); s.phase = 'lauf'; }; $('#pn').onclick = los; $('#pm').onclick = () => { loesen(); k.zeige('start'); }; $('#pw').focus({ preventScroll: true });
  }
  function voll(w) {
    const n = w.ebenen, schl = `simpli-rekord-4d-${wahl.feld}`, alt = +(speicher.lies(schl) || 0), neu = w.punkte > alt; if (neu) speicher.schreib(schl, w.punkte); if (!w.rettung) { k.setzeSeite('ergebnis'); k.seitlich(); $('#kopf').hidden = false; }
    const d = document.createElement('div'); d.className = w.rettung ? 'mitte' : 'tafel ergebnis'; d.innerHTML = `<h2 class="breit">${n === 0 ? t('s4Ende0') : n === 1 ? t('s4Ende1') : t('s4Ende', { n })}</h2><div class="${w.rettung ? '' : 'gross'}">${w.rettung ? '' : `${zahl(w.punkte)}<small>${neu ? t('neuBest') : `${t('best')} ${zahl(alt)}`}</small>`}</div><div class="${w.rettung ? 'knoepfe' : 'reihe'}" style="display:grid;gap:12px">${w.rettung ? front('rr', t('s4Zurueck'), '', { farbe: 'blau', zeichen: 'spulen', knapp: true }) : ''}${front('en', t('nochmal'), '', { farbe: w.rettung ? '' : 'gelb', knapp: true })}${w.rettung ? front('em', t('menue'), '', { farbe: 'dunkel', knapp: true }) : `<a class="front knapp" href="${k.PLANER}"><b>${ZEICHEN.planen}${t('planen')}</b></a><button class="leise" id="et">${t('teilen')}</button><button class="leise" id="em">${t('menue')}</button>`}</div>`;
    if (!w.rettung) oben.innerHTML = ''; oben.append(d); $('#en').onclick = () => { ton.wecken(); los(); }; $('#em').onclick = () => { loesen(); k.zeige('start'); }; if ($('#rr')) $('#rr').onclick = () => { d.remove(); s.retten(); }; if ($('#et')) $('#et').onclick = e => k.teilen(e.target, w.punkte, t('vier'));
  }

  const TA = { ArrowLeft: 'links', ArrowRight: 'rechts', ArrowUp: 'weg', ArrowDown: 'her', KeyA: 'drehen', KeyS: 'kippen', KeyD: 'rollen', Space: 'fallen', Enter: 'fallen', KeyQ: 'sicht-', KeyE: 'sicht+' };
  function taste(e, an) {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { s.lupe = an; return true; } if (e.code === 'KeyR' || e.code === 'Backspace') { s.spult = an; return true; } if (!an) return false;
    if (e.code === 'Escape' || e.code === 'KeyP') { if ($('#pausentafel')) $('#pw').click(); else pause(); return true; } if (s.phase !== 'lauf') return false; const b = TA[e.code]; if (!b) return false; if (e.repeat && !/links|rechts|weg|her/.test(b)) return true; s.befehl(b); return true;
  }
  function zeiger(was, e) {
    if (was === 'ab') zug = { x: e.clientX, y: e.clientY, weg: false, t: performance.now(), id: e.pointerId }; if (!zug || zug.id !== e.pointerId) return;
    if (was === 'zieh') { const dx = e.clientX - zug.x, dy = e.clientY - zug.y, m = 40; if (Math.abs(dx) > m || Math.abs(dy) > m) { if (Math.abs(dx) > Math.abs(dy)) s.befehl(dx > 0 ? 'rechts' : 'links'); else s.befehl(dy > 0 ? 'her' : 'weg'); zug.x = e.clientX; zug.y = e.clientY; zug.weg = true; } }
    if (was === 'auf') { if (!zug.weg && performance.now() - zug.t < 350) s.befehl('drehen'); zug = null; }
  }
  return { tafel, los, pause, taste, zeiger };
}
