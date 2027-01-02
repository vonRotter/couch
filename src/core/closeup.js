import * as THREE from 'three';
import { shakeScale } from './assist.js';

// The camera over a pitch for everybody on one couch: it comes closer when those who matter are near each other, and goes
// back when they spread out. With "Calm screen" on it stays where it is.

const clamp = THREE.MathUtils.clamp, _v = new THREE.Vector3();

/**
 * who: [{ x, z }] to keep in view, or null for all of the pitch. f: { hx, hz } half the pitch. base: where the camera
 * stands when it sees everything. closest: how much of the pitch it always shows. pad: room round those in view.
 */
export function closeUp(scene, who, f, dt, { base = scene.camBase, closest = 0.66, pad = [6, 4], lean = 0 } = {}) {
  const C = (scene.cam ||= { k: 1, x: 0, z: 0 });
  let k = 1, x = lean, z = 0;
  if (who?.length && shakeScale() > 0) {
    const xs = who.map((o) => o.x), zs = who.map((o) => o.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    k = clamp(Math.max(((x1 - x0) / 2 + pad[0]) / f.hx, ((z1 - z0) / 2 + pad[1]) / f.hz), closest, 1);
    x = clamp((x0 + x1) / 2, -f.hx * (1 - k), f.hx * (1 - k));
    z = clamp((z0 + z1) / 2, -f.hz * (1 - k), f.hz * (1 - k) * 1.3);
  }
  const s = Math.min(1, dt * (k > C.k ? 2.6 : 1.1)), m = Math.min(1, dt * 2); // (away quickly, closer slowly)
  C.k += (k - C.k) * s; C.x += (x - C.x) * m; C.z += (z - C.z) * m;
  const cam = scene.camera, shake = scene.shake > 0 ? (scene.shake -= dt) * shakeScale() : 0;
  cam.position.copy(base).multiplyScalar(C.k).add(_v.set(C.x + (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, C.z));
  cam.lookAt(C.x, 0, C.z + C.k);
}
