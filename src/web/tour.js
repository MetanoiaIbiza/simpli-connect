// Anleitung auf der Bühne: Ein Lichtfleck zeigt, worum es geht, daneben steht ein kurzer Satz.
// Die Seite bleibt dabei bedienbar. Wer den Handgriff selbst macht, kommt von allein weiter.
import { T } from './i18n.js';

/** Schritte: { name, text, at, enter, done, next, leave, rest }. name und text: Überschrift und Satz, text darf eine Funktion sein.
 *  at(): Stelle auf dem Bildschirm [x0, y0, x1, y1, rund] oder null. done(): der Handgriff ist getan, nach rest Sekunden geht es weiter.
 *  next(): was „Weiter“ vorher noch erledigt. safe(): Abstand zu den Rändern oben und unten. end(): die Anleitung ist zu */
export function createTour({ calm, safe, end }) {
  const box = document.createElement('section'); box.id = 'tour'; box.hidden = true; box.setAttribute('role', 'dialog'); box.ariaLabel = T('Anleitung');
  box.innerHTML = `<i></i><div class="card"><div role="status"><b></b><p></p></div><div class="row"><span></span><button class="btn" data-t="end">${T('Beenden')}</button><button class="cta" data-t="next"></button></div></div>`; document.body.append(box);
  const [hole, card] = box.children, $ = s => box.querySelector(s), name = $('b'), text = $('p'), count = $('.row span'), go = $('.cta');
  let steps = [], i = -1, now = null, pos = null, side = '', held = 0;
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  function show(n) {
    steps[i]?.leave?.(); if (n >= steps.length) { i = -1; return stop(); } i = n; held = 0; side = ''; const s = steps[i]; s.enter?.();
    put(name, s.name); put(count, T`${i + 1} von ${steps.length}`); put(go, i === steps.length - 1 ? T('Fertig') : T('Weiter')); say();
  }
  const say = () => { const s = steps[i]; put(text, typeof s.text === 'function' ? s.text() : s.text); };
  function stop() { if (box.hidden) return; steps[i]?.leave?.(); i = -1; box.hidden = true; end(); }
  /** Die Karte steht neben dem Fleck, wo Platz ist, am liebsten darunter. Sie wechselt die Seite nur, wenn es eng wird. */
  function place([x0, y0, x1, y1]) {
    const W = innerWidth, H = innerHeight, [top, bottom] = safe(), w = card.offsetWidth, h = card.offsetHeight, g = 14, e = 10, free = { below: H - bottom - e - h - y1 - g, above: y0 - g - h - top - e, right: W - e - w - x1 - g, left: x0 - g - w - e };
    if (!side || side !== 'in' && free[side] < -4) side = ['below', 'above', 'right', 'left'].find(k => free[k] >= 0) || 'in';
    const mid = (a, b, l, lo, hi) => Math.max(lo, Math.min(hi - l, (a + b - l) / 2)), x = side === 'right' ? x1 + g : side === 'left' ? x0 - g - w : mid(x0, x1, w, e, W - e);
    return [x, side === 'below' ? y1 + g : side === 'above' ? y0 - g - h : side === 'in' ? ((y0 + y1) / 2 > H / 2 ? top + e : H - bottom - e - h) : mid(y0, y1, h, top + e, H - bottom - e)];
  }
  function frame(dt) {
    if (i < 0) return; const s = steps[i]; if (s.done?.() && (held += dt) > (s.rest ?? .8)) { show(i + 1); if (i < 0) return; } say();
    const W = innerWidth, H = innerHeight, q = steps[i].at(), k = calm ? 1 : 1 - Math.exp(-dt * 9), ease = (a, b) => a ? a.map((v, n) => v + (b[n] - v) * k) : b; let to = [W / 2, H / 2, W / 2, H / 2, 0];
    if (q) { const m = 7; to = [Math.max(4, q[0] - m), Math.max(4, q[1] - m), Math.min(W - 4, q[2] + m), Math.min(H - 4, q[3] + m)]; to.push(q[4] ? (to[2] - to[0]) / 2 : 22); }
    now = ease(now, to); hole.style.cssText = `transform:translate(${now[0].toFixed(1)}px,${now[1].toFixed(1)}px);width:${Math.max(0, now[2] - now[0]).toFixed(1)}px;height:${Math.max(0, now[3] - now[1]).toFixed(1)}px;border-radius:${now[4].toFixed(1)}px`;
    pos = ease(pos, place(to)); card.style.transform = `translate(${pos[0].toFixed(1)}px,${pos[1].toFixed(1)}px)`;
  }
  box.addEventListener('click', e => { const t = e.target.closest('button')?.dataset.t; if (!t) return; e.stopPropagation(); if (t === 'end') return stop(); steps[i].next?.(); show(i + 1); });
  return { get on() { return i >= 0; }, get step() { return i; }, frame, stop, start(l) { steps = l; now = pos = null; box.hidden = false; show(0); go.focus({ preventScroll: true }); } };
}
