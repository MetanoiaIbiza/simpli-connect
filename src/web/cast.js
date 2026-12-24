// Weicher Schlagschatten ohne Schattenkarte und ohne Rauschen: Wie viel vom Licht verdecken die Quader des Möbels, vom Punkt p aus gesehen?
// Die Umrisskanten eines Quaders liegen paarweise in drei Ansichten. Nah am Möbel ist der Rand scharf, weiter weg wird er breit.
export const CASTS = 12;
export const CAST = `varying vec3 wP; uniform vec4 bx[${CASTS}]; uniform float by[${CASTS}], wide, dark; uniform vec3 sun;
     float cn(vec2 w,vec2 c,vec2 l,bool a,bool b){ return a==b?0.:smoothstep(-wide,wide,(w.x*l.y-w.y*l.x)*sign(w.x*c.y-w.y*c.x)/max(length(w),1e-4))-.5; }
     float pr(vec2 a,vec2 b,vec2 l){ bvec2 n=greaterThan(a,vec2(0.)), f=lessThan(b,vec2(0.)); if(!any(n)&&!any(f)) return 1.; vec2 c=a+b; return max(0.,cn(a,c,l,n.x,n.y)+cn(vec2(b.x,a.y),c,l,f.x,n.y)+cn(vec2(a.x,b.y),c,l,n.x,f.y)+cn(b,c,l,f.x,f.y))*smoothstep(-.15,.15,dot(l,c)/max(length(c),1e-4)); }
     float shadow(vec3 p){ float s=0.; for(int i=0;i<${CASTS};i++){ if(by[i]<=0.) break; vec3 a=vec3(bx[i].x,.03,bx[i].z)-p, b=vec3(bx[i].y,by[i],bx[i].w)-p; s=max(s,pr(a.xy,b.xy,sun.xy)*pr(a.yz,b.yz,sun.yz)*pr(a.zx,b.zx,sun.zx)); } return s; }\n`;
/** Spalten zu möglichst wenigen Quadern verbinden: je Höhe ein durchgehender über alle, die mindestens so hoch sind. Über Eck überlappen sie im Eckfeld, damit kein Licht durchfällt.
 *  list und Ergebnis: [x0, x1, z0, z1, Höhe] */
export function boxes(list) {
  const out = [], near = (a, b) => Math.abs(a - b) < .02;
  for (const y of [...new Set(list.map(q => q[4]))]) { let r = null, last = null; for (const q of list) { if (q[4] < y - .001) { r = last = null; continue; } if (r && near(q[2], r[2]) && near(q[3], r[3]) && near(q[0], r[1])) r[1] = q[1]; else if (r && near(q[0], last[0]) && near(q[1], last[1]) && near(q[2], last[3])) { if (near(r[0], q[0])) r[3] = q[3]; else out.push(r = [q[0], q[1], last[2], q[3], y]); } else out.push(r = [...q.slice(0, 4), y]); last = q; } }
  // Sehr zerklüftete Möbel: Was am wenigsten Umriss ausmacht, fällt weg
  while (out.length > CASTS) { let low = 0, least = 1e9; out.forEach((q, i) => { const under = Math.max(0, ...out.filter(o => o !== q && o[4] < q[4] && o[0] < q[0] + .02 && o[1] > q[1] - .02).map(o => o[4])), a = (q[1] - q[0] + q[3] - q[2]) * (q[4] - under); if (a < least) { least = a; low = i; } }); out.splice(low, 1); }
  return out;
}
