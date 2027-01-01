// Steht alles still, mittelt die Bühne ein Dutzend Bilder, jedes um den Bruchteil eines Bildpunkts versetzt. So werden Rohre, Griffe und Kanten so glatt wie auf einem Foto.
// Gemittelt wird das fertige Bild, also nach der Filmkurve. Vorher würden helle Glanzlinien ihre Treppen behalten. Sobald sich etwas bewegt, zählt nur das neueste Bild: Nichts zieht nach.
import * as THREE from 'three';

const MOST = 12, P = 8;
/** outP: letzter Rechengang, er zeichnet das fertige Bild. pass: siehe scene.js */
export function createRuhe({ R, outP, pass, quadCam, engine, cam, carCam, carScene }) {
  const sum = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const copyP = pass({ t: { value: sum.texture } }, 'uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }'), v = new THREE.Vector3();
  // Eigenes Material fürs Mitteln: Mit einer anderen Mischung ist es für die Grafikkarte ein anderes Programm, und das soll beim ersten Stillstand schon fertig sein.
  // part: So viel zählt das neueste Bild unten und oben, line: Dort beginnt oben, knapp über dem Karussell. Unten wiegen sich die Module immer ein wenig, das Möbel darüber soll trotzdem ganz ruhig stehen
  const lay = outP.children[0], from = lay.material, part = { value: new THREE.Vector2(1, 1) }, line = { value: 0 }, sumP = new THREE.Scene();
  const ink = new THREE.ShaderMaterial({ uniforms: { ...from.uniforms, part, line }, vertexShader: from.vertexShader, fragmentShader: 'uniform vec2 part; uniform float line;\n' + from.fragmentShader.replace('void main()', 'void paint()') + '\nvoid main(){ paint(); gl_FragColor.a=mix(part.x,part.y,smoothstep(line,line+.02,vUv.y)); }', depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  sumP.add(new THREE.Mesh(lay.geometry, ink)); sumP.children[0].frustumCulled = false;
  const was = new Float64Array(P * 2), kept = [cam, carCam].map(c => [c, 0, 0]); const seat = new WeakMap(); let n = 0 /* oben */, low = 0 /* unten */, tick = 0, parts = 0, day = 0, look = 0, play = 0, on = false;
  // Vier Lagen im Bildpunkt, jede in einer eigenen Zeile und Spalte. Der kurze Takt ist Absicht: Mit sechzehn Lagen zitterten helle Rohre sichtbar, weil das Mittel langsamen Schwankungen folgt
  const SEAT = [[-.125, -.375], [.125, .375], [.375, -.125], [-.375, .125]];
  /** Prüfsumme über Lage und Farbe aller Teile */
  function sumParts() { let s = 0; engine.meshes.forEach(({ k, matrix: m, color: c }, j) => { for (let i = 0, a = engine.count[k]; i < a; i++) { const o = i * 16, w = 1 + (i * 7 + j * 3) % 11 * .137; s += w * (m[o] + 1.7 * m[o + 2] + 2.3 * m[o + 5] + 3.1 * m[o + 12] + 4.3 * m[o + 13] + 5.9 * m[o + 14]); if (c) s += w * (c[i * 3] + 1.3 * c[i * 3 + 1] + 1.9 * c[i * 3 + 2]); } }); return s; }
  /** So viele Bildpunkte ist das Möbel seit dem letzten Bild gewandert. Die Kamera schwingt auch in Ruhe ganz leicht */
  function drift(b, w, h) {
    let most = 0; for (let i = 0; i < P; i++) { v.set(b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]).project(cam); const x = v.x * w / 2, y = v.y * h / 2; most = Math.max(most, Math.abs(x - was[i * 2]), Math.abs(y - was[i * 2 + 1])); was[i * 2] = x; was[i * 2 + 1] = y; }
    const s = sumParts(); if (Math.abs(s - parts) > 1e-4) most = 9; parts = s; return most;
  }
  /** Und so viele die Module im Karussell. Sie wiegen sich, ihre Türen gehen von selbst auf. Merkt sich auch, wie hoch sie im Bild reichen */
  function turned(h) {
    let most = 0, top = -1; const f = carCam.projectionMatrix.elements[5], eye = carCam.matrixWorld.elements;
    const look = o => { // Gruppen zählen immer: Das Karussell zeigt seine Teile erst kurz vor dem Zeichnen
      if (o.isMesh && !o.visible) return; const e = o.matrixWorld.elements, b = o.geometry && (o.geometry.boundingSphere || o.geometry.computeBoundingSphere() || o.geometry.boundingSphere); let q = seat.get(o); if (!q) { seat.set(o, q = new Float32Array(16)); most = 9; }
      let t = 0, g = 0; for (let i = 0; i < 15; i++) { const d = Math.abs(e[i] - q[i]); if (i < 12) t = Math.max(t, d); else g = Math.max(g, d); }
      const far = Math.max(.4, Math.hypot(e[12] - eye[12], e[13] - eye[13], e[14] - eye[14])); if (t || g) { q.set(e); most = Math.max(most, (t * .5 + g) * f * h / 2 / far); }
      if (b) { v.copy(b.center).applyMatrix4(o.matrixWorld).project(carCam); top = Math.max(top, v.y + b.radius * Math.hypot(e[4], e[5], e[6]) * f / far); } for (const c of o.children) look(c);
    };
    for (const g of carScene.children) if (g.isGroup && g.visible && g.matrixWorld.elements[14] < -.5) look(g); /* die anderen warten noch auf ihren Platz */ line.value = top * .5 + .5; return most;
  }
  return { sum, sumP, copyP, /** Die Grafikkarte hat alles vergessen */ reset() { n = low = 0; },
    /** Vor dem Zeichnen: misst die Bewegung und versetzt die Kameras. ok: Es darf gemittelt werden, own: Die Hauptkamera versetzt schon jemand anderes, stir: Summe aus Glanzstreifen, Hervorhebung, Tönung und Blende, hues: So weit haben sich die Farben im Karussell bewegt */
    begin({ ok, box, dayV, own, stir = 0, hues = 0 }) {
      const { width: w, height: h } = R.domElement; if (sum.width !== w || sum.height !== h) { sum.setSize(w, h); n = low = 0; } if (!box) { on = false; n = low = 0; return; }
      const px = drift(box, w, h) + Math.abs(dayV - day) * 60 + Math.abs(stir - look) * 60, car = turned(h) + Math.abs(hues - play) * 60, far = .4 * Math.max(1, w / innerWidth); day = dayV; look = stir; play = hues; /* far: So weit darf ein altes Bild nachhängen */
      const most = ok ? Math.min(MOST, far / Math.max(px, 1e-4)) : 1, less = ok ? Math.min(most, far / Math.max(px, car, 1e-4)) : 1; on = most > 1; if (!on) { n = low = 0; return; } n = Math.min(n + 1, most); low = Math.max(1, Math.min(low + 1, less)); if (n <= 1) return;
      // Je schneller es wandert, desto weniger alte Bilder zählen und desto kleiner ist der Versatz: Beim Losdrehen springt nichts. Das Karussell braucht mehr Bilder, bis der Versatz lohnt, sonst zittern seine Füße
      tick = (tick + 1) % 4; const wide = (m, a, b) => Math.max(0, Math.min(1, (m - a) / b)) * 2; for (const k of kept) { const e = k[0].projectionMatrix.elements, z = k[0] === cam ? wide(most, 1, 3) : wide(less, 2, 6); k[1] = e[8]; k[2] = e[9]; if (own && k[0] === cam) continue; e[8] += SEAT[tick][0] * z / w; e[9] += SEAT[tick][1] * z / h; }
    },
    /** Nach dem Zeichnen stehen die Kameras wieder genau */
    back() { if (on && n > 1) for (const k of kept) { const e = k[0].projectionMatrix.elements; e[8] = k[1]; e[9] = k[2]; } },
    /** Das fertige Bild auf die Leinwand */
    end() {
      if (!on) { R.setRenderTarget(null); R.render(outP, quadCam); return; }
      R.setRenderTarget(sum); if (n === 1) R.clear(); /* sonst bliebe ein kaputter Punkt für immer stehen */ part.value.set(1 / low, 1 / n); R.render(sumP, quadCam); R.setRenderTarget(null); R.render(copyP, quadCam);
    }, get n() { return on ? n : 0; }, get low() { return on ? low : 0; }, line };
}
