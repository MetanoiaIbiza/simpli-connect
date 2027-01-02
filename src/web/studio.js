// Umgebungslicht: ein Fotostudio aus Lichtflächen, bei Nacht oder bei Tag
import * as THREE from 'three';
export function studio(pm, day) {
  const s = new THREE.Scene(), g = new THREE.PlaneGeometry(1, 1);
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(day ? .62 : .035), side: THREE.BackSide })));
  const lamp = (x, y, z, w, h, i, c = '#fff') => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, 1); m.lookAt(0, .3, 0); s.add(m); };
  lamp(0, 7, .5, 7, 4, day ? 5 : 5.2); lamp(-7, 3, 3, 2.2, 6, day ? 3 : 5, '#fff3dd'); lamp(7, 2.4, 2, 1.1, 6, day ? 2 : 4.2, '#dfe9ff');
  lamp(-2.2, 3.2, 8, 4.5, 2.6, day ? 2.2 : 2.3); lamp(4, 1.2, 8, .5, 5, 3); lamp(0, 2.5, -8, 9, .8, 3, '#cfdcff'); lamp(0, -5, 0, 9, 9, day ? .5 : .03);
  return pm.fromScene(s, .012, .1, 60).texture;
}
