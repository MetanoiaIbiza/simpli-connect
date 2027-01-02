// Der Weg in den eigenen Raum: Android öffnet die Kamera direkt in der Seite, iPhone und iPad zeigen das Möbel in Apples Kameraansicht, der Computer zeigt einen QR-Code fürs Handy
import { usdz } from './model.js'; import { canLive, startLive } from './live.js'; import { qr } from './qr.js'; import { $, dialog, closeDialog, toast, copy, clip, esc, icon } from './ui.js'; import { films, clock, reels } from './film-data.js'; import { T } from './i18n.js';

const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, touch = matchMedia('(pointer:coarse)').matches;
/** Safari sagt selbst, ob es Apples Kameraansicht öffnen kann, die anderen Browser auf iPhone und iPad können es auch */
const quickLook = () => apple && (/CriOS\/|EdgiOS\/|FxiOS\/|DuckDuckGo\//.test(navigator.userAgent) || !!document.createElement('a').relList?.supports?.('ar'));

/** h: Zugriff auf die Seite. here: Läuft sie unter eigener Adresse? home: Adresse der Seite, kit(): Kern, Bauteile und Schattenbild, code(), name(), size(), portrait(w, h, frei unten): der Entwurf und sein Bild,
 *  design(), open(): Möbel und offene Fächer, paint(i): färben, pause(an): Bühne anhalten, photo(): Foto vom Zimmer, film(knopf): der Film dazu, null ohne Filme */
export function createCamera(h) {
  let file = null, turn = 0, busy = false; const link = () => h.home && `${h.home}?ar=1#m-${h.code()}`; canLive();
  const head = `<h2>${T('In deinem Raum')}</h2>`, empty = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 276 192'/%3E", card = () => `<div class="line"><img src="${empty}" alt=""><div><b>${esc(h.name())}</b><small>${T`${h.size()}, echte Größe`}</small></div></div>`, secret = `<small class="fine">${T('Das Kamerabild bleibt auf deinem Gerät.')}</small>`;
  const field = u => `<div class="field"><input readonly value="${esc(u)}" aria-label="Link"><button class="btn" data-a="copy" data-i="copy">${T('Kopieren')}</button></div>`, acts = { copy: () => copy(link(), T('Link kopiert')), photo: () => { closeDialog(); h.photo(); }, film: (v, b) => h.film(b) }, film = h.film ? clip('film', '', reels.watch.rows[0].pic, T('So geht es'), T('Erst hinstellen. Dann kaufen.'), clock(films.werbefilm.secs)) : '';

  /** Bild des fertigen Möbels ins offene Fenster setzen */
  const face = async (w, y, foot) => { const i = $('#dlgIn img'), u = await h.portrait(w, y, foot).catch(() => ''); if (u) i.src = u; };
  /** Android: Ein Tippen reicht, der Browser fragt selbst nach der Kamera */
  async function live() {
    if (busy) return; busy = true; if ($('#dlg').open) closeDialog(); h.pause(true);
    try { const run = await startLive(h.kit(), h.design(), { open: h.open(), calm: h.calm, name: h.name(), paint: h.paint, end: () => { busy = false; h.live = null; h.pause(false); } }); if (run) h.live = run; }
    catch (e) { busy = false; h.pause(false); console.warn('Live-Kamera', e); if (e?.name === 'NotSupportedError') return other(); toast(e?.name === 'NotAllowedError' ? T('Ohne die Kamera geht es nicht. Du kannst sie in den Einstellungen der Seite erlauben.') : T('Die Kamera ließ sich nicht öffnen. Bitte versuch es noch einmal.')); }
  }
  /** iPhone und iPad: Das Modell entsteht auf dem Gerät, dann öffnet sich die Kamera von selbst. at: Es wurde gerade getippt */
  async function look(at) {
    const mine = ++turn; dialog(`${head}<a class="look" rel="ar" aria-disabled="true"><img src="${empty}" alt="${esc(h.name())}"><b class="cta">${T('Dein Möbel wird vorbereitet')}</b></a><p>${T('Apples Kameraansicht stellt es in echter Größe auf deinen Boden. Zieh es an seinen Platz und dreh es mit zwei Fingern.')}</p>${secret}`);
    const a = $('#dlgIn .look'), b = a.querySelector('b'); await new Promise(ok => setTimeout(ok, 60)); await face(828, 576, .24); if (mine !== turn) return; // erst soll das Fenster stehen
    h.pause(true); // die Bühne steht so lange still, dann ist das Modell schneller fertig
    try { const { wasm, geo, ao } = h.kit(), blob = await usdz({ wasm, geo }, ao, h.design(), h.open()); if (mine !== turn) return; if (file) URL.revokeObjectURL(file); file = URL.createObjectURL(blob); a.href = file + '#allowsContentScaling=0'; a.download = 'Simpli-Connect.usdz'; a.removeAttribute('aria-disabled'); b.innerHTML = icon('live') + T('Kamera öffnen'); if (at && $('#dlg').open) a.click(); }
    catch (e) { console.error(e); if (mine === turn) b.textContent = T('Das hat nicht geklappt'); }
    finally { if (mine === turn) h.pause(false); }
  }
  /** Link vom Computer auf ein Android-Handy: Der Browser öffnet die Kamera nur nach einem Tippen */
  const ask = () => { dialog(`${head}${card()}<p>${T('Such dir eine freie Stelle auf dem Boden und stell dein Möbel hin. An Wänden rastet es ein.')}</p><button class="cta w" data-a="live" data-i="live">${T('Kamera starten')}</button>${film}${secret}`, { live, film: acts.film }); face(276, 192); };
  function other() {
    const u = link(); if (!u) { dialog(`${head}${card()}<p>${T('Die Live-Kamera läuft, sobald die Seite unter ihrer Internetadresse geöffnet ist. Mit einem Foto von deinem Zimmer geht es auch hier.')}</p><button class="cta w" data-a="photo" data-i="cam">${T('Foto vom Zimmer')}</button>${film}`, acts); return face(276, 192); }
    if (!touch) return dialog(`${head}<div class="scan">${qr(u)}<div><b>${esc(h.name())}</b><small>${T`${h.size()}, echte Größe`}</small><p>${T('Scanne den Code mit der Kamera deines Handys. Dein Möbel steht dann in echter Größe in deinem Raum.')}</p></div></div>${field(u)}<p class="fine">${T('iPhone und iPad: Safari. Android: Chrome.')} ${icon('cam')}${T('Kein Handy zur Hand?')} <button class="ln" data-a="photo">${T('Nimm ein Foto vom Zimmer')}</button></p>${film}`, acts);
    dialog(`${head}${card()}<p>${h.here ? apple ? T('Dieser Browser kann die Kameraansicht nicht öffnen. Öffne den Link in Safari.') : T('Dieser Browser kann die Live-Kamera nicht öffnen. Öffne den Link in Chrome. Das Handy braucht dazu die Google Play-Dienste für AR.') : T`Öffne den Link in ${apple ? 'Safari' : 'Chrome'}, dann steht dein Möbel in echter Größe in deinem Raum.`}</p>${field(u)}<button class="btn w" data-a="photo" data-i="cam">${T('Lieber ein Foto vom Zimmer')}</button>${film}`, acts); face(276, 192);
  }
  return {
    /** at: Es wurde gerade getippt, die Kamera darf sofort starten */
    async open(at = true) { if (h.here && quickLook()) look(at); else if (h.here && await canLive()) { if (at) return live(); ask(); } else other(); if (!at) document.activeElement?.blur(); },
    get live() { return h.live; },
  };
}
