// Filmfenster: spielt die Filme Abschnitt für Abschnitt und blättert im Heft zum Aufbau. Was es gibt, steht in film-data.js.
import { reels, guide, howTo, frame, HIGH, BOOK, stepOn, clock } from './film-data.js'; import { T, LANG } from './i18n.js'; import { $, icon, icons, esc, fold, toast, fitPage } from './ui.js';

/** host: sound.on (Ton der ganzen Seite), calm (ohne Bewegung), saver() (sichert eine Datei, sonst null), room() (Kamera), build() (Bühne), tell(offen) */
export function createCinema(host) {
  const box = $('#cine'), knob = (a, i, label, cls = '') => `<button class="rd ${cls}" data-a="${a}" data-i="${i}" aria-label="${label}"></button>`;
  box.innerHTML = `<div class="cine"><header>${knob('back', 'left', T('Zurück zur vorigen Ansicht'), 'back')}<div><h2 id="cineName"></h2><small></small></div>${knob('close', 'x', T('Schließen'))}</header>
    <div class="screen"><div class="stage"><i class="glow" data-a="tap"></i><div class="reel" data-a="tap"><video playsinline preload="metadata" tabindex="-1"></video><img class="still" alt=""></div><span class="big" aria-hidden="true">${icon('play')}</span><i class="spin"></i><div class="end" hidden></div><div class="pages" tabindex="0" aria-label="${T('Seiten')}"></div></div>
      <div class="bar"><div class="run">${knob('play', 'play', T('Abspielen'), 'play')}<output></output><div class="slide"><input type="range" class="track" step=".1" aria-label="${T('Stelle im Film')}"><i class="marks"></i></div>${knob('sound', 'sound', T('Ton aus'), 'sound')}</div>
        <div class="read">${knob('prev', 'left', T('Vorige Seite'))}<div class="slide"><input type="range" class="track" min="1" max="${BOOK.pages}" step="1" aria-label="${T('Seite')}"></div><output></output>${knob('next', 'right', T('Nächste Seite'))}${knob('pdf', 'save', T('Heft als PDF sichern'))}</div>${knob('big', 'fit', T('Großes Bild'), 'size')}</div></div>
    <div class="list"><div class="in"><div class="more"></div><div class="rows"></div></div></div></div>`; icons(box);
  const q = s => box.querySelector(s), cine = q('.cine'), stage = q('.stage'), screen = q('.screen'), v = q('video'), still = q('.still'), end = q('.end'), pages = q('.pages'), roll = q('.in'), run = { t: q('.run .track'), out: q('.run output'), marks: q('.marks') }, read = { t: q('.read .track'), out: q('.read output') };
  let way = [], now = null, used = false; // der Weg zurück und was zu sehen ist: { reel, i } oder { page }
  let f = null, part = null, want = null, done = false, eager = false, drag = false, raf = 0, late = 0, idle = 0, lead = 0, blob = null, two = false, goal = 0, held = null, moved = false, low = null, loud = null;

  // ---------- Abspielen ----------
  const noisy = () => loud ?? host.sound.on; // erst wie die Seite, danach zählt der eigene Knopf
  const variant = m => m.tall && innerWidth < innerHeight ? { ...m, ...m.tall } : m, joined = (p, n) => p?.film && n?.film === p.film && Math.abs(n.a - p.b) < 1;
  const spin = on => { clearTimeout(late); if (on) late = setTimeout(() => box.classList.add('wait'), 300); else box.classList.remove('wait'); };
  const drop = () => { if (blob) URL.revokeObjectURL(blob.url); blob = null; };
  const busy = () => !!blob && !blob.url; // die Seite holt den Film gerade am Stück
  function unload() { spin(eager = false); if (v.hasAttribute('src')) { v.pause(); v.removeAttribute('src'); v.load(); } drop(); f = null; }
  function load() { if (v.hasAttribute('src') || busy()) return; spin(true); v.src = f.src; }
  function play(t = null) {
    over(''); if (t !== null) aim(t); eager = true; load(); v.muted = !noisy(); const mine = f; if (busy()) return state();
    v.play().catch(e => { if (mine === f && e.name === 'NotAllowedError') { spin(false); state(); } }); state(); wake();
  }
  /** Zu einer Stelle springen. Sind Länge und Bilder noch nicht da, merkt sie sich das Fenster bis dahin. */
  function aim(t) { want = t; if (!v.readyState || busy()) return; const s = v.seekable; if (t && !(s.length && s.end(s.length - 1) >= t)) return whole(); v.currentTime = t; want = null; }
  /** Manche Server liefern einen Film nur am Stück, dann lässt sich darin nicht springen. Dann holt ihn die Seite ganz und spielt ihn von hier. */
  async function whole() {
    const mine = f; if (blob || !mine) return fail(); want ??= v.currentTime; blob = { url: '' }; v.pause(); v.removeAttribute('src'); v.load(); spin(true); state();
    try { const r = await fetch(mine.src); if (!r.ok) throw new Error(r.status); const b = await r.blob(); if (f !== mine) return; blob = { url: URL.createObjectURL(b) }; v.src = blob.url; if (eager) v.play().catch(() => {}); } catch { if (f === mine) fail(); }
  }
  function fail() { spin(eager = false); drop(); v.pause(); v.removeAttribute('src'); over(`<p>${T('Der Film lädt gerade nicht.')}</p><button class="btn" data-a="retry">${icon('fresh')}${T('Nochmal versuchen')}</button>`); state(); }
  v.addEventListener('loadedmetadata', () => { if (want) aim(want); else want = null; });
  v.addEventListener('error', () => { if (f && v.hasAttribute('src')) whole(); });
  v.addEventListener('playing', () => { spin(false); const clear = () => still.classList.add('off'); if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(clear); else clear(); });
  v.addEventListener('seeked', () => { spin(false); if (!v.paused || v.readyState < 2) return; still.classList.add('off'); paint(); });
  v.addEventListener('waiting', () => spin(true)); v.addEventListener('ended', () => finish());
  for (const e of ['play', 'pause']) v.addEventListener(e, () => { state(); if (e === 'pause') spin(false); if (!raf) raf = requestAnimationFrame(loop); });
  const loop = () => { raf = 0; if (!box.open || !now?.reel) return; paint(); if (!v.paused && !v.ended) raf = requestAnimationFrame(loop); };
  /** Zeit, Regler und die laufende Zeile. Am Ende eines Abschnitts hält der Film an, auch wenn er danach noch weitergeht. */
  function paint(t) {
    if (t === undefined) { if (want !== null) return; t = v.currentTime; } if (!part) return; const { reel } = now, text = `${clock(Math.max(0, t - part.a))} / ${clock(part.b - part.a)}`, p = Math.min(1, Math.max(0, (t - part.a) / (part.b - part.a)));
    if (!drag) run.t.value = t; run.t.style.setProperty('--q', p); if (run.out.textContent !== text) run.out.textContent = run.t.ariaValueText = text;
    let i = part.lo; while (i < part.hi && t >= reel.rows[i + 1].a - .4) i++; if (i !== now.i) { now.i = i; current(); more(); }
    const r = reel.rows[i]; rowAt(i)?.style.setProperty('--q', Math.min(1, Math.max(0, (t - r.a) / (r.b - r.a)))); if (!v.paused && t >= part.b - .05 && part.b < f.secs - .4) finish();
  }
  function finish() {
    v.pause(); done = true; const { rows } = now.reel, next = rows[part.hi + 1], r = rows[part.hi];
    over(`<button class="btn" data-a="again">${icon('fresh')}${T('Nochmal')}</button>${r.act ? deed(r.act, 'btn') : ''}${next ? `<button class="cta" data-a="row" data-v="${part.hi + 1}"><span>${T('Weiter')}<small>${next.name}</small></span>${icon('right')}</button>` : ''}`); done = true; state();
  }
  const deed = (act, cls) => act === 'room' ? `<button class="${cls}" data-a="room">${icon('live')}${T('In deinem Raum ansehen')}</button>` : `<button class="${cls}" data-a="build">${icon('module')}${T('Selbst bauen')}</button>`;
  function over(html) { done = false; end.innerHTML = html; end.hidden = !html; }
  /** Knöpfe und Beschriftungen auf den Stand bringen */
  function state() {
    const on = !v.paused || busy() && eager, face = (b, i, label) => { if (b.dataset.i !== i) { b.dataset.i = i; b.innerHTML = icon(i); } b.ariaLabel = b.title = label; }, wideOpen = big();
    box.classList.toggle('on', on); box.classList.toggle('done', !end.hidden); face(q('.play'), on ? 'pause' : 'play', on ? T('Anhalten') : T('Abspielen')); face(q('.sound'), noisy() ? 'sound' : 'mute', noisy() ? T('Ton aus') : T('Ton an')); q('.sound').hidden = !f?.sound;
    face(q('.size'), wideOpen ? 'less' : 'fit', wideOpen ? T('Kleines Bild') : T('Großes Bild'));
  }

  // ---------- Liste ----------
  const rowAt = i => q(`.rows [data-v="${i}"]`), here = (e, on) => on ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current');
  const line = (r, i) => `<button class="row" data-a="row" data-v="${i}"><span class="pic"><img src="${r.pic}" alt="" loading="lazy" decoding="async">${r.nr ? `<i>${r.nr}</i>` : ''}<u></u></span><span class="tx"><b>${fold(r.name)}</b>${r.hint ? `<small>${fold(r.hint)}</small>` : ''}</span><small class="t">${r.film ? clock(r.b - r.a) : r.secs ? clock(r.secs) : ''}</small></button>`;
  const head = (name, sub) => { q('h2').textContent = name; q('header small').textContent = sub || ''; q('.back').hidden = !way.length; };
  function watch(reel, i = 0, on = false) {
    const same = now?.reel?.id === reel.id; lead = -1e9; now = { reel: { ...reel, rows: [...reel.rows] }, i }; box.dataset.m = 'film'; box.style.setProperty('--ar', reel.wide || 16 / 9); head(reel.name, reel.sub); q('.rows').innerHTML = now.reel.rows.map(line).join(''); if (!same) roll.scrollTop = 0; pick(i, on);
  }
  function pick(i, on) {
    const { reel } = now, r = reel.rows[i]; if (r.go) { way.push({ ...now }); return r.go === 'book' ? leaf(r.page || 1) : watch(reels[r.go], 0, true); }
    let lo = i, hi = i; while (joined(reel.rows[lo - 1], reel.rows[lo])) lo--; while (joined(reel.rows[hi], reel.rows[hi + 1])) hi++;
    now.i = i; part = { lo, hi, a: reel.rows[lo].a, b: reel.rows[hi].b }; const g = variant(r.film); over('');
    if (g.src !== f?.src) { unload(); f = g; still.src = on && r.pic !== r.film.poster ? r.pic : g.poster; still.classList.remove('off'); box.style.setProperty('--film', g.wide); q('.glow').style.backgroundImage = `url(${g.poster})`; }
    run.t.min = part.a; run.t.max = part.b; run.marks.innerHTML = reel.rows.slice(lo + 1, hi + 1).map(n => `<i style="--at:${(n.a - part.a) / (part.b - part.a)}"></i>`).join('');
    current(); more(); paint(r.a); if (on) play(r.a); else { eager = false; aim(r.a); state(); }
  }
  /** Die laufende Zeile hervorheben und in Sicht holen, außer jemand rollt gerade selbst durch die Liste */
  function current() {
    for (const e of box.querySelectorAll('.row')) { const on = +e.dataset.v === now.i; here(e, on); if (!on) e.style.removeProperty('--q'); }
    const e = rowAt(now.i); if (!e || performance.now() - lead < 3500) return; const y = e.offsetTop, h = roll.clientHeight; if (y < roll.scrollTop || y + e.offsetHeight > roll.scrollTop + h) roll.scrollTo({ top: Math.max(0, y - h / 3), behavior: host.calm ? 'auto' : 'smooth' });
  }
  const set = (a, label, list, at) => `<div class="set" role="group" aria-label="${label}"><span>${label}</span><div>${list.map(n => `<button data-a="${a}" data-v="${n}" aria-pressed="${n === at}">${n}</button>`).join('')}</div></div>`;
  /** Was über der Liste steht: Auswahl fürs Gestell, der Weg ins Heft oder zum Film, Hinweise */
  function more() {
    const r = now.reel?.rows[now.i], s = now.page && stepOn(now.page), pill = (a, n, i, t) => `<button class="pill" data-a="${a}" data-v="${n}">${icon(i)}${t}</button>`;
    const notes = now.reel ? [now.reel.note, f?.note, LANG !== 'de' && f?.words && T('Die Texte im Film sind auf Deutsch.')] : [LANG !== 'de' && T('Das Heft ist auf Deutsch.')];
    q('.more').innerHTML = (r?.n ? set('n', T('Leitern'), [2, 3], r.n) + set('h', T('Höhe'), HIGH, r.h) : '') + (r?.page ? pill('page', r.page, 'book', T`Seite ${r.page} im Heft`) : '') + (s ? pill('step', s.nr - 1, 'play', T`Schritt ${s.nr} als Film`) : '') + (r?.act ? deed(r.act, 'pill') : '') + notes.filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('');
    const c = q('.set:last-of-type [aria-pressed=true]'); if (c && r?.n) c.parentNode.scrollLeft = c.offsetLeft - c.parentNode.clientWidth / 2 + c.offsetWidth / 2;
  }
  /** Andere Leiterzahl oder Höhe: Der Gestell-Film wechselt, die Zeile bleibt dieselbe */
  function build(n, h) { const on = !v.paused || done, { reel, i } = now; reel.rows[i] = frame(n, h); rowAt(i).outerHTML = line(reel.rows[i], i); pick(i, on); }

  // ---------- Heft ----------
  const twin = () => stage.clientWidth > stage.clientHeight * 1.15, leafAt = p => pages.children[two ? p >> 1 : p - 1], label = (p, m = BOOK.toc.findLast(t => t[0] <= p)) => T`Seite ${p}` + (m ? ': ' + m[1] : '');
  function leaf(page) {
    unload(); part = null; over(''); now = { page }; box.dataset.m = 'book'; box.style.setProperty('--ar', 2 * BOOK.wide); box.style.setProperty('--film', BOOK.wide); q('.glow').style.backgroundImage = ''; head(BOOK.name, T('Ein Regal mit einem 80er und einem 40er Feld'));
    q('.rows').innerHTML = BOOK.toc.map(([p, name, nr]) => `<button class="row toc" data-a="page" data-v="${p}"><i>${nr || ''}</i><b>${fold(name)}</b><small class="t">${p}</small></button>`).join(''); roll.scrollTop = 0; bind(page); state();
  }
  /** Seiten auflegen: einzeln, oder wo Platz ist, als Doppelseite wie im Heft */
  function bind(page) {
    two = twin(); const l = []; for (let n = 1; n <= BOOK.pages;) { const pair = two && n > 1 && n < BOOK.pages; l.push(pair ? [n, n + 1] : [n]); n += l.at(-1).length; }
    pages.className = 'pages'; pages.innerHTML = l.map(p => `<div class="leaf"><div class="sheet" style="--n:${p.length}">${p.map(n => `<img src="${BOOK.page(n)}" width="1240" height="1754" alt="${esc(label(n))}" loading="lazy" decoding="async" draggable="false">`).join('')}</div></div>`).join(''); go(page, true);
  }
  function go(page, hard) { page = Math.min(BOOK.pages, Math.max(1, page)); flat(); const e = leafAt(page), soft = !hard && !host.calm; goal = soft ? page : 0; pages.scrollTo({ left: e.offsetLeft, behavior: soft ? 'smooth' : 'instant' }); mark(page); }
  const flip = n => go(two ? Math.max(1, (now.page & ~1) + 2 * n) : now.page + n);
  function mark(page) {
    const pair = two && page > 1 && page < BOOK.pages, from = pair ? page & ~1 : page; now.page = page; read.t.value = page; read.t.style.setProperty('--q', (page - 1) / (BOOK.pages - 1)); read.out.textContent = T`${pair ? `${from}–${from + 1}` : from} von ${BOOK.pages}`; read.t.ariaValueText = label(page);
    q('[data-a=prev]').disabled = from <= 1; q('[data-a=next]').disabled = from + pair >= BOOK.pages; const at = BOOK.toc.findLast(t => t[0] <= from + pair)?.[0];
    for (const e of box.querySelectorAll('.toc')) here(e, +e.dataset.v === at); more();
  }
  pages.addEventListener('scroll', () => { if (!now?.page || !pages.clientWidth) return; const k = Math.round(pages.scrollLeft / pages.clientWidth), p = two ? Math.max(1, 2 * k) : k + 1; if (goal) { if (leafAt(goal) === leafAt(p)) goal = 0; return; } if (p !== (two && now.page > 1 ? now.page & ~1 : now.page)) mark(p); }, { passive: true });
  for (const e of ['pointerdown', 'scrollend']) pages.addEventListener(e, () => { goal = 0; }, { passive: true }); // unterwegs zu einer Seite zählen die übrigen nicht mit
  /** Eine Seite groß ansehen: Tippen vergrößert dort, wo der Finger ist, noch einmal tippen zeigt wieder die ganze Seite */
  const flat = () => { pages.classList.remove('hold'); pages.querySelector('.lupe')?.classList.remove('lupe'); };
  pages.addEventListener('click', e => {
    if (moved) return void (moved = false); const l = e.target.closest('.leaf'), s = l?.firstElementChild; if (!s || !e.target.closest('.sheet') && !l.classList.contains('lupe')) return; if (l.classList.contains('lupe')) return flat();
    const r = s.getBoundingClientRect(), x = (e.clientX - r.x) / r.width, y = (e.clientY - r.y) / r.height, b = l.getBoundingClientRect(); l.classList.add('lupe'); pages.classList.add('hold'); l.scrollLeft = x * s.offsetWidth - (e.clientX - b.x); l.scrollTop = y * s.offsetHeight - (e.clientY - b.y);
  });
  pages.addEventListener('pointerdown', e => { moved = false; const l = e.target.closest('.lupe'); if (l && e.pointerType === 'mouse') held = { l, x: e.clientX, y: e.clientY, a: l.scrollLeft, b: l.scrollTop }; });
  addEventListener('pointermove', e => { if (!held) return; if (!e.buttons) return void (held = null); if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 4) moved = true; held.l.scrollTo(held.a - e.clientX + held.x, held.b - e.clientY + held.y); });
  addEventListener('pointerup', () => { held = null; });
  let rest = 0; pages.addEventListener('wheel', e => { if (pages.classList.contains('hold') || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || e.ctrlKey) return; e.preventDefault(); const t = e.timeStamp; if (t - rest > 260 && Math.abs(e.deltaY) > 3) { rest = t; flip(Math.sign(e.deltaY)); } }, { passive: false });
  async function pdf() {
    const save = await host.saver(); if (!save) return toast(T('Hier lässt sich nichts sichern')); toast(T('Das Heft wird geladen'));
    try { const r = await fetch(BOOK.pdf); if (!r.ok) throw new Error(r.status); await save('Simpli-Connect-Aufbauanleitung.pdf', await r.blob()); toast(T('Heft gesichert')); } catch (e) { if (e?.code !== 'declined') toast(T('Das Heft lädt gerade nicht. Versuch es gleich noch einmal.')); }
  }

  // ---------- Großes Bild ----------
  const full = () => box.classList.contains('full'), big = () => full() || document.fullscreenElement === screen;
  async function size() {
    if (full()) { box.classList.remove('full', 'side'); return after(); } if (document.fullscreenElement) return document.exitFullscreen();
    if (document.fullscreenEnabled && screen.requestFullscreen) try { await screen.requestFullscreen({ navigationUI: 'hide' }); if (now.reel && f.wide > 1) window.screen.orientation?.lock?.('landscape').catch(() => {}); return; } catch { /* dann ohne die Hilfe des Browsers */ }
    if (now.reel && v.webkitEnterFullscreen && v.readyState) try { return v.webkitEnterFullscreen(); } catch { /* ebenso */ }
    box.classList.add('full'); after();
  }
  /** Ohne echtes Vollbild füllt der Film das Fenster. Ein breiter Film legt sich auf einem hochkant gehaltenen Handy quer. */
  function after() { box.classList.toggle('side', full() && !!now?.reel && f?.wide > 1 && innerWidth < innerHeight); state(); wake(); if (now?.page) refit(); }
  const wake = () => { box.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => { if (big() && !v.paused) box.classList.add('idle'); }, 2600); };
  function refit() { if (!now?.page) return; const p = now.page; if (twin() !== two) bind(p); else go(p, true); }
  document.addEventListener('fullscreenchange', () => { if (box.open) after(); }); new ResizeObserver(() => { if (full()) after(); else refit(); }).observe(stage);

  // ---------- Bedienen ----------
  const toggle = () => { if (done) play(part.a); else if (busy()) { eager = !eager; state(); } else if (v.paused) play(v.hasAttribute('src') ? null : want ?? now.reel.rows[now.i].a); else { eager = false; v.pause(); } };
  const sound = () => { loud = !noisy(); v.muted = !loud; state(); }, seek = (t, hard) => { lead = -1e9; over(''); load(); if (hard || !v.seeking) aim(t); state(); paint(t); };
  const back = () => { const p = way.pop(); p.reel ? watch(p.reel, p.i) : leaf(p.page); }, close = () => box.close();
  const acts = { close, back, toggle, play: toggle, sound, big: size, pdf, retry: () => play(+run.t.value), again: () => play(part.a), prev: () => flip(-1), next: () => flip(1), row: k => pick(+k, true), n: k => build(+k, now.reel.rows[now.i].h), h: k => build(now.reel.rows[now.i].n, +k),
    page: k => { if (now.page) return go(+k); way.push({ ...now }); leaf(+k); }, step: k => { way.push({ ...now }); watch(reels.steps, +k, true); }, room: () => { close(); host.room(); }, build: () => { close(); host.build(); },
    tap: () => { if (big() && box.classList.contains('idle')) return wake(); toggle(); } };
  box.addEventListener('pointerdown', e => { low = e.target; }); // wer drinnen ansetzt und draußen loslässt, will nicht schließen
  box.addEventListener('click', e => { if (e.target === box) return void (low === box && close()); const b = e.target.closest('[data-a]'); if (b && !b.disabled) acts[b.dataset.a]?.(b.dataset.v); });
  run.t.addEventListener('input', () => { if (!drag) { drag = true; run.on = !v.paused || done; v.pause(); } seek(+run.t.value); }); run.t.addEventListener('change', () => { drag = false; seek(+run.t.value, true); if (run.on) play(); }); read.t.addEventListener('input', () => go(+read.t.value, true));
  for (const e of ['pointermove', 'pointerdown']) screen.addEventListener(e, wake); for (const e of ['wheel', 'touchmove', 'pointerdown']) roll.addEventListener(e, () => { lead = performance.now(); }, { passive: true });
  box.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; wake(); const k = e.key.toLowerCase(), n = k === 'arrowleft' ? -1 : k === 'arrowright' ? 1 : 0;
    if (n && e.target !== read.t) { e.preventDefault(); if (now.page) flip(n); else seek(Math.min(part.b - .1, Math.max(part.a, v.currentTime + 5 * n)), true); } else if (now.reel && (k === 'k' || k === ' ' && !e.target.closest('button'))) { e.preventDefault(); toggle(); } else if (k === 'f') size(); else if (k === 'm' && now.reel) sound();
  });
  box.addEventListener('cancel', e => { if (full()) { e.preventDefault(); size(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); });
  /** Aufräumen. Der Browser meldet das Schließen etwas später, bis dahin kann das Fenster schon wieder offen sein. */
  function leave() { if (!used) return; used = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); box.classList.remove('full', 'side', 'idle'); unload(); over(''); pages.textContent = ''; now = part = null; way = []; fitPage(); host.tell(false); }
  box.addEventListener('close', () => { if (!box.open) leave(); });

  /** Öffnen und aus der angetippten Kachel wachsen lassen */
  function enter(from) {
    if (box.open) return () => {}; leave(); used = true; fitPage(); box.setAttribute('aria-labelledby', 'cineName'); box.showModal(); host.tell(true); return () => {
    (now.page ? pages : q('.play')).focus({ preventScroll: true }); if (host.calm) return; const r = from?.getBoundingClientRect?.(), p = cine.getBoundingClientRect(), at = r?.width ? `translate(${r.x + r.width / 2 - p.x - p.width / 2}px,${r.y + r.height / 2 - p.y - p.height / 2}px) scale(${Math.min(.9, Math.max(.16, r.width / p.width))})` : 'translateY(46px)';
    cine.animate([{ transform: at, opacity: 0 }, { opacity: 1, offset: .4 }, { transform: 'none', opacity: 1 }], { duration: r?.width ? 420 : 340, easing: 'cubic-bezier(.2,.9,.2,1)' });
    };
  }
  return {
    get on() { return box.open; },
    /** to: { reel, i } spielt sofort, { reel: 'build', i, n, h } mit passendem Gestell, { page } schlägt das Heft auf */
    open(to, from) {
      const grow = enter(from); if (to.page) leaf(to.page); else { const reel = reels[to.reel], rows = [...reel.rows], r = rows[to.i]; if (r.n && (to.n || to.h)) rows[to.i] = frame(to.n || r.n, to.h || r.h); watch({ ...reel, rows }, to.i, true); } grow();
    },
    /** Der Aufbau eines Möbels. id: das Einzelteil, um das es gerade geht, dann beginnt es dort */
    guide(d, name, id, o, from) {
      const g = guide(d, name), s = id && howTo(id, o), i = s ? g.rows.findIndex(r => r.key === s.row.key) : -1; if (s && i < 0) return this.open({ reel: s.reel, i: s.i, h: s.h }, from); const grow = enter(from); watch(g, Math.max(0, i), i >= 0); grow();
    },
  };
}
