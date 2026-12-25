import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say as speak } from '../../core/voice.js';
import { report } from '../../core/passport.js';
import { basic } from '../../core/palette.js';
import { dayKey } from './calendar.js';
import { heightAt } from './map.js';
import { mesh, box, sph, cyl } from './models.js';

// Bank Shots, the magic ball's game (Tinka's board on the open grass north of the square). You stand on the round plate and
// turn with the stick; [B] throws. Stone walls rise out of the grass and bubbles float between them: pop them all to clear
// the board. A blue bubble pops for any ball, a GOLDEN one only for a ball that has bounced. Every board is made from real
// throws (the ball's own trace, with a little room for a hand that is not quite steady), so it can always be done with the
// throws it gives; on the first three boards the aim line goes on past the bounce. Three spare throws last the whole game,
// and a board cleared with a throw left over gives one back. Boards grow: more walls and bubbles, smaller bubbles, and from
// the sixth one bubble floats to and fro. It ends when the throws run out. Save: S.odd.ball.bank = { best, day }.

export const BANK = { x: 0.5, z: -15.5, r: 6.7, sign: { x: 5.4, z: -20.0 } };
const HOW = 4.6, SPARE = 3;

addStrings({
  en: {
    'bk.h.sign': '[B] play Bank Shots with the magic ball', 'bk.h.noBall': 'Bank Shots: a game for the magic ball', 'map.a.bank': 'Bank Shots',
    'bk.how': 'Turn with the stick, [B] throws. Pop every bubble! The golden ones only pop for a ball that has bounced.',
    'bk.pill': 'Board {n} · throws {k} · spare {s}', 'bk.stop': '[C]: stop', 'bk.clear': 'Board {n} cleared!', 'bk.spare': 'Board {n} cleared, and a throw saved!', 'bk.move': 'Look out: one of them floats about now!',
    'bk.gold': 'Golden bubbles need a bounce first!', 'bk.useSpare': 'A spare throw! {n} left.', 'bk.over': 'Bank Shots: {n} boards cleared!', 'bk.over1': 'Bank Shots: 1 board cleared!', 'bk.over0': 'Bank Shots is over. Try another angle next time!',
    'bk.best': 'Your best ever: {n} boards!',
  },
  no: {
    'bk.h.sign': '[B] spill Vinkelskudd med den magiske ballen', 'bk.h.noBall': 'Vinkelskudd: et spill for den magiske ballen', 'map.a.bank': 'Vinkelskudd',
    'bk.how': 'Snu deg med spaken, [B] kaster. Sprekk alle boblene! De gylne sprekker bare for en ball som har sprettet.',
    'bk.pill': 'Brett {n} · kast {k} · ekstra {s}', 'bk.stop': '[C]: stopp', 'bk.clear': 'Brett {n} er klart!', 'bk.spare': 'Brett {n} er klart, med et kast til overs!', 'bk.move': 'Se opp: en av dem svever omkring nå!',
    'bk.gold': 'Gylne bobler trenger et sprett først!', 'bk.useSpare': 'Et ekstrakast! {n} igjen.', 'bk.over': 'Vinkelskudd: du klarte {n} brett!', 'bk.over1': 'Vinkelskudd: du klarte 1 brett!', 'bk.over0': 'Vinkelskudd er over. Prøv en annen vinkel neste gang!',
    'bk.best': 'Ny rekord: {n} brett!',
  },
});

/** What board n is made of (n from 1). */
export function boardPlan(n) {
  return { throws: n < 3 ? 1 : n < 7 ? 2 : 3, walls: Math.min(5, 1 + Math.ceil(n / 2)), blue: n >= 2, r: Math.max(0.48, 0.86 - 0.035 * n), move: n >= 6, show: n <= 3 ? 1 : 0 };
}

export class BankShots {
  constructor(ball) {
    this.ball = ball;
    this.host = ball.host;
    this.run = null;
    const host = this.host, y = heightAt(BANK.x, BANK.z);
    this.sign = makeSign();
    this.sign.position.set(BANK.sign.x, heightAt(BANK.sign.x, BANK.sign.z), BANK.sign.z);
    this.plate = mesh(cyl(0.75, 0.85, 0.05, 24), 0xb9a4e8, BANK.x, y + 0.02, BANK.z, false);
    host.scene.add(this.sign, this.plate);
    this.signObs = host.map.circObs(1e5, BANK.sign.z, 0.35);
    host.map.addKeepOut(BANK.sign.x, BANK.sign.z, 1.4, 'bank shots');
    this.el = document.createElement('div');
    this.el.className = 'isl-bank'; // (looks like the fishing tournament's pill: contest.js)
    this.el.style.display = 'none';
    host.hud.root.appendChild(this.el);
  }

  get G() { const B = this.ball.B; return B.bank || (B.bank = { best: 0, day: '' }); }

  get here() { return !!this.ball.B?.throws && !this.host.isle2?.here(); }

  interactions(P, out, nm) {
    if (!this.here || Math.hypot(P.x - BANK.sign.x, P.z - BANK.sign.z) > 1.6) return false;
    const has = this.host.save.inv.some((x) => x.id === 'magicBall');
    out.b = has ? { text: nm('bk.h.sign'), fn: () => this.start() } : { text: t('bk.h.noBall'), fn: () => this.host.game.audio.play('bump') };
    return true;
  }

  markers() { return this.here ? [{ key: 'odd:bank', kind: 'place', icon: '🔮', name: t('map.a.bank'), x: BANK.sign.x, z: BANK.sign.z, tx: BANK.sign.x, tz: BANK.sign.z + 1.2 }] : []; }

  start() {
    const host = this.host, P = host.player;
    if (this.run || this.ball.fly) return;
    host.mode = 'oddgame';
    this.run = { n: 0, spare: SPARE, left: 0, a: -Math.PI / 2, spin: 0, wait: 0, t: 0, walls: [], bubbles: [], told: false };
    P.x = BANK.x; P.z = BANK.z;
    host.groundCheck(P, host.walkState);
    host.camOffset = { x: 0, z: 0.8 };
    host.game.ui.toast(t('bk.how'), HOW * 1000);
    speak(t('bk.how'), 'narrator');
    host.game.audio.play('go');
    this.board();
  }

  /** The next board: walls, and bubbles on the ways of real throws. */
  board() {
    const R = this.run, plan = boardPlan(++R.n);
    this.clearBoard();
    let made = null;
    for (let i = 0; i < 60 && !made; i++) made = this.make(plan, i > 40 ? Math.max(1, plan.throws - 1) : plan.throws);
    R.left = plan.throws;
    R.wait = 0;
    for (const b of made?.bubbles || []) {
      const g = makeBubble(b.gold, plan.r);
      g.position.set(b.x, heightAt(b.x, b.z) + 0.8, b.z);
      this.host.scene.add(g);
      R.bubbles.push({ ...b, x0: b.x, z0: b.z, r: plan.r, g, id: `bank${R.n}.${R.bubbles.length}`, popped: false });
    }
    if (plan.move) { // one that stands free to float to and fro, over the line it was made for
      const o = R.bubbles[R.bubbles.length - 1];
      if (o) { o.move = true; if (R.n === 6) this.host.game.ui.toast(t('bk.move'), 2400); }
    }
    R.solution = made?.angles || [];
  }

  /** Try once: random walls, then `throws` angles whose ball bounces off one of them and flies on over open grass. */
  make(plan, throws) {
    const host = this.host, map = host.map, R = this.run, walls = [];
    for (let i = 0; i < 40 && walls.length < plan.walls; i++) {
      const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 2.6, x = BANK.x + Math.cos(a) * d, z = BANK.z + Math.sin(a) * d, turn = Math.random() * Math.PI;
      if (walls.some((w) => Math.hypot(w.x - x, w.z - z) < 2.6)) continue;
      walls.push({ x, z, a: turn, L: 0.95 });
    }
    const obs = walls.map((w) => ({ ax: w.x - Math.cos(w.a) * w.L, az: w.z - Math.sin(w.a) * w.L, bx: w.x + Math.cos(w.a) * w.L, bz: w.z + Math.sin(w.a) * w.L, r: 0.22 }));
    map.obstacles.push(...obs);
    const feet = map.floorAt(BANK.x, BANK.z, host.walkState.bridge), cand = [];
    this.ball.around(BANK.x, BANK.z, () => {
      for (let k = 0, off = Math.random() * 5; k < 48; k++) {
        const a = ((k * 7.5 + off) * Math.PI) / 180, tr = this.ball.trace(BANK.x, BANK.z, { x: Math.cos(a), z: Math.sin(a) }, feet, 1);
        // where it turned: the first point that is off the straight line
        const dir = { x: Math.cos(a), z: Math.sin(a) }, at = tr.pts.findIndex((p) => Math.abs((p.x - BANK.x) * dir.z - (p.z - BANK.z) * dir.x) > 0.25 || (p.x - BANK.x) * dir.x + (p.z - BANK.z) * dir.z < 0);
        if (at < 0 || !tr.bounces) continue;
        const inside = (p) => Math.hypot(p.x - BANK.x, p.z - BANK.z) < BANK.r;
        const after = [];
        for (let i = at; i < tr.pts.length && inside(tr.pts[i]); i++) after.push(tr.pts[i]);
        const before = tr.pts.slice(3, Math.max(3, at - 2)), far = after.slice(3); // (at least 1.5 m after the bounce)
        if (far.length < 2 || Math.hypot(tr.pts[Math.max(0, at - 1)].x - BANK.x, tr.pts[Math.max(0, at - 1)].z - BANK.z) > BANK.r) continue;
        cand.push({ a, before, far });
      }
    });
    const drop = () => { for (const o of obs) map.obstacles.splice(map.obstacles.indexOf(o), 1); return null; };
    const bubbles = [], angles = [], free = (p, gap) => Math.hypot(p.x - BANK.x, p.z - BANK.z) > 1.7 && bubbles.every((b) => Math.hypot(b.x - p.x, b.z - p.z) > gap) && map.overlap(p.x, p.z, 0.45, host.walkState) <= 0;
    const ends = [];
    for (const c of cand.sort(() => Math.random() - 0.5)) {
      if (angles.length >= throws) break;
      if (angles.some((b) => Math.abs(Math.atan2(Math.sin(b - c.a), Math.cos(b - c.a))) < 0.5)) continue;
      const g = c.far.filter((p) => free(p, 1.8));
      if (!g.length) continue;
      const p = g[Math.floor(Math.random() * g.length)];
      // a hand's width to either side must still hit it (never a shot off the very end of a wall)
      if (![-0.045, 0.045].every((e) => { const q = this.ball.trace(BANK.x, BANK.z, { x: Math.cos(c.a + e), z: Math.sin(c.a + e) }, feet, 1); return q.bounces > 0 && q.pts.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < plan.r + 0.15); })) continue;
      bubbles.push({ x: p.x, z: p.z, gold: true });
      ends.push(p);
      if (plan.blue) { const q = c.before.filter((o) => free(o, 1.3)); if (q.length) { const o = q[Math.floor(Math.random() * q.length)]; bubbles.push({ x: o.x, z: o.z, gold: false }); } }
      angles.push(c.a);
    }
    if (angles.length < throws) return drop();
    // the golden ones last: the last of them is the one that floats
    bubbles.sort((a, b) => (a.gold ? 1 : 0) - (b.gold ? 1 : 0));
    R.walls = walls.map((w, i) => { const g = makeWall(w.L); g.position.set(w.x, heightAt(w.x, w.z) - 1, w.z); g.rotation.y = -w.a; host.scene.add(g); return { g, o: obs[i], y: heightAt(w.x, w.z) }; });
    return { bubbles, angles };
  }

  clearBoard() {
    const R = this.run, obs = this.host.map.obstacles;
    for (const w of R.walls) { w.g.removeFromParent(); const i = obs.indexOf(w.o); if (i >= 0) obs.splice(i, 1); }
    for (const b of R.bubbles) b.g.removeFromParent();
    R.walls = []; R.bubbles = [];
  }

  /** What the ball can hit: the bubbles that are left. */
  targets() {
    return (this.run?.bubbles || []).filter((b) => !b.popped).map((b) => ({ id: b.id, x: b.x, z: b.z, r: b.r, bank: b.gold, hit: (h) => {
      const host = this.host;
      if (b.gold && !h.bounced) { h.ball.hit.delete(b.id); if (!this.run.told) { this.run.told = true; host.game.ui.toast(t('bk.gold'), 2200); } return; }
      b.popped = true;
      b.g.visible = false;
      host.game.audio.play(b.gold ? 'star' : 'pop');
      host.puffs?.burst(new THREE.Vector3(b.x, b.g.position.y, b.z), b.gold ? 0xffd23f : 0x7fd4ff, { count: 10, speed: 3, size: 0.18, life: 0.45 });
    } }));
  }

  /** The ball is back in your hand. */
  landed() {
    const R = this.run, host = this.host;
    if (!R) return;
    if (R.bubbles.every((b) => b.popped)) {
      const back = R.left > 0 && R.spare < SPARE;
      if (back) R.spare++;
      host.game.audio.play('fanfare');
      host.game.ui.toast(t(back ? 'bk.spare' : 'bk.clear', { n: R.n }), 1600);
      host.confetti?.burst(new THREE.Vector3(BANK.x, host.player.y + 2, BANK.z), 0, { count: 24, speed: 4, up: 4, life: 1, gravity: -6, colors: [0xffd23f, 0x9b5de5, 0x7fd4ff] });
      R.done = R.n;
      R.wait = 1.1;
    } else if (R.left <= 0 && R.spare <= 0) this.end();
    else if (R.left <= 0) { R.spare--; R.left = 1; host.game.ui.toast(t('bk.useSpare', { n: R.spare }), 1600); }
  }

  end() {
    const R = this.run, host = this.host, G = this.G, n = R.done || 0, record = n > G.best && G.best > 0;
    this.clearBoard();
    this.run = null;
    host.camOffset = null;
    host.mode = 'walk';
    this.el.style.display = 'none';
    G.best = Math.max(G.best, n);
    if (n && G.day !== dayKey()) { G.day = dayKey(); host.grant({ coins: Math.min(80, n * 8) }); }
    host.game.audio.play(record ? 'fanfare' : 'select');
    host.game.ui.toast(t(record ? 'bk.best' : n === 1 ? 'bk.over1' : n ? 'bk.over' : 'bk.over0', { n }), 3000);
    if (n) report(host, 'island', { key: 'magicball', what: 'bank' });
    host.markDirty();
  }

  updateMode(mode, inp, panel, dt) {
    if (mode !== 'oddgame') return;
    const R = this.run, host = this.host, P = host.player;
    if (!R || !P) { host.mode = 'walk'; return; }
    if (panel.bPressed && !this.ball.fly) { this.end(); return; }
    // turning: slowly at first (a small push is a small turn), quicker when you hold it
    const x = Math.abs(inp.x || 0) > 0.25 ? inp.x : 0;
    R.spin = x ? Math.min(1, R.spin + dt * 1.1) : 0;
    R.a += x * dt * (0.25 + 1.9 * R.spin);
    P.x = BANK.x; P.z = BANK.z;
    P.fx = Math.cos(R.a); P.fz = Math.sin(R.a);
    P.ch.face(P.fx, P.fz);
    if (R.wait > 0) { if ((R.wait -= dt) <= 0) this.board(); return; }
    if (panel.aPressed && !this.ball.fly && R.left > 0) { R.left--; this.ball.throw(); }
  }

  update(dt) {
    this.sign.visible = this.plate.visible = this.here;
    this.signObs.x = this.here ? BANK.sign.x : 1e5;
    const R = this.run;
    if (!R) return;
    if (this.host.mode !== 'oddgame') { if (this.host.mode === 'walk') this.end(); else this.el.style.display = 'none'; return; }
    R.t += dt;
    for (const w of R.walls) w.g.position.y = Math.min(w.y, w.g.position.y + dt * 2.6);
    for (const b of R.bubbles) {
      if (b.move && !b.popped) { b.x = b.x0 + Math.sin(R.t * 0.9) * 1.1; b.g.position.x = b.x; }
      b.g.position.y = heightAt(b.x, b.z) + 0.8 + Math.sin(R.t * 2 + b.x0) * 0.06;
      b.g.rotation.y += dt;
    }
    this.el.style.display = '';
    const html = `🔮 ${esc(t('bk.pill', { n: R.n, k: R.left, s: R.spare }))} · ${esc(t('bk.stop'))}`;
    if (this.el.innerHTML !== html) this.el.innerHTML = html;
  }

  dispose() { if (this.run) { this.clearBoard(); this.run = null; } this.el.remove(); }
}

function makeBubble(gold, r) {
  const g = new THREE.Group(), col = gold ? 0xffd23f : 0x7fd4ff;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.62, depthWrite: false }));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(r * 1.09, 18, 14), new THREE.MeshBasicMaterial({ color: gold ? 0xb35900 : 0x1466a8, side: THREE.BackSide }));
  g.add(rim); // (a dark rim: seen against grass, sand, and snow)
  g.add(m, mesh(sph(r * 0.16, 8, 6), basic(0xffffff), -r * 0.4, r * 0.45, r * 0.55, false));
  if (gold) g.add(mesh(sph(r * 0.32, 8, 6), basic(0xff9f1c), 0, 0, 0, false)); // (a golden heart: told apart by more than its colour)
  return g;
}

function makeWall(L) {
  const g = new THREE.Group();
  g.add(mesh(box(L * 2 + 0.3, 1.0, 0.42), 0x9a8fc0, 0, 0.5, 0), mesh(box(L * 2 + 0.44, 0.16, 0.54), 0xc9bdf0, 0, 1.02, 0));
  return g;
}

function makeSign() {
  const g = new THREE.Group();
  g.add(mesh(cyl(0.08, 0.1, 1.3, 8), 0x8a5a32, 0, 0.65, 0), mesh(box(1.1, 0.8, 0.1), 0x9b5de5, 0, 1.35, 0));
  g.add(mesh(sph(0.17, 12, 8), basic(0xffd23f), 0.22, 1.42, 0.08, false), mesh(sph(0.12, 12, 8), basic(0x7fd4ff), -0.25, 1.22, 0.08, false));
  return g;
}
