import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MiniGame } from '../core/minigame.js';
import { t, addStrings } from '../core/i18n.js';
import { Character } from '../core/character.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../core/palette.js';
import { addLights, skyTexture } from '../core/world.js';
import { ROOMS, WINGS, PAR } from './portal/rooms.js';
import { Light, LETTER } from './portal/light.js';
import { LOOK, surroundings } from './portal/world.js';
import { ownHint } from '../core/hints.js';

// Top-down co-op portal rooms (the maps, and what the letters mean: portal/rooms.js; beams, lamps, and bars: portal/light.js).

addStrings({
  en: {
    'portal.intro': 'Get everyone to the star. Your pair of portals has your colour and your sign.',
    'portal.left': '{n} to go · hold [C] to start over',
    'portal.h.0': '[A]: shoot a portal', 'portal.h.1': '[B]: shoot the other one', 'portal.h.go': 'Walk into one of them',
  },
  no: {
    'portal.intro': 'Få alle til utgangen · [A] og [B] skyter de to portalene dine · paret ditt har din farge og ditt symbol',
    'portal.left': '{n} igjen · hold [C] for å starte på nytt',
    'portal.h.0': '[A]: skyt en portal', 'portal.h.1': '[B]: skyt den andre', 'portal.h.go': 'Gå inn i en av dem',
  },
});

// Every player's portal pair gets its own symbol as well as its color, so pairs are easy to tell
// apart (also without seeing colors). Shapes are drawn in a -1..1 box, y up: M move, L line, C curve.
const SYMBOLS = {
  star: [['M', 0, 1], ...Array.from({ length: 9 }, (_, i) => {
    const a = ((i + 1) / 10) * Math.PI * 2, r = i % 2 ? 1 : 0.45;
    return ['L', Math.sin(a) * r, Math.cos(a) * r];
  })],
  heart: [['M', 0, -0.9], ['C', -0.2, -0.65, -1, -0.25, -1, 0.3], ['C', -1, 0.85, -0.3, 1.0, 0, 0.55], ['C', 0.3, 1.0, 1, 0.85, 1, 0.3], ['C', 1, -0.25, 0.2, -0.65, 0, -0.9]],
  moon: [['M', 0.5, 0.95], ['C', -0.15, 0.95, -0.65, 0.5, -0.65, 0], ['C', -0.65, -0.5, -0.15, -0.95, 0.5, -0.95], ['C', 0.1, -0.7, -0.1, -0.35, -0.1, 0], ['C', -0.1, 0.35, 0.1, 0.7, 0.5, 0.95]],
  drop: [['M', 0, 1], ['C', 0.25, 0.55, 0.75, 0.1, 0.75, -0.3], ['C', 0.75, -0.75, 0.4, -1, 0, -1], ['C', -0.4, -1, -0.75, -0.75, -0.75, -0.3], ['C', -0.75, 0.1, -0.25, 0.55, 0, 1]],
  bolt: [['M', 0.25, 1], ['L', -0.55, -0.1], ['L', -0.05, -0.1], ['L', -0.25, -1], ['L', 0.55, 0.15], ['L', 0.05, 0.15]],
  diamond: [['M', 0, 1], ['L', 0.7, 0], ['L', 0, -1], ['L', -0.7, 0]],
};
const SYMBOL_ORDER = ['star', 'heart', 'moon', 'drop', 'bolt', 'diamond'];

function symbolShape(name) {
  const sh = new THREE.Shape();
  for (const [op, ...v] of SYMBOLS[name]) {
    if (op === 'M') sh.moveTo(v[0], v[1]);
    else if (op === 'L') sh.lineTo(v[0], v[1]);
    else sh.bezierCurveTo(...v);
  }
  sh.closePath();
  return sh;
}
const symbolGeo = (name) => sharedGeo(`pSym_${name}`, () => new THREE.ShapeGeometry(symbolShape(name), 10));

/** The same symbol as a tiny inline SVG for the HUD. */
function symbolSvg(name, css) {
  const f = (n) => (Math.round(n * 100) / 100).toString();
  const d = SYMBOLS[name].map(([op, ...v]) => op + v.map((n, i) => f(i % 2 ? -n : n)).join(' ')).join(' ') + ' Z';
  return `<svg viewBox="-1.2 -1.2 2.4 2.4" width="1.1em" height="1.1em" style="vertical-align:-0.15em"><path d="${d}" fill="${css}" stroke="#2b2340" stroke-width="0.18" stroke-linejoin="round"/></svg>`;
}

/** A lighter tint of a color (for the second portal of a pair). */
function tint(hex, k) {
  return new THREE.Color(hex).lerp(new THREE.Color(0xffffff), k).getHex();
}

const CELL = 1.6;
const PR = 0.42;
const SPEED = 5.2;
const BOLT_SPEED = 24;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class PortalScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.holdButtons = ['c']; // hold to toggle ("Help me play", input.js): holding [C] resets the room (as holding both portal buttons does)
    this.camera.fov = 40;
    this.lights = addLights(this.scene, { size: 22, dir: new THREE.Vector3(-0.4, 1, 0.5) });

    this.roomIndex = 0;
    this.levelGroup = null;
    this.bolts = [];
    this.portals = new Map(); // face key -> portal
    this.resetHold = 0;

    // Symbols follow the player's color (Coral is always the star...), never two the same.
    const used = new Set();
    this.ents = this.players.map((p, i) => {
      const ch = new Character(p.color, { hat: p.hat, animal: p.animal });
      this.scene.add(ch.group);
      const aim = new THREE.Mesh(sharedGeo('pAim', () => new THREE.ConeGeometry(0.2, 0.45, 3)), toon(p.color));
      aim.rotation.x = -Math.PI / 2;
      this.scene.add(aim);
      let k = Math.max(0, PLAYER_COLORS.findIndex((c) => c.hex === p.color));
      while (used.has(k % SYMBOL_ORDER.length)) k++;
      used.add(k % SYMBOL_ORDER.length);
      const symbol = SYMBOL_ORDER[k % SYMBOL_ORDER.length];
      // A little badge with your symbol floats over your head, so you know which portals are yours.
      const badge = new THREE.Group();
      const back = new THREE.Mesh(symbolGeo(symbol), basic(COLORS.ink));
      back.scale.setScalar(0.34);
      back.position.z = -0.01;
      const front = new THREE.Mesh(symbolGeo(symbol), basic(p.color));
      front.scale.setScalar(0.27);
      badge.add(back, front);
      badge.rotation.x = -0.75;
      this.scene.add(badge);
      return {
        p, ch, aim, badge, symbol, index: i, x: 0, z: 0, vx: 0, vz: 0, dc: 0, dr: 1,
        css: p.css, slots: [null, null], tpCd: 0, pushT: 0, exited: false, exitT: 0,
        placed: 0, pushes: 0, hintDots: null,
      };
    });

    // opts.room / opts.rooms play only part of the rooms (used by the story campaign).
    this.firstRoom = Math.min(ROOMS.length - 1, opts.room || 0);
    this.lastRoom = opts.rooms ? Math.min(ROOMS.length, this.firstRoom + opts.rooms) - 1 : ROOMS.length - 1;
    this.golds = {};
    this.wing = null; // (the story plays its own rooms)
    this.loadRoom(this.firstRoom);
    game.audio.playMusic('hub');
    const go = () => this.intro(t('game.portal'), t('portal.intro'));
    if (this.campaign || opts.rooms) go();
    else if (opts.wing !== undefined) { this.setWing(opts.wing); go(); } else this.voteWing(go);
  }

  retryOptions() {
    return { ...super.retryOptions(), ...(this.wing !== null ? { wing: this.wing } : {}) };
  }

  onLanguage() {
    this.picker?.render();
  }

  // ---------- room building ----------

  loadRoom(index) {
    if (this.levelGroup) {
      this.scene.remove(this.levelGroup);
      this.levelGroup.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    }
    for (const b of this.bolts) this.scene.remove(b.mesh);
    this.bolts = [];
    for (const portal of this.portals.values()) this.scene.remove(portal.mesh);
    this.portals.clear();
    for (const e of this.ents) e.slots = [null, null];
    this.placedBefore = this.ents.reduce((n, e) => n + e.placed, 0);

    this.roomIndex = index;
    this.room = ROOMS[index];
    const wing = WINGS.findIndex(([a, n]) => index >= a && index < a + n), look = LOOK[wing];
    this.scene.background?.dispose?.();
    this.scene.background = skyTexture(...look.sky);
    const { sun, hemi } = this.lights;
    sun.color.set(look.sun[0]); sun.intensity = look.sun[1];
    hemi.color.set(look.hemi[0]); hemi.groundColor.set(look.hemi[1]); hemi.intensity = look.hemi[2];
    this.lamps = [];
    const map = this.room.map;
    this.H = map.length;
    this.W = map[0].length;
    this.levelGroup = new THREE.Group();
    this.scene.add(this.levelGroup);
    this.around?.dispose();
    this.around = surroundings(wing, (this.W * CELL) / 2, (this.H * CELL) / 2);
    this.scene.add(this.around.group);
    const g = this.levelGroup;

    this.grid = [];
    this.boxes = [];
    this.doors = [];
    this.plates = [];
    this.spawnCells = [];
    const floorTiles = [], wallTiles = [], pwallTiles = [];
    for (let r = 0; r < this.H; r++) {
      const row = [];
      for (let c = 0; c < this.W; c++) {
        const ch = map[r][c];
        let cell;
        const special = this.lightCell(ch, c, r);
        if (special) cell = special;
        else if (ch === '#') cell = { t: 'wall' };
        else if (ch === 'W') cell = { t: 'pwall' };
        else if (ch === ' ') cell = { t: 'pit' };
        else if (ch === 'E') cell = { t: 'exit' };
        else if (ch >= 'a' && ch <= 'd') cell = { t: 'plate', letter: ch.toUpperCase() };
        else if (ch >= 'A' && ch <= 'D') cell = { t: 'door', letter: ch };
        else cell = { t: 'floor' };
        if (ch === 'S') this.spawnCells.push([c, r]);
        if (ch === 'X') this.boxes.push({ c, r, home: [c, r] });
        row.push(cell);
        if (cell.t === 'wall') wallTiles.push([c, r]);
        else if (cell.t === 'pwall') pwallTiles.push([c, r]);
        else if (cell.t !== 'pit') floorTiles.push([c, r]);
      }
      this.grid.push(row);
    }

    // Floor slabs.
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const floor = new THREE.InstancedMesh(sharedGeo('pFloor', () => new RoundedBoxGeometry(CELL * 0.98, 0.5, CELL * 0.98, 2, 0.08)), toon(0xffffff), floorTiles.length);
    floorTiles.forEach(([c, r], i) => {
      const p = this.cellPos(c, r);
      m.makeTranslation(p.x, -0.25, p.z);
      floor.setMatrixAt(i, m);
      floor.setColorAt(i, col.set(look.floor[(c + r) % 2 ? 0 : 1]));
    });
    floor.receiveShadow = true;
    g.add(floor);
    // What is under the tiles, so a gap looks as deep as it is.
    const under = new THREE.InstancedMesh(sharedGeo('pUnder', () => new THREE.BoxGeometry(CELL, 2.6, CELL)), toon(look.side), floorTiles.length + wallTiles.length + pwallTiles.length);
    [...floorTiles, ...wallTiles, ...pwallTiles].forEach(([c, r], i) => { const p = this.cellPos(c, r); under.setMatrixAt(i, m.makeTranslation(p.x, -1.75, p.z)); });
    g.add(under);

    const wallH = (r, c) => (r === this.H - 1 ? 0.5 : this.lowWall(c, r) ? 0.9 : 1.8);
    const addWalls = (tiles, color, geoKey) => {
      for (const [c, r] of tiles) {
        const h = wallH(r, c);
        const p = this.cellPos(c, r);
        const w = new THREE.Mesh(sharedGeo(`${geoKey}${h}`, () => new RoundedBoxGeometry(CELL, h, CELL, 2, 0.1)), toon(color));
        w.position.set(p.x, h / 2 - 0.05, p.z);
        w.castShadow = w.receiveShadow = true;
        g.add(w);
      }
    };
    addWalls(wallTiles, look.wall, 'pWall');
    addWalls(pwallTiles, 0xffffff, 'pPwall');
    const rims = new THREE.InstancedMesh(sharedGeo('pRim', () => new RoundedBoxGeometry(CELL * 1.01, 0.14, CELL * 1.01, 1, 0.05)), toon(look.rim), wallTiles.length);
    wallTiles.forEach(([c, r], i) => { const p = this.cellPos(c, r); rims.setMatrixAt(i, m.makeTranslation(p.x, wallH(r, c) - 0.06, p.z)); });
    rims.receiveShadow = true;
    g.add(rims);
    // Thin colored trim on white walls so they read as "portal-friendly".
    for (const [c, r] of pwallTiles) {
      const p = this.cellPos(c, r);
      const trim = new THREE.Mesh(sharedGeo('pTrim', () => new THREE.BoxGeometry(CELL * 1.01, 0.12, CELL * 1.01)), toon(0x4cc9f0));
      trim.position.set(p.x, wallH(r, c) - 0.02, p.z);
      g.add(trim);
    }

    for (let r = 0; r < this.H; r++) {
      for (let c = 0; c < this.W; c++) {
        const cell = this.grid[r][c];
        const p = this.cellPos(c, r);
        if (cell.t === 'exit') {
          const pad = new THREE.Mesh(sharedGeo('pExit', () => new THREE.CylinderGeometry(CELL * 0.42, CELL * 0.45, 0.12, 24)), toon(COLORS.gold, { emissive: 0x443300 }));
          pad.position.set(p.x, 0.06, p.z);
          const star = new THREE.Mesh(sharedGeo('pExitStar', () => { const s = symbolShape('star'); return new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.12).scale(0.5, 0.5, 0.5); }), toon(COLORS.gold, { emissive: 0x443300 }));
          star.position.set(p.x, 1.2, p.z);
          star.castShadow = true;
          const shine = new THREE.Mesh(sharedGeo('pExitShine', () => new THREE.CylinderGeometry(CELL * 0.62, CELL * 0.38, 3.4, 24, 1, true)), basic(0xffe27a, { transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
          shine.position.set(p.x, 1.75, p.z);
          g.add(pad, star, shine);
          this.exitStar = star;
        } else if (cell.t === 'plate') {
          const plate = new THREE.Mesh(sharedGeo('pPlate', () => new THREE.CylinderGeometry(CELL * 0.36, CELL * 0.4, 0.16, 24)), toon(LETTER[cell.letter]));
          plate.position.set(p.x, 0.08, p.z);
          g.add(plate);
          this.plates.push({ c, r, letter: cell.letter, mesh: plate, pressed: false });
        } else if (cell.t === 'door') {
          const door = new THREE.Mesh(sharedGeo('pDoor', () => new RoundedBoxGeometry(CELL * 0.96, 1.7, CELL * 0.96, 2, 0.12)), toon(tint(LETTER[cell.letter], 0.35)));
          door.position.set(p.x, 0.85, p.z);
          door.castShadow = true;
          const stripe = new THREE.Mesh(sharedGeo('pDoorStripe', () => new THREE.BoxGeometry(CELL * 0.98, 0.2, CELL * 0.98)), toon(LETTER[cell.letter]));
          stripe.position.y = 0.3;
          door.add(stripe);
          g.add(door);
          cell.door = { c, r, letter: cell.letter, mesh: door, open: false, y: 0.85 };
          this.doors.push(cell.door);
        }
      }
    }

    this.buildLight(g, wallH);
    for (const b of this.boxes) {
      b.mesh = new THREE.Group();
      const crate = new THREE.Mesh(sharedGeo('pBox', () => new RoundedBoxGeometry(CELL * 0.8, CELL * 0.8, CELL * 0.8, 2, 0.12)), toon(0xffb347));
      crate.castShadow = true;
      const band = new THREE.Mesh(sharedGeo('pBoxBand', () => new THREE.BoxGeometry(CELL * 0.82, 0.16, CELL * 0.82)), toon(0xc98b5a));
      crate.add(band);
      b.mesh.add(crate);
      g.add(b.mesh);
      this.placeBox(b, b.c, b.r);
    }

    // Spawn players.
    this.ents.forEach((e, i) => {
      const [c, r] = this.spawnCells[i % this.spawnCells.length];
      const p = this.cellPos(c, r);
      const extra = Math.floor(i / this.spawnCells.length);
      e.x = p.x + extra * 0.7;
      e.z = p.z;
      e.vx = e.vz = 0;
      e.dc = 1; e.dr = 0;
      e.exited = false;
      e.exitT = 0;
      e.ch.group.visible = true;
      e.ch.group.scale.setScalar(1);
      e.badge.visible = true;
    });

    this.frame();
    this.roomDone = false;
  }

  placeBox(b, c, r) {
    b.c = c; b.r = r;
    const p = this.cellPos(c, r);
    b.mesh.position.set(p.x, CELL * 0.4, p.z);
    b.anim = null;
  }

  cellPos(c, r) {
    return { x: (c - (this.W - 1) / 2) * CELL, z: (r - (this.H - 1) / 2) * CELL };
  }

  toCell(x, z) {
    return [Math.round(x / CELL + (this.W - 1) / 2), Math.round(z / CELL + (this.H - 1) / 2)];
  }

  cellAt(c, r) {
    if (r < 0 || r >= this.H || c < 0 || c >= this.W) return { t: 'wall' };
    return this.grid[r][c];
  }

  boxAt(c, r) {
    return this.boxes.find((b) => b.c === c && b.r === r && !b.falling);
  }

  /** The front wall, and walls inside the room that would hide the floor behind them, are low. */
  lowWall(c, r) {
    if (r === this.H - 1) return true;
    const above = this.cellAt(c, r - 1).t;
    return r > 0 && above !== 'wall' && above !== 'pwall' && above !== 'bars';
  }

  /** Can a player stand here? */
  walkable(c, r) {
    const cell = this.cellAt(c, r);
    if (cell.t === 'wall' || cell.t === 'pwall' || cell.t === 'pit' || cell.t === 'bars') return false;
    if (cell.t === 'door' && !cell.door.open) return false;
    return !this.boxAt(c, r);
  }

  frame() {
    const tilt = THREE.MathUtils.degToRad(54);
    const d = this.fitDistance(this.W * CELL + (this.wing === null ? 2 : 5), this.H * CELL * Math.sin(tilt) + 4);
    this.camera.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d + 0.8);
    this.camera.lookAt(0, 0, 0.8);
    this.confettiOrigin = new THREE.Vector3(0, 3, 0);
  }

  resize(w, h) {
    super.resize(w, h);
    if (this.grid) this.frame();
  }

  // ---------- portals ----------

  faceKey(c, r, dc, dr) {
    return `${c},${r},${dc},${dr}`;
  }

  shootBolt(e, slot) {
    const mesh = new THREE.Mesh(sharedGeo('pBolt', () => new THREE.SphereGeometry(0.2, 10, 8)), toon(slot === 0 ? e.p.color : tint(e.p.color, 0.55), { emissive: 0x222222 }));
    mesh.position.set(e.x, 0.9, e.z);
    this.scene.add(mesh);
    this.bolts.push({ e, slot, mesh, x: e.x + e.dc * 0.3, z: e.z + e.dr * 0.3, dc: e.dc, dr: e.dr, t: 0 });
    this.game.audio.play('bubble');
  }

  updateBolts(dt) {
    for (const b of this.bolts) {
      b.t += dt;
      const steps = 4;
      for (let s = 0; s < steps && !b.dead; s++) {
        b.x += b.dc * BOLT_SPEED * (dt / steps);
        b.z += b.dr * BOLT_SPEED * (dt / steps);
        const [c, r] = this.toCell(b.x, b.z);
        const cell = this.cellAt(c, r);
        if (cell.t === 'pwall') {
          this.placePortal(b.e, b.slot, c, r, -b.dc, -b.dr);
          b.dead = true;
        } else if (cell.t === 'wall' || (cell.t === 'door' && !cell.door.open) || b.t > 3) {
          this.fizzle(b);
        }
      }
      b.mesh.position.set(b.x, 0.9, b.z);
    }
    for (const b of this.bolts) if (b.dead) this.scene.remove(b.mesh);
    this.bolts = this.bolts.filter((b) => !b.dead);
  }

  fizzle(b) {
    b.dead = true;
    this.puffs.burst(new THREE.Vector3(b.x, 0.9, b.z), 0xffffff, { count: 6, size: 0.25, life: 0.35, gravity: 0 });
    this.game.audio.play('bump');
  }

  placePortal(e, slot, c, r, dc, dr) {
    const key = this.faceKey(c, r, dc, dr);
    const exit = this.cellAt(c + dc, r + dr);
    const taken = this.portals.get(key);
    if (exit.t === 'wall' || exit.t === 'pwall' || exit.t === 'pit' || exit.t === 'bars' || (taken && taken.owner !== e)) {
      this.fizzle({ x: this.cellPos(c, r).x + dc * CELL * 0.5, z: this.cellPos(c, r).z + dr * CELL * 0.5 });
      return;
    }
    if (taken) this.removePortal(taken);
    if (e.slots[slot]) this.removePortal(e.slots[slot]);

    const p = this.cellPos(c, r);
    const low = this.lowWall(c, r);
    const mesh = new THREE.Group();
    // Both portals of a pair share the rim color and the symbol; the [A] portal is filled with the
    // color, the [B] portal with a pale tint of it.
    const col = e.p.color, pale = tint(col, 0.6);
    const ring = new THREE.Mesh(sharedGeo('pRing', () => new THREE.TorusGeometry(0.62, 0.13, 10, 28)), toon(col, { emissive: 0x111111 }));
    ring.scale.y = 1.35;
    const edge = new THREE.Mesh(sharedGeo('pEdge', () => new THREE.TorusGeometry(0.78, 0.04, 6, 32)), basic(COLORS.ink));
    edge.scale.y = 1.32;
    const fill = new THREE.Mesh(sharedGeo('pFill', () => new THREE.CircleGeometry(0.58, 28)), basic(slot === 0 ? col : pale, { transparent: true, opacity: 0.85 }));
    fill.scale.y = 1.35;
    fill.position.z = -0.01;
    const symBack = new THREE.Mesh(symbolGeo(e.symbol), basic(COLORS.ink));
    symBack.scale.setScalar(0.48);
    symBack.position.z = 0.03;
    const sym = new THREE.Mesh(symbolGeo(e.symbol), basic(slot === 0 ? COLORS.white : col));
    sym.scale.setScalar(0.4);
    sym.position.z = 0.04;
    // The symbol again on the floor in front of the portal: readable from above on any wall.
    const floorSym = new THREE.Group();
    const fsBack = new THREE.Mesh(symbolGeo(e.symbol), basic(COLORS.ink));
    fsBack.scale.setScalar(0.6);
    const fs = new THREE.Mesh(symbolGeo(e.symbol), basic(col));
    fs.scale.setScalar(0.5);
    fs.position.z = 0.005;
    floorSym.add(fsBack, fs);
    // Lie flat and stay upright on screen whichever wall the portal is on.
    floorSym.rotation.order = 'YXZ';
    floorSym.rotation.set(-Math.PI / 2, -Math.atan2(dc, dr), 0);
    // (Low portals on the front wall are drawn at 70%: keep their floor symbol full size.)
    floorSym.position.set(0, low ? -0.55 / 0.7 + 0.03 : -0.95 + 0.03, low ? 0.95 : 0.62);
    if (low) floorSym.scale.setScalar(1 / 0.7);
    // Sparkles in the pair color circle the rim.
    const sparks = [];
    for (let k = 0; k < 3; k++) {
      const sp = new THREE.Mesh(sharedGeo('pSpark', () => new THREE.OctahedronGeometry(0.09)), basic(k === 1 ? COLORS.white : col));
      mesh.add(sp);
      sparks.push(sp);
    }
    mesh.add(edge, ring, fill, symBack, sym, floorSym);
    mesh.position.set(p.x + dc * (CELL / 2 + 0.03), low ? 0.55 : 0.95, p.z + dr * (CELL / 2 + 0.03));
    mesh.rotation.y = Math.atan2(dc, dr);
    if (low) mesh.scale.setScalar(0.7);
    this.scene.add(mesh);
    const portal = { owner: e, slot, c, r, dc, dr, key, mesh, sparks, born: this.time };
    this.portals.set(key, portal);
    e.slots[slot] = portal;
    e.placed++;
    this.game.audio.play('trap');
    this.confetti.burst(mesh.position, 0, { count: 12, speed: 3, size: 0.12, life: 0.5, colors: [col, pale, COLORS.white] });
  }

  removePortal(portal) {
    this.scene.remove(portal.mesh);
    this.portals.delete(portal.key);
    if (portal.owner.slots[portal.slot] === portal) portal.owner.slots[portal.slot] = null;
  }

  pairOf(portal) {
    return portal.owner.slots[1 - portal.slot];
  }

  /** Free cell near the portal's exit, so nobody pops out inside a box. */
  exitCell(portal) {
    const c = portal.c + portal.dc, r = portal.r + portal.dr;
    if (this.walkable(c, r)) return [c, r];
    for (const [dc, dr] of DIRS) if (this.walkable(c + dc, r + dr)) return [c + dc, r + dr];
    return null;
  }

  // ---------- players ----------

  updatePlayer(e, dt) {
    if (e.exited) return;
    const inp = this.input(e.p) || { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false };
    const playing = this.state === 'play' && !this.roomDone;
    e.tpCd -= dt;
    const ix = playing ? inp.x : 0, iz = playing ? -inp.y : 0;
    if (Math.abs(ix) > 0.3 || Math.abs(iz) > 0.3) {
      if (Math.abs(ix) > Math.abs(iz)) { e.dc = Math.sign(ix); e.dr = 0; } else { e.dc = 0; e.dr = Math.sign(iz); }
    }
    const acc = 40 * dt;
    e.vx += THREE.MathUtils.clamp(ix * SPEED - e.vx, -acc, acc);
    e.vz += THREE.MathUtils.clamp(iz * SPEED - e.vz, -acc, acc);
    e.x += e.vx * dt;
    e.z += e.vz * dt;

    if (playing && inp.aPressed) this.shootBolt(e, 0);
    if (playing && inp.bPressed) this.shootBolt(e, 1);

    // Collide with blocked cells; walking into a portal teleports.
    const [pc, pr] = this.toCell(e.x, e.z);
    let pushing = false;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = pc + dc, r = pr + dr;
        const cell = this.cellAt(c, r);
        const box = this.boxAt(c, r);
        const blocked = cell.t === 'wall' || cell.t === 'pwall' || cell.t === 'pit' || cell.t === 'bars' || (cell.t === 'door' && !cell.door.open) || box;
        if (!blocked) continue;
        const cp = this.cellPos(c, r);
        const half = cell.t === 'pit' ? CELL / 2 - 0.25 : CELL / 2;
        const qx = THREE.MathUtils.clamp(e.x, cp.x - half, cp.x + half);
        const qz = THREE.MathUtils.clamp(e.z, cp.z - half, cp.z + half);
        const dx = e.x - qx, dz = e.z - qz;
        const d = Math.hypot(dx, dz);
        if (d >= PR || d < 1e-6) continue;
        const nx = dx / d, nz = dz / d;
        e.x = qx + nx * PR;
        e.z = qz + nz * PR;
        const axisX = Math.abs(nx) > Math.abs(nz);
        const fdc = axisX ? Math.sign(nx) : 0, fdr = axisX ? 0 : Math.sign(nz);
        // Use the stick as well as velocity: contact zeroes velocity, but holding toward a wall still means "go in".
        const into = Math.max(-(e.vx * fdc + e.vz * fdr), -(ix * fdc + iz * fdr) * SPEED);
        if (cell.t === 'pwall' && e.tpCd <= 0 && into > 1) {
          const portal = this.portals.get(this.faceKey(c, r, fdc, fdr));
          const pair = portal && this.pairOf(portal);
          if (pair && this.teleport(e, pair)) return;
        }
        if (box && into > 1 && playing) {
          pushing = true;
          e.pushT += dt;
          if (e.pushT > 0.15) {
            e.pushT = 0;
            this.pushBox(box, -fdc, -fdr, e);
          }
        }
        const vn = e.vx * nx + e.vz * nz;
        if (vn < 0) { e.vx -= vn * nx; e.vz -= vn * nz; }
      }
    }
    if (!pushing) e.pushT = 0;

    // Exit.
    const [ec, er] = this.toCell(e.x, e.z);
    if (this.cellAt(ec, er).t === 'exit' && !this.roomDone) {
      e.exitT += dt;
      if (e.exitT > 0.3) {
        e.exited = true;
        e.ch.group.visible = false;
        e.aim.visible = false;
        e.badge.visible = false;
        this.game.audio.play('star');
        this.confetti.burst(new THREE.Vector3(e.x, 1, e.z), 0, { count: 24, speed: 5, colors: [e.p.color, COLORS.gold, COLORS.white] });
        return;
      }
    } else {
      e.exitT = 0;
    }

    const sp = Math.hypot(e.vx, e.vz);
    e.ch.face(e.dc, e.dr);
    e.ch.group.position.set(e.x, 0, e.z);
    e.ch.update(dt, { moving: Math.min(1, sp / SPEED), grounded: true });
    e.aim.visible = playing;
    e.aim.position.set(e.x + e.dc * 0.85, 0.08, e.z + e.dr * 0.85);
    e.badge.position.set(e.x, 2.05 + Math.sin(this.time * 3 + e.index) * 0.06, e.z);
    e.aim.rotation.z = -Math.atan2(e.dc, -e.dr);
  }

  /**
   * Standing close to a portal shows a trail of dots on the floor to its partner, flowing from the
   * portal you are near to the place you would pop out.
   */
  updatePairHints() {
    const active = this.state === 'play' && !this.roomDone;
    for (const owner of this.ents) {
      const [p0, p1] = owner.slots;
      let from = null, to = null;
      if (active && p0 && p1) {
        for (const e of this.ents) {
          if (e.exited) continue;
          for (const [a, b] of [[p0, p1], [p1, p0]]) {
            const m = this.mouth(a);
            if (Math.hypot(e.x - m.x, e.z - m.z) < 2.2) { from = a; to = b; }
          }
        }
      }
      if (!owner.hintDots) {
        owner.hintDots = Array.from({ length: 18 }, () => {
          const d = new THREE.Mesh(symbolGeo(owner.symbol), basic(owner.p.color));
          d.rotation.x = -Math.PI / 2;
          d.scale.setScalar(0.13);
          d.visible = false;
          this.scene.add(d);
          return d;
        });
      }
      const show = !!from;
      const a = show && this.mouth(from), b = show && this.mouth(to);
      const len = show ? Math.hypot(b.x - a.x, b.z - a.z) : 0;
      const n = show ? Math.min(owner.hintDots.length, Math.max(2, Math.floor(len / 0.7))) : 0;
      owner.hintDots.forEach((d, i) => {
        d.visible = i < n;
        if (!d.visible) return;
        const k = ((i + (this.time * 1.5) % 1) / n);
        d.position.set(a.x + (b.x - a.x) * k, 0.06, a.z + (b.z - a.z) * k);
        d.scale.setScalar(0.13 + 0.1 * Math.sin(k * Math.PI));
      });
    }
  }

  /** Floor point just in front of a portal. */
  mouth(portal) {
    const p = this.cellPos(portal.c, portal.r);
    return { x: p.x + portal.dc * (CELL / 2 + 0.6), z: p.z + portal.dr * (CELL / 2 + 0.6) };
  }

  teleport(e, dest) {
    const cell = this.exitCell(dest);
    if (!cell) return false;
    const p = this.cellPos(cell[0], cell[1]);
    this.puffs.burst(new THREE.Vector3(e.x, 0.8, e.z), e.p.color, { count: 8, size: 0.25, gravity: 0, life: 0.4 });
    e.x = p.x - dest.dc * 0.2;
    e.z = p.z - dest.dr * 0.2;
    const sp = Math.max(3, Math.hypot(e.vx, e.vz));
    e.vx = dest.dc * sp;
    e.vz = dest.dr * sp;
    e.dc = dest.dc; e.dr = dest.dr;
    e.ch.yaw = Math.atan2(dest.dc, dest.dr);
    e.ch.squash(1.3);
    e.tpCd = 0.35;
    e.through = true;
    this.game.audio.play('whoosh');
    this.puffs.burst(new THREE.Vector3(e.x, 0.8, e.z), e.p.color, { count: 8, size: 0.25, gravity: 0, life: 0.4 });
    return true;
  }

  pushBox(box, dc, dr, by) {
    if (box.anim) return;
    const tc = box.c + dc, tr = box.r + dr;
    const target = this.cellAt(tc, tr);
    if (target.t === 'pwall') {
      const portal = this.portals.get(this.faceKey(tc, tr, -dc, -dr));
      const pair = portal && this.pairOf(portal);
      if (!pair) return;
      const c = pair.c + pair.dc, r = pair.r + pair.dr;
      if (!this.walkable(c, r)) return;
      this.puffs.burst(box.mesh.position, 0xffb347, { count: 8, size: 0.3, gravity: 0, life: 0.4 });
      this.placeBox(box, c, r);
      box.mesh.scale.setScalar(0.3);
      this.game.audio.play('whoosh');
      by.pushes++;
      return;
    }
    if (target.t === 'wall' || target.t === 'bars' || (target.t === 'door' && !target.door.open) || this.boxAt(tc, tr)) return;
    const from = box.mesh.position.clone();
    box.c = tc; box.r = tr;
    const to = this.cellPos(tc, tr);
    box.anim = { from, to: new THREE.Vector3(to.x, CELL * 0.4, to.z), t: 0 };
    if (target.t === 'pit') box.falling = true;
    by.pushes++;
    this.game.audio.play('land');
  }

  updateBoxes(dt) {
    for (const b of this.boxes) {
      b.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 8));
      if (!b.anim) continue;
      b.anim.t += dt / 0.18;
      const k = Math.min(1, b.anim.t);
      b.mesh.position.lerpVectors(b.anim.from, b.anim.to, k);
      if (k >= 1 && !b.falling) b.anim = null;
      if (b.falling && k >= 1) {
        b.mesh.position.y -= dt * 12 * (b.anim.t - 0.8);
        if (b.mesh.position.y < -8) {
          // Lost boxes come back home so the room can't get stuck.
          b.falling = false;
          const [hc, hr] = b.home;
          if (this.walkable(hc, hr)) {
            this.placeBox(b, hc, hr);
            b.mesh.scale.setScalar(0.2);
            this.puffs.burst(b.mesh.position, 0xffffff, { count: 10, size: 0.35 });
          } else {
            b.falling = true;
          }
        }
      }
    }
  }

  updateSwitches(dt) {
    for (const pl of this.plates) {
      const pos = this.cellPos(pl.c, pl.r);
      pl.pressed = !!this.boxAt(pl.c, pl.r) || this.ents.some((e) => !e.exited && Math.abs(e.x - pos.x) < CELL * 0.5 && Math.abs(e.z - pos.z) < CELL * 0.5);
      pl.mesh.position.y = pl.pressed ? 0.02 : 0.08;
      pl.mesh.material = toon(pl.pressed ? 0x3ddc97 : LETTER[pl.letter]);
    }
    for (const d of this.doors) {
      const keys = [...this.plates, ...this.lamps].filter((p) => p.letter === d.letter); // buttons and lamps
      const open = keys.length > 0 && keys.every((p) => p.pressed || p.lit);
      if (open !== d.open) {
        d.open = open;
        this.game.audio.play(open ? 'select' : 'bump');
        if (!open) this.clearDoorway(d);
      }
      d.y = THREE.MathUtils.lerp(d.y, open ? -0.9 : 0.85, Math.min(1, dt * 10));
      d.mesh.position.y = d.y;
    }
  }

  /** Nudge anyone standing in a closing door to a free neighbor cell. */
  clearDoorway(d) {
    const p = this.cellPos(d.c, d.r);
    for (const e of this.ents) {
      if (e.exited || Math.abs(e.x - p.x) > CELL * 0.6 || Math.abs(e.z - p.z) > CELL * 0.6) continue;
      for (const [dc, dr] of DIRS) {
        if (this.walkable(d.c + dc, d.r + dr)) {
          const q = this.cellPos(d.c + dc, d.r + dr);
          e.x = q.x; e.z = q.z;
          break;
        }
      }
    }
  }

  separatePlayers() {
    const list = this.ents.filter((e) => !e.exited);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < PR * 1.8 && d > 1e-4) {
          const push = (PR * 1.8 - d) / 2;
          a.x -= (dx / d) * push; a.z -= (dz / d) * push;
          b.x += (dx / d) * push; b.z += (dz / d) * push;
        }
      }
    }
  }

  /** Somebody new to it: the one button, the other button, and through. */
  hintFor(e) {
    if (this.state !== 'play' || this.roomDone || e.exited || e.through) return null;
    return e.slots[0] && e.slots[1] ? 'portal.h.go' : e.slots[0] ? 'portal.h.1' : 'portal.h.0';
  }

  checkReset(dt) {
    const holding = this.players.some((p) => {
      const d = this.input(p);
      return d && ((d.a && d.b) || d.c); // both portal buttons, or [C] (one button to hold, or tap with hold to toggle)
    });
    this.resetHold = holding ? this.resetHold + dt : 0;
    if (this.resetHold > 1.3) {
      this.resetHold = 0;
      this.game.audio.play('whoosh');
      this.game.ui.toast(t('portal.reset'));
      this.game.input.clearLatches(); // hold to toggle: a latched [C] lets go after the reset
      this.loadRoom(this.roomIndex);
    }
  }

  roomCleared() {
    this.roomDone = true;
    this.game.audio.play('fanfare');
    if (this.wing !== null) this.judgeRoom();
    if (this.roomIndex < this.lastRoom) {
      this.game.ui.banner(t('portal.cleared'), t(`room.${this.roomIndex + 1}.name`), 1800);
      this.later(2.2, () => {
        this.game.ui.wipe(() => {
          this.loadRoom(this.roomIndex + 1);
          this.game.ui.toast(t(`room.${this.roomIndex}.hint`), 4000);
        });
      });
    } else {
      this.later(1.2, () => this.end());
    }
  }

  /** Story campaign: rooms cleared. */
  campaignStats() {
    return { rooms: this.roomIndex - this.firstRoom + (this.roomDone ? 1 : 0), roomCount: this.lastRoom - this.firstRoom + 1 };
  }

  end() {
    const ranked = [...this.ents].sort((a, b) => b.placed - a.placed), all = this.lastRoom - this.firstRoom + 1, golds = Object.values(this.golds).filter(Boolean).length;
    this.finish({
      title: t('portal.title'),
      subtitle: this.wing !== null ? t('pw.golds', { a: golds, b: all }) : t('portal.sub'),
      rows: ranked.map((e) => ({ css: e.p.css, name: e.p.name, value: `${e.placed}`, detail: t('portal.detail', { n: e.pushes }) })),
      stars: this.wing !== 'all' ? 3 : golds >= all * 0.75 ? 5 : 4,
    });
  }

  onStart() {
    this.game.ui.toast(t(`room.${this.roomIndex}.hint`), 4500);
  }

  update(dt) {
    if (this.state === 'vote') { this.picker?.update(dt); this.updateLight(dt); return; }
    for (const e of this.ents) this.updatePlayer(e, dt);
    this.separatePlayers();
    if (this.updateResults(dt)) return;
    this.updateBolts(dt);
    this.updateBoxes(dt);
    this.updateLight(dt);
    this.updateSwitches(dt);
    this.around?.update(this.time);
    // (beside them, not over: they start in a row, one behind the other)
    for (const e of this.ents) ownHint(this, e, this.hintFor(e), new THREE.Vector3(e.x + 2.7, 0.9, e.z));
    if (this.exitStar) {
      this.exitStar.rotation.y += dt * 2;
      this.exitStar.position.y = 1.2 + Math.sin(this.time * 3) * 0.15;
    }
    for (const portal of this.portals.values()) {
      const s = (this.lowWall(portal.c, portal.r) ? 0.7 : 1) * (1 + Math.sin(this.time * 4 + portal.c) * 0.04);
      portal.mesh.scale.setScalar(Math.min(s, (this.time - portal.born) * 6));
      portal.sparks.forEach((sp, k) => {
        const a = this.time * (portal.slot ? -2.2 : 2.2) + (k * Math.PI * 2) / 3;
        sp.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.95, 0.06);
        sp.rotation.y = this.time * 4;
      });
    }
    this.updatePairHints();
    if (this.state === 'play' && !this.roomDone) {
      this.checkReset(dt);
      if (this.ents.every((e) => e.exited)) this.roomCleared();
    }
    if (this.state !== 'intro') {
      const left = this.ents.filter((e) => !e.exited).length;
      this.game.ui.setTop(`<div class="pill hud-title">${t('portal.hud', { i: this.roomIndex - this.firstRoom + 1, n: this.lastRoom - this.firstRoom + 1, name: t(`room.${this.roomIndex}.name`) })}</div><div class="pill">${t('portal.left', { n: left })}</div>${this.wing !== null ? `<div class="pill">${t('pw.count', { n: this.portalCount(), g: PAR[this.roomIndex] })}</div>` : ''}`);
    }
    this.game.ui.bar(this.players, (p) => {
      const e = this.ents.find((x) => x.p === p);
      if (!e) return '';
      return `${symbolSvg(e.symbol, p.css)}${e.exited ? ' ' + t('portal.out') : ''}`;
    });
  }
}

Object.assign(PortalScene.prototype, Light);
