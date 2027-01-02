// Kamera und Körpererkennung. Kein Bild verlässt das Gerät: das Video geht nur an den eigenen Thread nebenan.
import { Bewegung } from './bewegung.js';
import { endung } from './daten.js';
import { speicher } from './sprache.js';

// Laptops haben oft eine zweite Kamera nur für die Gesichtsanmeldung. Die liefert ein graues Bild und taugt hier nicht.
const INFRAROT = /\b(IR|infra ?red|infrarot|infrarrojo|depth|tiefen?)\b/i;

export class Koerper {
  constructor(basis) { this.basis = basis; this.bewegung = new Bewegung(); this.video = document.createElement('video'); this.video.muted = true; this.video.playsInline = true; this.hoerer = new Set(); this.ms = 0; this.lauf = 0; }
  bei(f) { this.hoerer.add(f); return () => this.hoerer.delete(f); }
  static moeglich() { return !!(navigator.mediaDevices?.getUserMedia && window.Worker && window.OffscreenCanvas && window.createImageBitmap); }

  async start() {
    if (this.an) return; const nr = ++this.lauf;
    const strom = await this.kameraOeffnen(speicher.lies('simpli-kamera-id'));
    if (nr !== this.lauf) { strom.getTracks().forEach(t => t.stop()); return; }
    await this.zeigen(strom);
    if (!this.arbeiter) await this.arbeiterStarten();
    if (nr !== this.lauf) return; this.an = true; this.bewegung.neu(); this.schleife(nr);
  }

  async kameraOeffnen(id) {
    const bild = { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } }, holen = v => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...bild, ...v } }), vorn = { facingMode: 'user' };
    let strom; try { strom = await holen(id ? { deviceId: { exact: id } } : vorn); } catch (e) { if (!id || !/Overconstrained|NotFound/.test(e.name)) throw e; strom = await holen(vorn); id = null; }
    this.kameras = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && d.deviceId);
    if (!id && INFRAROT.test(strom.getVideoTracks()[0].label)) { const farbig = this.kameras.find(d => d.label && !INFRAROT.test(d.label)); if (farbig) { strom.getTracks().forEach(t => t.stop()); strom = await holen({ deviceId: { exact: farbig.deviceId } }); } }
    return strom;
  }
  async zeigen(strom) {
    this.strom?.getTracks().forEach(t => t.stop()); this.strom = strom; this.video.srcObject = strom; await this.video.play().catch(() => {});
    const spur = strom.getVideoTracks()[0]; this.kameraId = spur.getSettings().deviceId; spur.addEventListener('ended', () => { if (this.strom === strom) for (const f of this.hoerer) f({ art: 'weg' }); });
  }
  async wechsle(id) { speicher.schreib('simpli-kamera-id', id); await this.zeigen(await this.kameraOeffnen(id)); this.bewegung.neu(); this.gW = null; }

  arbeiterStarten() {
    return new Promise((ok, nein) => {
      const w = new Worker(new URL('koerper-arbeiter.js', this.basis + 'app/'), { type: 'module' }), zu = setTimeout(() => nein(new Error('Zeit abgelaufen')), 60000);
      w.onerror = e => { clearTimeout(zu); nein(new Error(e.message || 'Arbeiter')); };
      w.onmessage = ({ data }) => {
        if (data.art === 'bereit') { clearTimeout(zu); this.arbeiter = w; this.weg = data.weg; this.frei = true; w.onmessage = e => this.antwort(e.data); ok(); }
        if (data.art === 'fehler') { clearTimeout(zu); w.terminate(); nein(new Error(data.text)); }
      };
      const wege = new URLSearchParams(location.search).get('weg')?.split(',') || ['GPU', 'CPU'];
      w.postMessage({ art: 'start', wasm: new URL('lib', this.basis).href, modell: new URL(`daten/koerper.${endung('task')}`, this.basis).href, wege });
    });
  }

  schleife(nr) {
    const v = this.video, weiter = async (jetzt, meta) => {
      if (nr !== this.lauf || !this.an) return;
      v.requestVideoFrameCallback ? v.requestVideoFrameCallback(weiter) : requestAnimationFrame(weiter);
      if (!this.frei || v.readyState < 2 || document.hidden) return;
      this.frei = false; const t = Math.min(performance.now(), meta?.captureTime ?? performance.now() - 20); if (t <= (this.letztes || 0)) { this.frei = true; return; } this.letztes = t;
      try { const bild = await createImageBitmap(v); this.arbeiter.postMessage({ art: 'bild', bild, t }, [bild]); } catch { this.frei = true; }
    };
    v.requestVideoFrameCallback ? v.requestVideoFrameCallback(weiter) : requestAnimationFrame(weiter);
  }

  antwort(d) {
    this.frei = true; if (d.art !== 'pose' || !this.an) return; this.ms = this.ms ? this.ms * 0.9 + d.dauer * 0.1 : d.dauer; this.punkte = d.punkte; this.weltP = d.welt ? this.glatt(d.welt, d.t) : null;
    const seiten = this.video.videoWidth / this.video.videoHeight || 4 / 3, z = this.bewegung.schritt(d.punkte, d.welt, seiten, d.t);
    for (const f of this.hoerer) f({ art: 'pose', t: d.t, punkte: d.punkte, welt: this.weltP, zustand: z, seiten });
  }
  glatt(w, t) { const a = this.gW, dt = Math.min(0.2, (t - (this.gT || t)) / 1000), n = w.map((p, i) => { if (!a) return p; const q = a[i], v = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / Math.max(dt, 0.01), k = 1 - Math.exp(-dt * (9 + v * 26)); return [q[0] + (p[0] - q[0]) * k, q[1] + (p[1] - q[1]) * k, q[2] + (p[2] - q[2]) * k * 0.85]; }); this.gW = n; this.gT = t; return n; }

  halt() { this.lauf++; this.an = false; this.strom?.getTracks().forEach(t => t.stop()); this.strom = null; this.video.srcObject = null; this.gW = null; }
}

const LINIEN = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
export function zeichneKoerper(c, video, punkte, { bild = true, farbe = '#f2c200', dick = 1 } = {}) {
  const x = c.getContext('2d'), w = c.width, h = c.height, sv = video.videoWidth / video.videoHeight || 4 / 3, sc = w / h; let sx = 0, sy = 0, sw = 1, sh = 1; if (sv > sc) { sw = sc / sv; sx = (1 - sw) / 2; } else { sh = sv / sc; sy = (1 - sh) / 2; }
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0c1017'; x.fillRect(0, 0, w, h); x.setTransform(-1, 0, 0, 1, w, 0);
  if (bild && video.readyState > 1) { x.globalAlpha = 0.86; x.drawImage(video, sx * video.videoWidth, sy * video.videoHeight, sw * video.videoWidth, sh * video.videoHeight, 0, 0, w, h); x.globalAlpha = 1; }
  if (!punkte) return; const P = i => [(punkte[i][0] - sx) / sw * w, (punkte[i][1] - sy) / sh * h], b = Math.max(2, h * 0.022 * dick);
  x.lineCap = 'round'; for (const [breite, f] of [[b * 1.9, 'rgba(8,10,14,.55)'], [b, '#f4f6f8']]) { x.lineWidth = breite; x.strokeStyle = f; for (const [a, e] of LINIEN) { if (Math.min(punkte[a][3], punkte[e][3]) < 0.4) continue; x.beginPath(); x.moveTo(...P(a)); x.lineTo(...P(e)); x.stroke(); } }
  x.fillStyle = farbe; for (const i of [11, 12, 13, 14, 23, 24, 25, 26]) if (punkte[i][3] > 0.4) { x.beginPath(); x.arc(...P(i), b * 0.95, 0, 7); x.fill(); }
  x.fillStyle = '#e02a20'; for (const i of [15, 16]) if (punkte[i][3] > 0.3) { x.beginPath(); x.arc(...P(i), b * 1.9, 0, 7); x.fill(); }
}
