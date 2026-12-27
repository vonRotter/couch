import * as THREE from 'three';
import { BaseScene } from '../../core/scene.js';
import { setPadLayout } from '../../core/input.js';
import { Character } from '../../core/character.js';
import { toon, basic } from '../../core/palette.js';
import { seeded } from '../../core/world.js';
import { t, tFor, cap } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import './strings.js';
import './strings2.js';
import './strings9.js';
import { loadIsland, give, now, hourOf } from './save.js';
import { seasonOf } from './calendar.js';
import { ITEMS, setPictures, icon } from './items.js';
import { FISH, SEA, seaModel, makeFish, makeSeaThing } from './sea.js';
import { DiveNight, nightJellies } from './divenight.js';
import { DiveCrabs } from './divecrabs.js';
import { DiveFun } from './divefun.js';
import { DiveSea, REACH } from './divesea.js';
import { Swimmer } from './diveswim.js';
import { DiveLook } from './divelook.js';
import { makeTurtle, animateTurtle, makeSchool, animateSchool, makeJelly, animateJelly, swishFish } from './divecreatures.js';
import { thumb } from './thumbs.js';
import { injectHudStyle } from './hud.js';
import { mesh, box, cyl, sph, cone, ico } from './models.js';
import { ToastQueue } from './toasts.js';

// Diving (a Dave the Diver style loop) from the dive boat. A 2.5D side view: swim with the stick, catch
// gentle sea critters in a bubble net ([B] with nothing to pick up), pick up seaweed, clams and treasure ([B]). The air meter never
// punishes: when it runs out, Grumbleton pulls you up and you keep everything. Swim up and climb into
// the boat to end early. Deeper zones open with flippers (strong current) and the big air tank.
// The owner's update: the dive follows the island's clock (evening dives are dim, night dives dark, with a
// headlight or the sea lamp's big circle, and glowing critters that only come out at night: divenight.js),
// and crabs and lobsters are friends to wave to and help, never caught (divecrabs.js).

const SURFACE = 0;
const X_MIN = -46, X_MAX = 62;
const CAVE_X = 46; // the glow cave behind the east reef (needs the sea lamp)
const CURRENT_Y = -10.5, DEEP_Y = -22.5;
const SCHOOL_AT = new THREE.Vector3(20, -4, -4);
const CAM_EDGE = 7.5; // the camera stays this far inside the two rock ends
function sharedCrystal() { return new THREE.OctahedronGeometry(0.4, 0); }
const sstep = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** The sea floor height at x: sunny shelf, coral reef slope, deep trench in the middle. */
export function floorY(x) {
  const ax = Math.abs(x);
  let y = -8.5 + Math.sin(x * 0.21) * 0.7 + Math.sin(x * 0.07 + 1) * 1.1;
  y = y + (-20 + Math.sin(x * 0.5) * 0.8 - y) * sstep(18, 12, ax);
  y = y + (-32 + Math.sin(x * 0.9) * 0.4 - y) * sstep(7.5, 4, ax);
  return y;
}
const zoneOf = (y) => (y > -10 ? 1 : y > -22 ? 2 : 3);

// the water's colours by depth (m): [depth, the water, looking up, looking down, the sky light]
const WATER = [[0, 0x55d6e6, 0xe4feff, 0x1f7fb8, 0xd8fbff], [6, 0x38bfe0, 0xc8f6ff, 0x16609e, 0xcff4ff], [14, 0x2288cc, 0x7fd0f0, 0x0d3f7a, 0xa8d8ff],
  [24, 0x10498c, 0x3a8ac8, 0x062456, 0x7aa8e8], [34, 0x0a2a60, 0x1d5a9a, 0x03122e, 0x5a80c8]].map(([d, ...c]) => [d, ...c.map((h) => new THREE.Color(h))]);
const CAVE_WATER = new THREE.Color(0x0a1430);
function waterAt(depth) {
  let i = 0;
  while (i < WATER.length - 2 && WATER[i + 1][0] <= depth) i++;
  const a = WATER[i], b = WATER[i + 1], k = THREE.MathUtils.clamp((depth - a[0]) / (b[0] - a[0]), 0, 1);
  const L = (j) => a[j].clone().lerp(b[j], k);
  return { col: L(1), up: L(2), down: L(3), sky: L(4) };
}

// What lives where: [id, count, zone, onFloor, seasons, night]
// (seasons: the seasons a critter shows up in, milestone B3; night: only on night dives, with a glow color)
const CRITTERS = [['shrimp', 5, 1, false], ['bream', 4, 2, false], ['squid', 2, 3, false], ['octopus', 1, 3, true],
  ['seahorse', 3, 1, false, ['spring', 'summer']],
  ['lanternfish', 2, 3, false, null, 0x8ff0ff], ['moonJelly', 3, 2, false, null, 0xc9a8ff], ['glowShrimp', 4, 1, false, null, 0x8ff0ff]];
const CHESTS = [{ x: -30, zone: 1, coins: 20, item: 'oldcoin' }, { x: 9.5, zone: 2, coins: 50, item: 'pearl' }, { x: -1.5, zone: 3, coins: 120, item: 'goldcup' }, { x: 57, zone: 4, coins: 150, item: 'crystalShell' }];

const CSS = `
.dv-air { left: 50%; top: 1.4vh; transform: translateX(-50%); width: min(420px, 50vw); display: flex; align-items: center; gap: 10px; font-weight: 700; color: #fff; paint-order: stroke fill; -webkit-text-stroke: .2em #2b2340; font-size: clamp(14px, 1.4vw, 22px); }
.dv-air .bar { flex: 1; height: 22px; border-radius: 999px; background: rgba(43,35,64,.6); border: 3px solid #fff; overflow: hidden; }
.dv-air .bar i { display: block; height: 100%; background: linear-gradient(#8ff0ff, #3fb8e8); }
.dv-air.low .bar i { background: linear-gradient(#ffb0b0, #ff5d73); animation: isl-blink .6s infinite; }
/* what is going on: the race's ring, the gulper's laughs (divefun.js) */
.dv-fun { left: 50%; top: calc(1.4vh + 38px); transform: translateX(-50%); font-weight: 700; color: #fff; paint-order: stroke fill; -webkit-text-stroke: .2em #2b2340; font-size: clamp(16px, 1.7vw, 28px); }
.dv-race { position: relative; width: min(460px, 56vw); height: 12px; margin-top: 12px; border-radius: 999px; background: rgba(43,35,64,.6); border: 3px solid #fff; -webkit-text-stroke: 0; }
.dv-race i { position: absolute; top: 50%; width: 9px; height: 9px; margin: -4.5px; border-radius: 50%; background: rgba(255,255,255,.55); }
.dv-race i.on { background: #ffd23f; } .dv-race i.no { background: #ff5d73; }
.dv-race b { position: absolute; top: 50%; transform: translate(-50%, -50%); }
.dv-race .her { font-size: 26px; margin-top: -3px; transform: translate(-50%, -50%) scaleX(-1); }
.dv-race .me { width: 20px; height: 20px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 0 0 2px #2b2340; }
.dv-haul { right: 1.2vw; top: 1.2vh; display: flex; flex-wrap: wrap; gap: 6px; max-width: 34vw; justify-content: flex-end; }
.dv-haul div { display: flex; align-items: center; gap: 2px; background: rgba(255,255,255,.9); border-radius: 999px; padding: 2px 10px 2px 4px; font-weight: 700; font-size: clamp(13px, 1.2vw, 18px); }
.dv-haul img, .dv-haul svg { width: 1.9em; height: 1.9em; }
`;

export class DiveScene extends BaseScene {
  constructor(game) {
    super(game);
    this.toasts = new ToastQueue(game.ui);
    this.key = 'dive';
    this.ownMenu = true; // Start / Esc: the game's pause (freezePause), [C] goes up early
    this.padLayout = 'island'; // the island's gamepad buttons: A kick, X pick up / net, B swim up (input.js)
    setPadLayout('island');
    this.save = loadIsland(game.roster);
    const sea = this.save.sea;
    this.airMax = sea.tank ? 100 : 60;
    this.air = this.airMax;
    this.speed = sea.scooter ? 8.8 : sea.flippers ? 6.4 : 4.6;
    this.camera.fov = 45;
    this.camera.updateProjectionMatrix();
    this.rand = seeded(1000 + (sea.dives || 0) * 7919);
    this.haul = new Map();
    this.coins = 0;
    this.ending = null;
    this.surfaceT = 0;
    this.netCd = 0;
    this.bubbles = [];
    this.warnT = 0;
    setPictures((id) => this.picture(id));
    this.hour = hourOf(); // the island's clock: evening and night dives are dark
    this.crabsHelped = 0;

    this.scene.background = new THREE.Color(0x4cb8e8);
    this.scene.fog = new THREE.Fog(0x4cb8e8, 14, 46);
    this.hemi = new THREE.HemisphereLight(0xcff4ff, 0x2a4a7a, 1.6);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.4);
    this.sun.position.set(-6, 30, 12);
    this.scene.add(this.hemi, this.sun);

    this.night = new DiveNight(this, this.hour);
    this.buildSea();
    this.buildCave();
    this.spawnThings();
    this.crabs = new DiveCrabs(this, floorY);
    this.buildDiver();
    this.fun = new DiveFun(this, floorY); // the turtle's race, the ink thief, the gulper, air bubbles (divefun.js)
    this.buildHud();
    this.look = new DiveLook(this); // the graphics looks (divelook.js, core/gfx.js)
    this.camPos = new THREE.Vector3(0, -1, 14);
    game.audio.playMusic('space');
    const n = this.night;
    const first = n.night ? (n.lamp ? 'dive.nightLamp' : 'dive.nightHead') : n.evening ? 'dive.evening' : 'dive.zone1';
    this.game.ui.toast(t(first), first === 'dive.zone1' ? 1800 : 3200);
  }

  picture(id) {
    return thumb(this.game.renderer, id, () => seaModel(id), FISH[id] ? { ry: -0.35 } : { rx: 0.45 });
  }

  // ---------- world ----------

  buildSea() {
    const sc = this.scene;
    // the sea's look (divesea.js): water, surface, light, floor, rocks and corals, plants, the two rock ends. It
    // has its own fixed layout (the same reef every dive); what you pick and meet is placed with this.rand as before.
    this.sea = new DiveSea(this, { xMin: X_MIN, xMax: X_MAX, caveX: CAVE_X, floorY, rand: seeded(4242) });
    this.boat = this.sea.boat;
    // kelp forests (seaweed to pick)
    this.kelps = [];
    for (let i = 0; i < 16; i++) {
      const x = i < 10 ? (this.rand() < 0.5 ? -1 : 1) * (19 + this.rand() * 25) : (this.rand() < 0.5 ? -1 : 1) * (8 + this.rand() * 8);
      const y = floorY(x);
      const k = this.sea.makeKelp(x, y - 0.05, -0.4 - this.rand() * 0.8, i);
      sc.add(k.g);
      this.kelps.push({ g: k.g, x, y, top: k.top, picked: false, ph: this.rand() * 6 });
    }
    // bubble curtains where the deeper zones start (until you have the gear)
    this.curtains = [];
    for (const [y, need, half] of [[CURRENT_Y, 'flippers', 13], [DEEP_Y, 'tank', 6.5]]) {
      if (this.save.sea[need]) continue;
      const n = 90, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { pos[i * 3] = (this.rand() * 2 - 1) * half; pos[i * 3 + 1] = y + this.rand() * 1.5; pos[i * 3 + 2] = -1 + this.rand() * 2; }
      const gm = new THREE.BufferGeometry();
      gm.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(gm, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, transparent: true, opacity: 0.8, depthWrite: false }));
      sc.add(pts);
      this.curtains.push({ pts, y, half });
    }
  }

  /** The glow cave: a rocky roof east of the shallows, dark unless you carry the sea lamp. */
  buildCave() {
    const sc = this.scene;
    // (the rock roof and the back wall are divesea.js; the crystals glow in the dark)
    const g = new THREE.Group();
    // (their own materials: the glow look marks them, and the island's crystals share the palette's)
    const crystalMats = [0x8ff0ff, 0xc9a8ff, 0xff9fd0].map((c) => { const m = toon(c, { emissive: 0x334455 }).clone(); m.userData = {}; return m; });
    for (let i = 0; i < 10; i++) {
      const x = CAVE_X + 2 + this.rand() * 14;
      const c = mesh(sharedCrystal(), crystalMats[i % 3], x, floorY(x) + 0.3, -1.5 - this.rand() * 4, false);
      c.scale.set(0.6, 1.4 + this.rand(), 0.6);
      c.rotation.z = (this.rand() - 0.5) * 0.6;
      g.add(c);
    }
    sc.add(g);
    this.crystals = g;
    // the dark doorway (until you have the sea lamp), under the roof
    this.caveDark = mesh(box(20, 10, 9), new THREE.MeshBasicMaterial({ color: 0x050a18, transparent: true, opacity: 0.9, depthWrite: false }), CAVE_X + 9.6, -8, -1.5, false);
    this.caveDark.visible = !this.save.sea.seaLamp;
    sc.add(this.caveDark);
    // (the sea lamp's light follows the diver: divenight.js)
  }

  spawnThings() {
    const sc = this.scene, r = this.rand;
    const xIn = (zone) => (zone === 1 ? (r() < 0.5 ? -1 : 1) * (19 + r() * 25) : zone === 2 ? (r() < 0.5 ? -1 : 1) * (8 + r() * 8) : (r() - 0.5) * 6);
    // clams on the floor
    this.clams = [];
    for (const [zone, n] of [[1, 5], [2, 3], [3, 2]]) {
      for (let i = 0; i < n; i++) {
        const x = xIn(zone), y = floorY(x);
        const g = makeSeaThing('clam');
        g.position.set(x, y + 0.05, 0);
        sc.add(g);
        this.clams.push({ g, x, y: y + 0.3, picked: false, pearl: r() < 0.25 });
      }
    }
    for (const x of [50, 54, 59]) {
      const y = floorY(x);
      const g = makeSeaThing('clam');
      g.position.set(x, y + 0.05, 0);
      sc.add(g);
      this.clams.push({ g, x, y: y + 0.3, picked: false, pearl: true });
    }
    // milestone B3: in the glow cave a crystal shard for the museum (every dive) and, once, an old sea chart in a bottle
    this.cavePicks = [];
    if (this.save.sea.seaLamp) {
      const shard = makeSeaThing('glowShard');
      shard.position.set(54.5, floorY(54.5) + 0.05, 0);
      sc.add(shard);
      this.cavePicks.push({ id: 'glowShard', g: shard, x: 54.5, y: floorY(54.5) + 0.4, picked: false });
      if (!this.save.isle2?.chart && !this.save.inv.some((it) => it.id === 'seaChart')) {
        const b = new THREE.Group();
        const glass = mesh(sph(0.22, 10, 8), toon(0xbff6ff, { transparent: true, opacity: 0.55 }), 0, 0.25, 0, false);
        glass.scale.set(1.8, 1, 1);
        b.add(glass, mesh(cyl(0.08, 0.08, 0.2, 8), 0x9a6440, 0.45, 0.25, 0).rotateZ(Math.PI / 2), mesh(box(0.35, 0.16, 0.16), 0xf3d9a4, 0, 0.25, 0, false));
        b.position.set(60.5, floorY(60.5) + 0.05, 0.3);
        b.rotation.z = 0.2;
        sc.add(b);
        this.cavePicks.push({ id: 'seaChart', g: b, x: 60.5, y: floorY(60.5) + 0.4, picked: false });
      }
    }
    // treasure chests
    this.chests = CHESTS.map((c) => {
      const y = floorY(c.x);
      const g = new THREE.Group();
      g.add(mesh(box(1.2, 0.7, 0.8), 0x9a6440, 0, 0.35, 0), mesh(box(1.25, 0.1, 0.85), 0xffd23f, 0, 0.5, 0, false));
      const lid = new THREE.Group();
      lid.add(mesh(cyl(0.42, 0.42, 1.2, 10, 1), 0x8a5a32, 0, 0, 0).rotateZ(Math.PI / 2));
      lid.position.set(0, 0.7, -0.05);
      g.add(lid, mesh(box(0.2, 0.25, 0.05), 0xffd23f, 0, 0.6, 0.42, false));
      g.position.set(c.x, y, 0.2);
      sc.add(g);
      return { ...c, g, lid, y: y + 0.5, open: false };
    });
    // critters
    this.critters = [];
    const season = seasonOf(now());
    for (const [id, n, zone, floor, seasons, glow] of CRITTERS) {
      if (seasons && !seasons.includes(season)) continue;
      if (glow && !this.night.night) continue; // glowing critters only come out at night
      for (let i = 0; i < n; i++) {
        const x = xIn(zone);
        const fy = floorY(x);
        const model = FISH[id] ? makeFish(id) : makeSeaThing(id);
        model.scale.multiplyScalar(id === 'shrimp' ? 1.3 : 1);
        const y = floor ? fy + 0.05 : Math.min(zone === 1 ? -1.5 : zone === 2 ? CURRENT_Y - 1 : DEEP_Y - 1, fy + 1.2 + r() * 3);
        const holder = new THREE.Group();
        holder.add(model);
        holder.position.set(x, y, 0);
        sc.add(holder);
        if (glow) this.night.addHalo(holder, glow, id === 'moonJelly' ? 0.8 : 0.55);
        this.critters.push({ id, g: holder, model, x, y, hx: x, hy: y, zone, floor, tx: x, ty: y, wait: r() * 2, dir: 1, ph: r() * 6, state: 'free' });
      }
    }
    for (const x of [51, 58]) {
      const model = makeFish('lanternfish');
      const holder = new THREE.Group();
      holder.add(model);
      const y = floorY(x) + 2;
      holder.position.set(x, y, 0);
      sc.add(holder);
      this.night.addHalo(holder, 0x8ff0ff, 0.55); // the glow cave is always dark
      this.critters.push({ id: 'lanternfish', g: holder, model, x, y, hx: x, hy: y, zone: 4, floor: false, tx: x, ty: y, wait: 1, dir: 1, ph: 0, state: 'free' });
    }
    // ambient life: a turtle, a school of little fish, jellyfish (divecreatures.js)
    this.turtle = makeTurtle();
    this.turtle.position.set(-30, -5, -3);
    this.turtleDir = 1;
    this.turtleYaw = -0.4;
    sc.add(this.turtle);
    this.school = makeSchool(r);
    this.school.position.set(20, -4, -4);
    sc.add(this.school);
    // pink jellies by day; at night glowing jellies light up the dark (divenight.js)
    this.jellies = [];
    if (this.night.night) this.jellies = nightJellies(this, this.night);
    else for (let i = 0; i < 5; i++) {
      const g = makeJelly(0xff9fd0);
      const deep = i >= 3;
      const x = deep ? (r() - 0.5) * 8 : (r() < 0.5 ? -1 : 1) * (6 + r() * 10);
      g.position.set(x, deep ? -26 - r() * 3 : -13 - r() * 5, -2.5);
      sc.add(g);
      this.jellies.push({ g, ph: r() * 6, y0: g.position.y });
    }
  }

  buildDiver() {
    const p = this.players[0];
    const ch = new Character(p?.color ?? 0x4cc9f0, { hat: 0 });
    // the diving gear and the swim stroke (diveswim.js): mask, mouthpiece, tank, arms, flippers, the scooter
    this.swim = new Swimmer(ch, this.save.sea, this.scene);
    this.scene.add(ch.group);
    this.diver = { ch, x: 0, y: -1.6, vx: 0, vy: 0, dir: 1, tilt: 0 };
  }

  // ---------- hud ----------

  buildHud() {
    injectHudStyle();
    if (!document.getElementById('dv-style')) {
      const el = document.createElement('style');
      el.id = 'dv-style';
      el.textContent = CSS;
      document.head.appendChild(el);
    }
    const root = document.createElement('div');
    root.className = 'isl-layer';
    this.game.ui.labels.appendChild(root);
    const div = (cls) => { const e = document.createElement('div'); e.className = cls; root.appendChild(e); return e; };
    this.hud = { root, air: div('dv-air'), depth: div('isl-top'), haul: div('dv-haul'), fun: div('dv-fun'), keys: div('isl-keys'), prompt: div('isl-prompt'), panel: div('isl-panel') };
    this.hud.panel.style.display = 'none';
    this.cache = {};
  }

  set(name, html) {
    if (this.cache[name] === html) return;
    this.cache[name] = html;
    this.hud[name].innerHTML = html;
  }

  updateHud() {
    const P = this.players[0];
    const k = this.air / this.airMax;
    this.hud.air.classList.toggle('low', k < 0.25);
    this.set('air', `<span>${esc(t('dive.air'))}</span><div class="bar"><i style="width:${(k * 100).toFixed(1)}%"></i></div>`);
    const depth = Math.max(0, Math.round(-this.diver.y));
    const when = this.night.night ? `🌙 ${t('dive.night')} · ` : this.night.evening ? `🌆 ${t('dive.eveningTag')} · ` : '';
    this.set('depth', `<div class="isl-pill">${esc(t('dive.depth', { n: depth }))}<small>${esc(when + t(this.diver.x > CAVE_X ? 'dive.zone4' : `dive.zone${zoneOf(this.diver.y)}`))}</small></div><div class="isl-pill"><span class="i">${icon('coin')}</span>${this.coins}</div>`);
    this.set('haul', [...this.haul.entries()].map(([id, n]) => `<div>${icon(id)}${n}</div>`).join(''));
    this.set('keys', esc(tFor(P, 'dive.keys')));
    this.set('fun', this.fun.race ? this.fun.race.hudHtml() : esc(this.fun.hud()));
  }

  // ---------- frame ----------

  bag(id, n = 1) {
    this.haul.set(id, (this.haul.get(id) || 0) + n);
  }

  update(dt) {
    // the underwater hum and bubbles (the island's sounds setting, core/audio.js setAmbience)
    if ((this.ambT = (this.ambT || 0) - dt) <= 0) { this.ambT = 0.3; this.game.audio.setAmbience({ under: 1 }, { level: this.save.sound?.amb === false ? 0 : 1 }); }
    const P = this.players[0];
    const inp = P ? this.input(P) : null;
    this.toasts.update(dt, this.ending === 'summary');
    if (this.ending === 'summary') {
      this.updateSummary(inp);
      this.animate(dt);
      return;
    }
    const D = this.diver;
    if (inp?.cPressed) { if (!this.ending) this.ascend('early'); } // (Esc and Start pause: freezePause)
    // air
    if (!this.ending) {
      if (!this.fun.racing) this.air = Math.max(0, this.air - dt); // (a race never costs you the dive)
      if (this.air < this.airMax * 0.25 && !this.lowWarned) { this.lowWarned = true; this.game.ui.toast(t('dive.lowAir'), 2000); this.game.audio.play('beep'); }
      if (this.air <= 0) this.ascend('air');
    }
    let prompt = '';
    if (this.ending === 'ascend') {
      // floating up to the boat (out of air, or [C])
      D.vy = 7; D.vx += (0 - D.x) * dt * 0.8;
      if (D.y > -0.9) this.endDive();
    } else if (inp) {
      let mx = inp.x, my = inp.y;
      const len = Math.hypot(mx, my);
      if (len > 1) { mx /= len; my /= len; }
      const acc = Math.min(1, dt * 5);
      const top = this.speed * this.fun.pace();
      D.vx += (mx * top - D.vx) * acc;
      D.vy += (my * top - D.vy) * acc + 0.25 * dt; // a little buoyancy
      if (Math.abs(mx) > 0.2) D.dir = Math.sign(mx);
      // the solo island's buttons: [B] is "use" (pick up, open, climb out, or else the bubble net),
      // [A] is a little kick that swims faster for a moment (the island's jump)
      if (inp.aPressed && len > 0.1 && this.fun.canKick()) { const kick = this.fun.kickPower(); D.vx += mx * kick; D.vy += my * kick; this.game.audio.play('dash'); D.ch.squash(1.14); this.swim.phase += 1.2; }
      const near = this.nearest();
      if (near) prompt = near.text;
      const surface = D.y > -1.6 && this.time > 1.5 && !this.fun.racing;
      if (surface) prompt = tFor(P, 'dive.surface');
      if (inp.bPressed) {
        if (surface) this.endDive();
        else if (near) near.fn();
        else this.bubbleNet();
      }
    }
    const px = D.x;
    D.x += D.vx * dt;
    D.y += D.vy * dt;
    // the two ends of the dive are rock (divesea.js stands their faces REACH beyond these): you bump against them
    const side = D.x < X_MIN ? -1 : D.x > X_MAX ? 1 : 0;
    if (side) { if (D.vx * side > 0.6) this.bumpRock(side, 0); D.vx = 0; }
    D.x = THREE.MathUtils.clamp(D.x, X_MIN, X_MAX);
    D.y = Math.min(D.y, -0.7);
    // the glow cave's rock roof: its underside is a ceiling, and at the mouth its face is a wall
    if (D.x > CAVE_X - REACH) {
      const ceil = this.sea.roofY(D.x) - 0.85;
      if (D.y > ceil) {
        if (px <= CAVE_X - REACH) { if (D.vx > 0.6) this.bumpRock(1, 0); D.x = CAVE_X - REACH; D.vx = Math.min(D.vx, 0); }
        else { if (D.vy > 0.6) this.bumpRock(0, 1); D.y = ceil; D.vy = Math.min(D.vy, 0); }
      }
    }
    const fy = floorY(D.x) + 0.6;
    if (D.y < fy) { D.y = fy; D.vy = Math.max(0, D.vy); }
    // gear gates: a strong current and the deep cold water push you back up
    for (const [y, need, half, key] of [[CURRENT_Y, 'flippers', 13, 'dive.current'], [DEEP_Y, 'tank', 6.5, 'dive.deep']]) {
      if (this.save.sea[need] || Math.abs(D.x) > half + 1) continue;
      if (D.y < y) {
        D.y = y; D.vy = Math.max(D.vy, 2.5);
        if (this.warnT <= 0) { this.warnT = 4; this.game.ui.toast(t(key), 2400); this.game.audio.play('bump'); }
      }
    }
    if (!this.save.sea.seaLamp && D.x > CAVE_X - 0.8) {
      D.x = CAVE_X - 0.8; D.vx = Math.min(D.vx, -1);
      if (this.warnT <= 0) { this.warnT = 4; this.game.ui.toast(t('dive.dark'), 2400); this.game.audio.play('bump'); }
    }
    this.warnT -= dt;
    this.netCd -= dt;
    this.updateDiverLook(dt);
    this.updateBubbles(dt);
    this.updateCritters(dt);
    this.crabs.update(dt);
    this.fun.update(dt);
    this.animate(dt);
    this.updateCamera(dt);
    this.night.update(dt, this.time, CAVE_X);
    this.look.update(dt);
    this.set('prompt', esc(prompt));
    this.hud.prompt.style.display = prompt ? '' : 'none';
    this.updateHud();
  }

  updateDiverLook(dt) {
    const D = this.diver;
    // the swim stroke (diveswim.js); a breath of bubbles from the mouthpiece in rhythm with it
    if (this.swim.update(dt, { x: D.x, y: D.y, vx: D.vx, vy: D.vy, speed: this.speed, dir: D.dir })) {
      const m = this.swim.mouthWorld(new THREE.Vector3());
      this.puffs.burst(m.setZ(0.5), 0xffffff, { count: 3, speed: 0.5, up: 2.4, size: 0.13, life: 1.5, gravity: 2 });
    }
    D.tilt = this.swim.a; // (tests: the body's angle)
  }

  /** The bean bumps into rock (sx: -1 west, 1 east; sy: 1 up): a puff of bubbles and a soft thud, now and then. */
  bumpRock(sx, sy) {
    const D = this.diver;
    if (this.time - (this.bumpT ?? -9) < 0.7) return;
    this.bumpT = this.time;
    this.puffs.burst(new THREE.Vector3(D.x + sx * REACH, D.y + sy * 0.6, 0.4), 0xffffff, { count: 8, speed: 1.6, up: 1.5, size: 0.13, life: 0.9, gravity: 2 });
    D.ch.squash(0.86);
    this.game.audio.play('land');
  }

  /** The closest thing to pick up: { text, fn }. */
  nearest() {
    if (this.fun.racing) return null;
    const D = this.diver, P = this.players[0];
    const d = (x, y) => Math.hypot(D.x - x, D.y - y);
    const crab = this.crabs.nearest(); // crabs who need a hand first: turn over, untangle, lead home
    if (crab) return crab;
    const fun = this.fun.nearest(); // the turtle's race, the thief's pots
    if (fun) return fun;
    for (const c of this.chests) if (!c.open && d(c.x, c.y) < 1.8) return { text: tFor(P, 'dive.open'), fn: () => this.openChest(c) };
    for (const c of this.cavePicks) if (!c.picked && d(c.x, c.y) < 1.6) return { text: tFor(P, 'dive.pick', { item: t(`isl.i.${c.id}`) }), fn: () => this.pickCave(c) };
    for (const c of this.clams) if (!c.picked && d(c.x, c.y) < 1.5) return { text: tFor(P, 'dive.pick', { item: t('isl.i.clam') }), fn: () => this.pickClam(c) };
    for (const k of this.kelps) if (!k.picked && Math.abs(D.x - k.x) < 1.2 && D.y < k.top + 0.5 && D.y > k.y - 0.5) return { text: tFor(P, 'dive.pick', { item: t('isl.i.seaweed') }), fn: () => this.pickKelp(k) };
    return this.crabs.nearest(true); // nothing else here: wave to a crab walking by
  }

  pickClam(c) {
    c.picked = true;
    c.g.visible = false;
    this.bag('clam');
    if (c.pearl) this.bag('pearl');
    this.game.audio.play(c.pearl ? 'star' : 'pop');
    this.game.ui.toast(t('dive.caught', { item: t(c.pearl ? 'isl.i.pearl' : 'isl.i.clam') }), 900);
  }

  pickCave(c) {
    c.picked = true;
    c.g.visible = false;
    this.bag(c.id);
    this.confetti.burst(new THREE.Vector3(c.x, c.y + 0.6, 0.5), 0, { count: 30, speed: 4, up: 3, life: 1.2, gravity: -3, colors: [0x8ff0c8, 0xbff6ff, 0xffffff] });
    this.game.audio.play(c.id === 'seaChart' ? 'fanfare' : 'star');
    const txt = t(c.id === 'seaChart' ? 'dive.chart' : 'dive.caught', { item: t(`isl.i.${c.id}`) });
    this.game.ui.toast(txt, 2600);
  }

  pickKelp(k) {
    k.picked = true;
    k.g.scale.y = 0.35;
    this.bag('seaweed');
    this.puffs.burst(new THREE.Vector3(k.x, this.diver.y, 0.2), 0x58c47a, { count: 8, speed: 2, size: 0.25, life: 0.8, gravity: 0 });
    this.game.audio.play('pop');
    this.game.ui.toast(t('dive.caught', { item: t('isl.i.seaweed') }), 900);
  }

  openChest(c) {
    c.open = true;
    c.lid.rotation.x = -1.2;
    this.coins += c.coins;
    this.bag(c.item);
    this.confetti.burst(new THREE.Vector3(c.x, c.y + 0.8, 0.5), 0, { count: 40, speed: 5, up: 4, life: 1.4, gravity: -3, colors: [0xffd23f, 0xffe47a, 0xffffff] });
    this.game.audio.play('fanfare');
    const txt = t('dive.chest', { n: c.coins, item: t(`isl.i.${c.item}`) });
    this.game.ui.toast(txt, 2200);
  }

  bubbleNet() {
    if (this.netCd > 0) return;
    this.netCd = 0.45;
    const D = this.diver;
    let dx = D.vx, dy = D.vy;
    const L = Math.hypot(dx, dy);
    if (L < 0.8) { dx = D.dir; dy = 0; } else { dx /= L; dy /= L; }
    const m = mesh(sph(0.35, 12, 8), toon(0xbff6ff, { transparent: true, opacity: 0.55 }), D.x, D.y, 0.3, false);
    this.scene.add(m);
    this.bubbles.push({ m, x: D.x + dx * 0.6, y: D.y + dy * 0.6, vx: dx * 11, vy: dy * 11, life: 0.5 });
    this.game.audio.play('bubble');
  }

  updateBubbles(dt) {
    for (const b of [...this.bubbles]) {
      b.life -= dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.m.position.set(b.x, b.y, 0.3);
      b.m.scale.setScalar(1 + (0.5 - b.life) * 1.6);
      let hit = null;
      if (this.fun.hitBubble(b)) b.life = 0; // (the thief, or the gulper)
      else for (const c of this.critters) if (c.state === 'free' && Math.hypot(c.x - b.x, c.y - b.y) < 1.0 + c.model.scale.x * 0.3) { hit = c; break; }
      if (hit) {
        hit.state = 'caught';
        hit.t = 0;
        hit.bubble = b.m;
        this.bubbles.splice(this.bubbles.indexOf(b), 1);
        this.game.audio.play('pop');
        continue;
      }
      if (b.life <= 0) {
        b.m.removeFromParent();
        this.bubbles.splice(this.bubbles.indexOf(b), 1);
        this.puffs.burst(new THREE.Vector3(b.x, b.y, 0.3), 0xffffff, { count: 5, speed: 1.5, size: 0.15, life: 0.5, gravity: 2 });
      }
    }
  }

  updateCritters(dt) {
    const D = this.diver;
    for (const c of this.critters) {
      if (c.state === 'gone') continue;
      if (c.state === 'caught') {
        // float in the bubble to the diver, then into the bag
        c.t += dt;
        c.x += (D.x - c.x) * Math.min(1, dt * 4);
        c.y += (D.y - c.y) * Math.min(1, dt * 4) + dt * 0.5;
        c.bubble.position.set(c.x, c.y, 0.3);
        c.bubble.scale.setScalar(1.6);
        c.g.position.set(c.x, c.y, 0.3);
        if (c.t > 0.6) {
          c.state = 'gone';
          c.g.removeFromParent();
          c.bubble.removeFromParent();
          this.bag(c.id);
          this.game.audio.play('star');
          this.game.ui.toast(t('dive.caught', { item: t(`isl.i.${c.id}`) }), 900);
        }
        continue;
      }
      c.ph += dt;
      const fd = Math.hypot(D.x - c.x, D.y - c.y);
      if (fd < 2.6) {
        // gently swim away from the diver (slower than you)
        const ax = (c.x - D.x) / (fd || 1), ay = c.floor ? 0 : (c.y - D.y) / (fd || 1);
        c.tx = c.x + ax * 3; c.ty = c.y + ay * 2;
        c.wait = 0.8;
      } else {
        c.wait -= dt;
        if (c.wait <= 0) {
          c.wait = 1.5 + Math.random() * 2.5;
          c.tx = c.hx + (Math.random() - 0.5) * (c.zone === 4 ? 4 : 8);
          c.ty = c.floor ? c.hy : c.hy + (Math.random() - 0.5) * 3;
        }
      }
      const sp = fd < 2.6 ? 2.2 : 1.0;
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { c.x += (dx / d) * Math.min(d, sp * dt); c.y += (dy / d) * Math.min(d, sp * dt); if (Math.abs(dx) > 0.05) c.dir = Math.sign(dx); }
      c.x = THREE.MathUtils.clamp(c.x, X_MIN + 1, X_MAX - 1);
      const fl = floorY(c.x);
      c.y = c.floor ? fl + 0.05 : THREE.MathUtils.clamp(c.y, fl + 0.6, -1.2);
      c.g.position.set(c.x, c.y + (c.floor ? 0 : Math.sin(c.ph * 2) * 0.1), 0);
      // turn smoothly to face the way it swims, a little toward the camera (never edge-on); tails swish
      const yaw = c.floor ? (c.dir > 0 ? 0 : Math.PI) : c.dir > 0 ? -0.35 : Math.PI + 0.35;
      c.yaw = (c.yaw ?? yaw) + Math.atan2(Math.sin(yaw - (c.yaw ?? yaw)), Math.cos(yaw - (c.yaw ?? yaw))) * Math.min(1, dt * 4);
      c.g.rotation.y = c.yaw;
      c.model.rotation.z = c.floor ? 0 : Math.sin(c.ph * 6) * 0.08;
      swishFish(c.model, c.ph, c.x, d > 0.05);
    }
  }

  animate(dt) {
    const tm = this.time;
    // the turtle paddles along and turns round well before the rock at either end (and the cave's roof)
    const T = this.turtle;
    if (T.position.x > 38) this.turtleDir = -1;
    if (T.position.x < -40) this.turtleDir = 1;
    if (!this.fun.racing) {
      T.position.x += dt * 1.2 * this.turtleDir;
      T.position.y += (-5 + Math.sin(tm * 0.4) * 1.2 - T.position.y) * Math.min(1, dt * 2);
    }
    const want = this.turtleDir > 0 ? -0.4 : Math.PI + 0.4; // (turned a little toward the camera)
    this.turtleYaw += Math.atan2(Math.sin(want - this.turtleYaw), Math.cos(want - this.turtleYaw)) * Math.min(1, dt * 1.5);
    T.rotation.set(0, this.turtleYaw, Math.sin(tm * 0.4 + 1) * 0.08);
    animateTurtle(T, this.fun.racing ? tm * 2.6 : tm);
    animateSchool(this.school, tm, dt, SCHOOL_AT);
    for (const j of this.jellies) { const beat = animateJelly(j.g, tm + j.ph); j.g.position.y = j.y0 + Math.sin(tm * 0.8 + j.ph) * 0.6 + beat * 0.05; }
    for (const c of this.curtains) {
      const a = c.pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { let y = a.getY(i) + dt * 1.6; if (y > c.y + 1.8) y = c.y; a.setY(i, y); }
      a.needsUpdate = true;
    }
  }

  updateCamera(dt) {
    const D = this.diver;
    const cy = Math.min(-0.3, D.y + 0.8); // (always under the waves: the surface is the ceiling)
    // (it stops short of the two rock ends, so the rock is in view before the bean gets there)
    this.camPos.lerp(new THREE.Vector3(THREE.MathUtils.clamp(D.x, X_MIN + CAM_EDGE, X_MAX - CAM_EDGE), cy, 14), Math.min(1, dt * 3));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camPos.x, this.camPos.y - 0.6, 0);
    // the water's colour by depth: bright turquoise shallows, a blue reef, a dark deep (the glow cave is dark too)
    const depth = Math.max(0, -this.camPos.y), cave = THREE.MathUtils.smoothstep(D.x, CAVE_X - 3, CAVE_X + 3);
    const W = waterAt(depth), k = Math.max(THREE.MathUtils.clamp(depth / 34, 0, 1), cave * 0.85);
    W.col.lerp(CAVE_WATER, cave * 0.7); W.up.lerp(CAVE_WATER, cave * 0.8); W.down.lerp(CAVE_WATER, cave * 0.6);
    this.scene.background.copy(W.col);
    this.scene.fog.color.copy(W.col);
    this.scene.fog.near = 10;
    this.scene.fog.far = 64 - k * 22;
    this.hemi.color.copy(W.sky);
    this.hemi.intensity = 1.6 - k * 0.9;
    this.sun.intensity = 1.4 - k * 1.1;
    const dark = this.night.darkAt(D.x, CAVE_X);
    this.night.tint(dark); // evening and night: darker water
    if (dark > 0) { W.up.lerp(this.scene.background, dark * 0.9); W.down.lerp(this.scene.background, dark * 0.9); }
    this.sea.update(dt, this.camera, { col: this.scene.fog.color, up: W.up, down: W.down, upK: 1 - k * 0.6 }, dark, this.game.gfx.on);
  }

  // ---------- ending ----------

  ascend(why) {
    this.ending = 'ascend';
    this.why = why;
    if (why === 'air') this.game.ui.toast(t('dive.noAir'), 2600);
    this.game.audio.play('whoosh');
  }

  /** Bring the haul home: into the island save, then show it. */
  endDive() {
    if (this.ending === 'summary') return;
    this.ending = 'summary';
    const S = this.save;
    const items = [...this.haul.entries()];
    for (const [id, n] of items) {
      give(S, id, n);
      if (FISH[id]) { S.sea.log[id] = (S.sea.log[id] || 0) + n; S.sea.caught += n; }
      else if (SEA[id]?.night) S.sea.log[id] = (S.sea.log[id] || 0) + n; // night finds go into the fish log
    }
    S.coins += this.coins;
    S.sea.dives++;
    S.sea.haul = { items, coins: this.coins, why: this.why || 'early' };
    this.game.roster.save();
    const gifts = items.map(([id, n]) => `<div>${icon(id)}${esc(cap((n > 1 ? `${n} ` : '') + t(`isl.i.${id}`)))}</div>`).join('');
    const coins = (this.coins ? `<div>${icon('coin')}${esc(t('dive.coins', { n: this.coins }))}</div>` : '') + (this.crabsHelped ? `<div>💛 ${esc(t('crab.dive.helped', { n: this.crabsHelped }))}</div>` : '') + this.fun.lines().map((s) => `<div>${esc(s)}</div>`).join('');
    this.hud.panel.style.display = '';
    this.hud.panel.innerHTML = `<h2>${esc(t('dive.haul'))}</h2>${gifts || coins ? `<div class="isl-gifts">${gifts}${coins}</div>` : `<div class="isl-letter">${esc(t('dive.haulNone'))}</div>`}
      <div class="isl-foot">${esc(tFor(this.players[0], 'dive.hint'))}</div>`;
    this.sumT = 0;
    this.game.audio.play(items.length ? 'fanfare' : 'leave');
  }

  updateSummary(inp) {
    this.sumT += 1 / 60;
    if (this.sumT > 0.4 && inp && (inp.aPressed || inp.bPressed || inp.cPressed) && !this.leaving) {
      this.leaving = true;
      this.game.goHub('dive');
    }
  }

  idle(dt) { this.animate(dt); }

  /** The dive draws with the graphics looks that are on (divelook.js; simple graphics: straight to the screen). */
  render(renderer) {
    this.look.render(renderer);
  }

  dispose() {
    this.look.dispose();
    this.game.audio.stopAmbience();
    this.toasts.dispose();
    setPictures(null);
    super.dispose();
  }

  /** Start (Esc) pauses the dive (main.js), except on the summary card. */
  freezePause() { return this.ending !== 'summary'; }
}
