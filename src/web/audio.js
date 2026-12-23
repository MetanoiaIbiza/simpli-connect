// Klang und Haptik, komplett synthetisch, keine Audiodateien
let ctx, out, noise; export const sound = { on: true };
export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  ctx = new A(); const comp = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = .5; out.connect(comp).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
const ready = () => ctx && sound.on && ctx.state === 'running';
function burst(t, f, q, dur, vol, type = 'bandpass', f2) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur);
}
function tone(t, f, dur, vol) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur);
}
let last = 0, turned = 0;
/** Schraube dreht sich ein: kurzes Schnurren, am Ende sitzt sie */
function screw() { const t = ctx.currentTime; if (t - turned < .09) return; turned = t; for (let i = 0; i < 6; i++) burst(t + i * .052, 3400 + i * 160, 3, .012, .10); burst(t + .36, 1500, 1.6, .03, .22); tone(t + .36, 420, .06, .07); }
export function click(order, force) { // Metall rastet ein: dünne Rohre hell, Fronten satt
  if (!ready()) return; if (order === 7) return screw(); const t = ctx.currentTime; if (t - last < .022) return; last = t;
  const f = [2900, 2100, 900, 760, 820, 1300, 620][order] * (.94 + Math.random() * .12);
  burst(t, f * 2.4, 1.2, .018, .55 * force); tone(t, f, order < 2 ? .16 : .07, .10 * force); tone(t, f * 2.76, .06, .05 * force);
  if (order > 5) { tone(t, 118, .09, .34 * force); navigator.vibrate?.(9); } else if (order > 1) tone(t, 190, .05, .12 * force);
}
/** Magnet greift: kurzer satter Doppelklick */
export function snap() { if (!ready()) return; const t = ctx.currentTime; tone(t, 150, .10, .30); burst(t, 1900, 1.4, .02, .34); burst(t + .035, 3300, 1.8, .014, .22); }
export function whoosh(up = true, vol = .12) { if (ready()) burst(ctx.currentTime, up ? 300 : 1500, .7, .5, vol, 'bandpass', up ? 1700 : 260); }
export function tick() { if (ready()) { burst(ctx.currentTime, 4200, 2, .012, .16); navigator.vibrate?.(4); } }
