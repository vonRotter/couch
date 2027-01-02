import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MiniGame } from '../core/minigame.js';
import { t } from '../core/i18n.js';
import { Character } from '../core/character.js';
import { COLORS, PLAYER_COLORS, toon, sharedGeo } from '../core/palette.js';
import { addLights, skyTexture, makeCloud, makeTree, makeFlower, makeBush, makeGem, makeStar, makeMushroom, seeded } from '../core/world.js';
import { moveBody, solidAt, boxesTouch, overlaps } from '../core/physics2d.js';
import { SKYHOP_LEVELS } from './skyhop-levels.js';
import { PHYS, SPRING, SUPER_SPRING, skyControl } from './skyhop/moves.js';
import { SkyMore } from './skyhop/more.js';
import { Storm } from './skyhop/storm.js';
import { esc } from '../core/ui.js';
import { addStrings } from '../core/i18n.js';
import { timingScale, struggle, overcame, markSkipped, isSkipped, invulnBlink } from '../core/assist.js';
import { say } from '../core/voice.js';
import { markTutorial } from '../core/tutorial.js';

addStrings({
  en: {
    'sky.checkpoint': 'Checkpoint!',
    // level 1's signs (one new thing at a time, see skyhop-levels.js)
    'sky.sign.jump': 'Jump with [A]. Hold it to jump higher!',
    'sky.sign.double': 'Too high? Jump, then press [A] again in the air: a double jump!',
    'sky.sign.spring': 'Even higher? Hop on the mushroom and hold [A] to bounce up!',
    'sky.sign.stomp': 'Land on a grumble to bonk it, or hop over it.',
    'sky.sign.pits': 'Mind the gaps! A fall only floats you back in a bubble.',
    'sky.sign.cloud': 'Clouds: jump up through them and stand on top. Down and [A] drops through.',
  },
  no: {
    'sky.checkpoint': 'Sjekkpunkt!',
    'sky.sign.jump': 'Hopp med [A]. Hold den inne for å hoppe høyere!',
    'sky.sign.double': 'For høyt? Hopp, og trykk [A] en gang til i lufta: et dobbelthopp!',
    'sky.sign.spring': 'Enda høyere? Hopp på soppen og hold [A] for å sprette opp!',
    'sky.sign.stomp': 'Land på en grumling for å bonke den, eller hopp over den.',
    'sky.sign.pits': 'Pass på hullene! Faller du, flyter du bare tilbake i en boble.',
    'sky.sign.cloud': 'Skyer: hopp opp gjennom dem og stå på toppen. Ned og [A] slipper deg gjennom.',
  },
});

const FINISH_TIME = 12;
const ROWS = 14;
const GEM_COLORS = PLAYER_COLORS.map((c) => c.hex);

export class PlatformerScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    const progress = game.roster.progress.skyhop || 0;
    this.unlocked = Math.min(SKYHOP_LEVELS.length - 1, progress);
    this.picking = opts.level === undefined;
    this.levelIndex = this.picking ? this.unlocked : opts.level;
    this.selection = this.levelIndex;
    this.level = SKYHOP_LEVELS[this.levelIndex];
    this.theme = this.level.theme;
    this.rows = Array.from({ length: ROWS }, (_, r) => this.level.chunks.map((c) => c[r]).join(''));
    this.width = this.rows[0].length;

    this.scene.background = skyTexture(...this.theme.sky);
    this.sun = addLights(this.scene, { size: 22 }).sun;

    this.solids = [];
    this.movers = [];
    this.crumbles = [];
    this.springs = [];
    this.gems = [];
    this.enemies = [];
    this.bricks = [];
    this.gates = [];
    this.totalGems = 0;
    this.teamGems = 0;
    this.finishTimer = null;
    this.firstFinisher = null;
    this.spawn = { x: 3, y: 2 };
    this.flag = null;
    this.camX = 0;
    this.camDist = 20;

    this.buildLevel();
    this.buildSigns();
    this.buildBackdrop();
    this.buildWind();
    this.buildSky();

    this.ents = this.players.map((p, i) => {
      const ch = new Character(p.color, { hat: p.hat, animal: p.animal });
      this.scene.add(ch.group);
      const bubble = new THREE.Mesh(sharedGeo('pbubble2', () => new THREE.SphereGeometry(0.85, 22, 16)), toon(p.color, { transparent: true, opacity: 0.35 }));
      bubble.visible = false;
      this.scene.add(bubble);
      const x = this.spawn.x + (i - (this.players.length - 1) / 2) * 0.9;
      return {
        p, ch, bubble,
        body: { x, y: this.spawn.y, w: 0.7, h: 1.1, vx: 0, vy: 0, grounded: true },
        facing: 1, state: 'play', t: 0, stun: 0, invuln: 0,
        lastSafe: { x, y: this.spawn.y }, gems: 0, stomps: 0, place: 0,
        // forgiving timing ("Help me play"): a later jump after leaving an edge, an earlier press before landing
        phys: { ...PHYS, coyote: PHYS.coyote * timingScale(p), buffer: PHYS.buffer * timingScale(p) },
      };
    });
    this.addCheckpoints();
    if (this.level.storm) this.storm = new Storm(this);

    this.camX = this.spawn.x + 6;
    this.updateCamera(1);
    game.audio.playMusic(this.theme.music);
    if (this.picking) this.openPicker();
    else this.startIntro();
  }

  /**
   * Level 1 teaches with signs (skyhop-levels.js): the first time, the tutorial's first card asks first
   * (core/tutorial.js; "I know how to play" leaves the signs out). Reaching the flag counts it as done.
   */
  async startIntro() {
    this.signsOn = true;
    if (this.signs.length && this.levelIndex === 0) {
      this.state = 'intro';
      const ans = await this.game.askTutorial({ id: 'skyhop', title: `${t('game.platformer')} 1: ${this.levelName()}`, players: this.players });
      if (this.game.current !== this) return;
      this.signsOn = ans === 'show';
      if (!this.signsOn) this.hideSigns();
    }
    this.intro(`${t('game.platformer')} ${this.levelIndex + 1}: ${this.levelName()}`, t('sky.intro'));
  }

  hideSigns() {
    for (const sg of this.signs) { sg.el.remove(); this.scene.remove(sg.g); }
    this.signs = [];
  }

  /** The pause menu's "Skip the tutorial" (main.js): the signs go. */
  tutorialActive() { return !!this.signsOn && this.state === 'play' && this.ents.some((e) => e.state !== 'done'); }
  skipTutorial() {
    this.signsOn = false;
    this.hideSigns();
    markTutorial(this.game, this.players, 'skyhop', true);
  }

  retryOptions() {
    return this.state === 'select' ? { key: this.key } : { key: this.key, level: this.levelIndex };
  }

  levelName(i = this.levelIndex) {
    return t(`level.${i}`);
  }

  // ---------- level picker ----------

  onLanguage() {
    if (this.state === 'select') this.renderPicker();
  }

  openPicker() {
    this.state = 'select';
    this.pickerEl = this.game.ui.panel('', 'panel picker');
    this.renderPicker();
  }

  renderPicker() {
    const cards = SKYHOP_LEVELS.map((lv, i) => {
      const locked = i > this.unlocked;
      const [top, bottom] = lv.theme.sky;
      return `<div class="level-card ${i === this.selection ? 'selected' : ''} ${locked ? 'locked' : ''}" style="background:linear-gradient(${top}, ${bottom})">
        <div class="level-num">${i + 1}</div><div class="level-name">${locked ? t('sky.locked') : esc(this.levelName(i))}</div>${locked ? '' : `<div class="level-medals">${this.medalRow(i)}</div>`}${isSkipped(this.game.roster.progress, 'skyhop', i) ? `<div class="level-skip">↷ ${t('assist.skipped')}</div>` : ''}</div>`;
    }).join('');
    this.pickerEl.innerHTML = `<div class="results-title">${t('game.platformer')}</div>
      <div class="results-sub">${t('sky.pick')}</div>
      <div class="level-row">${cards}</div>
      <div class="results-footer">${t('sky.unlock')}<br>${t('sky.medalKey')}</div>`;
  }

  updatePicker() {
    for (const p of this.players) {
      const d = this.input(p);
      if (!d) continue;
      const dir = d.stepX;
      if (dir) {
        const next = THREE.MathUtils.clamp(this.selection + dir, 0, SKYHOP_LEVELS.length - 1);
        if (next !== this.selection) {
          this.selection = next;
          this.game.audio.play('select');
          this.renderPicker();
          say(`${next + 1}: ${next > this.unlocked ? t('sky.locked') : this.levelName(next)}${isSkipped(this.game.roster.progress, 'skyhop', next) ? `, ${t('assist.skipped')}` : ''}`, 'narrator');
        }
      }
      if (d.aPressed) {
        if (this.selection > this.unlocked) {
          this.game.audio.play('bump');
          continue;
        }
        this.game.audio.play('join');
        if (this.selection === this.levelIndex) {
          this.pickerEl.remove();
          this.startIntro();
        } else {
          const level = this.selection;
          this.state = 'leaving';
          this.game.transition(() => new PlatformerScene(this.game, { key: this.key, level }));
        }
        return;
      }
    }
  }

  // ---------- level ----------

  cell(c, r) {
    return r >= 0 && r < ROWS && c >= 0 && c < this.width ? this.rows[r][c] : '.';
  }

  buildLevel() {
    const s = this.scene;
    const th = this.theme;
    const dirtTiles = [], grassTiles = [];
    for (let r = 0; r < ROWS; r++) {
      let run = -1;
      for (let c = 0; c <= this.width; c++) {
        const ch = this.cell(c, r);
        if (ch === '#') {
          if (run < 0) run = c;
          dirtTiles.push([c, r]);
          if (this.cell(c, r - 1) !== '#') grassTiles.push([c, r]);
        } else if (run >= 0) {
          this.solids.push({ x: run, y: ROWS - 1 - r, w: c - run, h: 1 });
          run = -1;
        }
      }
      let cloud = -1;
      for (let c = 0; c <= this.width; c++) {
        if (this.cell(c, r) === '=') {
          if (cloud < 0) cloud = c;
        } else if (cloud >= 0) {
          this.addCloudPlatform(cloud, ROWS - r, c - cloud);
          cloud = -1;
        }
      }
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < this.width; c++) {
        const ch = this.cell(c, r);
        const x = c + 0.5, y = ROWS - 1 - r;
        if (ch === 'o' || ch === '*') this.addGem(x, y + 0.5, ch === '*');
        else if (ch === '^') this.addSpring(c, y);
        else if (ch === 'M') this.addMover(c, ROWS - r, 'x');
        else if (ch === 'V') this.addMover(c, ROWS - r, 'y');
        else if (ch === 'C') this.addCrumble(c, y);
        else if ('ewhs'.includes(ch)) this.addEnemy(x, y, ch);
        else if (ch === 'B') this.addBrick(c, y);
        else if (ch === 'X') this.addGate(c, y);
        else if (ch === 'S') this.spawn = { x, y };
        else if (ch === 'F') this.addFlag(x, y);
      }
    }

    const depth = 3;
    const col = new THREE.Color();
    const m = new THREE.Matrix4();
    const dirt = new THREE.InstancedMesh(sharedGeo('pDirt', () => new THREE.BoxGeometry(1, 1, depth)), toon(0xffffff), dirtTiles.length);
    dirtTiles.forEach(([c, r], i) => {
      m.makeTranslation(c + 0.5, ROWS - 1 - r + 0.5, 0);
      dirt.setMatrixAt(i, m);
      dirt.setColorAt(i, col.set((c + r) % 2 ? th.dirt[0] : th.dirt[1]));
    });
    dirt.receiveShadow = dirt.castShadow = true;
    s.add(dirt);
    const grass = new THREE.InstancedMesh(new RoundedBoxGeometry(1.04, 0.36, depth + 0.1, 2, 0.1), toon(0xffffff), grassTiles.length);
    grassTiles.forEach(([c, r], i) => {
      m.makeTranslation(c + 0.5, ROWS - r - 0.12, 0);
      grass.setMatrixAt(i, m);
      grass.setColorAt(i, col.set(c % 3 ? th.grass[0] : th.grass[1]));
    });
    grass.receiveShadow = grass.castShadow = true;
    s.add(grass);

    const rand = seeded(5 + this.levelIndex);
    for (const [c, r] of grassTiles) {
      if (rand() < 0.3) {
        const f = makeFlower(rand);
        f.position.set(c + rand(), ROWS - r + 0.05, 0.9 + rand() * 0.5);
        s.add(f);
      }
      if (rand() < 0.06 && this.cell(c, r - 1) === '.' && th.prop !== 'tower') {
        const b = makeBush(rand, 0.7);
        b.position.set(c + 0.5, ROWS - r, -1);
        s.add(b);
      }
    }
  }

  addCloudPlatform(c0, top, len) {
    this.solids.push({ x: c0, y: top - 0.4, w: len, h: 0.4, oneWay: true });
    const g = new THREE.Group();
    for (let i = 0; i <= len * 2; i++) {
      const puff = new THREE.Mesh(sharedGeo('cpuff', () => new THREE.SphereGeometry(0.5, 14, 10)), toon(COLORS.cloud));
      puff.position.set(c0 + i * 0.5, top - 0.3 + Math.sin(i * 2.3) * 0.05, (i % 2) * 0.3 - 0.15);
      puff.scale.set(1, 0.6, 1.4);
      puff.castShadow = true;
      g.add(puff);
    }
    this.scene.add(g);
  }

  addSpring(c, y) {
    const solid = { x: c + 0.1, y, w: 0.8, h: 0.5, spring: true, squish: 0 };
    this.solids.push(solid);
    const m = makeMushroom(0xff5d73);
    m.scale.setScalar(0.45);
    m.position.set(c + 0.5, y, 0);
    this.scene.add(m);
    solid.mesh = m;
    this.springs.push(solid);
  }

  addMover(c, top, axis) {
    const solid = { x: c, y: top - 0.4, w: 3, h: 0.4, oneWay: true, dx: 0, dy: 0 };
    this.solids.push(solid);
    const mesh = new THREE.Group();
    const base = new THREE.Mesh(new RoundedBoxGeometry(3, 0.45, 2, 2, 0.15), toon(this.theme.mover));
    const ic = new THREE.Mesh(new RoundedBoxGeometry(3.06, 0.14, 2.06, 2, 0.06), toon(COLORS.icing));
    ic.position.y = 0.2;
    base.castShadow = ic.castShadow = true;
    mesh.add(base, ic);
    if (axis === 'y') {
      for (const sx of [-1, 1]) {
        const arrow = new THREE.Mesh(sharedGeo('liftArrow', () => new THREE.ConeGeometry(0.18, 0.35, 3)), toon(COLORS.white));
        arrow.position.set(sx * 0.9, -0.05, 1.05);
        arrow.rotation.x = Math.PI / 2;
        mesh.add(arrow);
      }
    }
    this.scene.add(mesh);
    this.movers.push({ solid, mesh, axis, base: axis === 'x' ? c : top - 0.4, range: 2.5, phase: this.movers.length * 1.7, speed: 0.9 });
  }

  addCrumble(c, y) {
    const solid = { x: c, y, w: 1, h: 1, crumble: true };
    this.solids.push(solid);
    const mesh = new THREE.Mesh(sharedGeo('crumble', () => new RoundedBoxGeometry(0.96, 0.96, 2.6, 2, 0.12)), toon(0xd7b98a));
    mesh.position.set(c + 0.5, y + 0.5, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    const crack = new THREE.Mesh(sharedGeo('crack', () => new THREE.BoxGeometry(0.5, 0.06, 0.02)), toon(0x8a6a44));
    crack.position.set(0, 0.1, 1.31);
    crack.rotation.z = 0.6;
    mesh.add(crack);
    this.scene.add(mesh);
    this.crumbles.push({ solid, mesh, state: 'idle', t: 0, home: mesh.position.clone() });
  }

  addGem(x, y, big) {
    const mesh = big ? makeStar() : makeGem(GEM_COLORS[this.gems.length % GEM_COLORS.length]);
    if (big) mesh.scale.setScalar(1.3);
    mesh.position.set(x, y, 0);
    this.scene.add(mesh);
    const value = big ? 5 : 1;
    this.totalGems += value;
    this.gems.push({ x, y, mesh, big, value, taken: false });
  }

  /** The storm's gate (level 6): solid until he is beaten (skyhop/storm.js). */
  addGate(c, y) {
    this.solids.push({ x: c, y, w: 1, h: 1, gate: true });
    const m = new THREE.Mesh(sharedGeo('skyGate', () => new THREE.SphereGeometry(0.72, 14, 10)), toon(y % 2 ? 0x59607c : 0x6a7292));
    m.position.set(c + 0.5, y + 0.5, 0);
    this.scene.add(m);
    this.gates.push(m);
  }

  addEnemy(x, y, kind = 'e') {
    const mesh = this.makeEnemy(kind);
    this.scene.add(mesh);
    this.enemies.push({ mesh, kind, home: { x, y }, dir: -1, body: { x, y, w: 0.8, h: 0.85, vx: 0, vy: 0 }, alive: true, squash: 0 });
  }

  /**
   * Checkpoints: three little posts along the level (a quarter, half and three quarters of the way) on solid
   * ground. Passing one lights it up; after a fall your bubble brings you back no further back than it.
   */
  addCheckpoints() {
    this.checkpoints = [];
    for (const f of [0.25, 0.5, 0.75]) {
      const want = Math.round(this.width * f);
      let spot = null;
      for (let k = 0; k < 14 && !spot; k++) {
        for (const c of [want + k, want - k]) {
          if (c < 2 || c >= this.width - 2) continue;
          for (let r = 2; r < ROWS; r++) {
            if (this.cell(c, r) === '#' && this.cell(c, r - 1) === '.' && this.cell(c, r - 2) === '.') { spot = { x: c + 0.5, y: ROWS - r }; break; }
          }
          if (spot) break;
        }
      }
      if (!spot || this.checkpoints.some((cp) => Math.abs(cp.x - spot.x) < 6)) continue;
      const g = new THREE.Group();
      g.position.set(spot.x, spot.y, -0.6);
      const pole = new THREE.Mesh(sharedGeo('cppole', () => new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8)), toon(COLORS.white));
      pole.position.y = 1.1;
      const cloth = new THREE.Mesh(sharedGeo('cpcloth', () => new THREE.BoxGeometry(0.8, 0.5, 0.06)), toon(0xb8b0c8));
      cloth.position.set(0.42, 1.9, 0);
      // a star on the flag when it is lit (a shape, not just a colour)
      const star = makeStar(0xffffff);
      star.scale.setScalar(0.4);
      star.position.set(0.42, 1.9, 0.08);
      star.visible = false;
      g.add(pole, cloth, star);
      this.scene.add(g);
      this.checkpoints.push({ ...spot, g, cloth, star, on: false });
    }
  }

  /** Light up checkpoints the player passes. */
  updateCheckpoints(ent) {
    for (const cp of this.checkpoints) {
      if (cp.on || ent.body.x < cp.x - 0.3 || Math.abs(ent.body.y - cp.y) > 4) continue;
      cp.on = true;
      cp.cloth.material = toon(COLORS.gold);
      cp.star.visible = true;
      this.checkpoint = cp;
      this.game.audio.play('coin');
      this.puffs.burst(new THREE.Vector3(cp.x, cp.y + 1.9, 0), 0xffffff, { count: 10, size: 0.3 });
      this.game.ui.toast(t('sky.checkpoint'), 1200);
    }
  }

  /**
   * Level 1's teaching signs (skyhop-levels.js): a little post on the ground with its text above it. Each is
   * read aloud (help text) the first time a bean comes near it.
   */
  buildSigns() {
    this.signs = [];
    for (const sg of this.level.signs || []) {
      const c = Math.floor(sg.x);
      let y = 2;
      for (let r = 0; r < ROWS; r++) if (this.cell(c, r) === '#') { y = ROWS - r; break; }
      const g = new THREE.Group();
      g.position.set(sg.x, y, -1.3);
      const pole = new THREE.Mesh(sharedGeo('signPole', () => new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6)), toon(COLORS.trunk));
      pole.position.y = 0.8;
      const board = new THREE.Mesh(sharedGeo('skySignBoard', () => new RoundedBoxGeometry(1.1, 0.7, 0.12, 2, 0.05)), toon(0xffe9b8));
      board.position.y = 1.55;
      const mark = new THREE.Mesh(sharedGeo('skySignMark', () => new THREE.CircleGeometry(0.18, 12)), toon(0x8a45e0));
      mark.position.set(0, 1.55, 0.07);
      g.add(pole, board, mark);
      this.scene.add(g);
      const el = this.game.ui.label('label sky-sign');
      el.style.color = '#8a45e0';
      el.style.maxWidth = '22ch';
      el.style.whiteSpace = 'normal';
      el.style.textAlign = 'center';
      this.signs.push({ ...sg, g, el, pos: new THREE.Vector3(sg.x, y + 2.6, -1.3), read: false });
    }
  }

  /** Signs: text follows the language and the players' buttons; read aloud once when a bean comes near. */
  updateSigns() {
    const show = this.state === 'play' || this.state === 'intro';
    for (const sg of this.signs) {
      const text = t(sg.key);
      // (the text shows as a bean comes near, so the next new thing is not on screen before its turn)
      const near = this.ents.some((e) => e.state !== 'done' && sg.x - e.body.x < 13 && e.body.x - sg.x < 7);
      if (!show || !near) { sg.el.style.display = 'none'; continue; }
      sg.el.style.display = '';
      if (sg.el.dataset.text !== text) { sg.el.textContent = text; sg.el.dataset.text = text; }
      this.game.ui.place(sg.el, sg.pos, this.camera);
      if (!sg.read && this.state === 'play' && this.ents.some((e) => e.state === 'play' && Math.abs(e.body.x - sg.x) < 5)) {
        sg.read = true;
        say(text, 'narrator');
      }
    }
  }

  /** Skip this level ("Help me play" offer after many falls): marked as skipped, the next one opens. */
  skipLevel() {
    const roster = this.game.roster;
    markSkipped(roster.progress, 'skyhop', this.levelIndex);
    if ((roster.progress.skyhop || 0) < this.levelIndex + 1) roster.progress.skyhop = this.levelIndex + 1;
    roster.save();
    this.state = 'leaving';
    const level = this.levelIndex + 1;
    if (level < SKYHOP_LEVELS.length) this.game.transition(() => new PlatformerScene(this.game, { key: this.key, level }));
    else this.game.goHub(this.key);
  }

  addFlag(x, y) {
    const g = new THREE.Group();
    g.position.set(x, y, 0);
    const pole = new THREE.Mesh(sharedGeo('fpole', () => new THREE.CylinderGeometry(0.09, 0.09, 6, 10)), toon(COLORS.white));
    pole.position.y = 3;
    const ball = new THREE.Mesh(sharedGeo('fball', () => new THREE.SphereGeometry(0.22, 12, 10)), toon(COLORS.gold));
    ball.position.y = 6.1;
    const cloth = new THREE.Mesh(sharedGeo('fcloth', () => new THREE.ConeGeometry(0.8, 1.8, 3)), toon(0xff5d73));
    cloth.rotation.z = -Math.PI / 2;
    cloth.position.set(0.95, 5.2, 0);
    const base = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.4, 1.2, 2, 0.1), toon(COLORS.candyLilac));
    base.position.y = 0.2;
    pole.castShadow = cloth.castShadow = true;
    g.add(pole, ball, cloth, base);
    this.scene.add(g);
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      const b = new THREE.Mesh(sharedGeo('balloon', () => new THREE.SphereGeometry(0.42, 14, 10)), toon(GEM_COLORS[i % GEM_COLORS.length]));
      b.position.set(x + Math.cos(a) * 3.2, y + Math.sin(a) * 4.2, -1.2);
      b.scale.y = 1.15;
      this.scene.add(b);
    }
    this.flag = { x, y, cloth, group: g };
  }

  makeProp(rand) {
    const th = this.theme;
    if (th.prop === 'lollipop') {
      const g = new THREE.Group();
      const stick = new THREE.Mesh(sharedGeo('lolliStick', () => new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8)), toon(COLORS.white));
      stick.position.y = 1.2;
      const candyCols = [0xff7eb6, 0x8fd8ff, 0xffe47a, 0x9ff0c8, 0xc9a8ff];
      const disc = new THREE.Mesh(sharedGeo('lolliDisc', () => new THREE.CylinderGeometry(0.9, 0.9, 0.25, 24)), toon(candyCols[Math.floor(rand() * candyCols.length)]));
      disc.rotation.x = Math.PI / 2;
      disc.position.y = 2.8;
      const swirl = new THREE.Mesh(sharedGeo('lolliSwirl', () => new THREE.TorusGeometry(0.5, 0.1, 8, 24)), toon(COLORS.white));
      swirl.position.set(0, 2.8, 0.14);
      g.add(stick, disc, swirl);
      g.scale.setScalar(0.9 + rand() * 0.6);
      return g;
    }
    if (th.prop === 'tower') {
      const g = new THREE.Group();
      const h = 3 + rand() * 4;
      const body = new THREE.Mesh(sharedGeo('tower', () => new THREE.CylinderGeometry(1, 1.1, 1, 12)), toon(0xb3a6d6));
      body.scale.set(1, h, 1);
      body.position.y = h / 2;
      const roof = new THREE.Mesh(sharedGeo('towerRoof', () => new THREE.ConeGeometry(1.35, 1.8, 12)), toon(rand() < 0.5 ? 0xff7eb6 : 0x4cc9f0));
      roof.position.y = h + 0.9;
      const win = new THREE.Mesh(sharedGeo('towerWin', () => new THREE.CircleGeometry(0.28, 12)), toon(0xffe47a, { emissive: 0x554400 }));
      win.position.set(0, h * 0.7, 1.02);
      g.add(body, roof, win);
      return g;
    }
    return makeTree(rand, 0.8 + rand() * 0.6, th.leaves);
  }

  buildBackdrop() {
    const s = this.scene;
    const th = this.theme;
    const rand = seeded(12 + this.levelIndex * 7);
    for (let i = 0; i < 26; i++) {
      const r = 5 + rand() * 7;
      const h = new THREE.Mesh(sharedGeo('hill', () => new THREE.SphereGeometry(1, 24, 14)), toon(th.hills[i % 3]));
      h.scale.set(r * 1.3, r, r);
      h.position.set(i * 7 - 10 + rand() * 4, -r * 0.35, -16 - rand() * 14);
      s.add(h);
    }
    for (let i = 0; i < 30; i++) {
      const t = this.makeProp(rand);
      t.position.set(rand() * this.width, 0.5 + rand() * 1.5, -6 - rand() * 6);
      s.add(t);
    }
    for (let i = 0; i < 18; i++) {
      const c = makeCloud(rand, 1.2 + rand() * 1.6);
      if (th.cloud) c.traverse((o) => { if (o.isMesh) o.material = toon(th.cloud); });
      c.position.set(rand() * (this.width + 30) - 15, 12 + rand() * 8, -18 - rand() * 12);
      s.add(c);
    }
  }

  // ---------- players ----------

  leader() {
    let best = null;
    for (const e of this.ents) if (e.state === 'play' && (!best || e.body.x > best.body.x)) best = e;
    return best;
  }

  bubbleUp(ent) {
    if (ent.state !== 'play') return;
    ent.state = 'bubble';
    ent.t = 0;
    ent.bubble.visible = true;
    ent.body.vx = ent.body.vy = 0;
    this.game.audio.play('bubble');
  }

  updatePlayers(dt) {
    const half = this.viewHalfSize(this.camDist).w;
    const lead = this.leader();
    for (const ent of this.ents) {
      const b = ent.body;
      const inp = this.input(ent.p) || { x: 0, y: 0, a: false, aPressed: false };
      ent.invuln = Math.max(0, ent.invuln - dt);

      if (ent.state === 'bubble') {
        ent.t += dt;
        // back to the leader, or (alone) to where you last stood, but never behind the last checkpoint
        const cp = this.checkpoint;
        const back = cp && ent.lastSafe.x < cp.x ? { x: cp.x, y: cp.y } : ent.lastSafe;
        const target = lead ? { x: lead.lastSafe.x - 0.8, y: lead.lastSafe.y + 2.4 } : { x: back.x, y: back.y + 2 };
        const dx = target.x - b.x, dy = target.y - b.y;
        const d = Math.hypot(dx, dy);
        const sp = Math.min(d / dt, 6 + d * 1.5);
        if (d > 0.01) { b.x += (dx / d) * sp * dt; b.y += (dy / d) * sp * dt; }
        if (ent.t > 1 && (d < 0.5 || (inp.aPressed && ent.t > 1.4))) {
          ent.state = 'play';
          ent.bubble.visible = false;
          ent.invuln = 1.2;
          b.vy = 5;
          this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.6, 0.4), ent.p.color, { count: 10, size: 0.3 });
          this.game.audio.play('pop');
        }
        ent.bubble.position.set(b.x, b.y + 0.55, 0);
        ent.bubble.scale.setScalar(1 + Math.sin(this.time * 7) * 0.05);
        ent.ch.spin += dt * 2;
      } else if (ent.state === 'done') {
        b.vx = 0;
        b.vy = Math.max(PHYS.maxFall, b.vy - PHYS.gravity * dt);
        moveBody(b, dt, this.solids);
        if (b.grounded && Math.random() < dt * 1.5) { b.vy = 9; ent.ch.squash(1.3); }
        ent.facing = 0;
        ent.ch.spin = 0;
      } else {
        ent.ch.spin = 0;
        const ctrl = this.state === 'play' && ent.stun <= 0 ? inp : { x: 0, y: 0, a: false, aPressed: false };
        ent.stun -= dt;
        const j = skyControl(b, ctrl, dt, ent.phys, this.windAt(b));
        if (j) { ent.ch.squash(1.3); this.game.audio.play(j === 4 ? 'whoosh' : j === 2 ? 'doubleJump' : 'jump'); }
        if (j === 3) this.puffs.burst(new THREE.Vector3(b.x - Math.sign(b.vx) * 0.35, b.y + 0.4, 0.4), 0xffffff, { count: 6, size: 0.25 });
        if (b.lock > 0) ent.facing = Math.sign(b.vx);
        else if (Math.abs(ctrl.x) > 0.2) ent.facing = Math.sign(ctrl.x);
        const pounding = !!b.pound;
        moveBody(b, dt, this.solids.concat(this.headTops(ent)));
        this.afterMove(ent, pounding);
        ent.ch.spin = pounding ? Math.min(1, ent.ch.spin + dt * 8) : 0;
        if (b.justLanded) ent.ch.squash(0.75);
        const g = b.grounded ? b.ground : null;
        if (g?.spring && b.vy <= 0) {
          b.vy = pounding ? SUPER_SPRING : SPRING;
          b.pound = 0;
          b.lastWall = 0;
          b.grounded = false;
          g.squish = 1;
          ent.ch.squash(1.45);
          this.game.audio.play('boing');
        }
        if (g?.crumble) {
          const cr = this.crumbles.find((k) => k.solid === g);
          if (cr && cr.state === 'idle') { cr.state = 'shake'; cr.t = 0.45; }
        }
        if (g && !g.oneWay && !g.head && !g.spring && !g.crumble && !g.brick) ent.lastSafe = { x: b.x, y: b.y };
        b.x = THREE.MathUtils.clamp(b.x, 0.4, this.width - 0.4);
        if (b.y < -3) {
          this.bubbleUp(ent);
          this.falls = (this.falls || 0) + 1; // the genre passport: a level without a fall is a trial
          // many falls in this level: offer forgiving timing, a slower game, then (not in the story) a skip
          const canSkip = !this.campaign && this.levelIndex + 1 <= SKYHOP_LEVELS.length;
          struggle(this, ent.p, 'timing', `sky.${this.levelIndex}`, { skip: canSkip ? () => this.skipLevel() : null });
        }
        this.updateCheckpoints(ent);
        if (b.x < this.camX - half - 0.5 || b.x > this.camX + half + 0.5) this.bubbleUp(ent);

        if (this.flag && ent.state === 'play' && Math.abs(b.x - this.flag.x) < 0.8 && b.y < this.flag.y + 6) this.reachFlag(ent);
      }

      ent.ch.faceSide(ent.facing || 1);
      if (ent.state === 'done') ent.ch.targetYaw = 0;
      ent.ch.group.position.set(b.x, b.y, 0);
      ent.ch.group.visible = invulnBlink(ent.ch, ent.invuln > 0, this.time, 7);
      ent.ch.update(dt, { moving: Math.min(1, Math.abs(b.vx) / PHYS.speed), grounded: b.grounded || ent.state === 'bubble', vy: b.vy });
    }
  }

  /** Other players' heads act like little one-way platforms. */
  headTops(self) {
    const out = [];
    for (const e of this.ents) {
      if (e === self || e.state !== 'play') continue;
      out.push({ x: e.body.x - 0.35, y: e.body.y + 1.0, w: 0.7, h: 0.1, oneWay: true, head: true, dx: 0, dy: 0 });
    }
    return out;
  }

  reachFlag(ent) {
    ent.state = 'done';
    if (this.signsOn && this.levelIndex === 0) markTutorial(this.game, [ent.p], 'skyhop'); // level 1's signs: done
    overcame(this, `sky.${this.levelIndex}`);
    this.finishOrder = (this.finishOrder || 0) + 1;
    ent.place = this.finishOrder;
    this.game.audio.play('star');
    this.confetti.burst(new THREE.Vector3(this.flag.x, this.flag.y + 3, 0.5), 0, { count: 30, speed: 7, colors: GEM_COLORS });
    if (!this.firstFinisher) {
      this.firstFinisher = ent;
      this.flag.cloth.material = toon(ent.p.color);
      this.finishTimer = FINISH_TIME;
      if (this.ents.length > 1) this.game.ui.banner(t('sky.madeIt', { name: ent.p.name }), t('sky.everyone'), 1600);
    }
    if (this.ents.every((e) => e.state === 'done')) this.end();
  }

  updateMovers(dt) {
    for (const mv of this.movers) {
      const v = mv.base + Math.sin(this.time * mv.speed + mv.phase) * mv.range;
      if (mv.axis === 'x') {
        mv.solid.dx = v - mv.solid.x;
        mv.solid.x = v;
      } else {
        mv.solid.dy = v - mv.solid.y;
        mv.solid.y = v;
      }
      mv.mesh.position.set(mv.solid.x + 1.5, mv.solid.y + 0.15, 0);
    }
    for (const sp of this.springs) {
      sp.squish = Math.max(0, sp.squish - dt * 4);
      const k = 1 - Math.sin(sp.squish * Math.PI) * 0.35;
      sp.mesh.scale.set(0.45 * (2 - k), 0.45 * k, 0.45 * (2 - k));
    }
    for (const cr of this.crumbles) {
      if (cr.state === 'shake') {
        cr.t -= dt;
        cr.mesh.position.x = cr.home.x + Math.sin(this.time * 60) * 0.05;
        if (cr.t <= 0) {
          cr.state = 'gone';
          cr.t = 3.5;
          cr.vy = 0;
          this.solids = this.solids.filter((s) => s !== cr.solid);
          for (const e of this.ents) if (e.body.ground === cr.solid) { e.body.grounded = false; e.body.ground = null; }
          this.puffs.burst(cr.home, 0xd7b98a, { count: 6, size: 0.3 });
        }
      } else if (cr.state === 'gone') {
        cr.t -= dt;
        cr.vy -= 30 * dt;
        if (cr.mesh.visible) {
          cr.mesh.position.y += cr.vy * dt;
          if (cr.mesh.position.y < -4) cr.mesh.visible = false;
        }
        const blocked = this.ents.some((e) => e.state === 'play' && overlaps(e.body, cr.solid));
        if (cr.t <= 0 && !blocked) {
          cr.state = 'idle';
          cr.mesh.visible = true;
          cr.mesh.position.copy(cr.home);
          cr.mesh.scale.setScalar(0.01);
          this.solids.push(cr.solid);
        }
      } else if (cr.mesh.scale.x < 1) {
        cr.mesh.scale.setScalar(Math.min(1, cr.mesh.scale.x + dt * 4));
      }
    }
  }

  updateGems(dt) {
    for (const g of this.gems) {
      if (g.taken) continue;
      g.mesh.rotation.y += dt * (g.big ? 2 : 3);
      g.mesh.position.y = g.y + Math.sin(this.time * 3 + g.x) * 0.1;
      for (const e of this.ents) {
        if (e.state !== 'play') continue;
        if (Math.abs(e.body.x - g.x) < 0.75 && g.y > e.body.y - 0.3 && g.y < e.body.y + 1.5) {
          g.taken = true;
          this.scene.remove(g.mesh);
          e.gems += g.value;
          this.teamGems += g.value;
          this.game.audio.play(g.big ? 'star' : 'coin');
          this.confetti.burst(new THREE.Vector3(g.x, g.y, 0.4), 0, { count: g.big ? 24 : 8, speed: 4, size: 0.12, colors: GEM_COLORS });
          break;
        }
      }
    }
  }

  updateEnemies(dt) {
    for (const en of this.enemies) {
      if (!en.alive) {
        en.squash += dt * 3;
        en.mesh.scale.set(1 + en.squash, Math.max(0.05, 1 - en.squash * 2), 1 + en.squash);
        if (en.squash > 0.5 && en.mesh.parent) this.scene.remove(en.mesh);
        this.reviveEnemy(en, dt);
        continue;
      }
      const b = en.body;
      if (Math.abs(b.x - this.camX) > 30) continue;
      const own = this.moveSpecial(en, dt);
      if (!own) {
        b.vx = en.dir * 2;
        b.vy = Math.max(-16, b.vy - 34 * dt);
        moveBody(b, dt, this.solids);
      }
      if (b.wallHit) en.dir = -b.wallHit;
      if (b.grounded && !solidAt(this.solids, b.x + en.dir * 0.5, b.y - 0.1)) en.dir = -en.dir;
      if (b.y < -4) { en.alive = false; continue; }
      en.mesh.position.set(b.x, b.y, 0);
      en.mesh.rotation.y = en.dir * 0.8;
      en.mesh.userData.body.position.y = 0.45 + Math.abs(Math.sin(this.time * 9 + b.x)) * 0.08;

      for (const e of this.ents) {
        if (e.state !== 'play' || e.invuln > 0) continue;
        const pb = e.body;
        if (!boxesTouch(pb, b, -0.05)) continue;
        if (pb.vy < 0 && pb.y > b.y + 0.35 && en.kind !== 's') { this.bopEnemy(en, e); break; } else this.knock(e, b.x);
      }
    }
  }

  updateCamera(dt) {
    const active = this.ents.filter((e) => e.state === 'play' || e.state === 'done');
    const xs = active.length ? active.map((e) => e.body.x) : this.ents.map((e) => e.body.x);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const maxDist = this.fitDistance(34, ROWS + 2);
    const minDist = this.fitDistance(22, ROWS + 2);
    const want = THREE.MathUtils.clamp(this.fitDistance(maxX - minX + 8, ROWS + 2), minDist, maxDist);
    this.camDist = THREE.MathUtils.lerp(this.camDist, want, Math.min(1, dt * 2));
    const half = this.viewHalfSize(this.camDist).w;
    let cx = (minX + maxX) / 2;
    if (maxX - minX > half * 2 - 4) cx = maxX - half + 2;
    cx = THREE.MathUtils.clamp(cx, half, this.width - half);
    this.camX = THREE.MathUtils.lerp(this.camX, cx, Math.min(1, dt * 3));
    this.camera.position.set(this.camX, ROWS / 2 + 1.5, this.camDist);
    this.camera.lookAt(this.camX, ROWS / 2 - 0.5, 0);
    this.sun.position.set(this.camX - 15, 30, 20);
    this.sun.target.position.set(this.camX, 0, 0);
    this.confettiOrigin = new THREE.Vector3(this.camX, ROWS / 2, 0);
  }

  end() {
    const ranked = [...this.ents].sort((a, b) => b.gems - a.gems);
    const finished = this.ents.filter((e) => e.state === 'done').length;
    const roster = this.game.roster;
    if (finished > 0 && (roster.progress.skyhop || 0) < this.levelIndex + 1) {
      roster.progress.skyhop = this.levelIndex + 1;
      roster.save();
    }
    if (finished > 0 && isSkipped(roster.progress, 'skyhop', this.levelIndex)) {
      roster.progress.skipped.skyhop = roster.progress.skipped.skyhop.filter((i) => i !== this.levelIndex); // done after all
      roster.save();
    }
    this.hasNext = !this.campaign && finished > 0 && this.levelIndex + 1 < SKYHOP_LEVELS.length;
    this.finish({
      title: finished === this.ents.length ? t('sky.allMade') : t('sky.youMade'),
      subtitle: `${esc(this.levelName())} · ${finished > 0 ? this.saveMedals() : ''}`,
      rows: ranked.map((e, i) => ({
        css: e.p.css, name: e.p.name, value: t('sky.gems', { n: e.gems }),
        detail: e.place === 1 ? t('sky.first') : t('sky.stomps', { n: e.stomps }),
        crown: i === 0 && e.gems > 0,
      })),
      stars: 3, won: finished > 0,
      action: this.hasNext ? t('sky.next') : t('footer.continue'),
    });
  }

  /** The genre passport (core/passport.js): a level counts once someone reached the flag. */
  passportStats() {
    const cleared = this.ents.some((e) => e.state === 'done');
    return { proper: cleared, cleared, falls: this.falls || 0, level: this.levelIndex, mastery: cleared ? [`lv${this.levelIndex}`] : [] };
  }

  /** Story campaign: how the team did (see scenes/story/stages.js). */
  campaignStats() {
    return { finished: this.ents.filter((e) => e.state === 'done').length, players: this.ents.length, gems: this.teamGems, totalGems: this.totalGems };
  }

  updateResults(dt) {
    if (this.state !== 'results') return false;
    this.resultsDelay -= dt;
    if (this.resultsDelay > 0) return true;
    const inputs = this.players.map((p) => this.input(p)).filter(Boolean);
    if (this.hasNext && inputs.some((d) => d.aPressed)) {
      const level = this.levelIndex + 1;
      this.state = 'leaving';
      this.game.transition(() => new PlatformerScene(this.game, { key: this.key, level }));
    } else if (inputs.some((d) => d.aPressed || (this.hasNext && d.bPressed))) {
      this.state = 'leaving';
      this.game.goHub(this.key);
    }
    return true;
  }

  update(dt) {
    this.updateMovers(dt);
    if (this.state === 'select') {
      this.updatePicker();
      for (const e of this.ents) e.ch.update(dt, {});
      return;
    }
    if (this.state === 'leaving') return;
    this.updatePlayers(dt);
    this.updateCamera(dt);
    this.updateMore(dt);
    this.updateSigns();
    if (this.updateResults(dt)) return;
    this.updateGems(dt);
    this.updateEnemies(dt);
    if (this.flag) this.flag.cloth.scale.y = 1 + Math.sin(this.time * 6) * 0.06;
    if (this.theme.falling && Math.random() < dt * 6) {
      const pos = new THREE.Vector3(this.camX + (Math.random() - 0.5) * 30, 15, (Math.random() - 0.5) * 4);
      this.confetti.burst(pos, 0, { count: 1, speed: 0.5, up: 0, gravity: -1.2, life: 6, drag: 0.2, size: 0.25, colors: this.theme.leaves });
    }

    if (this.finishTimer !== null && this.state === 'play') {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) this.end();
    }
    if (this.state !== 'intro' && this.state !== 'results') {
      const timer = this.finishTimer !== null && this.ents.length > 1 ? `<div class="pill">${t('sky.flagCloses')} <b class="big-num" style="font-size:1.3em">${Math.ceil(this.finishTimer)}</b></div>` : '';
      this.game.ui.setTop(`<div class="pill hud-title">${esc(this.levelName())}</div><div class="pill">${t('sky.hudGems')} <b>${this.teamGems}</b> / ${this.totalGems}</div>${this.storm?.nest && !this.storm.beaten ? `<div class="pill">${t('sky.nest')} <span style="display:inline-block;width:min(260px,26vw);height:14px;border-radius:99px;background:#e4dff0;overflow:hidden;vertical-align:middle"><i style="display:block;height:100%;width:${Math.round((100 * this.storm.hp) / this.storm.max)}%;background:#59607c;border-radius:99px"></i></span></div>` : ''}${timer}`);
    }
    this.game.ui.bar(this.players, (p) => this.ents.find((e) => e.p === p)?.gems ?? 0);
  }
}

Object.assign(PlatformerScene.prototype, SkyMore);
