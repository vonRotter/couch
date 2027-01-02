import * as THREE from 'three';
import { BaseScene } from '../core/scene.js';
import { KEYBOARD_SCHEMES } from '../core/input.js';
import { simpleGraphics } from '../core/gfx.js';
import { t } from '../core/i18n.js';
import { ProfilePicker } from '../core/profiles.js';
import { shell, view, furniture, cat, lamps, daylight } from './room/furniture.js';
import { Child } from './room/child.js';
import { CUTS } from './room/look.js';
import { Build } from './room/build.js';
import { TOYS } from './room/toys.js';
import { roomTune } from './room/room.js';

// The start screen: "Who is playing?". Everyone stands on the rug in the living room, each over their own card. Any
// keyboard, gamepad, or the mouse chooses. The last player is chosen already: [A] goes into that child's living room
// (Game.enterSolo); "New player" makes a profile, and "Play together" opens the couch for a group (Game.openTogether).

const FLOOR_Z = 3.1; // where they stand
const NOBODY = new THREE.MeshStandardMaterial({ color: 0xe9cfa6, roughness: 0.9 }); // bare wood: nobody has painted this one yet
NOBODY.userData.shared = true;

export class StartScene extends BaseScene {
  constructor(game) {
    super(game);
    this.key = null;
    this.ownMenu = true; // no pause menu here (Esc / Start do nothing)
    this.launching = false;
    // nobody plays on the start screen: the device that picks joins as that player
    for (const p of [...game.roster.players]) game.roster.leave(p);

    this.build();
    this.picker = new ProfilePicker(this, {
      className: 'start-panel',
      header: `<div class="title-logo start-logo">${t('hub.title')}</div>`,
      inputs: () => this.devices(),
      onDone: (profile, deviceId) => { this.picker = null; this.launching = true; game.enterSolo(profile, deviceId); },
      onTogether: (deviceId) => { this.picker = null; this.launching = true; game.openTogether(deviceId); },
    });
    this.figures = this.picker.cards.map((c) => this.figure(c));
    game.audio.playMusic(roomTune(new Date().getHours()));
  }

  /** Every keyboard scheme and every connected gamepad can steer the picker. */
  devices() {
    const out = KEYBOARD_SCHEMES.map((s) => ({ d: this.game.input.get(s.id), id: s.id }));
    for (let i = 0; i < 4; i++) {
      const d = this.game.input.get(`gp${i}`);
      if (d?.connected) out.push({ d, id: d.id });
    }
    return out;
  }

  build() {
    const s = this.scene, now = new Date(), F = furniture(), { g, window: W } = shell();
    const sky = view(W, now.getHours() + now.getMinutes() / 60, now.getMonth()), kitty = cat();
    s.background = new THREE.Color(0x2a1c1a);
    kitty.position.set(-3.9, 0.72, -4.75); // on the window seat
    kitty.rotation.y = 0.5;
    this.lamps = lamps();
    s.add(g, sky.mesh, F.g, F.b.mesh(), kitty, this.lamps.g);
    daylight(s, sky.day, simpleGraphics());
    this.camera.fov = 30;
    this.camera.updateProjectionMatrix();
  }

  /** Who stands over a card: the child, an unpainted doll for somebody new, or the two controllers on their stool. */
  figure(c) {
    const f = { ...c, group: new THREE.Group(), hop: 0 };
    if (c.together) {
      const pads = TOYS.find((q) => q.id === 'pads').make();
      pads.g.position.y = 0.62; pads.g.rotation.y = Math.PI / 2; pads.g.scale.setScalar(1.5);
      f.pads = pads;
      f.group.add(new Build().cyl(0.52, 0.46, 0.16, 0xd86a5c, 0, 0.44).cyl(0.42, 0.42, 0.06, 0x8a5a36, 0, 0.38).cyl(0.05, 0.06, 0.4, 0x8a5a36, -0.28, 0, 0.16).cyl(0.05, 0.06, 0.4, 0x8a5a36, 0.28, 0, 0.16).cyl(0.05, 0.06, 0.4, 0x8a5a36, 0, 0, -0.3).mesh(), pads.g);
    } else {
      f.child = new Child(c.prof || { id: 'new', hat: 0, look: { cut: CUTS.indexOf('none') } });
      if (c.isNew) f.child.group.traverse((o) => { if (o.isMesh) { o.material = NOBODY; } });
      f.group.add(f.child.group);
    }
    this.scene.add(f.group);
    return f;
  }

  /** Put everyone right over their card, and the camera far enough away for all of them. */
  line() {
    const cards = this.picker?.el?.querySelectorAll('.prof-card') || [], w = window.innerWidth, h = window.innerHeight, v = new THREE.Vector3();
    const back = Math.max(8.5, this.figures.length * 1.16 / (2 * Math.tan(THREE.MathUtils.degToRad(15)) * (w / h)));
    this.camera.clearViewOffset();
    this.camera.position.set(-1.6, 1.5 + back * 0.05, FLOOR_Z + back);
    this.camera.lookAt(-1.6, 1.02 + back * 0.03, FLOOR_Z);
    this.camera.updateMatrixWorld();
    const from = this.camera.position;
    this.figures.forEach((f, i) => {
      const r = cards[i]?.getBoundingClientRect();
      if (!r) return;
      // the point on the line FLOOR_Z that is seen over the middle of the card
      v.set(((r.left + r.right) / w) - 1, 0, 0.5).unproject(this.camera).sub(from);
      f.group.position.set(from.x + v.x * ((FLOOR_Z - from.z) / v.z), 0, FLOOR_Z);
    });
    // the picture moved up or down until they stand just over the cards, in a window of any shape
    const top = Math.min(...[...cards].map((c) => c.getBoundingClientRect().top)), feet = (1 - v.set(-1.6, 0, FLOOR_Z).project(this.camera).y) / 2 * h;
    this.camera.setViewOffset(w, h, 0, feet - top + 16, w, h);
    this.lined = `${w}x${h}`;
  }

  resize(w, h) {
    super.resize(w, h);
    this.lined = '';
  }

  update(dt) {
    this.picker?.update(dt);
    const cur = this.picker?.current;
    if (cur && this.lined !== `${window.innerWidth}x${window.innerHeight}`) this.line();
    for (const f of this.figures) {
      const on = !!cur && (f.prof ? cur.together || cur.prof?.id === f.prof.id : f.together ? !!cur.together : !!cur.isNew);
      f.hop = on ? (f.hop + dt * 5.5) % Math.PI : Math.max(0, f.hop - dt * 4);
      f.step = (f.step || 0) + ((on ? 1 : 0) - (f.step || 0)) * Math.min(1, dt * 8);
      if (f.pads) { f.pads.live(dt, f.step, this.time); continue; }
      f.child.update(dt, 0);
      f.child.group.position.y = on && f.prof ? Math.abs(Math.sin(f.hop)) * 0.24 : 0;
      f.child.arms[1].rotation.z = 0.22 + f.step * (2.35 + Math.sin(this.time * 9) * 0.25); // a wave
    }
  }

  idle(dt) { for (const f of this.figures) f.child?.update(dt, 0); }

  render(r) {
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.render(this.scene, this.camera);
    r.toneMapping = THREE.NoToneMapping;
    r.toneMappingExposure = 1;
  }
}
