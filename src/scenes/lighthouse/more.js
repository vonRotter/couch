import * as THREE from 'three';
import { toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { ROOMS } from './rooms.js';
import { W, H, DIRS, TALL, tileX, tileZ, colOf, rowOf, inGrid, parseMap, groundOf } from './tiles.js';
import { THEMES, buildRoomStatic } from './build.js';
import { makeBush, makeBoulder, makeGrass, mesh, sph, cone } from './models.js';
import { makeEnemy } from './foes.js';

// Lighthouse Caves, the third layer (mixed into LighthouseEngine):
//   surroundings  outdoors you see the neighbouring screens and a moving sea; inside, the rock around the room
//   life in the air  butterflies and gulls, dust in the cellars, bubbles in the grotto, glowing motes in the dark
//   sword play    a third quick swing is a lunge (double hit); knocked pebbles fly back and hit their owners;
//                 [B] on the run, with nothing to talk to or lift: a roll that slips through any hit
//   Runa's ring   (h_trial, a cave on North Cove): three trials of enemy waves, then an endless one with a record.
//                 The third trial is won with the Bright Blade: with full hearts, every swing sends out a light.

addStrings({
  en: {
    'lh.place.ring': "Runa's Ring", 'lh.who.runa': 'Runa', 'lh.sign.ring': "Runa's Ring. For quick feet and brave hearts!",
    'lh.h.roll': 'roll',
    'lh.roll.hint': 'Run and press [B]: you roll, and nothing can hit you while you do!',
    'lh.lunge.hint': 'Three quick swings: the third one is a lunge. It hits twice as hard!',
    'lh.parry.hint': 'You can knock pebbles back at whoever spat them!',
    'lh.runa.nosword': 'This is a ring for swords. Come back when you have one!',
    'lh.runa.ask1': 'Welcome to my ring! First trial: three waves. Clear them all. Ready?',
    'lh.runa.ask2': 'Second trial: four waves, and they are meaner. Roll out of the way when they strike! Ready?',
    'lh.runa.ask3': 'Third trial: five waves, and a big one at the end. Win it, and my own sword secret is yours. Ready?',
    'lh.runa.ask4': 'You have won it all! Now the endless ring: how many waves can you clear? Your best: {n}. Ready?',
    'lh.runa.go': 'Ready!', 'lh.runa.later': 'Not yet',
    'lh.runa.win1': 'Well fought! Here are your shells. The second trial is waiting.',
    'lh.runa.win2': 'What feet you have! Shells and a tonic for you. One more trial...',
    'lh.runa.win3': 'Nobody has ever won my third trial! Then this is yours.',
    'lh.runa.blade': 'The Bright Blade! When all your hearts are full, every swing sends out a flash of light.',
    'lh.runa.end': 'You cleared {n} waves! {m} shells for you.', 'lh.runa.record': 'You cleared {n} waves: a new record! {m} shells for you.',
    'lh.runa.lose': 'Oof! Sit down for a moment. Look at what they do just before they strike, and try again!',
    'lh.ring.wave': 'Wave {n} of {m}', 'lh.ring.waveN': 'Wave {n}', 'lh.ring.locked': 'The ring is closed until the trial is over!',
    'lh.ring.lostAt': 'Oof! That was wave {n}. Sit down for a moment, and listen.',
    'lh.ring.pots': 'Pots! [B] lifts, [B] throws. No shell can stop one!',
    'lh.ring.why.blob': 'A blob squashes itself flat, then hops. Swing just as it hops at you!',
    'lh.ring.why.crab': 'A crab only runs sideways and straight ahead. Step off its line, then hit it!',
    'lh.ring.why.brute': 'A brute shows a red "!" before it runs. Step aside: it hits the wall and gets dizzy!',
    'lh.ring.why.bat': 'A bat wakes up when you come close. Stand still, face it and swing!',
    'lh.ring.why.spitter': 'A spitter puffs up before it spits. Swing at the pebble, and it flies back!',
    'lh.ring.why.shellback': 'A shellback hides behind its shield. Throw a pot, or roll past and hit its back!',
    'lh.ring.why.beetle': 'A beetle is too hard for a sword. Throw a pot: it lands on its back. Then hit it!',
    'lh.ring.why.wisp': 'A sword goes right through a wisp. Throw a pot at it!',
    'lh.ring.why.gull': 'A gull draws a red line before it dives. Get off the line!',
    'lh.ring.why.bigblob': 'The big blob lands on the red ring. Get out of the ring, then hit it!',
  },
  no: {
    'lh.place.ring': 'Runas ring', 'lh.who.runa': 'Runa', 'lh.sign.ring': 'Runas ring. For raske føtter og modige hjerter!',
    'lh.h.roll': 'rull',
    'lh.roll.hint': 'Løp og trykk [B]: da ruller du, og ingenting kan treffe deg så lenge!',
    'lh.lunge.hint': 'Tre raske hugg: det tredje er et utfall. Det treffer dobbelt så hardt!',
    'lh.parry.hint': 'Du kan slå steinene tilbake på den som spyttet dem!',
    'lh.runa.nosword': 'Dette er en ring for sverd. Kom tilbake når du har et!',
    'lh.runa.ask1': 'Velkommen til ringen min! Første prøve: tre bølger. Slå alle. Klar?',
    'lh.runa.ask2': 'Andre prøve: fire bølger, og de er slemmere. Rull unna når de slår til! Klar?',
    'lh.runa.ask3': 'Tredje prøve: fem bølger, og en stor en til slutt. Vinner du, får du min egen sverdhemmelighet. Klar?',
    'lh.runa.ask4': 'Du har vunnet alt! Nå er det den endeløse ringen: Hvor mange bølger klarer du? Din beste: {n}. Klar?',
    'lh.runa.go': 'Klar!', 'lh.runa.later': 'Ikke ennå',
    'lh.runa.win1': 'Godt kjempet! Her er skjellene dine. Den andre prøven venter.',
    'lh.runa.win2': 'For noen føtter! Skjell og en havdrikk til deg. Én prøve til ...',
    'lh.runa.win3': 'Ingen har noen gang vunnet den tredje prøven min! Da er denne din.',
    'lh.runa.blade': 'Lysklingen! Når alle hjertene dine er fulle, sender hvert hugg ut et lysglimt.',
    'lh.runa.end': 'Du klarte {n} bølger! {m} skjell til deg.', 'lh.runa.record': 'Du klarte {n} bølger: ny rekord! {m} skjell til deg.',
    'lh.runa.lose': 'Uff! Sett deg litt. Se på hva de gjør rett før de slår til, og prøv igjen!',
    'lh.ring.wave': 'Bølge {n} av {m}', 'lh.ring.waveN': 'Bølge {n}', 'lh.ring.locked': 'Ringen er stengt til prøven er over!',
    'lh.ring.lostAt': 'Uff! Det var bølge {n}. Sett deg litt og hør her.',
    'lh.ring.pots': 'Krukker! [B] løfter, [B] kaster. Ingen skall stopper dem!',
    'lh.ring.why.blob': 'En klump gjør seg flat før den hopper. Slå akkurat når den hopper mot deg!',
    'lh.ring.why.crab': 'En krabbe løper bare rett fram. Gå ut av linja dens, og slå så!',
    'lh.ring.why.brute': 'En bølle viser et rødt «!» før den løper. Gå til siden: Da treffer den veggen og blir svimmel!',
    'lh.ring.why.bat': 'En flaggermus våkner når du kommer nær. Stå stille, snu deg mot den og slå!',
    'lh.ring.why.spitter': 'En spytter blåser seg opp før den spytter. Slå på steinen, så flyr den tilbake!',
    'lh.ring.why.shellback': 'En skjellrygg gjemmer seg bak skjoldet. Kast en krukke, eller rull forbi og slå den i ryggen!',
    'lh.ring.why.beetle': 'En bille er for hard for sverdet. Kast en krukke, så havner den på ryggen. Slå da!',
    'lh.ring.why.wisp': 'Sverdet går rett gjennom en skyggeflamme. Kast en krukke på den!',
    'lh.ring.why.gull': 'En måke viser en rød linje før den stuper. Gå bort fra linja!',
    'lh.ring.why.bigblob': 'Den store klumpen lander på den røde ringen. Gå ut av ringen, og slå så!',
  },
});

export const TRIALS = [
  [['blob', 'blob', 'blob'], ['crab', 'crab', 'blob'], ['brute', 'bat', 'bat']],
  [['spitter', 'spitter', 'crab'], ['bat', 'bat', 'bat', 'blob'], ['shellback', 'spitter', 'blob'], ['brute', 'brute', 'spitter']],
  // (easiest first: the divers, then the first beetle, then a beetle with company, then the big one, which you meet rested)
  [['gull', 'gull', 'spitter'], ['beetle', 'bat', 'bat'], ['shellback', 'beetle', 'blob'], ['brute', 'brute', 'beetle'], ['bigblob', 'spitter', 'spitter']],
];
const PRIZE = [40, 50, 60];
const WORTH = { blob: 1, bat: 1, crab: 1.3, spitter: 1.6, beetle: 1.8, brute: 2, gull: 2, wisp: 2, shellback: 2.4 };

/** Wave n (from 0) of the endless ring: more, and meaner, every time; a big one every fifth. */
export function endlessWave(n, rnd = Math.random) {
  let left = 3 + n * 1.15;
  const kinds = Object.keys(WORTH).filter((k) => WORTH[k] <= 1.4 + n * 0.35);
  const out = [];
  if (n % 5 === 4) { out.push('bigblob'); left -= 5; }
  while (left > 0.8 && out.length < 6) { const k = kinds[Math.floor(rnd() * kinds.length)]; out.push(k); left -= WORTH[k]; }
  return out;
}

const SPOTS = [[4, 4], [12, 4], [4, 7], [12, 7], [6, 8], [10, 8]];
// Pots by the walls, from the second trial on: a thrown pot goes past a shield, turns a beetle over and pops a
// wisp. The sword cannot do that, and the sword is all you need to be let in, so the ring has to bring them.
const POTS = [[6, 3], [10, 3], [3, 6], [13, 6]];
const NEEDS_POT = new Set(['beetle', 'wisp']);
const ROLL = 0.3;

const seaTex = {};
function seaTexture(hex) {
  if (seaTex[hex]) return seaTex[hex];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const g = cv.getContext('2d'), base = new THREE.Color(hex);
  g.fillStyle = `#${base.getHexString()}`;
  g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const x = (i * 97) % 256, y = (i * 61) % 256, l = 14 + (i * 13) % 22;
    g.strokeStyle = i % 3 ? `#${base.clone().lerp(new THREE.Color(0xffffff), 0.16).getHexString()}` : `#${base.clone().multiplyScalar(0.9).getHexString()}`;
    g.lineWidth = i % 3 ? 3 : 5;
    for (const ox of [-256, 0, 256]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + l / 2, y - 7, x + ox + l, y); g.stroke(); }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 10);
  tex.userData = { shared: true };
  return (seaTex[hex] = tex);
}

export const MoreMixin = {
  // ---------- what lies around the room ----------

  /** Outdoors: the screens next to this one (built once, one per frame, and kept). Live rooms are never doubled. */
  surround(...live) {
    this.near ||= new Map();
    const ids = new Set(live.map((r) => r.id));
    const over = live[0].area === 'over';
    this.nearQueue = [];
    for (const [id, g] of this.near) g.visible = false;
    if (this.sea) this.sea.visible = over;
    if (!over) return;
    const want = new Set();
    for (const r of live) for (const o of Object.values(ROOMS)) if (o.area === 'over' && !ids.has(o.id) && Math.abs(o.gx - r.def.gx) <= 1 && Math.abs(o.gy - r.def.gy) <= 1) want.add(o.id);
    for (const id of want) { const g = this.near.get(id); if (g) g.visible = true; else this.nearQueue.push(id); }
    if (!this.sea) {
      this.sea = new THREE.Mesh(new THREE.PlaneGeometry(W * 7, H * 7), new THREE.MeshToonMaterial({ map: seaTexture(THEMES.over.sea), gradientMap: toon(0xffffff).gradientMap }));
      this.sea.rotation.x = -Math.PI / 2;
      this.host.scene.add(this.sea);
    }
    const def = live[0].def, map = seaTexture(THEMES[def.theme].sea);
    this.sea.material.map = map;
    this.sea.position.set(def.gx * W, -0.03, def.gy * H);
  },

  buildNear(id) {
    const def = ROOMS[id];
    const { grid } = parseMap(def);
    const g = new THREE.Group();
    g.position.set(def.gx * W, 0, def.gy * H);
    const plain = grid.map((row, r) => row.map((ch, c) => ('b*gRCtLxy_'.includes(ch) ? groundOf(def.map, c, r, def.floor || '.') : ch)));
    buildRoomStatic(def, plain, g, {}, { near: true });
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      // what is gone (burnt, blown up) is gone here, too
      if ((grid[r][c] === '*' && this.save.burnt?.[`${id}:${c},${r}`]) || (grid[r][c] === 'C' && this.save.blown?.[`${id}:${c},${r}`])) continue;
      const m = grid[r][c] === 'b' || grid[r][c] === '*' ? makeBush(grid[r][c] === '*') : grid[r][c] === 'R' || grid[r][c] === 'C' ? makeBoulder() : grid[r][c] === 'g' ? makeGrass() : null;
      if (m) { m.position.set(tileX(c), 0, tileZ(r)); g.add(m); }
    }
    this.host.scene.add(g);
    this.near.set(id, g);
  },

  /** Little lives and motes in the air, one kind per place. */
  setAir(room) {
    if (this.air) { this.host.scene.remove(this.air.g); this.air = null; }
    const th = room.def.theme, dark = !room.lit;
    const kind = room.def.rain ? null : THEMES[th].outdoor ? 'over' : th === 'grotto' ? 'bubble' : dark || th === 'cave' ? 'glow' : 'dust';
    if (!kind) return;
    const g = new THREE.Group(), list = [];
    const one = (m, v) => { g.add(m); list.push({ m, x: (Math.random() - 0.5) * 15, y: 0.4 + Math.random() * 1.6, z: (Math.random() - 0.5) * 9, a: Math.random() * 6, ...v }); };
    if (kind === 'over') {
      for (let k = 0; k < 4; k++) {
        const b = new THREE.Group(), col = [0xffffff, 0xffd23f, 0xff8fc0, 0xb08bff][k];
        for (const s of [-1, 1]) { const w = mesh(sharedGeo('lh-wing', () => new THREE.CircleGeometry(0.11, 8)), new THREE.MeshToonMaterial({ color: col, side: THREE.DoubleSide }), 0, 0, 0, false); w.userData.s = s; b.add(w); }
        one(b, { kind: 'fly' });
      }
      for (let k = 0; k < 2; k++) {
        const b = new THREE.Group();
        const bod = mesh(sph(0.14, 8, 6), toon(0xffffff), 0, 0, 0); bod.scale.set(0.8, 0.7, 1.9); b.add(bod);
        b.add(mesh(cone(0.05, 0.14, 6), toon(0xffa53d), 0, 0, 0.32, false)); b.children[1].rotation.x = Math.PI / 2;
        for (const s of [-1, 1]) { const w = mesh(sharedGeo('lh-gwing', () => new THREE.BoxGeometry(0.62, 0.03, 0.2).translate(0.31, 0, 0)), toon(0xe4ebf5), 0, 0.03, 0); w.userData.s = s; b.add(w); }
        one(b, { kind: 'gull', y: 3.2 + k, a: k * 3 });
      }
    } else {
      const col = { bubble: 0xcdf3ff, glow: 0xffe9a0, dust: 0xffffff }[kind];
      for (let k = 0; k < 16; k++) { const m = mesh(sph(1, 6, 5), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: kind === 'dust' ? 0.35 : 0.6 }), 0, 0, 0, false); one(m, { kind, s: (kind === 'bubble' ? 0.05 : 0.022) * (0.7 + Math.random() * 0.7) }); }
    }
    this.host.scene.add(g);
    this.air = { g, list, room };
  },

  updateAround(dt) {
    if (this.nearQueue?.length && this.mode !== 'scroll') this.buildNear(this.nearQueue.shift());
    if (this.sea?.visible) { const o = this.sea.material.map.offset; o.x = Math.sin(this.time * 0.25) * 0.05; o.y = (this.time * 0.012) % 1; }
    // the rock around a room sinks away while the view glides to the next one
    for (const r of [this.room, this.scrollState?.from]) if (r?.ring) { const k = this.mode === 'scroll' ? 0.001 : 1; r.ring.scale.y += (k - r.ring.scale.y) * Math.min(1, dt * 14); r.ring.visible = r.ring.scale.y > 0.02; }
    if (this.air?.room !== this.room) this.setAir(this.room);
    if (this.air) {
      const o = this.room.origin, T = this.time;
      for (const q of this.air.list) {
        if (q.kind === 'fly') {
          q.x += Math.sin(T * 0.7 + q.a) * dt * 0.8; q.z += Math.cos(T * 0.9 + q.a * 2) * dt * 0.7;
          q.m.rotation.set(-0.7, Math.sin(T * 0.7 + q.a) * 2, 0);
          for (const w of q.m.children) { w.position.x = w.userData.s * 0.09; w.rotation.y = w.userData.s * Math.abs(Math.sin(T * 14 + q.a)) * 1.2; }
          q.m.position.set(o.x + q.x, 0.7 + Math.sin(T * 2 + q.a) * 0.25, o.z + q.z);
        } else if (q.kind === 'gull') {
          const a = T * 0.35 + q.a, r = 6 + q.a;
          q.m.position.set(o.x + Math.cos(a) * r * 1.3, q.y, o.z + Math.sin(a) * r * 0.7 - 1);
          q.m.rotation.y = -a;
          for (const w of q.m.children) if (w.userData.s) w.rotation.set(0, w.userData.s < 0 ? Math.PI : 0, Math.sin(T * 5 + q.a) * 0.35 * Math.max(0, Math.sin(T * 0.8 + q.a)) + 0.12);
        } else {
          q.y += dt * (q.kind === 'bubble' ? 0.35 : 0.06);
          if (q.y > 2.3) q.y = 0.1;
          q.m.position.set(o.x + q.x + Math.sin(T * 0.6 + q.a) * 0.4, q.y, o.z + q.z + Math.cos(T * 0.5 + q.a) * 0.3);
          q.m.scale.setScalar(q.s * (q.kind === 'glow' ? 0.8 + Math.sin(T * 2.4 + q.a * 3) * 0.6 : 1));
        }
      }
    }
    this.updateSparks(dt);
    if (this.trial && this.mode === 'play') this.updateTrial(dt);
  },

  // ---------- sword play ----------

  /** A new swing: the third in a row, without a pause, is a lunge. */
  startSwing() {
    const h = this.hero;
    h.combo = this.time - (h.swungAt ?? -9) < 0.55 ? (h.combo || 0) + 1 : 1;
    h.swungAt = this.time;
    h.mode = 'swing';
    h.t = 0;
    h.lunge = h.combo >= 3;
    h.swingHits.clear();
    if (h.lunge) { h.combo = 0; this.sfx('spin'); this.heroChar.squash(1.25); } else this.sfx('swing');
    if (this.save.flags.blade && this.save.hp >= this.save.maxHp) this.sendSpark();
  },

  startRoll(ix, iz) {
    const h = this.hero;
    if (this.time < (h.rollAt || 0)) return;
    const d = Math.hypot(ix, iz) || 1;
    h.mode = 'roll';
    h.t = 0;
    h.roll = { x: ix / d, z: iz / d };
    h.rollAt = this.time + ROLL + 0.35;
    h.dodge = ROLL + 0.06;
    this.sfx('push');
    this.puffAt(h.x, h.z, 0xffffff, 5, 0.1);
  },

  updateRoll(dt) {
    const h = this.hero, p = Math.min(1, h.t / ROLL);
    this.moveHero(h.roll.x * (11.5 - p * 5) * dt, h.roll.z * (11.5 - p * 5) * dt);
    this.heroChar.pivot.rotation.x = p * Math.PI * 2;
    this.heroChar.pivot.position.y = Math.sin(p * Math.PI) * 0.35;
    this.checkHeroTile();
    if (p >= 1 || h.mode !== 'roll') this.endRoll();
  },

  endRoll() {
    const h = this.hero;
    this.heroChar.pivot.rotation.x = 0;
    this.heroChar.pivot.position.y = 0;
    if (h.mode === 'roll') h.mode = 'walk';
  },

  /** A pebble (or a rock, or a gloom orb) meets the sword: it goes back where it came from. */
  parry(p) {
    p.back = true;
    p.vx *= -1.5;
    p.vz *= -1.5;
    p.life = 2;
    this.sfx('clang');
    this.sparkAt(p.x, p.z);
  },

  /** A pebble on its way back. */
  backHit(p) {
    for (const en of this.room.enemies) {
      if (en.dead || (en.fly && en.y > 1.4)) continue;
      const part = en.parts().find((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r + 0.12);
      if (!part) continue;
      p.dead = true;
      if (en.bossPart) this.sparkAt(p.x, p.z);
      else en.hurt(2, p.x - Math.sign(p.vx), p.z - Math.sign(p.vz), 'rock', part.part);
      return;
    }
  },

  // ---------- the Bright Blade ----------

  sendSpark() {
    const h = this.hero, v = DIRS[h.face];
    const g = new THREE.Group();
    const m = mesh(sharedGeo('lh-crescent', () => new THREE.TorusGeometry(0.34, 0.07, 6, 14, Math.PI)), basic(0xfff6c0), 0, 0, 0, false);
    m.rotation.set(Math.PI / 2, 0, 0);
    m.scale.y = -1;
    g.add(m);
    g.rotation.y = Math.atan2(v.dx, v.dz);
    this.room.group.add(g);
    (this.room.sparks ||= []).push({ x: h.x + v.dx * 0.8, z: h.z + v.dz * 0.8, dx: v.dx, dz: v.dz, d: 0, m: g });
  },

  updateSparks(dt) {
    const room = this.room;
    if (!room.sparks?.length || this.mode !== 'play') return;
    for (const s of room.sparks) {
      s.x += s.dx * 11 * dt; s.z += s.dz * 11 * dt; s.d += 11 * dt;
      s.m.position.set(s.x, 0.5, s.z);
      const c = colOf(s.x), r = rowOf(s.z);
      if (s.d > 5 || !inGrid(c, r) || TALL.has(room.grid[r][c])) s.dead = true;
      for (const en of room.enemies) {
        if (s.dead || en.dead || (en.fly && en.y > 1.25)) continue;
        const part = en.parts().find((q) => Math.hypot(q.x - s.x, q.z - s.z) < q.r + 0.35);
        if (part) { s.dead = true; en.hurt(1, s.x - s.dx, s.z - s.dz, 'sword', part.part); }
      }
      if (s.dead) { this.sparkAt(s.x, s.z); s.m.parent?.remove(s.m); }
    }
    room.sparks = room.sparks.filter((s) => !s.dead);
  },

  // ---------- Runa's ring ----------

  talkRuna(e) {
    const s = this.save;
    if (!s.items.sword) { this.say([{ who: 'runa', key: 'lh.runa.nosword' }]); return; }
    const n = Math.min(3, s.flags.trial || 0);
    this.say([{
      who: 'runa', key: `lh.runa.ask${n + 1}`, vars: { n: s.flags.ringBest || 0 }, choices: ['lh.runa.go', 'lh.runa.later'],
      onChoice: (i) => { if (i === 0) this.startTrial(n, e); },
    }]);
  },

  startTrial(n) {
    const s = this.save;
    s.hp = s.maxHp; // (you start rested)
    this.trial = { n, wave: -1, t: 1, alive: [], cleared: 0, tonic: s.potion };
    this.hitBy = null;
    this.sfx('horn');
    this.later(n === 0 ? 3.4 : 6.5, () => { if (this.trial) this.hintOnce(n === 0 ? 'lh.lunge.hint' : 'lh.roll.hint'); }); // (after the first wave's title, and the word about pots)
  },

  updateTrial(dt) {
    const T = this.trial, room = this.room, s = this.save;
    if (room.id !== 'h_trial') { this.trial = null; return; }
    if (T.next) {
      T.t -= dt;
      for (const q of T.next) q.ring.scale.setScalar(1 + Math.sin(this.time * 16) * 0.12);
      if (T.t > 0) return;
      for (const q of T.next) {
        room.group.remove(q.ring);
        const en = makeEnemy(this, q.kind, q.x, q.z);
        en.kind = q.kind;
        en.boss = en.bossPart = false; // (just a foe here: no crystal, no boss music)
        this.addEnemy(en, room);
        this.poof(q.x, q.z, 0.3);
      }
      T.next = null;
      return;
    }
    if (room.enemies.some((en) => !en.dead)) { this.potsWhenNeeded(dt); return; }
    if (T.wave >= 0 && !T.pause) {
      T.pause = true; T.cleared++; T.t = 1.1; this.sfx('secret');
      // (from the second trial on the ring is long, and your hearts are not: every wave you clear gives one back,
      // and all of them before the big one that ends the third trial)
      if (T.n >= 1 && s.hp < s.maxHp) { s.hp = T.n === 2 && T.wave === TRIALS[2].length - 2 ? s.maxHp : Math.min(s.maxHp, s.hp + 2); this.sfx('heart'); this.sparkAt(this.hero.x, this.hero.z); }
    }
    T.t -= dt;
    if (T.t > 0) return;
    T.pause = false;
    T.wave++;
    const waves = TRIALS[T.n];
    if (waves && T.wave >= waves.length) { this.endTrial(true); return; }
    const kinds = waves ? waves[T.wave] : endlessWave(T.wave);
    this.hud.showPlace(waves ? t('lh.ring.wave', { n: T.wave + 1, m: waves.length }) : t('lh.ring.waveN', { n: T.wave + 1 }));
    // the far corners first, so nothing appears on top of you
    const spots = SPOTS.map(([c, r]) => [tileX(c), tileZ(r)]).sort((a, b) => Math.hypot(b[0] - this.hero.x, b[1] - this.hero.z) - Math.hypot(a[0] - this.hero.x, a[1] - this.hero.z));
    T.next = kinds.map((kind, k) => {
      const [x, z] = spots[k % spots.length];
      const ring = mesh(sharedGeo('lh-ringmark', () => new THREE.RingGeometry(0.3, 0.42, 24)), basic(0xff6f8a), x, 0.04, z, false);
      ring.rotation.x = -Math.PI / 2;
      room.group.add(ring);
      return { kind, x, z, ring };
    });
    T.t = 0.9;
    this.sfx('rumble');
    if (T.n >= 1) {
      this.setPots();
      if (kinds.some((k) => k === 'shellback' || NEEDS_POT.has(k))) this.later(2, () => { if (this.trial) this.hintOnce('lh.ring.pots'); }); // (after the wave's title)
    }
  },

  /** Fill the empty places by the walls with pots (never on top of anybody). */
  setPots() {
    const room = this.room, clear = (o, x, z) => Math.hypot(o.x - x, o.z - z) > 1.05;
    for (const [c, r] of POTS) {
      const x = tileX(c), z = tileZ(r);
      if (this.entAt(room, c, r) || !clear(this.hero, x, z) || room.enemies.some((en) => !en.dead && !clear(en, x, z))) continue;
      this.addEntity(room, { t: 'pot', c, r, ring: true });
      this.poof(x, z, 0.2);
    }
  },

  /** All pots gone, and somebody is left that no sword can beat: new ones, after a moment. */
  potsWhenNeeded(dt) {
    const T = this.trial, room = this.room;
    const need = room.enemies.some((en) => !en.dead && NEEDS_POT.has(en.kind) && en.state !== 'flipped');
    if (!need || this.hero.carry || room.thrown.length || room.ents.some((e) => e.t === 'pot')) { T.potT = 1.5; return; }
    T.potT = (T.potT ?? 1.5) - dt;
    if (T.potT <= 0) { this.setPots(); this.sfx('pop'); }
  },

  clearPots() {
    const room = this.room;
    if (this.hero.carry?.kind === 'pot') this.dropCarry(true);
    for (const e of room.ents.filter((q) => q.ring)) { room.occ.delete(`${e.c},${e.r}`); e.mesh.parent?.remove(e.mesh); this.poof(e.x, e.z, 0.2); }
    room.ents = room.ents.filter((q) => !q.ring);
  },

  endTrial(won) {
    const T = this.trial, s = this.save, room = this.room;
    this.trial = null;
    for (const q of T.next || []) room.group.remove(q.ring);
    for (const en of room.enemies) if (!en.dead) { en.dead = true; this.poof(en.x, en.z, en.y); }
    for (const p of room.projs) p.dead = true;
    this.clearPots();
    s.hp = s.maxHp;
    const pay = (n) => { s.shells += n; this.sfx('chest'); };
    if (T.n >= 3) {
      const n = T.cleared, m = n * 6, best = n > (s.flags.ringBest || 0);
      if (best) s.flags.ringBest = n;
      pay(m);
      this.say([{ who: 'runa', key: best ? 'lh.runa.record' : 'lh.runa.end', vars: { n, m } }]);
    } else if (won) {
      s.flags.trial = T.n + 1;
      pay(PRIZE[T.n]);
      this.sfx('fanfare');
      const lines = [{ who: 'runa', key: `lh.runa.win${T.n + 1}` }];
      if (T.n === 1) s.potion = 1;
      if (T.n === 2) { s.flags.blade = true; lines.push({ who: 'you', key: 'lh.runa.blade' }); }
      this.say(lines);
    } else if (this.hitBy) this.say([{ who: 'runa', key: 'lh.ring.lostAt', vars: { n: T.wave + 1 } }, { who: 'runa', key: `lh.ring.why.${this.hitBy}` }]);
    else this.say([{ who: 'runa', key: 'lh.runa.lose' }]);
    this.persist();
  },

  dropMore() {
    if (this.near) for (const g of this.near.values()) this.unloadRoom({ group: g });
    if (this.sea) { this.host.scene.remove(this.sea); this.sea.geometry.dispose(); this.sea.material.dispose(); }
    if (this.air) this.host.scene.remove(this.air.g);
  },
};
