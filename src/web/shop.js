// Shop: Jede Kachel ist ein echtes 3D-Bild. Eine Leinwand zeichnet alle nacheinander, jede Kachel behält ihre Kopie.
// Beim Rollen sieht man von oben nach unten anders auf die Möbel, wie auf eine Wand voller Schaukästen.
import { createEngine, palette, centre } from './engine.js'; import { createProps } from './shop-parts.js'; import * as D from './design.js'; import { runs, plots } from './chain.js';
import { TABS, shelf, pack, hue, defaults, variants, article } from './shop-data.js'; import { CINE_ON, SHOT, howTo, clock } from './film-data.js'; import { $, euro, esc, icon, icons, clip, dialog } from './ui.js'; import { T } from './i18n.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const TINT = D.COLORS.map(c => { const n = parseInt(c.hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255) ** 2.2); }), STEEL = [.30, .34, .40];
/** Farbe eines Einzelteils, solange keine gewählt ist */
export const HUES = { flaeche: 3, klapp: 5, tuer: 4, sfront: 6, front: 2, schloss: 1 }; const MIN = { piece: 1, shot: 1, module: .8, part: 0 }, PAD = { x: 16, top: 26, bottom: 64 };
/** Stimmung eines Bildes: die mittlere Farbe der Module, wie auf der Bühne */
const tintOf = d => { const o = [0, 0, 0]; let k = 0; d.cols.forEach(q => q.cells.forEach(m => { const g = m.m ? .4 : 1; TINT[m.c].forEach((v, i) => { o[i] += v * g; }); k += g; })); return o.map(v => v / k); };
const prices = new Map(); /** Preis zu einem Kurzcode, gemerkt */
export const priceOf = code => { if (!prices.has(code)) prices.set(code, D.cost(D.decode(code)).sum); return prices.get(code); };

/** hooks: day() ist es Tag, turn() anderes Regal, tick() Klick, pick(kachel, code) Möbel gewählt, module(it, farbe) Modul gewählt, add(was, kachel) in den Warenkorb, film(ziel, kachel) Film oder Heft öffnen, later() Bühne neu zeichnen */
export function createShop({ stage, wasm, tilt, calm, hooks }) {
  const root = $('#shop'), scroll = $('#shopScroll'), grid = $('#grid'), cats = $('#cats'), tabs = $('#tabs'), gl = stage.R.domElement, wideQ = matchMedia('(min-width:1000px) and (min-height:620px)');
  const Q = { on: false, covers: false, tab: 'piece', cat: '', color: null, tiles: {}, tops: {}, list: [], dpr: 2, gw: 1, vh: 1, y0: 0, quota: 2, hover: null, sheet: null };
  let engine = null, kit = null, props = null, loading = null;
  /** Zweiter Kern nur für die Bilder, damit das Möbel auf der Bühne unberührt bleibt */
  const load = () => loading ||= createEngine(wasm).then(e => { palette(e); const g = new stage.THREE.Group(); g.visible = false; stage.scene.add(g); props = createProps(stage); kit = stage.kit(e, g, { skip: ['thread'] }); engine = e; });

  // ---------- Bilder ----------
  /** Stellt auf, was ein Bild zeigen soll: ein Möbel { d, open } oder ein Einzelteil { part, o, c } */
  function pose(v) {
    if (v.part) return [props.kit, props.pose(v.part, v.o, v.c)]; const x = engine.x, io = engine.io; engine.setGrid(v.d, centre(v.d)); x.rebuild(3, 0, 0); x.clear_open();
    if (v.open) v.d.cols.forEach((q, c) => q.cells.forEach((m, r) => { if (D.hasFront(m.t)) x.set_open(r, c, v.open); })); x.update(1, 99); kit.sync(); x.bounds(); const L = io[9], R = runs(v.d, centre(v.d)), out = (v.open || 0) * ([7, 8].includes(v.d.cols[0].cells[0].t) ? .28 : .36);
    return [kit, [...io.subarray(0, 5), io[5] + out, L, L ? (io[2] + io[5]) / 2 : out / 2, io[6], io[7], R[R.base].z], plots(v.d, centre(v.d))];
  }
  function draw(cv, v, o) { const [q, b, plots] = pose(v), w = cv.width, h = cv.height; if (!stage.shoot(q, b, w, h, { ...o, plots })) return false; cv.getContext('2d', { alpha: false }).drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h); return true; }
  /** Was eine Kachel gerade zeigt */
  function look(it) {
    if (it.kind === 'part') { const c = it.paint || it.id === 'schloss' ? Q.color ?? HUES[it.id] ?? 0 : 0, l = variants(it, D.COLORS[it.paint ? c : 0].key).map(a => a.price), a = Math.min(...l), o = defaults(it); return { key: it.id + c, v: { part: it.id, o, c }, tint: it.paint ? TINT[c] : STEEL, c, price: Math.max(...l) > a ? T`ab ${euro(a)}` : euro(a) }; }
    if (it.kind === 'film') return { key: it.id, price: it.long };
    if (it.kind === 'shot') { const c = Q.color ?? (it.at ||= 0), l = D.COLORS.map((_, i) => priceOf(hue(it.of.code, i))); return { key: `shot${c}`, c, code: hue(it.of.code, c), price: Q.color === null ? T`ab ${euro(Math.min(...l))}` : euro(l[c]) }; }
    const code = Q.color === null ? it.code : hue(it.code, Q.color); if (it.shown?.code !== code) { const d = D.decode(code); it.shown = { code, key: code, v: { d }, tint: tintOf(d), c: d.cols[0].cells[0].c, price: euro(priceOf(code)) }; } return it.shown;
  }
  /** Zweite Zeile: Maße, Packung oder worum es im Film geht */
  const meta = it => { if (it.kind === 'film') return it.sub; if (it.kind === 'shot') return T`${it.size} cm, in sieben Farben`; if (it.kind !== 'part') return `${it.size} cm`; const o = it.opts.find(([k]) => k === 'h' || k === 'w'); if (o) { const l = o[2].map(q => q[0]).sort((a, b) => a - b); return l.length > 2 ? `${l[0]}–${l.at(-1)} cm` : T`${l[0]} oder ${l[1]} cm`; } const n = article(it.sku(defaults(it), 'weiss')).packSize; return n > 1 ? T`${n} Stück` : T('Einzeln'); };
  function make(it) {
    // lange Wörter dürfen in schmalen Kacheln an der Fuge umbrechen
    const fuge = s => s.replace(/(Schubladen|Doppel|Gasdruck|Funktions|Hänge)(?=[a-zäöü]{4})/g, '$1\u00ad');
    const el = document.createElement('article'), pics = it.kind === 'film' ? [it.pic] : it.kind === 'shot' ? SHOT.pics : null; el.className = `tile${it.plain ? ' plain' : ''}${pics ? ' movie' : ''}${it.kind === 'shot' ? ' hues' : ''}${it.id === 'schloss' || it.id === 'kappe' ? ' crop' : ''}`;
    el.innerHTML = `${pics ? pics.map(p => `<img src="${p}" alt="" loading="lazy" decoding="async" draggable="false">`).join('') : it.plain ? `<p>${fuge(esc(it.text))}</p>` : '<canvas aria-hidden="true" width="0" height="0"></canvas>'}${it.kind === 'film' ? `<i class="sign">${icon(it.secs ? 'play' : 'book')}</i>` : ''}<button class="go"></button><div class="txt"><b>${fuge(esc(it.name))}</b><small><span>${meta(it)}</span><span class="pr"></span></small></div>${pics ? '' : '<button class="add rd" data-i="plus"></button>'}`; icons(el); grid.append(el);
    const t = { it, el, cv: el.querySelector('canvas'), pics: pics && [...el.querySelectorAll('img')], x: 0, y: 0, w: 1, h: 1, key: '', at: 0, yaw: 0, pitch: 0, open: 0 }; el.tile = t; return t;
  }
  function label(t) { const { price } = look(t.it), n = t.it.name.replace(/\.$/, ''), add = t.el.querySelector('.add'); t.el.querySelector('.pr').textContent = price; t.el.querySelector('.go').ariaLabel = T`${n}, ${meta(t.it)}, ${price}, ansehen`; if (add) add.ariaLabel = T`${n} in den Warenkorb`; if (t.it.kind === 'shot') blend(t); }
  /** Dasselbe Möbel in der nächsten Farbe: Das neue Bild blendet über das alte */
  function blend(t) { const on = t.pics[look(t.it).c]; if (on.classList.contains('on')) return; for (const p of t.pics) { p.classList.toggle('was', p.classList.contains('on')); p.classList.toggle('on', p === on); } }

  // ---------- Aufteilung ----------
  /** Kacheln dicht an dicht, Spalten nach Platz. Beim Filtern gleiten sie an ihren neuen Ort. */
  function layout() {
    if (!Q.on) return; const all = Q.tiles[Q.tab] ||= shelf[Q.tab].map(make), list = all.filter(t => !Q.cat || t.it.cat === Q.cat), wide = wideQ.matches, gw = grid.clientWidth, gap = wide ? 14 : 8;
    const n = wide ? clamp(Math.floor((gw + gap) / (225 + gap)), 3, 6) : Math.max(2, Math.floor((gw + gap) / ((innerHeight < 620 ? 138 : 165) + gap))), cw = (gw - gap * (n - 1)) / n, rh = Math.round(cw * (wide ? .98 : 1.08)), flat = !wide && innerWidth > innerHeight && 2 * rh + gap > scroll.clientHeight - grid.offsetTop, { at, rows } = pack(list.map(({ it: { span: [w, h] } }) => [w, flat ? 1 : h]), n); // quer am Handy soll eine Kachel ganz ins Bild passen
    for (const k in Q.tiles) for (const t of Q.tiles[k]) { const off = k !== Q.tab || !list.includes(t); if (off !== t.el.hidden) { t.el.hidden = off; t.el.classList.add('put'); } }
    list.forEach((t, i) => { const [x, y, w, h] = at[i]; Object.assign(t, { x: x * (cw + gap), y: y * (rh + gap), w: w * cw + (w - 1) * gap, h: h * rh + (h - 1) * gap }); t.el.style.cssText = `width:${t.w.toFixed(1)}px;height:${t.h}px;transform:translate(${t.x.toFixed(1)}px,${t.y}px)`; label(t); });
    void grid.offsetWidth; list.forEach(t => t.el.classList.remove('put')); grid.style.height = `${rows * (rh + gap) - gap}px`; Object.assign(Q, { list, gw, vh: scroll.clientHeight, y0: grid.offsetTop, dpr: Math.min(devicePixelRatio || 1, wide ? 1.75 : 2) }); size();
  }
  /** Die Leinwand ist so groß wie das größte Bild, das gerade gebraucht wird */
  function size() { if (!Q.covers) return; const s = Q.sheet, l = Q.list.filter(t => t.cv); if (!s && !l.length) return; const w = Math.ceil(Math.max(...l.map(t => t.w), s?.w || 0)) + 1, h = Math.ceil(Math.max(...l.map(t => t.h), s?.h || 0)) + 1, o = stage.size; if (o.W !== w || o.H !== h || o.dpr !== Q.dpr) stage.resize(w, h, Q.dpr); }
  /** Von einem Punkt aus wandert die Änderung über die Wand: Kacheln dürfen erst neu zeichnen, wenn die Welle da ist */
  function wave(p) { const now = performance.now(), top = Q.y0 - scroll.scrollTop, r = p || { x: innerWidth / 2, y: innerHeight }; Q.list.forEach(t => { t.at = calm ? 0 : now + Math.hypot(t.x + t.w / 2 + grid.offsetLeft - r.x, t.y + t.h / 2 + top - r.y) / 2.2; }); }
  const middle = e => { const r = e?.getBoundingClientRect?.(); return r && r.width ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null; };
  function chips() { const l = TABS.find(t => t[0] === Q.tab)[2]; cats.innerHTML = l.map(([k, n]) => `<button data-cat="${k}" aria-pressed="${k === Q.cat}">${n}</button>`).join(''); }
  function show(tab, from) { if (tab === Q.tab && Q.tiles[tab]) return; Q.tops[Q.tab] = scroll.scrollTop; Q.tab = tab; Q.cat = ''; marks(); chips(); layout(); scroll.scrollTop = Q.tops[tab] || 0; Q.list.forEach(fade); wave(middle(from)); hooks.turn(); }
  function marks() { const i = TABS.findIndex(t => t[0] === Q.tab); tabs.style.setProperty('--n', TABS.length); tabs.style.setProperty('--at', i); [...tabs.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i)); }
  /** Bild wieder ausblenden, damit die Welle es einschalten kann */
  const fade = t => { if (calm) return; t.el.classList.remove('lit'); t.lit = false; };

  // ---------- Bild für Bild ----------
  /** Blick auf eine Kachel: hängt davon ab, wo sie auf dem Bildschirm steht, und folgt der Maus */
  function aim(t, y) {
    if (calm) return [-.47, .20, 0]; const xc = (t.x + t.w / 2) / Q.gw, yc = clamp((y + t.h / 2) / Q.vh, 0, 1), h = Q.hover?.t === t ? Q.hover : null, open = t.it.kind === 'module' ? Math.round(ease((.62 - yc) / .34) * 40) / 40 : 0;
    return [-.47 + (.5 - xc) * .20 + (h ? h.x * .62 : 0) + tilt.x, clamp(.06 + .28 * yc + (h ? h.y * .22 : 0) + tilt.y, .03, .5), open];
  }
  function paint(t, a, now) {
    const k = Q.dpr, w = Math.round(t.w * k), h = Math.round(t.h * k), s = look(t.it), { cv } = t; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (!draw(cv, t.it.kind === 'part' ? s.v : { ...s.v, open: a[2] }, { yaw: a[0], pitch: a[1], rect: { x: PAD.x * k, y: PAD.top * k, w: w - 2 * PAD.x * k, h: h - (PAD.top + PAD.bottom) * k }, min: MIN[t.it.kind], day: hooks.day(), tint: s.tint })) return;
    const fresh = t.key && t.lit; t.key = keyOf(t); [t.yaw, t.pitch, t.open] = a; if (!t.lit) { t.lit = true; t.el.style.setProperty('--late', `${Math.max(0, t.at - now) | 0}ms`); t.el.classList.add('lit'); } else if (fresh && t.flash) cv.animate([{ filter: 'brightness(1.55)' }, { filter: 'brightness(1)' }], 420); t.flash = false;
  }
  const keyOf = t => `${look(t.it).key} ${+hooks.day()} ${t.w | 0} ${t.h}`;
  /** Zuerst, was noch kein Bild hat, dann was sich geändert hat, zuletzt was sich gedreht hat. Wie viele Bilder je Takt, entscheidet das Gerät. */
  function frame(now, raw) {
    if (!engine) return; if (Q.sheet) return turn(now, raw); Q.quota = clamp(raw > 24 ? Q.quota * .8 : Q.quota + .15, 1, 8); tilt.step(Math.min(.05, raw / 1000));
    if (Q.hover) { const h = Q.hover, k = 1 - Math.exp(-raw / 90); h.x += (h.tx - h.x) * k; h.y += (h.ty - h.y) * k; if (h.end && Math.abs(h.x) + Math.abs(h.y) < .01) Q.hover = null; }
    const top = scroll.scrollTop, jobs = []; for (const t of Q.list) {
      const y = Q.y0 + t.y - top, off = Math.max(-y - t.h, y - Q.vh); if (!t.cv) { if (!t.lit && now >= t.at) { t.lit = true; t.el.classList.add('lit'); } if (t.it.kind === 'shot' && off < 0) recolor(t, now); continue; }
      if (off > Q.vh * 1.6) { if (t.key) { t.cv.width = t.cv.height = 0; t.key = ''; fade(t); } continue; } if (off > 320) continue;
      const a = aim(t, y); let p = 0; if (!t.key || !t.lit) p = 4e4 - Math.abs(y + t.h / 2 - Q.vh / 2); else if (t.key !== keyOf(t)) p = now >= t.at ? 2e4 - off : 0; else if (off < 0) { const d = Math.abs(a[0] - t.yaw) + Math.abs(a[1] - t.pitch) + Math.abs(a[2] - t.open) * .6; if (d > .005) p = d * 1e3; }
      if (p) jobs.push([p, t, a]);
    }
    jobs.sort((a, b) => b[0] - a[0]); for (const [, t, a] of jobs.slice(0, Math.floor(Q.quota))) paint(t, a, now);
  }

  /** Das Möbel im Bild zeigt sich nach und nach in allen Farben. Es wartet, solange die Maus darauf steht, eine Farbe gewählt ist oder jemand keine Bewegung will. */
  function recolor(t, now) { if (calm || Q.color !== null || Q.hover?.t === t) return void (t.next = now + 1400); if (now < (t.next ??= now + 2800)) return; t.next = now + 2800; const i = (t.it.at + 1) % t.pics.length; if (t.pics[i].naturalWidth) { t.it.at = i; blend(t); } }

  // ---------- Öffnen und schließen ----------
  let turnId = 0;
  /** from: der Knopf, von dem aus sich die Wand einschaltet. quiet: ohne Einblenden, etwa wenn ein Möbel ins Regal zurückfliegt */
  async function open(from, quiet) {
    const id = ++turnId, first = !Q.on; Q.on = true; root.inert = false; document.body.classList.add('shop'); if (!cats.firstChild) chips(); marks(); const top = scroll.scrollTop; layout(); scroll.scrollTop = top; if (first && !quiet) { Q.list.forEach(fade); wave(middle(from)); }
    if (!quiet) root.classList.add('on'); const wait = load(); if (quiet) return wait; await Promise.all([wait, new Promise(ok => setTimeout(ok, calm ? 0 : 270))]); if (id === turnId) cover();
  }
  /** Ab jetzt ist die Bühne ganz verdeckt, die Leinwand gehört den Kacheln */
  function cover() { root.classList.add('on'); Q.covers = true; size(); }
  function close() { turnId++; Q.on = Q.covers = false; Q.hover = null; Q.sheet = null; root.inert = true; root.classList.remove('on'); document.body.classList.remove('shop'); }
  /** Wo eine Kachel steht und wie ihr Bild entstanden ist, damit das Möbel genau dort loslaufen kann */
  function box(t) { const r = scroll.getBoundingClientRect(), x = r.left + grid.offsetLeft + t.x, y = r.top + grid.offsetTop + t.y - scroll.scrollTop, a = aim(t, y - r.top); return { x, y, w: t.w, h: t.h, yaw: t.key ? t.yaw : a[0], pitch: t.key ? t.pitch : a[1], min: MIN[t.it.kind], free: { x: x + PAD.x, y: y + PAD.top, w: t.w - 2 * PAD.x, h: t.h - PAD.top - PAD.bottom } }; }
  /** Die Kachel eines Möbels ins Bild rücken */
  function find(it) { if (Q.tab !== it.kind) show(it.kind); if (Q.cat && Q.cat !== it.cat) { Q.cat = ''; chips(); layout(); } const t = Q.list.find(t => t.it === it); if (!t) return null; const y = Q.y0 + t.y, a = parseFloat(getComputedStyle(scroll).paddingTop), b = parseFloat(getComputedStyle(scroll).paddingBottom), free = Q.vh - a - b; if (y - scroll.scrollTop < a || y + t.h - scroll.scrollTop > Q.vh - b) scroll.scrollTop = y - a - Math.max(0, (free - t.h) / 2); return t; }

  // ---------- Einzelteil im Fenster ----------
  /** o, c: Auswahl und Farbe, mit denen das Fenster aufgeht */
  function sheet(it, o = defaults(it), c = Q.color ?? HUES[it.id] ?? 0) {
    let n = 1; const key = () => D.COLORS[it.paint ? c : 0].key, art = () => article(it.sku(o, key()));
    dialog(`<div${it.plain ? '' : ' class="ware"><canvas id="part" aria-hidden="true"></canvas'}><h2>${esc(it.name)}</h2><p id="pText"></p>
      ${it.opts.map(([k, name, l]) => `<div class="opt" role="group" aria-label="${name}"><span class="lab">${name}</span><div>${l.map(([v, s]) => `<button data-a="opt" data-v="${k} ${v}">${s}</button>`).join('')}</div></div>`).join('')}
      ${it.paint ? `<div class="opt" role="group" aria-label="${T('Farbe')}"><span class="lab">${T('Farbe')}</span><div class="sws">${D.COLORS.map((q, i) => `<button class="sw" data-c="${i}" data-a="hue" data-v="${i}" style="background:${q.hex};--c:${q.hex}" aria-label="${q.name}" title="${q.name}"></button>`).join('')}</div></div>` : ''}
      </div><div id="pHow"></div><div class="due"><div class="buy">${stepper(0)}<div><b id="pPrice"></b><small id="pSku"></small></div></div><button class="cta w" data-a="add" data-i="cart">${T('In den Warenkorb')}</button></div>`,
    { opt: v => { const [k, w] = v.split(' '); o = { ...o, [k]: isNaN(w) ? w : +w }; upd(); }, hue: v => { c = +v; upd(); }, qty: v => { n = clamp(n + +v, 1, 99); upd(); }, add: () => hooks.add({ sku: art().artNr, n, name: it.name }, null), film: (v, b) => hooks.film(howTo(it.id, o), b) });
    let how = ''; const cv = $('#part'), upd = () => {
      const a = art(), box = $('#dlgIn'), g = CINE_ON && howTo(it.id, o), way = g ? clip('film', '', g.row.pic, T('So wird es montiert'), g.row.name, clock(g.row.b - g.row.a)) : ''; if (way !== how) $('#pHow').innerHTML = how = way; $('#pText').textContent = typeof it.text === 'function' ? it.text(o) : it.text; box.querySelectorAll('[data-a=opt]').forEach(b => { const [k, v] = b.dataset.v.split(' '); b.setAttribute('aria-pressed', String(o[k]) === v); }); box.querySelectorAll('[data-a=hue]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === c));
      box.querySelector('.qty b').textContent = n; $('#pPrice').textContent = euro(a.price * n); $('#pSku').innerHTML = `${esc(a.artNr)}${a.packSize > 1 ? T` · ${a.packSize} Stück` : ''}<br>${T('inkl. MwSt., zzgl. Versand')}`; if (Q.sheet) Object.assign(Q.sheet, { v: { part: it.id, o, c }, tint: it.paint ? TINT[c] : STEEL, dirty: true });
    };
    if (cv) { const w = cv.clientWidth, h = cv.clientHeight, s = Q.sheet = { cv, w, h, yaw: -.47, pitch: .24, vy: 0, t0: performance.now(), drag: null, dirty: true }; cv.width = Math.round(w * Q.dpr); cv.height = Math.round(h * Q.dpr); size();
      cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); s.drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; s.vy = 0; }; cv.onpointermove = e => { const g = s.drag; if (!g) return; const d = -(e.clientX - g.x) * .009; s.yaw += d; s.vy = d / Math.max(.004, (e.timeStamp - g.t) / 1000); s.pitch = clamp(s.pitch + (e.clientY - g.y) * .005, .03, 1.1); s.drag = { x: e.clientX, y: e.clientY, t: e.timeStamp }; s.dirty = s.held = true; }; cv.onpointerup = cv.onpointercancel = () => { s.drag = null; };
      const eye = new ResizeObserver(() => { const [w, h] = [cv.clientWidth, cv.clientHeight]; if (!w || !h || w === s.w && h === s.h) return; Object.assign(s, { w, h, dirty: true }); cv.width = Math.round(w * Q.dpr); cv.height = Math.round(h * Q.dpr); size(); }); eye.observe(cv); // jemand dreht das Handy
      $('#dlg').addEventListener('close', () => { Q.sheet = null; eye.disconnect(); }, { once: true }); }
    upd();
  }
  /** Das Teil im Fenster dreht sich langsam hin und her, bis es jemand anfasst */
  function turn(now, raw) {
    const s = Q.sheet, dt = Math.min(.05, raw / 1000); if (!s.held && !calm) { s.yaw = -.47 + Math.sin((now - s.t0) / 1900) * .5; s.dirty = true; } else if (!s.drag && Math.abs(s.vy) > .02) { s.yaw += clamp(s.vy, -8, 8) * dt; s.vy *= Math.exp(-2.8 * dt); s.dirty = true; } if (!s.dirty) return; s.dirty = false; const w = s.cv.width, h = s.cv.height, m = Math.min(26 * Q.dpr, h * .1); // im Querformat ist das Bild klein, dann auch der Rand
    draw(s.cv, s.v, { yaw: s.yaw, pitch: s.pitch, rect: { x: m, y: m, w: w - 2 * m, h: h - 2.23 * m }, min: 0, day: hooks.day(), tint: s.tint });
  }

  // ---------- Kleine Bilder für Warenkorb, Entwürfe und Suche ----------
  /** Blick und freie Fläche in einem kleinen Bild. spot: wo es auf dem Bildschirm steht, damit das Möbel genau dort loslaufen kann. */
  const SMALL = { yaw: -.47, pitch: .20, min: .9 }, inner = (w, h, z = 1) => ({ x: w * (.5 - .424 * z), y: h * (.4685 - .3595 * z), w: w * .848 * z, h: h * .719 * z }), stock = new Map();
  function spot(cv) { const r = cv.getBoundingClientRect(), f = inner(r.width, r.height); return { x: r.x, y: r.y, w: r.width, h: r.height, ...SMALL, free: { ...f, x: r.x + f.x, y: r.y + f.y } }; }
  /** list: [Leinwand, { code, open, yaw, pitch, zoom } oder { part, o, c, paint }], W × H Bildpunkte. open: wie weit Türen, Klappen und Schubladen offen stehen, 0 bis 1. Was es schon gibt, steht sofort da. Der Rest kommt nach und nach, je Takt so viele Bilder, wie das Gerät schafft, danach steht die Bühne wieder da.
   *  near(Leinwand): die kleinste Zahl kommt zuerst */
  async function fill(list, W = 184, H = 128, near = null) {
    await load(); const key = v => `${JSON.stringify(v)} ${+hooks.day()} ${W} ${H}`, put = (cv, c) => { cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); };
    let rest = list.filter(([cv, v]) => { const c = stock.get(key(v)); if (c) put(cv, c); return !c; }), n = 1, was = 0;
    while (rest.length) {
      const now = await new Promise(requestAnimationFrame), raw = was ? now - was : 16; was = now; n = clamp(raw > 24 ? n * .7 : n + .34, 1, 6);
      rest = rest.filter(([cv]) => cv.isConnected); if (!rest.length || stage.R.getContext().isContextLost()) return; if (near) rest.sort((a, b) => near(a[0]) - near(b[0]));
      stage.fit(); const k = Math.min(1, gl.width / W, gl.height / H), w = W * k | 0, h = H * k | 0; if (w < 40) return;
      for (const [cv, v] of rest.splice(0, Math.floor(n))) {
        const c = document.createElement('canvas'), d = v.code && D.decode(v.code); c.width = w; c.height = h;
        if (!draw(c, d ? { d, open: v.open } : v, { yaw: v.yaw ?? SMALL.yaw, pitch: v.pitch ?? SMALL.pitch, rect: inner(w, h, v.zoom), min: d ? SMALL.min : 0, day: hooks.day(), tint: d ? tintOf(d) : v.paint ? TINT[v.c] : STEEL })) return;
        if (stock.size >= 170) stock.delete(stock.keys().next().value); stock.set(key(v), c); put(cv, c);
      }
      if (!Q.covers) hooks.later();
    }
  }

  /** Ein fertig aufgebautes Möbel als Bild für ein <img>, auch während es auf der Bühne noch zusammenfliegt. foot: Anteil unten, der frei bleibt */
  async function portrait(d, w, h, foot = 0) {
    await load(); stage.fit(); const k = Math.min(1, gl.width / w, gl.height / h), c = document.createElement('canvas'), T = runs(d).map(r => r.t); c.width = w * k | 0; c.height = h * k | 0; const x = c.width, y = c.height;
    const ok = draw(c, { d }, { yaw: T.includes(3) && !T.includes(1) ? .47 : -.47, pitch: D.bent(d) ? .36 : .20, rect: { x: x * .08, y: y * .10, w: x * .84, h: y * (.80 - foot) }, min: .9, day: hooks.day(), tint: tintOf(d) }); if (!Q.covers) hooks.later(); return ok ? c.toDataURL('image/jpeg', .86) : '';
  }

  // ---------- Bedienung ----------
  tabs.innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}">${n}</button>`).join(''); marks();
  tabs.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { hooks.tick(); show(b.dataset.tab, b); } });
  cats.addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (!b || b.dataset.cat === Q.cat) return; hooks.tick(); Q.cat = b.dataset.cat; [...cats.children].forEach(q => q.setAttribute('aria-pressed', q === b)); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: calm ? 'auto' : 'smooth' }); layout(); scroll.scrollTo({ top: 0, behavior: 'auto' }); });
  grid.addEventListener('click', e => {
    const b = e.target.closest('button'), t = b?.closest('.tile')?.tile; if (!t) return; const { it } = t, s = look(it);
    if (b.className === 'go') { if (it.kind === 'film') hooks.film(it.open, t.el); else if (it.kind === 'shot') hooks.pick({ it: it.of }, s.code, box(t)); else if (it.kind === 'part') sheet(it); else if (it.kind === 'module') hooks.module(it, s.c); else hooks.pick(t, s.code); return; }
    if (it.kind === 'part' && (it.opts.length || it.paint && Q.color === null)) return sheet(it); hooks.add(it.kind === 'part' ? { sku: it.sku(defaults(it), D.COLORS[it.paint ? s.c : 0].key), n: 1, name: it.name } : { code: s.code, name: it.name }, t); done(b);
  });
  /** Plus wird kurz zum Haken */
  function done(b) { b.classList.add('ok'); b.innerHTML = icon('check'); clearTimeout(b.wait); b.wait = setTimeout(() => { b.classList.remove('ok'); b.innerHTML = icon('plus'); }, 1400); }
  /** Das Bild der Kachel fliegt in den Warenkorb */
  function toss(t, to) {
    const a = t?.el.getBoundingClientRect(), b = middle(to); if (calm || !a || !b || !t.cv?.width) return; const c = document.createElement('canvas'), n = 132, r = Math.min(t.cv.width, t.cv.height) * .92; c.width = c.height = n * 2; c.className = 'toss'; c.getContext('2d').drawImage(t.cv, (t.cv.width - r) / 2, (t.cv.height - r) * .36, r, r, 0, 0, n * 2, n * 2); document.body.append(c); const x = a.x + a.width / 2 - n / 2, y = a.y + a.height * .42 - n / 2, X = b.x - n / 2, Y = b.y - n / 2;
    c.animate([{ transform: `translate(${x}px,${y}px) scale(1)`, opacity: 0 }, { transform: `translate(${x}px,${y - 14}px) scale(1.06)`, opacity: 1, offset: .16, easing: 'cubic-bezier(.5,0,.3,1)' }, { transform: `translate(${(x + X) / 2 + (X - x) * .12}px,${Math.min(y, Y) - 10}px) scale(.62)`, opacity: 1, offset: .62, easing: 'cubic-bezier(.4,0,.6,1)' }, { transform: `translate(${X}px,${Y}px) scale(.12)`, opacity: .5 }], { duration: 760 }).finished.catch(() => {}).then(() => { c.remove(); to.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 320, easing: 'cubic-bezier(.3,1.6,.5,1)' }); });
  }
  if (matchMedia('(hover:hover)').matches) { grid.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = e.target.closest('.tile')?.tile; if (!t) return; const r = t.el.getBoundingClientRect(), x = (e.clientX - r.x) / r.width - .5, y = (e.clientY - r.y) / r.height - .5; if (Q.hover?.t !== t) Q.hover = { t, x: 0, y: 0 }; Object.assign(Q.hover, { tx: x, ty: y, end: false }); }); grid.addEventListener('pointerleave', () => { if (Q.hover) Object.assign(Q.hover, { tx: 0, ty: 0, end: true }); }); }
  return { load, open, cover, close, layout, frame, box, find, sheet, toss, spot, fill, portrait, show, wave: e => wave(middle(e)), get on() { return Q.on; }, get covers() { return Q.covers; }, get tab() { return Q.tab; }, get color() { return Q.color; }, get list() { return Q.list; }, Q,
    /** Alle Kacheln in Farbe i, nochmal tippen bringt die Vielfalt zurück */
    setColor(i, from) { Q.color = Q.color === i ? null : i; Q.list.forEach(t => { t.flash = true; label(t); }); wave(middle(from)); return Q.color; } };
}
/** Menge ändern: − n + */
export const stepper = (i, n = 1, bin = false) => `<div class="qty" role="group" aria-label="${T('Menge')}"><button data-a="qty" data-v="-1" data-k="${i}" aria-label="${bin && n < 2 ? T('Entfernen') : T('Weniger')}">${icon(bin && n < 2 ? 'trash' : 'minus')}</button><b>${n}</b><button data-a="qty" data-v="1" data-k="${i}" aria-label="${T('Mehr')}">${icon('plus')}</button></div>`;
