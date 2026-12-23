// Körpererkennung in einem eigenen Thread. Die Bilder bleiben im Gerät: hier gehen nur 33 Punkte zurück ans Spiel.
import { FilesetResolver, PoseLandmarker } from '../lib/koerper-kern.js';
import { teile, huelle } from './daten.js';

let erkenner = null;

// Nichts verlässt das Gerät. Die Bibliothek würde von Haus aus jede Minute Nutzungsdaten an Google melden.
// Dieser Thread darf deshalb nur Dateien der eigenen Seite laden, alles andere bleibt hier stehen.
const holen = self.fetch.bind(self);
self.fetch = (ziel, mehr = {}) => {
  const adresse = new URL(ziel instanceof Request ? ziel.url : String(ziel), self.location.href);
  const eigen = adresse.origin === self.location.origin && (mehr.method || 'GET').toUpperCase() === 'GET';
  return eigen ? holen(ziel, mehr) : Promise.resolve(new Response('', { status: 200 }));
};

async function starten({ wasm, modell, wege }) {
  const dateien = await FilesetResolver.forVisionTasks(wasm, true);
  const stuecke = await teile(modell), daten = stuecke.length > 1 ? huelle(stuecke) : stuecke[0].daten;
  let letzter;
  for (const weg of wege) {
    try {
      erkenner = await PoseLandmarker.createFromOptions(dateien, {
        baseOptions: { modelAssetBuffer: daten.slice(), delegate: weg },
        runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
      });
      // Ein leeres Bild vorab: die erste Auswertung dauert sonst mitten im Spiel zu lange.
      const probe = new OffscreenCanvas(256, 192);
      probe.getContext('2d').fillRect(0, 0, 256, 192);
      erkenner.detectForVideo(probe, 1);
      return weg;
    } catch (fehler) { letzter = fehler; erkenner = null; }
  }
  throw letzter;
}

self.onmessage = async ({ data }) => {
  if (data.art === 'start') {
    try { self.postMessage({ art: 'bereit', weg: await starten(data) }); }
    catch (fehler) { self.postMessage({ art: 'fehler', text: String(fehler && fehler.message || fehler) }); }
    return;
  }
  if (data.art === 'bild') {
    const start = performance.now();
    let punkte = null, welt = null;
    try {
      const e = erkenner.detectForVideo(data.bild, data.t);
      if (e.landmarks.length) {
        punkte = e.landmarks[0].map(p => [p.x, p.y, p.z, p.visibility ?? 1]);
        welt = e.worldLandmarks[0].map(p => [p.x, p.y, p.z]);
      }
    } catch (fehler) { /* einzelnes Bild verworfen */ }
    data.bild.close?.();
    self.postMessage({ art: 'pose', t: data.t, punkte, welt, dauer: performance.now() - start });
  }
};
