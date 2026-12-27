import * as THREE from 'three';
import { Character } from '../../core/character.js';
import { timingScale } from '../../core/assist.js';
import { addStrings, t } from '../../core/i18n.js';
import { say as speak } from '../../core/voice.js';
import { count } from './save.js';
import { heightAt } from './map.js';
import { mesh, sph, box } from './models.js';

// The café's last table (mixed into Cafe, cafe.js): what an evening is played for. When the guests have been served, three
// friends come in together and take all three seats. They say what they want once, all at the same time, and then the
// bubbles close: a waiter has to remember. How the table is differs from evening to evening:
//   tell   they said it, now bring it
//   swap   they change seats after they said it: the dish goes with the guest, not with the place
//   cold   they want to eat together: once the first has a plate, the others must have theirs before it gets cold
//   mind   one of them thinks again while you are serving, and says so (once)
// and from the seventh evening two of these at once. Two courses if there is food enough, three from the eleventh evening.
// An evening allows two complaints (a wrong dish, a guest who gives up, a plate gone cold); the third closes the café.
// Every table made happy hangs up one more paper lantern in front of the café, where it stays.

addStrings({
  en: {
    'ct.come': 'The last table! Three friends who all order at once.', 'ct.tell': 'They say it only once. Remember!', 'ct.swap': 'They change seats! The dish goes with the guest.',
    'ct.cold': 'They eat together: all three plates before the first gets cold.', 'ct.mind': 'One of them may think again. Keep an eye on the bubbles!', 'ct.rather': 'Oh, I would rather have...', 'ct.pill': 'The last table', 'ct.course': 'course {n} of {m}', 'ct.look': 'Remember!', 'ct.move': 'Watch them!', 'ct.bring': 'Who wanted what?', 'ct.quick': 'Quick, before it gets cold!',
    'ct.next': 'And then we would like...', 'ct.complain': 'A complaint! {n} of 3', 'ct.coldNow': 'It went cold!', 'ct.hungry': 'We are leaving, hungry!',
    'ct.won': 'What an evening!', 'ct.wonLine': 'The last table sang all the way home. They left {n} coins, and a new lantern hangs outside.', 'ct.lost': 'Closed early', 'ct.lostLine': 'Three complaints, and the evening is over. What you earned is yours. Try again tomorrow, or right now!',
    'ct.lostHungry': 'The last table left hungry. What you earned is yours. Try again tomorrow, or right now!', 'ct.short': 'No food was left for the last table. Bring at least {n} dishes for a whole evening.', 'ct.yum': 'Delicious!',
  },
  no: {
    'ct.come': 'Siste bord! Tre venner som bestiller samtidig.', 'ct.tell': 'De sier det bare én gang. Husk det!', 'ct.swap': 'De bytter plass! Maten følger gjesten.',
    'ct.cold': 'De spiser sammen: alle tre tallerkenene før den første blir kald.', 'ct.mind': 'En av dem ombestemmer seg kanskje. Følg med på boblene!', 'ct.rather': 'Å, jeg vil heller ha ...', 'ct.pill': 'Siste bord', 'ct.course': 'rett {n} av {m}', 'ct.look': 'Husk det!', 'ct.move': 'Følg med på dem!', 'ct.bring': 'Hvem ville ha hva?', 'ct.quick': 'Fort, før det blir kaldt!',
    'ct.next': 'Og så vil vi gjerne ha ...', 'ct.complain': 'En klage! {n} av 3', 'ct.coldNow': 'Det ble kaldt!', 'ct.hungry': 'Vi går sultne herfra!',
    'ct.won': 'For en kveld!', 'ct.wonLine': 'Siste bord sang hele veien hjem. De la igjen {n} mynter, og det henger en ny lykt utenfor.', 'ct.lost': 'Stengte tidlig', 'ct.lostLine': 'Tre klager, og kvelden er over. Det du tjente, er ditt. Prøv igjen i morgen, eller nå med en gang!',
    'ct.lostHungry': 'Siste bord gikk sultne hjem. Det du tjente, er ditt. Prøv igjen i morgen, eller nå med en gang!', 'ct.short': 'Det var ikke mat igjen til siste bord. Ta med minst {n} retter til en hel kveld.', 'ct.yum': 'Nydelig!',
  },
});

export const COMPLAINTS = 3;
export const FOOD_NEED = 5; // dishes for an evening with a last table
const KINDS = [['tell'], ['swap'], ['cold'], ['mind'], ['swap'], ['cold']];
/** What the last table is like after so many evenings. */
export const tableKind = (nights) => KINDS[nights] || [['swap', 'cold'], ['mind', 'cold'], ['swap', 'mind']][nights % 3];
export const bonusFor = (nights) => 40 + 5 * Math.min(12, nights);
const LANTERNS = 12;
const CREWS = [[0xff5d73, 0x4c8bd6, 0x3ddc97], [0x9b5de5, 0xff9f1c, 0x4cc9f0], [0x2f9a8a, 0xff8fc8, 0xf4efe2]];

export const CafeTable = {
  /** Food kept back for the last table: three dishes a course, or none at all. */
  tableReserve() { const n = this.dishesInStock().reduce((a, id) => a + count(this.save, id), 0); return n >= 20 && (this.save.cafe.nights || 0) >= 10 ? 9 : n >= 14 ? 6 : n >= FOOD_NEED ? 3 : 0; },
  /** Dishes on the shelf that nobody has ordered. */
  spareFood() { return this.dishesInStock().reduce((a, id) => a + count(this.save, id) - this.pendingCount(id), 0); },

  /** Something went wrong: the third time the evening is over. */
  complain(g, key) {
    const sv = this.svc, host = this.host;
    sv.row = 0;
    sv.bad++;
    if (g) { g.say = t(key); g.sayT = 2; speak(g.say, g.who ? `isl.${g.who}` : 'isl.visitor'); }
    host.game.ui.toast(t('ct.complain', { n: sv.bad }), 1600);
    if (sv.bad >= COMPLAINTS) this.closeUp('lost');
  },

  /** Everybody goes home: 'lost' (three complaints), 'hungry' (the last table waited too long), 'shut' (you closed). */
  closeUp(why) {
    const sv = this.svc;
    if (sv.end) return;
    sv.end = why;
    sv.closing = true;
    if (sv.table) sv.table.phase = 'over';
    for (const g of sv.seats) if (g && (g.state !== 'eat' || g.party)) { g.state = 'out'; g.open = 0; }
    this.host.game.audio.play('leave');
  },

  startTable() {
    const sv = this.svc, host = this.host, kinds = tableKind(sv.nights), ease = timingScale(host.player?.p);
    const T = sv.table = { kinds, courses: Math.max(1, Math.min(sv.reserve / 3, Math.floor(this.spareFood() / 3))), course: 0, phase: 'in', t: 0, ease, cold: 0, full: (30 - 9 * sv.k) * ease, pat: 0 };
    T.pat = T.full;
    for (let i = 0; i < 3; i++) {
      // three who are easy to tell apart: by colour, and by hat
      const model = new Character(CREWS[sv.nights % CREWS.length][i], { hat: [5, 0, 2][i] });
      const x = this.enter.x + i * 0.9;
      model.group.position.set(x, heightAt(x, this.enter.z), this.enter.z);
      host.scene.add(model.group);
      sv.seats[i] = { seat: i, who: null, party: true, model, order: null, x, z: this.enter.z, state: 'in', pat: 1, full: 1, say: '', sayT: 0, tag: host.game.ui.label('label isl-order'), hop: 0, open: 0 };
    }
    sv.row = 0;
    host.game.ui.toast(t('ct.come'), 3000);
    speak(`${t('ct.come')} ${kinds.map((k) => t(`ct.${k}`)).join(' ')}`, 'narrator');
    host.game.audio.play('join');
  },

  /** What they want now: different dishes, as far as the shelf has them. */
  tableOrders() {
    const left = this.dishesInStock().map((id) => [id, count(this.save, id)]).sort(() => Math.random() - 0.5), out = [];
    for (let i = 0; out.length < 3 && i < 30; i++) { const q = left[i % left.length]; if (q[1] > 0) { q[1]--; out.push(q[0]); } }
    return out;
  },

  updateTable(dt) {
    const sv = this.svc, T = sv.table, host = this.host, G = sv.seats;
    T.t += dt;
    const go = (phase) => { T.phase = phase; T.t = 0; };
    const settled = G.every((g) => g && g.state === 'wait');
    if (T.phase === 'in') {
      if (!settled) return;
      const want = this.tableOrders();
      if (want.length < 3) { this.closeUp('short'); return; }
      T.show = (T.course ? 3.4 : 4.4) * (1 - 0.25 * sv.k) * T.ease;
      G.forEach((g, i) => { g.order = want[i]; g.served = false; g.open = T.show; });
      T.pat = Math.max(T.pat, T.full * 0.8);
      T.thought = false;
      host.game.audio.play('pop');
      go('tell');
    } else if (T.phase === 'tell') {
      if (T.t < T.show) return;
      if (!T.kinds.includes('swap')) { go('serve'); return; }
      // all one seat on, or two of them change places
      const turn = Math.random() < 0.5 ? 1 : 2, swap = Math.random() < 0.4 ? Math.floor(Math.random() * 3) : -1;
      const to = (i) => (swap < 0 ? (i + turn) % 3 : i === swap ? i : 3 - swap - i);
      const next = [];
      G.forEach((g, i) => { g.seat = to(i); g.state = 'in'; g.hop = 1; next[g.seat] = g; });
      sv.seats = next;
      host.game.audio.play('whoosh');
      go('move');
    } else if (T.phase === 'move') { if (settled) go('serve'); } else if (T.phase === 'serve') {
      T.pat -= dt;
      if (T.kinds.includes('mind') && !T.thought && T.t > 1.1) this.changeMind();
      if (T.cold > 0) {
        T.cold -= dt;
        if (T.cold <= 0) { this.complain(G.find((g) => g.served), 'ct.coldNow'); T.cold = 0; if (sv.end) return; }
      }
      if (T.pat <= 0) { const g = G.find((q) => !q.served); g.say = t('ct.hungry'); g.sayT = 2.4; this.closeUp('hungry'); }
    } else if (T.phase === 'yum' && T.t > 1.7) {
      for (const g of G) { g.plate?.removeFromParent(); g.plate = null; }
      if (++T.course < T.courses) {
        for (const g of G) g.state = 'wait';
        G[1].say = t('ct.next'); G[1].sayT = 0; // (said in the pill)
        go('in');
        return;
      }
      sv.end = 'won';
      T.phase = 'over';
      sv.closing = true;
      for (const g of G) { g.state = 'out'; g.hop = 1; }
      sv.bonus = bonusFor(sv.nights);
      this.save.coins += sv.bonus;
      this.save.cafe.earned += sv.bonus;
      this.save.cafe.lamps = (this.save.cafe.lamps || 0) + 1;
      this.hangLamps(true);
      host.game.audio.play('fanfare');
      host.confetti.burst(new THREE.Vector3(this.enter.x - 4.4, 3, this.enter.z + 0.6), 0, { count: 80, speed: 8, up: 5, life: 1.8, gravity: -6, colors: [0xffd23f, 0xff5d73, 0x4cc9f0, 0x3ddc97, 0xffffff] });
      host.markDirty();
    }
  },

  /** One of them would rather have something else after all (if the shelf has it). */
  changeMind() {
    const T = this.svc.table, who = this.svc.seats.filter((g) => !g.served);
    T.thought = true;
    const g = who[Math.floor(Math.random() * who.length)];
    const other = this.dishesInStock().filter((id) => id !== g?.order && count(this.save, id) - this.pendingCount(id) > 0);
    if (!g || !other.length) return;
    g.order = other[Math.floor(Math.random() * other.length)];
    g.open = 2.8 * T.ease;
    g.hop = 1;
    T.pat = Math.min(T.full, T.pat + 3);
    this.host.game.audio.play('pop');
  },

  /** A plate reached someone at the last table. */
  tableServed() {
    const sv = this.svc, T = sv.table, left = sv.seats.filter((g) => !g.served).length;
    if (!left) { T.phase = 'yum'; T.t = 0; T.cold = 0; for (const g of sv.seats) { g.hop = 1; } this.host.game.audio.play('star'); return; }
    if (left === 2 && T.kinds.includes('cold')) { T.coldFull = T.cold = (6.5 - 1.5 * sv.k) * T.ease; this.host.game.audio.play('beep'); }
  },

  tablePill() {
    const T = this.svc.table, n = T.courses > 1 ? ` · ${t('ct.course', { n: Math.min(T.courses, T.course + 1), m: T.courses })}` : '';
    const line = T.phase === 'in' ? t(`ct.${T.kinds[0]}`) : T.phase === 'tell' ? t('ct.look') : T.phase === 'move' ? t('ct.move') : T.phase === 'serve' ? t(T.thought && this.svc.seats.some((g) => g?.open > 0) ? 'ct.rather' : T.cold > 0 ? 'ct.quick' : 'ct.bring') : t('ct.yum');
    return `${t('ct.pill')}${n} · ${line}`;
  },

  // ---------- the lanterns: one for every last table made happy ----------

  hangLamps(now = false) {
    const n = Math.min(LANTERNS, this.save.cafe.lamps || 0);
    this.lampG ||= this.host.map.live(new THREE.Group(), this.at.x, this.at.z, 0, heightAt(this.at.x, this.at.z));
    const G = this.lampG;
    G.clear();
    G.visible = this.repaired; // (the poles and the empty line are there from the start: something to fill)
    // two poles on the beach side and a line between them, a little slack
    const W = 3.9, y = (k) => 3.35 - Math.sin(k * Math.PI) * 0.55, Z = 4.9;
    for (const s of [-1, 1]) G.add(mesh(box(0.12, 3.4, 0.12), 0x8a5a32, s * W, 1.7, Z), mesh(sph(0.13, 10, 8), 0xffd23f, s * W, 3.45, Z));
    for (let i = 0; i < 14; i++) { const a = i / 14, b = (i + 1) / 14, l = mesh(box((W * 2) / 14 + 0.03, 0.035, 0.035), 0x5a4030, (a + b - 1) * W, (y(a) + y(b)) / 2, Z, false); l.rotation.z = Math.atan2(y(b) - y(a), (W * 2) / 14); G.add(l); }
    const col = [0xff5d73, 0xffc93c, 0x4cc9f0, 0x3ddc97, 0xff8fc8, 0xff9f1c];
    this.lampNew = null;
    for (let i = 0; i < n; i++) {
      const k = (i % 2 ? 1 + i : LANTERNS - i) / (LANTERNS + 1), g = new THREE.Group(); // (from the ends towards the middle)
      const paper = mesh(sph(0.23, 14, 10), new THREE.MeshToonMaterial({ color: col[i % col.length], emissive: col[i % col.length], emissiveIntensity: 0.45 }), 0, -0.34, 0, false);
      paper.scale.y = 0.85;
      g.add(paper, mesh(box(0.16, 0.05, 0.16), 0x4a3424, 0, -0.13, 0, false), mesh(box(0.16, 0.05, 0.16), 0x4a3424, 0, -0.55, 0, false), mesh(box(0.02, 0.12, 0.02), 0x5a4030, 0, -0.05, 0, false));
      g.position.set((k * 2 - 1) * W, y(k), Z);
      G.add(g);
      if (now && i === n - 1) this.lampNew = { g, t: 0 };
    }
  },

  /** The new lantern swings into place. */
  updateLamps(dt) {
    const L = this.lampNew;
    if (!L) return;
    L.t += dt;
    const k = Math.min(1, L.t / 0.5);
    L.g.scale.setScalar(0.2 + 0.8 * k + Math.sin(k * Math.PI) * 0.5);
    L.g.rotation.z = Math.sin(L.t * 7) * 0.5 * Math.exp(-L.t * 1.2);
    if (L.t > 4) { L.g.rotation.z = 0; this.lampNew = null; }
  },
};
