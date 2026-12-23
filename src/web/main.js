import wasm from '../assets/engine.wasm'; import parts from '../assets/parts.glb'; import ao from '../assets/ao.webp';
import { createEngine, gridRows } from './engine.js'; import { createStage, damp } from './scene.js'; import { createCarousel } from './carousel.js';
import * as D from './design.js'; import * as audio from './audio.js'; import { $, $$, euro, esc, icon, icons, toast, dialog, closeDialog, copy, store } from './ui.js';

const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, desk = matchMedia('(min-width:1000px) and (min-height:620px)');
const S = { d: D.START(), x0: -.77, color: 3, mat: 0, w: 80, mode: 'color', sel: null, dims: false, explode: false, room: false, day: false, bullet: !calm, hold: false, flying: 0, adding: 0, open: new Set(), past: [], next: [], parked: [], picked: false, bought: false };
let engine, stage, car, L, rect, slow = 1, sweep = 0, sweepT = 0, punch = 0, lift = 0, price = 0, shown = 0, holdUntil = 0, hot = null, drag = null, hov = 1, settled = true, clock = 0;

// ---------- Start ----------
async function boot() {
  engine = await createEngine(wasm); const c = document.createElement('canvas'), small = !desk.matches;
  D.COLORS.forEach((q, i) => { const n = parseInt(q.hex.slice(1), 16), l = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); engine.x.set_palette(i, ...l); });
  stage = await createStage($('#gl'), engine, { parts, ao }, !small); car = createCarousel(stage);
  S.day = !!store.get('day'); S.parked = (store.get('cart') || []).filter(D.decode); const from = D.decode(location.hash) || D.decode(store.get('last') || '');
  if (from) { S.d = from; S.x0 = -D.size(from).w / 160 * .77; }
  build(); fillCar(5); // Klappe, wie im Entwurf
  addEventListener('resize', measure); desk.addEventListener('change', measure); new ResizeObserver(measure).observe($('#stage')); await document.fonts?.ready; measure();
  apply(1); if (!calm && S.d.cols.some(q => q.cells.some(m => D.hasFront(m.t)))) { S.hold = true; engine.x.jump_hover(1); holdUntil = 11; } if (calm) { engine.x.rebuild(3, 0, 0); }
  stage.view.yaw = calm ? -.47 : -1.5; refresh(); shown = price - .01; requestAnimationFrame(loop); requestAnimationFrame(() => document.body.classList.remove('loading'));
}
function fillCar(type) {
  const lists = [80, 40].map(w => D.carouselTypes(w, S.mat)); car.fill(lists, S.mat); car.row = S.w === 80 ? 0 : 1; const i = Math.max(0, lists[car.row].indexOf(type)); car.pos = car.target = i; car.color(S.color);
}
const type = () => car.list()[car.index()].type;

// ---------- Maße der freien Flächen ----------
let ratio = 0;
function measure() {
  const w = innerWidth, h = innerHeight, r = $('#stage').getBoundingClientRect(), q = $('#car').getBoundingClientRect(), ph = !desk.matches, short = q.height < 130;
  if (!ratio) ratio = Math.min(devicePixelRatio || 1, ph ? 2 : 1.75); if (w * h * ratio * ratio > 4.2e6) ratio = Math.sqrt(4.2e6 / (w * h));
  stage.resize(w, h, ratio); rect = { x: r.x, y: r.y, w: Math.max(40, r.width), h: Math.max(40, r.height) };
  const unit = ph ? Math.min(short ? 84 : 122, q.height * (short ? .92 : .72)) : Math.min(180, q.width / 4.3);
  L = { cx: q.x + q.width / 2, y: ph ? q.y + (short ? q.height * .5 : unit * .43) : q.y + q.height * .52, unit, gap: unit * (ph ? .98 : 1.17), step: unit * (ph ? .64 : .86), rowGap: unit * (ph && !short ? .70 : 1.5), phone: ph, two: ph && !short, top: q.y - 6, bottom: q.y + q.height + (ph ? 0 : 20), left: q.x, right: q.right };
}

// ---------- Entwurf ändern ----------
const colX = c => S.d.cols.slice(0, c).reduce((x, q) => x + (q.w === 80 ? .77 : .40), S.x0), wOf = c => S.d.cols[c].w === 80 ? .77 : .40;
const levelY = r => .045 + r * .40;
function remember() { S.past.push({ c: D.encode(S.d), x0: S.x0 }); if (S.past.length > 80) S.past.shift(); S.next = []; }
function apply(mode, r = 0, c = 0) { engine.setGrid(S.d, S.x0); engine.x.rebuild(mode, r, c); engine.x.bounds(); S.b = [...engine.io.subarray(0, 6)]; settled = false; const code = D.encode(S.d); store.set('last', code); store.set('cart', S.parked); }
function release() { if (S.hold) { S.hold = false; holdUntil = 0; } }
function opens() { engine.x.clear_open(); for (const k of S.open) { const [r, c] = k.split(' '); const m = S.d.cols[c]?.cells[r]; if (m && D.hasFront(m.t)) engine.x.set_open(+r, +c, 1); else S.open.delete(k); } }
const moveOpen = f => { S.open = new Set([...S.open].map(k => f(...k.split(' ').map(Number))).filter(Boolean)); opens(); };

/** Punkt p = {kind:'left'|'right'|'top', c}. Das Modul landet genau dort. */
function connect(p) {
  if (!allowed(p)) return; release(); if (S.explode) toggleView('explode'); audio.unlock(); remember(); select(null); setHot(null);
  const m = { t: type(), c: S.color, m: S.mat }; let r = 0, c;
  if (p.kind === 'top') { c = p.c; r = S.d.cols[c].cells.push(m) - 1; } else if (p.kind === 'left') { c = 0; S.d.cols.unshift({ w: S.w, cells: [m] }); S.x0 -= S.w === 80 ? .77 : .40; engine.x.shift_open(0, 1); moveOpen((a, b) => `${a} ${b + 1}`); } else { c = S.d.cols.push({ w: S.w, cells: [m] }) - 1; }
  car.origin(engine.io); apply(0, r, c); opens(); S.adding++; S.picked = true; S.bought = false; audio.whoosh(true, .18); navigator.vibrate?.(12);
  if (S.bullet) { sweepT = p.kind === 'left' ? -.62 : .62; if (Math.abs(stage.view.tyaw + sweepT) > 1.15) sweepT *= -1; slow = .5; punch = 1; }
  refresh();
}
function allowed(p) {
  if (!p) return false; const rows = D.height(S.d) + S.d.ext;
  return p.kind === 'top' ? S.d.cols[p.c].w === S.w && S.d.cols[p.c].cells.length < D.MAX_ROWS && (S.d.cols[p.c].cells.length < D.height(S.d) || rows < D.MAX_ROWS) : S.d.cols.length < D.MAX_COLS;
}
function sockets() { return [{ kind: 'left' }, ...S.d.cols.map((_, c) => ({ kind: 'top', c })), { kind: 'right' }].filter(allowed); }
function socketBox(p) {
  const w = S.w === 80 ? .77 : .40; if (p.kind === 'top') { const n = S.d.cols[p.c].cells.length, e = S.d.ext && n === D.height(S.d) ? .2 : 0; return { x: colX(p.c) + w / 2, y: levelY(n) + .2, e, w }; }
  return { x: p.kind === 'left' ? S.x0 - w / 2 : colX(S.d.cols.length) + w / 2, y: levelY(0) + .2, e: 0, w };
}
function remove(r, c) {
  const col = S.d.cols[c]; if (D.count(S.d) === 1) return toast('Ein Modul bleibt immer stehen');
  if (r < col.cells.length - 1) return toast('Nimm zuerst das Modul darüber weg');
  remember(); select(null); const w = wOf(c), xr = colX(c) + w; col.cells.pop(); S.open.delete(`${r} ${c}`); engine.x.set_open(r, c, 0);
  if (!col.cells.length) { S.d.cols.splice(c, 1); if (c === 0) S.x0 += w; else engine.x.shift_right_of(xr - .002, -w); engine.x.shift_open(c, -1); moveOpen((a, b) => b === c ? null : `${a} ${b > c ? b - 1 : b}`); }
  audio.whoosh(false); apply(2); opens(); refresh();
}
function swap(r, c) { const m = S.d.cols[c].cells[r], t = type(); if (S.d.cols[c].w !== S.w) return toast(`Wähle dafür ein ${S.d.cols[c].w}er-Modul`); if (m.t === t && m.m === S.mat && m.c === S.color) return toast('Dieses Modul steht schon hier. Blättere unten zu einem anderen.'); remember(); S.d.cols[c].cells[r] = { t, c: S.color, m: S.mat }; S.open.delete(`${r} ${c}`); opens(); audio.whoosh(); apply(2); select(null); refresh(); }
function toggleOpen(r, c) { release(); const k = `${r} ${c}`; S.open.has(k) ? S.open.delete(k) : S.open.add(k); engine.x.set_open(r, c, S.open.has(k) ? 1 : 0); audio.whoosh(S.open.has(k), .07); popover(); }
function history(a, b) { const h = a.pop(); if (!h) return; b.push({ c: D.encode(S.d), x0: S.x0 }); S.d = D.decode(h.c); S.x0 = h.x0; select(null); S.open.clear(); opens(); audio.whoosh(false); apply(2); refresh(); }
function load(d) { release(); remember(); S.d = d; S.x0 = -d.cols.reduce((n, c) => n + (c.w === 80 ? .77 : .4), 0) / 2; S.open.clear(); opens(); select(null); apply(1); audio.whoosh(); refresh(); }
function setColor(i) {
  audio.unlock(); audio.tick(); S.color = i; car.color(i); const s = S.sel, cells = s ? [S.d.cols[s.c].cells[s.r]] : S.d.cols.flatMap(c => c.cells);
  if (cells.some(m => m.c !== i && !m.m)) { remember(); cells.forEach(m => { m.c = i; }); apply(2); const x = s ? colX(s.c) + wOf(s.c) / 2 : S.x0, y = s ? levelY(s.r) + .2 : 0; engine.x.color_wave(x, y, 2.6); }
  refresh();
}
function setMat(i) {
  audio.unlock(); audio.tick(); const s = S.sel, m = s && S.d.cols[s.c].cells[s.r];
  if (m && m.m !== i) { if (i && !D.carouselTypes(S.d.cols[s.c].w, 1).includes(m.t)) return toast('Glas gibt es für offene Fächer'); if (!i && !D.carouselTypes(S.d.cols[s.c].w, 0).includes(m.t)) m.t = 4; remember(); m.m = i; apply(2); }
  if (S.mat !== i) { const t = type(); S.mat = i; fillCar(t); } if (!s && i) toast(`${D.MATERIALS[i].name} gilt für das nächste Modul`); refresh();
}
function setFormat(w) { if (S.w === w) return; audio.tick(); const t = type(); S.w = w; car.row = w === 80 ? 0 : 1; const i = car.list().findIndex(q => q.type === t); car.go(Math.max(0, i)); refresh(); }
function go(n) { audio.unlock(); audio.tick(); car.target = Math.round(car.target) + n; S.picked = true; refresh(); }
function toggleView(k) { release(); audio.unlock(); S[k] = !S[k]; if (k === 'explode') { audio.whoosh(S.explode, .16); select(null); } refresh(); }
function select(s) { S.sel = s; popover(); }

// ---------- Oberfläche ----------
function build() {
  icons(); $('#mats').insertAdjacentHTML('beforeend', D.MATERIALS.map((m, i) => `<button class="tb" data-m="${i}"><i class="chipm m${i}"></i>${m.name}</button>`).join(''));
  $('#colors').insertAdjacentHTML('beforeend', D.COLORS.map((c, i) => swatch(c, i)).join(''));
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const q = b.dataset;
    if (q.m) setMat(+q.m); else if (q.c) setColor(+q.c); else if (q.w) setFormat(+q.w); else if (q.view) toggleView(q.view); else if (q.do === 'save') saveDialog();
    else if (q.mode) { S.mode = q.mode; audio.tick(); const el = { module: desk.matches ? '#nav' : '#nav', color: '#colors', mat: '#mats' }[q.mode]; if (!calm) $(el).animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.6)' }, { filter: 'brightness(1)' }], 700); if (!desk.matches) { S.dims = S.explode = S.room = false; } refresh(); popover(); }
    else if (q.p) { const { r, c } = S.sel; ({ open: () => toggleOpen(r, c), swap: () => swap(r, c), del: () => remove(r, c) })[q.p](); }
    else ({ undo: () => history(S.past, S.next), redo: () => history(S.next, S.past), day: () => { S.day = !S.day; store.set('day', S.day); refresh(); }, share: shareDialog, save: saveDialog, cartTop: cartDialog, cartBig: cartDialog, prev: () => go(-1), next: () => go(1), modName: () => connect(best()), pill: () => setFormat(S.w === 80 ? 40 : 80), fmt: () => setFormat(S.w === 80 ? 40 : 80),
      ext: () => { release(); if (!S.d.ext && D.height(S.d) >= D.MAX_ROWS) return toast('Höher geht es nicht'); remember(); S.d.ext = !S.d.ext; audio.whoosh(S.d.ext); apply(2); refresh(); }, bullet: () => { S.bullet = !S.bullet; audio.tick(); refresh(); } })[b.id]?.();
  });
  const sb = $('#sockets'); const of = e => { const b = e.target.closest?.('button'); return b && S.pts[+b.dataset.k]; };
  sb.addEventListener('click', e => { const p = of(e); if (p) { e.stopPropagation(); connect(p); } }); sb.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') setHot(of(e) || null); }); sb.addEventListener('pointerout', () => setHot(null)); sb.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) setHot(of(e)); }); sb.addEventListener('focusout', () => setHot(null));
  addEventListener('keydown', e => {
    if ($('#dlg').open || e.target.matches('input')) return; const k = e.key.toLowerCase(), z = e.ctrlKey || e.metaKey;
    if (z && k === 'z') { e.preventDefault(); e.shiftKey ? history(S.next, S.past) : history(S.past, S.next); } else if (z && k === 'y') { e.preventDefault(); history(S.next, S.past); } else if (z || e.altKey) return;
    else if (k === 'arrowleft') go(-1); else if (k === 'arrowright') go(1); else if (k === 'escape') select(null); else if ((k === 'delete' || k === 'backspace') && S.sel) remove(S.sel.r, S.sel.c); else if (k === 'enter' && e.target === $('#gl')) connect(best()); else if (k === 'm') { audio.sound.on = !audio.sound.on; toast(audio.sound.on ? 'Ton an' : 'Ton aus'); }
  });
  pointer();
}
const swatch = (c, i) => `<button class="sw" data-c="${i}" style="background:${c.hex};--c:${c.hex}" aria-label="${c.name}" title="${c.name}"></button>`;
const best = () => sockets().find(p => p.kind === 'right') || sockets()[0];
function setHot(p) { hot = p; if (p) { const b = socketBox(p); stage.ghost.position.set(b.x, b.y + b.e / 2 - (p.kind === 'top' ? b.e / 2 : 0), .005); stage.ghost.scale.set(b.w, .40, .39); } stage.ghost.visible = !!p; }
const press = (els, f) => els.forEach(e => e.setAttribute('aria-pressed', f(e)));
function refresh() {
  const { w, h } = D.size(S.d), n = D.count(S.d), t = D.TYPES[type()], i = car.index(), len = car.list().length, two = v => String(v).padStart(2, '0'); price = D.bom(S.d).totalPrice;
  const all = n + S.parked.reduce((q, c) => q + D.count(D.decode(c)), 0), add = Math.min(S.adding, n);
  document.body.classList.toggle('day', S.day); document.body.classList.toggle('room', S.room); document.body.classList.toggle('busy', S.adding > 0); $('#day').lastChild.textContent = S.day ? 'Night' : 'Day'; press([$('#day')], () => S.day); $('meta[name=theme-color]').content = S.day ? '#e4e3dd' : '#0a0b0f';
  $('#infoText').textContent = `${D.kind(S.d)} · ${w} × ${h}`; $('#colName').textContent = D.COLORS[S.color].name === 'Schwarzgrau' ? 'Grau' : D.COLORS[S.color].name;
  press($$('#mats [data-m]'), e => +e.dataset.m === S.mat); press($$('#colors .sw'), e => +e.dataset.c === S.color); press($$('#format [data-w]'), e => +e.dataset.w === S.w); press($$('[data-view]'), e => S[e.dataset.view]); press([$('#ext')], () => S.d.ext); press([$('#bullet')], () => S.bullet);
  const anyView = S.dims || S.explode || S.room; $$('[data-mode]').forEach(e => e.classList.toggle('on', desk.matches ? e.dataset.mode === S.mode : !anyView));
  $('#undo').disabled = !S.past.length; $('#redo').disabled = !S.next.length;
  $$('.cartN').forEach(e => { e.textContent = `Warenkorb · ${all - add}`; }); $('#cartSub').textContent = add ? `+${add} wird verbunden` : S.parked.length ? `${S.parked.length + 1} Möbel` : 'Alles verbunden';
  $('#elems').textContent = `${n} ${n === 1 ? 'Modul' : 'Module'}`; $('#status').textContent = add ? `Connect · ${t.name}` : `Connect · ${n} ${n === 1 ? D.TYPES[S.d.cols[0].cells[0].t].name : D.names(S.d)}`;
  $('#modName b').textContent = t.name; $('#modName small').textContent = `${S.w}ER${desk.matches ? '-FORMAT' : ''} · ${two(i + 1)} / ${two(len)}`; $('#modName').ariaLabel = `${t.name} hinzufügen`;
  $('#fmt span').textContent = S.w === 80 ? '40er' : '80er'; $('#fmt').ariaLabel = `Zu den ${S.w === 80 ? 40 : 80}er-Modulen`; $('#fmt').classList.toggle('up', S.w === 40); $$('#pill i').forEach((e, k) => e.classList.toggle('on', (k === 0) === (S.w === 80)));
  const step = S.bought ? 3 : S.past.length && S.picked ? 2 : 1; $$('#steps li').forEach((e, k) => { e.className = k < step ? 'done' : k === step ? 'now' : ''; });
  S.pts = sockets(); $('#sockets').innerHTML = S.pts.map((p, k) => `<button data-k="${k}" aria-label="${t.name} ${p.kind === 'top' ? `oben auf Spalte ${p.c + 1}` : p.kind === 'left' ? 'links' : 'rechts'} verbinden"></button>`).join(''); S.els = [...$('#sockets').children];
}
function popover() {
  const p = $('#pop'), s = S.sel; p.hidden = !s; stage.select.visible = !!s; if (!s) return; const m = S.d.cols[s.c].cells[s.r], w = wOf(s.c);
  stage.select.position.set(colX(s.c) + w / 2, levelY(s.r) + .2, .003); stage.select.scale.set(w + .012, .412, .40);
  const row = S.mode === 'color' && desk.matches ? D.COLORS.map(swatch).join('') : S.mode === 'mat' ? D.MATERIALS.map((q, i) => `<button class="tb" data-m="${i}" aria-pressed="${m.m === i}"><i class="chipm m${i}"></i>${q.name}</button>`).join('') : '';
  p.innerHTML = `<div class="row">${D.hasFront(m.t) ? `<button class="tb" data-p="open" data-i="open">${S.open.has(`${s.r} ${s.c}`) ? 'Schließen' : 'Öffnen'}</button>` : ''}<button class="tb" data-p="swap" data-i="swap">Tauschen</button><button class="tb" data-p="del" data-i="trash">Entfernen</button></div>${row ? `<div class="row">${row}</div>` : ''}`; icons(p);
}

// ---------- Fenster ----------
function snap() { const c = document.createElement('canvas'), k = rect.w / rect.h > 1.44 ? rect.w : rect.h * 1.44; c.width = 276; c.height = 192; draw(0); const s = stage.size.dpr; c.getContext('2d').drawImage($('#gl'), (rect.x + rect.w / 2 - k * .55) * s, (rect.y + rect.h / 2 - k * .55 / 1.44) * s, k * 1.1 * s, k * 1.1 / 1.44 * s, 0, 0, 276, 192); return c.toDataURL('image/jpeg', .8); }
const title = d => { const q = D.size(d); return `${D.kind(d)} ${q.w} × ${q.h}`; };
function cartDialog() {
  S.bought = true; refresh(); const b = D.bom(S.d), img = snap(), line = (d, i, im) => `<div class="line">${im ? `<img src="${im}" alt="">` : ''}<div><b>${title(d)}</b><small>${D.count(d)} Module</small></div><span class="n">${euro(D.bom(d).totalPrice)}</span>${i >= 0 ? `<button class="rd" data-a="del" data-v="${i}" aria-label="Entfernen">${icon('trash')}</button>` : ''}</div>`;
  const ds = S.parked.map(D.decode), sum = ds.reduce((n, d) => n + D.bom(d).totalPrice, b.totalPrice);
  dialog(`<h2>Warenkorb</h2>${line(S.d, -1, img)}${ds.map((d, i) => line(d, i)).join('')}
    <details><summary>Stückliste</summary><table>${b.items.map(i => `<tr><td>${i.quantity}</td><td>${esc(i.name)}</td><td>${euro(i.total)}</td></tr>`).join('')}</table></details>
    <div class="sum"><span>Gesamt</span><b>${euro(sum)}</b></div><small class="lab" style="letter-spacing:0;text-transform:none;font-size:12px">inkl. 19 % MwSt.</small>
    <button class="btn w" data-a="more" data-i="plus">Weiteres Möbel bauen</button><button class="cta w" data-a="pay">Zur Kasse</button><p id="pay" hidden role="status">Vorschau: Die Kasse ist noch nicht mit dem Shop verbunden. Es wurde nichts bestellt.</p>`,
  { del: i => { S.parked.splice(+i, 1); store.set('cart', S.parked); cartDialog(); }, more: () => { S.parked.push(D.encode(S.d)); closeDialog(); S.past = []; load({ cols: [{ w: 80, cells: [{ t: 4, c: S.color, m: 0 }] }], ext: false }); S.past = []; S.next = []; S.bought = false; refresh(); }, pay: () => { $('#pay').hidden = false; $('#pay').scrollIntoView({ block: 'nearest' }); } });
}
function saveDialog() {
  const code = D.encode(S.d), list = (store.get('designs') || []).filter(q => q && D.decode(q.code) && q.code !== code); list.unshift({ code, img: snap() }); const ok = store.set('designs', list.slice(0, 12)); const show = () => {
    const l = store.get('designs') || []; dialog(`<h2>${ok ? 'Gespeichert' : 'Nur bis zum Schließen gemerkt'}</h2>${l.map((q, i) => `<div class="line"><img src="${/^data:image\/jpeg;base64,[\w+/=]+$/.test(q.img) ? q.img : ''}" alt=""><div><b>${title(D.decode(q.code))}</b><small>${euro(D.bom(D.decode(q.code)).totalPrice)}</small></div>${q.code === D.encode(S.d) ? '' : `<button class="btn" data-a="load" data-v="${i}">Laden</button>`}<button class="rd" data-a="del" data-v="${i}" aria-label="Löschen">${icon('trash')}</button></div>`).join('') || '<p>Noch keine Entwürfe.</p>'}<p>Deine Entwürfe bleiben auf diesem Gerät.</p>`,
    { load: i => { closeDialog(); load(D.decode(l[i].code)); }, del: i => { l.splice(+i, 1); store.set('designs', l); show(); } }); }; show();
}
function shareDialog() {
  const code = D.encode(S.d), web = /^https?:/.test(location.protocol) && !/claude/.test(location.hostname + document.referrer) && self === top, link = location.href.split('#')[0] + '#m-' + code;
  dialog(`<h2>Entwurf teilen</h2><div class="line"><img src="${snap()}" alt=""><div><b>${title(S.d)}</b><small>${euro(price)}</small></div></div><div class="field"><input readonly value="${web ? esc(link) : code}" aria-label="${web ? 'Link' : 'Code'}"><button class="btn" data-a="copy" data-i="copy">Kopieren</button></div>
    <p>${web ? 'Wer den Link öffnet, sieht genau dieses Möbel.' : 'Mit diesem Code öffnet jeder im Konfigurator genau dieses Möbel.'}</p><div class="field"><input id="code" placeholder="Code einfügen" aria-label="Code einfügen" autocomplete="off" spellcheck="false"><button class="btn" data-a="load">Öffnen</button></div>`,
  { copy: () => copy(web ? link : code, web ? 'Link kopiert' : 'Code kopiert'), load: () => { const d = D.decode($('#code').value); if (!d) return toast('Dieser Code passt nicht'); closeDialog(); load(d); } });
}

// ---------- Zeigen, ziehen, wischen ----------
function pointer() {
  const el = $('#gl'), P = new Map(); let mode = null, sx, sy, lx, ly, moved, start, pinch, v = 0;
  const inCar = (x, y) => y > L.top && y < L.bottom && x > L.left && x < L.right;
  el.addEventListener('pointerdown', e => { audio.unlock(); el.setPointerCapture(e.pointerId); P.set(e.pointerId, e); if (P.size === 2) { const [a, b] = [...P.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); mode = 'pinch'; return; } sx = lx = e.clientX; sy = ly = e.clientY; moved = false; start = car.target; v = 0; mode = inCar(sx, sy) ? 'car' : 'orbit'; });
  el.addEventListener('pointermove', e => {
    if (!P.has(e.pointerId)) { el.style.cursor = L && inCar(e.clientX, e.clientY) ? 'pointer' : 'grab'; return; } P.set(e.pointerId, e); const x = e.clientX, y = e.clientY;
    if (mode === 'pinch' && P.size > 1) { const [a, b] = [...P.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); stage.view.tzoom = Math.min(2.6, Math.max(.6, stage.view.tzoom * q / pinch)); pinch = q; return; }
    if (!moved && Math.hypot(x - sx, y - sy) > 7) { moved = true; if (mode === 'car' && sy - y > Math.abs(x - sx) * 1.1) { mode = 'lift'; } if (mode === 'orbit') release(); }
    if (!moved) return;
    if (mode === 'orbit') { stage.view.tyaw = Math.max(-2.9, Math.min(2.9, stage.view.tyaw - (x - lx) * .0065)); stage.view.tpitch = Math.max(.02, Math.min(1.15, stage.view.tpitch + (y - ly) * .0045)); el.style.cursor = 'grabbing'; }
    if (mode === 'car') { v = .7 * v + .3 * (x - lx); const i = car.index(); car.target = start - (x - sx) / L.gap; if (car.index() !== i) { audio.tick(); S.picked = true; refresh(); } }
    if (mode === 'lift') { drag = { x, y }; car.lift = Math.max(0, sy - y); let b = null, d = 190; S.pts.forEach(p => { const q = Math.hypot(p.x - x, p.y - y); if (q < d) { d = q; b = p; } }); if (b !== hot) { setHot(b); if (b) audio.tick(); } }
    lx = x; ly = y;
  });
  const up = e => {
    if (!P.delete(e.pointerId)) return; const x = e.clientX, y = e.clientY;
    if (mode === 'car') { if (moved) { car.target = Math.round(car.target - v / L.gap * 2.2); refresh(); } else { const d = x - L.cx, a = Math.abs(d); if (L.two && y > L.y + L.unit * .42) setFormat(S.w === 80 ? 40 : 80); else if (a < L.unit * .55) connect(best()); else go(Math.sign(d) * (a > L.gap + L.step * .5 ? 2 : 1)); } }
    if (mode === 'lift') { const p = hot; drag = null; setHot(null); if (p && e.type === 'pointerup') connect(p); else car.lift = 0; }
    if (mode === 'orbit' && !moved) { const k = engine.x.pick(...stage.ray(x, y)); release(); if (k < 0) select(null); else { const r = k >> 5, c = k & 31, m = S.d.cols[c]?.cells[r]; if (!m || (S.sel && S.sel.r === r && S.sel.c === c)) select(null); else { select({ r, c }); engine.x.pulse_cell(r, c, .6); audio.tick(); } } }
    if (!P.size) mode = null; else { mode = 'none'; } el.style.cursor = 'grab';
  }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  let acc = 0, wt = 0; el.addEventListener('wheel', e => { e.preventDefault(); if (inCar(e.clientX, e.clientY)) { acc += e.deltaY + e.deltaX; if (Math.abs(acc) > 40 && performance.now() - wt > 130) { go(Math.sign(acc)); acc = 0; wt = performance.now(); } } else stage.view.tzoom = Math.min(2.6, Math.max(.6, stage.view.tzoom * Math.exp(-e.deltaY * .0012))); }, { passive: false });
  el.addEventListener('dblclick', e => { if (!inCar(e.clientX, e.clientY)) { stage.view.tzoom = 1; stage.view.tyaw = -.47; stage.view.tpitch = .20; } });
}

// ---------- Bild für Bild ----------
let prev = 0, avg = 16, frames = 0;
function step(real) {
  clock += real; if (S.hold && clock > holdUntil) { release(); }
  const target = S.bullet && S.adding ? .48 : 1; slow = damp(slow, target, 6, real); const dt = real * slow;
  engine.x.set_targets(S.explode ? 1 : 0, S.hold ? 1 : 0); S.flying = engine.x.update(dt, S.sel ? 12 : 9);
  for (let i = 0, n = engine.x.event_count(); i < n; i++) { const [k, x, y, z, f] = engine.events.subarray(i * 5, i * 5 + 5); audio.click(k, f); if (!calm && !S.room) stage.spark(x + (Math.random() - .5) * .3, y, z + (k > 5 ? .02 : 0), k > 5 ? 16 : 3, k > 5 ? .8 : .45); if (k > 5) punch = Math.max(punch, .5); }
  if (!S.flying && !settled) { settled = true; if (S.adding) { S.adding = 0; refresh(); $('#status').textContent = 'Verbunden'; setTimeout(refresh, 1300); } }
  sweep = damp(sweep, S.bullet && S.adding ? sweepT : 0, S.adding ? 1.5 : 2.4, real); punch = damp(punch, 0, 3, real); lift = damp(lift, S.explode ? 1 : 0, 3, real); stage.view.sweep = sweep + (calm ? 0 : Math.sin(clock * .33) * .025); stage.stepSparks(dt);
}
function cam(real) {
  const b = [...S.b], e = lift, w = b[3] - b[0], h = b[4]; const out = (w * .19 + .10) * e; b[0] -= out; b[3] += out; b[4] += (h * .30 + .22) * e; b[5] += .30 * e;
  hov = damp(hov, S.hold ? 1 : 0, 2, real); b[1] -= .10 * hov; b[5] += .30 * hov; b[3] += .06 * hov;
  if (S.room) { b[0] -= .35; b[3] += .35; b[4] += .35; } if (S.dims) { b[3] += .12; b[0] -= .12; b[4] += .10; }
  stage.frame(b, rect, real);
}
function draw(real) { stage.sync(); car.update(real, L, clock); stage.render({ day: S.day, room: S.room, lift, dt: real, time: clock, zoom: punch, car }); }
function overlay() {
  const off = S.explode || S.hold && clock < 2.2, box = $('#sockets'); box.classList.toggle('off', off); box.classList.toggle('busy', S.adding > 0);
  S.pts.forEach((p, i) => { const b = socketBox(p), q = p.kind === 'top' ? stage.project(b.x, b.y - .09 + b.e, 0) : stage.project(b.x + (p.kind === 'left' ? 1 : -1) * (b.w / 2 - .15) + (p.kind === 'right' ? .34 * hov : 0), .13, .06); q.x = Math.max(24, Math.min(innerWidth - 24, q.x)); p.x = q.x; p.y = q.y; const el = S.els[i]; el.style.transform = `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; el.classList.toggle('hot', p === hot); });
  if (S.sel) { const p = $('#pop'), s = S.sel, q = stage.project(colX(s.c) + wOf(s.c) / 2, levelY(s.r) + .40, .19), w = p.offsetWidth, h = p.offsetHeight; p.style.transform = `translate(${Math.max(10, Math.min(innerWidth - w - 10, q.x - w / 2)) | 0}px,${Math.max(desk.matches ? 104 : 140, q.y - h - 12) | 0}px)`; }
  const D3 = $('#dims'); if (!S.dims) { if (D3.firstChild) D3.innerHTML = ''; return; }
  const { w, h } = D.size(S.d), [x0, , , x1, y1] = S.b, right = stage.view.yaw < 0, X = right ? x1 : x0, sg = right ? 1 : -1, yT = y1 - .012; let o = '';
  const line = (a, b, t, off) => { const p = stage.project(...a), q = stage.project(...b), dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l * 7, ny = dx / l * 7, mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, tw = t.length * 8 + 14; if (l < 24) return;
    o += `<path d="M${p.x} ${p.y}L${q.x} ${q.y}" stroke="var(--fg)" stroke-width="1.5"/><path d="M${p.x - nx} ${p.y - ny}l${nx * 2} ${ny * 2}M${q.x - nx} ${q.y - ny}l${nx * 2} ${ny * 2}" stroke="var(--y)" stroke-width="3" stroke-linecap="round"/><rect class="tagb" x="${mx - tw / 2}" y="${my - 13}" width="${tw}" height="26" rx="9"/><text class="tag" x="${mx}" y="${my}">${t}</text>`; };
  line([x0, .0, .30], [x1, .0, .30], `${w} cm`); line([X + sg * .09, .02, .19], [X + sg * .09, yT, .19], `${h} cm`); const Z = right ? x0 : x1; line([Z, yT + .07, -.185], [Z, yT + .07, .185], '40 cm'); D3.innerHTML = o;
}
function loop(t) {
  requestAnimationFrame(loop); const raw = prev ? t - prev : 16; if (document.hidden) { prev = t; return; }
  if ($('#dlg').open && raw < 45) return; prev = t; const real = Math.min(.05, raw / 1000);
  step(real); cam(real); draw(real); overlay();
  if (Math.abs(shown - price) > .004) { shown = Math.abs(price - shown) < .6 ? price : damp(shown || price * .6, price, 9, real); $('#priceV').textContent = euro(shown); }
  // Schärfe an das Gerät anpassen
  if (raw < 200 && !$('#dlg').open) { avg = avg * .95 + raw * .05; if (++frames > 70) { if (avg > 24 && ratio > .8) { ratio = Math.max(.8, ratio * .84); measure(); } frames = 0; } }
}
window.simpli = { S, get stage() { return stage; }, get car() { return car; }, connect, best, load, D, engine: () => engine, step(sec, n = 60) { for (let t = 0; t < sec; t += 1 / n) { step(1 / n); cam(1 / n); } } };
boot().catch(e => { console.error(e); $('#load').innerHTML = '<b>SIMPLI</b><span>3D startet in diesem Browser nicht. Bitte einmal neu laden.</span>'; });
