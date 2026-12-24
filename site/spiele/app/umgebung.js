// Spielen im eigenen Zimmer oder draußen: Das Kamerabild ist der Hintergrund, das Feld liegt darin auf dem Boden.
// Das Bild bleibt auf dem Gerät. Es geht nur in den Grafikchip und wird weder gespeichert noch verschickt.
import * as T from '../lib/three.js';
import { Z } from './bahn.js';

const klemm = (x, a, b) => x < a ? a : x > b ? b : x, LANG = 64 * Math.PI / 180, AUGE = 1.5, FLACH = 0.42;   // Öffnung an der langen Bildseite, Höhe des Handys in der Hand, flachster Blick
const E = new T.Euler(), HINTEN = new T.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), DREH = new T.Quaternion(), Q = new T.Quaternion(), V = new T.Vector3(), VORN = new T.Vector3(0, 0, -1), HOCH = new T.Vector3(0, 1, 0), TIEFE = new T.Vector3(0, 0, 1);

/** Lage des Handys als Drehung der Kamera, y zeigt nach oben. Winkel in Grad, wie der Browser sie meldet. */
export function lageZuDrehung(alpha, beta, gamma, schirm = 0, q = new T.Quaternion()) { const r = Math.PI / 180; return q.setFromEuler(E.set(beta * r, alpha * r, -gamma * r, 'YXZ')).multiply(HINTEN).multiply(DREH.setFromAxisAngle(TIEFE, -schirm * r)); }
/** Wie viel vom Video zu sehen ist, wenn es das Bild ganz füllt, und die passende Öffnung der Spielkamera in Grad */
export function ausschnitt(vw, vh, w, h) { const k = Math.max(w / vw, h / vh), f = Math.max(vw, vh) / 2 / Math.tan(LANG / 2); return { x: w / k / vw, y: h / k / vh, fov: 2 * Math.atan(h / k / 2 / f) * 180 / Math.PI }; }
/** Wohin zeigt der Arm? Maße aus bewegung.js: rechts und nach unten positiv, in Rumpflängen ab der Schultermitte. */
export function armRichtung(haende) {
  let best = null, w = 0; for (const [x, tief] of haende) { const hoch = -tief, seit = Math.abs(x); if (hoch > 0.62 && seit < 0.95 && hoch > w) { w = hoch; best = 'hoch'; } if (seit > 0.9 && Math.abs(hoch) < 0.62 && seit > w) { w = seit; best = x > 0 ? 'rechts' : 'links'; } } return best;
}

export class Umgebung {
  constructor(buehne) { Object.assign(this, { b: buehne, fuehrt: true, fest: false, gross: 1, echt: false, neig: 0.95, q: new T.Quaternion(), gier: 0, ort: new T.Vector3(0, 4, 4), hell: 1, ton: new T.Color(1, 1, 1), uhr: 0 }); }
  static moeglich() { return !!navigator.mediaDevices?.getUserMedia; }
  // iPhones fragen für den Lagesensor extra nach, und nur direkt nach einem Tipp
  static async lageFragen() { const D = window.DeviceOrientationEvent; if (typeof D?.requestPermission !== 'function') return !!D; try { return await D.requestPermission() === 'granted'; } catch { return false; } }

  async an(weg) {
    this.strom = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
    const spur = this.strom.getVideoTracks()[0], art = spur.getSettings().facingMode, v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = this.strom; spur.addEventListener('ended', () => { if (this.strom) weg?.(); }); await v.play().catch(() => {}); if (!v.videoWidth) await new Promise(f => { v.addEventListener('loadeddata', f, { once: true }); setTimeout(f, 3000); });
    this.zeige(v, art ? art === 'user' : !matchMedia('(pointer:coarse)').matches);
    this.hoer = e => { if (e.alpha === null || e.beta === null || e.gamma === null) return; lageZuDrehung(e.alpha, e.beta, e.gamma, screen.orientation?.angle ?? window.orientation ?? 0, Q); if (this.lage) this.zielQ.copy(Q); else { this.lage = true; this.zielQ = Q.clone(); this.q.copy(Q); } }; addEventListener('deviceorientation', this.hoer);
    try { this.wach = await navigator.wakeLock?.request('screen'); } catch { /* nicht überall erlaubt */ } return this;
  }
  /** Vor der Körperkamera: Das Bild ist gespiegelt und steht still, das Feld schwebt davor */
  mitKoerper(video) { this.fuehrt = false; this.zeige(video, true); return this; }
  zeige(video, spiegel) { this.video = video; const t = this.tex = new T.VideoTexture(video); t.colorSpace = T.NoColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; this.b.hinten = { tex: t, x: spiegel ? -1 : 1, y: 1 }; this.spiegel = spiegel; }
  aus() { this.strom?.getTracks().forEach(t => t.stop()); this.strom = null; if (this.hoer) removeEventListener('deviceorientation', this.hoer); this.tex?.dispose(); if (this.b.hinten?.tex === this.tex) this.b.hinten = null; this.wach?.release?.().catch?.(() => {}); this.umg?.dispose(); this.umg = null; if (this.fuehrt && this.video) this.video.srcObject = null; }

  // ---------- Kamera ----------
  sicht(w, h) { const v = this.video, a = ausschnitt(v.videoWidth || 640, v.videoHeight || 480, w, h), hi = this.b.hinten; if (hi) { hi.x = (this.spiegel ? -1 : 1) * a.x; hi.y = a.y; } return a.fov; }
  // Abstand und Blickpunkt, bei denen das Feld ganz im Bild liegt
  passe(s, neig, fov) {
    const p = s.rand4(), c = s.probe; c.fov = fov; c.aspect = s.seiten; c.updateProjectionMatrix(); c.up.copy(HOCH); const ho = s.ho, oben = 1 - 2 * Math.min(96, ho * 0.14) / ho, unten = -1 + 2 * Math.min(150, ho * 0.22) / ho; let a = 1, b = 40, zt = 0;
    const mass = (D, z) => { c.position.set(0, Math.sin(neig) * D, z + Math.cos(neig) * D); c.lookAt(0, 0, z); c.updateMatrixWorld(); let x = 0, y0 = 9, y1 = -9; for (const q of p) { V.copy(q).project(c); if (V.z > 1) return null; x = Math.max(x, Math.abs(V.x)); y0 = Math.min(y0, V.y); y1 = Math.max(y1, V.y); } return { x, y0, y1 }; }, mitte = D => { let u = -4, o = 4; for (let i = 0; i < 12; i++) { const z = (u + o) / 2, m = mass(D, z); if (!m || (m.y0 + m.y1) < oben + unten) u = z; else o = z; } return (u + o) / 2; };
    for (let i = 0; i < 14; i++) { const D = (a + b) / 2, z = mitte(D), m = mass(D, z); if (m && m.x <= 0.95 && m.y1 <= oben && m.y0 >= unten) { b = D; zt = z; } else a = D; } return { D: b, z: zt };
  }
  kamera(c, s, dt) {
    const fov = this.sicht(s.br, s.ho); if (this.lage) this.q.slerp(this.zielQ, 1 - Math.exp(-dt * 22));
    if (this.lage) V.copy(VORN).applyQuaternion(this.q); const blick = this.lage ? Math.asin(klemm(-V.y, -1, 1)) : this.neig; this.zuFlach = this.lage && !this.fest && blick < (this.echt ? 0.12 : FLACH);
    if (!this.fest) {
      if (this.lage && Math.hypot(V.x, V.z) > 0.12) this.gier = Math.atan2(-V.x, -V.z); const n = klemm(blick, FLACH, 1.5);
      if (this.echt) this.ort.set(0, AUGE * s.masstab, s.nz * Z / 2 + 0.6 * s.masstab); else { const p = this.passe(s, n, fov), D = p.D / this.gross; this.ort.set(0, Math.sin(n) * D, p.z / this.gross + Math.cos(n) * D); this.zt = p.z / this.gross; }
    }
    c.position.copy(this.ort); if (this.lage) c.quaternion.setFromAxisAngle(HOCH, -this.gier).multiply(this.q); else { c.up.copy(HOCH); if (this.echt) c.lookAt(0, 0, this.ort.z - this.ort.y / Math.tan(klemm(this.neig - 0.5, 0.2, 1))); else c.lookAt(0, 0, this.zt || 0); }
    c.fov = fov; c.aspect = s.seiten; c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  ziehe(dy) { if (!this.lage && !this.fest) this.neig = klemm(this.neig + dy * 0.0035, 0.5, 1.45); }

  // ---------- Licht aus dem Kamerabild ----------
  licht(dt) {
    if ((this.uhr -= dt) > 0 || !(this.video?.readyState > 1)) return; this.uhr = 0.5; const x = (this.mess ||= Object.assign(document.createElement('canvas'), { width: 16, height: 12 }).getContext('2d', { willReadFrequently: true })); let r = 0, g = 0, b = 0;
    try { x.drawImage(this.video, 0, 0, 16, 12); const d = x.getImageData(0, 0, 16, 12).data; for (let i = 0; i < d.length; i += 4) { r += (d[i] / 255) ** 2.2; g += (d[i + 1] / 255) ** 2.2; b += (d[i + 2] / 255) ** 2.2; } } catch { return; } const n = 192, l = (r * 0.25 + g * 0.65 + b * 0.1) / n, m = Math.max(r, g, b, 1e-4); this.hellZ = klemm(0.42 + Math.sqrt(l) * 1.35, 0.45, 1.35); this.tonZ = [0.5 + 0.5 * r / m, 0.5 + 0.5 * g / m, 0.5 + 0.5 * b / m];
  }
  /** Der Raum spiegelt sich in Chrom und Lack: einmal beim Hinlegen aus dem Kamerabild gerechnet */
  spiegelung() {
    if (!(this.video?.readyState > 1)) return null; const s = new T.Scene(), bild = document.createElement('canvas'); bild.width = 128; bild.height = 96; bild.getContext('2d').drawImage(this.video, 0, 0, 128, 96); const t = new T.CanvasTexture(bild); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(4, 1.6); t.offset.set(0, 0.2);
    s.add(new T.Mesh(new T.SphereGeometry(10, 32, 16), new T.MeshBasicMaterial({ map: t, side: T.BackSide }))); const lampe = (b, h, x, z, f) => { const m = new T.Mesh(new T.PlaneGeometry(b, h).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: new T.Color(f, f, f * 0.96), side: T.DoubleSide })); m.position.set(x, 6, z); s.add(m); }; lampe(2.4, 8, -2.6, 0, 5); lampe(1.2, 8, 2.8, 0, 3);
    const alt = this.umg; this.umg = this.b.umgebung(s); alt?.dispose(); t.dispose(); return this.umg;
  }
}
