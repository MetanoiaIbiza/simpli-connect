// Das Möbel als ruhendes Modell in echten Metern: für die Kameraansicht von iPhone und iPad (USDZ)
import * as THREE from 'three';
import { USDZExporter } from 'three/addons/exporters/USDZExporter.js';
import { createEngine, palette, centre, outer } from './engine.js'; import { mat } from './parts.js';

/** Schattenbild: oben die gebackenen Schatten, darunter ein heller Streifen für Flächen, die keinen haben */
const SIDE = 1024, USED = 1008, K = USED / SIDE, BARE = (SIDE - 8) / SIDE;
/** Verzichtbar, wenn ein sehr großes Möbel sonst zu schwer fürs Handy wird, das Unwichtigste zuerst */
const SPARE = ['wallh', 'joint', 'bar', 'slideC', 'slideI', 'slideO', 'hinge', 'cup', 'clamp', 'stay', 'bracket', 'plate', 'plater', 'head', 'cin', 'cout', 'conn', 'plug'];

/** Die Dreiecke eines Teils, die nach oben zeigen (1), und alle anderen (0), jeweils mit eigenen Punkten; 2: das ganze Teil */
const cuts = new WeakMap();
function cut(g, want) {
  if (!cuts.has(g)) cuts.set(g, []); const known = cuts.get(g); if (known[want]) return known[want];
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, x = g.index.array, at = new Map(), p = [], n = [], u = [], index = [];
  for (let i = 0; i < x.length; i += 3) {
    if (want < 2 && +(N[x[i] * 3 + 1] + N[x[i + 1] * 3 + 1] + N[x[i + 2] * 3 + 1] > 1.5) !== want) continue;
    for (let k = 0; k < 3; k++) { const v = x[i + k]; let j = at.get(v); if (j === undefined) { at.set(v, j = p.length / 3); for (let c = 0; c < 3; c++) { p.push(P[v * 3 + c]); n.push(N[v * 3 + c]); } u.push(U[v * 2], U[v * 2 + 1]); } index.push(j); }
  }
  return known[want] = { p, n, u, index };
}

/** Der Entwurf d, fertig aufgebaut: wenige Netze, je Material und Farbe eins. Mitte der Standfläche (ohne Griffe) im Nullpunkt, Füße auf dem Boden, Front nach +Z.
 *  open: geöffnete Fächer als [Reihe, Spalte], limit: Punkte, die das Modell höchstens haben soll */
export async function freeze({ wasm, geo }, d, open = [], limit = 260000) {
  const e = await createEngine(wasm), M = new THREE.Matrix4(), Q = new THREE.Matrix3(), v = new THREE.Vector3(), jobs = new Map(); // ein eigener Kern: Im laufenden stecken noch Teile, die gerade wegfliegen
  palette(e); e.setGrid(d, centre(d)); e.x.rebuild(3, 0, 0); for (const [r, c] of open) e.x.set_open(r, c, 1); e.x.update(9, 9);
  const size = outer(e), [x0, , z0, x1, , z1] = e.io, mx = (x0 + x1) / 2, mz = (z0 + z1 - .03) / 2, skip = new Set(['thread']); let total = 0;
  e.meshes.forEach(({ name, k }) => { if (!skip.has(name)) total += geo[name].attributes.position.count * e.count[k]; });
  for (const n of SPARE) { if (total <= limit) break; skip.add(n); total -= geo[n].attributes.position.count * e.count[e.meshes.find(q => q.name === n).k]; }
  for (const { name, k, matrix, color, ext } of e.meshes) if (!skip.has(name)) for (let i = 0; i < e.count[k]; i++) {
    const m = mat(name), rgb = m === 'paint' || m === 'glass' ? [...color.subarray(i * 3, i * 3 + 3)] : null, alpha = m === 'glass' ? ext[i * 4 + 3] : 1, id = [m === 'inlay' ? 'steel' : m, ...(rgb || []).map(q => q.toFixed(4)), alpha.toFixed(2)].join(), up = ext[i * 4] > .5, on = ext[i * 4 + 1] > .5;
    if (!jobs.has(id)) jobs.set(id, { kind: id.split(',')[0], rgb, alpha, list: [], points: 0, corners: 0 }); const job = jobs.get(id);
    for (const [want, lit] of up === on ? [[2, up]] : [[1, up], [0, on]]) { const s = cut(geo[name], want); if (!s.index.length) continue; job.list.push({ s, lit, at: matrix.slice(i * 16, i * 16 + 16), flat: name === 'strip' ? .93 : 1 }); job.points += s.p.length / 3; job.corners += s.index.length; }
  }
  const groups = [...jobs.values()].map(({ kind, rgb, alpha, list, points, corners }) => {
    const P = new Float32Array(points * 3), N = new Float32Array(points * 3), U = new Float32Array(points * 2), I = new Uint32Array(corners); let a = 0, b = 0;
    for (const { s, lit, at, flat } of list) { // flat: Das Profil hinter der Front tritt etwas zurück, damit es nicht durchflimmert
      Q.getNormalMatrix(M.fromArray(at)); const n = s.p.length / 3;
      for (let j = 0; j < n; j++) { const o = (a + j) * 3; v.set(s.p[j * 3], s.p[j * 3 + 1], s.p[j * 3 + 2] * flat).applyMatrix4(M); P[o] = v.x - mx; P[o + 1] = v.y; P[o + 2] = v.z - mz; v.set(s.n[j * 3], s.n[j * 3 + 1], s.n[j * 3 + 2]).applyMatrix3(Q).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z; const w = (a + j) * 2; U[w] = lit ? s.u[j * 2] : .5; U[w + 1] = lit ? s.u[j * 2 + 1] * K : BARE; }
      for (let j = 0; j < s.index.length; j++) I[b + j] = s.index[j] + a; a += n; b += s.index.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); return { kind, rgb, alpha, geometry: g };
  });
  return { groups, points: groups.reduce((n, g) => n + g.geometry.attributes.position.count, 0), size };
}

const toS = l => Math.round(255 * (l <= .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055));
/** Bilder zu den gebackenen Schatten: eins je Lackfarbe mit der halben Tiefe des Schattens, den Rest übernimmt light, das nur das Umgebungslicht dämpft */
async function plates(ao) {
  const img = new Image(); img.src = ao; await img.decode(); const c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, SIDE, SIDE); g.drawImage(img, 0, 0, SIDE, USED);
  const V = g.getImageData(0, 0, SIDE, SIDE).data, print = (lut, space) => { // lut: drei Tabellen von 0 bis 255
    const o = document.createElement('canvas'); o.width = o.height = SIDE; const q = o.getContext('2d'), d = q.createImageData(SIDE, SIDE), D = d.data; for (let i = 0; i < D.length; i += 4) { const v = V[i]; D[i] = lut[0][v]; D[i + 1] = lut[1][v]; D[i + 2] = lut[2][v]; D[i + 3] = 255; } q.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(o); t.flipY = false; t.colorSpace = space; t.userData.mimeType = 'image/jpeg'; return t; };
  const deep = (v, l) => Math.max(v / 255, .02) ** (1.15 - .55 * l), table = f => Uint8ClampedArray.from({ length: 256 }, (_, v) => f(v)); // heller Lack wirft Licht zurück, darum bleiben seine Schatten heller
  const half = table(v => { const a = deep(v, .45); return 255 * a / (.5 + .5 * a); });
  return { light: print([half, half, half], THREE.NoColorSpace), paint: rgb => print(rgb.map(l => table(v => toS(l * (.5 + .5 * deep(v, l))))), THREE.SRGBColorSpace) };
}
const LOOK = { paint: { roughness: .40 }, chrome: { color: '#d9dbdf', roughness: .17, metalness: 1 }, steel: { color: '#b2b6bd', roughness: .46, metalness: .30 }, cast: { color: '#8d8f92', roughness: .50, metalness: .72 }, foot: { color: '#0b0b0c', roughness: .6 }, messing: { color: '#e0bf79', roughness: .30, metalness: 1 }, glass: { roughness: .06 } };

/** Das eingefrorene Möbel als Gruppe mit einfachen Materialien, wie sie auch Apples Ansicht versteht */
export async function solid(frozen, ao) {
  const p = await plates(ao), group = new THREE.Group(); group.name = 'Simpli';
  for (const { kind, rgb, alpha, geometry } of frozen.groups) {
    const m = new THREE.MeshStandardMaterial(LOOK[kind]); if (kind === 'glass') { m.color.setRGB(...rgb); m.opacity = alpha; m.transparent = true; if (alpha > .5 && alpha < .8) m.roughness = .38; } else { m.aoMap = p.light; if (kind === 'paint') m.map = p.paint(rgb); }
    const mesh = new THREE.Mesh(geometry, m); mesh.name = kind; group.add(mesh);
  }
  return group;
}
/** USDZ-Datei des Entwurfs. Sie entsteht auf dem Gerät und verlässt es nicht. */
export async function usdz(kit, ao, d, open) {
  const f = await freeze(kit, d, open), g = await solid(f, ao); g.updateMatrixWorld(true);
  const bytes = await new USDZExporter().parseAsync(g, { quickLookCompatible: true, maxTextureSize: SIDE, includeAnchoringProperties: true, ar: { anchoring: { type: 'plane' }, planeAnchoring: { alignment: 'horizontal' } } });
  g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.aoMap?.dispose(); o.material.dispose(); } }); return new Blob([bytes], { type: 'model/vnd.usdz+zip' });
}
