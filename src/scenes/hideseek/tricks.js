import * as THREE from 'three';
import { COLORS, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { skyTexture } from '../../core/world.js';
import { PLACES, onTrack, trainAt } from './places.js';

// Hide & Seek's places, one per round, and the tricks: the seeker listens (hot or cold), hiders whistle for a point,
// found players make a decoy wobble, a wrong guess costs time, and a grumble detective seeks when you play alone.

addStrings({
  en: {
    'hideseek.place.garden': 'The Garden', 'hideseek.place.toys': 'The Toy Room', 'hideseek.place.museum': 'The Museum at Night',
    'hideseek.prop.teddy': 'teddy', 'hideseek.prop.blocks': 'blocks', 'hideseek.prop.ball': 'ball', 'hideseek.prop.robot': 'robot', 'hideseek.prop.drum': 'drum',
    'hideseek.prop.vase': 'vase', 'hideseek.prop.bust': 'statue', 'hideseek.prop.helmet': 'helmet', 'hideseek.prop.globe': 'globe', 'hideseek.prop.chest': 'treasure chest',
    'hideseek.tip.garden': 'A wrong guess costs {n} seconds. [B]: listen', 'hideseek.tip.toys': 'Everything near the train shakes. Move while it passes!', 'hideseek.tip.museum': 'It is dark outside the lantern\'s light.',
    'hideseek.cost': '−{n} s', 'hideseek.hot': 'HOT!', 'hideseek.warm': 'Warm', 'hideseek.cold': 'Cold',
    'hideseek.whistle': '+1', 'hideseek.whistleTip': '[C]: whistle for a point, but the seeker hears where. You may move, slowly.',
    'hideseek.trick': 'Found? Press [A] to shake a prop and fool the seeker!',
    'hideseek.detective': 'Detective Grumble', 'hideseek.youHide': 'Your turn to hide!', 'hideseek.nose': 'He never checks the same prop twice.',
    'hideseek.soloWin': 'Master of hide and seek!', 'hideseek.whistles': '{n}× whistle',
  },
  no: {
    'hideseek.place.garden': 'Hagen', 'hideseek.place.toys': 'Lekerommet', 'hideseek.place.museum': 'Museet om natta',
    'hideseek.prop.teddy': 'bamse', 'hideseek.prop.blocks': 'klosser', 'hideseek.prop.ball': 'ball', 'hideseek.prop.robot': 'robot', 'hideseek.prop.drum': 'tromme',
    'hideseek.prop.vase': 'vase', 'hideseek.prop.bust': 'statue', 'hideseek.prop.helmet': 'hjelm', 'hideseek.prop.globe': 'globus', 'hideseek.prop.chest': 'skattekiste',
    'hideseek.tip.garden': 'Feil gjetning koster {n} sekunder. [B]: lytt', 'hideseek.tip.toys': 'Alt i nærheten av toget rister. Flytt deg mens det kjører forbi!', 'hideseek.tip.museum': 'Det er mørkt utenfor lyset fra lykta.',
    'hideseek.cost': '−{n} s', 'hideseek.hot': 'TAMPEN BRENNER!', 'hideseek.warm': 'Lunkent', 'hideseek.cold': 'Kaldt',
    'hideseek.whistle': '+1', 'hideseek.whistleTip': '[C]: plystre for et poeng, men leteren hører hvor. Du kan flytte deg, sakte.',
    'hideseek.trick': 'Funnet? Trykk [A] for å riste en ting og lure leteren!',
    'hideseek.detective': 'Detektiv Grumling', 'hideseek.youHide': 'Din tur til å gjemme deg!', 'hideseek.nose': 'Han sjekker aldri den samme tingen to ganger.',
    'hideseek.soloWin': 'Mester i gjemsel!', 'hideseek.whistles': '{n}× plystring',
  },
});

export const WRONG_COST = 2, LISTEN_CD = 7, WHISTLE_CD = 5, TRICK_CD = 3;
const HOT = [[3, 'hot', '#ff3b3b'], [6.5, 'warm', '#ff8c42'], [99, 'cold', '#3a86ff']];

export const Tricks = {
  /** Takes down the old place and builds the one for this round. */
  setPlace(i) {
    const place = PLACES[i % PLACES.length];
    if (this.place !== place) {
      if (this.placeGroup) { this.scene.remove(this.placeGroup); }
      this.place = place;
      this.placeGroup = new THREE.Group();
      this.scene.add(this.placeGroup);
      place.build(this.placeGroup, this.live = {});
      this.scene.background?.dispose?.();
      this.scene.background = skyTexture(...place.sky);
      this.lights.hemi.intensity = place.dark ? 0.62 : 1.5;
      this.lights.hemi.color.set(place.dark ? 0x9fb0ff : 0xffffff);
      this.lights.hemi.groundColor.set(place.key === 'garden' ? 0x9ad48a : place.dark ? 0x2a2a5a : 0xffe0c0);
      this.lights.sun.intensity = place.dark ? 0.28 : 1.9;
    }
    for (const d of this.decoys || []) this.scene.remove(d.g);
    this.buildDecoys();
    for (const e of this.ents || []) this.dressEnt(e);
  },

  // ---------- the train ----------

  updateTrain() {
    const cars = this.live.train;
    if (!cars) return;
    this.trainPos = trainAt(this.time);
    cars.forEach((g, i) => { const c = this.trainPos[i]; g.position.set(c.x, Math.abs(Math.sin(this.time * 14 + i)) * 0.03, c.z); g.rotation.y = c.yaw; });
    if (Math.floor(this.time * 3) !== this.puffAt) { this.puffAt = Math.floor(this.time * 3); const c = this.trainPos[0]; this.puffs.burst(new THREE.Vector3(c.x, 1.3, c.z), COLORS.white, { count: 1, size: 0.26, life: 0.9, up: 1.2, gravity: -0.5 }); }
    if (this.state !== 'play' || (this.phase !== 'hide' && this.phase !== 'seek')) return;
    for (const e of this.ents) {
      if (e.role === 'out' || e.reveal >= 0 || !this.trainPos.some((c) => Math.hypot(c.x - e.x, c.z - e.z) < 0.85)) continue;
      const o = onTrack(e.x, e.z), s = o.off < 0 ? -1 : 1, n = Math.hypot(o.x - 1.4, o.z - 0.5) || 1; // off the track, to the side they came from
      e.x = o.x + ((o.x - 1.4) / n) * s * 1.15; e.z = o.z + ((o.z - 0.5) / n) * s * 1.15;
      e.vx = e.vz = 0; e.vy = 4;
      if (e.role === 'seeker') e.stun = Math.max(e.stun, 0.6);
      this.game.audio.play('boing');
      this.puffs.burst(new THREE.Vector3(e.x, 0.5, e.z), COLORS.white, { count: 8, size: 0.3, life: 0.4 });
    }
  },

  /** How much the passing train shakes something here, 0 to 1. */
  shakeAt(x, z) {
    if (!this.live?.train || !this.trainPos) return 0;
    return Math.max(0, ...this.trainPos.map((c) => 1 - Math.hypot(c.x - x, c.z - z) / 2.6));
  },

  // ---------- the lantern ----------

  updateLantern() {
    if (!this.lantern) { this.lantern = new THREE.PointLight(0xffd9a0, 0, 9, 1.1); this.scene.add(this.lantern); this.glow = new THREE.Mesh(sharedGeo('hsGlow', () => new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.13, depthWrite: false })); this.scene.add(this.glow); }
    const on = !!this.place.dark && (this.phase === 'seek' || this.phase === 'reveal') && this.seeker;
    this.lantern.intensity = on ? 15 : 0;
    this.glow.visible = !!on;
    if (!on) return;
    const s = this.seeker, yaw = s.body.yaw;
    this.lantern.position.set(s.x + Math.sin(yaw) * 0.9, 2.2, s.z + Math.cos(yaw) * 0.9);
    this.glow.position.set(this.lantern.position.x, 0.05, this.lantern.position.z);
    this.glow.scale.setScalar(4.4 + Math.sin(this.time * 7) * 0.04);
  },

  // ---------- the seeker listens, hiders whistle, the found ones fool ----------

  hiddenOnes() { return this.ents.filter((e) => e.role === 'hider' && !e.found); },

  listen(sk) {
    if (sk.listenCd > 0) return;
    sk.listenCd = LISTEN_CD;
    const d = Math.min(...this.hiddenOnes().map((e) => Math.hypot(e.x - sk.x, e.z - sk.z))), [, word, css] = HOT.find(([m]) => d < m);
    this.ringOut(sk.x, sk.z, css, d < 3 ? 3 : 6.5);
    this.popText(t(`hideseek.${word}`), sk.x, sk.z - 0.6, css, 1.6);
    this.game.audio.play(word === 'hot' ? 'star' : word === 'warm' ? 'select' : 'bubble');
    return word;
  },

  /** A whistle: a point, and a ring that says roughly where it came from. */
  whistle(e) {
    if (e.whistleCd > 0 || e.disguise < 0) return;
    e.whistleCd = WHISTLE_CD;
    e.whistles++;
    const a = Math.random() * Math.PI * 2, r = Math.random() * 1.8, x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r;
    this.ringOut(x, z, '#ffc93c', 2.4);
    this.popText('♪', x, z, '#ff8c42', 1.4);
    this.game.audio.play('emoteWave');
    for (const o of [...this.decoys, ...this.hiddenOnes()]) if (Math.hypot(o.x - x, o.z - z) < 2.6) o.susp = Math.max(o.susp || 0, 1);
  },

  /** A found player shakes a decoy near the seeker. */
  fool(e) {
    if (e.trickCd > 0) return;
    e.trickCd = TRICK_CD;
    const near = this.decoys.filter((d) => Math.hypot(d.x - this.seeker.x, d.z - this.seeker.z) < 7), d = (near.length ? near : this.decoys)[Math.floor(Math.random() * (near.length || this.decoys.length))];
    d.wobble = 1.1;
    d.susp = Math.max(d.susp || 0, 0.8);
    this.game.audio.play('pop');
  },

  ringOut(x, z, css, size) {
    const m = new THREE.Mesh(sharedGeo('hsRing', () => new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2)), basic(new THREE.Color(css).getHex()));
    m.position.set(x, 0.06, z);
    this.scene.add(m);
    let k = 0;
    (this.popTexts ||= []).push((dt) => { k += dt / 0.8; m.scale.setScalar(0.3 + size * Math.min(1, k)); if (k < 1.25) return true; this.scene.remove(m); return false; });
  },

  wrongGuess(d) {
    if (this.seeker.bot) return; // (he is slow enough as it is)
    this.seekLeft = Math.max(0.01, this.seekLeft - WRONG_COST);
    this.popText(t('hideseek.cost', { n: WRONG_COST }), d.x, d.z + 1.3, '#ff3b5c', 1.1);
  },

  // ---------- the detective ----------

  /** What the detective does with his stick and buttons. He only knows what can be seen and heard. */
  botSeek(sk, dt) {
    const out = { x: 0, y: 0, aPressed: false, bPressed: false };
    if (this.phase !== 'seek' || sk.stun > 0) return out;
    const all = [...this.decoys.filter((d) => !d.checked), ...this.hiddenOnes()], yaw = sk.body.targetYaw;
    // a prop that shuffles looks odd, unless the train shakes everything around it
    for (const e of this.hiddenOnes()) {
      const dx = e.x - sk.x, dz = e.z - sk.z, d = Math.hypot(dx, dz), front = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1);
      if (e.speed > 0.4 && d < (this.place.dark ? 4.2 : 8) && front > 0.15 && this.shakeAt(e.x, e.z) < 0.15) e.susp = Math.min(2, (e.susp || 0) + dt * 1.6);
    }
    for (const o of all) o.susp = Math.max(0, (o.susp || 0) - dt * 0.09);
    sk.think -= dt;
    const loud = all.reduce((b, o) => (o.susp > (b?.susp || 0.55) ? o : b), null);
    if (sk.goal && (sk.goal.checked || sk.goal.found || sk.goalT > 6)) sk.goal = null;
    if (loud && loud !== sk.goal && (!sk.goal || loud.susp > (sk.goal.susp || 0) + 0.4)) { sk.goal = loud; sk.goalT = 0; sk.think = Math.max(sk.think, 0.35); }
    if (!sk.goal) {
      // Otherwise the nearest prop he has not looked at. A prop on a spot he has cleared does not interest him.
      const fresh = all.filter((o) => !(o.p && this.cleared.some((c) => Math.hypot(c.x - o.x, c.z - o.z) < 1.5)));
      sk.goal = (fresh.length ? fresh : all).map((o) => ({ o, w: Math.hypot(o.x - sk.x, o.z - sk.z) + Math.random() * 3 })).sort((a, b) => a.w - b.w)[0]?.o || null;
      sk.goalT = 0;
      sk.think = 0.25 + Math.random() * 0.4;
    }
    const g = sk.goal;
    if (!g || sk.think > 0) return out;
    sk.goalT += dt;
    let dx = g.x - sk.x, dz = g.z - sk.z;
    const d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    if (d > 1.2) {
      // around things in the way: when he gets nowhere, he goes sideways for a moment
      sk.slow = sk.speed < 1.2 ? (sk.slow || 0) + dt : 0;
      if (sk.slow > 0.3) { sk.slow = 0; sk.sideT = 0.55; sk.side = Math.random() < 0.5 ? 1 : -1; }
      if (sk.sideT > 0) { sk.sideT -= dt; const q = dx; dx = -dz * sk.side + dx * 0.25; dz = q * sk.side + dz * 0.25; }
      out.x = dx * 0.92; out.y = -dz * 0.92;
    } else { out.x = dx * 0.25; out.y = -dz * 0.25; }
    const aim = this.aimTarget(sk);
    if (aim && (aim.obj.decoy || aim.obj.ent) === g && d < 1.75) out.aPressed = true;
    return out;
  },

  /** Solo: found everybody in both seeking rounds and stayed hidden in both others: five stars. */
  soloStars(me) { return 2 + (me.foundAll || 0) + (me.safes || 0) >= 6 ? 5 : Math.min(4, 2 + (me.foundAll || 0) + (me.safes || 0)); },
};
