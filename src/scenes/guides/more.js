import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeMushroom } from '../../core/world.js';
import { addStrings, t } from '../../core/i18n.js';

// Grumble Guides, the second layer (mixed into GuidesScene): two jobs (Climber, and the Gum popper), and four things
// that stand in the levels: mushrooms, pipes, a bell, and the gates it opens.

addStrings({
  en: {
    'guides.job.climber': 'Climber', 'guides.job.popper': 'Gum pop',
    'guides.l5': 'Over the Wall', 'guides.l6': 'Boing!', 'guides.l7': 'Pipe Works', 'guides.l8': 'Pop Goes the Wall', 'guides.l9': 'Moonlight Bell', 'guides.l10': 'Up, Up, and Away', 'guides.l11': 'The Great Parade',
    'guides.tip5': 'A Climber goes straight up any wall. It is a long way down on the other side: give the same one an Umbrella, too!',
    'guides.tip6': 'Mushrooms throw the grumbles up. Get them there first: water needs a Bridge.',
    'guides.tip7': 'In at one end of the pipe, out at the other! But first they must get down to it.',
    'guides.tip8': 'Gum pop: the grumble stops, blows a big bubble, and pop! Dirt close by is gone, and the grumble floats back to the start.',
    'guides.tip9': 'The bell opens the gate. Find the way up to it, and then a dry way on.',
    'guides.tip10': 'One Bridge only. Where must it start?',
    'guides.tip11': 'Two grumbles can carry four jobs. Who goes first?',
    'guides.bell': 'Ding! The gate is open!',
    'guides.stuck': 'Out of jobs!', 'guides.stuckWhy': 'All jobs are used, and no way home yet.', 'guides.timeWhy': 'The time ran out.',
  },
  no: {
    'guides.job.climber': 'Klatrer', 'guides.job.popper': 'Tyggissmell',
    'guides.l5': 'Over muren', 'guides.l6': 'Boing!', 'guides.l7': 'Rørverket', 'guides.l8': 'Smell i veggen', 'guides.l9': 'Måneklokka', 'guides.l10': 'Opp, opp og av sted', 'guides.l11': 'Den store paraden',
    'guides.tip5': 'En Klatrer går rett opp alle vegger. Det er langt ned på den andre siden: gi den samme en Paraply også!',
    'guides.tip6': 'Sopper kaster krypene opp. Få dem dit først: vann trenger en Bro.',
    'guides.tip7': 'Inn i den ene enden av røret, ut av den andre! Men først må de komme seg ned til det.',
    'guides.tip8': 'Tyggissmell: krypet stopper, blåser en stor boble, og smell! Jorda rundt er borte, og krypet flyter tilbake til start.',
    'guides.tip9': 'Klokka åpner porten. Finn veien opp til den, og så en tørr vei videre.',
    'guides.tip10': 'Bare én Bro. Hvor må den begynne?',
    'guides.tip11': 'To kryp kan bære fire jobber. Hvem går først?',
    'guides.bell': 'Ding! Porten er åpen!',
    'guides.stuck': 'Tomt for jobber!', 'guides.stuckWhy': 'Alle jobbene er brukt, og ingen vei hjem ennå.', 'guides.timeWhy': 'Tiden gikk ut.',
  },
});

const S = 0.5, ROWS = 22, COLS = 40, GZ = 0.4;
const DIRT = 1, PLANK = 3, GATE = 5, AIR = 0;
const JUMP_ROWS = 9, POP_R = 2.6, CHEW = 1.6, STALE = 12;
const wx = (c) => (c + 0.5) * S - (COLS * S) / 2, wy = (r) => r * S;
const add = (g, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };

export const GuidesMore = {
  // ---------- things in the level ----------

  /** Reads the extra letters of the map (parseMap calls it with what it did not know). */
  addThing(ch, c, r) { (this.things ||= []).push({ ch, c, r }); return ch === 'G' ? GATE : AIR; },

  buildThings() {
    this.things ||= [];
    this.pipes = { a: this.things.find((q) => q.ch === 'a'), b: this.things.find((q) => q.ch === 'b') };
    for (const q of this.things) {
      const g = q.g = new THREE.Group();
      g.position.set(wx(q.c), wy(q.r), 0.1);
      if (q.ch === 'J') { const m = makeMushroom(0xff5d73); m.scale.setScalar(0.36); g.add(m); } else if (q.ch === 'K') {
        for (const s of [-1, 1]) add(g, sharedGeo('gd-post', () => new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8)), toon(0x8a5a32), s * 0.34, 0.65, -0.3);
        add(g, sharedGeo('gd-beam', () => new THREE.BoxGeometry(0.9, 0.09, 0.12)), toon(0x8a5a32), 0, 1.28, -0.3);
        q.bell = new THREE.Group();
        q.bell.position.set(0, 1.24, -0.3);
        add(q.bell, sharedGeo('gd-bell', () => new THREE.CylinderGeometry(0.09, 0.24, 0.36, 16)), toon(COLORS.gold), 0, -0.24, 0);
        add(q.bell, sharedGeo('gd-clap', () => new THREE.SphereGeometry(0.07, 10, 8)), toon(0x8a5a32), 0, -0.45, 0);
        g.add(q.bell);
      } else if (q.ch === 'G') {
        add(g, sharedGeo('gd-gate', () => new THREE.BoxGeometry(0.11, S, 0.9)), toon(0x8a94a8), -0.12, S / 2, -0.1);
        add(g, sharedGeo('gd-gate', () => null), toon(0x8a94a8), 0.12, S / 2, -0.1);
        if (q.r % 2) add(g, sharedGeo('gd-bar', () => new THREE.BoxGeometry(S, 0.09, 0.95)), toon(0xffc93c), 0, S / 2, -0.1);
      } else { // a pipe's mouth; matching colours show which belong together
        const s = q.ch === 'a' ? 1 : -1, tube = toon(0x3fbf7f), rim = toon(0x2f9f68);
        const a = add(g, sharedGeo('gd-pipe', () => new THREE.CylinderGeometry(0.42, 0.42, 0.55, 20)), tube, s * 0.18, 0.46, -0.15), b = add(g, sharedGeo('gd-rim', () => new THREE.CylinderGeometry(0.5, 0.5, 0.16, 20)), rim, -s * 0.1, 0.46, -0.15);
        const hole = add(g, sharedGeo('gd-pipehole', () => new THREE.CircleGeometry(0.38, 20)), basic(0x1d3a2c), -s * 0.19, 0.46, -0.15);
        a.rotation.z = b.rotation.z = Math.PI / 2;
        hole.rotation.y = -s * Math.PI / 2;
        g.rotation.y = -s * -0.25;
      }
      this.scene.add(g);
    }
  },

  thingAt(c, r, ch) { return this.things.find((q) => q.c === c && q.ch === ch && r >= q.r && r <= q.r + 1); },

  /** A walking grumble meets what stands in its cell. True when that took over. */
  meetThing(g) {
    const bell = this.thingAt(g.cx, g.cy, 'K');
    if (bell && !this.bellRung) {
      this.bellRung = true;
      bell.swing = 3;
      for (const q of this.things) if (q.ch === 'G') { this.setCell(q.c, q.r, AIR); q.open = 0.001; }
      this.game.ui.toast(t('guides.bell'), 2000);
      this.game.audio.play('star');
    }
    const j = this.thingAt(g.cx, g.cy, 'J');
    if (j) {
      g.state = 'launch';
      g.rise = JUMP_ROWS;
      g.dur = 0.06;
      g.squash = 0.5;
      j.squish = 1;
      this.game.audio.play('boing');
      return true;
    }
    if (this.pipes.a && this.pipes.b && this.thingAt(g.cx, g.cy, 'a')) {
      this.puffs.burst(new THREE.Vector3(wx(g.cx), wy(g.cy) + 0.4, GZ), 0x9ff0c8, { count: 6, size: 0.16, life: 0.4 });
      g.cx = g.px = this.pipes.b.c;
      g.cy = g.py = this.pipes.b.r;
      g.anchor = { c: g.cx, r: g.cy, t: this.simTime };
      g.ground = null;
      g.dur = 0.35;
      g.squash = 1.4;
      this.puffs.burst(new THREE.Vector3(wx(g.cx), wy(g.cy) + 0.4, GZ), 0x9ff0c8, { count: 6, size: 0.16, life: 0.4 });
      this.game.audio.play('trap');
      return true;
    }
    return false;
  },

  // ---------- moves ----------

  /** Up from a mushroom: onto the first ledge in front, or over the top and down again. */
  launchStep(g) {
    const nx = g.cx + g.dir, up = JUMP_ROWS - g.rise;
    if (up > 1 && this.free(nx, g.cy) && this.free(nx, g.cy + 1) && this.solid(nx, g.cy - 1)) {
      g.cx = nx;
      g.state = 'walk';
      g.dur = 0.18;
      return;
    }
    if (g.rise > 0 && this.free(g.cx, g.cy + 2) && g.cy < ROWS - 2) {
      g.cy++;
      g.rise--;
      g.dur = 0.05 + (up / JUMP_ROWS) * 0.05;
      return;
    }
    if (this.free(nx, g.cy) && this.free(nx, g.cy + 1)) g.cx = nx;
    this.beginFall(g);
    g.dur = 0.12;
  },

  canClimb(g) { const nx = g.cx + g.dir; return g.climber && nx >= 0 && nx < COLS && this.solid(nx, g.cy) && this.free(g.cx, g.cy + 2); },

  climbStep(g) {
    const nx = g.cx + g.dir;
    if (this.free(nx, g.cy) && this.free(nx, g.cy + 1)) {
      g.cx = nx;
      g.state = 'walk';
      g.dur = 0.2;
      return this.afterMove(g);
    }
    if (this.free(g.cx, g.cy + 2) && g.cy < ROWS - 2) { g.cy++; g.dur = 0.24; return undefined; }
    g.dir = -g.dir; // a ceiling: let go
    this.beginFall(g);
    return this.fallStep(g);
  },

  /** The dirt and planks a pop at this grumble would take. */
  popCells(g) {
    const out = [];
    for (let r = g.cy - 3; r <= g.cy + 3; r++) for (let c = g.cx - 3; c <= g.cx + 3; c++) {
      const v = this.cell(c, r);
      if ((v === DIRT || v === PLANK) && Math.hypot(c - g.cx, r - g.cy - 0.5) <= POP_R) out.push([c, r]);
    }
    return out;
  },

  /** Pink on the dirt that a pop would take: under a ring that holds a Gum pop, and around a grumble that is chewing. */
  showPops() {
    if (!this.level.jobs.popper) return;
    const m = this.popMesh ||= this.makePopMesh(), cells = new Map();
    if (this.state === 'play' && !this.levelOver) for (const g of [...this.ents.filter((e) => e.job === 'popper' && e.target?.state !== 'stop').map((e) => e.target), ...this.grumbles.filter((q) => q.state === 'pop')]) if (g) for (const [c, r] of this.popCells(g)) cells.set(r * COLS + c, [c, r]);
    m.count = 0;
    for (const [c, r] of cells.values()) m.setMatrixAt(m.count++, new THREE.Matrix4().makeTranslation(wx(c), (r + 0.5) * S, 0.02));
    m.instanceMatrix.needsUpdate = true;
    m.material.opacity = 0.62 + Math.sin(this.time * 6) * 0.12;
  },
  makePopMesh() {
    const m = new THREE.InstancedMesh(sharedGeo('gd-popcell', () => new THREE.BoxGeometry(S * 1.04, S * 1.04, 1.2)), new THREE.MeshBasicMaterial({ color: 0xff2f92, transparent: true, opacity: 0.6, depthWrite: false }), 120);
    m.frustumCulled = false;
    this.scene.add(m);
    this.instanced.push(m);
    return m;
  },

  /**
   * Nobody can get home any more: every job is used, and for STALE seconds no grumble has been anywhere new (they walk
   * the same rounds in ground that does not change). Then the level ends at once instead of running out the clock.
   */
  goingNowhere() {
    if (this.released < this.level.total || this.jobList.some((j) => this.counts[j] > 0)) { this.seenSpots = null; return false; }
    if (this.seenVersion !== this.gridVersion || !this.seenSpots) { this.seenSpots = new Set(); this.seenVersion = this.gridVersion; this.freshAt = this.simTime; }
    for (const g of this.grumbles) {
      if (g.state === 'gone' || g.state === 'stop') continue;
      const id = `${g.id},${g.cx},${g.cy},${g.dir},${g.state}`;
      if (!this.seenSpots.has(id)) { this.seenSpots.add(id); this.freshAt = this.simTime; }
    }
    return this.simTime - this.freshAt > STALE;
  },

  /** The bubble has burst: dirt and planks close by are gone, and the grumble floats back to the hatch. */
  popStep(g) {
    const cells = this.popCells(g), n = cells.length;
    for (const [c, r] of cells) this.setCell(c, r, AIR);
    g.work = n; // (a pop that took nothing goes back into the job bar, like every job that did nothing)
    const at = new THREE.Vector3(wx(g.cx), wy(g.cy) + 0.5, GZ + 0.2);
    this.confetti.burst(at, 0, { count: 26, speed: 5, up: 2, size: 0.16, life: 0.8, colors: [0xff6fae, 0xffb0d4, 0xffffff] });
    this.puffs.burst(at, this.theme.dirt[0], { count: Math.min(24, 6 + n), size: 0.26, life: 0.6, speed: 5, up: 2 });
    this.game.audio.play('pop');
    this.game.audio.play('thud');
    this.toBubble(g);
  },

  startPop(g) { g.state = 'pop'; g.activeJob = 'popper'; g.t = 0; g.px = g.cx; g.py = g.cy; g.dur = CHEW; },

  // ---------- pictures ----------

  addGear(body, p) {
    p.gum = add(body, sharedGeo('gd-gum', () => new THREE.SphereGeometry(0.5, 18, 12)), toon(0xff8fc4, { transparent: true, opacity: 0.85 }), 0, 0.4, 0.5);
    p.gloves = new THREE.Group();
    for (const s of [-1, 1]) add(p.gloves, sharedGeo('gd-glove', () => new THREE.SphereGeometry(0.13, 10, 8)), toon(0x3ddc97), s * 0.42, 0.42, 0.22);
    body.add(p.gloves);
  },

  drawGear(g, p, k) {
    p.gum.visible = g.state === 'pop';
    if (g.state === 'pop') { const s = 0.15 + k * 1.15; p.gum.scale.setScalar(s); p.gum.position.set(0, 0.4 + s * 0.12, 0.42 + s * 0.42); }
    p.gloves.visible = !!g.climber;
    if (g.state === 'climb') { p.gloves.children.forEach((m, i) => { m.position.y = 0.62 + Math.sin(this.time * 14 + i * Math.PI) * 0.16; m.position.z = 0.42; }); } else p.gloves.children.forEach((m) => { m.position.y = 0.42; m.position.z = 0.22; });
  },

  animateThings(dt) {
    for (const q of this.things) {
      if (q.ch === 'J') { q.squish = Math.max(0, (q.squish || 0) - dt * 4); const k = 1 - Math.sin(q.squish * Math.PI) * 0.4; q.g.scale.set(2 - k, k, 2 - k); }
      if (q.swing > 0) { q.swing -= dt; q.bell.rotation.z = Math.sin(q.swing * 14) * 0.6 * Math.min(1, q.swing); }
      if (q.open) { q.open = Math.min(1, q.open + dt * 1.2); q.g.scale.y = Math.max(0.01, 1 - q.open); if (q.open >= 1) q.g.visible = false; }
    }
  },
};
