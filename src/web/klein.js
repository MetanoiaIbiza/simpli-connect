// Die kleinen Module im Karussell stehen im selben Fotostudio wie das Möbel: dieselben Leuchten (studiolicht.js), dieselbe Spiegelung im Chrom.
// Was sich ein Modul selbst an Licht nimmt, steht in einem kleinen Raster: Für jeden Würfel von drei Zentimetern ist gespeichert, aus welchen Richtungen dort Licht ankommt.
// Das Raster entsteht einmal je Modul, in kleinen Häppchen zwischen den Bildern, das wichtigste Modul zuerst. Bis es fertig ist, gilt das bisherige Licht.
import * as THREE from 'three';
import { PANELS } from './studiolicht.js';

const V3 = THREE.Vector3;
/** Richtungen gleichmäßig über die Kugel */
const sphere = n => Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) * 2 / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; }), FINE = sphere(320), WIDE = sphere(190); // Eckstücke haben dreimal so viele Würfel, dafür weniger Strahlen

/** solids: { m: Mitte, a: drei Halbachsen als Vektoren }. Gibt in out je Würfel vier Werte zurück: die Richtung, aus der es am offensten ist, und die mittlere Offenheit.
 *  Entlang einer Zeile von Würfeln trifft ein Strahl fester Richtung einen Quader genau in einem zusammenhängenden Stück. Darum wird nicht jeder Würfel geprüft, sondern je Zeile Anfang und Ende dieses Stücks ausgerechnet. */
function* trace(solids, lo, n, STEP, DIR, out) { const RAYS = DIR.length;
  const S = solids.map(({ m, a }) => { const r = a.map(x => { const l = 1 / Math.max(x[0] ** 2 + x[1] ** 2 + x[2] ** 2, 1e-12); return [x[0] * l, x[1] * l, x[2] * l]; }); return [...r[0], ...r[1], ...r[2], ...m]; }), K = S.length, U = new Float64Array(K * 3 * RAYS), q = new Float64Array(K * 3), g = new Float64Array(K * 3), nx = n[0];
  for (let d = 0; d < RAYS; d++) for (let s = 0; s < K; s++) for (let c = 0; c < 3; c++) { const v = S[s][c * 3] * DIR[d][0] + S[s][c * 3 + 1] * DIR[d][1] + S[s][c * 3 + 2] * DIR[d][2]; U[(d * K + s) * 3 + c] = 1 / (Math.abs(v) < 1e-9 ? 1e-9 : v); }
  for (let s = 0; s < K; s++) for (let k = 0; k < 3; k++) g[s * 3 + k] = S[s][k * 3] * STEP;
  const inside = new Uint8Array(nx * n[1] * n[2]), F = new Float32Array(inside.length * 4), hit = new Uint8Array(nx);
  for (let z = 0, i = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++, i += nx) {
    const px = lo[0] + .5 * STEP, py = lo[1] + (y + .5) * STEP, pz = lo[2] + (z + .5) * STEP;
    for (let s = 0; s < K; s++) { const t = S[s], a = px - t[9], b = py - t[10], c = pz - t[11], o = s * 3; for (let k = 0; k < 3; k++) q[o + k] = t[k * 3] * a + t[k * 3 + 1] * b + t[k * 3 + 2] * c; for (let x = 0; x < nx; x++) if (Math.abs(q[o] + g[o] * x) < 1 && Math.abs(q[o + 1] + g[o + 1] * x) < 1 && Math.abs(q[o + 2] + g[o + 2] * x) < 1) inside[i + x] = 1; }
    for (let d = 0; d < RAYS; d++) { hit.fill(0); const [dx, dy, dz] = DIR[d];
      for (let s = 0, o = 0, e = d * K * 3; s < K; s++, o += 3, e += 3) { let a = 0, b = nx - 1, c0 = 0, c1 = nx - 1; // a bis b: der Strahl kreuzt den Quader, c0 bis c1: der Quader liegt nicht vor dem Würfel
        const u0 = U[e], u1 = U[e + 1], u2 = U[e + 2], w0 = -q[o] * u0, w1 = -q[o + 1] * u1, w2 = -q[o + 2] * u2, m0 = -g[o] * u0, m1 = -g[o + 1] * u1, m2 = -g[o + 2] * u2, h0 = Math.abs(u0), h1 = Math.abs(u1), h2 = Math.abs(u2);
        for (let k = 0; k < 3; k++) { const w = k ? k > 1 ? w2 - w0 : w1 - w2 : w0 - w1, m = k ? k > 1 ? m2 - m0 : m1 - m2 : m0 - m1, h = k ? k > 1 ? h2 + h0 : h1 + h2 : h0 + h1; // |w + m x| < h
          if (Math.abs(m) < 1e-12) { if (Math.abs(w) >= h) { b = -1; break; } continue; } const p = (-h - w) / m, r = (h - w) / m, x0 = p < r ? p : r, x1 = p < r ? r : p; if (x0 >= a) a = Math.floor(x0) + 1; if (x1 <= b) b = Math.ceil(x1) - 1; if (a > b) break; }
        if (a > b) continue;
        for (let k = 0; k < 3; k++) { const w = (k ? k > 1 ? w2 : w1 : w0) - (k ? k > 1 ? h2 : h1 : h0), m = k ? k > 1 ? m2 : m1 : m0; /* w + m x <= 0 */ if (Math.abs(m) < 1e-12) { if (w > 0) { c0 = 1; c1 = 0; break; } continue; } const r = -w / m; if (m > 0) { if (r < c1) c1 = Math.floor(r); } else if (r > c0) c0 = Math.ceil(r); }
        for (let x = a; x <= b; x++) if (x < c0 || x > c1 || c0 > c1) hit[x] = 1; }
      for (let x = 0, o = i * 4; x < nx; x++, o += 4) if (!hit[x]) { F[o] += dx; F[o + 1] += dy; F[o + 2] += dz; F[o + 3]++; }
      if (d % 40 === 39) yield; }
    for (let x = 0, o = i * 4; x < nx; x++, o += 4) { F[o] *= 3 / RAYS; F[o + 1] *= 3 / RAYS; F[o + 2] *= 3 / RAYS; F[o + 3] /= RAYS; } yield;
  }
  // Würfel, die im Blech stecken, übernehmen das Mittel ihrer Nachbarn, sonst zöge sich ein dunkler Saum über die Kante
  const at = (x, y, z) => (z * n[1] + y) * n[0] + x; for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) { const i = at(x, y, z); if (!inside[i]) continue; let k = 0; const s = [0, 0, 0, 0]; for (let w = 0; w < 27; w++) { const X = x + w % 3 - 1, Y = y + (w / 3 | 0) % 3 - 1, Z = z + (w / 9 | 0) - 1; if (X < 0 || Y < 0 || Z < 0 || X >= n[0] || Y >= n[1] || Z >= n[2]) continue; const j = at(X, Y, Z); if (inside[j]) continue; for (let c = 0; c < 4; c++) s[c] += F[j * 4 + c]; k++; } for (let c = 0; c < 4; c++) F[i * 4 + c] = k ? s[c] / k : c === 3 ? .5 : 0; }
  // Einmal je Achse glätten, aber nie durch ein Blech hindurch: Sonst stehen die Grenzen der einzelnen Strahlen als Flecken auf dem Lack
  const G = new Float32Array(Math.max(...n) * 4); for (let c = 0; c < 3; c++) { const st = [1, n[0], n[0] * n[1]][c], [u, w] = [[1, 2], [0, 2], [0, 1]][c], su = [1, n[0], n[0] * n[1]][u], sw = [1, n[0], n[0] * n[1]][w]; for (let a = 0; a < n[u]; a++) for (let b = 0; b < n[w]; b++) { const o = a * su + b * sw; for (let i = 0; i < n[c]; i++) { const j = o + i * st, l = i && !inside[j - st] && !inside[j] ? j - st : j, r = i < n[c] - 1 && !inside[j + st] && !inside[j] ? j + st : j; for (let k = 0; k < 4; k++) G[i * 4 + k] = (F[l * 4 + k] + F[j * 4 + k] * 2 + F[r * 4 + k]) / 4; } for (let i = 0; i < n[c]; i++) for (let k = 0; k < 4; k++) F[(o + i * st) * 4 + k] = G[i * 4 + k]; } yield; }
  for (let i = 0; i < F.length; i++) out[i] = Math.round(Math.max(0, Math.min(1, i % 4 === 3 ? F[i] : F[i] / 3 + .5)) * 255);
}
const volume = (n, data) => { const t = new THREE.Data3DTexture(data, ...n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

/** Zusatz für die Materialien des Karussells. kK: 0 Lack, 1 Chrom, 2 Stahl, 3 Gummi, 4 Guss */
export const KLEIN = gloss => ({
  head: `uniform sampler3D kV,kW; uniform vec3 kLo,kSz,kAt,kC,kCol; uniform mat4 kI; uniform mat3 kR,kS; uniform vec4 kN; uniform float kK;\n` + PANELS.replace('metal&&i==0?.45', 'metal&&i==0?.28') /* auf den dünnen Rohren ist der weiße Streifen des Hauptlichts breiter, sonst zerfällt er in Punkte */ + `
    float kvis(vec4 v,vec3 d){ return smoothstep(.10,1.,v.w+dot(v.xyz,d)); }
    vec3 kchrome(vec3 p,vec3 e,vec3 n,vec3 nx,vec3 ny,vec4 v,float ru,vec3 near){ vec3 s=vec3(0.); for(int i=0;i<8;i++){ vec2 h=vec2((float(i)+.5)/8.,fract(float(i)*.618034+.309))*2.-1.; h=sign(h)*(1.-sqrt(1.-abs(h))); vec3 m=normalize(n+nx*h.x+ny*h.y); if(dot(m,e)<.02) m=normalize(m+e*(.04-dot(m,e))); vec3 d=reflect(-e,m); s+=mix(near,restC(p,d,ru),kvis(v,d)); } return s/8.; }\n`,
  body: `if(kN.x>0.){ vec3 n=normalize(kS*normal), e=normalize(kS*vViewPosition), p=kAt+kS*(-vViewPosition-kC)*kN.z, l=(kI*vec4(-vViewPosition,1.)).xyz; if(sink.y>0.){ l.y=2.*sink.x-l.y; p.y=2.*(kAt.y+sink.x)-p.y; n.y=-n.y; e.y=-e.y; }
      vec3 q=(l+normalize(n*kR)*.024-kLo)/kSz; vec4 v=mix(texture(kV,q),texture(kW,q),kN.y); v.xyz=kR*((v.xyz-.5)*3.); float open=clamp(v.w+.6667*dot(v.xyz,n),0.,1.);
      vec3 E=tentAt(n,false)*open+kCol*.20*(1.-open); for(int i=0;i<${7};i++) if(aK[i].y>0.) E+=aC[i]*(lampE(i,p,n)*kvis(v,normalize(aP[i]-p)));
      float crease=smoothstep(0.,.05,aoV)*mix(1.,aoV,.45); vec3 r=reflect(-e,n), k; float rv=kvis(v,r), nv=1.-clamp(dot(n,e),0.,1.), F=.04+.62*sq(sq(nv))*nv;
      if(kK>.5&&kK<1.5||kK>3.5){ vec3 nm=kS*normalize(vNm), nx=dFdx(nm), ny=dFdy(nm); float lx=length(nx), ly=length(ny); nx*=min(1.5,1.4/max(lx,1e-4)); ny*=min(1.5,1.4/max(ly,1e-4)); k=kchrome(p,e,n,nx,ny,v,(kK>2.?.42:.09)+.30*min(lx+ly,1.6),kCol*(.10+.42*open))*diffuseColor.rgb*(kK>2.?.75:1.); crease=mix(crease,1.,smoothstep(.15,.9,lx+ly)); /* Rohre, die nur zwei Bildpunkte breit sind: sonst Perlenkette */ }
      else { vec3 S=min(panels(p,r,${(gloss * gloss * 1.35).toFixed(4)},false),vec3(3.))*rv*.6+mix(kCol*.12,tentAt(r,false),rv); k=diffuseColor.rgb*E+S*(kK>2.5?.03:F); }
      outgoingLight=mix(outgoingLight,min(k*crease,vec3(5.)),kN.x); ryW=kN.x; }
    `,
});

export function createKlein({ form, panels }) {
  const open = volume([1, 1, 1], new Uint8Array([128, 128, 128, 255])), jobs = [], baked = new WeakMap(), S = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), C = new V3(), T = new V3(), B = new THREE.Matrix4();
  /** Merkt sich, welche Teile der Kern gerade gestellt hat. Zerlegt werden sie erst, wenn das Raster entsteht */
  const note = (meshes, count, use) => meshes.filter(q => use(q.name) && count[q.k]).map(({ name, k, matrix }) => ({ name, n: count[k], x: matrix.slice(0, count[k] * 16) }));
  const solids = list => (list || []).flatMap(({ name, n, x }) => { const out = []; for (let i = 0; i < n; i++) for (const f of form(name)) { const o = i * 16; out.push({ m: [0, 1, 2].map(s => x[o + s] * f.m[0] + x[o + 4 + s] * f.m[1] + x[o + 8 + s] * f.m[2] + x[o + 12 + s]), a: [0, 1, 2].map(s => { const h = f.h[s] * (f.type && s !== f.axis ? .886 : 1); return [x[o + s * 4] * h, x[o + s * 4 + 1] * h, x[o + s * 4 + 2] * h]; }) }); } return out; }); // Rohre zählen als Vierkant mit demselben Querschnitt
  /** Raster für die Form g, sobald sie zu sehen ist */
  function want(g) { let v = baked.get(g); if (v) return v; const bb = new THREE.Box3(), add = o => { for (const k in o) if (o[k]?.isBufferGeometry) { o[k].boundingBox || o[k].computeBoundingBox(); bb.union(o[k].boundingBox); } }; [g, g.arm, ...g.fronts].forEach(add); const big = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) > 1, step = big ? .032 : .027, rays = big ? WIDE : FINE, lo = [bb.min.x, bb.min.y, bb.min.z].map(q => q - step * 1.5), n = [bb.max.x, bb.max.y, bb.max.z].map((q, i) => Math.ceil((q - lo[i]) / step + 1.5)); v = { lo: new V3(...lo), size: new V3(...n.map(q => q * step)), body: open, shut: open, done: false, k: 0, rank: 9 }; baked.set(g, v);
    const size = n[0] * n[1] * n[2] * 4; if (!g.parts) { v.done = true; return v; } jobs.push({ v, run: (function* () { const rest = [...solids(g.parts), ...solids(g.arm?.parts)], fronts = g.fronts.flatMap(f => solids(f.parts)); yield; const a = new Uint8Array(size); yield* trace(rest, lo, n, step, rays, a); v.body = v.shut = volume(n, a); if (fronts.length) { const b = new Uint8Array(size); yield* trace([...rest, ...fronts], lo, n, step, rays, b); v.shut = volume(n, b); } v.done = true; })() }); return v; }
  return { note, want, film: 0, ready: false, get busy() { return jobs.length; },
    /** Weiterrechnen, höchstens ms lang, zuerst am Modul, das am wichtigsten ist (rank: am Finger, dann von der Mitte nach außen). Gibt die verbrauchte Zeit zurück */
    work(ms) { if (!jobs.length) return 0; const t = performance.now(); let d = 0; jobs.sort((a, b) => a.v.rank - b.v.rank); while (jobs.length && d < ms) { if (jobs[0].run.next().done) jobs.shift(); d = performance.now() - t; } for (const j of jobs) j.v.rank = 9; return d; },
    uniforms: () => ({ kV: { value: open }, kW: { value: open }, kLo: { value: new V3() }, kSz: { value: new V3(1, 1, 1) }, kAt: { value: new V3() }, kC: { value: new V3() }, kCol: { value: new THREE.Color() }, kI: { value: new THREE.Matrix4() }, kR: { value: new THREE.Matrix3() }, kS: { value: new THREE.Matrix3() }, kN: { value: new THREE.Vector4(0, 1, 1, 0) } }),
    /** Modul ins Studio stellen: vor die Front des Möbels, so gedreht, wie es im Bild steht. tilt: Neigung im Karussell, held: am Finger gilt die Kamera des Möbels */
    place(u, v, { body, holder, tilt, yaw, cam, held, film, shut, color, dt, rank }) { v.rank = Math.min(v.rank, rank); v.k = v.done ? Math.min(1, v.k + dt * 3) : 0; u.kN.value.set(film * v.k, 1 - shut, 1 / holder.scale.x, 0); if (!(u.kN.value.x > 0)) return; const h = panels.hull; if (!h) { u.kN.value.x = 0; return; }
      u.kV.value = v.shut; u.kW.value = v.body; u.kLo.value.copy(v.lo); u.kSz.value.copy(v.size); u.kCol.value.copy(color); u.kAt.value.set((h[0] + h[1]) / 2, h[2] * .55, h[3] - .19);
      Q.setFromEuler(E.set(0, yaw, 0)).multiply(Q2.setFromEuler(E.set(-tilt, 0, 0))); if (held > .001) Q.slerp(cam.getWorldQuaternion(Q2), held); S.makeRotationFromQuaternion(Q); u.kS.value.setFromMatrix4(S);
      body.updateWorldMatrix(true, false); holder.getWorldPosition(u.kC.value); u.kI.value.copy(body.matrixWorld).invert(); body.matrixWorld.decompose(T, Q2, C); B.copy(body.matrixWorld); const k = Math.cbrt(Math.abs(B.determinant())) || 1, e = B.elements; for (let i = 0; i < 12; i++) if (i % 4 < 3) e[i] /= k; u.kR.value.setFromMatrix4(B.premultiply(S)); } };
}
