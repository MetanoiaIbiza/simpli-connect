// Einzelteile im Studio: Hier stehen die echten Bauteile von Hand, nicht vom Kern verschraubt.
// Rollen und verchromte Füße sind die Modelle der vorigen Website, nach den Produktfotos gebaut.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import detail from '../assets/detail.bin'; import { readParts } from './parts.js'; import { Y0 } from './engine.js'; import { COLORS } from './design.js';

const RAD = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Lage: Ort in Metern, Drehung in Grad (erst um y, dann x, dann z), Maßstab */
const at = (x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * RAD, ry * RAD, rz * RAD, 'YXZ')), Array.isArray(s) ? V(...s) : V(s, s, s));
export const linear = i => { const n = parseInt(COLORS[i].hex.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); };

/** Kleinteile in voller Feinheit, sie werden nur hier so nah gezeigt */
let SHADED = [];
function shapes(geo) {
  const fine = readParts(detail); SHADED = [...Object.keys(fine), 'rohr_c'].filter(n => n !== 'zylinder_s'); Object.assign(geo, fine);
  const cyl = (a, b, h, n, ...r) => new THREE.CylinderGeometry(a, b, h, n, 1, ...r), ring = (r, t, n = 40, k = 8) => new THREE.TorusGeometry(r, t, k, n), box = (...a) => new THREE.BoxGeometry(...a);
  const set = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)), q = Math.PI / 2, arc = [-Math.PI / 12, Math.PI * 7 / 6];
  const back = g => { const m = g.clone(), n = m.attributes.normal.array, i = m.index.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; return m; }, both = g => [g, back(g)];
  const wheel = [-1, 1].flatMap(s => [set(cyl(.024, .024, .012, 40), s * .014, .025, .012, 0, 0, q), ...[-1, 1].map(e => set(ring(.0238, .0012), s * .014 + e * .0053, .025, .012, 0, q))]);
  const hood = r => set(new THREE.CylinderGeometry(r, r, .039, 40, 1, true, ...arc), 0, .025, .012, 0, 0, q), screw = (r, t, n, y, d) => Array.from({ length: n }, (_, i) => set(ring(r, t, 20, 6), 0, y + i * d, 0, q));
  geo.rolle_b = mergeGeometries([...wheel, set(box(.023, .014, .025), 0, .032, .011)]);
  geo.rolle_c = mergeGeometries([hood(.0264), back(hood(.0256)), ...[-1, 1].flatMap(s => both(set(new THREE.RingGeometry(.0256, .0264, 40, 1, ...arc), s * .0195, .025, .012, 0, q))), set(cyl(.009, .010, .006, 32), 0, .051, 0), set(cyl(.0085, .0085, .0015, 32), 0, .055, 0), set(cyl(.0075, .0075, .004, 6), 0, .058, 0, 0, q / 3), set(cyl(.004, .004, .025, 24), 0, .069, 0), ...screw(.004, .00045, 10, .06, .002)]);
  geo.teller_b = set(cyl(.026, .0255, .003, 48), 0, .0015, 0);
  geo.teller_c = mergeGeometries([set(new THREE.SphereGeometry(.026, 48, 16, 0, Math.PI * 2, 0, q).scale(1, .32, 1), 0, .003, 0), set(ring(.0251, .0009, 48), 0, .0035, 0, q), set(cyl(.011, .011, .002, 32), 0, .0115, 0), set(cyl(.008, .008, .006, 6), 0, .016, 0, 0, q / 3), set(cyl(.0042, .0042, .048, 24), 0, .036, 0), set(cyl(.008, .008, .005, 6), 0, .043, 0, 0, q / 3), ...screw(.00425, .00055, 12, .0195, .0034)]);
  geo.schlitz_b = box(.0015, .0084, .0008).translate(0, 0, .0014);
  // Offenes Rohr, y = 0 ist die Oberkante. Innen wird es nach unten dunkel (Schatten je Eckpunkt wie in detail.bin)
  const shade = (g, f) => { const p = g.attributes.position.array, u = g.attributes.uv.array; for (let i = 0; i < u.length / 2; i++) { u[2 * i] = (5.5 - f(p[3 * i + 1])) / 1536; u[2 * i + 1] = 2 / 1536; } return g; }, tube = (a, b, y0, y1, n = 1) => new THREE.CylinderGeometry(a, b, y1 - y0, 64, n, true).translate(0, (y0 + y1) / 2, 0);
  geo.rohr_c = mergeGeometries([...[tube(.0095, .0095, -.14, -.0004), tube(.0091, .0095, -.0004, 0), set(new THREE.RingGeometry(.0083, .0091, 64), 0, 0, 0, -q)].map(g => shade(g, () => 1)), shade(back(tube(.0083, .0083, -.03, 0, 10)), y => Math.max(.04, 1 + y / .011))]);
}

const NAMES = ['base', 'seg40', 'seg20', 'cap', 'plug', 'foot', 'tube80', 'tube40', 'conn', 'cin', 'cout', 'joint', 'back80', 'back40', 'gback80', 'gback40', 'clipB80', 'clipB40', 'wall', 'wallh', 'front', 'fhalf', 'door', 'hfront', 'hhalf', 'hdoor', 'lock', 'strip', 'bracket', 'body', 'rolle_c', 'rolle_b', 'teller_c', 'teller_b', 'rohr_c', 'eckin_k', 'eckout_k', 'winkel_c', 'stopfen_c', 'zylinder_s', 'schlitz_b'];
const GLASS = { black: [.012, .013, .016, .86], satin: [.80, .88, .87, .62], clear: [.62, .74, .74, .20] };

/** Jede Aufstellung: put(Form, Lage, Farbe). Gibt sie eine Hülle zurück, zeigt das Bild nur diesen Ausschnitt. */
const SCENES = {
  leiter: (put, o) => ladder(put, at(0, 0, 0, 90), o.h),
  aufsatz: (put, o) => { const g = at(0, 0, 0, 90); put(o.h === 40 ? 'seg40' : 'seg20', g); put('cap', g.clone().multiply(at(0, o.h === 40 ? .38 : .20, 0))); },
  stangen: (put, o) => { for (const [z, t] of [[-.07, 15], [.07, -9]]) { const g = at(0, .0098, z, t), hw = o.w === 80 ? .375 : .19; put(o.w === 80 ? 'tube80' : 'tube40', g); for (const s of [-1, 1]) put('conn', g.clone().multiply(at(s * hw, 0, 0, -s * 90))); } },
  eck: put => { put('eckin_k', at(-.14, .088, .02, 60, 0, 0, 9)); put('eckout_k', at(.15, .088, 0, -35, 0, 0, 9)); },
  rollen: put => [[-.40, .0, 24], [-.13, .07, 44], [.14, -.06, 8], [.42, .05, 34]].forEach(([x, z, r]) => { for (const n of ['rolle_c', 'rolle_b']) put(n, at(x, 0, z, r, 0, 0, 4.4)); }),
  fuss: put => [[-.36, .02], [-.12, -.08], [.13, .06], [.38, -.04]].forEach(([x, z]) => { for (const n of ['teller_c', 'teller_b']) put(n, at(x, 0, z, x * 200, 0, 0, 4.2)); }),
  flaeche: (put, o, c) => pair(o.w, g => put(o.w === 80 ? 'back80' : 'back40', g, c)),
  glas: (put, o) => pair(o.w, g => { put(o.w === 80 ? 'gback80' : 'gback40', g, GLASS[o.f]); put(o.w === 80 ? 'clipB80' : 'clipB40', g); }),
  wand: put => { const g = at(0, .1828, 0, 78); put('wall', g); put('wallh', g); },
  glasecke: put => [[-.38, .04, 20], [-.13, -.03, 105], [.12, .04, 200], [.39, -.03, 285]].forEach(([x, z, r]) => put('winkel_c', at(x, .078, z, -22, 56, 0, 4.2).multiply(at(0, 0, 0, r)))),
  klapp: (put, o, c) => { const g = at(0, .1815, 0, 6); put('front', g, c); put('hfront', g); for (const s of [-1, 1]) { put('strip', g.clone().multiply(at(s * .342, 0, 0, s < 0 ? 0 : 180))); put('bracket', g.clone().multiply(at(s * .3515, -.135, -.025, s < 0 ? 0 : 180))); } },
  front: (put, o, c) => { const g = at(0, .1815, 0, 6); put('front', g, c); put('hfront', g); },
  sfront: (put, o, c) => { const g = at(0, .0908, 0, 6); put('fhalf', g, c); put('hhalf', g); },
  tuer: (put, o, c) => { const g = at(0, .1825, 0, -4); put('door', g, c); put('hdoor', g); },
  korpus: put => { put('body', at(0, .0688, 0)); put('body', at(.03, .0688 + .1375, .02, -7)); },
  daempfer: put => { const g = at(0, .012, 0, 14); put('tube40', g.clone().multiply(at(-.07, 0, 0, 0, 0, 0, [.62, .82, .82]))); put('tube40', g.clone().multiply(at(.12, 0, 0, 0, 0, 0, [.50, .40, .40]))); for (const x of [-.186, .213]) put('joint', g.clone().multiply(at(x, 0, 0, 0, 0, 0, [1.6, 1.25, 1.25]))); },
  griff: put => { put('hfront', at(0, -.0092, .1615, 0, -90)); },
  schloss: (put, o, c) => { const g = at(0, .73, 0, 0, 0, 0, 4); put('door', g, c); put('hdoor', g); for (const n of ['zylinder_s', 'schlitz_b']) put(n, g.clone().multiply(at(.1473, .1613, .0111))); return [.47, 1.22, 0, .73, 1.47, .10]; },
  kappe: put => { const g = at(0, -1.56, 0, 0, 0, 0, 4.5), up = y => g.clone().multiply(at(0, y, 0)); put('rohr_c', up(.3955)); put('stopfen_c', up(.396)); return [-.16, 0, -.1, .16, .30, .1]; },
};
function ladder(put, g, h) {
  const on = y => g.clone().multiply(at(0, y, 0)), n = Math.floor(h / 40); put('base', on(Y0)); for (const z of [-.19, .19]) put('foot', g.clone().multiply(at(0, Y0, z)));
  for (let i = 0; i < n; i++) put('seg40', on(Y0 + i * .38)); let y = Y0 + n * .38; if (h % 40) { put('seg20', on(y)); y += .20; } put('cap', on(y));
}
/** Zwei gleiche Flächen, leicht aufgefächert */
function pair(w, f) { const k = w === 80 ? 1 : .55; f(at(-.05 * k, .1826, -.10, 13)); f(at(.06 * k, .1826, .09, -5)); }

/** Baut die Aufstellungen und liefert Teile und Hülle für stage.shoot */
export function createProps(stage) {
  shapes(stage.geo); const N = 24, meshes = NAMES.map(name => ({ name, matrix: new Float32Array(N * 16), color: new Float32Array(N * 3), ext: new Float32Array(N * 4) })), src = { meshes, count: new Int32Array(NAMES.length) };
  const g = new THREE.Group(); stage.scene.add(g); g.visible = false; const kit = stage.kit(src, g), v = V(0, 0, 0), box = new THREE.Box3(); NAMES.forEach(n => stage.geo[n].computeBoundingBox());
  return { kit, has: id => !!SCENES[id],
    /** @returns Hülle wie engine.bounds: Kasten, dann keine Flügel, zuletzt die Tiefe der Standfläche */
    pose(id, o, c) {
      src.count.fill(0); box.makeEmpty(); const put = (name, m, rgb = [1, 1, 1]) => {
        const k = NAMES.indexOf(name), i = src.count[k]++, t = meshes[k]; m.toArray(t.matrix, i * 16); t.color.set(rgb.slice(0, 3), i * 3); t.ext.set(SHADED.includes(name) ? [1, 1, 0, 1] : [0, 0, 0, rgb[3] ?? 1], i * 4);
        const { min, max } = stage.geo[name].boundingBox; for (let j = 0; j < 8; j++) box.expandByPoint(v.set(j & 1 ? max.x : min.x, j & 2 ? max.y : min.y, j & 4 ? max.z : min.z).applyMatrix4(m));
      }; const crop = SCENES[id](put, o, linear(c)); kit.sync(); const b = crop || [...box.min.toArray(), ...box.max.toArray()]; if (!crop) b[1] = 0; return [...b, 0, (b[2] + b[5]) / 2, 0, 0, crop ? 0 : 1];
    } };
}
