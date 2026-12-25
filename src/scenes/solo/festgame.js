import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say as speak } from '../../core/voice.js';
import { dayKey, dayRand } from './calendar.js';
import { CROP_IDS, inSeason } from './items.js';
import { heightAt, PLAZA } from './map.js';
import { mesh, box, sph, cyl, cone } from './models.js';

// The festival games: on each season's festival its host asks you to play (seasons.js festTalk). Things come down over the
// square (or the beach), rings show where, and you and three villagers run to catch them: 45 seconds, most points wins.
// A jump reaches higher, so you can take one right over a rival's head. Every season has a twist of its own:
// - Planting Fair (Rosa): flowers and bouquets, and gusts of wind that carry them off to one side. Do not catch a bee.
// - Beach Day (Pip): beach balls that bounce once more when nobody takes them. Do not catch a crab.
// - Harvest Fair (Hazel): pumpkins that roll on when they land, small ones and a big one now and then. Do not catch a skunk cabbage.
// - Lantern Night (Bram): paper lanterns that rise from the ground and are gone when they are too high. Do not catch a cracker.
// Every win makes the villagers a little quicker (save.fest.game = { wins, best, day }). The prize comes once a day.

const TIME = 45, FALL = 11.5, REACH = 1.75;
export const FEST_GAMES = {
  plant: { host: 'rosa', x: PLAZA.x, z: PLAZA.z, r: 6.6, twist: 'wind', prize: 'seeds' },
  beach: { host: 'pip', x: 20.5, z: 37.8, r: 6.4, twist: 'bounce', prize: 'coconut' },
  fair: { host: 'hazel', x: PLAZA.x, z: PLAZA.z, r: 6.6, twist: 'roll', prize: 'pumpkinSeed' },
  lanterns: { host: 'bram', x: PLAZA.x, z: PLAZA.z, r: 6.6, twist: 'rise', prize: 'cocoa' },
};
const RIVALS = ['mumble', 'pip', 'rosa', 'grumbleton', 'bram', 'hazel', 'hoot'];
const PRIZES = { seeds: 4, coconut: 3, pumpkinSeed: 3, cocoa: 2 };
const RING = new THREE.RingGeometry(0.66, 0.86, 28);

addStrings({
  en: {
    'fg.ask.plant': 'And we play Catch the Flowers on the square! Do you want to play against us?', 'fg.ask.beach': 'Next mission: Beach Ball Catch! Do you dare to play against my crew?',
    'fg.ask.fair': 'And it is time for the Pumpkin Catch! Will you play with us, dear?', 'fg.ask.lanterns': 'Now we catch wish lanterns before they fly away. Will you play?',
    'fg.yes': 'Yes, let\'s play!', 'fg.how.plant': 'Run to the rings and catch the flowers! A jump reaches higher. Watch out for bees, and for the wind!',
    'fg.how.beach': 'Run to the rings and catch the beach balls! A jump reaches higher. They bounce once more if nobody takes them. Watch out for crabs!',
    'fg.how.fair': 'Run to the rings and catch the pumpkins! A jump reaches higher. They roll on when they land. Watch out for the stinky cabbages!',
    'fg.how.lanterns': 'The lanterns rise from the rings! Catch them before they are too high: a jump reaches higher. Watch out for the crackers!',
    'fg.go': 'Go!', 'fg.wind': 'A gust of wind!', 'fg.gold': 'A golden one!', 'fg.ow': 'Ouch! -2', 'fg.last': 'The last ten seconds!', 'fg.you': 'You',
    'fg.win': 'You won with {n} points!', 'fg.lose': '{name} won with {m} points. You got {n}!', 'fg.tie': 'You share first place with {name}: {n} points!', 'fg.best': 'Your best ever!', 'fg.next': 'Next time we will be quicker!', 'fg.stop': 'The festival game is over.',
  },
  no: {
    'fg.ask.plant': 'Og så leker vi Fang blomstene på torget! Vil du spille mot oss?', 'fg.ask.beach': 'Neste oppdrag: badeballfangst! Tør du å spille mot mannskapet mitt?',
    'fg.ask.fair': 'Og nå er det tid for gresskarfangst! Vil du være med, vennen min?', 'fg.ask.lanterns': 'Nå fanger vi ønskelykter før de flyr sin vei. Vil du være med?',
    'fg.yes': 'Ja, vi spiller!', 'fg.how.plant': 'Løp til ringene og fang blomstene! Et hopp når høyere. Pass deg for biene, og for vinden!',
    'fg.how.beach': 'Løp til ringene og fang badeballene! Et hopp når høyere. De spretter en gang til hvis ingen tar dem. Pass deg for krabbene!',
    'fg.how.fair': 'Løp til ringene og fang gresskarene! Et hopp når høyere. De ruller videre når de lander. Pass deg for stinkekålen!',
    'fg.how.lanterns': 'Lyktene stiger opp fra ringene! Fang dem før de er for høyt oppe: et hopp når høyere. Pass deg for kinaputtene!',
    'fg.go': 'Kjør!', 'fg.wind': 'Et vindkast!', 'fg.gold': 'En i gull!', 'fg.ow': 'Au! -2', 'fg.last': 'De siste ti sekundene!', 'fg.you': 'Du',
    'fg.win': 'Du vant med {n} poeng!', 'fg.lose': '{name} vant med {m} poeng. Du fikk {n}!', 'fg.tie': 'Du deler førsteplassen med {name}: {n} poeng!', 'fg.best': 'Din beste noen gang!', 'fg.next': 'Neste gang er vi raskere!', 'fg.stop': 'Festivalspillet er over.',
  },
});

const GOLD = 0xffc53d;
/** The models: kind 0 an ordinary one, 1 the golden one, 2 the one to leave alone. */
function makeThing(f, kind) {
  const g = new THREE.Group(), add = (...m) => g.add(...m), pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (kind === 2) {
    if (f === 'plant') { // a bee
      const b = mesh(sph(0.3, 12, 8), 0xffc93c, 0, 0, 0); b.scale.set(1.25, 1, 1); add(b);
      for (const x of [-0.12, 0.12]) { const s = mesh(cyl(0.295, 0.295, 0.09, 12), 0x2b2340, x, 0, 0, false); s.rotation.z = Math.PI / 2; add(s); }
      for (const z of [-1, 1]) { const w = mesh(sph(0.2, 8, 6), 0xe8f6ff, 0, 0.3, z * 0.2, false); w.scale.set(0.8, 0.3, 1.1); add(w); }
    } else if (f === 'beach') { // a crab
      const b = mesh(sph(0.34, 12, 8), 0xff4f3d, 0, 0, 0); b.scale.set(1.2, 0.65, 0.9); add(b);
      for (const x of [-1, 1]) add(mesh(sph(0.15, 8, 6), 0xff4f3d, x * 0.48, 0.12, 0.2, false), mesh(sph(0.06, 6, 5), 0x2b2340, x * 0.13, 0.27, 0.16, false));
    } else if (f === 'fair') { // a stinky cabbage
      add(mesh(sph(0.36, 12, 8), 0x7d8f3a, 0, 0, 0));
      for (let i = 0; i < 5; i++) { const l = mesh(sph(0.24, 8, 6), 0x5f7030, Math.cos(i * 1.26) * 0.26, -0.06, Math.sin(i * 1.26) * 0.26, false); l.scale.set(1, 0.7, 1); add(l); }
      for (let i = 0; i < 3; i++) add(mesh(sph(0.09, 6, 5), 0xb8d84a, Math.sin(i * 2) * 0.2, 0.45 + i * 0.16, 0, false));
    } else { // a cracker
      add(mesh(cyl(0.17, 0.17, 0.62, 10), 0xe5383b, 0, 0, 0), mesh(cone(0.2, 0.26, 10), 0x2b2340, 0, 0.44, 0, false), mesh(sph(0.08, 6, 5), 0xffe14d, 0, -0.42, 0, false));
    }
    return g;
  }
  const gold = kind === 1;
  if (f === 'plant') {
    const cols = gold ? [GOLD, 0xffe98a, GOLD] : [pick([0xff6fae, 0xff5d73, 0xb388ff, 0xff9f43])];
    cols.forEach((c, i) => {
      const o = gold ? (i - 1) * 0.24 : 0, y = gold && i === 1 ? 0.22 : 0.1;
      add(mesh(cyl(0.035, 0.035, 0.5, 6), 0x3fae4a, o * 0.6, y - 0.32, 0, false));
      for (let k = 0; k < 5; k++) add(mesh(sph(0.12, 8, 6), c, o + Math.cos(k * 1.257) * 0.15, y + Math.sin(k * 1.257) * 0.15, 0, false));
      add(mesh(sph(0.1, 8, 6), gold ? 0xffffff : 0xffe14d, o, y, 0.07, false));
    });
  } else if (f === 'beach') {
    const r = gold ? 0.42 : 0.36;
    add(mesh(sph(r, 16, 12), gold ? GOLD : 0xffffff, 0, 0, 0));
    if (!gold) { const c = pick([0xff5d73, 0x2f9fe0, 0x3ddc97]); for (let i = 0; i < 3; i++) { const s = mesh(new THREE.SphereGeometry(r * 1.02, 8, 10, i * 2.094, 1.047), c, 0, 0, 0, false); add(s); } } else add(mesh(sph(0.1, 8, 6), 0xffffff, 0, r, 0, false));
  } else if (f === 'fair') {
    const r = gold ? 0.44 : 0.32, c = gold ? GOLD : 0xff8c2b;
    for (let i = 0; i < 6; i++) { const s = mesh(sph(r * 0.62, 10, 8), c, Math.cos(i * 1.047) * r * 0.5, 0, Math.sin(i * 1.047) * r * 0.5, i === 0); s.scale.y = 1.3; add(s); }
    add(mesh(cyl(0.05, 0.07, 0.22, 6), 0x3f8a3a, 0, r * 0.85, 0, false));
  } else {
    const c = gold ? GOLD : pick([0xff7a4d, 0xff5d8f, 0xffa62b]);
    const glow = new THREE.Mesh(sph(0.52, 14, 10), new THREE.MeshBasicMaterial({ color: gold ? 0xfff0a0 : 0xffd9a0, transparent: true, opacity: 0.3, depthWrite: false }));
    const b = new THREE.Mesh(cyl(0.3, 0.22, 0.5, 12), new THREE.MeshBasicMaterial({ color: c }));
    add(b, mesh(cyl(0.12, 0.12, 0.05, 10), 0x7a4a2a, 0, 0.27, 0, false), glow);
  }
  return g;
}

export class FestGame {
  constructor(host) {
    this.host = host;
    this.run = null;
    this.want = null;
    this.el = document.createElement('div');
    this.el.className = 'isl-hop';
    this.el.style.display = 'none';
    host.hud.root.appendChild(this.el);
  }

  get S() { return this.host.save; }
  get G() { return (this.S.fest.game ||= { wins: 0, best: 0, day: '' }); }

  /** Can the festival game be played now? (nothing else going on, on the main island) */
  can(f = this.host.seasons.festival) {
    const h = this.host;
    return !!FEST_GAMES[f] && !this.run && !h.hops.run && !h.play.tag && !h.games.hide && !h.games.snow && !h.indoors && !h.isle2?.here() && !h.tour?.run;
  }

  /** The host's question, at the end of what they say. */
  askLine(n) {
    const f = this.host.seasons.festival;
    if (FEST_GAMES[f]?.host !== n.id || !this.can(f)) return null;
    return { who: n.id, key: `fg.ask.${f}`, choices: ['fg.yes', 'isl.no'], onChoice: (i) => { if (i === 0) this.want = f; } };
  }

  /** A place in the ring you can walk to. */
  spot(tries = 30) {
    const { x, z, r } = this.run.D, map = this.host.map, st = this.host.walkState;
    for (let i = 0; i < tries; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (map.walkable(px, pz, i < 20 ? 1.1 : 0.5, st)) return { x: px, z: pz };
    }
    return { x, z: z + 4 };
  }

  start(f) {
    const host = this.host, P = host.player, D = FEST_GAMES[f], level = Math.min(6, this.G.wins);
    const r = this.run = { f, D, t: TIME, count: 3.4, things: [], next: 0, level, me: 0, rivals: [], wind: null, gust: 7, n: 0, last: false };
    const free = RIVALS.map((id) => host.npc(id)).filter((n) => n && !n.sleep && !n.away && !n.busy && !n.intro && !n.doorAnim && !n.wantIn && n.z < 120);
    free.sort((a, b) => (a.id === D.host ? -1 : 0) - (b.id === D.host ? -1 : 0) || Math.random() - 0.5);
    const at = this.spot();
    if (Math.hypot(P.x - D.x, P.z - D.z) > D.r) { P.x = at.x; P.z = at.z; host.groundCheck(P, host.walkState); }
    free.slice(0, 3).forEach((n, i) => {
      const p = this.spot();
      n.busy = true; n.talking = false; n.route = []; n.wanderAt = null; n.inside = false; n.yOverride = null;
      host.puffs.burst(new THREE.Vector3(n.x, n.y + 0.6, n.z), 0xffffff, { count: 8, speed: 3, size: 0.35 });
      n.x = p.x; n.z = p.z;
      host.puffs.burst(new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.6, p.z), 0xffffff, { count: 8, speed: 3, size: 0.35 });
      // the three are not equally good: the first is the quick one
      r.rivals.push({ n, id: n.id, pts: 0, speed: 3.3 + level * 0.42 - i * 0.35, lag: Math.max(0.12, 0.9 - level * 0.13) + i * 0.15, wait: 0, goal: null, dizzy: 0 });
    });
    const s = t(`fg.how.${f}`);
    host.game.ui.toast(s, 5200);
    speak(s, 'narrator');
  }

  /** One more thing on its way: where, what, and the ring on the ground. */
  drop() {
    const r = this.run, q = Math.random(), kind = q < 0.17 + r.level * 0.015 ? 2 : q > 0.88 ? 1 : 0, rise = r.D.twist === 'rise';
    const p = this.spot(), g = makeThing(r.f, kind), y0 = heightAt(p.x, p.z);
    const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: kind === 2 ? 0xe5383b : kind === 1 ? 0xffc53d : 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, y0 + 0.13, p.z);
    this.host.scene.add(g, ring);
    const o = { ...p, g, ring, kind, y0, y: rise ? 0.3 : FALL, v: rise ? 0 : -(4.6 + (TIME - r.t) * 0.03), age: 0, n: ++r.n, bounced: false, roll: null };
    g.position.set(o.x, y0 + o.y, o.z);
    r.things.push(o);
    if (kind === 1) this.host.game.audio.tone?.(1180, 0.3, { type: 'sine', vol: 0.12 });
  }

  remove(o) {
    o.g.removeFromParent(); o.ring.removeFromParent(); o.ring.material.dispose();
    this.run.things.splice(this.run.things.indexOf(o), 1);
  }

  caught(o, who) {
    const host = this.host, r = this.run, at = new THREE.Vector3(o.x, o.y0 + Math.min(2.4, o.y) + 0.2, o.z), mine = !who, d = o.kind === 2 ? -2 : o.kind === 1 ? 3 : 1;
    if (mine) r.me = Math.max(0, r.me + d); else who.pts = Math.max(0, who.pts + d);
    const el = host.game.ui.label('label party-num');
    el.textContent = d > 0 ? `+${d}` : `${d}`;
    host.games.nums.push({ el, pos: at.clone(), t: 0 });
    if (o.kind === 2) {
      host.puffs.burst(at, 0x8a8a5a, { count: 12, speed: 3, size: 0.35, life: 0.6 });
      if (mine) { host.player.ch.squash(0.6); host.game.audio.play('boing'); } else who.dizzy = 1.2;
    } else {
      host.confetti.burst(at, 0, { count: o.kind ? 18 : 8, speed: 3.4, up: 3, life: 0.8, gravity: -7, colors: o.kind ? [0xffd23f, 0xffffff] : [0xffffff, 0xff9fc0, 0x8ff0ff] });
      if (mine) host.game.audio.play(o.kind ? 'star' : 'pop');
    }
    this.remove(o);
  }

  update(dt) {
    const host = this.host, P = host.player;
    if (this.want && host.mode === 'walk') { const f = this.want; this.want = null; if (this.can(f)) this.start(f); }
    const r = this.run;
    if (r && P && host.mode === 'walk') this.play(r, P, dt);
    else if (r) for (const v of r.rivals) v.n.playMove = false;
    const on = this.run && ['walk', 'dialog'].includes(host.mode);
    this.el.style.display = on ? '' : 'none';
    if (on) {
      const q = this.run, html = `🎪 ${Math.ceil(q.t)} s · <b>${esc(t('fg.you'))} ${q.me}</b> · ${q.rivals.map((v) => `${esc(t(`isl.npc.${v.id}`))} ${v.pts}`).join(' · ')}`;
      if (this.el.innerHTML !== html) this.el.innerHTML = html;
    }
  }

  play(r, P, dt) {
    const host = this.host, A = host.game.audio;
    if (Math.hypot(P.x - r.D.x, P.z - r.D.z) > r.D.r + 12) { this.stop(); host.game.ui.toast(t('fg.stop'), 1800); return; }
    if (r.count > 0) {
      const b = Math.ceil(r.count), el = host.hops.countEl;
      r.count -= dt;
      const n = Math.ceil(r.count);
      if (r.count <= 0) { el.textContent = t('fg.go'); el.style.display = ''; host.hops.goT = 0.7; A.play('go'); } else if (n !== b && n <= 3) { el.textContent = String(n); el.style.display = ''; A.play('beep'); }
      return;
    }
    r.t -= dt;
    if (r.t <= 10 && !r.last) { r.last = true; A.play('go'); host.game.ui.toast(t('fg.last'), 1300, { group: 'fg' }); }
    if (r.t > 1.2 && (r.next -= dt) <= 0) { r.next = (r.last ? 0.55 : 0.85) - r.level * 0.02 + Math.random() * 0.3; this.drop(); }
    // the wind: first a sound and leaves, then everything in the air slides that way (the rings too)
    if (r.D.twist === 'wind' && (r.gust -= dt) <= 0) { const a = Math.random() * Math.PI * 2; r.gust = 7.5; r.wind = { t: 1.5, x: Math.cos(a), z: Math.sin(a) }; A.play('whoosh'); host.game.ui.toast(t('fg.wind'), 1000, { group: 'fg' }); }
    const w = r.wind;
    if (w) {
      w.t -= dt;
      if (Math.random() < 0.5) host.puffs.burst(new THREE.Vector3(r.D.x + (Math.random() - 0.5) * 12, 1 + Math.random() * 3, r.D.z + (Math.random() - 0.5) * 10), 0xeafff0, { count: 1, speed: 0.5, size: 0.2, life: 0.5 });
      if (w.t <= 0) r.wind = null;
    }
    for (const o of [...r.things]) this.move(o, r, w, dt);
    // you first (standing under it, or higher up with a jump), then the villagers
    for (const o of [...r.things]) {
      if (Math.hypot(P.x - o.x, P.z - o.z) < 0.9 && o.y0 + o.y < P.fy + REACH && o.y0 + o.y > P.fy - 0.2) { this.caught(o, null); continue; }
      const v = r.rivals.find((q) => q.dizzy <= 0 && Math.hypot(q.n.x - o.x, q.n.z - o.z) < 0.7 && o.y < 1.25 + r.level * 0.1 && (o.kind !== 2 || q.goal === o));
      if (v) this.caught(o, v);
    }
    for (const v of r.rivals) this.think(v, r, dt);
    if (r.t <= 0) this.finish();
  }

  move(o, r, w, dt) {
    const map = this.host.map, st = this.host.walkState, slide = (dx, dz) => { if (map.walkable(o.x + dx, o.z + dz, 0.45, st) && Math.hypot(o.x + dx - r.D.x, o.z + dz - r.D.z) < r.D.r + 0.6) { o.x += dx; o.z += dz; return true; } return false; };
    o.age += dt;
    if (w && o.y > 0.6 && !o.roll) slide(w.x * dt * 2.2, w.z * dt * 2.2);
    if (r.D.twist === 'rise') {
      // a lantern: it glows on the ground for a moment and then floats up and away
      if (o.age > 0.7) o.y += dt * (0.95 + r.level * 0.04) * (o.kind === 1 ? 1.25 : 1);
      if (o.y > 4.6) { this.remove(o); return; }
      o.g.rotation.y += dt;
      o.ring.scale.setScalar(Math.max(0.15, 1 - o.y / 4.6));
    } else if (o.roll) {
      // a pumpkin on the ground: it rolls on for a bit
      o.roll.t -= dt;
      if (!slide(o.roll.x * dt * o.roll.t * 1.5, o.roll.z * dt * o.roll.t * 1.5)) { o.roll.x *= -1; o.roll.z *= -1; }
      o.g.rotation.x += dt * o.roll.t * 4;
      if (o.roll.t <= 0) { this.host.puffs.burst(o.g.position.clone(), 0xffffff, { count: 5, speed: 1.6, size: 0.22, life: 0.4 }); this.remove(o); return; }
    } else {
      if (o.bounced) o.v -= 13 * dt;
      o.y += o.v * dt;
      o.g.rotation.y += dt * 2;
      o.ring.scale.setScalar(o.bounced ? 0.8 : 0.75 + Math.max(0, o.y / FALL) * 0.9);
      if (o.y <= 0.3) {
        o.y = 0.3;
        const p = o.g.position.clone();
        if (r.D.twist === 'bounce' && !o.bounced && o.kind !== 2) {
          const s = this.spot(), a = Math.atan2(s.x - o.x, s.z - o.z);
          o.bounced = true; o.v = 7.6; o.vx = Math.sin(a) * 1.9; o.vz = Math.cos(a) * 1.9;
          this.host.game.audio.play('land');
        } else if (r.D.twist === 'roll' && o.kind !== 2) { const a = Math.random() * 6.28; o.roll = { t: 1.9, x: Math.cos(a), z: Math.sin(a) }; } else {
          this.host.puffs.burst(p, 0xffffff, { count: 6, speed: 1.8, size: 0.24, life: 0.4 });
          this.remove(o);
          return;
        }
      }
      if (o.bounced) slide(o.vx * dt, o.vz * dt);
    }
    o.y0 = heightAt(o.x, o.z);
    o.g.position.set(o.x, o.y0 + o.y, o.z);
    o.ring.position.set(o.x, o.y0 + 0.13, o.z);
  }

  /** A villager: picks the thing they can reach first (sometimes the wrong one), thinks a moment, and runs. */
  think(v, r, dt) {
    const n = v.n, map = this.host.map, st = this.host.walkState;
    v.dizzy -= dt;
    if (v.dizzy > 0) { n.playMove = false; n.model.face(Math.cos(this.host.time * 12), Math.sin(this.host.time * 12)); return; }
    if (v.goal && !r.things.includes(v.goal)) { v.goal = null; v.wait = v.lag * (0.6 + Math.random() * 0.8); }
    if (!v.goal) {
      n.playMove = false;
      if ((v.wait -= dt) > 0) return;
      const taken = new Set(r.rivals.map((q) => q.goal));
      const list = r.things.filter((o) => !taken.has(o) && (o.kind !== 2 || Math.random() < 0.06)).map((o) => ({ o, d: Math.hypot(o.x - n.x, o.z - n.z) / (o.kind === 1 ? 1.8 : 1) })).sort((a, b) => a.d - b.d);
      v.goal = list[0]?.o || null;
      if (!v.goal) { v.wait = 0.25; return; }
    }
    const dx = v.goal.x - n.x, dz = v.goal.z - n.z, d = Math.hypot(dx, dz), a0 = Math.atan2(dz, dx);
    if (d < 0.25) { n.playMove = false; return; }
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const a = a0 + off * (v.side || 1);
      if (!map.walkable(n.x + Math.cos(a) * 0.55, n.z + Math.sin(a) * 0.55, 0.42, st)) continue;
      if (off) v.side = off * (v.side || 1) > 0 ? 1 : -1; // (keep going round the fountain the same way)
      n.x += Math.cos(a) * v.speed * dt; n.z += Math.sin(a) * v.speed * dt;
      n.model.face(Math.cos(a), Math.sin(a));
      n.playMove = true;
      return;
    }
    n.playMove = false;
  }

  finish() {
    const host = this.host, r = this.run, G = this.G, top = [...r.rivals].sort((a, b) => b.pts - a.pts)[0], m = top?.pts ?? 0, n = r.me, name = top ? t(`isl.npc.${top.id}`) : '';
    const win = n > m, tie = n === m && n > 0, best = n > G.best, today = dayKey();
    if (win) G.wins++;
    G.best = Math.max(G.best, n);
    let s = t(win ? 'fg.win' : tie ? 'fg.tie' : 'fg.lose', { n, m, name });
    if (best) s += ` ${t('fg.best')}`;
    host.game.ui.toast(s, 3200);
    host.game.audio.play(win || tie ? 'fanfare' : 'star');
    if (win || tie) host.confetti.burst(new THREE.Vector3(host.player.x, host.player.fy + 1.6, host.player.z), 0, { count: 44, speed: 6, up: 5, life: 1.4, gravity: -6, colors: [0xffd23f, 0xff5d73, 0x3ddc97, 0x4cc9f0] });
    if (win) { this.host.play.npcSay(r.D.host, 'fg.next'); for (const v of r.rivals) v.n.hop = 1; }
    for (const v of r.rivals) host.addPts(v.id, 2);
    if (win && G.day !== today) {
      // the prize: once a day
      G.day = today;
      const p = r.D.prize, id = p === 'seeds' ? `${this.seed(today)}Seed` : p;
      host.grant({ coins: 80, items: [[id, PRIZES[p]]] });
    } else host.grant({ coins: Math.min(30, 5 + n) });
    this.stop();
    host.markDirty();
  }

  seed(today) { const l = CROP_IDS.filter((id) => inSeason(id, 'spring')); return l[Math.floor(dayRand(`fg:${today}`) * l.length)]; }

  stop() {
    const r = this.run;
    if (!r) return;
    for (const o of [...r.things]) this.remove(o);
    for (const v of r.rivals) { v.n.busy = false; v.n.playMove = false; v.n.spotName = null; v.n.route = []; }
    if (r.count > 0) this.host.hops.countEl.style.display = 'none';
    this.run = null;
  }

  dispose() { this.stop(); this.el.remove(); }
}
