// Handy neigen bewegt die Kamera. Gerechnet wird mit der Schwerkraft im Gerät, damit nichts springt,
// wenn das Handy fast senkrecht steht. Die Ruhelage lernt sich nach wenigen Sekunden selbst ein.
import { damp } from './scene.js';
const RAD = Math.PI / 180, clamp = (v, m) => Math.max(-m, Math.min(m, v));
export function createTilt() {
  const t = { on: false, x: 0, y: 0 }; let X = 0, Y = 0, X0 = null, Y0 = 0, last = 0;
  const hear = e => {
    if (e.beta === null || e.gamma === null) return; const b = e.beta * RAD, g = e.gamma * RAD, a = (screen.orientation?.angle ?? window.orientation ?? 0) * RAD;
    const gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b), gz = Math.cos(b) * Math.cos(g); // Schwerkraft in Geräteachsen
    X = gx * Math.cos(a) - gy * Math.sin(a); const up = gx * Math.sin(a) + gy * Math.cos(a); Y = Math.atan2(up, Math.hypot(gz, X)) * (gz < 0 ? 1 : 1);
    if (X0 === null) { X0 = X; Y0 = Y; } last = performance.now(); t.on = true;
  };
  /** iOS fragt um Erlaubnis, Android liefert sofort */
  t.asks = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
  t.start = async () => { if (typeof DeviceOrientationEvent === 'undefined') return false; if (t.asks) { try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') return false; } catch { return false; } } addEventListener('deviceorientation', hear); return true; };
  /** Ohne Nachfrage starten, wo der Browser die Sensoren schon freigibt */
  t.auto = async () => { if (!t.asks) return t.start(); try { if ((await navigator.permissions.query({ name: 'gyroscope' })).state !== 'granted') return false; } catch { return false; } addEventListener('deviceorientation', hear); return true; };
  t.stop = () => { removeEventListener('deviceorientation', hear); t.on = false; X0 = null; };
  t.step = dt => {
    const live = t.on && performance.now() - last < 1500; if (live) { X0 = damp(X0, X, .35, dt); Y0 = damp(Y0, Y, .35, dt); }
    t.x = damp(t.x, live ? clamp((X - X0) * .85, .42) : 0, 9, dt); t.y = damp(t.y, live ? clamp((Y - Y0) * .45, .17) : 0, 9, dt);
  };
  return t;
}
