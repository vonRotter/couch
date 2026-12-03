import * as THREE from 'three';
import { calmOn } from '../../core/assist.js';
import { GLOW, markGlow, glowBlend } from '../../core/gfx.js';
import { rimOf, RIM } from './gfxlook.js';

// The graphics looks in the dive (the underwater round; core/gfx.js has the switches and the post-processing).
//   glow  - glow and colour: at night and in the glow cave the glowing critters, the plankton, the crabs' help
//           bubbles, the family spot and the cave's crystals glow softly (the bloom picks up only what carries the
//           glow mark); a colour grade by depth (warm, bright shallows; a cool, deep blue) and a cool night
//   life  - a living world: the surface ripples and its light lines, drifting specks in the water, a stronger sway
//           of kelp, sea grass and anemones, the boat bobbing (divesea.js reads the switch)
//   light - softer light: caustics dancing on the sand in the shallows (divesea.js) and a faint rim of light on the
//           diver (the sky's colour from above)
//   mini  - the miniature look, focused on the diver (the HUD is page text and is never blurred)
// Simple graphics: none of these, the dive draws straight to the screen with a cheaper sea (divesea.js).

// [depth (m), [r, g, b] tint, saturation]
const GRADE = [[0, [1.03, 1.02, 0.96], 1.1], [8, [1.0, 1.02, 1.0], 1.08], [18, [0.96, 1.0, 1.05], 1.04], [30, [0.92, 0.98, 1.1], 1.0]];
const NIGHT_GRADE = { tint: [0.9, 0.97, 1.12], sat: 1.04 };

function gradeAt(depth) {
  let i = 0;
  while (i < GRADE.length - 2 && GRADE[i + 1][0] <= depth) i++;
  const [d0, a, sa] = GRADE[i], [d1, b, sb] = GRADE[i + 1];
  const k = THREE.MathUtils.clamp((depth - d0) / (d1 - d0), 0, 1);
  return { tint: a.map((v, c) => v + (b[c] - v) * k), sat: sa + (sb - sa) * k };
}

const _v = new THREE.Vector3();

/**
 * The glow mark on a see-through material (core/gfx.js glowBlend), keeping an additive one additive (the halos and
 * the plankton add their light: they stay that way, and their alpha is taken off what is behind, the mark).
 */
function blendMark(m, on) {
  if (m.userData.addWas === undefined && m.blending !== THREE.AdditiveBlending) { glowBlend(m, on); return; }
  if (on) {
    if (m.userData.addWas === undefined) m.userData.addWas = m.blending;
    Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.ReverseSubtractEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  } else if (m.userData.addWas !== undefined) {
    m.blending = m.userData.addWas;
    delete m.userData.addWas;
  }
}

export class DiveLook {
  constructor(host) {
    this.host = host;
    this.gfx = host.game.gfx;
    this.rimmed = [];
    this.tilt = 0;
  }

  /** The glowing things now: { opaque: [materials], blend: [see-through materials] }. */
  glowMats() {
    const H = this.host, opaque = new Set(), blend = new Set();
    const add = (m) => { if (!m) return; (m.transparent || m.blending === THREE.AdditiveBlending ? blend : opaque).add(m); };
    for (const h of H.night.halos) add(h.userData.halo?.material); // (the soft halo, not its white core: that would flare)
    if (H.night.plankMat) blend.add(H.night.plankMat);
    for (const j of H.jellies || []) j.g.traverse((o) => o.isMesh && o.renderOrder >= 20 && add(o.material));
    for (const o of H.crabs?.list || []) o.spot?.traverse((q) => q.isMesh && add(q.material));
    H.crystals?.traverse((o) => o.isMesh && add(o.material));
    return { opaque: [...opaque], blend: [...blend] };
  }

  setRim(on) {
    const g = this.host.diver?.ch.group;
    if (!on) { for (const [o, m] of this.rimmed) if (o.material?.userData?.rimOf) o.material = m; this.rimmed = []; return; }
    if (this.rimmed.length || !g) return;
    g.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || !o.material?.isMeshToonMaterial || o.material.transparent) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y) < 0.12) return; // (eyes, buttons)
      this.rimmed.push([o, o.material]);
      o.material = rimOf(o.material);
    });
  }

  update(dt) {
    const on = this.gfx.on, H = this.host;
    this.setRim(on.light);
    const want = on.mini && !H.ending && !H.game.contrastOn ? 1 : 0;
    this.tilt = on.mini ? this.tilt + (want - this.tilt) * Math.min(1, dt * 6) : 0;
  }

  frameLook() {
    const H = this.host, D = H.diver;
    const depth = Math.max(0, -H.camera.position.y);
    let g = gradeAt(depth);
    const dark = H.night.cur ?? H.night.dark;
    if (dark > 0) g = { tint: g.tint.map((v, i) => v + (NIGHT_GRADE.tint[i] - v) * dark), sat: g.sat + (NIGHT_GRADE.sat - g.sat) * dark };
    _v.set(D.x, D.y, 0).project(H.camera);
    const focus = THREE.MathUtils.clamp((_v.y + 1) / 2, 0.2, 0.8);
    // the glow: only where it is dark (by day there is little to glow: the bloom is off and costs nothing)
    return { tint: g.tint, sat: g.sat, bloom: THREE.MathUtils.clamp(dark * 0.8, 0, 0.75), tilt: this.tilt, focus };
  }

  render(renderer) {
    const H = this.host, on = this.gfx.on;
    let G = null;
    const look = this.frameLook();
    if (on.glow && look.bloom > 0.01) {
      G = this.glowMats();
      for (const m of G.opaque) markGlow(m, 'always');
      for (const m of G.blend) blendMark(m, true);
      GLOW.always.value = calmOn() ? 0.8 : 1;
    }
    // the rim: the light from above, faint
    const rim = RIM.uRim.value, rimCol = RIM.uRimColor.value.clone();
    if (on.light) { RIM.uRim.value = 0.26 * (1 - 0.6 * (look.bloom)); RIM.uRimColor.value.copy(H.hemi.color); }
    try {
      this.gfx.render(H.scene, H.camera, look);
    } finally {
      GLOW.always.value = 0;
      if (G) for (const m of G.blend) blendMark(m, false);
      RIM.uRim.value = rim; RIM.uRimColor.value.copy(rimCol);
    }
    void renderer;
  }

  dispose() { this.setRim(false); }
}
