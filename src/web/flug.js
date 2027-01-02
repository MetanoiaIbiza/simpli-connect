import * as THREE from 'three';
/**
 * Wo gerade etwas fliegt. Das Raster der Strahlen ist gröber als das Bild und trifft ein dünnes Rohr im Flug nur stellenweise. Dort hielte die Kantenglättung (aaP in scene.js) das Rohr für stehenden Hintergrund
 * und mischte es weg, übrig blieben Striche und Punkte. Diese Karte zeichnet nur die fliegenden Teile, mit vier Proben je Bildpunkt, und sagt ihr: Hier zählt das neue Bild.
 */
export function createFlug({ R, rt, furniture, inst }) {
  const map = rt(4, 4, { type: THREE.UnsignedByteType, format: THREE.RedFormat, samples: 4, depthBuffer: false }), size = { value: new THREE.Vector2(1, 1) }, tick = { value: 0 }, g = { value: null };
  const ink = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { size, tick, g },
    vertexShader: `attribute vec3 aVel; uniform vec2 size; uniform float tick; varying float fast;
      void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.); mat4 P=projectionMatrix*viewMatrix; vec4 p=P*w, q=P*vec4(w.xyz-aVel*tick,1.); fast=smoothstep(.15,1.2,length(p.xy/max(p.w,.05)-q.xy/max(q.w,.05))*.5*size.y); gl_Position=dot(aVel,aVel)>4e-4?p:vec4(2.,2.,2.,1.); }`,
    // Was hinter dem stehenden Möbel vorbeifliegt, sieht man nicht
    fragmentShader: 'uniform sampler2D g; uniform vec2 size; varying float fast; void main(){ float z=texture2D(g,gl_FragCoord.xy/size).w; if(z>0.&&1./gl_FragCoord.w>z+.03) discard; gl_FragColor=vec4(fast); }' });
  const flies = m => { const a = m.geometry.attributes.aVel.array; for (let i = m.count * 3; i--;) if (a[i] > .02 || a[i] < -.02) return true; return false; };
  return {
    map,
    /** Zum Vorbereiten: dasselbe Programm für Teile mit und ohne eigene Farbe */
    probe() { const all = new THREE.Group(); for (const own of [0, 1]) { const o = new THREE.InstancedMesh(inst[0].geometry, ink, 1); if (own) o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); all.add(o); } return all; },
    /** depth: Abstand der Flächen aus dem Raster der Strahlen, dt: Dauer des Bildes. Falsch, wenn nichts fliegt */
    step(cam, w, h, depth, dt) {
      const on = inst.map(m => m.visible && m.count > 0 && flies(m)); if (!on.some(Boolean)) return false;
      if (map.width !== w || map.height !== h) map.setSize(w, h); size.value.set(w, h); tick.value = dt; g.value = depth; const was = inst.map(m => [m.material, m.visible]);
      inst.forEach((m, k) => { m.material = ink; m.visible = on[k]; }); R.setRenderTarget(map); R.setClearColor(0, 0); R.clear(); R.render(furniture, cam); R.setClearColor(0, 1); inst.forEach((m, k) => { [m.material, m.visible] = was[k]; });
      return true;
    },
  };
}
