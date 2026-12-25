import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { VotePicker } from '../../core/vote.js';
import { markA11y } from '../../core/outline.js';
import { ROOMS, WINGS, PAR } from './rooms.js';

// Portal Pals' second and third wing: light beams that travel through portals and light lamps, hot beams that send
// you back to the start (a crate stops both), and bars. Also the vote for a wing, and the gold star for a room done
// with as few portals as it takes.

addStrings({
  en: {
    'pw.what': 'Which rooms?', 'pw.all': 'All 12 rooms', 'pw.0': 'The Workshop', 'pw.1': 'The Light Lab', 'pw.2': 'The Old Tower',
    'pw.count': 'Portals: {n} · gold star: {g} or fewer', 'pw.gold': 'Gold star! Only {n} portals', 'pw.golds': 'Gold stars: {a} of {b}', 'pw.hot': 'Hot! Back to the start',
    'room.4.name': 'Bend the Light', 'room.4.hint': 'Light goes through portals too. The lamp opens the door with the same color.',
    'room.5.name': 'A Bit of Shade', 'room.5.hint': 'The red beam is hot. A crate stops it.',
    'room.6.name': 'One Pair, Three Jobs', 'room.6.hint': 'The same two portals can carry you, a crate, and the light.',
    'room.7.name': 'Lights Out, Lights On', 'room.7.hint': 'What is standing in the way of the light?',
    'room.8.name': 'Through the Bars', 'room.8.hint': 'You cannot get through the bars. Your portals can.',
    'room.9.name': 'One Crate, Two Buttons', 'room.9.hint': 'The crate is needed twice. How does it come along?',
    'room.10.name': 'The Hot Corridor', 'room.10.hint': 'Two crates, two jobs.',
    'room.11.name': 'The Tower Lamp', 'room.11.hint': 'The light has to come all the way back. Something must hold the door.',
  },
  no: {
    'pw.what': 'Hvilke rom?', 'pw.all': 'Alle 12 rommene', 'pw.0': 'Verkstedet', 'pw.1': 'Lyslabben', 'pw.2': 'Det gamle tårnet',
    'pw.count': 'Portaler: {n} · gullstjerne: {g} eller færre', 'pw.gold': 'Gullstjerne! Bare {n} portaler', 'pw.golds': 'Gullstjerner: {a} av {b}', 'pw.hot': 'Varmt! Tilbake til start',
    'room.4.name': 'Bøy lyset', 'room.4.hint': 'Lys går også gjennom portaler. Lampen åpner døra med samme farge.',
    'room.5.name': 'Litt skygge', 'room.5.hint': 'Den røde strålen er varm. En kasse stopper den.',
    'room.6.name': 'Ett par, tre jobber', 'room.6.hint': 'De samme to portalene kan frakte deg, en kasse og lyset.',
    'room.7.name': 'Lys av, lys på', 'room.7.hint': 'Hva er det som står i veien for lyset?',
    'room.8.name': 'Gjennom gitteret', 'room.8.hint': 'Du kommer ikke gjennom gitteret. Det gjør portalene dine.',
    'room.9.name': 'Én kasse, to knapper', 'room.9.hint': 'Kassen trengs to ganger. Hvordan får du den med?',
    'room.10.name': 'Den varme gangen', 'room.10.hint': 'To kasser, to jobber.',
    'room.11.name': 'Tårnlampa', 'room.11.hint': 'Lyset må hele veien tilbake. Noe må holde døra åpen.',
  },
});

const AIM = { '>': [1, 0], '<': [-1, 0], '^': [0, -1], v: [0, 1], '}': [1, 0], '{': [-1, 0], i: [0, -1], '!': [0, 1] };
const HOT = '}{i!';
export const LOOK = [
  { sky: ['#b9a7ff', '#ffe6f4'], sea: 0xd8ccff, floor: [0xf3ecff, 0xe6dcff], wall: 0x8a7bc4 },
  { sky: ['#7fd8e6', '#f2fbe4'], sea: 0xbfeae6, floor: [0xf2fbfa, 0xd9f0ee], wall: 0x4f8f9c },
  { sky: ['#2b2a55', '#a0688f'], sea: 0x4a3f74, floor: [0xcbbfd6, 0xb9abc8], wall: 0x5a4a6e },
];
/** A door, its button, and its lamp share a color. */
export const LETTER = { A: 0xff5d73, B: 0x3a86ff, C: 0x9b5de5, D: 0xff8c42 };
const M = (geo, color, x, y, z, o) => { const m = new THREE.Mesh(geo, toon(color, o)); m.position.set(x, y, z); return m; };

export const Light = {
  voteWing(go) {
    this.state = 'vote';
    this.picker = new VotePicker(this, {
      title: () => t('game.portal'),
      vote: { question: () => t('pw.what'), def: 'all', options: [{ value: 'all', label: () => t('pw.all') }, ...WINGS.map((_, i) => ({ value: i, label: () => t(`pw.${i}`) }))] },
      onDone: (v) => { this.picker = null; this.state = 'intro'; this.setWing(v); go(); },
    });
  },

  setWing(v) {
    this.wing = v;
    this.firstRoom = v === 'all' ? 0 : WINGS[v][0];
    this.lastRoom = v === 'all' ? ROOMS.length - 1 : this.firstRoom + WINGS[v][1] - 1;
    if (this.roomIndex !== this.firstRoom) this.loadRoom(this.firstRoom);
  },

  /** What a letter on the map is, for the three new kinds; null for the others. */
  lightCell(ch, c, r) {
    if (ch === 'G') return { t: 'bars' };
    if (ch in AIM) { this.lamps.push({ kind: 'emit', c, r, dir: AIM[ch], hot: HOT.includes(ch) }); return { t: 'wall' }; }
    if (ch >= '1' && ch <= '4') { const cell = { t: 'wall', lamp: { kind: 'lamp', c, r, letter: 'ABCD'[ch - 1], lit: false } }; this.lamps.push(cell.lamp); return cell; }
    return null;
  },

  buildLight(g, wallH) {
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) if (this.grid[r][c].t === 'bars') {
      const p = this.cellPos(c, r);
      for (const k of [-0.6, -0.2, 0.2, 0.6]) { const b = M(sharedGeo('pBar', () => new THREE.CylinderGeometry(0.08, 0.08, 1.8, 10)), 0x6a6f8c, p.x, 0.85, p.z + k); b.castShadow = true; g.add(b); }
      g.add(M(sharedGeo('pBarTop', () => new THREE.BoxGeometry(0.3, 0.14, 1.62)), 0x868bab, p.x, 1.75, p.z), M(sharedGeo('pBarFoot', () => new THREE.BoxGeometry(0.4, 0.1, 1.62)), 0x868bab, p.x, 0.05, p.z));
    }
    for (const l of this.lamps) {
      const p = this.cellPos(l.c, l.r), top = wallH(l.r, l.c), low = top < 1;
      if (l.kind === 'emit') {
        const [dc, dr] = l.dir, color = l.hot ? 0xff3b3b : 0xffd23f, gun = new THREE.Group();
        const pipe = M(sharedGeo('pGun', () => new THREE.CylinderGeometry(0.34, 0.5, 0.7, 18).rotateX(Math.PI / 2)), l.hot ? 0x4a2430 : 0x5a5170, 0, 0, 0.66), eye = new THREE.Mesh(sharedGeo('pGunEye', () => new THREE.SphereGeometry(0.27, 16, 12)), basic(color));
        eye.position.z = 0.98;
        gun.add(pipe, eye);
        gun.position.set(p.x, low ? 0.5 : 0.85, p.z);
        gun.rotation.y = Math.atan2(dc, dr);
        const cap = M(sharedGeo('pGunCap', () => new THREE.CylinderGeometry(0.46, 0.46, 0.18, 20)), color, p.x, top + 0.04, p.z);
        g.add(gun, cap);
        if (l.hot) markA11y(gun, 'enemy');
      } else {
        const color = LETTER[l.letter];
        l.glass = new THREE.Mesh(sharedGeo('pLamp', () => new THREE.SphereGeometry(0.52, 20, 14)), toon(0x6b6580).clone());
        l.glass.position.set(p.x, top + 0.28, p.z);
        l.halo = new THREE.Mesh(sharedGeo('pLampHalo', () => new THREE.RingGeometry(0.62, 0.86, 28).rotateX(-Math.PI / 2)), basic(color));
        l.halo.position.set(p.x, top + 0.07, p.z);
        g.add(l.glass, l.halo);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (this.cellAt(l.c + dc, l.r + dr).t === 'floor') { const f = M(sharedGeo('pLampFace', () => new THREE.CylinderGeometry(0.42, 0.42, 0.1, 22).rotateX(Math.PI / 2)), color, p.x + dc * 0.82, low ? 0.3 : 0.85, p.z + dr * 0.82); f.rotation.y = Math.atan2(dc, dr); g.add(f); }
      }
    }
    this.beamMeshes = [];
  },

  /** Follows every beam through the room: [from, to] pieces in world units, and which lamps are lit. */
  traceBeams() {
    this.beams = [];
    for (const l of this.lamps) l.lit = false;
    for (const e of this.lamps) {
      if (e.kind !== 'emit') continue;
      let { c, r } = e, [dc, dr] = e.dir, p = this.cellPos(c, r), from = { x: p.x + dc * 0.95, z: p.z + dr * 0.95 };
      for (let k = 0; k < 160; k++) {
        c += dc; r += dr;
        const cell = this.cellAt(c, r), q = this.cellPos(c, r), box = this.boxAt(c, r);
        if (cell.t !== 'wall' && cell.t !== 'pwall' && !(cell.t === 'door' && !cell.door.open) && !box) continue;
        const back = box ? 0.64 : 0.8;
        this.beams.push({ hot: e.hot, x0: from.x, z0: from.z, x1: q.x - dc * back, z1: q.z - dr * back });
        if (cell.lamp && !e.hot) cell.lamp.lit = true;
        const portal = cell.t === 'pwall' && this.portals.get(this.faceKey(c, r, -dc, -dr)), to = portal && this.pairOf(portal);
        if (!to) break;
        ({ c, r, dc, dr } = to);
        p = this.cellPos(c, r);
        from = { x: p.x + dc * 0.8, z: p.z + dr * 0.8 };
      }
    }
  },

  updateLight(dt) {
    if (!this.lamps.length) return;
    this.traceBeams();
    this.beams.forEach((b, i) => {
      let m = this.beamMeshes[i];
      if (!m) {
        m = new THREE.Group();
        m.add(new THREE.Mesh(sharedGeo('pBeam', () => new THREE.CylinderGeometry(0.09, 0.09, 1, 8).rotateX(Math.PI / 2)), basic(0xffffff)), new THREE.Mesh(sharedGeo('pBeamGlow', () => new THREE.CylinderGeometry(0.24, 0.24, 1, 12).rotateX(Math.PI / 2)), basic(0xffffff)));
        this.levelGroup.add(m);
        this.beamMeshes.push(m);
      }
      const len = Math.hypot(b.x1 - b.x0, b.z1 - b.z0), w = 1 + Math.sin(this.time * (b.hot ? 9 : 4) + i) * 0.12;
      m.visible = len > 0.05;
      m.position.set((b.x0 + b.x1) / 2, 0.75, (b.z0 + b.z1) / 2);
      m.rotation.y = Math.atan2(b.x1 - b.x0, b.z1 - b.z0);
      m.scale.set(w, w, Math.max(0.01, len));
      m.children[0].material = basic(b.hot ? 0xffd9d0 : 0xffffff);
      m.children[1].material = basic(b.hot ? 0xff3b3b : 0xffd23f, { transparent: true, opacity: 0.45 });
      if (b.hot && Math.random() < dt * 14) { const k = Math.random(); this.puffs.burst(new THREE.Vector3(b.x0 + (b.x1 - b.x0) * k, 0.8, b.z0 + (b.z1 - b.z0) * k), 0xff8c42, { count: 1, size: 0.14, life: 0.5, up: 1.5, gravity: -2 }); }
      else if (!b.hot && Math.random() < dt * 8) { const k = Math.random(); this.puffs.burst(new THREE.Vector3(b.x0 + (b.x1 - b.x0) * k, 0.8, b.z0 + (b.z1 - b.z0) * k), 0xfff1a8, { count: 1, size: 0.1, life: 0.6, gravity: 0 }); }
      if (b.hot && this.state === 'play' && !this.roomDone) for (const e of this.ents) this.burn(e, b);
    });
    this.beamMeshes.slice(this.beams.length).forEach((m) => { m.visible = false; });
    for (const l of this.lamps) if (l.glass) { const on = l.lit; l.glow = THREE.MathUtils.lerp(l.glow || 0, on ? 1 : 0, Math.min(1, dt * 8)); l.glass.material.color.set(0x6b6580).lerp(new THREE.Color(0xfff1a8), l.glow); l.glass.material.emissive?.set(0x000000).lerp(new THREE.Color(0xffc93c), l.glow * 0.7); l.halo.scale.setScalar(1 + l.glow * 0.25 * (1 + Math.sin(this.time * 5) * 0.3)); }
  },

  /** A hot beam: back to the start of the room. */
  burn(e, b) {
    if (e.exited) return;
    const x = THREE.MathUtils.clamp(e.x, Math.min(b.x0, b.x1), Math.max(b.x0, b.x1)), z = THREE.MathUtils.clamp(e.z, Math.min(b.z0, b.z1), Math.max(b.z0, b.z1));
    if (Math.hypot(e.x - x, e.z - z) > 0.42) return;
    this.puffs.burst(new THREE.Vector3(e.x, 0.8, e.z), 0xff8c42, { count: 14, size: 0.35, life: 0.5 });
    const p = this.cellPos(...this.spawnCells[e.index % this.spawnCells.length]);
    Object.assign(e, { x: p.x, z: p.z, vx: 0, vz: 0, tpCd: 0.3 });
    e.ch.squash(1.5);
    this.puffs.burst(new THREE.Vector3(e.x, 0.8, e.z), e.p.color, { count: 10, size: 0.3 });
    this.game.audio.play('dizzy');
    this.game.ui.toast(t('pw.hot'), 1200);
  },

  portalCount() { return this.ents.reduce((s, e) => s + e.placed, 0) - this.placedBefore; },

  /** The room is done: a gold star if it took no more portals than it has to. */
  judgeRoom() {
    const n = this.portalCount();
    this.golds[this.roomIndex] = n <= PAR[this.roomIndex];
    if (!this.golds[this.roomIndex]) return;
    this.game.ui.toast(t('pw.gold', { n }), 2200);
    this.game.audio.play('star');
    this.confetti.burst(new THREE.Vector3(0, 3, 0), COLORS.gold, { count: 40, speed: 8 });
  },
};
