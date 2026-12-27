import * as THREE from 'three';
import { addStrings, t, tFor } from '../../core/i18n.js';
import { calmOn } from '../../core/assist.js';
import { PLAYER_COLORS } from '../../core/palette.js';
import { placeOf } from '../../core/place.js';

// What the players on the shared island can do with each other, without any goal:
// - Towers: jump onto a friend's head and stand there. The one below walks and jumps with everybody on top. The tallest
//   tower so far is remembered.
// - Lift a friend: [B] next to one picks them up, holding and letting go of [B] throws them (onto the trampoline, through
//   the hoop...). The one who is carried jumps free with [A] whenever they want, and cannot be picked up again at once.
// - Answered emotes: when two players near each other pick the same emote within a few seconds it becomes one thing they
//   do together: wave + wave = high five, heart + heart = a hug, dance + dance = dancing in a ring (more can join),
//   laugh + laugh = a giggle fit. While somebody waits for an answer a small bubble over the others says how.
// Methods of HubScene (hub.js).

addStrings({
  en: {
    'tg.answer.wave': '[EMOTE] and wave: high five!', 'tg.answer.heart': '[EMOTE] and heart: hug!', 'tg.answer.dance': '[EMOTE] and dance: together!', 'tg.answer.laugh': '[EMOTE] and laugh along!',
    'tg.five': 'High five!', 'tg.tower': 'Tower: {n}!', 'tg.towerBest': 'Tower of {n}! That is your record', 'tg.free': '[A]: jump free', 'tg.beanBasket': 'A bean in the basket!',
    'tg.lift': '[B]: lift {name}',
  },
  no: {
    'tg.answer.wave': '[EMOTE] og vink: high five!', 'tg.answer.heart': '[EMOTE] og hjerte: klem!', 'tg.answer.dance': '[EMOTE] og dans: sammen!', 'tg.answer.laugh': '[EMOTE] og le med!',
    'tg.five': 'High five!', 'tg.tower': 'Tårn: {n}!', 'tg.towerBest': 'Tårn på {n}! Det er rekorden deres', 'tg.free': '[A]: hopp fri', 'tg.beanBasket': 'En bønne i kurven!',
    'tg.lift': '[B]: løft {name}',
  },
});

export const HEAD = 1.16; // standing on a head: this much over the feet of the one below
const ANSWER = 5; // seconds to answer an emote
const NEAR = 3.4;
const LEN = { wave: 0.95, heart: 1.7, dance: 3.4, laugh: 2.2 };
const _p = new THREE.Vector3();

export const Together = {
  initTogether() {
    this.acts = [];
    this.asked = null; // the last emote waiting for an answer: { e, kind, t }
    this.towerT = 0;
    this.towerN = 0;
    this.hints = new Map(); // entity -> its little bubble
  },

  /** One small bubble over a bean (how to answer, how to get free). Set every frame it should be there. */
  hintOver(e, text) {
    let h = this.hints.get(e);
    if (!h) { h = { el: this.game.ui.label('label hub-bubble'), pos: new THREE.Vector3() }; this.hints.set(e, h); }
    h.on = true;
    if (h.text !== text) { h.text = text; h.el.innerHTML = text; }
  },

  updateHints() {
    for (const [e, h] of this.hints) {
      if (!this.entities.has(e.p)) { h.el.remove(); this.hints.delete(e); continue; }
      h.el.style.display = h.on ? '' : 'none';
      if (h.on) { h.pos.set(e.x, e.y + 2.75, e.z); this.game.ui.place(h.el, h.pos, this.camera); }
      h.on = false;
    }
  },

  // ---------- towers ----------

  /** The head under a falling bean, if any (its height is a floor). */
  headUnder(e, prevY) {
    let best = null;
    for (const o of this.entities.values()) {
      if (o === e || o.riding || o.heldBy || o.hands || o.busy || o.on === e) continue;
      const top = o.y + HEAD;
      if (prevY < top - 0.35 || Math.hypot(e.x - o.x, e.z - o.z) > 0.6) continue;
      if (!best || top > best.y + HEAD) best = o;
    }
    for (let o = best; o; o = o.on) if (o === e) return null; // (never in a circle)
    return best;
  },

  /** Standing on somebody: go where they go. Call before the bean's own move. */
  rideHead(e, dt, inp) {
    const o = e.on;
    if (!o) return;
    if (!this.entities.has(o.p) || o.riding || o.heldBy) { e.on = null; return; }
    e.x += o.x - e.onX; e.z += o.z - e.onZ;
    if (!inp.x && !inp.y) { const k = Math.min(1, dt * 4); e.x += (o.x - e.x) * k; e.z += (o.z - e.z) * k; } // standing still: right in the middle
    e.onX = o.x; e.onZ = o.z;
  },

  towerHeight(e) { let n = 1; for (let o = e.on; o; o = o.on) n++; return n; },

  updateTowers(dt) {
    let top = null, n = 1;
    for (const e of this.entities.values()) if (e.grounded && e.on) { const h = this.towerHeight(e); if (h > n) { n = h; top = e; } }
    if (n > 1 && n === this.towerN) this.towerT += dt; else { this.towerT = 0; this.towerN = n; this.towerSaid = false; }
    // the higher up, the more it sways (only to look at)
    for (const e of this.entities.values()) if (e.on && !this.emotes.playing(e.ch)) e.ch.pivot.rotation.z = Math.sin(this.time * 3 + this.towerHeight(e)) * 0.05 * (this.towerHeight(e) - 1);
      else if (e.wasOn) e.ch.pivot.rotation.z = 0;
    for (const e of this.entities.values()) e.wasOn = !!e.on;
    if (n < 2 || this.towerT < 0.7 || this.towerSaid) return;
    this.towerSaid = true;
    const P = placeOf(this.game.roster.progress), record = n > (P.tower || 1);
    if (record) { P.tower = n; this.game.roster.save(); }
    if (n > 2 || record) {
      this.game.ui.toast(t(record ? 'tg.towerBest' : 'tg.tower', { n }), 2000);
      this.game.audio.play(record ? 'fanfare' : 'rescue');
      this.confetti.burst(_p.set(top.x, top.y + 1.4, top.z), 0, { count: record ? 34 : 14, speed: 5, colors: PLAYER_COLORS.map((c) => c.hex) });
    } else this.game.audio.play('rescue');
  },

  // ---------- lifting and throwing a friend ----------

  friendNear(e) {
    let best = null, bd = 1.3;
    for (const o of this.entities.values()) {
      if (o === e || o.riding || o.heldBy || o.holds || o.carry || o.hands || o.busy || o.act || (o.noLift || 0) > this.time) continue;
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      if (d < bd && Math.abs(o.y - e.y) < 0.7) { bd = d; best = o; }
    }
    return best;
  },

  liftFriend(e, o) {
    e.holds = o; o.heldBy = e; o.on = null; o.vx = o.vz = o.vy = 0; o.grounded = false;
    e.ch.squash(0.75); o.ch.squash(1.3);
    this.game.audio.play('rescue');
  },

  /** Let go of a friend (thrown: how hard, 0 to 1; without: they are put down or jump free). */
  letGo(e, thrown = null) {
    const o = e.holds;
    if (!o) return;
    e.holds = null; o.heldBy = null; o.ch.pivot.rotation.x = 0;
    o.noLift = this.time + 1.6;
    if (thrown === null) return;
    const k = thrown, yaw = e.ch.yaw, power = 6 + k * 10, H = this.hoop;
    o.vx = Math.sin(yaw) * power + e.vx * 0.4; o.vz = Math.cos(yaw) * power + e.vz * 0.4; o.vy = 8 + k * 7;
    // thrown roughly at the hoop: a fair try at it, as with a ball
    const hx = H.x - e.x, hz = H.z - e.z, hd = Math.hypot(hx, hz);
    if (hd > 1.4 && hd < 8 && (Math.sin(yaw) * hx + Math.cos(yaw) * hz) / hd > 0.8) {
      const T = 0.7 + hd * 0.05;
      o.vx = (hx + e.x - o.x + (Math.random() - 0.5) * 0.7) / T; o.vz = (hz + e.z - o.z + (Math.random() - 0.5) * 0.7) / T; o.vy = (H.y - o.y) / T + 16 * T;
      o.hoopT = this.time + T + 0.4;
    }
    else { // (and at the trampoline, or onto another friend's head)
      const aims = [{ x: -9.5, z: 2.5, y: 0.6 }, ...[...this.entities.values()].filter((q) => q !== e && q !== o && !q.busy && q.y < 1).map((q) => ({ x: q.x, z: q.z, y: q.y + HEAD }))];
      for (const q of aims) {
        const dx = q.x - o.x, dz = q.z - o.z, d = Math.hypot(dx, dz);
        if (d < 2.2 || d > 10 || (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d < 0.9) continue;
        const T = 0.75 + d * 0.045;
        o.vx = dx / T; o.vz = dz / T; o.vy = (q.y + 0.2 - o.y) / T + 16 * T;
        break;
      }
    }
    o.thrown = true; o.grounded = false;
    e.ch.squash(0.7); o.ch.squash(1.4);
    this.game.audio.play('dash');
  },

  /** A held bean: over its friend's head, legs kicking; [A] jumps free. */
  updateHeld(e, inp, dt) {
    const h = e.heldBy;
    if (inp.aPressed) {
      this.letGo(h);
      e.vy = 12; e.vx = inp.x * 6; e.vz = -inp.y * 6; e.grounded = false;
      e.noLift = this.time + 3;
      this.game.audio.play('jump');
      e.ch.squash(1.3);
      return;
    }
    const pulse = h.bAction === 'toss' ? Math.min(1, h.charge) : 0;
    e.x = h.x; e.z = h.z; e.y = h.y + 1.3 - pulse * 0.2; e.vx = e.vz = e.vy = 0;
    e.ch.targetYaw = h.ch.yaw;
    e.ch.group.position.set(e.x, e.y, e.z);
    e.ch.update(dt, { moving: 1, grounded: true }); // (legs kicking)
    e.ch.pivot.rotation.x = 0.25 + Math.sin(this.time * 9) * 0.08;
    this.hintOver(e, tFor(e.p, 'tg.free'));
  },

  /** A thrown bean through the hoop. */
  checkBeanHoop(e, prevY) {
    const H = this.hoop, y = H.y;
    if (!(prevY > y && e.y <= y) || Math.hypot(e.x - H.x, e.z - H.z) > 0.6) return;
    this.game.audio.play('star');
    this.game.ui.toast(t('tg.beanBasket'), 2000);
    this.confetti.burst(_p.set(H.x, H.y, H.z), 0, { count: 44, speed: 6, colors: PLAYER_COLORS.map((c) => c.hex) });
    e.x = H.x; e.z = H.z; e.vx = e.vz = 0;
    e.ch.squash(1.45);
  },

  // ---------- emotes that get an answer ----------

  /** (Emotes calls this when a player picked an emote.) */
  onPlayerEmote(p, kind) {
    const e = this.entities.get(p);
    if (!e || e.busy || e.heldBy || e.riding) return;
    const ring = this.acts.find((a) => a.kind === 'dance' && kind === 'dance' && a.t < a.len - 0.4 && !a.who.includes(e) && Math.hypot(a.x - e.x, a.z - e.z) < NEAR + 1);
    if (ring) { ring.who.push(e); e.act = ring; ring.len = Math.min(8, ring.t + LEN.dance); this.emotes.stop(e.ch); this.game.audio.play('rescue'); return; }
    const a = this.asked;
    if (a && a.kind === kind && a.e !== e && this.time - a.t < ANSWER && this.entities.has(a.e.p) && !a.e.act && !a.e.heldBy && !a.e.riding && !a.e.busy
      && Math.hypot(a.e.x - e.x, a.e.z - e.z) < NEAR && Math.abs(a.e.y - e.y) < 0.8) {
      this.asked = null;
      this.startAct(kind, [a.e, e]);
      return;
    }
    this.asked = { e, kind, t: this.time };
  },

  startAct(kind, who) {
    const act = { kind, who, t: 0, len: LEN[kind], x: (who[0].x + who[1].x) / 2, z: (who[0].z + who[1].z) / 2, a0: Math.atan2(who[0].x - who[1].x, who[0].z - who[1].z) };
    for (const e of who) { e.act = act; e.vx = e.vz = 0; this.emotes.stop(e.ch); }
    this.acts.push(act);
  },

  endAct(act) {
    for (const e of act.who) if (e.act === act) { e.act = null; e.ch.pivot.rotation.set(0, 0, 0); }
    this.acts = this.acts.filter((a) => a !== act);
  },

  updateActs(dt) {
    const calm = calmOn(), a0 = this.asked;
    // somebody waits for an answer: the ones near them see how
    if (a0 && (this.time - a0.t > ANSWER || !this.entities.has(a0.e.p))) this.asked = null;
    else if (a0 && this.time - a0.t > 0.5) for (const e of this.entities.values()) {
      if (e !== a0.e && !e.act && !e.busy && !this.emotes.isOpen(e.p) && Math.hypot(e.x - a0.e.x, e.z - a0.e.z) < NEAR) this.hintOver(e, tFor(e.p, `tg.answer.${a0.kind}`));
    }
    for (const A of [...this.acts]) {
      A.t += dt;
      A.who = A.who.filter((e) => this.entities.has(e.p) && e.act === A);
      if (A.t >= A.len || A.who.length < 2) { this.endAct(A); continue; }
      const k = A.t / A.len, n = A.who.length, inOut = Math.sin(Math.min(1, k * 1.2) * Math.PI);
      const R = A.kind === 'dance' ? 0.75 + n * 0.16 : A.kind === 'heart' ? 0.4 : 0.56;
      A.who.forEach((e, i) => {
        const a = A.a0 + (i / n) * Math.PI * 2 + (A.kind === 'dance' ? A.t * (calm ? 0.9 : 1.5) : 0), pull = Math.min(1, dt * 9);
        e.x += (A.x + Math.sin(a) * R - e.x) * pull; e.z += (A.z + Math.cos(a) * R - e.z) * pull;
        e.ch.targetYaw = Math.atan2(A.x - e.x, A.z - e.z);
        let up = 0;
        const piv = e.ch.pivot;
        if (A.kind === 'wave') up = Math.sin(Math.min(1, A.t / 0.7) * Math.PI) * 0.75; // both jump, and clap at the top
        else if (A.kind === 'heart') piv.rotation.x = 0.22 * inOut;
        else if (A.kind === 'dance') { up = Math.abs(Math.sin(A.t * Math.PI * 2)) * 0.3; piv.rotation.z = Math.sin(A.t * Math.PI * 2) * 0.2; } // everyone on the same beat
        else { piv.rotation.x = -1.35 * Math.min(1, A.t * 4) * Math.min(1, (A.len - A.t) * 4); up = Math.abs(Math.sin(A.t * 13)) * 0.07; e.ch.eyes.scale.y = 0.25; } // flat on their backs
        e.ch.group.position.set(e.x, e.y + up, e.z);
      });
      const mid = _p.set(A.x, A.who[0].y + 1.3, A.z);
      if (A.kind === 'wave' && !A.did && A.t > 0.34) {
        A.did = true;
        const P = placeOf(this.game.roster.progress);
        P.five = (P.five || 0) + 1; this.game.roster.save();
        mid.y += 0.7;
        this.game.audio.play('pop'); this.game.audio.play('star');
        this.emotes.floatText(mid, t('tg.five'), { css: '#ff9f1c' });
        this.confetti.burst(mid, 0, { count: calm ? 12 : 26, speed: 5, colors: [A.who[0].p.color, A.who[1].p.color, 0xffffff, 0xffc93c] });
        for (const e of A.who) e.ch.squash(0.75);
      } else if (A.kind === 'heart' && A.t > (A.did || 0) * 0.35 && (A.did || 0) < 4) {
        A.did = (A.did || 0) + 1;
        if (A.did === 1) this.game.audio.play('emoteHeart');
        this.emotes.heartsAt(mid, 2);
      } else if (A.kind === 'dance' && A.t > (A.did || 0) * 0.5) {
        const i = A.did || 0;
        A.did = i + 1;
        const e = A.who[i % n];
        this.emotes.floatText(_p.set(e.x, e.y + 1.5, e.z), i % 2 ? '♫' : '♪', { kind: 'note', css: e.p.css });
        [[0, 4, 7], [0, 5, 9], [2, 5, 11], [0, 4, 7]][Math.floor(i / 2) % 4].slice(0, Math.min(3, n)).forEach((s) => this.game.audio.tone(523.25 * 2 ** ((s + (i % 2 ? 12 : 0)) / 12), 0.16, { type: 'triangle', vol: 0.06 }));
      } else if (A.kind === 'laugh' && A.t > (A.did || 0) * 0.45) {
        const e = A.who[(A.did || 0) % n];
        A.did = (A.did || 0) + 1;
        this.game.audio.play('emoteLaugh');
        this.emotes.floatText(_p.set(e.x, e.y + 0.9, e.z), t(A.did % 2 ? 'emote.ha2' : 'emote.hee'), { css: e.p.css });
      }
    }
  },
};
