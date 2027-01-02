import * as THREE from 'three';

// Small pictures of 3D models for the pages and cards, drawn with the game's own renderer.

const RIGS = new Map(); // size -> what it takes to draw at that size

/** Linear 0..255 to sRGB 0..255 (render targets are linear). */
const LUT = Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055));
});

/** A picture (data URL) of one object on nothing, `size` wide, seen from `tilt` above. It is taken into a scene of its own: hand over something not in use. */
export function snap(renderer, obj, { tilt = 0.85, fill = 1.08, size = 80 } = {}) {
  const S = size * 2;
  let rig = RIGS.get(size);
  if (!rig) {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a6d8, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(-1.2, 3, 2);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 50);
    const target = new THREE.WebGLRenderTarget(S, S);
    const canvas = document.createElement('canvas');
    canvas.width = S; canvas.height = S;
    const small = document.createElement('canvas');
    small.width = S / 2; small.height = S / 2;
    rig = { scene, camera, target, canvas, small, pixels: new Uint8Array(S * S * 4) };
    RIGS.set(size, rig);
  }
  const { scene, camera, target, canvas, small, pixels } = rig;
  scene.add(obj);
  const box = new THREE.Box3().setFromObject(obj);
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const dist = (sphere.radius * fill) / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2));
  const dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.lookAt(sphere.center);

  const prevTarget = renderer.getRenderTarget();
  const prevColor = renderer.getClearColor(new THREE.Color());
  const prevAlpha = renderer.getClearAlpha();
  const prevShadow = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(target, 0, 0, S, S, pixels);
  renderer.setRenderTarget(prevTarget);
  renderer.setClearColor(prevColor, prevAlpha);
  renderer.shadowMap.enabled = prevShadow;
  scene.remove(obj);

  // Flip vertically and convert to sRGB, then shrink by half for smooth edges.
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const si = ((S - 1 - y) * S + x) * 4, di = (y * S + x) * 4;
      const al = pixels[si + 3];
      img.data[di] = LUT[pixels[si]];
      img.data[di + 1] = LUT[pixels[si + 1]];
      img.data[di + 2] = LUT[pixels[si + 2]];
      img.data[di + 3] = al;
    }
  }
  ctx.putImageData(img, 0, 0);
  const sctx = small.getContext('2d');
  sctx.clearRect(0, 0, S / 2, S / 2);
  sctx.imageSmoothingQuality = 'high';
  sctx.drawImage(canvas, 0, 0, S / 2, S / 2);
  return small.toDataURL('image/png');
}
